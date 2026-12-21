import { useMemo } from 'react';
import { Download, FileCode2, FileSpreadsheet, FileText, Terminal } from 'lucide-react';
import { PLOT_CATALOG } from '../../scripts/svgPlots.ts';
import {
  buildBestiaryEncountersCsv,
  buildDiceProbabilitiesCsv,
  buildProgressionRoiCsv,
  buildReviewMarkdown,
  buildWeaponsMatrixCsv,
} from '../engine/exporters.ts';
import type { FullBalanceReport } from '../engine/review.ts';
import { downloadTextFile, svgToDataUri } from '../utils/download.ts';

interface ScriptsReviewViewProps {
  report: FullBalanceReport;
  selectedPlotId: string;
  onSelectPlotId: (id: string) => void;
}

const SCRIPT_MANIFEST = [
  {
    path: 'src/engine/dice.ts',
    role: 'Exact multinomial dynamic programming solver (N=1..15, T=1..5, Aufwertung A=0..4, Verbesserte Durchbrüche) & adaptive threshold policy evaluator',
  },
  {
    path: 'src/engine/catalog.ts',
    role: 'Verified rulebook dataset: 41 Melee/Ranged weapons, 6 Armor tiers, 7 Parasol grades, 13 Milestone tiers, and 12 Bestiary stat blocks',
  },
  {
    path: 'src/engine/combat.ts',
    role: 'Weapon Pareto frontier analyzer, reload-amortized DPA calculator, Passive-vs-Active defense solver, and seeded Gefechtsbogen Monte Carlo engine',
  },
  {
    path: 'src/engine/economy.ts',
    role: 'Modular vs Point-Buy 140 EP reconciliation, quadratic XP & Begabt/Naturtalent ROI analyzer, Parasol cost-per-Essence model, and Magic vs Firearms comparator',
  },
  {
    path: 'scripts/svgPlots.ts',
    role: 'Pure vector SVG renderer generating all 6 publication-grade scientific figures (shared between CLI and web workbench)',
  },
  {
    path: 'scripts/analyze.ts',
    role: 'Standalone reproducible CLI runner writing balance_review.md, balance_report.json, 4 CSV tables, and 6 SVG plots to analysis_output/',
  },
  {
    path: 'src/engine/engine.test.ts',
    role: '8 deterministic Node unit tests verifying exact dice combinatorics, Aufwertung crossover, melee dominance, 140 EP math, and milestone audit',
  },
];

