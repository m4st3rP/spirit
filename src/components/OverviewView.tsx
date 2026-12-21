import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Download, ArrowUpRight } from 'lucide-react';
import type { BalanceFinding, FindingDomain, FullBalanceReport, Severity } from '../engine/review.ts';
import { PLOT_CATALOG } from '../../scripts/svgPlots.ts';
import { downloadTextFile, svgToDataUri } from '../utils/download.ts';

interface OverviewViewProps {
  report: FullBalanceReport;
  onInspectPlot: (plotId: string) => void;
}

const SEVERITIES: Array<'All' | Severity> = ['All', 'Critical', 'High', 'Medium', 'Low'];
const DOMAINS: Array<'All' | FindingDomain> = [
  'All',
  'Dice & Talents',
  'Combat & Gear',
  'Progression',
  'Magic & Economy',
  'Bestiary',
];

function severityTextColor(severity: Severity): string {
  switch (severity) {
    case 'Critical':
      return 'text-[#DC2626]';
    case 'High':
      return 'text-[#D97706]';
    case 'Medium':
      return 'text-[#2563EB]';
    case 'Low':
      return 'text-[#475569]';
  }
}

export function OverviewView({ report, onInspectPlot }: OverviewViewProps) {
  const [severityFilter, setSeverityFilter] = useState<'All' | Severity>('All');
  const [domainFilter, setDomainFilter] = useState<'All' | FindingDomain>('All');
  const [expandedId, setExpandedId] = useState<string | null>('F-01');

  const filteredFindings = useMemo(() => {
    return report.findings.filter((f) => {
      if (severityFilter !== 'All' && f.severity !== severityFilter) return false;
      if (domainFilter !== 'All' && f.domain !== domainFilter) return false;
      return true;
    });
  }, [report.findings, severityFilter, domainFilter]);

  const renderedPlots = useMemo(() => {
    return PLOT_CATALOG.map((p) => {
      const svg = p.render();
      return {
        ...p,
        svg,
        dataUri: svgToDataUri(svg),
      };
    });
  }, []);

  const kpis = report.executiveKpis;

  return (
    <div className="space-y-8">
      {/* Compact Header Summary */}
      <section className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Quantitative Balance Audit
          </h1>
          <p className="mt-1 text-sm text-[#475569] max-w-3xl">
            Exact dynamic-programming combinatorics, weapon Pareto analysis, XP quadratic ROI, and discrete-event{' '}
            <span className="font-mono text-[#0F172A]">Gefechtsbogen</span> combat simulations for{' '}
            <span className="font-mono text-[#0F172A]">{report.systemVersion}</span>.
          </p>
        </div>
        <div className="font-mono text-xs text-[#475569] tabular-nums shrink-0">
          {report.findings.length} Findings ·{' '}
          <span className="text-[#DC2626] font-semibold">{kpis.findingsBySeverity.Critical} Critical</span> ·{' '}
          <span className="text-[#D97706] font-semibold">{kpis.findingsBySeverity.High} High</span> ·{' '}
          <span className="text-[#2563EB] font-semibold">{kpis.findingsBySeverity.Medium} Medium</span> ·{' '}
          <span>{kpis.findingsBySeverity.Low} Low</span>
        </div>
      </section>

      {/* 4-Metric Executive KPI Strip */}
      <section
        aria-label="Key Balance Metrics"
        className="grid grid-cols-1 gap-px bg-slate-200 border border-slate-200 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="bg-white p-5">
          <div className="text-xs font-medium uppercase tracking-wider text-[#475569]">
            Aufwertung Crossover
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
            N ≥ {kpis.aufwertungCrossoverPoolAtT3} dice
          </div>
          <p className="mt-1.5 text-xs text-[#475569]">
            At T=3, +1 Aufwertung beats +1 d10 in E[net] and reduces fumbles (pp. 5–6, 25).
          </p>
        </div>

        <div className="bg-white p-5">
          <div className="text-xs font-medium uppercase tracking-wider text-[#475569]">
            Rifle 1-Shot KO Rate
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#DC2626] tabular-nums">
            {kpis.rifleOneShotKoPctAt8d10.toFixed(1)}%
          </div>
          <p className="mt-1.5 text-xs text-[#475569]">
            Repetiergewehr (3/2, 35 oz) at 8d10 vs P.Abw 1 against base KV 10 (pp. 49, 102).
          </p>
        </div>

        <div className="bg-white p-5">
          <div className="text-xs font-medium uppercase tracking-wider text-[#475569]">
            Parasol Price Inversion
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#D97706] tabular-nums">
            {kpis.parasolCostSpreadRatio.toFixed(0)}× spread
          </div>
          <p className="mt-1.5 text-xs text-[#475569]">
            Violett 0.125 oz/E vs Rot 3.75 oz/E; Arkanist material fixed at 1.00 oz/pt (p. 112).
          </p>
        </div>

        <div className="bg-white p-5">
          <div className="text-xs font-medium uppercase tracking-wider text-[#475569]">
            Point-Buy Combat Gap
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#2563EB] tabular-nums">
            +{kpis.pointBuyRedirectableEp} EP · 3× oz
          </div>
          <p className="mt-1.5 text-xs text-[#475569]">
            Redirectable from Modular Knowledge/Lang locks; 300 oz vs 100 oz gear cap (pp. 11–17).
          </p>
        </div>
      </section>

      {/* Findings Ledger */}
      <section className="bg-white border border-slate-200">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Scientific Findings Ledger
            </h2>
            <p className="text-xs text-[#475569] mt-0.5">
              Select any finding to inspect exact quantitative evidence, mechanical root cause, and proposed patch.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center border border-slate-200 divide-x divide-slate-200 bg-[#F8FAFC]">
              {SEVERITIES.map((sev) => {
                const active = severityFilter === sev;
                return (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => setSeverityFilter(sev)}
                    aria-pressed={active}
                    className={`px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0F172A] text-white'
                        : 'text-[#475569] hover:text-[#0F172A] hover:bg-white'
                    }`}
                  >
                    {sev}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="overview-domain-filter" className="text-xs font-medium text-[#475569]">
                Domain
              </label>
              <select
                id="overview-domain-filter"
                value={domainFilter}
                onChange={(e) => setDomainFilter(e.target.value as 'All' | FindingDomain)}
                className="border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
              >
                {DOMAINS.map((dom) => (
                  <option key={dom} value={dom}>
                    {dom}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="divide-y divide-slate-200">
          {filteredFindings.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-[#475569]">
              No findings match the current severity and domain filters.
            </div>
          ) : (
            filteredFindings.map((finding: BalanceFinding) => {
              const isOpen = expandedId === finding.id;
              return (
                <div key={finding.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setExpandedId(isOpen ? null : finding.id)}
                    className="w-full text-left px-5 py-3.5 hover:bg-[#F8FAFC] transition-colors flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between cursor-pointer"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="mt-0.5 text-[#475569] shrink-0">
                        {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono">
                          <span className="font-semibold text-[#0F172A]">{finding.id}</span>
                          <span className="text-slate-300">·</span>
                          <span className={`font-semibold uppercase ${severityTextColor(finding.severity)}`}>
                            {finding.severity}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="text-[#475569]">{finding.domain}</span>
                          <span className="text-slate-300">·</span>
                          <span className="text-[#475569]">{finding.pages}</span>
                        </div>
                        <div className="mt-0.5 text-sm font-medium text-[#0F172A]">
                          {finding.title}
                        </div>
                      </div>
                    </div>

                    <div className="pl-7 sm:pl-4 font-mono text-xs font-medium text-[#0F172A] tabular-nums shrink-0">
                      {finding.headlineMetric}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-5 pt-2 pl-12 bg-[#F8FAFC] border-t border-slate-100 grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div>
                        <div className="text-[11px] font-mono uppercase tracking-wider text-[#475569]">
                          Summary
                        </div>
                        <p className="mt-1 text-sm text-[#0F172A] leading-relaxed">{finding.summary}</p>

                        <div className="mt-3 text-[11px] font-mono uppercase tracking-wider text-[#475569]">
                          Mechanical Root Cause
                        </div>
                        <p className="mt-1 text-sm text-[#475569] leading-relaxed">{finding.rootCause}</p>
                      </div>

                      <div>
                        <div className="text-[11px] font-mono uppercase tracking-wider text-[#475569]">
                          Quantitative Evidence
                        </div>
                        <p className="mt-1 font-mono text-xs text-[#0F172A] leading-relaxed tabular-nums">
                          {finding.quantitativeEvidence}
                        </p>

                        <div className="mt-3 text-[11px] font-mono uppercase tracking-wider text-[#059669]">
                          Recommended v13.3 Patch
                        </div>
                        <p className="mt-1 text-sm text-[#0F172A] leading-relaxed">
                          {finding.recommendedPatch}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* 6-Figure Publication Plot Gallery */}
      <section>
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Generated Publication Figures (CLI &amp; Live Engine)
            </h2>
            <p className="text-xs text-[#475569]">
              Vector SVG plots identical to the CLI artifacts in <span className="font-mono">analysis_output/plots/</span>.
            </p>
          </div>
          <span className="font-mono text-xs text-[#475569] tabular-nums">6 SVG Figures · 880×460 px</span>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {renderedPlots.map((plot) => (
            <article key={plot.id} className="bg-white border border-slate-200 flex flex-col">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono text-[11px] text-[#475569]">
                    {plot.figureNumber} · {plot.findingRefs.join(', ')}
                  </div>
                  <h3 className="text-sm font-semibold text-[#0F172A] truncate">{plot.title}</h3>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onInspectPlot(plot.id)}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#2563EB] hover:bg-slate-50 border border-slate-200 cursor-pointer"
                  >
                    Inspect
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadTextFile(plot.filename, plot.svg, 'image/svg+xml')}
                    aria-label={`Download ${plot.filename}`}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#475569] hover:text-[#0F172A] hover:bg-slate-50 border border-slate-200 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    SVG
                  </button>
                </div>
              </div>
              <div className="p-2 bg-white">
                <img
                  src={plot.dataUri}
                  alt={`${plot.figureNumber}: ${plot.title}`}
                  className="w-full h-auto block"
                />
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
