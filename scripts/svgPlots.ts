/**
 * Spirit Engine Alpha 13.2.11599 — Publication-Grade Standalone SVG Plot Generator
 * Shared between CLI (`scripts/analyze.ts`) and React Scientific Workbench (`src/components/*`).
 * Palette: Clinical Light (#FFFFFF canvas, #E2E8F0 hairlines, #0F172A ink, #475569 muted,
 * colorblind-safe Okabe-Ito/scientific accents #2563EB, #D97706, #DC2626, #059669, #6366F1).
 */

import {
  analyzeDefenseAsymmetry,
  analyzeWeaponCatalog,
  getDefaultPartyPreset,
  simulateGefechtsbogenEncounter,
} from '../src/engine/combat.ts';
import {
  Threshold,
  computeAufwertungCrossoverMatrix,
  solveExactFixedThreshold,
} from '../src/engine/dice.ts';
import {
  analyzeParasolEconomy,
  auditCharacterCreationAndMilestones,
  computeXpAndTalentRoi,
} from '../src/engine/economy.ts';

export interface PlotDefinition {
  id: string;
  filename: string;
  figureNumber: string;
  title: string;
  subtitle: string;
  findingRefs: string[];
  render: () => string;
}

const FONT_SANS = "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
const FONT_MONO = "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace";

function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function svgFrame(
  width: number,
  height: number,
  title: string,
  subtitle: string,
  body: string
): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="${esc(title)}" style="background:#FFFFFF;font-family:${FONT_SANS}">
  <rect x="0" y="0" width="${width}" height="${height}" fill="#FFFFFF"/>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" fill="none" stroke="#E2E8F0" stroke-width="1"/>
  <text x="28" y="32" font-size="15" font-weight="700" fill="#0F172A">${esc(title)}</text>
  <text x="28" y="50" font-size="11.5" fill="#475569">${esc(subtitle)}</text>
  <line x1="28" y1="62" x2="${width - 28}" y2="62" stroke="#E2E8F0" stroke-width="1"/>
  ${body}
  <text x="${width - 28}" y="${height - 12}" text-anchor="end" font-size="9.5" font-family="${FONT_MONO}" fill="#94A3B8">Spirit Engine Alpha 13.2.11599 · Exact Analytical &amp; Seeded Simulation</text>
