/**
 * Spirit Engine Alpha 13.2.11599 — Combat, Weapon Efficiency, Defense & Gefechtsbogen Simulator
 * Verified against pp. 41-55, 98-109, 121-135.
 */

import {
  ARMORS,
  ArmorSpec,
  BESTIARY,
  BestiaryEntry,
  WEAPONS,
  WeaponSpec,
} from './catalog.ts';
import {
  Threshold,
  computeNetSuccesses,
  createRng,
  evaluateRollAtThreshold,
  rollD10Pool,
  solveExactFixedThreshold,
} from './dice.ts';

export interface WeaponMetrics {
  weapon: WeaponSpec;
  pool: number;
  targetPAbw: number;
  aufwertung: number;
  bestThreshold: Threshold;
  /** Expected damage on a single attack at optimal T */
  expectedDamage: number;
  /** Peak Damage per Action Point (expectedDamage / bestThreshold) ignoring reloads */
  peakDpa: number;
  /** Sustained DPA incorporating reload cycle (magSize shots + reloadAkp) */
  sustainedDpa: number;
  /** Sustained DPA when using max available Schnellfeuer burst (SF1: -1 diff @ 5 rds, SF2+: -2 diff @ 10 rds) */
  burstSustainedDpa: number;
  /** Probability of 1-shot incapacitation (>= 10 damage vs base KV 10) at bestThreshold */
  pOneShotKo: number;
  /** Probability of 1-shot instant death (>= 20 damage vs base KV 10) at bestThreshold */
  pInstantKill: number;
  /** Expected damage at net = 1, 2, 3, 4 successes */
  dmgAtNet: [number, number, number, number];
  /** Cost efficiency: sustainedDpa / priceOz */
  dpaPerOz: number;
  /** True if on Pareto frontier (priceOz vs sustainedDpa) within its Melee/Ranged group */
  isParetoOptimal: boolean;
  /** Name of strictly dominating weapon if dominated at <= cost and <= weight */
  dominatedBy: string | null;
}

export interface DefenseComparisonRow {
  armorId: string;
  armorName: string;
  pAbw: number;
  erschPlus: number;
  priceOz: number;
  attackThreshold: Threshold;
  /** Expected incoming damage using Passive Defense only (0 Akp, 0 Erschöpfung) */
  passiveIncomingDmg: number;
  /** Expected incoming damage using Active Defense (max T_def = T_atk, floor = P.Abw) */
  activeIncomingDmg: number;
  /** Expected damage prevented by switching from passive to active defense */
  activeMarginalSaved: number;
  /** Erschöpfung cost per active defense (paying Erschöpfung = T_def + Ersch.+, or Akp -> still pays Ersch.+) */
  exhaustionIfPaidWithExhaustion: number;
  exhaustionIfPaidWithAkp: number;
  /** Number of active defenses before hitting MV=10 (light exhaustion cap) when paying with Exhaustion */
  defensesToExhaustion: number;
}

export interface EncounterPartyConfig {
  partySize: number;
  pcGrad: 3 | 4 | 5 | 7;
  pcKv: number;
  pcMv: number;
  pcPool: number;
  pcDefensePool: number;
  pcInitPool: number;
  pcAufwertung: number;
  pcWeaponId: string;
  pcArmorId: string;
  useActiveDefense: boolean;
}

export interface EncounterSimResult {
  enemy: BestiaryEntry;
  enemyCount: number;
  party: EncounterPartyConfig;
  trials: number;
  partyWinRate: number;
  tpkRate: number;
  avgCasualties: number;
  avgPcDowned: number;
  avgCombatAkp: number;
  avgCombatSeconds: number;
  firstTurnKoRate: number;
  avgEnemyDamageDealt: number;
  avgPartyDamageDealt: number;
  sampleLog: string[];
}

export function calcWeaponDamage(weapon: { s: number; b: number }, net: number): number {
  if (net <= 0) return 0;
  return Math.max(0, net * weapon.s + weapon.b);
}

/**
 * Evaluate full analytical combat metrics for every weapon in the catalog against a target P.Abw.
 */
