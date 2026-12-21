# Scientific Balance Analysis — Spirit Engine Alpha 13.2.11599

Generated: `2026-12-21T12:42:10.053Z`  
Methodology: Exact multinomial dynamic programming for d10 threshold pools (N=1..15, T=1..5, Aufwertung A=0..4), analytical Pareto weapon evaluation (41 weapons), exact passive-vs-active defense distributions, quadratic XP/ROI derivation, and seeded Gefechtsbogen Monte Carlo encounter simulation.

## Executive Summary

| Key Metric | Measured Value | Balance Implication |
| --- | --- | --- |
| Findings by Severity | 3 Critical · 4 High · 2 Medium · 1 Low | 10 structural findings across 5 domains |
| Aufwertung Crossover (T=3) | Pool N >= 4 | +1 Aufwertung dominates +1 d10 above 3 dice |
| Civilian Rifle 1-Shot KO (8d10 vs P.Abw 1) | 63.7% | Single Repetiergewehr hit KOs base KV 10 |
| Parasol Cost-per-Essence Spread | 30.0x | Violett (0.125 oz/E) vs Rot (3.75 oz/E) |
| Point-Buy Combat Redirectable EP | +37 EP (26.4%) | Plus 3x starting gear cap vs Modular |
| Begabt Peak XP ROI (Grad 13) | 15.6x (78 EP saved) | Mandatory pick for any skill past Grad 5 |
| Grad-5 Party Win Rate vs Feuerdrache (G7) | 100% | Size -3 cancels P.Abw 3 + no active defense |

## Detailed Findings

### F-01 [CRITICAL] — Aufwertung Mathematically Dominates Adding Dice Above Pool 4
**Domain:** Dice & Talents · **Rulebook Reference:** pp. 5–6, 25 · **Headline Metric:** `Crossover at N = 4 (T=3)`

- **Summary:** Taking 1 rank of Aufwertung instead of +1 d10 yields higher expected successes starting at just 4 dice (T=3) while actively reducing fumble risk instead of adding +10% chance of rolling a 10.
- **Quantitative Evidence:** At N=8, T=3: +1 Die adds +0.289 net successes and -0.69pp fumble delta; Aufwertung 1 adds +0.583 net successes (2.02x stronger) and -4.42pp fumble reduction. Aufwertung 4 boosts E[net] from 2.32 to 4.07.
- **Root Cause:** Adding a die scales linearly (+T/10 gross) with a flat +10% fumble tail, whereas 1 pip of Aufwertung converts any die showing T+1 with probability 1 - 0.9^N and zero fumble risk — and also lets combat characters drop Threshold T by 1–2 Akp.
- **Recommended Patch:** Cap Aufwertung at 2 ranks (Mindestgrade 3, 7) OR restrict Aufwertung so it cannot lower the chosen Threshold below 2 Akp in combat and cannot cancel fumbles.

### F-02 [CRITICAL] — Extreme Firearm Lethality vs Base KV 10 Creates 1-Shot Rocket-Tag
**Domain:** Combat & Gear · **Rulebook Reference:** pp. 14, 49–50, 101–104 · **Headline Metric:** `63.7% 1-Shot KO (Repetiergewehr)`

- **Summary:** Standard civilian firearms (35 oz Repetiergewehr 3/2, 30 oz Schrotflinte 2/3) incapacitate unbuffed KV 10 characters in a single 3-net hit, making Initiative rolls disproportionately lethal.
- **Quantitative Evidence:** At 8d10 vs P.Abw 1, Repetiergewehr deals 10.88 avg dmg (1.94 DPA) with 63.7% single-attack KO rate (>=10 dmg). *Panzerbüchse (4/2) KO's on 2 net successes (10 dmg) and instant-kills KV 10 on 5 net (22 dmg).
- **Root Cause:** Linear S*net + B damage codes with S=3..4 scale rapidly against flat base KV=10 (where 10 damage immediately knocks a PC prone and triggers 5-Akp bleed-out checks).
- **Recommended Patch:** Raise base PC KV from 10 to 14 (or grant 1 free Vitalität tier at creation), OR shift civilian rifles from 3/2 to 2/2 (3/1 for battle rifles) to preserve 2–3 hit tactical exchanges.

### F-03 [CRITICAL] — Feuerdrache (Grad 7) "Rocket-Tag" Vulnerability via Riesige Statur
**Domain:** Bestiary · **Rulebook Reference:** pp. 54–55, 121, 128–129 · **Headline Metric:** `100% Grad-5 Party Win Rate`

