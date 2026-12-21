/**
 * Spirit Engine Alpha 13.2.11599 — Exact Combinatorial & Monte Carlo Dice Engine
 * Verified against rulebook pp. 5-7, 25-26.
 *
 * Core Mechanics:
 * - Pool of N d10s (faces 1..10).
 * - Post-roll Threshold T in {1, 2, 3, 4, 5}: player sees dice BEFORE picking T.
 * - Gross successes = count(die <= T).
 * - Net successes = clamp(gross - difficulty, 0, 7) when not fumbled and gross >= 1.
 *   Negative difficulty (d < 0): if gross >= 1 and not fumbled, net = min(7, gross + |d|).
 * - Fumble (Patzer, p. 6): count(10s) > gross. Severity = min(7, tens - gross).
 * - Breakthrough (Durchbruch, p. 6): gross >= 1 && gross === count(10s).
 *   (Also tracks literal-wording edge case: gross === 0 && tens === 0).
 * - Verbesserte Durchbrüche (p. 26): gross >= 1 && gross === count(9s + 10s).
 * - Aufwertung (p. 25, ranks 0..4): adjust non-10 die faces up/down by total A pips.
 *   Cannot remove or create 10s.
 */

export type Threshold = 1 | 2 | 3 | 4 | 5;
export type ThresholdPolicy = 'fixed' | 'maxNet' | 'maxEfficiency' | 'avoidFumble';

export interface DiceConfig {
  pool: number;
  threshold: Threshold;
  difficulty: number;
  aufwertung: number;
  verbesserteDurchbrueche: boolean;
}

export interface ExactDistributionResult {
  pool: number;
  threshold: Threshold;
  difficulty: number;
  aufwertung: number;
  verbesserteDurchbrueche: boolean;
  /** Probability mass function for net successes 0..7 (index = net successes; fumbles count as 0 net) */
  netPmf: number[];
  /** Probability of achieving >= 1 net success without fumbling */
  pSuccess: number;
  /** Probability of fumble (tens > gross) */
  pFumble: number;
  /** Probability of breakthrough (gross >= 1 && gross === critCount) */
  pBreakthrough: number;
  /** Probability of literal-wording 0-gross / 0-crit edge case (p. 6 wording ambiguity) */
  pZeroZeroAmbiguity: number;
  /** Expected net successes (fumbles contribute 0) */
  expectedNet: number;
  /** Expected gross successes (prior to difficulty) */
  expectedGross: number;
  /** Standard deviation of net successes */
  stdNet: number;
  /** Expected net successes per Action Point (expectedNet / threshold) */
  netPerAkp: number;
}

export interface CrossoverRow {
  pool: number;
  threshold: Threshold;
  /** Exact closed-form expected gross gain from +1 Die = T / 10 */
  deltaGrossAddDie: number;
  /** Exact closed-form expected gross gain from Aufwertung 1 = 1 - 0.9^N */
  deltaGrossAufwertung1: number;
  /** Exact DP expected net gain from +1 Die (at difficulty 0) */
  deltaNetAddDie: number;
  /** Exact DP expected net gain from Aufwertung 1 (at difficulty 0) */
  deltaNetAufwertung1: number;
  /** Exact DP fumble rate change from +1 Die */
  deltaFumbleAddDie: number;
  /** Exact DP fumble rate change from Aufwertung 1 */
  deltaFumbleAufwertung1: number;
  /** True when Aufwertung 1 strictly dominates +1 Die on expected net successes */
  aufwertungDominates: boolean;
}

export interface AdaptivePolicyResult {
  pool: number;
  difficulty: number;
  aufwertung: number;
  verbesserteDurchbrueche: boolean;
  policy: ThresholdPolicy;
  trials: number;
  netPmf: number[];
  thresholdUsage: Record<Threshold, number>;
  pSuccess: number;
  pFumble: number;
  pBreakthrough: number;
  expectedNet: number;
  expectedAkp: number;
  netPerAkp: number;
}