export function analyzeWeaponCatalog(params?: {
  pool?: number;
  targetPAbw?: number;
  aufwertung?: number;
  weaponOverrides?: Record<string, Partial<WeaponSpec>>;
}): WeaponMetrics[] {
  const pool = params?.pool ?? 8; // Typical Grad 3 combat specialist: Attr 3 + Skill 3 + Spec 2 = 8d10
  const baseTargetPAbw = params?.targetPAbw ?? 1; // Leichte Rüstung baseline
  const aufwertung = params?.aufwertung ?? 0;
  const overrides = params?.weaponOverrides ?? {};
  const thresholds: Threshold[] = [1, 2, 3, 4, 5];

  const metrics: WeaponMetrics[] = WEAPONS.map((rawWeapon) => {
    const weapon = overrides[rawWeapon.id] ? { ...rawWeapon, ...overrides[rawWeapon.id] } : rawWeapon;
    const effPAbw = weapon.doublesTargetArmor ? baseTargetPAbw * 2 : baseTargetPAbw;

    let bestThreshold: Threshold = 3;
    let bestPeakDpa = -1;
    let bestSustainedDpa = -1;
    let bestExpDmg = 0;
    let bestPKo = 0;
    let bestPKill = 0;

    for (const T of thresholds) {
      const dist = solveExactFixedThreshold({
        pool,
        threshold: T,
        difficulty: effPAbw,
        aufwertung,
        verbesserteDurchbrueche: false,
      });

      let expDmg = 0;
      let pKo = 0;
      let pKill = 0;
      for (let net = 1; net <= 7; net++) {
        const dmg = calcWeaponDamage(weapon, net);
        const p = dist.netPmf[net];
        expDmg += dmg * p;
        if (dmg >= 10) pKo += p;
        if (dmg >= 20) pKill += p;
      }

      const peakDpa = expDmg / T;
      const cycleAkp =
        Number.isFinite(weapon.magSize) && weapon.reloadAkp > 0
          ? T + weapon.reloadAkp / weapon.magSize
          : T;
      const sustainedDpa = expDmg / cycleAkp;

      if (sustainedDpa > bestSustainedDpa) {
        bestSustainedDpa = sustainedDpa;
        bestPeakDpa = peakDpa;
        bestThreshold = T;
        bestExpDmg = expDmg;
        bestPKo = pKo;
        bestPKill = pKill;
      }
    }

    // Burst sustained DPA (Schnellfeuer p. 98)
    let burstSustainedDpa = bestSustainedDpa;
    if (weapon.schnellfeuer >= 1 && Number.isFinite(weapon.magSize)) {
      const burstDiffBonus = weapon.schnellfeuer >= 2 && weapon.magSize >= 10 ? 2 : 1;
      const roundsPerBurst = burstDiffBonus === 2 ? 10 : 5;
      const burstsPerMag = Math.max(1, Math.floor(weapon.magSize / roundsPerBurst));
      for (const T of thresholds) {
        const dist = solveExactFixedThreshold({
          pool,
          threshold: T,
          difficulty: effPAbw - burstDiffBonus,
          aufwertung,
          verbesserteDurchbrueche: false,
        });
        let expDmg = 0;
        for (let net = 1; net <= 7; net++) {
          expDmg += calcWeaponDamage(weapon, net) * dist.netPmf[net];
        }
        const cycleAkp = T + weapon.reloadAkp / burstsPerMag;
        const dpa = expDmg / cycleAkp;
        if (dpa > burstSustainedDpa) burstSustainedDpa = dpa;
      }
    }

    return {
      weapon,
      pool,
      targetPAbw: effPAbw,
      aufwertung,
      bestThreshold,
      expectedDamage: bestExpDmg,
      peakDpa: bestPeakDpa,
      sustainedDpa: bestSustainedDpa,
      burstSustainedDpa,
      pOneShotKo: bestPKo,
      pInstantKill: bestPKill,
      dmgAtNet: [
        calcWeaponDamage(weapon, 1),
        calcWeaponDamage(weapon, 2),
        calcWeaponDamage(weapon, 3),
        calcWeaponDamage(weapon, 4),
      ],
      dpaPerOz: weapon.priceOz > 0 ? bestSustainedDpa / weapon.priceOz : 0,
      isParetoOptimal: false,
      dominatedBy: null,
    };
  });

  // Compute Pareto frontier & strict dominance separately for Melee and Ranged (civilian + all)
  for (const m of metrics) {
    let dominatedBy: string | null = null;
    for (const other of metrics) {
      if (other.weapon.id === m.weapon.id) continue;
      if (other.weapon.isRanged !== m.weapon.isRanged) continue;
      if (other.weapon.isWarWeapon && !m.weapon.isWarWeapon) continue;
      // Check if `other` is strictly cheaper/equal AND >= sustainedDpa AND >= rangeM
      const cheaperOrEqual = other.weapon.priceOz <= m.weapon.priceOz;
      const betterDpa = other.sustainedDpa > m.sustainedDpa + 0.02;
      const sameOrBetterRange = other.weapon.rangeM >= m.weapon.rangeM;
      const strictlyCheaperEqualDpa =
        other.weapon.priceOz < m.weapon.priceOz * 0.75 &&
        other.sustainedDpa >= m.sustainedDpa - 0.01 &&
        sameOrBetterRange;

      if ((cheaperOrEqual && betterDpa && sameOrBetterRange) || strictlyCheaperEqualDpa) {
        dominatedBy = other.weapon.name;
        break;
      }
    }
    m.dominatedBy = dominatedBy;
    m.isParetoOptimal = dominatedBy === null;
  }

  return metrics;
}

