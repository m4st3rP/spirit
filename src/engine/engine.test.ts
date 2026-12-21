/**
 * Spirit Engine Alpha 13.2.11599 — Unit Test Suite (node:test + node:assert/strict)
 * Validates exact combinatorics against Monte Carlo, weapon dominance, defense asymmetry,
 * character creation & milestone arithmetic, Parasol/Begabt economy, and Gefechtsbogen determinism.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  Threshold,
  computeAufwertungCrossoverMatrix,
  createRng,
  evaluateRollAtThreshold,
  rollD10Pool,
  solveExactFixedThreshold,
} from './dice.ts';
import {
  analyzeDefenseAsymmetry,
  analyzeWeaponCatalog,
  getDefaultPartyPreset,
  simulateGefechtsbogenEncounter,
} from './combat.ts';
import {
  analyzeParasolEconomy,
  auditCharacterCreationAndMilestones,
  computeXpAndTalentRoi,
} from './economy.ts';
import { generateScientificReview } from './review.ts';

test('Exact DP probability mass sums to 1.0 across pools, thresholds, Aufwertung, and Verbesserte Durchbrüche', () => {
  const pools = [1, 4, 8, 12];
  const thresholds: Threshold[] = [1, 2, 3, 4, 5];
  const aufwertungen = [0, 1, 2, 4];

  for (const pool of pools) {
    for (const threshold of thresholds) {
      for (const aufwertung of aufwertungen) {
        for (const vdb of [false, true]) {
          const res = solveExactFixedThreshold({
            pool,
            threshold,
            difficulty: 0,
            aufwertung,
            verbesserteDurchbrueche: vdb,
          });
          const mass = res.netPmf.reduce((acc, p) => acc + p, 0);
          assert.ok(
            Math.abs(mass - 1) < 1e-9,
            `PMF mass=${mass} for N=${pool}, T=${threshold}, A=${aufwertung}, vdb=${vdb}`
          );
          assert.ok(res.pSuccess >= 0 && res.pSuccess <= 1 + 1e-9);
          assert.ok(res.pFumble >= 0 && res.pFumble <= 1 + 1e-9);
          assert.ok(res.pBreakthrough >= 0 && res.pBreakthrough <= 1 + 1e-9);
        }
      }
    }
  }
});

test('Exact DP matches 25,000-trial seeded Monte Carlo within statistical tolerance', () => {
  const cases = [
    { pool: 8, threshold: 3 as Threshold, difficulty: 0, aufwertung: 0, vdb: false },
    { pool: 8, threshold: 3 as Threshold, difficulty: 1, aufwertung: 2, vdb: false },
    { pool: 6, threshold: 4 as Threshold, difficulty: 0, aufwertung: 4, vdb: true },
  ];

  const trials = 25000;
  for (const c of cases) {
    const exact = solveExactFixedThreshold({
      pool: c.pool,
      threshold: c.threshold,
      difficulty: c.difficulty,
      aufwertung: c.aufwertung,
      verbesserteDurchbrueche: c.vdb,
    });

    const rng = createRng(77001 + c.pool * 13 + c.aufwertung * 7);
    let sumNet = 0;
    let fumbles = 0;
    let breakthroughs = 0;

    for (let i = 0; i < trials; i++) {
      const dice = rollD10Pool(c.pool, rng);
      const ev = evaluateRollAtThreshold(dice, c.threshold, c.difficulty, c.aufwertung, c.vdb);
      sumNet += ev.net;
      if (ev.isFumble) fumbles++;
      if (ev.isBreakthrough) breakthroughs++;
    }

    const mcNet = sumNet / trials;
    const mcFumble = fumbles / trials;
    const mcBreak = breakthroughs / trials;

    assert.ok(
      Math.abs(exact.expectedNet - mcNet) < 0.03,
      `ExpectedNet mismatch: exact=${exact.expectedNet}, mc=${mcNet}`
    );
    assert.ok(
      Math.abs(exact.pFumble - mcFumble) < 0.015,
      `pFumble mismatch: exact=${exact.pFumble}, mc=${mcFumble}`
    );
    assert.ok(
      Math.abs(exact.pBreakthrough - mcBreak) < 0.015,
      `pBreakthrough mismatch: exact=${exact.pBreakthrough}, mc=${mcBreak}`
    );
  }
});

test('Aufwertung crossover occurs at N=4 (T=3), N=5 (T=4), N=7 (T=5) and strictly reduces fumble rate', () => {
  const matrix = computeAufwertungCrossoverMatrix(14, 0);

  const firstT3 = matrix.find((r) => r.threshold === 3 && r.aufwertungDominates);
  const firstT4 = matrix.find((r) => r.threshold === 4 && r.aufwertungDominates);
  const firstT5 = matrix.find((r) => r.threshold === 5 && r.aufwertungDominates);

  assert.equal(firstT3?.pool, 4);
  assert.equal(firstT4?.pool, 5);
  assert.equal(firstT5?.pool, 7);

  for (const row of matrix) {
    if (row.pool >= 2) {
      assert.ok(
        row.deltaFumbleAufwertung1 < 0,
        `Expected negative fumble delta for Aufwertung at N=${row.pool}, T=${row.threshold}`
      );
    }
  }
});

test('Weapon dominance: Streitaxt beats Großschwert at 6d10 & net 1..2, matches at 8d10 for 2.8x less silver; Stabaxt & Flegel dominated', () => {
  const weapons6 = analyzeWeaponCatalog({ pool: 6, targetPAbw: 1, aufwertung: 0 });
  const streitaxt6 = weapons6.find((w) => w.weapon.id === 'streitaxt')!;
  const grossschwert6 = weapons6.find((w) => w.weapon.id === 'grossschwert')!;
  assert.ok(
    streitaxt6.sustainedDpa > grossschwert6.sustainedDpa,
    `Expected Streitaxt (${streitaxt6.sustainedDpa}) > Großschwert (${grossschwert6.sustainedDpa}) at 6d10`
  );

  const weapons = analyzeWeaponCatalog({ pool: 8, targetPAbw: 1, aufwertung: 0 });
  const streitaxt = weapons.find((w) => w.weapon.id === 'streitaxt')!;
  const grossschwert = weapons.find((w) => w.weapon.id === 'grossschwert')!;
  const stabaxt = weapons.find((w) => w.weapon.id === 'stabaxt')!;
  const flegel = weapons.find((w) => w.weapon.id === 'flegel')!;

  assert.ok(streitaxt.dmgAtNet[0] > grossschwert.dmgAtNet[0]);
  assert.ok(streitaxt.dmgAtNet[1] > grossschwert.dmgAtNet[1]);
  assert.equal(streitaxt.dmgAtNet[2], grossschwert.dmgAtNet[2]);
  assert.ok(streitaxt.dpaPerOz > grossschwert.dpaPerOz * 2.5);
  assert.ok(streitaxt.weapon.priceOz < grossschwert.weapon.priceOz);
  assert.equal(stabaxt.isParetoOptimal, false);
  assert.ok(stabaxt.dominatedBy !== null);
  assert.equal(flegel.isParetoOptimal, false);
  assert.ok(flegel.dominatedBy !== null);
});

test('Defense asymmetry: Passive Mittlere Rüstung + Schild beats unarmored Active Dodge at T=1 and T=2', () => {
  const rows = analyzeDefenseAsymmetry({ attackerPool: 8, defenderPool: 6, weaponS: 3, weaponB: 2 });

  for (const t of [1, 2] as Threshold[]) {
    const unarmored = rows.find((r) => r.armorId === 'none' && r.attackThreshold === t)!;
    const medShield = rows.find((r) => r.armorId === 'mittel-schild' && r.attackThreshold === t)!;
    assert.ok(
      medShield.passiveIncomingDmg < unarmored.activeIncomingDmg,
      `Expected passive armored (${medShield.passiveIncomingDmg}) < active unarmored (${unarmored.activeIncomingDmg}) at T=${t}`
    );
    assert.ok(unarmored.exhaustionIfPaidWithExhaustion > 0);
  }
});

test('Character creation 140 EP reconciliation and Milestone XP Experte arithmetic bug', () => {
  const audit = auditCharacterCreationAndMilestones();

  assert.equal(audit.modularBreakdown.totalRawEp, 140);
  assert.equal(audit.pointBuyGeuebt.redirectableCombatEp, 37);
  assert.equal(audit.pointBuyGeuebt.gearBudgetMultiplier, 3);
  assert.equal(audit.milestoneAudit.bugTier.name, 'Experte');
  assert.equal(audit.milestoneAudit.bugTier.printedPoints, 660);
  assert.equal(audit.milestoneAudit.bugTier.printedDelta, 130);
  assert.equal(audit.milestoneAudit.bugTier.actualDelta, 120);
});

test('Parasol 30x cost-per-Essence inversion and Begabt G13 78 EP savings', () => {
  const parasol = analyzeParasolEconomy();
  const violett = parasol.find((p) => p.id === 'violett')!;
  const rot = parasol.find((p) => p.id === 'rot')!;

  assert.ok(violett.costPerEssence !== null && rot.costPerEssence !== null);
  assert.equal(rot.costPerEssence / violett.costPerEssence, 30);

  const xpCurve = computeXpAndTalentRoi(13);
  assert.equal(xpCurve[12].begabtSavingsEp, 78);
  assert.equal(xpCurve[12].naturtalentSavingsEp, 39);
});

test('Gefechtsbogen encounter simulator is deterministic with fixed seed and review generates 10 findings', () => {
  const party = getDefaultPartyPreset(5);
  const simA = simulateGefechtsbogenEncounter({
    enemyId: 'feuerdrache',
    enemyCount: 1,
    party,
    trials: 120,
    seed: 424242,
  });
  const simB = simulateGefechtsbogenEncounter({
    enemyId: 'feuerdrache',
    enemyCount: 1,
    party,
    trials: 120,
    seed: 424242,
  });

  assert.equal(simA.partyWinRate, simB.partyWinRate);
  assert.equal(simA.avgCombatAkp, simB.avgCombatAkp);
  assert.ok(simA.partyWinRate >= 0 && simA.partyWinRate <= 1);
  assert.ok(simA.sampleLog.length > 0);

  const review = generateScientificReview();
  assert.equal(review.findings.length, 10);
  assert.equal(review.patchComparisons.length, 5);
});
