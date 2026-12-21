/**
 * Spirit Engine Alpha 13.2.11599 — Browser & CLI Pure Exporters (Markdown Review & CSV Datasets)
 */

import { BESTIARY } from './catalog.ts';
import {
  analyzeWeaponCatalog,
  getDefaultPartyPreset,
  simulateGefechtsbogenEncounter,
} from './combat.ts';
import {
  Threshold,
  computeAufwertungCrossoverMatrix,
  solveExactFixedThreshold,
} from './dice.ts';
import {
  analyzeParasolEconomy,
  auditCharacterCreationAndMilestones,
  computeXpAndTalentRoi,
} from './economy.ts';
import { FullBalanceReport } from './review.ts';

function csvEscape(val: string | number | boolean | null | undefined): string {
  if (val === null || val === undefined) return '';
  const s = String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildDiceProbabilitiesCsv(): string {
  const header = [
    'pool',
    'threshold',
    'difficulty',
    'aufwertung',
    'verbesserte_durchbrueche',
    'p_success',
    'expected_net',
    'std_net',
    'net_per_akp',
    'p_fumble',
    'p_breakthrough',
    'p_zero_zero_ambiguity',
  ];
  const lines = [header.join(',')];
  const pools = [2, 4, 6, 8, 10, 12, 14];
  const thresholds: Threshold[] = [1, 2, 3, 4, 5];
  const aufwertungen = [0, 1, 2, 4];

  for (const pool of pools) {
    for (const threshold of thresholds) {
      for (const aufwertung of aufwertungen) {
        const res = solveExactFixedThreshold({
          pool,
          threshold,
          difficulty: 0,
          aufwertung,
          verbesserteDurchbrueche: false,
        });
        lines.push(
          [
            pool,
            threshold,
            0,
            aufwertung,
            false,
            res.pSuccess.toFixed(6),
            res.expectedNet.toFixed(6),
            res.stdNet.toFixed(6),
            res.netPerAkp.toFixed(6),
            res.pFumble.toFixed(6),
            res.pBreakthrough.toFixed(6),
            res.pZeroZeroAmbiguity.toFixed(6),
          ].join(',')
        );
      }
    }
  }
  return lines.join('\n') + '\n';
}

export function buildWeaponsMatrixCsv(pool = 8, targetPAbw = 1): string {
  const metrics = analyzeWeaponCatalog({ pool, targetPAbw, aufwertung: 0 });
  const header = [
    'id',
    'name',
    'category',
    'is_ranged',
    'is_war_weapon',
    'damage_s',
    'damage_b',
    'damage_types',
    'range_m',
    'mag_size',
    'reload_akp',
    'weight_kg',
    'price_oz',
    'best_threshold',
    'expected_damage',
    'peak_dpa',
    'sustained_dpa',
    'burst_sustained_dpa',
    'p_one_shot_ko',
    'p_instant_kill',
    'dpa_per_oz',
    'is_pareto_optimal',
    'dominated_by',
  ];
  const lines = [header.join(',')];
  for (const m of metrics) {
    lines.push(
      [
        csvEscape(m.weapon.id),
        csvEscape(m.weapon.name),
        csvEscape(m.weapon.category),
        m.weapon.isRanged,
        m.weapon.isWarWeapon,
        m.weapon.s,
        m.weapon.b,
        csvEscape(m.weapon.damageType),
        m.weapon.rangeM,
        Number.isFinite(m.weapon.magSize) ? m.weapon.magSize : 'INF',
        m.weapon.reloadAkp,
        m.weapon.weightKg,
        m.weapon.priceOz,
        m.bestThreshold,
        m.expectedDamage.toFixed(4),
        m.peakDpa.toFixed(4),
        m.sustainedDpa.toFixed(4),
        m.burstSustainedDpa.toFixed(4),
        m.pOneShotKo.toFixed(4),
        m.pInstantKill.toFixed(4),
        m.dpaPerOz.toFixed(4),
        m.isParetoOptimal,
        csvEscape(m.dominatedBy ?? ''),
      ].join(',')
    );
  }
  return lines.join('\n') + '\n';
}

export function buildProgressionRoiCsv(): string {
  const rows = computeXpAndTalentRoi(13);
  const header = [
    'grad',
    'attribute_cum_ep',
    'core_skill_cum_ep',
    'core_skill_begabt_cum_ep',
    'knowledge_cum_ep',
    'begabt_savings_ep',
    'naturtalent_savings_ep',
    'begabt_roi_vs_10ep',
    'begabt_roi_vs_5ep',
  ];
  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.grad,
        r.attributeCumulative,
        r.coreSkillCumulative,
        r.coreSkillBegabtCumulative,
        r.knowledgeCumulative,
        r.begabtSavingsEp,
        r.naturtalentSavingsEp,
        r.begabtRoiVs10Ep.toFixed(3),
        r.begabtRoiVs5Ep.toFixed(3),
      ].join(',')
    );
  }
  return lines.join('\n') + '\n';
}