/**
 * Quantifies Passive Armor Floor vs Active Defense (Ausweichen/Parieren) across T_atk = 1..5.
 * Demonstrates rulebook pp. 44, 46-47, 52, 109 asymmetry:
 * - Active defense threshold is capped at T_def <= T_atk and costs T_def Akp/Erschöpfung + Armor Ersch.+
 * - Passive defense (P.Abw) costs 0 Akp and 0 Erschöpfung and acts as an unconditional floor.
 */
export function analyzeDefenseAsymmetry(params?: {
  attackerPool?: number;
  defenderPool?: number;
  weaponS?: number;
  weaponB?: number;
}): DefenseComparisonRow[] {
  const atkPool = params?.attackerPool ?? 8;
  const defPool = params?.defenderPool ?? 6; // Typical Grad 3 Ausweichen (Geschick 3 + Körperbeherr. 3)
  const weapon = { s: params?.weaponS ?? 3, b: params?.weaponB ?? 2 }; // Repetiergewehr baseline
  const thresholds: Threshold[] = [1, 2, 3, 4, 5];

  const selectedArmors: ArmorSpec[] = ARMORS.filter((a) =>
    ['none', 'leicht', 'mittel', 'mittel-schild', 'schwer-schild'].includes(a.id)
  );

  const rows: DefenseComparisonRow[] = [];

  for (const armor of selectedArmors) {
    for (const tAtk of thresholds) {
      // Exact attacker gross distribution (A = 0, D = 0)
      const atkDist = solveExactFixedThreshold({
        pool: atkPool,
        threshold: tAtk,
        difficulty: 0,
        aufwertung: 0,
        verbesserteDurchbrueche: false,
      });

      // Exact defender active distribution at max allowed T_def = tAtk
      const defDist = solveExactFixedThreshold({
        pool: defPool,
        threshold: tAtk,
        difficulty: 0,
        aufwertung: 0,
        verbesserteDurchbrueche: false,
      });

      // Compute exact expected incoming damage under Passive Only vs Active (with P.Abw floor)
      // Note: atkDist.netPmf[g] for D=0 has g in 0..7 (exact up to cap 7; for pools <= 8 exact >99.9%)
      let passiveDmg = 0;
      let activeDmg = 0;

      for (let gAtk = 1; gAtk <= 7; gAtk++) {
        const pAtk = atkDist.netPmf[gAtk];
        if (pAtk === 0) continue;

        const netPassive = Math.max(0, gAtk - armor.pAbw);
        passiveDmg += pAtk * calcWeaponDamage(weapon, netPassive);

        for (let gDef = 0; gDef <= 7; gDef++) {
          const pDef = defDist.netPmf[gDef];
          if (pDef === 0) continue;
          const effectiveDef = Math.max(armor.pAbw, gDef);
          const netActive = Math.max(0, gAtk - effectiveDef);
          activeDmg += pAtk * pDef * calcWeaponDamage(weapon, netActive);
        }
      }

      const exhCost = tAtk + armor.erschPlus;
      rows.push({
        armorId: armor.id,
        armorName: armor.name,
        pAbw: armor.pAbw,
        erschPlus: armor.erschPlus,
        priceOz: armor.priceOz,
        attackThreshold: tAtk,
        passiveIncomingDmg: passiveDmg,
        activeIncomingDmg: activeDmg,
        activeMarginalSaved: Math.max(0, passiveDmg - activeDmg),
        exhaustionIfPaidWithExhaustion: exhCost,
        exhaustionIfPaidWithAkp: armor.erschPlus,
        defensesToExhaustion: exhCost > 0 ? Math.floor(10 / exhCost) : 99,
      });
    }
  }

  return rows;
}