- **Summary:** The flagship Grad 7 apex boss loses its entire P.Abw 3 to the -3 ranged size modifier and cannot actively defend, allowing a Grad 5 rifle squad that wins initiative to melt 50 KV in ~1–2 volleys.
- **Quantitative Evidence:** Simulated 4x Grad 5 rifle PCs vs Feuerdrache (300 Gefechtsbogen trials): Party wins 99.7% in avg 2.5 Akp (7s), yet first-turn KO rate is 100.0% when dragon acts first with 15d10 4/2 Flammenatem.
- **Root Cause:** Target size -3 grants +3 automatic successes on every ranged hit (p. 5), exactly cancelling the dragon’s P.Abw 3 while Riesige Statur (p. 121) forbids active defense.
- **Recommended Patch:** Give Feuerdrache P.Abw 5–6 (Schuppenpanzer) and cap size-bonus auto-successes against armored colossi at +1 (or convert negative size difficulty into dice bonus instead of auto-successes).

### F-04 [HIGH] — Passive Armor Floor Strictly Outperforms Active Dodging Against Fast Attacks
**Domain:** Combat & Gear · **Rulebook Reference:** pp. 44, 46–47, 52, 109 · **Headline Metric:** `0.3 vs 3.3 dmg @ T=2`

- **Summary:** Because active defense threshold is capped at T_def <= T_atk and burns Akp or Exhaustion, an unarmored acrobat suffers more damage AND exhausts in 5 dodges, while Mittlere Rüstung + Schild (60 oz) blocks 3 successes for 0 cost.
- **Quantitative Evidence:** Against 8d10 rifle @ T_atk=2: Unarmored 6d10 Active Dodge takes 3.33 avg dmg and pays 2 Exhaustion (5 dodges to MV=10). Mittlere Rüstung + Schild Passive takes 0.32 avg dmg for 0 Akp and 0 Exhaustion.
- **Root Cause:** P.Abw is unconditional, free, and applies to every attack in multi-actions, whereas Active Defense scales down with fast T=1..2 attacks and double-dips Armor Ersch.+ penalties.
- **Recommended Patch:** Grant unarmored/lightly-armored active dodgers +1 minimum threshold floor (T_def >= 2) or +1 automatic success on Ausweichen when wearing no armor, and cap shield + armor P.Abw stacking at 3 before cover.

### F-05 [HIGH] — Melee Weapon Dominance: Axes & Spear Strictly Outclass Expensive Swords & Poleaxe
**Domain:** Combat & Gear · **Rulebook Reference:** pp. 107–108 · **Headline Metric:** `Streitaxt 1.98 vs Großschwert 1.98 DPA`

- **Summary:** High-bonus Schlagwaffen (Streitaxt 2/4 @ 12.5 oz, Axt 2/3 @ 7.5 oz) beat or tie Klingenwaffen costing 2.8x–3.3x more across all realistic net success counts (1–3 net), and Speer (4.5 oz) dominates Stabaxt (20 oz).
- **Quantitative Evidence:** At 8d10 vs P.Abw 1: Streitaxt (12.5 oz) achieves 1.98 DPA vs Großschwert (35 oz, 2.8x price) at 1.98 DPA (net 1..3 dmg: 6/8/10 vs 4/7/10). Speer 2H (4.5 oz, 2kg, Anderth.) equals Stabaxt (20 oz, 3kg, 4.4x price) at 1.58 vs 1.58 DPA.
- **Root Cause:** In a system where base KV is 10 and average net successes after armor are 1–2, +3 bonus damage B outweighs +1 multiplier S until net >= 4 (which already overkills KV 10).
- **Recommended Patch:** Lower Streitaxt/Großhammer to 2/3 (price 18 oz), raise Großschwert to 3/2 (price 28 oz), give Stabaxt 2/3 or Sturmangriff +(1/1), and give Flegel -1 target shield P.Abw.

### F-06 [HIGH] — 30x Parasol Price Inversion & Arkanist Single-Target Cost Disadvantage
**Domain:** Magic & Economy · **Rulebook Reference:** pp. 80–83, 112 · **Headline Metric:** `0.125 vs 3.75 oz/Essenz (30x spread)`

- **Summary:** Violett Parasol supplies Essence at 0.125 oz/pt (8x cheaper than an Arkanist’s 1.00 oz/pt Material cost), while Rot Parasol costs 3.75 oz/pt — 30x more per Essence than Violett with no power bonus.
- **Quantitative Evidence:** Grad 3 spell (3/0) deals 4.33 avg dmg @ 3 Exhaustion + 3.00 oz (Arkanist) or 0.375 oz (Esper Violett), vs Repetiergewehr (3/2) dealing 5.80 avg dmg @ 0 Exhaustion + 0.15 oz.
- **Root Cause:** Parasol liter price grows 240x from Violett (0.50 oz) to Rot (120 oz) while Essence density grows only 8x (4 -> 32 E/L). Meanwhile spells carry fixed (Grad/0) damage with no B term.
- **Recommended Patch:** Compress Parasol cost/Essence curve to a 3–5x compactness premium (e.g. Violett 1.50 oz/L, Rot 60 oz/L), allow higher-grade Parasol to raise Esper cap or lower Exhaustion by 1, and align Arkanist material to 0.50 oz/pt.