export function buildBestiaryEncountersCsv(trials = 300): string {
  const header = [
    'enemy_id',
    'enemy_name',
    'enemy_grad',
    'enemy_count',
    'party_grad',
    'party_win_rate',
    'tpk_rate',
    'first_turn_ko_rate',
    'avg_pc_downed',
    'avg_casualties',
    'avg_combat_akp',
    'avg_combat_seconds',
    'uses_legacy_schema',
  ];
  const lines = [header.join(',')];

  const scenarios: Array<{ enemyId: string; count: number; partyGrad: 3 | 4 | 5 | 7 }> = [
    { enemyId: 'korrumpierter', count: 4, partyGrad: 3 },
    { enemyId: 'kanonenfutter', count: 4, partyGrad: 3 },
    { enemyId: 'schuetze-g3', count: 4, partyGrad: 3 },
    { enemyId: 'nahkaempfer-g3', count: 3, partyGrad: 3 },
    { enemyId: 'frostschemen', count: 3, partyGrad: 3 },
    { enemyId: 'riesenspinne', count: 2, partyGrad: 3 },
    { enemyId: 'schuetze-g4', count: 4, partyGrad: 4 },
    { enemyId: 'braunbaer', count: 2, partyGrad: 4 },
    { enemyId: 'anfuehrer-g5', count: 1, partyGrad: 5 },
    { enemyId: 'steingolem', count: 1, partyGrad: 5 },
    { enemyId: 'saebelteufel', count: 1, partyGrad: 5 },
    { enemyId: 'feuerdrache', count: 1, partyGrad: 5 },
    { enemyId: 'feuerdrache', count: 1, partyGrad: 7 },
  ];

  let seed = 55001;
  for (const sc of scenarios) {
    const enemy = BESTIARY.find((b) => b.id === sc.enemyId);
    if (!enemy) continue;
    const sim = simulateGefechtsbogenEncounter({
      enemyId: sc.enemyId,
      enemyCount: sc.count,
      party: getDefaultPartyPreset(sc.partyGrad),
      trials,
      seed: seed++,
    });
    lines.push(
      [
        csvEscape(enemy.id),
        csvEscape(enemy.name),
        enemy.grad,
        sc.count,
        sc.partyGrad,
        sim.partyWinRate.toFixed(4),
        sim.tpkRate.toFixed(4),
        sim.firstTurnKoRate.toFixed(4),
        sim.avgPcDowned.toFixed(3),
        sim.avgCasualties.toFixed(3),
        sim.avgCombatAkp.toFixed(2),
        sim.avgCombatSeconds.toFixed(1),
        enemy.schemaVersion === 'Legacy (Pre-13)',
      ].join(',')
    );
  }
  return lines.join('\n') + '\n';
}