interface Actor {
  id: string;
  name: string;
  side: 'party' | 'enemy';
  kv: number;
  mv: number;
  lightDmg: number;
  heavyDmg: number;
  lightExh: number;
  heavyExh: number;
  pAbw: number;
  erschPlus: number;
  sizeModRanged: number;
  canActiveDefend: boolean;
  initPool: number;
  attackPool: number;
  defensePool: number;
  aufwertung: number;
  weaponS: number;
  weaponB: number;
  magSize: number;
  ammo: number;
  reloadAkp: number;
  isRanged: boolean;
  attacksPerTurn: number;
  ignoresArmor: boolean;
  mundaneImmune: boolean;
  useActiveDefense: boolean;
  nextAkp: number;
  downedAtAkp: number | null;
  status: 'active' | 'downed' | 'dead';
}

function applyDamage(actor: Actor, dmg: number, nowAkp: number): boolean {
  if (dmg <= 0 || actor.status === 'dead') return false;
  let remaining = dmg;
  const wasActive = actor.status === 'active';

  if (actor.lightDmg < actor.kv) {
    const takeLight = Math.min(remaining, actor.kv - actor.lightDmg);
    actor.lightDmg += takeLight;
    remaining -= takeLight;
  }
  if (actor.lightDmg >= actor.kv && actor.status === 'active') {
    actor.status = 'downed';
    actor.downedAtAkp = nowAkp;
  }
  if (remaining > 0) {
    actor.heavyDmg += remaining;
    if (actor.heavyDmg >= actor.kv) {
      actor.status = 'dead';
    }
  }
  return wasActive && actor.status !== 'active';
}

function applyExhaustion(actor: Actor, exh: number, nowAkp: number): void {
  if (exh <= 0 || actor.mv <= 0) return;
  let rem = exh;
  if (actor.lightExh < actor.mv) {
    const take = Math.min(rem, actor.mv - actor.lightExh);
    actor.lightExh += take;
    rem -= take;
  }
  if (rem > 0 && actor.heavyExh < actor.mv) {
    const take = Math.min(rem, actor.mv - actor.heavyExh);
    actor.heavyExh += take;
    rem -= take;
  }
  if (rem > 0) {
    // Excess exhaustion beyond heavy MV cap is halved and applied as physical injury (p. 51)
    applyDamage(actor, Math.ceil(rem / 2), nowAkp);
  }
}

export function getDefaultPartyPreset(grad: 3 | 4 | 5 | 7): EncounterPartyConfig {
  if (grad === 3) {
    return {
      partySize: 4,
      pcGrad: 3,
      pcKv: 10,
      pcMv: 10,
      pcPool: 8,
      pcDefensePool: 6,
      pcInitPool: 3,
      pcAufwertung: 0,
      pcWeaponId: 'repetiergewehr',
      pcArmorId: 'leicht',
      useActiveDefense: true,
    };
  }
  if (grad === 4) {
    return {
      partySize: 4,
      pcGrad: 4,
      pcKv: 14,
      pcMv: 11,
      pcPool: 10,
      pcDefensePool: 8,
      pcInitPool: 4,
      pcAufwertung: 1,
      pcWeaponId: 'repetiergewehr',
      pcArmorId: 'mittel',
      useActiveDefense: true,
    };
  }
  if (grad === 5) {
    return {
      partySize: 4,
      pcGrad: 5,
      pcKv: 15,
      pcMv: 15,
      pcPool: 12,
      pcDefensePool: 9,
      pcInitPool: 5,
      pcAufwertung: 2,
      pcWeaponId: 'kampfgewehr',
      pcArmorId: 'mittel',
      useActiveDefense: true,
    };
  }
  return {
    partySize: 4,
    pcGrad: 7,
    pcKv: 20,
    pcMv: 15,
    pcPool: 15,
    pcDefensePool: 12,
    pcInitPool: 6,
    pcAufwertung: 2,
    pcWeaponId: 'kampfgewehr',
    pcArmorId: 'schwer',
    useActiveDefense: true,
  };
}