</svg>`;
}

/**
 * Figure 1: +1 Aufwertung vs +1 Die Marginal Gain & Fumble Delta Crossover (N=1..14)
 */
export function renderAufwertungCrossoverSvg(): string {
  const W = 880;
  const H = 460;
  const matrix = computeAufwertungCrossoverMatrix(14, 0);

  // Left panel: Delta E[Net] vs Pool N for T=3 and T=4
  const lx0 = 72;
  const lx1 = 445;
  const ly0 = 96;
  const ly1 = 385;
  const maxYLeft = 0.85;

  const mapLX = (n: number) => lx0 + ((n - 1) / 13) * (lx1 - lx0);
  const mapLY = (v: number) => ly1 - (v / maxYLeft) * (ly1 - ly0);

  const t3Rows = matrix.filter((r) => r.threshold === 3);
  const t4Rows = matrix.filter((r) => r.threshold === 4);

  const pathOf = (pts: Array<[number, number]>) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

  const aufT3Path = pathOf(t3Rows.map((r) => [mapLX(r.pool), mapLY(r.deltaNetAufwertung1)]));
  const dieT3Path = pathOf(t3Rows.map((r) => [mapLX(r.pool), mapLY(r.deltaNetAddDie)]));
  const aufT4Path = pathOf(t4Rows.map((r) => [mapLX(r.pool), mapLY(r.deltaNetAufwertung1)]));
  const dieT4Path = pathOf(t4Rows.map((r) => [mapLX(r.pool), mapLY(r.deltaNetAddDie)]));

  // Right panel: Fumble Rate Delta (pp) at T=3 (+1 Die vs +1 Aufwertung)
  const rx0 = 515;
  const rx1 = 844;
  const ry0 = 96;
  const ry1 = 385;
  const minR = -8;
  const maxR = 4;
  const mapRX = (n: number) => rx0 + ((n - 1) / 13) * (rx1 - rx0);
  const mapRY = (pp: number) => ry1 - ((pp - minR) / (maxR - minR)) * (ry1 - ry0);

  const fumAufPath = pathOf(
    t3Rows.map((r) => [mapRX(r.pool), mapRY(r.deltaFumbleAufwertung1 * 100)])
  );
  const fumDiePath = pathOf(
    t3Rows.map((r) => [mapRX(r.pool), mapRY(r.deltaFumbleAddDie * 100)])
  );

  let gridLeft = '';
  for (let tick = 0; tick <= 0.8 + 1e-6; tick += 0.2) {
    const y = mapLY(tick);
    gridLeft += `<line x1="${lx0}" y1="${y.toFixed(1)}" x2="${lx1}" y2="${y.toFixed(1)}" stroke="#E2E8F0" stroke-width="1"/>`;
    gridLeft += `<text x="${lx0 - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" font-family="${FONT_MONO}" fill="#475569">+${tick.toFixed(1)}</text>`;
  }
  for (const n of [1, 2, 4, 6, 8, 10, 12, 14]) {
    const x = mapLX(n);
    gridLeft += `<line x1="${x.toFixed(1)}" y1="${ly0}" x2="${x.toFixed(1)}" y2="${ly1}" stroke="#F1F5F9" stroke-width="1"/>`;
    gridLeft += `<text x="${x.toFixed(1)}" y="${ly1 + 16}" text-anchor="middle" font-size="10" font-family="${FONT_MONO}" fill="#475569">${n}</text>`;
  }

  let gridRight = '';
  for (const pp of [-8, -6, -4, -2, 0, 2, 4]) {
    const y = mapRY(pp);
    const isZero = pp === 0;
    gridRight += `<line x1="${rx0}" y1="${y.toFixed(1)}" x2="${rx1}" y2="${y.toFixed(1)}" stroke="${isZero ? '#94A3B8' : '#E2E8F0'}" stroke-width="${isZero ? 1.2 : 1}" ${isZero ? 'stroke-dasharray="4,3"' : ''}/>`;
    gridRight += `<text x="${rx0 - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" font-family="${FONT_MONO}" fill="#475569">${pp > 0 ? `+${pp}` : pp}pp</text>`;
  }
  for (const n of [1, 4, 8, 12, 14]) {
    const x = mapRX(n);
    gridRight += `<text x="${x.toFixed(1)}" y="${ry1 + 16}" text-anchor="middle" font-size="10" font-family="${FONT_MONO}" fill="#475569">${n}</text>`;
  }

  const crossX = mapLX(4);
  const crossY = mapLY(t3Rows[3].deltaNetAufwertung1);

  const body = `
    <text x="${lx0}" y="84" font-size="12" font-weight="600" fill="#0F172A">A. Marginal Expected Net Success Gain (Diff 0)</text>
    <text x="${rx0}" y="84" font-size="12" font-weight="600" fill="#0F172A">B. Marginal Fumble Rate Change at T=3</text>

    ${gridLeft}
    <line x1="${lx0}" y1="${ly1}" x2="${lx1}" y2="${ly1}" stroke="#94A3B8" stroke-width="1"/>
    <line x1="${lx0}" y1="${ly0}" x2="${lx0}" y2="${ly1}" stroke="#94A3B8" stroke-width="1"/>

    <line x1="${crossX.toFixed(1)}" y1="${ly0}" x2="${crossX.toFixed(1)}" y2="${ly1}" stroke="#DC2626" stroke-width="1" stroke-dasharray="3,3"/>
    <path d="${dieT4Path}" fill="none" stroke="#94A3B8" stroke-width="1.8" stroke-dasharray="5,3"/>
    <path d="${aufT4Path}" fill="none" stroke="#6366F1" stroke-width="2" stroke-dasharray="5,3"/>
    <path d="${dieT3Path}" fill="none" stroke="#475569" stroke-width="2.2"/>
    <path d="${aufT3Path}" fill="none" stroke="#2563EB" stroke-width="2.6"/>

    <circle cx="${crossX.toFixed(1)}" cy="${crossY.toFixed(1)}" r="4.5" fill="#DC2626" stroke="#FFFFFF" stroke-width="1.5"/>
    <text x="${(crossX + 8).toFixed(1)}" y="${(crossY - 12).toFixed(1)}" font-size="10.5" font-weight="600" fill="#DC2626">Crossover N = 4 (T=3)</text>

    <text x="${((lx0 + lx1) / 2).toFixed(1)}" y="${ly1 + 36}" text-anchor="middle" font-size="11" fill="#475569">Dice Pool Size (N d10)</text>

    <rect x="${lx0 + 8}" y="${ly0 + 6}" width="210" height="74" fill="#FFFFFF" fill-opacity="0.92" stroke="#E2E8F0"/>
    <line x1="${lx0 + 16}" y1="${ly0 + 21}" x2="${lx0 + 36}" y2="${ly0 + 21}" stroke="#2563EB" stroke-width="2.6"/>
    <text x="${lx0 + 42}" y="${ly0 + 24}" font-size="10" fill="#0F172A">+1 Aufwertung (T=3)</text>
    <line x1="${lx0 + 16}" y1="${ly0 + 38}" x2="${lx0 + 36}" y2="${ly0 + 38}" stroke="#475569" stroke-width="2.2"/>
    <text x="${lx0 + 42}" y="${ly0 + 41}" font-size="10" fill="#0F172A">+1 Die (T=3)</text>
    <line x1="${lx0 + 16}" y1="${ly0 + 55}" x2="${lx0 + 36}" y2="${ly0 + 55}" stroke="#6366F1" stroke-width="2" stroke-dasharray="5,3"/>
    <text x="${lx0 + 42}" y="${ly0 + 58}" font-size="10" fill="#475569">+1 Aufwertung (T=4, cross N=6)</text>
    <line x1="${lx0 + 16}" y1="${ly0 + 71}" x2="${lx0 + 36}" y2="${ly0 + 71}" stroke="#94A3B8" stroke-width="1.8" stroke-dasharray="5,3"/>
    <text x="${lx0 + 42}" y="${ly0 + 74}" font-size="10" fill="#475569">+1 Die (T=4)</text>

    ${gridRight}
    <line x1="${rx0}" y1="${ry1}" x2="${rx1}" y2="${ry1}" stroke="#94A3B8" stroke-width="1"/>
    <line x1="${rx0}" y1="${ry0}" x2="${rx0}" y2="${ry1}" stroke="#94A3B8" stroke-width="1"/>

    <path d="${fumDiePath}" fill="none" stroke="#DC2626" stroke-width="2.2"/>
    <path d="${fumAufPath}" fill="none" stroke="#059669" stroke-width="2.6"/>

    <text x="${((rx0 + rx1) / 2).toFixed(1)}" y="${ry1 + 36}" text-anchor="middle" font-size="11" fill="#475569">Dice Pool Size (N d10)</text>

    <rect x="${rx1 - 188}" y="${ry1 - 54}" width="180" height="46" fill="#FFFFFF" fill-opacity="0.92" stroke="#E2E8F0"/>
    <line x1="${rx1 - 180}" y1="${ry1 - 37}" x2="${rx1 - 160}" y2="${ry1 - 37}" stroke="#DC2626" stroke-width="2.2"/>
    <text x="${rx1 - 154}" y="${ry1 - 34}" font-size="10" fill="#0F172A">+1 Die (adds 10s tail)</text>
    <line x1="${rx1 - 180}" y1="${ry1 - 20}" x2="${rx1 - 160}" y2="${ry1 - 20}" stroke="#059669" stroke-width="2.6"/>
    <text x="${rx1 - 154}" y="${ry1 - 17}" font-size="10" fill="#0F172A">+1 Aufwertung (cancels)</text>
  `;

  return svgFrame(
    W,
    H,
    'Figure 1 · Aufwertung vs. Raw Dice Pool Marginal Dominance (Finding F-01)',
    'Exact combinatorial DP evaluation (pp. 5–6, 25): Aufwertung surpasses +1 d10 at N=4 (T=3) while suppressing fumble risk.',
    body
  );
}

/**
 * Figure 2: Net Success PMF & Breakthrough / Fumble Dynamics across Thresholds (8d10)
 */
export function renderDiceDistributionsSvg(): string {
  const W = 880;
  const H = 460;
  const base = solveExactFixedThreshold({
    pool: 8,
    threshold: 3,
    difficulty: 0,
    aufwertung: 0,
    verbesserteDurchbrueche: false,
  });
  const auf2 = solveExactFixedThreshold({
    pool: 8,
    threshold: 3,
    difficulty: 0,
    aufwertung: 2,
    verbesserteDurchbrueche: false,
  });
  const auf4 = solveExactFixedThreshold({
    pool: 8,
    threshold: 3,
    difficulty: 0,
    aufwertung: 4,
    verbesserteDurchbrueche: false,
  });

  // Left panel: Grouped PMF bars for net = 0..7
  const lx0 = 64;
  const lx1 = 445;
  const ly0 = 96;
  const ly1 = 385;
  const maxP = 0.4;
  const mapLY = (p: number) => ly1 - (p / maxP) * (ly1 - ly0);

  let leftBars = '';
  for (let tick = 0; tick <= 0.4 + 1e-6; tick += 0.1) {
    const y = mapLY(tick);
    leftBars += `<line x1="${lx0}" y1="${y.toFixed(1)}" x2="${lx1}" y2="${y.toFixed(1)}" stroke="#E2E8F0" stroke-width="1"/>`;
    leftBars += `<text x="${lx0 - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" font-family="${FONT_MONO}" fill="#475569">${(tick * 100).toFixed(0)}%</text>`;
  }

  const slotW = (lx1 - lx0) / 8;
  const barW = slotW * 0.25;
  for (let k = 0; k <= 7; k++) {
    const cx = lx0 + (k + 0.5) * slotW;
    const vals = [
      { v: base.netPmf[k], fill: '#94A3B8' },
      { v: auf2.netPmf[k], fill: '#2563EB' },
      { v: auf4.netPmf[k], fill: '#D97706' },
    ];
    vals.forEach((b, idx) => {
      const h = (b.v / maxP) * (ly1 - ly0);
      const x = cx - 1.5 * barW + idx * barW;
      const y = ly1 - h;
      leftBars += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(barW - 1.5).toFixed(1)}" height="${h.toFixed(1)}" fill="${b.fill}" rx="1"/>`;
    });
    leftBars += `<text x="${cx.toFixed(1)}" y="${ly1 + 16}" text-anchor="middle" font-size="10" font-family="${FONT_MONO}" fill="#475569">${k}</text>`;
  }

  // Right panel: P(Fumble) & P(Breakthrough) across T=1..5 (Normal vs Verbesserte Durchbrüche) at 8d10
  const rx0 = 515;
  const rx1 = 846;
  const ry0 = 96;
  const ry1 = 385;
  const maxRP = 0.45;
  const mapRX = (t: number) => rx0 + ((t - 1) / 4) * (rx1 - rx0);
  const mapRY = (p: number) => ry1 - (p / maxRP) * (ry1 - ry0);

  const thresholds: Threshold[] = [1, 2, 3, 4, 5];
  const stdSeries = thresholds.map((t) =>
    solveExactFixedThreshold({ pool: 8, threshold: t, difficulty: 0, aufwertung: 0, verbesserteDurchbrueche: false })
  );
  const vdbSeries = thresholds.map((t) =>
    solveExactFixedThreshold({ pool: 8, threshold: t, difficulty: 0, aufwertung: 0, verbesserteDurchbrueche: true })
  );

  const toPath = (arr: number[]) =>
    arr.map((v, i) => `${i === 0 ? 'M' : 'L'}${mapRX(i + 1).toFixed(1)},${mapRY(v).toFixed(1)}`).join(' ');

  let rightGrid = '';
  for (let tick = 0; tick <= 0.4 + 1e-6; tick += 0.1) {
    const y = mapRY(tick);
    rightGrid += `<line x1="${rx0}" y1="${y.toFixed(1)}" x2="${rx1}" y2="${y.toFixed(1)}" stroke="#E2E8F0" stroke-width="1"/>`;
    rightGrid += `<text x="${rx0 - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" font-family="${FONT_MONO}" fill="#475569">${(tick * 100).toFixed(0)}%</text>`;
  }
  for (const t of thresholds) {
    const x = mapRX(t);
    rightGrid += `<text x="${x.toFixed(1)}" y="${ry1 + 16}" text-anchor="middle" font-size="10" font-family="${FONT_MONO}" fill="#475569">T=${t}</text>`;
  }

  let dots = '';
  thresholds.forEach((t, i) => {
    const x = mapRX(t);
    dots += `<circle cx="${x.toFixed(1)}" cy="${mapRY(stdSeries[i].pFumble).toFixed(1)}" r="3.5" fill="#DC2626"/>`;
    dots += `<circle cx="${x.toFixed(1)}" cy="${mapRY(stdSeries[i].pBreakthrough).toFixed(1)}" r="3.5" fill="#059669"/>`;
    dots += `<circle cx="${x.toFixed(1)}" cy="${mapRY(vdbSeries[i].pBreakthrough).toFixed(1)}" r="3.5" fill="#6366F1"/>`;
  });

  const body = `
    <text x="${lx0}" y="84" font-size="12" font-weight="600" fill="#0F172A">A. Net Success Distribution (8d10, T=3, Diff 0)</text>
    <text x="${rx0}" y="84" font-size="12" font-weight="600" fill="#0F172A">B. Fumble &amp; Breakthrough Rates vs. Threshold (8d10)</text>

    ${leftBars}
    <line x1="${lx0}" y1="${ly1}" x2="${lx1}" y2="${ly1}" stroke="#94A3B8" stroke-width="1"/>
    <line x1="${lx0}" y1="${ly0}" x2="${lx0}" y2="${ly1}" stroke="#94A3B8" stroke-width="1"/>
    <text x="${((lx0 + lx1) / 2).toFixed(1)}" y="${ly1 + 36}" text-anchor="middle" font-size="11" fill="#475569">Net Successes (capped at 7, p. 6)</text>

    <rect x="${lx1 - 178}" y="${ly0 + 6}" width="172" height="58" fill="#FFFFFF" fill-opacity="0.94" stroke="#E2E8F0"/>
    <rect x="${lx1 - 170}" y="${ly0 + 15}" width="10" height="10" fill="#94A3B8"/>
    <text x="${lx1 - 154}" y="${ly0 + 24}" font-size="10" fill="#0F172A">Aufw. 0 (E=${base.expectedNet.toFixed(2)})</text>
    <rect x="${lx1 - 170}" y="${ly0 + 31}" width="10" height="10" fill="#2563EB"/>
    <text x="${lx1 - 154}" y="${ly0 + 40}" font-size="10" fill="#0F172A">Aufw. 2 (E=${auf2.expectedNet.toFixed(2)})</text>
    <rect x="${lx1 - 170}" y="${ly0 + 47}" width="10" height="10" fill="#D97706"/>
    <text x="${lx1 - 154}" y="${ly0 + 56}" font-size="10" fill="#0F172A">Aufw. 4 (E=${auf4.expectedNet.toFixed(2)})</text>

    ${rightGrid}
    <line x1="${rx0}" y1="${ry1}" x2="${rx1}" y2="${ry1}" stroke="#94A3B8" stroke-width="1"/>
    <line x1="${rx0}" y1="${ry0}" x2="${rx0}" y2="${ry1}" stroke="#94A3B8" stroke-width="1"/>

    <path d="${toPath(stdSeries.map((s) => s.pFumble))}" fill="none" stroke="#DC2626" stroke-width="2.4"/>
    <path d="${toPath(stdSeries.map((s) => s.pBreakthrough))}" fill="none" stroke="#059669" stroke-width="2.4"/>
    <path d="${toPath(vdbSeries.map((s) => s.pBreakthrough))}" fill="none" stroke="#6366F1" stroke-width="2.4" stroke-dasharray="5,3"/>
    ${dots}

    <text x="${((rx0 + rx1) / 2).toFixed(1)}" y="${ry1 + 36}" text-anchor="middle" font-size="11" fill="#475569">Chosen Threshold / Akp Cost (T)</text>

    <rect x="${rx1 - 196}" y="${ry0 + 6}" width="190" height="58" fill="#FFFFFF" fill-opacity="0.94" stroke="#E2E8F0"/>
    <line x1="${rx1 - 188}" y1="${ry0 + 20}" x2="${rx1 - 168}" y2="${ry0 + 20}" stroke="#DC2626" stroke-width="2.4"/>
    <text x="${rx1 - 162}" y="${ry0 + 23}" font-size="10" fill="#0F172A">P(Patzer) [10s &gt; gross]</text>
    <line x1="${rx1 - 188}" y1="${ry0 + 36}" x2="${rx1 - 168}" y2="${ry0 + 36}" stroke="#059669" stroke-width="2.4"/>
    <text x="${rx1 - 162}" y="${ry0 + 39}" font-size="10" fill="#0F172A">P(Durchbruch) [gross=10s&gt;0]</text>
    <line x1="${rx1 - 188}" y1="${ry0 + 52}" x2="${rx1 - 168}" y2="${ry0 + 52}" stroke="#6366F1" stroke-width="2.4" stroke-dasharray="5,3"/>
    <text x="${rx1 - 162}" y="${ry0 + 55}" font-size="10" fill="#0F172A">Verb. Durchbrüche (9s+10s)</text>
  `;

  return svgFrame(
    W,
    H,
    'Figure 2 · Exact Net-Success Distributions, Patzer & Breakthrough Curves (8d10)',
    'Demonstrates Aufwertung right-shift (E[net] 2.13 → 3.44) and Breakthrough peak at T=1..2 vs Verbesserte Durchbrüche (pp. 6, 26).',
    body
  );
}

