import { useMemo, useState } from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  analyzeParasolEconomy,
  auditCharacterCreationAndMilestones,
  compareMagicVsFirearms,
  computeXpAndTalentRoi,
} from '../engine/economy.ts';

const PARASOL_BAR_COLORS: Record<string, string> = {
  schwarz: '#334155',
  violett: '#7C3AED',
  blau: '#2563EB',
  gruen: '#059669',
  gelb: '#D97706',
  rot: '#DC2626',
};

export function EconomyMagicView() {
  const [violettPrice, setViolettPrice] = useState<number>(0.5);
  const [rotPrice, setRotPrice] = useState<number>(120.0);
  const [selectedGrad, setSelectedGrad] = useState<number>(7);

  const creationAudit = useMemo(() => auditCharacterCreationAndMilestones(), []);
  const xpCurve = useMemo(() => computeXpAndTalentRoi(13), []);
  const magicVsGuns = useMemo(() => compareMagicVsFirearms(8, 1), []);

  const parasolRows = useMemo(
    () =>
      analyzeParasolEconomy({
        violett: violettPrice,
        rot: rotPrice,
      }),
    [violettPrice, rotPrice]
  );

  const pricedParasol = useMemo(
    () => parasolRows.filter((p) => p.costPerEssence !== null),
    [parasolRows]
  );

  const violettRow = parasolRows.find((p) => p.id === 'violett')!;
  const rotRow = parasolRows.find((p) => p.id === 'rot')!;
  const currentSpread =
    violettRow.costPerEssence && rotRow.costPerEssence
      ? rotRow.costPerEssence / violettRow.costPerEssence
      : 0;

  const isPatchedPreset = Math.abs(violettPrice - 1.5) < 0.01 && Math.abs(rotPrice - 60) < 0.1;
  const selectedXpRow = xpCurve[selectedGrad - 1] ?? xpCurve[6];

  // SVG dimensions for XP curve chart
  const xpW = 640;
  const xpH = 260;
  const xpPad = { top: 20, right: 24, bottom: 34, left: 48 };
  const xpPlotW = xpW - xpPad.left - xpPad.right;
  const xpPlotH = xpH - xpPad.top - xpPad.bottom;
  const maxEpY = 400;

  const xpX = (g: number) => xpPad.left + ((g - 1) / 12) * xpPlotW;
  const xpY = (ep: number) => xpPad.top + xpPlotH - (Math.min(ep, maxEpY) / maxEpY) * xpPlotH;

  const buildPath = (accessor: (r: (typeof xpCurve)[number]) => number) =>
    xpCurve
      .map((r, i) => `${i === 0 ? 'M' : 'L'} ${xpX(r.grad).toFixed(1)} ${xpY(accessor(r)).toFixed(1)}`)
      .join(' ');

  // SVG dimensions for Parasol log-scale chart
  const paraW = 640;
  const paraH = 248;
  const paraPad = { top: 20, right: 24, bottom: 36, left: 56 };
  const paraPlotW = paraW - paraPad.left - paraPad.right;
  const paraPlotH = paraH - paraPad.top - paraPad.bottom;
  const logMin = Math.log10(0.05);
  const logMax = Math.log10(10);

  const paraY = (val: number) => {
    const clamped = Math.max(0.05, Math.min(10, val));
    const t = (Math.log10(clamped) - logMin) / (logMax - logMin);
    return paraPad.top + paraPlotH - t * paraPlotH;
  };

  const arkanistRefY = paraY(1.0);
  const logTicks = [0.05, 0.1, 0.25, 0.5, 1.0, 2.0, 5.0, 10.0];

  return (
    <div className="space-y-8">
      {/* Page Title */}
      <div className="border-b border-slate-200 pb-4">
        <div className="font-mono text-xs uppercase tracking-wider text-slate-500">
          Progression, Character Creation &amp; Supernatural Economy · pp. 11–23, 80–84, 112
        </div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          Economy, Progression &amp; Magic Cost Audit
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          Reconciles Modular vs Point-Buy starting budgets, tracks quadratic XP curves and Begabt ROI, flags
          the p. 18 Milestone arithmetic discrepancy, and models the Parasol cost-per-Essence inversion.
        </p>
      </div>

      {/* Section A: Modular vs Point-Buy 140 EP Reconciliation */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              A. Character Creation Audit: Modular vs Point-Buy (Geübt)
            </h2>
            <p className="text-xs text-slate-500">
              Rulebook p. 15 asserts parity between systems; exact EP accounting reveals 37 redirectable EP
              (+26.4%) and a 3.0x starting silver cap advantage.
            </p>
          </div>
          <span className="font-mono text-xs font-medium text-[#D97706]">
            Finding F-07 · +37 Combat EP · 3x Gear Cap
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Stacked Horizontal SVG Comparison */}
          <div className="lg:col-span-7">
            <div className="font-mono text-xs uppercase tracking-wide text-slate-500">
              140 EP Starting Allocation Structure
            </div>
            <svg
              viewBox="0 0 600 165"
              className="mt-2 h-auto w-full"
              role="img"
              aria-label="Modular vs Point-Buy 140 EP Allocation"
            >
              {/* Modular Bar */}
              <text x="0" y="22" className="fill-slate-800 text-[12px] font-semibold">
                Modular System (pp. 11–14)
              </text>
              <text x="598" y="22" textAnchor="end" className="fill-slate-500 font-mono text-[11px]">
                140 EP fixed · 100 oz max gear
              </text>
              {/* Attr 40 (28.6%) */}
              <rect x="0" y="30" width={600 * (40 / 140)} height="30" fill="#2563EB" rx="2" />
              <text x={300 * (40 / 140)} y="49" textAnchor="middle" className="fill-white font-mono text-[11px] font-medium">
                Attr 40 EP
              </text>
              {/* Core 63 (45.0%) */}
              <rect
                x={600 * (40 / 140)}
                y="30"
                width={600 * (63 / 140)}
                height="30"
                fill="#0F172A"
              />
              <text
                x={600 * (40 / 140) + 300 * (63 / 140)}
                y="49"
                textAnchor="middle"
                className="fill-white font-mono text-[11px] font-medium"
              >
                Core Skills 63 EP
              </text>
              {/* Knowledge 28 (20.0%) */}
              <rect
                x={600 * (103 / 140)}
                y="30"
                width={600 * (28 / 140)}
                height="30"
                fill="#D97706"
              />
              <text
                x={600 * (103 / 140) + 300 * (28 / 140)}
                y="49"
                textAnchor="middle"
                className="fill-white font-mono text-[11px] font-medium"
              >
                Know 28
              </text>
              {/* Lang 9 (6.4%) */}
              <rect
                x={600 * (131 / 140)}
                y="30"
                width={600 * (9 / 140)}
                height="30"
                fill="#DC2626"
                rx="2"
              />
              <text
                x={600 * (131 / 140) + 300 * (9 / 140)}
                y="49"
                textAnchor="middle"
                className="fill-white font-mono text-[10px] font-medium"
              >
                9
              </text>

              {/* Point-Buy Bar */}
              <text x="0" y="96" className="fill-slate-800 text-[12px] font-semibold">
                Point-Buy Geübt (pp. 15–17)
              </text>
              <text x="598" y="96" textAnchor="end" className="fill-[#DC2626] font-mono text-[11px]">
                140 EP unrestricted · 300 oz max gear (3.0x)
              </text>
              <rect x="0" y="104" width={600 * (103 / 140)} height="30" fill="#2563EB" rx="2" />
              <text
                x={300 * (103 / 140)}
                y="123"
                textAnchor="middle"
                className="fill-white font-mono text-[11px] font-medium"
              >
                Base Attributes &amp; Core Combat (103 EP)
              </text>
              <rect
                x={600 * (103 / 140)}
                y="104"
                width={600 * (37 / 140)}
                height="30"
                fill="#DC2626"
                fillOpacity="0.16"
                stroke="#DC2626"
                strokeDasharray="4 3"
                strokeWidth="1.5"
                rx="2"
              />
              <text
                x={600 * (103 / 140) + 300 * (37 / 140)}
                y="123"
                textAnchor="middle"
                className="fill-[#DC2626] font-mono text-[11px] font-semibold"
              >
                +37 EP Redirectable
              </text>

              {/* Legend */}
              <g transform="translate(0, 152)" className="font-mono text-[10px] fill-slate-600">
                <rect x="0" y="-8" width="10" height="10" fill="#2563EB" rx="1" />
                <text x="15" y="1">Attributes / Combat</text>
                <rect x="148" y="-8" width="10" height="10" fill="#0F172A" rx="1" />
                <text x="163" y="1">Core Skills</text>
                <rect x="248" y="-8" width="10" height="10" fill="#D97706" rx="1" />
                <text x="263" y="1">Locked Knowledge (28 EP)</text>
                <rect x="430" y="-8" width="10" height="10" fill="#DC2626" rx="1" />
                <text x="445" y="1">Locked Language (9 EP)</text>
              </g>
            </svg>
          </div>

          {/* Compact Reconciliation Table */}
          <div className="overflow-x-auto lg:col-span-5">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 font-mono text-[11px] uppercase text-slate-500">
                  <th className="py-2 pr-2 font-medium">Budget Component</th>
                  <th className="py-2 px-2 text-right font-medium">Modular</th>
                  <th className="py-2 pl-2 text-right font-medium">Point-Buy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums text-slate-700">
                <tr>
                  <td className="py-2 pr-2 font-sans text-slate-800">Attributes (2×G3, 2×G2, 1×G1)</td>
                  <td className="py-2 px-2 text-right">{creationAudit.modularBreakdown.attributesEp} EP</td>
                  <td className="py-2 pl-2 text-right">Free</td>
                </tr>
                <tr>
                  <td className="py-2 pr-2 font-sans text-slate-800">Core Skills (3×G3, 3×G2, 3×G1)</td>
                  <td className="py-2 px-2 text-right">{creationAudit.modularBreakdown.coreSkillsEp} EP</td>
                  <td className="py-2 pl-2 text-right">Free</td>
                </tr>
                <tr>
                  <td className="py-2 pr-2 font-sans text-slate-800">Mandatory Knowledge</td>
                  <td className="py-2 px-2 text-right">{creationAudit.modularBreakdown.knowledgeSkillsEp} EP</td>
                  <td className="py-2 pl-2 text-right text-[#DC2626]">0 EP</td>
                </tr>
                <tr>
                  <td className="py-2 pr-2 font-sans text-slate-800">Mandatory Foreign Language</td>
                  <td className="py-2 px-2 text-right">{creationAudit.modularBreakdown.foreignLanguageEp} EP</td>
                  <td className="py-2 pl-2 text-right text-[#DC2626]">0 EP</td>
                </tr>
                <tr className="bg-slate-50 font-semibold text-slate-900">
                  <td className="py-2 pr-2 font-sans">Total EP / Max Gear Budget</td>
                  <td className="py-2 px-2 text-right">
                    {creationAudit.modularBreakdown.totalRawEp} EP · {creationAudit.modularBreakdown.maxStartingGearOz} oz
                  </td>
                  <td className="py-2 pl-2 text-right text-[#DC2626]">
                    {creationAudit.pointBuyGeuebt.totalEp} EP · {creationAudit.pointBuyGeuebt.maxStartingGearOz} oz
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Section B: Quadratic XP Progression, Begabt ROI & Milestone Table */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              B. Quadratic XP Curves, Begabt / Naturtalent ROI &amp; Milestone Audit
            </h2>
            <p className="text-xs text-slate-500">
              Cumulative EP cost for Attributes (5g(g−1)/2), Core Skills (3+3g(g−1)/2), Core Skills with
              Begabt (3+g(g−1)), and Knowledge Skills across Grad 1–13.
            </p>
          </div>
          <span className="font-mono text-xs font-medium text-[#2563EB]">
            Findings F-08 &amp; F-09
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Interactive XP Curve SVG */}
          <div className="xl:col-span-7">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="grad-inspect" className="font-mono text-xs text-slate-600">
                Inspect Target Grad:{' '}
                <strong className="text-slate-900">Grad {selectedGrad}</strong>
              </label>
              <input
                id="grad-inspect"
                type="range"
                min={2}
                max={13}
                step={1}
                value={selectedGrad}
                onChange={(e) => setSelectedGrad(Number(e.target.value))}
                className="h-1.5 w-44 cursor-pointer accent-[#2563EB]"
              />
            </div>

            <svg
              viewBox={`0 0 ${xpW} ${xpH}`}
              className="h-auto w-full rounded border border-slate-100 bg-[#F8FAFC]"
              role="img"
              aria-label="Cumulative EP Cost Curves and Begabt Savings"
            >
              {/* Grid lines */}
              {[0, 100, 200, 300, 400].map((ep) => (
                <g key={ep}>
                  <line
                    x1={xpPad.left}
                    y1={xpY(ep)}
                    x2={xpW - xpPad.right}
                    y2={xpY(ep)}
                    stroke="#E2E8F0"
                    strokeWidth="1"
                  />
                  <text
                    x={xpPad.left - 8}
                    y={xpY(ep) + 4}
                    textAnchor="end"
                    className="fill-slate-500 font-mono text-[10px]"
                  >
                    {ep}
                  </text>
                </g>
              ))}

              {/* X-axis ticks */}
              {xpCurve.map((r) => (
                <text
                  key={r.grad}
                  x={xpX(r.grad)}
                  y={xpH - 12}
                  textAnchor="middle"
                  className={`font-mono text-[10px] ${
                    r.grad === selectedGrad ? 'fill-[#2563EB] font-bold' : 'fill-slate-500'
                  }`}
                >
                  G{r.grad}
                </text>
              ))}

              {/* Selected Grad crosshair */}
              <line
                x1={xpX(selectedGrad)}
                y1={xpPad.top}
                x2={xpX(selectedGrad)}
                y2={xpPad.top + xpPlotH}
                stroke="#2563EB"
                strokeWidth="1"
                strokeDasharray="3 3"
              />

              {/* Curves */}
              <path
                d={buildPath((r) => r.attributeCumulative)}
                fill="none"
                stroke="#0F172A"
                strokeWidth="2.2"
              />
              <path
                d={buildPath((r) => r.coreSkillCumulative)}
                fill="none"
                stroke="#2563EB"
                strokeWidth="2.2"
              />
              <path
                d={buildPath((r) => r.coreSkillBegabtCumulative)}
                fill="none"
                stroke="#059669"
                strokeWidth="2.2"
                strokeDasharray="5 3"
              />
              <path
                d={buildPath((r) => r.knowledgeCumulative)}
                fill="none"
                stroke="#94A3B8"
                strokeWidth="1.8"
              />

              {/* Dots at selected Grad */}
              <circle
                cx={xpX(selectedGrad)}
                cy={xpY(selectedXpRow.attributeCumulative)}
                r="4"
                fill="#0F172A"
              />
              <circle
                cx={xpX(selectedGrad)}
                cy={xpY(selectedXpRow.coreSkillCumulative)}
                r="4"
                fill="#2563EB"
              />
              <circle
                cx={xpX(selectedGrad)}
                cy={xpY(selectedXpRow.coreSkillBegabtCumulative)}
                r="4"
                fill="#059669"
              />
              <circle
                cx={xpX(selectedGrad)}
                cy={xpY(selectedXpRow.knowledgeCumulative)}
                r="3.5"
                fill="#64748B"
              />

              {/* Legend */}
              <g transform={`translate(${xpPad.left + 8}, ${xpPad.top + 8})`} className="font-mono text-[10px] fill-slate-700">
                <line x1="0" y1="0" x2="14" y2="0" stroke="#0F172A" strokeWidth="2.2" />
                <text x="18" y="3">Attribute (5x)</text>
                <line x1="112" y1="0" x2="126" y2="0" stroke="#2563EB" strokeWidth="2.2" />
                <text x="130" y="3">Core Skill (3x)</text>
                <line x1="232" y1="0" x2="246" y2="0" stroke="#059669" strokeWidth="2.2" strokeDasharray="4 2" />
                <text x="250" y="3">Core + Begabt (2x)</text>
                <line x1="378" y1="0" x2="392" y2="0" stroke="#94A3B8" strokeWidth="1.8" />
                <text x="396" y="3">Knowledge (2x)</text>
              </g>
            </svg>

            {/* Selected Grad Readout Strip */}
            <div className="mt-3 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-4">
              <div>
                <div className="font-mono text-[11px] uppercase text-slate-500">Core Skill @ G{selectedGrad}</div>
                <div className="font-mono text-base font-semibold tabular-nums text-slate-900">
                  {selectedXpRow.coreSkillCumulative} EP
                </div>
              </div>
              <div>
                <div className="font-mono text-[11px] uppercase text-slate-500">With Begabt</div>
                <div className="font-mono text-base font-semibold tabular-nums text-[#059669]">
                  {selectedXpRow.coreSkillBegabtCumulative} EP (−{selectedXpRow.begabtSavingsEp})
                </div>
              </div>
              <div>
                <div className="font-mono text-[11px] uppercase text-slate-500">Begabt ROI (vs 5 EP)</div>
                <div className="font-mono text-base font-semibold tabular-nums text-[#2563EB]">
                  {selectedXpRow.begabtRoiVs5Ep.toFixed(1)}×
                </div>
              </div>
              <div>
                <div className="font-mono text-[11px] uppercase text-slate-500">Naturtalent Saves</div>
                <div className="font-mono text-base font-semibold tabular-nums text-slate-900">
                  {selectedXpRow.naturtalentSavingsEp} EP
                </div>
              </div>
            </div>
          </div>

          {/* Milestone XP Table with Arithmetic Bug Flag */}
          <div className="xl:col-span-5">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-mono uppercase tracking-wide text-slate-500">
                Milestone Tiers (p. 18)
              </span>
              <span className="font-mono text-[11px] text-[#DC2626]">
                p. 9 (10 Grade) ≠ pp. 18 &amp; 20 (13 Grade)
              </span>
            </div>
            <div className="max-h-[300px] overflow-y-auto rounded border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-slate-50">
                  <tr className="border-b border-slate-200 font-mono text-[11px] uppercase text-slate-500">
                    <th className="py-1.5 px-2.5 font-medium">Grad</th>
                    <th className="py-1.5 px-2 font-medium">Tier</th>
                    <th className="py-1.5 px-2 text-right font-medium">Total EP</th>
                    <th className="py-1.5 px-2 text-right font-medium">Printed Δ</th>
                    <th className="py-1.5 px-2.5 text-right font-medium">Actual Δ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums text-slate-700">
                  {creationAudit.milestoneAudit.tiers.map((tier) => (
                    <tr
                      key={tier.grad}
                      className={tier.hasArithmeticBug ? 'bg-red-50/70 text-[#DC2626]' : ''}
                    >
                      <td className="py-1.5 px-2.5">G{tier.grad}</td>
                      <td className="py-1.5 px-2 font-sans font-medium">
                        {tier.name}
                        {tier.hasArithmeticBug ? ' (Bug)' : ''}
                      </td>
                      <td className="py-1.5 px-2 text-right">{tier.printedPoints}</td>
                      <td className="py-1.5 px-2 text-right">
                        {tier.printedDelta !== null ? `+${tier.printedDelta}` : '—'}
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-semibold">
                        {tier.actualDelta !== null ? `+${tier.actualDelta}` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-slate-600">
              <strong className="font-semibold text-[#DC2626]">p. 18 Discrepancy:</strong>{' '}
              Experte lists <span className="font-mono">660 (+130)</span> after Spezialist{' '}
              <span className="font-mono">540</span>, leaving a 10 EP arithmetic shortfall (actual step +120).
            </p>
          </div>
        </div>
      </section>

      {/* Section C: Parasol Price Inversion & Magic vs Firearms */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              C. Parasol Cost-per-Essence Inversion &amp; Magic vs Firearms Economy
            </h2>
            <p className="text-xs text-slate-500">
              Interactive what-if pricing simulator for p. 112 Parasol tiers against the 1.00 oz/pt Arkanist
              Material benchmark (p. 83) and single-target firearm output.
            </p>
          </div>
          <span className="font-mono text-xs font-medium text-[#DC2626]">
            Spread: {currentSpread.toFixed(1)}× (Rot / Violett)
          </span>
        </div>

        {/* Interactive Parasol Sliders + Presets */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex flex-col gap-1">
              <label htmlFor="violett-price" className="font-mono text-xs text-slate-600">
                Violett Price (4 E/L):{' '}
                <strong className="text-slate-900">{violettPrice.toFixed(2)} oz/L</strong>{' '}
                <span className="text-slate-500">({(violettPrice / 4).toFixed(3)} oz/E)</span>
              </label>
              <input
                id="violett-price"
                type="range"
                min={0.2}
                max={5.0}
                step={0.1}
                value={violettPrice}
                onChange={(e) => setViolettPrice(Number(e.target.value))}
                className="h-1.5 w-52 cursor-pointer accent-[#7C3AED]"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="rot-price" className="font-mono text-xs text-slate-600">
                Rot Price (32 E/L):{' '}
                <strong className="text-slate-900">{rotPrice.toFixed(1)} oz/L</strong>{' '}
                <span className="text-slate-500">({(rotPrice / 32).toFixed(3)} oz/E)</span>
              </label>
              <input
                id="rot-price"
                type="range"
                min={20}
                max={150}
                step={5}
                value={rotPrice}
                onChange={(e) => setRotPrice(Number(e.target.value))}
                className="h-1.5 w-52 cursor-pointer accent-[#DC2626]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setViolettPrice(0.5);
                setRotPrice(120.0);
              }}
              className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Alpha 13.2
            </button>
            <button
              type="button"
              onClick={() => {
                setViolettPrice(1.5);
                setRotPrice(60.0);
              }}
              className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-medium transition-colors ${
                isPatchedPreset
                  ? 'border-[#059669] bg-[#059669] text-white'
                  : 'border-[#2563EB] bg-[#2563EB] text-white hover:bg-blue-700'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Apply v13.3 Patch
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Log-Scale Cost per Essence SVG */}
          <div className="xl:col-span-6">
            <div className="mb-2 flex items-center justify-between font-mono text-xs text-slate-500">
              <span>Cost per Essence Point (oz/E · Log₁₀ Scale)</span>
              <span>Silber (60 E/L): Priceless / Lab-Only</span>
            </div>

            <svg
              viewBox={`0 0 ${paraW} ${paraH}`}
              className="h-auto w-full rounded border border-slate-100 bg-[#F8FAFC]"
              role="img"
              aria-label="Parasol Cost per Essence Log Scale Chart"
            >
              {/* Log Y ticks */}
              {logTicks.map((tick) => (
                <g key={tick}>
                  <line
                    x1={paraPad.left}
                    y1={paraY(tick)}
                    x2={paraW - paraPad.right}
                    y2={paraY(tick)}
                    stroke="#E2E8F0"
                    strokeWidth="1"
                  />
                  <text
                    x={paraPad.left - 8}
                    y={paraY(tick) + 3.5}
                    textAnchor="end"
                    className="fill-slate-500 font-mono text-[10px]"
                  >
                    {tick < 1 ? tick.toFixed(2) : tick.toFixed(0)} oz
                  </text>
                </g>
              ))}

              {/* Bars */}
              {pricedParasol.map((p, idx) => {
                const slotW = paraPlotW / pricedParasol.length;
                const barW = Math.min(54, slotW * 0.56);
                const x = paraPad.left + idx * slotW + (slotW - barW) / 2;
                const y = paraY(p.costPerEssence ?? 0.05);
                const h = Math.max(2, paraPad.top + paraPlotH - y);
                const fill = PARASOL_BAR_COLORS[p.id] ?? '#475569';
                return (
                  <g key={p.id}>
                    <rect x={x} y={y} width={barW} height={h} fill={fill} rx="2" fillOpacity="0.88" />
                    <text
                      x={x + barW / 2}
                      y={y - 6}
                      textAnchor="middle"
                      className="fill-slate-800 font-mono text-[10px] font-semibold"
                    >
                      {(p.costPerEssence ?? 0).toFixed(3)}
                    </text>
                    <text
                      x={x + barW / 2}
                      y={paraH - 16}
                      textAnchor="middle"
                      className="fill-slate-700 text-[11px] font-medium"
                    >
                      {p.color}
                    </text>
                    <text
                      x={x + barW / 2}
                      y={paraH - 4}
                      textAnchor="middle"
                      className="fill-slate-400 font-mono text-[9px]"
                    >
                      {p.essencePerLiter} E/L
                    </text>
                  </g>
                );
              })}

              {/* Arkanist 1.00 oz/pt Reference Line */}
              <line
                x1={paraPad.left}
                y1={arkanistRefY}
                x2={paraW - paraPad.right}
                y2={arkanistRefY}
                stroke="#0F172A"
                strokeWidth="1.5"
                strokeDasharray="5 4"
              />
              <rect
                x={paraPad.left + 4}
                y={arkanistRefY - 17}
                width={266}
                height={14}
                fill="#F8FAFC"
                fillOpacity="0.92"
                rx="2"
              />
              <text
                x={paraPad.left + 8}
                y={arkanistRefY - 7}
                textAnchor="start"
                className="fill-slate-900 font-mono text-[10px] font-semibold"
              >
                Arkanist Material Benchmark: 1.00 oz/pt (p. 83)
              </text>
            </svg>
          </div>

          {/* Magic vs Firearms Comparison Table */}
          <div className="xl:col-span-6">
            <div className="mb-2 font-mono text-xs uppercase tracking-wide text-slate-500">
              Single-Target Output &amp; Resource Cost (8d10 · T=3 vs P.Abw 1)
            </div>
            <div className="overflow-x-auto rounded border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-slate-50">
                  <tr className="border-b border-slate-200 font-mono text-[11px] uppercase text-slate-500">
                    <th className="py-2 px-2.5 font-medium">Attack Source</th>
                    <th className="py-2 px-2 text-right font-medium">Code</th>
                    <th className="py-2 px-2 text-right font-medium">Avg Dmg</th>
                    <th className="py-2 px-2 text-right font-medium">Ersch.</th>
                    <th className="py-2 px-2 text-right font-medium">oz / Use</th>
                    <th className="py-2 px-2.5 text-right font-medium">Uses / MV 10</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums text-slate-700">
                  {magicVsGuns.map((row) => {
                    const isGun = row.system === 'Schusswaffe';
                    return (
                      <tr key={row.label} className={isGun ? 'bg-slate-50/70' : ''}>
                        <td className="py-2 px-2.5 font-sans font-medium text-slate-900">
                          {row.label}
                        </td>
                        <td className="py-2 px-2 text-right">{row.damageCode}</td>
                        <td className="py-2 px-2 text-right font-semibold text-slate-900">
                          {row.expectedDmgAt8d10T3.toFixed(2)}
                        </td>
                        <td className="py-2 px-2 text-right">
                          {row.exhaustionCost > 0 ? (
                            <span className="text-[#D97706]">+{row.exhaustionCost}</span>
                          ) : (
                            <span className="text-[#059669]">0</span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-right">
                          {row.silverCostPerUse.toFixed(row.silverCostPerUse < 1 ? 3 : 2)}
                        </td>
                        <td className="py-2 px-2.5 text-right">
                          {Number.isFinite(row.castsUntilExhausted) ? row.castsUntilExhausted : '∞'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-slate-600">
              A civilian <strong className="font-semibold text-slate-900">Repetiergewehr (35 oz)</strong>{' '}
              outdamages a Grad 3 combat spell by{' '}
              <span className="font-mono font-semibold text-slate-900">+30%</span> while paying{' '}
              <span className="font-mono">0</span> Exhaustion and{' '}
              <span className="font-mono">20×</span> less silver per shot than an Arkanist.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