/**
 * Seeded discrete-event Gefechtsbogen (20-field continuous Akp timeline) encounter simulator.
 * Faithfully models:
 * - Initiative (p. 42): passive reaction on highest attribute @ T=3; each success shifts earlier by 1 Akp.
 * - Post-roll threshold choice (T in 1..5) choosing highest expected damage / Akp.
 * - Reload cycles (p. 48).
 * - Active defense (capped at T_def <= T_atk, floor = P.Abw, Exhaustion + Ersch.+) vs Passive defense.
 * - Downed bleed-out check every 5 Akp (p. 50): 5 - successes damage.
 */
export function simulateGefechtsbogenEncounter(params: {
  enemyId: string;
  enemyCount?: number;
  party: EncounterPartyConfig;
  trials?: number;
  seed?: number;
  enemyOverrides?: Partial<BestiaryEntry>;
}): EncounterSimResult {
  const baseEnemy = BESTIARY.find((e) => e.id === params.enemyId) ?? BESTIARY[0];
  const enemy = params.enemyOverrides ? { ...baseEnemy, ...params.enemyOverrides } : baseEnemy;
  const enemyCount = Math.max(1, Math.min(8, params.enemyCount ?? 1));
  const party = params.party;
  const trials = params.trials ?? 400;
  const rng = createRng(params.seed ?? 99132);

  const pcWeapon = WEAPONS.find((w) => w.id === party.pcWeaponId) ?? WEAPONS[22]; // Repetiergewehr fallback
  const pcArmor = ARMORS.find((a) => a.id === party.pcArmorId) ?? ARMORS[1];

  let partyWins = 0;
  let tpkCount = 0;
  let totalCasualties = 0;
  let totalDowned = 0;
  let totalAkp = 0;
  let firstTurnKo = 0;
  let totalEnemyDmg = 0;
  let totalPartyDmg = 0;
  let sampleLog: string[] = [];

  for (let trial = 0; trial < trials; trial++) {
    const actors: Actor[] = [];
    const recordLog = trial === 0;
    const log: string[] = [];

    for (let i = 0; i < party.partySize; i++) {
      const initRoll = rollD10Pool(party.pcInitPool, rng);
      const initEv = evaluateRollAtThreshold(initRoll, 3, 0, 0, false);
      const startAkp = Math.max(0, 10 - initEv.net + (initEv.isFumble ? initEv.tens - initEv.gross : 0));

      actors.push({
        id: `pc-${i + 1}`,
        name: `PC ${i + 1}`,
        side: 'party',
        kv: party.pcKv,
        mv: party.pcMv,
        lightDmg: 0,
        heavyDmg: 0,
        lightExh: 0,
        heavyExh: 0,
        pAbw: pcArmor.pAbw,
        erschPlus: pcArmor.erschPlus,
        sizeModRanged: 0,
        canActiveDefend: true,
        initPool: party.pcInitPool,
        attackPool: party.pcPool,
        defensePool: party.pcDefensePool,
        aufwertung: party.pcAufwertung,
        weaponS: pcWeapon.s,
        weaponB: pcWeapon.b,
        magSize: pcWeapon.magSize,
        ammo: pcWeapon.magSize,
        reloadAkp: pcWeapon.reloadAkp,
        isRanged: pcWeapon.isRanged,
        attacksPerTurn: 1,
        ignoresArmor: false,
        mundaneImmune: false,
        useActiveDefense: party.useActiveDefense,
        nextAkp: startAkp,
        downedAtAkp: null,
        status: 'active',
      });
    }

    for (let i = 0; i < enemyCount; i++) {
      const initRoll = rollD10Pool(enemy.initPool, rng);
      const initEv = evaluateRollAtThreshold(initRoll, 3, 0, 0, false);
      const startAkp = Math.max(0, 10 - initEv.net + (initEv.isFumble ? initEv.tens - initEv.gross : 0));

      actors.push({
        id: `en-${i + 1}`,
        name: enemyCount > 1 ? `${enemy.name} #${i + 1}` : enemy.name,
        side: 'enemy',
        kv: enemy.kv,
        mv: enemy.mv ?? 0,
        lightDmg: 0,
        heavyDmg: 0,
        lightExh: 0,
        heavyExh: 0,
        pAbw: enemy.pAbw,
        erschPlus: enemy.erschPlus,
        sizeModRanged: enemy.sizeModRanged,
        canActiveDefend: enemy.canActiveDefend,
        initPool: enemy.initPool,
        attackPool: enemy.attackPool,
        defensePool: enemy.defensePool,
        aufwertung: enemy.aufwertung,
        weaponS: enemy.weaponS,
        weaponB: enemy.weaponB,
        magSize: Infinity,
        ammo: Infinity,
        reloadAkp: 0,
        isRanged: enemy.weaponName.includes('gewehr') || enemy.weaponName.includes('atem'),
        attacksPerTurn: enemy.attacksPerTurn,
        ignoresArmor: enemy.ignoresArmor,
        mundaneImmune: enemy.mundaneImmune,
        useActiveDefense: enemy.canActiveDefend && enemy.defensePool >= 5,
        nextAkp: startAkp,
        downedAtAkp: null,
        status: 'active',
      });
    }

    const startClock = Math.min(...actors.map((a) => a.nextAkp));
    let clock = startClock;
    let firstTurnKnockoutHappened = false;
    let safetySteps = 0;

    while (safetySteps < 250) {
      safetySteps++;
      const activeParty = actors.filter((a) => a.side === 'party' && a.status === 'active');
      const activeEnemies = actors.filter((a) => a.side === 'enemy' && a.status === 'active');
      if (activeParty.length === 0 || activeEnemies.length === 0) break;

      // Next active actor on Gefechtsbogen
      const activeAll = [...activeParty, ...activeEnemies];
      activeAll.sort((a, b) => a.nextAkp - b.nextAkp);
      const actor = activeAll[0];
      clock = actor.nextAkp;

      // Process bleed checks for downed party members every 5 Akp (p. 50)
      for (const a of actors) {
        if (a.status === 'downed' && a.downedAtAkp !== null && clock - a.downedAtAkp >= 5) {
          a.downedAtAkp += 5;
          const bleedRoll = rollD10Pool(a.initPool, rng);
          const bleedEv = evaluateRollAtThreshold(bleedRoll, 3, 0, 0, false);
          const bleedDmg = Math.max(0, 5 - bleedEv.net + (bleedEv.isFumble ? bleedEv.tens - bleedEv.gross : 0));
          applyDamage(a, bleedDmg, clock);
          if (recordLog) {
            log.push(`[Akp ${clock - startClock}] ${a.name} bleeds for ${bleedDmg} (${a.heavyDmg}/${a.kv} heavy)`);
          }
        }
      }

      // Reload check
      if (actor.ammo <= 0 && Number.isFinite(actor.magSize)) {
        actor.ammo = actor.magSize;
        actor.nextAkp += actor.reloadAkp;
        if (recordLog) {
          log.push(`[Akp ${clock - startClock}] ${actor.name} reloads (${actor.reloadAkp} Akp)`);
        }
        continue;
      }

      const targets = actor.side === 'party' ? activeEnemies : activeParty;
      // Focus-fire lowest remaining KV target
      targets.sort((a, b) => a.kv - a.lightDmg - (b.kv - b.lightDmg));
      const target = targets[0];

      // Multi-attack penalty (+2 per extra attack, p. 44)
      const extraAttackDiff = actor.attacksPerTurn > 1 ? (actor.attacksPerTurn - 1) * 2 : 0;
      const sizeDiff = actor.isRanged ? target.sizeModRanged : 0;
      const baseAttackDiff = extraAttackDiff + sizeDiff;

      let actionAkp: Threshold = 3;

      for (let hitIdx = 0; hitIdx < actor.attacksPerTurn; hitIdx++) {
        if (target.status !== 'active') break;
        if (Number.isFinite(actor.magSize)) actor.ammo--;

        const dice = rollD10Pool(actor.attackPool, rng);
        // Choose optimal threshold T in {1..5} maximizing expected net damage / T
        let chosenT: Threshold = 3;
        let bestScore = -Infinity;
        let bestEval = evaluateRollAtThreshold(dice, 3, baseAttackDiff, actor.aufwertung, false);

        const minT: Threshold = 1;
        const maxT: Threshold = hitIdx === 0 ? 5 : actionAkp;
        for (let t = minT; t <= maxT; t++) {
          const T = t as Threshold;
          const ev = evaluateRollAtThreshold(dice, T, baseAttackDiff, actor.aufwertung, false);
          const estNet = Math.max(0, ev.net - (actor.ignoresArmor ? 0 : target.pAbw));
          const estDmg = calcWeaponDamage({ s: actor.weaponS, b: actor.weaponB }, estNet);
          const score = estDmg / T - (ev.isFumble ? 12 : 0);
          if (score > bestScore) {
            bestScore = score;
            chosenT = T;
            bestEval = ev;
          }
        }
        if (hitIdx === 0) actionAkp = chosenT;

        if (bestEval.isFumble || bestEval.net <= 0) {
          if (recordLog) {
            log.push(
              `[Akp ${clock - startClock}] ${actor.name} misses ${target.name} (T=${chosenT}${bestEval.isFumble ? ', PATZER' : ''})`
            );
          }
          continue;
        }

        // Target defense resolution
        const armorFloor = actor.ignoresArmor ? 0 : target.pAbw;
        let defSuccesses = armorFloor;
        const canSpendExh = target.mv > 0 && target.heavyExh < target.mv;

        if (
          target.useActiveDefense &&
          target.canActiveDefend &&
          canSpendExh &&
          bestEval.net > armorFloor &&
          chosenT >= 2
        ) {
          const defDice = rollD10Pool(target.defensePool, rng);
          const defEv = evaluateRollAtThreshold(defDice, chosenT, 0, 0, false);
          defSuccesses = Math.max(armorFloor, defEv.isFumble ? 0 : defEv.net);
          applyExhaustion(target, chosenT + target.erschPlus, clock);
        }

        const finalNet = computeNetSuccesses(bestEval.net, defSuccesses, false);
        let dmg = calcWeaponDamage({ s: actor.weaponS, b: actor.weaponB }, finalNet);

        // Mundane immunity (e.g. Frostschemen, Säbelteufel without magic/enchanted weapons)
        // We assume Grad 5+ parties carry at least Waffensalbe (18 oz), while Grad 3 parties may lack it (50% bypass or note)
        if (target.mundaneImmune && party.pcGrad < 5 && actor.side === 'party') {
          dmg = Math.floor(dmg * 0.25); // Represents only 1 of 4 PCs having magic/salve
        }

        const causedKo = applyDamage(target, dmg, clock);
        if (actor.side === 'party') totalPartyDmg += dmg;
        else totalEnemyDmg += dmg;

        if (causedKo && clock - startClock <= 5) {
          firstTurnKnockoutHappened = true;
        }

        if (recordLog) {
          const postStatus = target.status as 'active' | 'ko' | 'dead';
          log.push(
            `[Akp ${clock - startClock}] ${actor.name} hits ${target.name} (T=${chosenT}, net=${finalNet}, def=${defSuccesses}) -> ${dmg} dmg [${target.lightDmg}/${target.kv}${postStatus !== 'active' ? ` ${postStatus.toUpperCase()}` : ''}]`
          );
        }
      }

      actor.nextAkp += actionAkp;
    }

    const survivingParty = actors.filter((a) => a.side === 'party' && a.status === 'active').length;
    const deadParty = actors.filter((a) => a.side === 'party' && a.status === 'dead').length;
    const downedParty = actors.filter((a) => a.side === 'party' && a.status !== 'active').length;
    const survivingEnemies = actors.filter((a) => a.side === 'enemy' && a.status === 'active').length;

    if (survivingParty > 0 && survivingEnemies === 0) partyWins++;
    if (survivingParty === 0) tpkCount++;
    totalCasualties += deadParty;
    totalDowned += downedParty;
    totalAkp += Math.max(1, clock - startClock);
    if (firstTurnKnockoutHappened) firstTurnKo++;
    if (recordLog) sampleLog = log.slice(0, 18);
  }

  const avgCombatAkp = totalAkp / trials;

  return {
    enemy,
    enemyCount,
    party,
    trials,
    partyWinRate: partyWins / trials,
    tpkRate: tpkCount / trials,
    avgCasualties: totalCasualties / trials,
    avgPcDowned: totalDowned / trials,
    avgCombatAkp,
    avgCombatSeconds: avgCombatAkp * 3,
    firstTurnKoRate: firstTurnKo / trials,
    avgEnemyDamageDealt: totalEnemyDmg / trials,
    avgPartyDamageDealt: totalPartyDmg / trials,
    sampleLog,
  };
}