/**
 * Figure 3: Weapon Price vs Sustained DPA Efficiency Frontier (Melee & Ranged)
 */
export function renderWeaponFrontierSvg(): string {
  const W = 880;
  const H = 460;
  const weapons = analyzeWeaponCatalog({ pool: 8, targetPAbw: 1, aufwertung: 0 }).filter(
    (w) => w.weapon.priceOz > 0
  );

  const x0 = 76;
  const x1 = 838;
  const y0 = 92;
  const y1 = 385;

  // Log scale for priceOz (1 oz .. 300 oz) so melee (1-35 oz) and firearms (7.5-250 oz) are both crisp
  const minLog = Math.log10(1);
  const maxLog = Math.log10(300);
  const maxDpa = 4.6;
  const mapX = (oz: number) => x0 + ((Math.log10(Math.max(1, oz)) - minLog) / (maxLog - minLog)) * (x1 - x0);
  const mapY = (dpa: number) => y1 - (dpa / maxDpa) * (y1 - y0);

  let grid = '';
  for (const dpa of [0, 1, 2, 3, 4]) {
    const y = mapY(dpa);
    grid += `<line x1="${x0}" y1="${y.toFixed(1)}" x2="${x1}" y2="${y.toFixed(1)}" stroke="#E2E8F0" stroke-width="1"/>`;
    grid += `<text x="${x0 - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" font-family="${FONT_MONO}" fill="#475569">${dpa.toFixed(1)}</text>`;
  }
  for (const oz of [1, 2, 5, 10, 20, 50, 100, 250]) {
    const x = mapX(oz);
    grid += `<line x1="${x.toFixed(1)}" y1="${y0}" x2="${x.toFixed(1)}" y2="${y1}" stroke="#F1F5F9" stroke-width="1"/>`;
    grid += `<text x="${x.toFixed(1)}" y="${y1 + 16}" text-anchor="middle" font-size="10" font-family="${FONT_MONO}" fill="#475569">${oz} oz</text>`;
  }

  // Build Pareto frontier polylines for Melee and Ranged
  const buildFrontier = (isRanged: boolean) => {
    const pts = weapons
      .filter((w) => w.weapon.isRanged === isRanged && w.isParetoOptimal)
      .sort((a, b) => a.weapon.priceOz - b.weapon.priceOz);
    const monotone: typeof pts = [];
    let best = -1;
    for (const p of pts) {
      if (p.sustainedDpa > best) {
        best = p.sustainedDpa;
        monotone.push(p);
      }
    }
    return monotone
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${mapX(p.weapon.priceOz).toFixed(1)},${mapY(p.sustainedDpa).toFixed(1)}`)
      .join(' ');
  };

  const meleeFrontier = buildFrontier(false);
  const rangedFrontier = buildFrontier(true);

  const callouts: Record<string, { dx: number; dy: number; anchor?: string }> = {
    streitaxt: { dx: 8, dy: -6 },
    grossschwert: { dx: 8, dy: 4 },
    'speer-2h': { dx: 8, dy: 12 },
    stabaxt: { dx: 8, dy: 12 },
    doppellaufflinte: { dx: 8, dy: -10 },
    repetiergewehr: { dx: 8, dy: -6 },
    kampfgewehr: { dx: 8, dy: -6 },
    panzerbuechse: { dx: -8, dy: -8, anchor: 'end' },
    kolben: { dx: 8, dy: -4 },
    flegel: { dx: 8, dy: 4 },
  };

  let points = '';
  for (const w of weapons) {
    const cx = mapX(w.weapon.priceOz);
    const cy = mapY(w.sustainedDpa);
    const color = w.weapon.isRanged
      ? w.weapon.isWarWeapon
        ? '#DC2626'
        : '#2563EB'
      : '#059669';
    const r = w.isParetoOptimal ? 5 : 3.5;
    const opacity = w.isParetoOptimal ? 0.95 : 0.45;
    points += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="${color}" fill-opacity="${opacity}" stroke="#FFFFFF" stroke-width="1"/>`;

    const c = callouts[w.weapon.id];
    if (c) {
      points += `<text x="${(cx + c.dx).toFixed(1)}" y="${(cy + c.dy).toFixed(1)}" text-anchor="${c.anchor ?? 'start'}" font-size="9.5" font-weight="${w.isParetoOptimal ? '600' : '400'}" fill="${w.isParetoOptimal ? '#0F172A' : '#64748B'}">${esc(w.weapon.name)} (${w.weapon.s}/${w.weapon.b})</text>`;
    }
  }

  const body = `
    ${grid}
    <line x1="${x0}" y1="${y1}" x2="${x1}" y2="${y1}" stroke="#94A3B8" stroke-width="1"/>
    <line x1="${x0}" y1="${y0}" x2="${x0}" y2="${y1}" stroke="#94A3B8" stroke-width="1"/>

    <path d="${meleeFrontier}" fill="none" stroke="#059669" stroke-width="1.8" stroke-dasharray="4,3"/>
    <path d="${rangedFrontier}" fill="none" stroke="#2563EB" stroke-width="1.8" stroke-dasharray="4,3"/>
    ${points}

    <text x="${((x0 + x1) / 2).toFixed(1)}" y="${y1 + 36}" text-anchor="middle" font-size="11" fill="#475569">Marketplace Price (Silberunzen, log10 scale)</text>
    <text x="24" y="${((y0 + y1) / 2).toFixed(1)}" text-anchor="middle" font-size="11" fill="#475569" transform="rotate(-90 24 ${((y0 + y1) / 2).toFixed(1)})">Sustained Damage per Action Point (DPA)</text>

    <rect x="${x0 + 10}" y="${y0 + 6}" width="222" height="72" fill="#FFFFFF" fill-opacity="0.94" stroke="#E2E8F0"/>
    <circle cx="${x0 + 22}" cy="${y0 + 21}" r="4.5" fill="#059669"/>
    <text x="${x0 + 33}" y="${y0 + 24}" font-size="10" fill="#0F172A">Melee (dashed = Melee Pareto)</text>
    <circle cx="${x0 + 22}" cy="${y0 + 39}" r="4.5" fill="#2563EB"/>
    <text x="${x0 + 33}" y="${y0 + 42}" font-size="10" fill="#0F172A">Civilian Ranged (dashed = Pareto)</text>
    <circle cx="${x0 + 22}" cy="${y0 + 57}" r="4.5" fill="#DC2626"/>
    <text x="${x0 + 33}" y="${y0 + 60}" font-size="10" fill="#0F172A">War Weapon (*Kriegswaffe, p. 91)</text>
  `;

  return svgFrame(
    W,
    H,
    'Figure 3 · Weapon Cost-Efficiency & Pareto Frontier (Findings F-02 & F-05)',
    '41 catalog weapons evaluated at 8d10 vs P.Abw 1 (reload-adjusted). Axes dominate expensive blades; civilian rifles rival war gear.',
    body
  );
}