export function buildReviewMarkdown(report: FullBalanceReport): string {
  const kpi = report.executiveKpis;
  const crossover = computeAufwertungCrossoverMatrix(14, 0);
  const creation = auditCharacterCreationAndMilestones();
  const parasol = analyzeParasolEconomy();

  const lines: string[] = [
    `# Scientific Balance Analysis — ${report.systemVersion}`,
    '',
    `Generated: \`${report.generatedAt}\`  `,
    `Methodology: Exact multinomial dynamic programming for d10 threshold pools (N=1..15, T=1..5, Aufwertung A=0..4), analytical Pareto weapon evaluation (41 weapons), exact passive-vs-active defense distributions, quadratic XP/ROI derivation, and seeded Gefechtsbogen Monte Carlo encounter simulation.`,
    '',
    '## Executive Summary',
    '',
    '| Key Metric | Measured Value | Balance Implication |',
    '| --- | --- | --- |',
    `| Findings by Severity | ${kpi.findingsBySeverity.Critical} Critical · ${kpi.findingsBySeverity.High} High · ${kpi.findingsBySeverity.Medium} Medium · ${kpi.findingsBySeverity.Low} Low | 10 structural findings across 5 domains |`,
    `| Aufwertung Crossover (T=3) | Pool N >= ${kpi.aufwertungCrossoverPoolAtT3} | +1 Aufwertung dominates +1 d10 above 3 dice |`,
    `| Civilian Rifle 1-Shot KO (8d10 vs P.Abw 1) | ${kpi.rifleOneShotKoPctAt8d10.toFixed(1)}% | Single Repetiergewehr hit KOs base KV 10 |`,
    `| Parasol Cost-per-Essence Spread | ${kpi.parasolCostSpreadRatio.toFixed(1)}x | Violett (0.125 oz/E) vs Rot (3.75 oz/E) |`,
    `| Point-Buy Combat Redirectable EP | +${kpi.pointBuyRedirectableEp} EP (${creation.pointBuyGeuebt.redirectableSharePct.toFixed(1)}%) | Plus 3x starting gear cap vs Modular |`,
    `| Begabt Peak XP ROI (Grad 13) | ${kpi.begabtMaxRoiMultiplier.toFixed(1)}x (78 EP saved) | Mandatory pick for any skill past Grad 5 |`,
    `| Grad-5 Party Win Rate vs Feuerdrache (G7) | ${kpi.dragonWinRateVsGrad5Party.toFixed(0)}% | Size -3 cancels P.Abw 3 + no active defense |`,
    '',
    '## Detailed Findings',
    '',
  ];

  for (const f of report.findings) {
    lines.push(
      `### ${f.id} [${f.severity.toUpperCase()}] — ${f.title}`,
      `**Domain:** ${f.domain} · **Rulebook Reference:** ${f.pages} · **Headline Metric:** \`${f.headlineMetric}\``,
      '',
      `- **Summary:** ${f.summary}`,
      `- **Quantitative Evidence:** ${f.quantitativeEvidence}`,
      `- **Root Cause:** ${f.rootCause}`,
      `- **Recommended Patch:** ${f.recommendedPatch}`,
      ''
    );
  }

  lines.push(
    '## Verified Before / After Patch Impact (Alpha 13.2 vs Proposed v13.3)',
    '',
    '| Mechanic | Evaluation Metric | Raw Alpha 13.2 | Patched v13.3 | Balance Impact |',
    '| --- | --- | --- | --- | --- |'
  );
  for (const p of report.patchComparisons) {
    lines.push(
      `| ${p.mechanic} | ${p.metricName} | ${p.rawAlpha13} | ${p.patchedV133} | ${p.deltaSummary} |`
    );
  }

  lines.push(
    '',
    '## Reference Snapshot: Aufwertung Crossover Thresholds (Difficulty 0)',
    '',
    '| Threshold T | Crossover Pool N | Delta E[Net] (+1 Die) at N=8 | Delta E[Net] (+1 Aufwertung) at N=8 | Fumble Delta (+1 Aufwertung) at N=8 |',
    '| --- | --- | --- | --- | --- |'
  );
  for (const T of [1, 2, 3, 4, 5] as Threshold[]) {
    const first = crossover.find((r) => r.threshold === T && r.aufwertungDominates);
    const at8 = crossover.find((r) => r.threshold === T && r.pool === 8)!;
    lines.push(
      `| T=${T} | N >= ${first?.pool ?? '-'} | +${at8.deltaNetAddDie.toFixed(3)} | +${at8.deltaNetAufwertung1.toFixed(3)} | ${(at8.deltaFumbleAufwertung1 * 100).toFixed(2)}pp |`
    );
  }

  lines.push(
    '',
    '## Reference Snapshot: Parasol Cost-per-Essence Curve (p. 112)',
    '',
    '| Tier | Essence / L | Price / L | Cost / Essence | Ratio vs Violett |',
    '| --- | --- | --- | --- | --- |'
  );
  for (const p of parasol) {
    lines.push(
      `| ${p.color} | ${p.essencePerLiter} | ${p.pricePerLiter !== null ? `${p.pricePerLiter.toFixed(2)} oz` : 'N/A'} | ${p.costPerEssence !== null ? `${p.costPerEssence.toFixed(3)} oz/E` : 'N/A'} | ${p.ratioVsViolett !== null ? `${p.ratioVsViolett.toFixed(1)}x` : 'N/A'} |`
    );
  }

  lines.push(
    '',
    '## Generated Publication Plots (`analysis_output/plots/`)',
    '',
    '1. `01_aufwertung_crossover.svg` — +1 Aufwertung vs +1 Die marginal gain and fumble delta across pools N=1..14',
    '2. `02_dice_distributions_and_crits.svg` — Net success PMF, P(Fumble), and P(Breakthrough) with Verbesserte Durchbrüche',
    '3. `03_weapon_efficiency_frontier.svg` — Price vs Sustained DPA scatter plot with Melee & Ranged Pareto frontiers',
    '4. `04_defense_armor_vs_dodge.svg` — Passive Armor Floor vs Active Dodge incoming damage across T_atk=1..5',
    '5. `05_progression_xp_and_talent_roi.svg` — Quadratic XP curves, Begabt/Naturtalent savings, and Experte milestone delta bug',
    '6. `06_parasol_and_bestiary_lethality.svg` — Parasol log-scale cost/Essence inversion & Gefechtsbogen Bestiary win/KO matrix',
    ''
  );

  return lines.join('\n');
}