/** Deterministic fast PRNG (Mulberry32) for reproducible Monte Carlo runs */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rollD10Pool(pool: number, rng: () => number): number[] {
  const n = Math.max(0, Math.floor(pool));
  const dice = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    dice[i] = Math.floor(rng() * 10) + 1;
  }
  return dice;
}

export function computeNetSuccesses(gross: number, difficulty: number, isFumble: boolean): number {
  if (isFumble) return 0;
  if (difficulty >= 0) {
    const net = gross - difficulty;
    return net >= 1 ? Math.min(7, net) : 0;
  }
  // Negative difficulty (p. 5): if probe succeeds (gross >= 1 and not fumbled), add |difficulty| automatic successes (cap 7).
  return gross >= 1 ? Math.min(7, gross + Math.abs(difficulty)) : 0;
}

/**
 * Evaluate a single rolled die array at a fixed threshold T with Aufwertung budget A.
 * Optimal pip allocation: greedily decrement non-10 dice > T in ascending order of (face - T).
 * Cannot modify 10s or create 10s (p. 25).
 */
export function evaluateRollAtThreshold(
  dice: readonly number[],
  threshold: Threshold,
  difficulty: number,
  aufwertung: number,
  verbesserteDurchbrueche: boolean
): {
  gross: number;
  net: number;
  tens: number;
  critCount: number;
  isFumble: boolean;
  isBreakthrough: boolean;
  isZeroZero: boolean;
  pipsUsed: number;
} {
  let gross = 0;
  let tens = 0;
  let nines = 0;
  const costs: number[] = [];

  for (let i = 0; i < dice.length; i++) {
    const f = dice[i];
    if (f <= threshold) {
      gross++;
    } else if (f === 10) {
      tens++;
    } else {
      if (f === 9) nines++;
      costs.push(f - threshold);
    }
  }

  let pipsLeft = Math.max(0, Math.floor(aufwertung));
  let pipsUsed = 0;
  if (pipsLeft > 0 && costs.length > 0) {
    costs.sort((a, b) => a - b);
    for (let i = 0; i < costs.length; i++) {
      const c = costs[i];
      if (c <= pipsLeft) {
        pipsLeft -= c;
        pipsUsed += c;
        gross++;
        // If we pulled a 9 down into <= threshold, it is no longer a 9
        if (threshold + c === 9) {
          nines = Math.max(0, nines - 1);
        }
      } else {
        break;
      }
    }
  }

  const critCount = verbesserteDurchbrueche ? tens + nines : tens;
  const isFumble = tens > gross;
  const net = computeNetSuccesses(gross, difficulty, isFumble);
  const isBreakthrough = !isFumble && gross >= 1 && gross === critCount;
  const isZeroZero = gross === 0 && critCount === 0;

  return {
    gross,
    net,
    tens,
    critCount,
    isFumble,
    isBreakthrough,
    isZeroZero,
    pipsUsed,
  };
}

/**
 * Exact combinatorial DP solver for fixed threshold T and Aufwertung in {0, 1}.
 * For Aufwertung >= 2, uses exact DP over full face-cost buckets or high-precision exact enumeration / DP.
 * Specifically:
 * - For A = 0: Exact O(N^3) DP over (gross, tens, nines) — 100% exact for all N <= 21.
 * - For A = 1: Exact O(N^3) DP tracking (gross, hasTPlus1, tens, nines) — 100% exact for all N <= 21.
 * - For A >= 2: Exact multinomial DP over counts of faces <=T, T+1, T+2, T+3, T+4, 10 (fast for N <= 21 via state compression).
 */