/**
 * Figure 4: Passive Armor Floor vs Active Defense Asymmetry across T_atk=1..5
 */
export function renderDefenseAsymmetrySvg(): string {
  const W = 880;
  const H = 460;
  const rows = analyzeDefenseAsymmetry({ attackerPool: 8, defenderPool: 6, weaponS: 3, weaponB: 2 });

  const lx0 = 72;
  const lx1 = 448;
  const ly0 = 96;
  const ly1 = 385;
  const maxDmg = 13;

  const mapLX = (t: number) => lx0 + ((t - 1) / 4) * (lx1 - lx0);
  const mapLY = (d: number) => ly1 - (d / maxDmg) * (ly1 - ly0);

  const series = (armorId: string, field: 'passiveIncomingDmg' | 'activeIncomingDmg') =>
    ([1, 2, 3, 4, 5] as Threshold[])
      .map((t, i) => {
        const r = rows.find((x) => x.armorId === armorId && x.attackThreshold === t)!;
        return `${i === 0 ? 'M' : 'L'}${mapLX(t).toFixed(1)},${mapLY(r[field]).toFixed(1)}`;
      })
      .join(' ');

  let gridLeft = '';
  for (let d = 0; d <= 12; d += 2) {
    const y = mapLY(d);
    gridLeft += `<line x1="${lx0}" y1="${y.toFixed(1)}" x2="${lx1}" y2="${y.toFixed(1)}" stroke="#E2E8F0" stroke-width="1"/>`;
    gridLeft += `<text x="${lx0 - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" font-family="${FONT_MONO}" fill="#475569">${d}</text>`;
  }
  for (const t of [1, 2, 3, 4, 5]) {
    const x = mapLX(t);
    gridLeft += `<text x="${x.toFixed(1)}" y="${ly1 + 16}" text-anchor="middle" font-size="10" font-family="${FONT_MONO}" fill="#475569">T=${t}</text>`;
  }

  // Right panel: Active Defenses Until MV=10 Exhaustion Cap (at T_atk=2 and T_atk=3)
  const rx0 = 520;
  const rx1 = 846;
  const ry0 = 96;
  const ry1 = 385;
  const armorIds = ['none', 'leicht', 'mittel', 'mittel-schild', 'schwer-schild'];
  const shortNames = ['None', 'Leicht', 'Mittel', 'Mit+Sch', 'Schw+Sch'];
  const maxDef = 6;
  const mapRY = (v: number) => ry1 - (v / maxDef) * (ry1 - ry0);

  let rightBars = '';
  for (let d = 0; d <= 6; d++) {
    const y = mapRY(d);
    rightBars += `<line x1="${rx0}" y1="${y.toFixed(1)}" x2="${rx1}" y2="${y.toFixed(1)}" stroke="#E2E8F0" stroke-width="1"/>`;
    rightBars += `<text x="${rx0 - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" font-family="${FONT_MONO}" fill="#475569">${d}</text>`;
  }

  const slot = (rx1 - rx0) / armorIds.length;
  armorIds.forEach((id, i) => {
    const r2 = rows.find((r) => r.armorId === id && r.attackThreshold === 2)!;
    const r3 = rows.find((r) => r.armorId === id && r.attackThreshold === 3)!;
    const cx = rx0 + (i + 0.5) * slot;
    const bw = slot * 0.3;

    const h2 = (Math.min(maxDef, r2.defensesToExhaustion) / maxDef) * (ry1 - ry0);
    const h3 = (Math.min(maxDef, r3.defensesToExhaustion) / maxDef) * (ry1 - ry0);

    rightBars += `<rect x="${(cx - bw - 1.5).toFixed(1)}" y="${(ry1 - h2).toFixed(1)}" width="${bw.toFixed(1)}" height="${h2.toFixed(1)}" fill="#2563EB" rx="1"/>`;
    rightBars += `<rect x="${(cx + 1.5).toFixed(1)}" y="${(ry1 - h3).toFixed(1)}" width="${bw.toFixed(1)}" height="${h3.toFixed(1)}" fill="#D97706" rx="1"/>`;
    rightBars += `<text x="${cx.toFixed(1)}" y="${ry1 + 16}" text-anchor="middle" font-size="9.5" font-family="${FONT_MONO}" fill="#475569">${shortNames[i]}</text>`;
  });

  const kv10Y = mapLY(10);

  const body = `
    <text x="${lx0}" y="84" font-size="12" font-weight="600" fill="#0F172A">A. Expected Incoming Damage (8d10 Rifle 3/2 vs 6d10 Def)</text>
    <text x="${rx0}" y="84" font-size="12" font-weight="600" fill="#0F172A">B. Active Defenses Before MV=10 Exhaustion</text>

    ${gridLeft}
    <line x1="${lx0}" y1="${kv10Y.toFixed(1)}" x2="${lx1}" y2="${kv10Y.toFixed(1)}" stroke="#DC2626" stroke-width="1" stroke-dasharray="4,3"/>
    <text x="${lx1 - 4}" y="${(kv10Y - 4).toFixed(1)}" text-anchor="end" font-size="9.5" font-weight="600" fill="#DC2626">Base KV=10 KO Line</text>

    <line x1="${lx0}" y1="${ly1}" x2="${lx1}" y2="${ly1}" stroke="#94A3B8" stroke-width="1"/>
    <line x1="${lx0}" y1="${ly0}" x2="${lx0}" y2="${ly1}" stroke="#94A3B8" stroke-width="1"/>

    <path d="${series('none', 'passiveIncomingDmg')}" fill="none" stroke="#94A3B8" stroke-width="1.8" stroke-dasharray="4,3"/>
    <path d="${series('none', 'activeIncomingDmg')}" fill="none" stroke="#DC2626" stroke-width="2.4"/>
    <path d="${series('mittel', 'passiveIncomingDmg')}" fill="none" stroke="#D97706" stroke-width="2.2"/>
    <path d="${series('mittel-schild', 'passiveIncomingDmg')}" fill="none" stroke="#2563EB" stroke-width="2.6"/>
    <path d="${series('schwer-schild', 'passiveIncomingDmg')}" fill="none" stroke="#059669" stroke-width="2.4"/>

    <text x="${((lx0 + lx1) / 2).toFixed(1)}" y="${ly1 + 36}" text-anchor="middle" font-size="11" fill="#475569">Attacker Threshold T_atk (caps Active T_def)</text>

    <rect x="${lx0 + 8}" y="${ly0 + 6}" width="212" height="84" fill="#FFFFFF" fill-opacity="0.94" stroke="#E2E8F0"/>
    <line x1="${lx0 + 16}" y1="${ly0 + 19}" x2="${lx0 + 36}" y2="${ly0 + 19}" stroke="#DC2626" stroke-width="2.4"/>
    <text x="${lx0 + 42}" y="${ly0 + 22}" font-size="9.5" fill="#0F172A">Unarmored Active Dodge (costs Exh)</text>
    <line x1="${lx0 + 16}" y1="${ly0 + 35}" x2="${lx0 + 36}" y2="${ly0 + 35}" stroke="#D97706" stroke-width="2.2"/>
    <text x="${lx0 + 42}" y="${ly0 + 38}" font-size="9.5" fill="#0F172A">Mittlere Rüstung Passive (P.Abw 2)</text>
    <line x1="${lx0 + 16}" y1="${ly0 + 51}" x2="${lx0 + 36}" y2="${ly0 + 51}" stroke="#2563EB" stroke-width="2.6"/>
    <text x="${lx0 + 42}" y="${ly0 + 54}" font-size="9.5" fill="#0F172A">Mittel + Schild Passive (P.Abw 3)</text>
    <line x1="${lx0 + 16}" y1="${ly0 + 67}" x2="${lx0 + 36}" y2="${ly0 + 67}" stroke="#059669" stroke-width="2.4"/>
    <text x="${lx0 + 42}" y="${ly0 + 70}" font-size="9.5" fill="#0F172A">Schwer + Schild Passive (P.Abw 4)</text>
    <line x1="${lx0 + 16}" y1="${ly0 + 81}" x2="${lx0 + 36}" y2="${ly0 + 81}" stroke="#94A3B8" stroke-width="1.8" stroke-dasharray="4,3"/>
    <text x="${lx0 + 42}" y="${ly0 + 84}" font-size="9.5" fill="#475569">Unarmored Passive (P.Abw 0)</text>

    ${rightBars}
    <line x1="${rx0}" y1="${ry1}" x2="${rx1}" y2="${ry1}" stroke="#94A3B8" stroke-width="1"/>
    <line x1="${rx0}" y1="${ry0}" x2="${rx0}" y2="${ry1}" stroke="#94A3B8" stroke-width="1"/>
    <text x="${((rx0 + rx1) / 2).toFixed(1)}" y="${ry1 + 36}" text-anchor="middle" font-size="11" fill="#475569">Armor Configuration (0 cost when Passive)</text>

    <rect x="${rx1 - 154}" y="${ry0 + 6}" width="146" height="44" fill="#FFFFFF" fill-opacity="0.94" stroke="#E2E8F0"/>
    <rect x="${rx1 - 146}" y="${ry0 + 14}" width="10" height="10" fill="#2563EB"/>
    <text x="${rx1 - 130}" y="${ry0 + 23}" font-size="10" fill="#0F172A">vs T_atk = 2</text>
    <rect x="${rx1 - 146}" y="${ry0 + 30}" width="10" height="10" fill="#D97706"/>
    <text x="${rx1 - 130}" y="${ry0 + 39}" font-size="10" fill="#0F172A">vs T_atk = 3</text>
  `;

  return svgFrame(
    W,
    H,
    'Figure 4 · Passive Armor Floor vs. Active Defense Exhaustion Asymmetry (Finding F-04)',
    'Passive P.Abw 3–4 (0 Akp, 0 Ersch.) beats unarmored 6d10 Active Dodge across T_atk=1..4 while active dodgers exhaust in 2–5 hits.',
    body
  );
}