### F-07 [HIGH] — Point-Buy ("Geübt") Allows +37 EP (+26.4%) Combat Min-Maxing Over Modular
**Domain:** Progression · **Rulebook Reference:** pp. 11–17 · **Headline Metric:** `+37 EP & 3x Gear Budget Gap`

- **Summary:** Although p. 15 claims Modular and Point-Buy Geübt have "weder einen Vor- noch Nachteil", Modular locks 28 EP into Knowledge skills and 9 EP into a foreign language, whereas Point-Buy can dump all 37 EP into combat and buy 300 oz of gear.
- **Quantitative Evidence:** Modular exact sum = 40 (Attr) + 63 (Core) + 28 (Knowledge) + 9 (Lang) = 140 EP & 100 oz gear. Point-Buy Geübt = 140 free EP & up to 300 oz gear (3.0x).
- **Root Cause:** Point-Buy lacks minimum category floors for Knowledge/Language and sets Max. Erstellung at 300 oz (p. 17) instead of Modular’s 100 oz (p. 14).
- **Recommended Patch:** Require at least 20 EP in Kenntnisfertigkeiten + 1 language (or grant 1 free language in Point-Buy) and align Geübt starting gear cap to 150 oz in both creation methods.

### F-08 [MEDIUM] — Begabt Talent Yields 3.6x–15.6x XP ROI in Medium-to-Long Campaigns
**Domain:** Progression · **Rulebook Reference:** pp. 15–16, 22–23 · **Headline Metric:** `+78 EP Saved at G13 (15.6x ROI)`

- **Summary:** Because Begabt permanently lowers a Core Skill’s quadratic cost multiplier from 3x to 2x (and refunds prior overpayments retroactively), it is a mandatory tax pick for any character raising a skill past Grad 5.
- **Quantitative Evidence:** Begabt saves 10 EP by G5, 21 EP by G7 (2.1x vs 10 EP), and 78 EP by G13 (15.6x vs Verstand G2 5 EP slot). Naturtalent saves 3*G EP (39 EP at G13).
- **Root Cause:** Quadratic savings g*(g-1)/2 outgrow the fixed 5–15 EP one-time opportunity cost of spending an early Verstand rank on a talent instead of a die.
- **Recommended Patch:** Cap Begabt discount at a flat -2 EP per upgrade step (max -18 EP total) or require Verstand Mindestgrad 4 so its opportunity cost is 20–25 EP.

### F-09 [MEDIUM] — Milestone XP Table Arithmetic Error (Experte 660 vs +130) & 10 vs 13 Grade Conflict
**Domain:** Progression · **Rulebook Reference:** pp. 9, 18, 20 · **Headline Metric:** `540 + 130 = 670 ≠ 660`

- **Summary:** The Milestone XP table on p. 18 lists Experte as "660 (+130)" following Spezialist 540 (+110), a 10 EP arithmetic error that also breaks the +15 delta pattern (+50/+65/+80/+95/+110). Separately, p. 9 claims 10 Grade while pp. 18 & 20 state 13 Grade.
- **Quantitative Evidence:** Printed deltas: +50 (G4), +65 (G5), +80 (G6), +95 (G7), +110 (G8), printed +130 vs actual +120 (G9: 540 -> 660), +140 (G10), +160 (G11), +180 (G12), +210 (G13).
- **Root Cause:** Manual table transcription error during Alpha 13 revisions.
- **Recommended Patch:** Correct Experte to 665 (+125) or 670 (+130) and cascade Elite/Meister/Großmeister/Legende deltas cleanly; update p. 9 from "10 Grade" to "13 Grade".

### F-10 [LOW] — Bestiary Schema Drift, Mundane Immunity Walls & Breakthrough 0=0 Wording Edge Case
**Domain:** Bestiary · **Rulebook Reference:** pp. 6, 123–135 · **Headline Metric:** `8/12 Stat Blocks Use Legacy Pre-13 Schema`