export function solveExactFixedThreshold(config: DiceConfig): ExactDistributionResult {
  const N = Math.max(1, Math.min(21, Math.floor(config.pool)));
  const T = config.threshold;
  const D = Math.floor(config.difficulty);
  const A = Math.max(0, Math.min(4, Math.floor(config.aufwertung)));
  const vdb = config.verbesserteDurchbrueche;

  // For A === 0 or A === 1, use direct exact DP over (gross, convertible, tens, nines).
  // For A >= 2, use exact DP over face-distance buckets (c1 = count(T+1), c2 = count(T+2), c3 = count(T+3), c4 = count(T+4))
  // capped at what A pips can actually consume!
  const netPmf = new Array<number>(8).fill(0);
  let pSuccess = 0;
  let pFumble = 0;
  let pBreakthrough = 0;
  let pZeroZeroAmbiguity = 0;
  let expectedGross = 0;

  if (A === 0) {
    // 4-outcome multinomial per die:
    //   0: <= T        (p = T / 10)
    //   1: == 10       (p = 0.1)
    //   2: == 9 (if vdb) (p = 0.1)
    //   3: other       (p = (9 - T - (vdb ? 1 : 0)) / 10)
    const pSucc = T / 10;
    const pTen = 0.1;
    const pNine = vdb ? 0.1 : 0;
    const pOther = (10 - T - 1 - (vdb ? 1 : 0)) / 10;

    // DP map keyed by (g, t, n9)
    let dp = new Map<number, number>();
    dp.set(0, 1);
    const stride1 = N + 1;
    const stride2 = stride1 * stride1;

    for (let step = 0; step < N; step++) {
      const next = new Map<number, number>();
      for (const [key, prob] of dp.entries()) {
        const n9 = Math.floor(key / stride2);
        const rem = key - n9 * stride2;
        const t = Math.floor(rem / stride1);
        const g = rem - t * stride1;

        const add = (ng: number, nt: number, nn9: number, dpProb: number) => {
          const nk = ng + nt * stride1 + nn9 * stride2;
          next.set(nk, (next.get(nk) ?? 0) + dpProb);
        };

        add(g + 1, t, n9, prob * pSucc);
        add(g, t + 1, n9, prob * pTen);
        if (pNine > 0) add(g, t, n9 + 1, prob * pNine);
        if (pOther > 0) add(g, t, n9, prob * pOther);
      }
      dp = next;
    }

    for (const [key, prob] of dp.entries()) {
      const n9 = Math.floor(key / stride2);
      const rem = key - n9 * stride2;
      const t = Math.floor(rem / stride1);
      const g = rem - t * stride1;

      const isFumble = t > g;
      const crit = vdb ? t + n9 : t;
      const net = computeNetSuccesses(g, D, isFumble);

      expectedGross += g * prob;
      netPmf[net] += prob;
      if (isFumble) pFumble += prob;
      if (net >= 1) pSuccess += prob;
      if (!isFumble && g >= 1 && g === crit) pBreakthrough += prob;
      if (g === 0 && crit === 0) pZeroZeroAmbiguity += prob;
    }
  } else {
    // Exact DP with Aufwertung A in 1..4.
    // A die at distance d = face - T (for 1 <= d <= A and face < 10) can be converted for d pips.
    // Maximum number of dice of distance d that can EVER be used with budget A is floor(A / d).
    // Note: if vdb is true and T + d === 9, converting that 9 reduces n9 by 1.
    const maxC1 = A; // cap count of d=1 dice at A
    const maxC2 = Math.floor(A / 2); // cap count of d=2 dice at floor(A/2)
    const maxC3 = Math.floor(A / 3);
    const maxC4 = Math.floor(A / 4);

    // Determine which distances exist below face 10
    const hasD = [false, T + 1 < 10 && A >= 1, T + 2 < 10 && A >= 2, T + 3 < 10 && A >= 3, T + 4 < 10 && A >= 4];
    const dCount = (hasD[1] ? 1 : 0) + (hasD[2] ? 1 : 0) + (hasD[3] ? 1 : 0) + (hasD[4] ? 1 : 0);
    const nineIsDist = vdb && 9 - T >= 1 && 9 - T <= 4 && hasD[9 - T] ? 9 - T : 0;
    const trackSeparateNine = vdb && nineIsDist === 0; // face 9 is not in convertible distances

    const pSucc = T / 10;
    const pTen = 0.1;
    const pD = 0.1;
    const pSepNine = trackSeparateNine ? 0.1 : 0;
    const pOther = Math.max(0, (10 - T - 1 - dCount - (trackSeparateNine ? 1 : 0)) / 10);

    // Encode state as string or packed integer.
    // Since N <= 21, maxC1 <= 4, maxC2 <= 2, maxC3 <= 1, maxC4 <= 1, state space is tiny (< 15k states).
    const b1 = maxC1 + 1;
    const b2 = maxC2 + 1;
    const b3 = maxC3 + 1;
    const b4 = maxC4 + 1;
    const bG = N + 1;
    const bT = N + 1;

    const encode = (g: number, t: number, n9: number, c1: number, c2: number, c3: number, c4: number) =>
      ((((((n9 * bT + t) * bG + g) * b1 + c1) * b2 + c2) * b3 + c3) * b4 + c4);

    let dp = new Map<number, number>();
    dp.set(encode(0, 0, 0, 0, 0, 0, 0), 1);

    for (let step = 0; step < N; step++) {
      const next = new Map<number, number>();
      const add = (key: number, p: number) => {
        next.set(key, (next.get(key) ?? 0) + p);
      };

      for (const [key, prob] of dp.entries()) {
        let tmp = key;
        const c4 = tmp % b4;
        tmp = (tmp - c4) / b4;
        const c3 = tmp % b3;
        tmp = (tmp - c3) / b3;
        const c2 = tmp % b2;
        tmp = (tmp - c2) / b2;
        const c1 = tmp % b1;
        tmp = (tmp - c1) / b1;
        const g = tmp % bG;
        tmp = (tmp - g) / bG;
        const t = tmp % bT;
        const n9 = (tmp - t) / bT;

        // <= T
        add(encode(g + 1, t, n9, c1, c2, c3, c4), prob * pSucc);
        // == 10
        add(encode(g, t + 1, n9, c1, c2, c3, c4), prob * pTen);
        // convertible distances 1..4
        if (hasD[1]) {
          add(
            encode(g, t, nineIsDist === 1 ? n9 + 1 : n9, Math.min(maxC1, c1 + 1), c2, c3, c4),
            prob * pD
          );
        }
        if (hasD[2]) {
          add(
            encode(g, t, nineIsDist === 2 ? n9 + 1 : n9, c1, Math.min(maxC2, c2 + 1), c3, c4),
            prob * pD
          );
        }
        if (hasD[3]) {
          add(
            encode(g, t, nineIsDist === 3 ? n9 + 1 : n9, c1, c2, Math.min(maxC3, c3 + 1), c4),
            prob * pD
          );
        }
        if (hasD[4]) {
          add(
            encode(g, t, nineIsDist === 4 ? n9 + 1 : n9, c1, c2, c3, Math.min(maxC4, c4 + 1)),
            prob * pD
          );
        }
        if (trackSeparateNine) {
          add(encode(g, t, n9 + 1, c1, c2, c3, c4), prob * pSepNine);
        }
        if (pOther > 0) {
          add(encode(g, t, n9, c1, c2, c3, c4), prob * pOther);
        }
      }
      dp = next;
    }

    for (const [key, prob] of dp.entries()) {
      let tmp = key;
      const c4 = tmp % b4;
      tmp = (tmp - c4) / b4;
      const c3 = tmp % b3;
      tmp = (tmp - c3) / b3;
      const c2 = tmp % b2;
      tmp = (tmp - c2) / b2;
      const c1 = tmp % b1;
      tmp = (tmp - c1) / b1;
      let g = tmp % bG;
      tmp = (tmp - g) / bG;
      const t = tmp % bT;
      let n9 = (tmp - t) / bT;

      // Apply A pips greedily from smallest distance 1 -> 4
      let remA = A;
      const use1 = Math.min(c1, remA);
      remA -= use1;
      g += use1;
      if (nineIsDist === 1) n9 = Math.max(0, n9 - use1);

      const use2 = Math.min(c2, Math.floor(remA / 2));
      remA -= use2 * 2;
      g += use2;
      if (nineIsDist === 2) n9 = Math.max(0, n9 - use2);

      const use3 = Math.min(c3, Math.floor(remA / 3));
      remA -= use3 * 3;
      g += use3;
      if (nineIsDist === 3) n9 = Math.max(0, n9 - use3);

      const use4 = Math.min(c4, Math.floor(remA / 4));
      remA -= use4 * 4;
      g += use4;
      if (nineIsDist === 4) n9 = Math.max(0, n9 - use4);

      const isFumble = t > g;
      const crit = vdb ? t + n9 : t;
      const net = computeNetSuccesses(g, D, isFumble);

      expectedGross += g * prob;
      netPmf[net] += prob;
      if (isFumble) pFumble += prob;
      if (net >= 1) pSuccess += prob;
      if (!isFumble && g >= 1 && g === crit) pBreakthrough += prob;
      if (g === 0 && crit === 0) pZeroZeroAmbiguity += prob;
    }
  }

  let expectedNet = 0;
  for (let k = 0; k < netPmf.length; k++) {
    expectedNet += k * netPmf[k];
  }
  let variance = 0;
  for (let k = 0; k < netPmf.length; k++) {
    const diff = k - expectedNet;
    variance += diff * diff * netPmf[k];
  }

  return {
    pool: N,
    threshold: T,
    difficulty: D,
    aufwertung: A,
    verbesserteDurchbrueche: vdb,
    netPmf,
    pSuccess,
    pFumble,
    pBreakthrough,
    pZeroZeroAmbiguity,
    expectedNet,
    expectedGross,
    stdNet: Math.sqrt(Math.max(0, variance)),
    netPerAkp: expectedNet / T,
  };
}

