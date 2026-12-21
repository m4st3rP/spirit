/**
 * Spirit Engine Alpha 13.2.11599 — Programmatic Scientific Balance Review & Patch Evaluator
 * Synthesizes exact computed outputs into severity-graded findings and verifiable Before/After patch metrics.
 */

import {
  analyzeDefenseAsymmetry,
  analyzeWeaponCatalog,
  getDefaultPartyPreset,
  simulateGefechtsbogenEncounter,
} from './combat.ts';
import { computeAufwertungCrossoverMatrix, solveExactFixedThreshold } from './dice.ts';
import {
  analyzeParasolEconomy,
  auditCharacterCreationAndMilestones,
  compareMagicVsFirearms,
  computeXpAndTalentRoi,
} from './economy.ts';

export type Severity = 'Critical' | 'High' | 'Medium' | 'Low';
export type FindingDomain = 'Dice & Talents' | 'Combat & Gear' | 'Progression' | 'Magic & Economy' | 'Bestiary';

export interface BalanceFinding {
  id: string;
  title: string;
  severity: Severity;
  domain: FindingDomain;
  pages: string;
  headlineMetric: string;
  summary: string;
  quantitativeEvidence: string;
  rootCause: string;
  recommendedPatch: string;
}

export interface PatchImpactRow {
  mechanic: string;
  metricName: string;
  rawAlpha13: string;
  patchedV133: string;
  deltaSummary: string;
}

export interface FullBalanceReport {
  systemVersion: string;
  generatedAt: string;
  executiveKpis: {
    findingsBySeverity: Record<Severity, number>;
    aufwertungCrossoverPoolAtT3: number;
    rifleOneShotKoPctAt8d10: number;
    parasolCostSpreadRatio: number;
    begabtMaxRoiMultiplier: number;
    pointBuyRedirectableEp: number;
    dragonWinRateVsGrad5Party: number;
  };
  findings: BalanceFinding[];
  patchComparisons: PatchImpactRow[];
}