/**
 * Figure 5: Quadratic XP Curves, Begabt/Naturtalent Savings & Milestone Delta Audit
 */
export function renderProgressionRoiSvg(): string {
  const W = 880;
  const H = 460;
  const xp = computeXpAndTalentRoi(13);
  const audit = auditCharacterCreationAndMilestones();

  // Left: Cumulative EP vs Grad 1..13
  const lx0 = 72;
  const lx1 = 445;
  const ly0 = 96;
  const ly1 = 385;
  const maxEp = 400;
  const mapLX = (g: number) => lx0 + ((g - 1) / 12) * (lx1 - lx0);
  const mapLY = (ep: number) => ly1 - (ep / maxEp) * (ly1 - ly0);

  const toPath = (fn: (r: (typeof xp)[0]) => number) =>
    xp.map((r, i) => `${i === 0 ? 'M' : 'L'}${mapLX(r.grad).toFixed(1)},${mapLY(fn(r)).toFixed(1)}`).join(' ');

  let gridLeft = '';
  for (let e = 0; e <= 400; e += 100) {
    const y = mapLY(e);
    gridLeft += `<line x1="${lx0}" y1="${y.toFixed(1)}" x2="${lx1}" y2="${y.toFixed(1)}" stroke="#E2E8F0" stroke-width="1"/>`;
    gridLeft += `<text x="${lx0 - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" font-family="${FONT_MONO}" fill="#475569">${e}</text>`;
  }
  for (const g of [1, 3, 5, 7, 9, 11, 13]) {
    const x = mapLX(g);
    gridLeft += `<text x="${x.toFixed(1)}" y="${ly1 + 16}" text-anchor="middle" font-size="10" font-family="${FONT_MONO}" fill="#475569">G${g}</text>`;
  }

  // Right: Milestone Delta Step Bar Chart (G4..G13) flagging G9 Experte bug
  const rx0 = 515;
  const rx1 = 846;
  const ry0 = 96;
  const ry1 = 385;
  const tiers = audit.milestoneAudit.tiers.filter((t) => t.grad >= 4);
  const maxDelta = 220;
  const mapRY = (d: number) => ry1 - (d / maxDelta) * (ry1 - ry0);

  let rightBars = '';
  for (let d = 0; d <= 200; d += 50) {
    const y = mapRY(d);
    rightBars += `<line x1="${rx0}" y1="${y.toFixed(1)}" x2="${rx1}" y2="${y.toFixed(1)}" stroke="#E2E8F0" stroke-width="1"/>`;
    rightBars += `<text x="${rx0 - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" font-family="${FONT_MONO}" fill="#475569">+${d}</text>`;
  }

  const slot = (rx1 - rx0) / tiers.length;
  tiers.forEach((t, i) => {
    const cx = rx0 + (i + 0.5) * slot;
    const bw = slot * 0.62;
    const actualH = ((t.actualDelta ?? 0) / maxDelta) * (ry1 - ry0);
    const fill = t.hasArithmeticBug ? '#DC2626' : '#2563EB';
    rightBars += `<rect x="${(cx - bw / 2).toFixed(1)}" y="${(ry1 - actualH).toFixed(1)}" width="${bw.toFixed(1)}" height="${actualH.toFixed(1)}" fill="${fill}" rx="1.5"/>`;

    if (t.hasArithmeticBug && t.printedDelta) {
      const printedY = mapRY(t.printedDelta);
      rightBars += `<line x1="${(cx - bw / 2 - 2).toFixed(1)}" y1="${printedY.toFixed(1)}" x2="${(cx + bw / 2 + 2).toFixed(1)}" y2="${printedY.toFixed(1)}" stroke="#0F172A" stroke-width="2"/>`;
      rightBars += `<text x="${cx.toFixed(1)}" y="${(printedY - 8).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#DC2626">G9: +120≠+130</text>`;
    }
    rightBars += `<text x="${cx.toFixed(1)}" y="${ry1 + 16}" text-anchor="middle" font-size="9.5" font-family="${FONT_MONO}" fill="#475569">G${t.grad}</text>`;
  });

  const body = `
    <text x="${lx0}" y="84" font-size="12" font-weight="600" fill="#0F172A">A. Cumulative EP Cost &amp; Begabt Savings (G1–G13)</text>
    <text x="${rx0}" y="84" font-size="12" font-weight="600" fill="#0F172A">B. Milestone XP Step Deltas (p. 18 Audit)</text>

    ${gridLeft}
    <line x1="${lx0}" y1="${ly1}" x2="${lx1}" y2="${ly1}" stroke="#94A3B8" stroke-width="1"/>
    <line x1="${lx0}" y1="${ly0}" x2="${lx0}" y2="${ly1}" stroke="#94A3B8" stroke-width="1"/>

    <path d="${toPath((r) => r.attributeCumulative)}" fill="none" stroke="#0F172A" stroke-width="2.2"/>
    <path d="${toPath((r) => r.coreSkillCumulative)}" fill="none" stroke="#2563EB" stroke-width="2.4"/>
    <path d="${toPath((r) => r.coreSkillBegabtCumulative)}" fill="none" stroke="#059669" stroke-width="2.4" stroke-dasharray="5,3"/>
    <path d="${toPath((r) => r.begabtSavingsEp)}" fill="none" stroke="#D97706" stroke-width="2.2"/>

    <text x="${((lx0 + lx1) / 2).toFixed(1)}" y="${ly1 + 36}" text-anchor="middle" font-size="11" fill="#475569">Target Grade (G1..G13)</text>

    <rect x="${lx0 + 8}" y="${ly0 + 6}" width="210" height="72" fill="#FFFFFF" fill-opacity="0.94" stroke="#E2E8F0"/>
    <line x1="${lx0 + 16}" y1="${ly0 + 20}" x2="${lx0 + 36}" y2="${ly0 + 20}" stroke="#0F172A" stroke-width="2.2"/>
    <text x="${lx0 + 42}" y="${ly0 + 23}" font-size="10" fill="#0F172A">Attribute (390 EP @ G13)</text>
    <line x1="${lx0 + 16}" y1="${ly0 + 36}" x2="${lx0 + 36}" y2="${ly0 + 36}" stroke="#2563EB" stroke-width="2.4"/>
    <text x="${lx0 + 42}" y="${ly0 + 39}" font-size="10" fill="#0F172A">Core Skill (237 EP @ G13)</text>
    <line x1="${lx0 + 16}" y1="${ly0 + 52}" x2="${lx0 + 36}" y2="${ly0 + 52}" stroke="#059669" stroke-width="2.4" stroke-dasharray="5,3"/>
    <text x="${lx0 + 42}" y="${ly0 + 55}" font-size="10" fill="#0F172A">Core w/ Begabt (159 EP)</text>
    <line x1="${lx0 + 16}" y1="${ly0 + 68}" x2="${lx0 + 36}" y2="${ly0 + 68}" stroke="#D97706" stroke-width="2.2"/>
    <text x="${lx0 + 42}" y="${ly0 + 71}" font-size="10" fill="#0F172A">Begabt Savings (+78 EP)</text>

    ${rightBars}
    <line x1="${rx0}" y1="${ry1}" x2="${rx1}" y2="${ry1}" stroke="#94A3B8" stroke-width="1"/>
    <line x1="${rx0}" y1="${ry0}" x2="${rx0}" y2="${ry1}" stroke="#94A3B8" stroke-width="1"/>
    <text x="${((rx0 + rx1) / 2).toFixed(1)}" y="${ry1 + 36}" text-anchor="middle" font-size="11" fill="#475569">Milestone Grade Tier (Experte G9 printed +130 vs actual +120)</text>
  `;

  return svgFrame(
    W,
    H,
    'Figure 5 · Quadratic XP Progression, Begabt ROI & Milestone Table Audit (Findings F-08 & F-09)',
    'Begabt saves 78 EP by G13 (15.6x ROI vs 5 EP slot). Milestone table p. 18 exhibits a 10 EP arithmetic bug at Experte (540→660).',
    body
  );
}