/**
 * Exact marginal comparison: +1 Die vs +1 Aufwertung across pools N = 1..15 and thresholds T = 1..5.
 * Proves mathematically where Aufwertung strictly dominates adding a die.
 */
export function computeAufwertungCrossoverMatrix(
  maxPool = 14,
  difficulty = 0
): CrossoverRow[] {
  const rows: CrossoverRow[] = [];
  const thresholds: Threshold[] = [1, 2, 3, 4, 5];

  for (const T of thresholds) {
    for (let N = 1; N <= maxPool; N++) {
      const base = solveExactFixedThreshold({
        pool: N,
        threshold: T,
        difficulty,
        aufwertung: 0,
        verbesserteDurchbrueche: false,
      });
      const plusDie = solveExactFixedThreshold({
        pool: N + 1,
        threshold: T,
        difficulty,
        aufwertung: 0,
        verbesserteDurchbrueche: false,
      });
      const plusAuf = solveExactFixedThreshold({
        pool: N,
        threshold: T,
        difficulty,
        aufwertung: 1,
        verbesserteDurchbrueche: false,
      });

      const deltaGrossAddDie = T / 10;
      const deltaGrossAufwertung1 = 1 - Math.pow(0.9, N);
      const deltaNetAddDie = plusDie.expectedNet - base.expectedNet;
      const deltaNetAufwertung1 = plusAuf.expectedNet - base.expectedNet;

      rows.push({
        pool: N,
        threshold: T,
        deltaGrossAddDie,
        deltaGrossAufwertung1,
        deltaNetAddDie,
        deltaNetAufwertung1,
        deltaFumbleAddDie: plusDie.pFumble - base.pFumble,
        deltaFumbleAufwertung1: plusAuf.pFumble - base.pFumble,
        aufwertungDominates: deltaNetAufwertung1 > deltaNetAddDie,
      });
    }
  }
  return rows;
}

