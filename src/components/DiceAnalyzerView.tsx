import { useMemo, useState } from 'react';
import {
  Threshold,
  ThresholdPolicy,
  computeAufwertungCrossoverMatrix,
  simulateAdaptiveThreshold,
  solveExactFixedThreshold,
} from '../engine/dice.ts';

const THRESHOLDS: Threshold[] = [1, 2, 3, 4, 5];

const POLICY_LABELS: Record<ThresholdPolicy, string> = {
  fixed: 'Fixed Threshold (Exact DP)',
  maxNet: 'Adaptive: Maximize Net Successes',
  maxEfficiency: 'Adaptive: Maximize Net / Akp',
  avoidFumble: 'Adaptive: Minimize Fumble Risk',
};

export function DiceAnalyzerView() {
  const [pool, setPool] = useState<number>(8);
  const [threshold, setThreshold] = useState<Threshold>(3);
  const [difficulty, setDifficulty] = useState<number>(0);
  const [aufwertung, setAufwertung] = useState<number>(0);
  const [vdb, setVdb] = useState<boolean>(false);
  const [policy, setPolicy] = useState<ThresholdPolicy>('fixed');
  const [hoveredNet, setHoveredNet] = useState<number | null>(null);
  const [hoveredCrossPool, setHoveredCrossPool] = useState<number | null>(null);

  const exact = useMemo(
    () =>
      solveExactFixedThreshold({
        pool,
        threshold,
        difficulty,
        aufwertung,
        verbesserteDurchbrueche: vdb,
      }),
    [pool, threshold, difficulty, aufwertung, vdb]
  );

  const adaptive = useMemo(() => {
    if (policy === 'fixed') return null;
    return simulateAdaptiveThreshold({
      pool,
      difficulty,
      aufwertung,
      verbesserteDurchbrueche: vdb,
      policy,
      fixedThreshold: threshold,
      trials: 12000,
      seed: 91011,
    });
  }, [pool, threshold, difficulty, aufwertung, vdb, policy]);

  const thresholdSweep = useMemo(
    () =>
      THRESHOLDS.map((t) =>
        solveExactFixedThreshold({
          pool,
          threshold: t,
          difficulty,
          aufwertung,
          verbesserteDurchbrueche: vdb,
        })
      ),
    [pool, difficulty, aufwertung, vdb]
  );

  const crossoverRows = useMemo(() => {
    const all = computeAufwertungCrossoverMatrix(14, difficulty);
    return all.filter((r) => r.threshold === threshold);
  }, [threshold, difficulty]);

  const firstCrossover = useMemo(
    () => crossoverRows.find((r) => r.aufwertungDominates)?.pool ?? null,
    [crossoverRows]
  );

  const activePmf = adaptive ? adaptive.netPmf : exact.netPmf;
  const maxPmf = Math.max(0.05, ...activePmf);

  // Cumulative P(Net >= k)
  const cumulativeAtLeast = useMemo(() => {
    const cum: number[] = new Array(activePmf.length).fill(0);
    let running = 0;
    for (let i = activePmf.length - 1; i >= 0; i--) {
      running += activePmf[i];
      cum[i] = running;
    }
    return cum;
  }, [activePmf]);

  const maxCrossVal = useMemo(() => {
    let m = 0.6;
    for (const r of crossoverRows) {
      m = Math.max(m, r.deltaNetAddDie, r.deltaNetAufwertung1);
    }
    return Math.ceil(m * 10) / 10;
  }, [crossoverRows]);

  const displaySuccess = adaptive ? adaptive.pSuccess : exact.pSuccess;
  const displayNet = adaptive ? adaptive.expectedNet : exact.expectedNet;
  const displayFumble = adaptive ? adaptive.pFumble : exact.pFumble;
  const displayBreak = adaptive ? adaptive.pBreakthrough : exact.pBreakthrough;
  const displayEff = adaptive ? adaptive.netPerAkp : exact.netPerAkp;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
          Dice Engine &amp; Talent Combinatorics
        </h1>
        <p className="mt-1 text-sm text-[#475569] max-w-3xl">
          Exact dynamic programming over <span className="font-mono text-[#0F172A]">N</span>d10 threshold pools
          with post-roll <span className="font-mono text-[#0F172A]">Aufwertung</span> pips,{' '}
          <span className="font-mono text-[#0F172A]">Verbesserte Durchbrüche</span> (9s+10s), and adaptive post-roll
          threshold selection (pp. 5–6, 25–26).
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Parameter Rail */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 p-5 space-y-5 lg:sticky lg:top-20">
          <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F172A]">Probe Parameters</h2>
            <button
              type="button"
              onClick={() => {
                setPool(8);
                setThreshold(3);
                setDifficulty(0);
                setAufwertung(0);
                setVdb(false);
                setPolicy('fixed');
              }}
              className="text-xs font-mono text-[#2563EB] hover:underline cursor-pointer"
            >
              Reset defaults
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor="dice-pool-range" className="font-medium text-[#0F172A]">
                  Dice Pool (N)
                </label>
                <span className="font-mono font-semibold text-[#0F172A] tabular-nums">{pool}d10</span>
              </div>
              <input
                id="dice-pool-range"
                type="range"
                min={1}
                max={15}
                value={pool}
                onChange={(e) => setPool(Number(e.target.value))}
                className="w-full accent-[#2563EB] cursor-pointer"
              />
              <div className="flex justify-between font-mono text-[10px] text-[#475569] tabular-nums">
                <span>1d10</span>
                <span>6 (Geübt)</span>
                <span>10 (Bewährt)</span>
                <span>15</span>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-[#0F172A]">Threshold (T / Akp)</span>
                <span className="font-mono font-semibold text-[#0F172A] tabular-nums">T = {threshold} ({threshold * 3}s)</span>
              </div>
              <div className="grid grid-cols-5 border border-slate-200 divide-x divide-slate-200">
                {THRESHOLDS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={threshold === t}
                    onClick={() => setThreshold(t)}
                    className={`py-1.5 font-mono text-xs font-medium cursor-pointer transition-colors ${
                      threshold === t
                        ? 'bg-[#2563EB] text-white'
                        : 'bg-white text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                    }`}
                  >
                    T={t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor="dice-diff-range" className="font-medium text-[#0F172A]">
                  Difficulty / Target P.Abw (D)
                </label>
                <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                  {difficulty > 0 ? `+${difficulty}` : difficulty}
                </span>
              </div>
              <input
                id="dice-diff-range"
                type="range"
                min={-3}
                max={4}
                value={difficulty}
                onChange={(e) => setDifficulty(Number(e.target.value))}
                className="w-full accent-[#2563EB] cursor-pointer"
              />
              <div className="flex justify-between font-mono text-[10px] text-[#475569] tabular-nums">
                <span>-3 (Auto +3)</span>
                <span>0</span>
                <span>+4</span>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor="dice-auf-range" className="font-medium text-[#0F172A]">
                  Aufwertung Ranks (p. 25)
                </label>
                <span className="font-mono font-semibold text-[#2563EB] tabular-nums">{aufwertung} / 4</span>
              </div>
              <input
                id="dice-auf-range"
                type="range"
                min={0}
                max={4}
                value={aufwertung}
                onChange={(e) => setAufwertung(Number(e.target.value))}
                className="w-full accent-[#2563EB] cursor-pointer"
              />
              <div className="flex justify-between font-mono text-[10px] text-[#475569] tabular-nums">
                <span>0</span>
                <span>1</span>
                <span>2 (Patch Cap)</span>
                <span>3</span>
                <span>4 (Raw)</span>
              </div>
            </div>

            <div className="pt-1 border-t border-slate-100">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={vdb}
                  onChange={(e) => setVdb(e.target.checked)}
                  className="mt-0.5 accent-[#2563EB] cursor-pointer"
                />
                <span>
                  <span className="block text-xs font-medium text-[#0F172A]">
                    Verbesserte Durchbrüche (p. 26)
                  </span>
                  <span className="block text-[11px] text-[#475569]">
                    Compares Gross Successes against count of 9s + 10s instead of 10s only.
                  </span>
                </span>
              </label>
            </div>

            <div className="pt-1 border-t border-slate-100">
              <label htmlFor="dice-policy-select" className="block text-xs font-medium text-[#0F172A] mb-1">
                Post-Roll Threshold Policy
              </label>
              <select
                id="dice-policy-select"
                value={policy}
                onChange={(e) => setPolicy(e.target.value as ThresholdPolicy)}
                className="w-full border border-slate-200 bg-white px-2.5 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
              >
                {(Object.keys(POLICY_LABELS) as ThresholdPolicy[]).map((k) => (
                  <option key={k} value={k}>
                    {POLICY_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {adaptive && (
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#0F172A]">Adaptive T Usage (12k trials)</span>
                <span className="font-mono text-[#475569] tabular-nums">
                  Avg {adaptive.expectedAkp.toFixed(2)} Akp
                </span>
              </div>
              <div className="space-y-1.5">
                {THRESHOLDS.map((t) => {
                  const pct = adaptive.thresholdUsage[t] * 100;
                  return (
                    <div key={t} className="flex items-center gap-2 text-xs font-mono tabular-nums">
                      <span className="w-7 text-[#475569]">T={t}</span>
                      <div className="flex-1 h-2 bg-slate-100 overflow-hidden">
                        <div className="h-full bg-[#2563EB]" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-11 text-right text-[#0F172A]">{pct.toFixed(1)}%</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </aside>

        {/* Right Analytical Workspace */}
        <div className="lg:col-span-8 space-y-6">
          {/* 5 Live KPI Cells */}
          <section className="grid grid-cols-2 sm:grid-cols-5 gap-px bg-slate-200 border border-slate-200">
            <div className="bg-white p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#475569]">P(Success)</div>
              <div className="mt-1 font-mono text-xl font-semibold text-[#059669] tabular-nums">
                {(displaySuccess * 100).toFixed(1)}%
              </div>
            </div>
            <div className="bg-white p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#475569]">E[Net]</div>
              <div className="mt-1 font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
                {displayNet.toFixed(2)}
              </div>
            </div>
            <div className="bg-white p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#475569]">P(Fumble)</div>
              <div className="mt-1 font-mono text-xl font-semibold text-[#DC2626] tabular-nums">
                {(displayFumble * 100).toFixed(1)}%
              </div>
            </div>
            <div className="bg-white p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#475569]">P(Durchbruch)</div>
              <div className="mt-1 font-mono text-xl font-semibold text-[#6366F1] tabular-nums">
                {(displayBreak * 100).toFixed(1)}%
              </div>
            </div>
            <div className="bg-white p-4 col-span-2 sm:col-span-1">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#475569]">Net / Akp</div>
              <div className="mt-1 font-mono text-xl font-semibold text-[#2563EB] tabular-nums">
                {displayEff.toFixed(2)}
              </div>
            </div>
          </section>

          {/* Chart 1: Interactive Net Success PMF */}
          <section className="bg-white border border-slate-200 p-5">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between mb-3">
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Net Success Probability Mass Function (0 to 7 Cap)
                </h3>
                <p className="text-xs text-[#475569]">
                  Hover a bar for exact PMF and cumulative <span className="font-mono">P(Net ≥ k)</span>.
                  {exact.pZeroZeroAmbiguity > 0.001 && policy === 'fixed' && (
                    <span className="ml-1 font-mono text-[#D97706]">
                      (0=0 ambiguity mass: {(exact.pZeroZeroAmbiguity * 100).toFixed(1)}%)
                    </span>
                  )}
                </p>
              </div>
              <div className="font-mono text-xs text-[#0F172A] tabular-nums">
                {hoveredNet !== null ? (
                  <span>
                    Net {hoveredNet}: <strong>{(activePmf[hoveredNet] * 100).toFixed(2)}%</strong> · P(≥{hoveredNet}) ={' '}
                    <strong>{(cumulativeAtLeast[hoveredNet] * 100).toFixed(2)}%</strong>
                  </span>
                ) : (
                  <span className="text-[#475569]">
                    σ = {exact.stdNet.toFixed(2)} · Gross = {exact.expectedGross.toFixed(2)}
                  </span>
                )}
              </div>
            </div>

            <svg viewBox="0 0 680 230" className="w-full h-auto block" role="img" aria-label="Net success PMF bar chart">
              {/* Grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const val = frac * maxPmf;
                const y = 192 - frac * 160;
                return (
                  <g key={frac}>
                    <line x1={52} y1={y} x2={660} y2={y} stroke="#E2E8F0" strokeWidth={1} />
                    <text
                      x={44}
                      y={y + 4}
                      textAnchor="end"
                      fontSize={10}
                      className="font-mono fill-[#475569]"
                    >
                      {(val * 100).toFixed(0)}%
                    </text>
                  </g>
                );
              })}

              {activePmf.map((p, k) => {
                const slot = (660 - 52) / activePmf.length;
                const cx = 52 + (k + 0.5) * slot;
                const bw = slot * 0.58;
                const h = (p / maxPmf) * 160;
                const y = 192 - h;
                const isHover = hoveredNet === k;
                const fill = k === 0 ? '#94A3B8' : isHover ? '#1D4ED8' : '#2563EB';
                return (
                  <g
                    key={k}
                    onMouseEnter={() => setHoveredNet(k)}
                    onMouseLeave={() => setHoveredNet(null)}
                    className="cursor-pointer"
                  >
                    <rect x={cx - bw / 2} y={y} width={bw} height={Math.max(1, h)} fill={fill} rx={1.5} />
                    <text
                      x={cx}
                      y={Math.max(14, y - 5)}
                      textAnchor="middle"
                      fontSize={10}
                      className="font-mono fill-[#0F172A]"
                    >
                      {(p * 100).toFixed(1)}%
                    </text>
                    <text x={cx} y={210} textAnchor="middle" fontSize={10} className="font-mono fill-[#475569]">
                      {k === 0 ? '0 (Fail)' : k === 7 ? '7 (Cap)' : `${k}`}
                    </text>
                  </g>
                );
              })}
              <line x1={52} y1={192} x2={660} y2={192} stroke="#94A3B8" strokeWidth={1} />
            </svg>
          </section>

          {/* Chart 2: Exact +1 Aufwertung vs +1 Die Crossover Curve */}
          <section className="bg-white border border-slate-200 p-5">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between mb-3">
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  +1 Aufwertung vs +1 Extra Die Marginal Gain (T={threshold}, Diff {difficulty >= 0 ? `+${difficulty}` : difficulty})
                </h3>
                <p className="text-xs text-[#475569]">
                  {firstCrossover !== null
                    ? `Aufwertung strictly dominates adding a die starting at N = ${firstCrossover} dice.`
                    : 'Adding a die dominates across N = 1..14 at this threshold/difficulty.'}
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-mono">
                <span className="inline-flex items-center gap-1.5 text-[#2563EB]">
                  <span className="w-3 h-0.5 bg-[#2563EB] inline-block" /> +1 Aufwertung
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                  <span className="w-3 h-0.5 bg-[#64748B] inline-block" /> +1 d10
                </span>
              </div>
            </div>

            <svg viewBox="0 0 680 235" className="w-full h-auto block" role="img" aria-label="Aufwertung crossover line chart">
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const v = frac * maxCrossVal;
                const y = 196 - frac * 166;
                return (
                  <g key={frac}>
                    <line x1={52} y1={y} x2={660} y2={y} stroke="#E2E8F0" strokeWidth={1} />
                    <text x={44} y={y + 4} textAnchor="end" fontSize={10} className="font-mono fill-[#475569]">
                      +{v.toFixed(2)}
                    </text>
                  </g>
                );
              })}

              {/* Crossover region highlight */}
              {firstCrossover !== null && (
                <rect
                  x={52 + ((firstCrossover - 1) / 13) * (660 - 52)}
                  y={30}
                  width={660 - (52 + ((firstCrossover - 1) / 13) * (660 - 52))}
                  height={166}
                  fill="#EFF6FF"
                  opacity={0.7}
                />
              )}

              {/* +1 Die polyline */}
              <polyline
                fill="none"
                stroke="#64748B"
                strokeWidth={2}
                strokeDasharray="5,4"
                points={crossoverRows
                  .map((r) => {
                    const x = 52 + ((r.pool - 1) / 13) * (660 - 52);
                    const y = 196 - (Math.max(0, r.deltaNetAddDie) / maxCrossVal) * 166;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
              />

              {/* +1 Aufwertung polyline */}
              <polyline
                fill="none"
                stroke="#2563EB"
                strokeWidth={2.5}
                points={crossoverRows
                  .map((r) => {
                    const x = 52 + ((r.pool - 1) / 13) * (660 - 52);
                    const y = 196 - (Math.max(0, r.deltaNetAufwertung1) / maxCrossVal) * 166;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
              />

              {/* Interactive Points */}
              {crossoverRows.map((r) => {
                const x = 52 + ((r.pool - 1) / 13) * (660 - 52);
                const yAuf = 196 - (Math.max(0, r.deltaNetAufwertung1) / maxCrossVal) * 166;
                const yDie = 196 - (Math.max(0, r.deltaNetAddDie) / maxCrossVal) * 166;
                const isSelected = r.pool === pool || r.pool === hoveredCrossPool;
                return (
                  <g
                    key={r.pool}
                    onMouseEnter={() => setHoveredCrossPool(r.pool)}
                    onMouseLeave={() => setHoveredCrossPool(null)}
                    className="cursor-pointer"
                  >
                    <circle cx={x} cy={yAuf} r={isSelected ? 4.5 : 3} fill="#2563EB" />
                    <circle cx={x} cy={yDie} r={isSelected ? 4 : 2.5} fill="#64748B" />
                    <text x={x} y={214} textAnchor="middle" fontSize={10} className="font-mono fill-[#475569]">
                      {r.pool}
                    </text>
                  </g>
                );
              })}

              <line x1={52} y1={196} x2={660} y2={196} stroke="#94A3B8" strokeWidth={1} />
              <text x={356} y={230} textAnchor="middle" fontSize={10} className="font-mono fill-[#475569]">
                Dice Pool Size (N d10)
              </text>
            </svg>

            {(() => {
              const targetPool = hoveredCrossPool ?? Math.min(14, pool);
              const row = crossoverRows.find((r) => r.pool === targetPool);
              if (!row) return null;
              return (
                <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap gap-x-6 gap-y-1 font-mono text-xs tabular-nums">
                  <span className="text-[#0F172A] font-semibold">Pool N={row.pool}:</span>
                  <span className="text-[#2563EB]">
                    +1 Aufwertung: +{row.deltaNetAufwertung1.toFixed(3)} net ({(row.deltaFumbleAufwertung1 * 100).toFixed(2)}pp fumble)
                  </span>
                  <span className="text-[#475569]">
                    +1 Die: +{row.deltaNetAddDie.toFixed(3)} net ({(row.deltaFumbleAddDie * 100).toFixed(2)}pp fumble)
                  </span>
                  <span className={row.aufwertungDominates ? 'text-[#059669] font-semibold' : 'text-[#475569]'}>
                    {row.aufwertungDominates ? 'Aufwertung dominates' : '+1 Die dominates'}
                  </span>
                </div>
              );
            })()}
          </section>

          {/* Threshold T=1..5 Comparative Table */}
          <section className="bg-white border border-slate-200">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Threshold Trade-off Matrix ({pool}d10 · Diff {difficulty >= 0 ? `+${difficulty}` : difficulty} · Aufwertung {aufwertung}
                {vdb ? ' · Verb. Durchbrüche' : ''})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[#475569] font-mono">
                    <th className="py-2.5 px-4 font-medium">Threshold</th>
                    <th className="py-2.5 px-4 font-medium text-right">P(Success)</th>
                    <th className="py-2.5 px-4 font-medium text-right">E[Net]</th>
                    <th className="py-2.5 px-4 font-medium text-right">Net / Akp</th>
                    <th className="py-2.5 px-4 font-medium text-right">P(Fumble)</th>
                    <th className="py-2.5 px-4 font-medium text-right">P(Durchbruch)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                  {thresholdSweep.map((row) => {
                    const isCurrent = row.threshold === threshold;
                    return (
                      <tr key={row.threshold} className={isCurrent ? 'bg-blue-50/60' : 'hover:bg-[#F8FAFC]'}>
                        <td className="py-2.5 px-4 font-semibold text-[#0F172A]">
                          T={row.threshold} ({row.threshold} Akp)
                        </td>
                        <td className="py-2.5 px-4 text-right text-[#059669]">
                          {(row.pSuccess * 100).toFixed(1)}%
                        </td>
                        <td className="py-2.5 px-4 text-right text-[#0F172A]">{row.expectedNet.toFixed(2)}</td>
                        <td className="py-2.5 px-4 text-right font-semibold text-[#2563EB]">
                          {row.netPerAkp.toFixed(3)}
                        </td>
                        <td className="py-2.5 px-4 text-right text-[#DC2626]">
                          {(row.pFumble * 100).toFixed(1)}%
                        </td>
                        <td className="py-2.5 px-4 text-right text-[#6366F1]">
                          {(row.pBreakthrough * 100).toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
