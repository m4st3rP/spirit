import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { PLOT_CATALOG } from '../scripts/svgPlots.ts';
import { CombatLabView } from './components/CombatLabView.tsx';
import { DiceAnalyzerView } from './components/DiceAnalyzerView.tsx';
import { EconomyMagicView } from './components/EconomyMagicView.tsx';
import { OverviewView } from './components/OverviewView.tsx';
import { ScriptsReviewView } from './components/ScriptsReviewView.tsx';
import { buildReviewMarkdown } from './engine/exporters.ts';
import { generateScientificReview } from './engine/review.ts';
import { downloadTextFile } from './utils/download.ts';

type TabId = 'overview' | 'dice' | 'combat' | 'economy' | 'scripts';

const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'dice', label: 'Dice & Talents' },
  { id: 'combat', label: 'Combat & Gear' },
  { id: 'economy', label: 'Economy & Magic' },
  { id: 'scripts', label: 'Scripts & Review' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [selectedPlotId, setSelectedPlotId] = useState<string>(PLOT_CATALOG[0].id);

  const report = useMemo(() => generateScientificReview(), []);

  const handleInspectPlot = (plotId: string) => {
    setSelectedPlotId(plotId);
    setActiveTab('scripts');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExportReview = () => {
    downloadTextFile('balance_review.md', buildReviewMarkdown(report), 'text/markdown;charset=utf-8');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* Sticky Single-Row Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Brand Zone */}
          <div className="flex items-baseline gap-2.5 whitespace-nowrap shrink-0">
            <span className="text-sm font-semibold tracking-tight text-slate-900">
              Spirit Engine Lab
            </span>
            <span className="font-mono text-xs text-slate-500">Alpha 13.2</span>
          </div>

          {/* Primary Navigation (Desktop) */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setActiveTab(tab.id)}
                  className={`whitespace-nowrap shrink-0 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Right Action Zone */}
          <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
            <button
              type="button"
              onClick={handleExportReview}
              className="inline-flex items-center gap-1.5 rounded bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              Export Review
            </button>
          </div>
        </div>

        {/* Mobile Section Selector (< md) */}
        <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-2 md:hidden">
          <label htmlFor="mobile-section-select" className="sr-only">
            Select Analysis Section
          </label>
          <select
            id="mobile-section-select"
            value={activeTab}
            onChange={(e) => setActiveTab(e.target.value as TabId)}
            className="w-full rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900"
          >
            {TABS.map((tab) => (
              <option key={tab.id} value={tab.id}>
                {tab.label}
              </option>
            ))}
          </select>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {activeTab === 'overview' && (
          <OverviewView report={report} onInspectPlot={handleInspectPlot} />
        )}
        {activeTab === 'dice' && <DiceAnalyzerView />}
        {activeTab === 'combat' && <CombatLabView />}
        {activeTab === 'economy' && <EconomyMagicView />}
        {activeTab === 'scripts' && (
          <ScriptsReviewView
            report={report}
            selectedPlotId={selectedPlotId}
            onSelectPlotId={setSelectedPlotId}
          />
        )}
      </main>

      {/* Subtle Scientific Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-slate-500 sm:px-6">
          <span>Spirit Engine Alpha 13.2.11599 · Exact Combinatorial &amp; Monte Carlo Balance Suite</span>
          <span className="font-mono">
            {report.findings.length} Findings · 6 SVG Figures · 41 Weapons · 12 Bestiary Blocks
          </span>
        </div>
      </footer>
    </div>
  );
}