export function ScriptsReviewView({
  report,
  selectedPlotId,
  onSelectPlotId,
}: ScriptsReviewViewProps) {
  const activePlot = useMemo(() => {
    const def = PLOT_CATALOG.find((p) => p.id === selectedPlotId) ?? PLOT_CATALOG[0];
    const svg = def.render();
    return {
      ...def,
      svg,
      dataUri: svgToDataUri(svg),
    };
  }, [selectedPlotId]);

  const handleDownloadReviewMd = () => {
    downloadTextFile('balance_review.md', buildReviewMarkdown(report), 'text/markdown;charset=utf-8');
  };

  const handleDownloadReportJson = () => {
    downloadTextFile(
      'balance_report.json',
      JSON.stringify(report, null, 2),
      'application/json;charset=utf-8'
    );
  };

  const handleDownloadCsv = (kind: 'dice' | 'weapons' | 'progression' | 'bestiary') => {
    if (kind === 'dice') {
      downloadTextFile('dice_probabilities.csv', buildDiceProbabilitiesCsv(), 'text/csv;charset=utf-8');
    } else if (kind === 'weapons') {
      downloadTextFile('weapons_matrix.csv', buildWeaponsMatrixCsv(8, 1), 'text/csv;charset=utf-8');
    } else if (kind === 'progression') {
      downloadTextFile('progression_roi.csv', buildProgressionRoiCsv(), 'text/csv;charset=utf-8');
    } else {
      downloadTextFile(
        'bestiary_encounters.csv',
        buildBestiaryEncountersCsv(300),
        'text/csv;charset=utf-8'
      );
    }
  };

  return (
    <div className="space-y-8">
      {/* Page Title */}
      <div className="border-b border-slate-200 pb-4">
        <div className="font-mono text-xs uppercase tracking-wider text-slate-500">
          Reproducible Research · Verified Patch Deltas &amp; Publication Artifacts
        </div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
          Scientific Scripts, Plots &amp; Patch Verification
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          Inspect every publication SVG plot at full resolution, verify Before/After metrics for proposed
          v13.3 rule patches, and download reproducible CSV datasets or Markdown/JSON reports.
        </p>
      </div>

      {/* Section A: Before / After Patch Impact Table */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              A. Verified Before / After Patch Impact (Alpha 13.2 vs Proposed v13.3)
            </h2>
            <p className="text-xs text-slate-500">
              Every patched metric below is re-computed live by the same deterministic engine used for raw
              Alpha 13.2 evaluation.
            </p>
          </div>
          <span className="font-mono text-xs text-[#059669]">5 Quantitative Tuning Proposals</span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 font-mono text-[11px] uppercase text-slate-500">
                <th className="py-2 pr-3 font-medium">Mechanic &amp; Patch</th>
                <th className="py-2 px-3 font-medium">Evaluation Metric</th>
                <th className="py-2 px-3 font-medium">Raw Alpha 13.2</th>
                <th className="py-2 px-3 font-medium">Patched v13.3</th>
                <th className="py-2 pl-3 font-medium">Measured Impact</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {report.patchComparisons.map((row) => (
                <tr key={row.mechanic} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pr-3 font-medium text-slate-900">{row.mechanic}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                    {row.metricName}
                  </td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-[#DC2626]">
                    {row.rawAlpha13}
                  </td>
                  <td className="py-2.5 px-3 font-mono font-semibold tabular-nums text-[#059669]">
                    {row.patchedV133}
                  </td>
                  <td className="py-2.5 pl-3 text-slate-600">{row.deltaSummary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section B: Publication Plot Viewer */}
      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              B. Publication Vector Plot Inspector ({PLOT_CATALOG.length} Figures)
            </h2>
            <p className="text-xs text-slate-500">
              Generated directly from pure TypeScript vector scripts in <span className="font-mono">analysis_output/plots/</span>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => downloadTextFile(activePlot.filename, activePlot.svg, 'image/svg+xml;charset=utf-8')}
            className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Download {activePlot.filename}
          </button>
        </div>

        {/* Plot Selector Tabs */}
        <div
          className="mt-4 flex flex-wrap gap-2 border-b border-slate-100 pb-3"
          role="tablist"
          aria-label="Publication figures"
        >
          {PLOT_CATALOG.map((p) => {
            const active = p.id === activePlot.id;
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectPlotId(p.id)}
                className={`rounded border px-3 py-1.5 text-left text-xs transition-colors ${
                  active
                    ? 'border-[#2563EB] bg-[#2563EB] font-medium text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="font-mono">{p.figureNumber}</span> · {p.title}
              </button>
            );
          })}
        </div>

        {/* Active Plot Display */}
        <div className="mt-4">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-slate-900">
                <span className="font-mono text-[#2563EB]">{activePlot.figureNumber}</span> —{' '}
                {activePlot.title}
              </div>
              <p className="text-xs text-slate-600">{activePlot.subtitle}</p>
            </div>
            <div className="font-mono text-xs text-slate-500">
              Findings: {activePlot.findingRefs.join(' · ')}
            </div>
          </div>

          <div className="overflow-hidden rounded border border-slate-200 bg-white p-2">
            <img
              src={activePlot.dataUri}
              alt={`${activePlot.figureNumber}: ${activePlot.title}`}
              className="mx-auto block h-auto w-full max-w-5xl"
            />
          </div>
        </div>
      </section>

      {/* Section C: Artifact Download Center & Reproducible CLI Scripts */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5">
          <h2 className="text-base font-semibold text-slate-900">C. Download Analysis Artifacts</h2>
          <p className="mt-1 text-xs text-slate-500">
            Export complete reports and raw numeric tables generated deterministically from the rulebook
            engine.
          </p>

          <div className="mt-4 space-y-2.5">
            <button
              type="button"
              onClick={handleDownloadReviewMd}
              className="flex w-full items-center justify-between rounded border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-left text-xs hover:bg-slate-100"
            >
              <span className="flex items-center gap-2 font-medium text-slate-900">
                <FileText className="h-4 w-4 text-[#2563EB]" />
                Full Scientific Review (Markdown)
              </span>
              <span className="font-mono text-[11px] text-slate-500">balance_review.md</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadReportJson}
              className="flex w-full items-center justify-between rounded border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-left text-xs hover:bg-slate-100"
            >
              <span className="flex items-center gap-2 font-medium text-slate-900">
                <FileCode2 className="h-4 w-4 text-[#2563EB]" />
                Structured Findings &amp; KPIs (JSON)
              </span>
              <span className="font-mono text-[11px] text-slate-500">balance_report.json</span>
            </button>

            <button
              type="button"
              onClick={() => handleDownloadCsv('dice')}
              className="flex w-full items-center justify-between rounded border border-slate-200 bg-white px-3 py-2 text-left text-xs hover:bg-slate-50"
            >
              <span className="flex items-center gap-2 font-medium text-slate-800">
                <FileSpreadsheet className="h-4 w-4 text-[#059669]" />
                Exact Dice Probabilities Matrix (140 rows)
              </span>
              <span className="font-mono text-[11px] text-slate-500">dice_probabilities.csv</span>
            </button>

            <button
              type="button"
              onClick={() => handleDownloadCsv('weapons')}
              className="flex w-full items-center justify-between rounded border border-slate-200 bg-white px-3 py-2 text-left text-xs hover:bg-slate-50"
            >
              <span className="flex items-center gap-2 font-medium text-slate-800">
                <FileSpreadsheet className="h-4 w-4 text-[#059669]" />
                41-Weapon Pareto &amp; DPA Dataset
              </span>
              <span className="font-mono text-[11px] text-slate-500">weapons_matrix.csv</span>
            </button>

            <button
              type="button"
              onClick={() => handleDownloadCsv('progression')}
              className="flex w-full items-center justify-between rounded border border-slate-200 bg-white px-3 py-2 text-left text-xs hover:bg-slate-50"
            >
              <span className="flex items-center gap-2 font-medium text-slate-800">
                <FileSpreadsheet className="h-4 w-4 text-[#059669]" />
                XP Curves &amp; Begabt / Naturtalent ROI
              </span>
              <span className="font-mono text-[11px] text-slate-500">progression_roi.csv</span>
            </button>

            <button
              type="button"
              onClick={() => handleDownloadCsv('bestiary')}
              className="flex w-full items-center justify-between rounded border border-slate-200 bg-white px-3 py-2 text-left text-xs hover:bg-slate-50"
            >
              <span className="flex items-center gap-2 font-medium text-slate-800">
                <FileSpreadsheet className="h-4 w-4 text-[#059669]" />
                Bestiary Monte Carlo Encounters (13 scenarios)
              </span>
              <span className="font-mono text-[11px] text-slate-500">bestiary_encounters.csv</span>
            </button>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              D. Reproducible CLI Suite &amp; Module Manifest
            </h2>
            <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-500">
              <Terminal className="h-3.5 w-3.5" />
              Node + TypeScript (Zero External RNG Drift)
            </span>
          </div>

          <div className="mt-3 rounded border border-slate-200 bg-[#0F172A] px-3.5 py-2.5 font-mono text-xs text-slate-100">
            <div>npm run test    # Runs 8 exact-math &amp; simulation unit tests</div>
            <div className="mt-1">npm run analyze # Regenerates analysis_output/*.md, *.json, *.csv &amp; 6 SVG plots</div>
          </div>

          <div className="mt-4 divide-y divide-slate-100 text-xs">
            {SCRIPT_MANIFEST.map((item) => (
              <div key={item.path} className="py-2">
                <div className="font-mono font-medium text-[#2563EB]">{item.path}</div>
                <div className="mt-0.5 text-slate-600">{item.role}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