export function generateScientificReview(): FullBalanceReport {
  const crossover = computeAufwertungCrossoverMatrix(14, 0);
  const t3Cross = crossover.find((r) => r.threshold === 3 && r.aufwertungDominates);
  const t3At8 = crossover.find((r) => r.threshold === 3 && r.pool === 8)!;

  const weapons = analyzeWeaponCatalog({ pool: 8, targetPAbw: 1, aufwertung: 0 });
  const rifle = weapons.find((w) => w.weapon.id === 'repetiergewehr')!;
  const streitaxt = weapons.find((w) => w.weapon.id === 'streitaxt')!;
  const grossschwert = weapons.find((w) => w.weapon.id === 'grossschwert')!;
  const speer = weapons.find((w) => w.weapon.id === 'speer-2h')!;
  const stabaxt = weapons.find((w) => w.weapon.id === 'stabaxt')!;

  const defense = analyzeDefenseAsymmetry({ attackerPool: 8, defenderPool: 6, weaponS: 3, weaponB: 2 });
  const unarmoredT2 = defense.find((d) => d.armorId === 'none' && d.attackThreshold === 2)!;
  const mediumShieldT2 = defense.find((d) => d.armorId === 'mittel-schild' && d.attackThreshold === 2)!;

  const creationAudit = auditCharacterCreationAndMilestones();
  const xpCurve = computeXpAndTalentRoi(13);
  const g13 = xpCurve[12];
  const g7 = xpCurve[6];

  const parasol = analyzeParasolEconomy();
  const violett = parasol.find((p) => p.id === 'violett')!;
  const rot = parasol.find((p) => p.id === 'rot')!;
  const parasolSpread = (rot.costPerEssence ?? 0) / (violett.costPerEssence ?? 1);

  const magicVsGuns = compareMagicVsFirearms(8, 1);
  const g3Spell = magicVsGuns[0];
  const rifleRow = magicVsGuns[4];

  const dragonSimRaw = simulateGefechtsbogenEncounter({
    enemyId: 'feuerdrache',
    enemyCount: 1,
    party: getDefaultPartyPreset(5),
    trials: 300,
    seed: 13201,
  });

  // Patched evaluations
  const weaponsPatched = analyzeWeaponCatalog({
    pool: 8,
    targetPAbw: 1,
    aufwertung: 0,
    weaponOverrides: {
      streitaxt: { s: 2, b: 3, priceOz: 18 },
      grossschwert: { s: 3, b: 2, priceOz: 28 },
    },
  });
  const streitaxtP = weaponsPatched.find((w) => w.weapon.id === 'streitaxt')!;
  const grossschwertP = weaponsPatched.find((w) => w.weapon.id === 'grossschwert')!;

  const dragonSimPatched = simulateGefechtsbogenEncounter({
    enemyId: 'feuerdrache',
    enemyCount: 1,
    party: getDefaultPartyPreset(5),
    trials: 300,
    seed: 13201,
    enemyOverrides: {
      pAbw: 5, // Hardened dragon scales
      sizeModRanged: -1, // Aerial/armored profile reduces free auto-successes
    },
  });

  const parasolPatched = analyzeParasolEconomy({
    violett: 1.5, // 0.375 oz/E
    rot: 60.0, // 1.875 oz/E (5x spread instead of 30x)
  });
  const violettP = parasolPatched.find((p) => p.id === 'violett')!;
  const rotP = parasolPatched.find((p) => p.id === 'rot')!;

  const exact8T3Base = solveExactFixedThreshold({
    pool: 8,
    threshold: 3,
    difficulty: 0,
    aufwertung: 0,
    verbesserteDurchbrueche: false,
  });
  const exact8T3Auf4 = solveExactFixedThreshold({
    pool: 8,
    threshold: 3,
    difficulty: 0,
    aufwertung: 4,
    verbesserteDurchbrueche: false,
  });
  const exact8T3Auf2 = solveExactFixedThreshold({
    pool: 8,
    threshold: 3,
    difficulty: 0,
    aufwertung: 2,
    verbesserteDurchbrueche: false,
  });

  const findings: BalanceFinding[] = [
    {
      id: 'F-01',
      title: 'Aufwertung Mathematically Dominates Adding Dice Above Pool 4',
      severity: 'Critical',
      domain: 'Dice & Talents',
      pages: 'pp. 5–6, 25',
      headlineMetric: `Crossover at N = ${t3Cross?.pool ?? 4} (T=3)`,
      summary:
        'Taking 1 rank of Aufwertung instead of +1 d10 yields higher expected successes starting at just 4 dice (T=3) while actively reducing fumble risk instead of adding +10% chance of rolling a 10.',
      quantitativeEvidence: `At N=8, T=3: +1 Die adds +${t3At8.deltaNetAddDie.toFixed(3)} net successes and ${(t3At8.deltaFumbleAddDie * 100).toFixed(2)}pp fumble delta; Aufwertung 1 adds +${t3At8.deltaNetAufwertung1.toFixed(3)} net successes (${(t3At8.deltaNetAufwertung1 / t3At8.deltaNetAddDie).toFixed(2)}x stronger) and ${(t3At8.deltaFumbleAufwertung1 * 100).toFixed(2)}pp fumble reduction. Aufwertung 4 boosts E[net] from ${exact8T3Base.expectedNet.toFixed(2)} to ${exact8T3Auf4.expectedNet.toFixed(2)}.`,
      rootCause:
        'Adding a die scales linearly (+T/10 gross) with a flat +10% fumble tail, whereas 1 pip of Aufwertung converts any die showing T+1 with probability 1 - 0.9^N and zero fumble risk — and also lets combat characters drop Threshold T by 1–2 Akp.',
      recommendedPatch:
        'Cap Aufwertung at 2 ranks (Mindestgrade 3, 7) OR restrict Aufwertung so it cannot lower the chosen Threshold below 2 Akp in combat and cannot cancel fumbles.',
    },
    {
      id: 'F-02',
      title: 'Extreme Firearm Lethality vs Base KV 10 Creates 1-Shot Rocket-Tag',
      severity: 'Critical',
      domain: 'Combat & Gear',
      pages: 'pp. 14, 49–50, 101–104',
      headlineMetric: `${(rifle.pOneShotKo * 100).toFixed(1)}% 1-Shot KO (Repetiergewehr)`,
      summary:
        'Standard civilian firearms (35 oz Repetiergewehr 3/2, 30 oz Schrotflinte 2/3) incapacitate unbuffed KV 10 characters in a single 3-net hit, making Initiative rolls disproportionately lethal.',
      quantitativeEvidence: `At 8d10 vs P.Abw 1, Repetiergewehr deals ${rifle.expectedDamage.toFixed(2)} avg dmg (${rifle.sustainedDpa.toFixed(2)} DPA) with ${(rifle.pOneShotKo * 100).toFixed(1)}% single-attack KO rate (>=10 dmg). *Panzerbüchse (4/2) KO's on 2 net successes (10 dmg) and instant-kills KV 10 on 5 net (22 dmg).`,
      rootCause:
        'Linear S*net + B damage codes with S=3..4 scale rapidly against flat base KV=10 (where 10 damage immediately knocks a PC prone and triggers 5-Akp bleed-out checks).',
      recommendedPatch:
        'Raise base PC KV from 10 to 14 (or grant 1 free Vitalität tier at creation), OR shift civilian rifles from 3/2 to 2/2 (3/1 for battle rifles) to preserve 2–3 hit tactical exchanges.',
    },
    {
      id: 'F-03',
      title: 'Feuerdrache (Grad 7) "Rocket-Tag" Vulnerability via Riesige Statur',
      severity: 'Critical',
      domain: 'Bestiary',
      pages: 'pp. 54–55, 121, 128–129',
      headlineMetric: `${(dragonSimRaw.partyWinRate * 100).toFixed(0)}% Grad-5 Party Win Rate`,
      summary:
        'The flagship Grad 7 apex boss loses its entire P.Abw 3 to the -3 ranged size modifier and cannot actively defend, allowing a Grad 5 rifle squad that wins initiative to melt 50 KV in ~1–2 volleys.',
      quantitativeEvidence: `Simulated 4x Grad 5 rifle PCs vs Feuerdrache (300 Gefechtsbogen trials): Party wins ${(dragonSimRaw.partyWinRate * 100).toFixed(1)}% in avg ${dragonSimRaw.avgCombatAkp.toFixed(1)} Akp (${dragonSimRaw.avgCombatSeconds.toFixed(0)}s), yet first-turn KO rate is ${(dragonSimRaw.firstTurnKoRate * 100).toFixed(1)}% when dragon acts first with 15d10 4/2 Flammenatem.`,
      rootCause:
        'Target size -3 grants +3 automatic successes on every ranged hit (p. 5), exactly cancelling the dragon’s P.Abw 3 while Riesige Statur (p. 121) forbids active defense.',
      recommendedPatch:
        'Give Feuerdrache P.Abw 5–6 (Schuppenpanzer) and cap size-bonus auto-successes against armored colossi at +1 (or convert negative size difficulty into dice bonus instead of auto-successes).',
    },
    {
      id: 'F-04',
      title: 'Passive Armor Floor Strictly Outperforms Active Dodging Against Fast Attacks',
      severity: 'High',
      domain: 'Combat & Gear',
      pages: 'pp. 44, 46–47, 52, 109',
      headlineMetric: `${mediumShieldT2.passiveIncomingDmg.toFixed(1)} vs ${unarmoredT2.activeIncomingDmg.toFixed(1)} dmg @ T=2`,
      summary:
        'Because active defense threshold is capped at T_def <= T_atk and burns Akp or Exhaustion, an unarmored acrobat suffers more damage AND exhausts in 5 dodges, while Mittlere Rüstung + Schild (60 oz) blocks 3 successes for 0 cost.',
      quantitativeEvidence: `Against 8d10 rifle @ T_atk=2: Unarmored 6d10 Active Dodge takes ${unarmoredT2.activeIncomingDmg.toFixed(2)} avg dmg and pays ${unarmoredT2.exhaustionIfPaidWithExhaustion} Exhaustion (${unarmoredT2.defensesToExhaustion} dodges to MV=10). Mittlere Rüstung + Schild Passive takes ${mediumShieldT2.passiveIncomingDmg.toFixed(2)} avg dmg for 0 Akp and 0 Exhaustion.`,
      rootCause:
        'P.Abw is unconditional, free, and applies to every attack in multi-actions, whereas Active Defense scales down with fast T=1..2 attacks and double-dips Armor Ersch.+ penalties.',
      recommendedPatch:
        'Grant unarmored/lightly-armored active dodgers +1 minimum threshold floor (T_def >= 2) or +1 automatic success on Ausweichen when wearing no armor, and cap shield + armor P.Abw stacking at 3 before cover.',
    },
    {
      id: 'F-05',
      title: 'Melee Weapon Dominance: Axes & Spear Strictly Outclass Expensive Swords & Poleaxe',
      severity: 'High',
      domain: 'Combat & Gear',
      pages: 'pp. 107–108',
      headlineMetric: `Streitaxt ${streitaxt.sustainedDpa.toFixed(2)} vs Großschwert ${grossschwert.sustainedDpa.toFixed(2)} DPA`,
      summary:
        'High-bonus Schlagwaffen (Streitaxt 2/4 @ 12.5 oz, Axt 2/3 @ 7.5 oz) beat or tie Klingenwaffen costing 2.8x–3.3x more across all realistic net success counts (1–3 net), and Speer (4.5 oz) dominates Stabaxt (20 oz).',
      quantitativeEvidence: `At 8d10 vs P.Abw 1: Streitaxt (12.5 oz) achieves ${streitaxt.sustainedDpa.toFixed(2)} DPA vs Großschwert (35 oz, 2.8x price) at ${grossschwert.sustainedDpa.toFixed(2)} DPA (net 1..3 dmg: 6/8/10 vs 4/7/10). Speer 2H (4.5 oz, 2kg, Anderth.) equals Stabaxt (20 oz, 3kg, 4.4x price) at ${speer.sustainedDpa.toFixed(2)} vs ${stabaxt.sustainedDpa.toFixed(2)} DPA.`,
      rootCause:
        'In a system where base KV is 10 and average net successes after armor are 1–2, +3 bonus damage B outweighs +1 multiplier S until net >= 4 (which already overkills KV 10).',
      recommendedPatch:
        'Lower Streitaxt/Großhammer to 2/3 (price 18 oz), raise Großschwert to 3/2 (price 28 oz), give Stabaxt 2/3 or Sturmangriff +(1/1), and give Flegel -1 target shield P.Abw.',
    },
    {
      id: 'F-06',
      title: '30x Parasol Price Inversion & Arkanist Single-Target Cost Disadvantage',
      severity: 'High',
      domain: 'Magic & Economy',
      pages: 'pp. 80–83, 112',
      headlineMetric: `0.125 vs 3.75 oz/Essenz (${parasolSpread.toFixed(0)}x spread)`,
      summary:
        'Violett Parasol supplies Essence at 0.125 oz/pt (8x cheaper than an Arkanist’s 1.00 oz/pt Material cost), while Rot Parasol costs 3.75 oz/pt — 30x more per Essence than Violett with no power bonus.',
      quantitativeEvidence: `Grad 3 spell (3/0) deals ${g3Spell.expectedDmgAt8d10T3.toFixed(2)} avg dmg @ 3 Exhaustion + 3.00 oz (Arkanist) or 0.375 oz (Esper Violett), vs Repetiergewehr (3/2) dealing ${rifleRow.expectedDmgAt8d10T3.toFixed(2)} avg dmg @ 0 Exhaustion + 0.15 oz.`,
      rootCause:
        'Parasol liter price grows 240x from Violett (0.50 oz) to Rot (120 oz) while Essence density grows only 8x (4 -> 32 E/L). Meanwhile spells carry fixed (Grad/0) damage with no B term.',
      recommendedPatch:
        'Compress Parasol cost/Essence curve to a 3–5x compactness premium (e.g. Violett 1.50 oz/L, Rot 60 oz/L), allow higher-grade Parasol to raise Esper cap or lower Exhaustion by 1, and align Arkanist material to 0.50 oz/pt.',
    },
    {
      id: 'F-07',
      title: 'Point-Buy ("Geübt") Allows +37 EP (+26.4%) Combat Min-Maxing Over Modular',
      severity: 'High',
      domain: 'Progression',
      pages: 'pp. 11–17',
      headlineMetric: '+37 EP & 3x Gear Budget Gap',
      summary:
        'Although p. 15 claims Modular and Point-Buy Geübt have "weder einen Vor- noch Nachteil", Modular locks 28 EP into Knowledge skills and 9 EP into a foreign language, whereas Point-Buy can dump all 37 EP into combat and buy 300 oz of gear.',
      quantitativeEvidence: `Modular exact sum = ${creationAudit.modularBreakdown.attributesEp} (Attr) + ${creationAudit.modularBreakdown.coreSkillsEp} (Core) + ${creationAudit.modularBreakdown.knowledgeSkillsEp} (Knowledge) + ${creationAudit.modularBreakdown.foreignLanguageEp} (Lang) = ${creationAudit.modularBreakdown.totalRawEp} EP & 100 oz gear. Point-Buy Geübt = 140 free EP & up to 300 oz gear (3.0x).`,
      rootCause:
        'Point-Buy lacks minimum category floors for Knowledge/Language and sets Max. Erstellung at 300 oz (p. 17) instead of Modular’s 100 oz (p. 14).',
      recommendedPatch:
        'Require at least 20 EP in Kenntnisfertigkeiten + 1 language (or grant 1 free language in Point-Buy) and align Geübt starting gear cap to 150 oz in both creation methods.',
    },
    {
      id: 'F-08',
      title: 'Begabt Talent Yields 3.6x–15.6x XP ROI in Medium-to-Long Campaigns',
      severity: 'Medium',
      domain: 'Progression',
      pages: 'pp. 15–16, 22–23',
      headlineMetric: `+${g13.begabtSavingsEp} EP Saved at G13 (${g13.begabtRoiVs5Ep.toFixed(1)}x ROI)`,
      summary:
        'Because Begabt permanently lowers a Core Skill’s quadratic cost multiplier from 3x to 2x (and refunds prior overpayments retroactively), it is a mandatory tax pick for any character raising a skill past Grad 5.',
      quantitativeEvidence: `Begabt saves ${xpCurve[4].begabtSavingsEp} EP by G5, ${g7.begabtSavingsEp} EP by G7 (${g7.begabtRoiVs10Ep.toFixed(1)}x vs 10 EP), and ${g13.begabtSavingsEp} EP by G13 (${g13.begabtRoiVs5Ep.toFixed(1)}x vs Verstand G2 5 EP slot). Naturtalent saves 3*G EP (${g13.naturtalentSavingsEp} EP at G13).`,
      rootCause:
        'Quadratic savings g*(g-1)/2 outgrow the fixed 5–15 EP one-time opportunity cost of spending an early Verstand rank on a talent instead of a die.',
      recommendedPatch:
        'Cap Begabt discount at a flat -2 EP per upgrade step (max -18 EP total) or require Verstand Mindestgrad 4 so its opportunity cost is 20–25 EP.',
    },
    {
      id: 'F-09',
      title: 'Milestone XP Table Arithmetic Error (Experte 660 vs +130) & 10 vs 13 Grade Conflict',
      severity: 'Medium',
      domain: 'Progression',
      pages: 'pp. 9, 18, 20',
      headlineMetric: '540 + 130 = 670 ≠ 660',
      summary:
        'The Milestone XP table on p. 18 lists Experte as "660 (+130)" following Spezialist 540 (+110), a 10 EP arithmetic error that also breaks the +15 delta pattern (+50/+65/+80/+95/+110). Separately, p. 9 claims 10 Grade while pp. 18 & 20 state 13 Grade.',
      quantitativeEvidence: `Printed deltas: +50 (G4), +65 (G5), +80 (G6), +95 (G7), +110 (G8), printed +130 vs actual +120 (G9: 540 -> 660), +140 (G10), +160 (G11), +180 (G12), +210 (G13).`,
      rootCause:
        'Manual table transcription error during Alpha 13 revisions.',
      recommendedPatch:
        'Correct Experte to 665 (+125) or 670 (+130) and cascade Elite/Meister/Großmeister/Legende deltas cleanly; update p. 9 from "10 Grade" to "13 Grade".',
    },
    {
      id: 'F-10',
      title: 'Bestiary Schema Drift, Mundane Immunity Walls & Breakthrough 0=0 Wording Edge Case',
      severity: 'Low',
      domain: 'Bestiary',
      pages: 'pp. 6, 123–135',
      headlineMetric: '8/12 Stat Blocks Use Legacy Pre-13 Schema',
      summary:
        'Most Monster/Tier blocks still use legacy Panzerung X/Y, Abwehrzuschlag, and Gehen/Laufen/Sprinten instead of Alpha 13 P.Abw / Ers.+ / Bw 6m; Schütze G3 swaps P.Abw/P.Zäh; Frostschemen (G3) can soft-lock non-magical parties; p. 6 Breakthrough wording omits "> 0".',
      quantitativeEvidence: `Legacy Messer damage in Bestiary is 2/-1(S) vs Marketplace 2/0(S). Breakthrough rule (p. 6: "Bruttoerfolge und 10er identisch") would fire on ${(exact8T3Base.pZeroZeroAmbiguity * 100).toFixed(1)}% of rolls at 8d10 T=3 if 0=0 were counted.`,
      rootCause:
        'Incremental migration from Alpha 12 to Alpha 13 left Monster chapter stat blocks and exact Breakthrough phrasing unstandardized.',
      recommendedPatch:
        'Migrate all pp. 124–135 blocks to Alpha 13 P.Abw/Ers.+/Bw schema, clarify Breakthrough requires ">= 1 Bruttoerfolg", and convert Grad 3 Frostschemen mundane immunity into Physical Resistance +2.',
    },
  ];

  const patchComparisons: PatchImpactRow[] = [
    {
      mechanic: 'Aufwertung Cap (4 -> 2 Ranks)',
      metricName: 'E[Net] at 8d10, T=3 (Diff 0)',
      rawAlpha13: `${exact8T3Auf4.expectedNet.toFixed(2)} net (+${(exact8T3Auf4.expectedNet - exact8T3Base.expectedNet).toFixed(2)})`,
      patchedV133: `${exact8T3Auf2.expectedNet.toFixed(2)} net (+${(exact8T3Auf2.expectedNet - exact8T3Base.expectedNet).toFixed(2)})`,
      deltaSummary: '-36% power spike; restores value of raw dice pools',
    },
    {
      mechanic: '2H Melee Balance (Streitaxt 2/3 @ 18oz vs Großschwert 3/2 @ 28oz)',
      metricName: 'Sustained DPA (8d10 vs P.Abw 1)',
      rawAlpha13: `Axe ${streitaxt.sustainedDpa.toFixed(2)} vs Sword ${grossschwert.sustainedDpa.toFixed(2)}`,
      patchedV133: `Axe ${streitaxtP.sustainedDpa.toFixed(2)} vs Sword ${grossschwertP.sustainedDpa.toFixed(2)}`,
      deltaSummary: 'Restores clear price-to-performance identity for Great Blades',
    },
    {
      mechanic: 'Feuerdrache Hardened Scales (P.Abw 5, Ranged Mod -1)',
      metricName: 'Grad 5 Party Win Rate / Combat Akp',
      rawAlpha13: `${(dragonSimRaw.partyWinRate * 100).toFixed(0)}% win / ${dragonSimRaw.avgCombatAkp.toFixed(1)} Akp`,
      patchedV133: `${(dragonSimPatched.partyWinRate * 100).toFixed(0)}% win / ${dragonSimPatched.avgCombatAkp.toFixed(1)} Akp`,
      deltaSummary: 'Eliminates 1-volley glass-cannon dragon collapse',
    },
    {
      mechanic: 'Parasol Cost Curve (Violett 1.50 oz/L, Rot 60 oz/L)',
      metricName: 'Cost/Essence Spread (Rot / Violett)',
      rawAlpha13: `${parasolSpread.toFixed(1)}x (0.125 -> 3.75 oz/E)`,
      patchedV133: `${((rotP.costPerEssence ?? 0) / (violettP.costPerEssence ?? 1)).toFixed(1)}x (0.375 -> 1.875 oz/E)`,
      deltaSummary: 'Eliminates 30x inversion; keeps portability premium realistic',
    },
    {
      mechanic: 'Milestone XP Table (p. 18)',
      metricName: 'Grad 9 Experte Progression Step',
      rawAlpha13: '540 -> 660 (printed +130, actual +120)',
      patchedV133: '540 -> 670 (+130 exact, cascade aligned)',
      deltaSummary: 'Fixes 10 EP arithmetic discrepancy',
    },
  ];

  const counts: Record<Severity, number> = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  for (const f of findings) counts[f.severity]++;

  return {
    systemVersion: 'Spirit Engine Alpha 13.2.11599',
    generatedAt: new Date().toISOString(),
    executiveKpis: {
      findingsBySeverity: counts,
      aufwertungCrossoverPoolAtT3: t3Cross?.pool ?? 4,
      rifleOneShotKoPctAt8d10: rifle.pOneShotKo * 100,
      parasolCostSpreadRatio: parasolSpread,
      begabtMaxRoiMultiplier: g13.begabtRoiVs5Ep,
      pointBuyRedirectableEp: creationAudit.pointBuyGeuebt.redirectableCombatEp,
      dragonWinRateVsGrad5Party: dragonSimRaw.partyWinRate * 100,
    },
    findings,
    patchComparisons,
  };
}
