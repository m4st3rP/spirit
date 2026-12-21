/**
 * Spirit Engine Alpha 13.2.11599 — Character Creation, XP Progression, Talent ROI & Magic/Parasol Economy Engine
 * Verified against pp. 11-23, 74-84, 112.
 */

import { MILESTONE_TIERS, MilestoneTier, PARASOL_TIERS, ParasolTier } from './catalog.ts';
import { solveExactFixedThreshold } from './dice.ts';

export interface XpCurveRow {
  grad: number;
  attributeCumulative: number;
  coreSkillCumulative: number;
  coreSkillBegabtCumulative: number;
  knowledgeCumulative: number;
  begabtSavingsEp: number;
  naturtalentSavingsEp: number;
  /** ROI multiplier of Begabt assuming 10 EP (Attribute G2->G3) talent opportunity cost */
  begabtRoiVs10Ep: number;
  /** ROI multiplier of Begabt assuming 5 EP (Attribute G1->G2) talent opportunity cost */
  begabtRoiVs5Ep: number;
}

export interface CreationAuditResult {
  modularBreakdown: {
    attributesEp: number;
    coreSkillsEp: number;
    knowledgeSkillsEp: number;
    foreignLanguageEp: number;
    totalRawEp: number;
    maxStartingGearOz: number;
  };
  pointBuyGeuebt: {
    totalEp: number;
    mandatoryKnowledgeEp: number;
    mandatoryLanguageEp: number;
    redirectableCombatEp: number;
    redirectableSharePct: number;
    maxStartingGearOz: number;
    gearBudgetMultiplier: number;
  };
  milestoneAudit: {
    tiers: MilestoneTier[];
    bugTier: MilestoneTier;
    gradeCapContradiction: string;
  };
}

export interface SpellVsFirearmRow {
  label: string;
  system: 'Arkanist' | 'Esper (Violett)' | 'Esper (Blau)' | 'Esper (Rot)' | 'Schusswaffe';
  gradOrTier: string;
  damageCode: string;
  s: number;
  b: number;
  resourcePoints: number;
  exhaustionCost: number;
  silverCostPerUse: number;
  expectedDmgAt8d10T3: number;
  dpaAtT3: number;
  castsUntilExhausted: number;
}

export interface ParasolAnalysisRow extends ParasolTier {
  ratioVsViolett: number | null;
  ratioVsArkanistMaterial: number | null;
}

/** Exact cumulative XP cost for Attribute from G1 to target grad (p. 15, 18): sum_{k=1}^{g-1} 5*k = 5*g*(g-1)/2 */
export function attributeCumulativeEp(grad: number): number {
  if (grad <= 1) return 0;
  return (5 * grad * (grad - 1)) / 2;
}

/** Exact cumulative XP cost for Core Skill from G0 to target grad (p. 16, 18): 3 + 3*g*(g-1)/2 */
export function coreSkillCumulativeEp(grad: number): number {
  if (grad <= 0) return 0;
  return 3 + (3 * grad * (grad - 1)) / 2;
}

/** Exact cumulative XP cost for Core Skill with Begabt talent (p. 22): step drops from g*3 to g*2; new learn remains 3 EP */
export function coreSkillBegabtCumulativeEp(grad: number): number {
  if (grad <= 0) return 0;
  return 3 + grad * (grad - 1);
}

/** Exact cumulative XP cost for Knowledge Skill from G0 to target grad (p. 16, 18): 2 + 2*g*(g-1)/2 */
export function knowledgeCumulativeEp(grad: number): number {
  if (grad <= 0) return 0;
  return 2 + grad * (grad - 1);
}