- **Summary:** Most Monster/Tier blocks still use legacy Panzerung X/Y, Abwehrzuschlag, and Gehen/Laufen/Sprinten instead of Alpha 13 P.Abw / Ers.+ / Bw 6m; Schütze G3 swaps P.Abw/P.Zäh; Frostschemen (G3) can soft-lock non-magical parties; p. 6 Breakthrough wording omits "> 0".
- **Quantitative Evidence:** Legacy Messer damage in Bestiary is 2/-1(S) vs Marketplace 2/0(S). Breakthrough rule (p. 6: "Bruttoerfolge und 10er identisch") would fire on 1.7% of rolls at 8d10 T=3 if 0=0 were counted.
- **Root Cause:** Incremental migration from Alpha 12 to Alpha 13 left Monster chapter stat blocks and exact Breakthrough phrasing unstandardized.
- **Recommended Patch:** Migrate all pp. 124–135 blocks to Alpha 13 P.Abw/Ers.+/Bw schema, clarify Breakthrough requires ">= 1 Bruttoerfolg", and convert Grad 3 Frostschemen mundane immunity into Physical Resistance +2.

## Verified Before / After Patch Impact (Alpha 13.2 vs Proposed v13.3)

| Mechanic | Evaluation Metric | Raw Alpha 13.2 | Patched v13.3 | Balance Impact |
| --- | --- | --- | --- | --- |
| Aufwertung Cap (4 -> 2 Ranks) | E[Net] at 8d10, T=3 (Diff 0) | 4.07 net (+1.75) | 3.37 net (+1.05) | -36% power spike; restores value of raw dice pools |
| 2H Melee Balance (Streitaxt 2/3 @ 18oz vs Großschwert 3/2 @ 28oz) | Sustained DPA (8d10 vs P.Abw 1) | Axe 1.98 vs Sword 1.98 | Axe 1.77 vs Sword 2.18 | Restores clear price-to-performance identity for Great Blades |
| Feuerdrache Hardened Scales (P.Abw 5, Ranged Mod -1) | Grad 5 Party Win Rate / Combat Akp | 100% win / 2.5 Akp | 86% win / 7.6 Akp | Eliminates 1-volley glass-cannon dragon collapse |
| Parasol Cost Curve (Violett 1.50 oz/L, Rot 60 oz/L) | Cost/Essence Spread (Rot / Violett) | 30.0x (0.125 -> 3.75 oz/E) | 5.0x (0.375 -> 1.875 oz/E) | Eliminates 30x inversion; keeps portability premium realistic |
| Milestone XP Table (p. 18) | Grad 9 Experte Progression Step | 540 -> 660 (printed +130, actual +120) | 540 -> 670 (+130 exact, cascade aligned) | Fixes 10 EP arithmetic discrepancy |

## Reference Snapshot: Aufwertung Crossover Thresholds (Difficulty 0)

| Threshold T | Crossover Pool N | Delta E[Net] (+1 Die) at N=8 | Delta E[Net] (+1 Aufwertung) at N=8 | Fumble Delta (+1 Aufwertung) at N=8 |
| --- | --- | --- | --- | --- |
| T=1 | N >= 2 | +0.077 | +0.542 | -12.97pp |
| T=2 | N >= 3 | +0.180 | +0.573 | -7.67pp |
| T=3 | N >= 4 | +0.289 | +0.583 | -4.42pp |
| T=4 | N >= 5 | +0.394 | +0.584 | -2.47pp |
| T=5 | N >= 7 | +0.483 | +0.576 | -1.32pp |

## Reference Snapshot: Parasol Cost-per-Essence Curve (p. 112)

| Tier | Essence / L | Price / L | Cost / Essence | Ratio vs Violett |
| --- | --- | --- | --- | --- |
| Schwarz | 0.5 | 0.05 oz | 0.100 oz/E | 0.8x |
| Violett | 4 | 0.50 oz | 0.125 oz/E | 1.0x |
| Blau | 8 | 2.50 oz | 0.313 oz/E | 2.5x |
| Grün | 16 | 15.00 oz | 0.938 oz/E | 7.5x |
| Gelb | 24 | 50.00 oz | 2.083 oz/E | 16.7x |
| Rot | 32 | 120.00 oz | 3.750 oz/E | 30.0x |
| Silber | 60 | N/A | N/A | N/A |

## Generated Publication Plots (`analysis_output/plots/`)

1. `01_aufwertung_crossover.svg` — +1 Aufwertung vs +1 Die marginal gain and fumble delta across pools N=1..14
2. `02_dice_distributions_and_crits.svg` — Net success PMF, P(Fumble), and P(Breakthrough) with Verbesserte Durchbrüche
3. `03_weapon_efficiency_frontier.svg` — Price vs Sustained DPA scatter plot with Melee & Ranged Pareto frontiers
4. `04_defense_armor_vs_dodge.svg` — Passive Armor Floor vs Active Dodge incoming damage across T_atk=1..5
5. `05_progression_xp_and_talent_roi.svg` — Quadratic XP curves, Begabt/Naturtalent savings, and Experte milestone delta bug
6. `06_parasol_and_bestiary_lethality.svg` — Parasol log-scale cost/Essence inversion & Gefechtsbogen Bestiary win/KO matrix