/**
 * Figure 6: Parasol Log-Scale Cost/Essence Inversion & Gefechtsbogen Bestiary Lethality
 */
export function renderParasolAndBestiarySvg(): string {
  const W = 880;
  const H = 460;
  const parasol = analyzeParasolEconomy().filter((p) => p.costPerEssence !== null);

  // Left: Parasol Cost per Essence (log scale 0.05 .. 10 oz/E)
  const lx0 = 72;
  const lx1 = 425;
  const ly0 = 96;
  const ly1 = 385;
  const minLog = Math.log10(0.05);
  const maxLog = Math.log10(10);
  const mapLY = (v: number) => ly1 - ((Math.log10(Math.max(0.05, v)) - minLog) / (maxLog - minLog)) * (ly1 - ly0);

  let leftChart = '';
  for (const tick of [0.1, 0.25, 0.5, 1, 2, 5]) {
    const y = mapLY(tick);
    leftChart += `<line x1="${lx0}" y1="${y.toFixed(1)}" x2="${lx1}" y2="${y.toFixed(1)}" stroke="${tick === 1 ? '#D97706' : '#E2E8F0'}" stroke-width="${tick === 1 ? 1.4 : 1}" ${tick === 1 ? 'stroke-dasharray="4,3"' : ''}/>`;
    leftChart += `<text x="${lx0 - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" font-family="${FONT_MONO}" fill="#475569">${tick} oz</text>`;
  }
  leftChart += `<text x="${lx1 - 4}" y="${(mapLY(1) - 5).toFixed(1)}" text-anchor="end" font-size="9.5" font-weight="600" fill="#D97706">Arkanist Material (1.00 oz/pt)</text>`;

  const slot = (lx1 - lx0) / parasol.length;
  parasol.forEach((p, i) => {
    const cx = lx0 + (i + 0.5) * slot;
    const bw = slot * 0.58;
    const y = mapLY(p.costPerEssence!);
    const h = ly1 - y;
    const fill = p.id === 'violett' ? '#059669' : p.id === 'rot' ? '#DC2626' : '#2563EB';
    leftChart += `<rect x="${(cx - bw / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" fill="${fill}" rx="1.5"/>`;
    leftChart += `<text x="${cx.toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle" font-size="9.5" font-family="${FONT_MONO}" fill="#0F172A">${p.costPerEssence!.toFixed(2)}</text>`;
    leftChart += `<text x="${cx.toFixed(1)}" y="${ly1 + 16}" text-anchor="middle" font-size="9.5" fill="#475569">${esc(p.color)}</text>`;
  });

  // Right: Bestiary Gefechtsbogen Benchmark Win Rate & 1st-Turn KO Rate (Horizontal Bars)
  const benchmarks: Array<{ label: string; enemyId: string; count: number; partyGrad: 3 | 4 | 5 | 7 }> = [
    { label: '4x Schütze (G3 vs G3)', enemyId: 'schuetze-g3', count: 4, partyGrad: 3 },
    { label: '3x Nahkämpfer (G3 vs G3)', enemyId: 'nahkaempfer-g3', count: 3, partyGrad: 3 },
    { label: '3x Frostschemen (G3 vs G3)', enemyId: 'frostschemen', count: 3, partyGrad: 3 },
    { label: '4x Schütze (G4 vs G4)', enemyId: 'schuetze-g4', count: 4, partyGrad: 4 },
    { label: '1x Steingolem (G5 vs G5)', enemyId: 'steingolem', count: 1, partyGrad: 5 },
    { label: '1x Säbelteufel (G5 vs G5)', enemyId: 'saebelteufel', count: 1, partyGrad: 5 },
    { label: '1x Feuerdrache (G7 vs G5)', enemyId: 'feuerdrache', count: 1, partyGrad: 5 },
  ];

  const simResults = benchmarks.map((b, idx) => ({
    label: b.label,
    res: simulateGefechtsbogenEncounter({
      enemyId: b.enemyId,
      enemyCount: b.count,
      party: getDefaultPartyPreset(b.partyGrad),
      trials: 180,
      seed: 88010 + idx * 17,
    }),
  }));

  const rx0 = 602;
  const rx1 = 848;
  const ry0 = 104;
  const ry1 = 385;
  const rowH = (ry1 - ry0) / simResults.length;

  let rightChart = '';
  for (const pct of [0, 25, 50, 75, 100]) {
    const x = rx0 + (pct / 100) * (rx1 - rx0);
    rightChart += `<line x1="${x.toFixed(1)}" y1="${ry0}" x2="${x.toFixed(1)}" y2="${ry1}" stroke="#E2E8F0" stroke-width="1"/>`;
    rightChart += `<text x="${x.toFixed(1)}" y="${ry1 + 16}" text-anchor="middle" font-size="9.5" font-family="${FONT_MONO}" fill="#475569">${pct}%</text>`;
  }

  simResults.forEach((s, i) => {
    const yTop = ry0 + i * rowH + 6;
    const winW = s.res.partyWinRate * (rx1 - rx0);
    const koW = s.res.firstTurnKoRate * (rx1 - rx0);
    rightChart += `<text x="${rx0 - 8}" y="${(yTop + 14).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#0F172A">${esc(s.label)}</text>`;
    rightChart += `<rect x="${rx0}" y="${yTop.toFixed(1)}" width="${winW.toFixed(1)}" height="11" fill="#2563EB" rx="1"/>`;
    rightChart += `<rect x="${rx0}" y="${(yTop + 13).toFixed(1)}" width="${koW.toFixed(1)}" height="8" fill="#DC2626" rx="1"/>`;
    rightChart += `<text x="${(rx0 + winW + 4).toFixed(1)}" y="${(yTop + 9).toFixed(1)}" font-size="9" font-family="${FONT_MONO}" fill="#1E40AF">${(s.res.partyWinRate * 100).toFixed(0)}%</text>`;
  });

  const body = `
    <text x="${lx0}" y="84" font-size="12" font-weight="600" fill="#0F172A">A. Parasol Cost per Essence (log10 oz/E)</text>
    <text x="462" y="84" font-size="12" font-weight="600" fill="#0F172A">B. Gefechtsbogen Party Win % vs 1st-Turn KO %</text>

    ${leftChart}
    <line x1="${lx0}" y1="${ly1}" x2="${lx1}" y2="${ly1}" stroke="#94A3B8" stroke-width="1"/>
    <line x1="${lx0}" y1="${ly0}" x2="${lx0}" y2="${ly1}" stroke="#94A3B8" stroke-width="1"/>
    <text x="${((lx0 + lx1) / 2).toFixed(1)}" y="${ly1 + 36}" text-anchor="middle" font-size="11" fill="#475569">Parasol Grade (30x spread Violett → Rot)</text>

    ${rightChart}
    <line x1="${rx0}" y1="${ry1}" x2="${rx1}" y2="${ry1}" stroke="#94A3B8" stroke-width="1"/>
    <line x1="${rx0}" y1="${ry0}" x2="${rx0}" y2="${ry1}" stroke="#94A3B8" stroke-width="1"/>

    <rect x="${rx0}" y="${ry1 + 24}" width="10" height="8" fill="#2563EB"/>
    <text x="${rx0 + 14}" y="${ry1 + 31}" font-size="9.5" fill="#0F172A">Party Win %</text>
    <rect x="${rx0 + 96}" y="${ry1 + 24}" width="10" height="8" fill="#DC2626"/>
    <text x="${rx0 + 110}" y="${ry1 + 31}" font-size="9.5" fill="#0F172A">1st-Turn KO % (≤5 Akp)</text>
  `;

  return svgFrame(
    W,
    H,
    'Figure 6 · Parasol Economy Inversion & Gefechtsbogen Bestiary Lethality (Findings F-03, F-06 & F-10)',
    'Violett undercuts Arkanist material 8x while Rot is 30x pricier. Feuerdrache exhibits rocket-tag collapse vs Grad 5 rifle fire.',
    body
  );
}