export function computeXpAndTalentRoi(maxGrad = 13): XpCurveRow[] {
  const rows: XpCurveRow[] = [];
  for (let g = 1; g <= maxGrad; g++) {
    const attr = attributeCumulativeEp(g);
    const core = coreSkillCumulativeEp(g);
    const coreBegabt = coreSkillBegabtCumulativeEp(g);
    const know = knowledgeCumulativeEp(g);
    const begabtSave = core - coreBegabt; // exact = g*(g-1)/2
    // Naturtalent (p. 23): adds 1 free rank without raising upgrade cost -> saves cost of step (g -> g+1) = 3*g EP
    const naturtalentSave = 3 * g;

    rows.push({
      grad: g,
      attributeCumulative: attr,
      coreSkillCumulative: core,
      coreSkillBegabtCumulative: coreBegabt,
      knowledgeCumulative: know,
      begabtSavingsEp: begabtSave,
      naturtalentSavingsEp: naturtalentSave,
      begabtRoiVs10Ep: begabtSave / 10,
      begabtRoiVs5Ep: begabtSave / 5,
    });
  }
  return rows;
}

export function auditCharacterCreationAndMilestones(): CreationAuditResult {
  // Modular creation (pp. 11-14):
  // - Attributes: 2x G3 (15 each), 2x G2 (5 each), 1x G1 (0) = 40 EP
  // - Core Skills: 3x G3 (12 each), 3x G2 (6 each), 3x G1 (3 each) = 63 EP
  // - Knowledge Skills: 2x G3 (8 each), 2x G2 (4 each), 2x G1 (2 each) = 28 EP
  // - 1 Foreign Language = 9 EP
  const attributesEp = 2 * attributeCumulativeEp(3) + 2 * attributeCumulativeEp(2);
  const coreSkillsEp = 3 * coreSkillCumulativeEp(3) + 3 * coreSkillCumulativeEp(2) + 3 * coreSkillCumulativeEp(1);
  const knowledgeSkillsEp = 2 * knowledgeCumulativeEp(3) + 2 * knowledgeCumulativeEp(2) + 2 * knowledgeCumulativeEp(1);
  const foreignLanguageEp = 9;
  const totalRawEp = attributesEp + coreSkillsEp + knowledgeSkillsEp + foreignLanguageEp;

  const redirectableCombatEp = knowledgeSkillsEp + foreignLanguageEp; // 37 EP
  const bugTier = MILESTONE_TIERS.find((t) => t.hasArithmeticBug) ?? MILESTONE_TIERS[8];

  return {
    modularBreakdown: {
      attributesEp,
      coreSkillsEp,
      knowledgeSkillsEp,
      foreignLanguageEp,
      totalRawEp,
      maxStartingGearOz: 100,
    },
    pointBuyGeuebt: {
      totalEp: 140,
      mandatoryKnowledgeEp: 0,
      mandatoryLanguageEp: 0,
      redirectableCombatEp,
      redirectableSharePct: (redirectableCombatEp / 140) * 100,
      maxStartingGearOz: 300,
      gearBudgetMultiplier: 3,
    },
    milestoneAudit: {
      tiers: MILESTONE_TIERS,
      bugTier,
      gradeCapContradiction: 'Page 9 states max 10 Grade for Attributes/Skills; Pages 18 & 20 state 13 Grade.',
    },
  };
}

export function analyzeParasolEconomy(priceOverrides?: Record<string, number>): ParasolAnalysisRow[] {
  const violettBase =
    (priceOverrides?.['violett'] ?? PARASOL_TIERS[1].pricePerLiter!) / PARASOL_TIERS[1].essencePerLiter;

  return PARASOL_TIERS.map((tier) => {
    const price = priceOverrides?.[tier.id] ?? tier.pricePerLiter;
    const costPerEssence = price !== null ? price / tier.essencePerLiter : null;
    return {
      ...tier,
      pricePerLiter: price,
      costPerEssence,
      ratioVsViolett: costPerEssence !== null ? costPerEssence / violettBase : null,
      // Arkanist Material payment = 1.00 oz per resource point (p. 83)
      ratioVsArkanistMaterial: costPerEssence !== null ? costPerEssence / 1.0 : null,
    };
  });
}

