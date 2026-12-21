/**
 * Spirit Engine Alpha 13.2.11599 — Reproducible CLI Analysis & Plot Generation Script
 * Run via: npm run analyze  (or npx tsx scripts/analyze.ts)
 * Outputs JSON report, Markdown scientific review, 4 CSV tables, and 6 publication SVG plots.
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  buildBestiaryEncountersCsv,
  buildDiceProbabilitiesCsv,
  buildProgressionRoiCsv,
  buildReviewMarkdown,
  buildWeaponsMatrixCsv,
} from '../src/engine/exporters.ts';
import { generateScientificReview } from '../src/engine/review.ts';
import { PLOT_CATALOG } from './svgPlots.ts';

function main(): void {
  const outDir = path.resolve(process.cwd(), 'analysis_output');
  const plotsDir = path.join(outDir, 'plots');
  fs.mkdirSync(plotsDir, { recursive: true });

  console.log('Running Spirit Engine Alpha 13.2.11599 Scientific Balance Suite...');

  const report = generateScientificReview();

  // 1. JSON & Markdown Scientific Review
  fs.writeFileSync(
    path.join(outDir, 'balance_report.json'),
    JSON.stringify(report, null, 2) + '\n',
    'utf8'
  );
  fs.writeFileSync(
    path.join(outDir, 'balance_review.md'),
    buildReviewMarkdown(report),
    'utf8'
  );

  // 2. Reproducible CSV Datasets
  fs.writeFileSync(path.join(outDir, 'dice_probabilities.csv'), buildDiceProbabilitiesCsv(), 'utf8');
  fs.writeFileSync(path.join(outDir, 'weapons_matrix.csv'), buildWeaponsMatrixCsv(8, 1), 'utf8');
  fs.writeFileSync(path.join(outDir, 'progression_roi.csv'), buildProgressionRoiCsv(), 'utf8');
  fs.writeFileSync(
    path.join(outDir, 'bestiary_encounters.csv'),
    buildBestiaryEncountersCsv(300),
    'utf8'
  );

  // 3. Publication-Grade Standalone SVG Plots
  for (const plot of PLOT_CATALOG) {
    const svg = plot.render();
    fs.writeFileSync(path.join(plotsDir, plot.filename), svg + '\n', 'utf8');
  }

  console.log(`Generated ${PLOT_CATALOG.length} SVG plots in analysis_output/plots/`);
  console.log(
    `Summary: ${report.findings.length} findings (${report.executiveKpis.findingsBySeverity.Critical} Critical, ${report.executiveKpis.findingsBySeverity.High} High, ${report.executiveKpis.findingsBySeverity.Medium} Medium, ${report.executiveKpis.findingsBySeverity.Low} Low)`
  );
  console.log('Artifacts written to analysis_output/');
}

main();