/**
 * Monte Carlo solver for post-roll adaptive threshold choice (T in {1..5}).
 * Because Spirit Engine lets players inspect rolled dice BEFORE picking T,
 * optimal tactical play selects T per-roll rather than committing to a fixed T.
 */
export function simulateAdaptiveThreshold(params: {
  pool: number;
  difficulty: number;
  aufwertung: number;
  verbesserteDurchbrueche: boolean;
  policy: ThresholdPolicy;
  fixedThreshold?: Threshold;
  trials?: number;
  seed?: number;
}): AdaptivePolicyResult {
  const N = Math.max(1, Math.min(21, Math.floor(params.pool)));
  const D = Math.floor(params.difficulty);
  const A = Math.max(0, Math.min(4, Math.floor(params.aufwertung)));
  const vdb = params.verbesserteDurchbrueche;
  const policy = params.policy;
  const fixedT: Threshold = params.fixedThreshold ?? 3;
  const trials = params.trials ?? 12000;
  const rng = createRng(params.seed ?? 13211599);

  if (policy === 'fixed') {
    const exact = solveExactFixedThreshold({
      pool: N,
      threshold: fixedT,
      difficulty: D,
      aufwertung: A,
      verbesserteDurchbrueche: vdb,
    });
    const usage: Record<Threshold, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    usage[fixedT] = 1;
    return {
      pool: N,
      difficulty: D,
      aufwertung: A,
      verbesserteDurchbrueche: vdb,
      policy,
      trials: 0,
      netPmf: exact.netPmf,
      thresholdUsage: usage,
      pSuccess: exact.pSuccess,
      pFumble: exact.pFumble,
      pBreakthrough: exact.pBreakthrough,
      expectedNet: exact.expectedNet,
      expectedAkp: fixedT,
      netPerAkp: exact.netPerAkp,
    };
  }

  const netCounts = new Array<number>(8).fill(0);
  const tCounts: Record<Threshold, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let succCount = 0;
  let fumbleCount = 0;
  let btCount = 0;
  let sumNet = 0;
  let sumAkp = 0;

  const thresholds: Threshold[] = [1, 2, 3, 4, 5];

  for (let i = 0; i < trials; i++) {
    const dice = rollD10Pool(N, rng);

    let bestT: Threshold = 3;
    let bestEval = evaluateRollAtThreshold(dice, 3, D, A, vdb);
    let bestScore = -Infinity;

    for (const T of thresholds) {
      const ev = evaluateRollAtThreshold(dice, T, D, A, vdb);
      let score = 0;

      if (policy === 'maxNet') {
        // Maximize net successes; break ties by avoiding fumble, then lower Akp
        score = ev.net * 100 - (ev.isFumble ? 50 : 0) - T * 0.5;
      } else if (policy === 'maxEfficiency') {
        // Maximize net / T (net successes per Akp); avoid fumble if any non-fumble exists
        const eff = ev.net / T;
        score = eff * 100 - (ev.isFumble ? 80 : 0) + (ev.net >= 1 ? 5 : 0) - T * 0.01;
      } else {
        // avoidFumble: prioritize non-fumble + at least 1 net success at minimum Akp
        score =
          (ev.isFumble ? -1000 : 0) +
          (ev.net >= 1 ? 200 : 0) +
          ev.net * 2 -
          T * 10;
      }

      if (score > bestScore) {
        bestScore = score;
        bestT = T;
        bestEval = ev;
      }
    }

    // Rulebook p. 6: If probe fails with 0 successes, Akp spent is max threshold (5) if trying all the way,
    // or chosen T when player picks lowest T to fail fast; in combat players picking T spend T Akp.
    // Specifically for failed probes (net === 0 && !fumble), rulebook p. 6 states "maximal geltenden Schwellenwert" (5).
    const akpSpent = bestEval.net === 0 && !bestEval.isFumble && policy === 'maxNet' ? 5 : bestT;

    tCounts[bestT]++;
    netCounts[bestEval.net]++;
    if (bestEval.net >= 1) succCount++;
    if (bestEval.isFumble) fumbleCount++;
    if (bestEval.isBreakthrough) btCount++;
    sumNet += bestEval.net;
    sumAkp += akpSpent;
  }

  const netPmf = netCounts.map((c) => c / trials);
  const thresholdUsage: Record<Threshold, number> = {
    1: tCounts[1] / trials,
    2: tCounts[2] / trials,
    3: tCounts[3] / trials,
    4: tCounts[4] / trials,
    5: tCounts[5] / trials,
  };
  const expectedNet = sumNet / trials;
  const expectedAkp = sumAkp / trials;

  return {
    pool: N,
    difficulty: D,
    aufwertung: A,
    verbesserteDurchbrueche: vdb,
    policy,
    trials,
    netPmf,
    thresholdUsage,
    pSuccess: succCount / trials,
    pFumble: fumbleCount / trials,
    pBreakthrough: btCount / trials,
    expectedNet,
    expectedAkp,
    netPerAkp: expectedAkp > 0 ? expectedNet / expectedAkp : 0,
  };
}