export function compareMagicVsFirearms(pool = 8, targetPAbw = 1): SpellVsFirearmRow[] {
  const dist = solveExactFixedThreshold({
    pool,
    threshold: 3,
    difficulty: targetPAbw,
    aufwertung: 0,
    verbesserteDurchbrueche: false,
  });

  const expDmg = (s: number, b: number) => {
    let sum = 0;
    for (let net = 1; net <= 7; net++) {
      sum += Math.max(0, net * s + b) * dist.netPmf[net];
    }
    return sum;
  };

  // Grad 3 Spell: damage code (3/0), 6 resource pts (max 3 paid via Material/Essence, 3 paid via Exhaustion)
  // Grad 4 Spell: damage code (4/0), 8 resource pts (max 4 Material/Essence, 4 Exhaustion)
  const g3Dmg = expDmg(3, 0);
  const g4Dmg = expDmg(4, 0);
  const rifleDmg = expDmg(3, 2);
  const shotgunDmg = expDmg(2, 3);
  const pbDmg = expDmg(4, 2);

  return [
    {
      label: 'Arkaner Schadenszauber (Grad 3)',
      system: 'Arkanist',
      gradOrTier: 'Grad 3',
      damageCode: '3/0',
      s: 3,
      b: 0,
      resourcePoints: 6,
      exhaustionCost: 3,
      silverCostPerUse: 3.0, // 3 Material pts @ 1.00 oz/pt (p. 83)
      expectedDmgAt8d10T3: g3Dmg,
      dpaAtT3: g3Dmg / 3,
      castsUntilExhausted: Math.floor(10 / 3),
    },
    {
      label: 'Esper-Wirkung (Grad 3, Violett-EFA)',
      system: 'Esper (Violett)',
      gradOrTier: 'Grad 3',
      damageCode: '3/0',
      s: 3,
      b: 0,
      resourcePoints: 6,
      exhaustionCost: 3,
      silverCostPerUse: 3 * 0.125, // 0.375 oz (8x cheaper than Arkanist!)
      expectedDmgAt8d10T3: g3Dmg,
      dpaAtT3: g3Dmg / 3,
      castsUntilExhausted: Math.floor(10 / 3),
    },
    {
      label: 'Esper-Wirkung (Grad 3, Rot-EFA)',
      system: 'Esper (Rot)',
      gradOrTier: 'Grad 3',
      damageCode: '3/0',
      s: 3,
      b: 0,
      resourcePoints: 6,
      exhaustionCost: 3,
      silverCostPerUse: 3 * 3.75, // 11.25 oz (30x Violett!)
      expectedDmgAt8d10T3: g3Dmg,
      dpaAtT3: g3Dmg / 3,
      castsUntilExhausted: Math.floor(10 / 3),
    },
    {
      label: 'Arkaner Schadenszauber (Grad 4)',
      system: 'Arkanist',
      gradOrTier: 'Grad 4',
      damageCode: '4/0',
      s: 4,
      b: 0,
      resourcePoints: 8,
      exhaustionCost: 4,
      silverCostPerUse: 4.0,
      expectedDmgAt8d10T3: g4Dmg,
      dpaAtT3: g4Dmg / 3,
      castsUntilExhausted: Math.floor(10 / 4),
    },
    {
      label: 'Repetiergewehr (35 oz)',
      system: 'Schusswaffe',
      gradOrTier: 'Zivil',
      damageCode: '3/2',
      s: 3,
      b: 2,
      resourcePoints: 0,
      exhaustionCost: 0,
      silverCostPerUse: 0.15,
      expectedDmgAt8d10T3: rifleDmg,
      dpaAtT3: rifleDmg / 3,
      castsUntilExhausted: Infinity,
    },
    {
      label: 'Schrotflinte Laufg. (30 oz)',
      system: 'Schusswaffe',
      gradOrTier: 'Zivil',
      damageCode: '2/3',
      s: 2,
      b: 3,
      resourcePoints: 0,
      exhaustionCost: 0,
      silverCostPerUse: 0.2,
      expectedDmgAt8d10T3: shotgunDmg,
      dpaAtT3: shotgunDmg / 3,
      castsUntilExhausted: Infinity,
    },
    {
      label: '*Panzerbüchse (250 oz)',
      system: 'Schusswaffe',
      gradOrTier: 'Kriegswaffe',
      damageCode: '4/2',
      s: 4,
      b: 2,
      resourcePoints: 0,
      exhaustionCost: 0,
      silverCostPerUse: 1.0,
      expectedDmgAt8d10T3: pbDmg,
      dpaAtT3: pbDmg / 3,
      castsUntilExhausted: Infinity,
    },
  ];
}