export const PLOT_CATALOG: PlotDefinition[] = [
  {
    id: 'aufwertung-crossover',
    filename: '01_aufwertung_crossover.svg',
    figureNumber: 'Fig. 1',
    title: 'Aufwertung vs. Raw Dice Pool Crossover',
    subtitle: 'Exact marginal gain in E[Net] and fumble suppression across N=1..14',
    findingRefs: ['F-01'],
    render: renderAufwertungCrossoverSvg,
  },
  {
    id: 'dice-distributions',
    filename: '02_dice_distributions_and_crits.svg',
    figureNumber: 'Fig. 2',
    title: 'Net-Success PMF, Patzer & Breakthrough Curves',
    subtitle: '8d10 exact PMF under Aufwertung 0/2/4 and Verbesserte Durchbrüche',
    findingRefs: ['F-01', 'F-10'],
    render: renderDiceDistributionsSvg,
  },
  {
    id: 'weapon-frontier',
    filename: '03_weapon_efficiency_frontier.svg',
    figureNumber: 'Fig. 3',
    title: 'Weapon Price vs. Sustained DPA Pareto Frontier',
    subtitle: 'All 41 weapons evaluated at 8d10 vs P.Abw 1 with reload cycles',
    findingRefs: ['F-02', 'F-05'],
    render: renderWeaponFrontierSvg,
  },
  {
    id: 'defense-asymmetry',
    filename: '04_defense_armor_vs_dodge.svg',
    figureNumber: 'Fig. 4',
    title: 'Passive Armor Floor vs. Active Defense Exhaustion',
    subtitle: 'Incoming rifle damage across T_atk=1..5 and active dodges to MV=10',
    findingRefs: ['F-04'],
    render: renderDefenseAsymmetrySvg,
  },
  {
    id: 'progression-roi',
    filename: '05_progression_xp_and_talent_roi.svg',
    figureNumber: 'Fig. 5',
    title: 'Quadratic XP Curves, Begabt ROI & Milestone Audit',
    subtitle: 'G1–G13 cumulative EP curves and Experte 660 (+130) discrepancy',
    findingRefs: ['F-08', 'F-09'],
    render: renderProgressionRoiSvg,
  },
  {
    id: 'parasol-bestiary',
    filename: '06_parasol_and_bestiary_lethality.svg',
    figureNumber: 'Fig. 6',
    title: 'Parasol Cost Inversion & Bestiary Gefechtsbogen Matrix',
    subtitle: 'Log-scale cost/Essence spread and encounter win/KO probabilities',
    findingRefs: ['F-03', 'F-06', 'F-10'],
    render: renderParasolAndBestiarySvg,
  },
];
