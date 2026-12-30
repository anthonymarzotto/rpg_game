import { describe, it, expect, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import {
  buildStageBandDefinitions,
  formatSquadSimulationMarkdown,
  formatSquadSimulationReport,
  runSquadSimulation
} from './squadSimulation';
import { getHighestAuthoredTier } from './simulation';

const HIGHEST_TIER = getHighestAuthoredTier();
const STAGE_BANDS = buildStageBandDefinitions(HIGHEST_TIER);

describe('Squad Combat Benchmarks (Natural-Tier Stage Bands & All-Tier 6v6)', () => {
  const markdownSections = new Map<string, string>();

  for (const band of STAGE_BANDS) {
    it(`runs ${band.matches} randomized ${band.label} matches with full telemetry`, () => {
      const result = runSquadSimulation({
        matches: band.matches,
        maxTurnsPerMatch: band.maxTurnsPerMatch,
        arenaRadius: band.arenaRadius,
        squadSize: band.squadSize,
        enableElevationTopography: true,
        tierRange: band.tierRange,
        baseSeed: band.baseSeed
      });

      const title = `STAGE-BAND SQUAD BENCHMARK — ${band.label} / Radius-${band.arenaRadius}`;
      console.log('\n' + formatSquadSimulationReport(result, title) + '\n');

      markdownSections.set(band.id, formatSquadSimulationMarkdown(result, band.label));

      expect(result.totalMatches).toBe(band.matches);
      expect(result.teamAWins + result.teamBWins + result.timeouts).toBe(band.matches);
    }, 120000);
  }

  it(`runs 60 randomized All-Tier Mixed 6v6 (T1–T${HIGHEST_TIER}) matches on a Radius-5 arena with full telemetry`, () => {
    const result = runSquadSimulation({
      matches: 60,
      maxTurnsPerMatch: 140,
      arenaRadius: 5,
      squadSize: 6,
      enableElevationTopography: true,
      baseSeed: 991199
    });

    const heading = `All-Tier Mixed 6v6 (T1–T${HIGHEST_TIER} | Natural Tiers / Radius-5 Arena)`;
    console.log('\n' + formatSquadSimulationReport(result, heading.toUpperCase()) + '\n');

    markdownSections.set('all-tier-6v6', formatSquadSimulationMarkdown(result, heading));

    expect(result.totalMatches).toBe(60);
    expect(result.teamAWins + result.teamBWins + result.timeouts).toBe(60);
  }, 120000);

  afterAll(() => {
    const orderedKeys = [...STAGE_BANDS.map((b) => b.id), 'all-tier-6v6'];
    const sections = orderedKeys
      .map((key) => markdownSections.get(key))
      .filter((section): section is string => Boolean(section));
    if (sections.length === 0) return;

    const doc = [
      '# Natural-Tier Stage-Band & Mixed 6v6 Squad Benchmarks',
      '',
      `Generated from all authored classes up to **Tier ${HIGHEST_TIER}** at natural tier attributes and vitals (with default resonant loadouts and elevation topography enabled).`,
      '',
      sections.join('\n\n---\n\n'),
      ''
    ].join('\n');

    const reportsDir = path.resolve(process.cwd(), 'docs', 'reports');
    if (!fs.existsSync(reportsDir)) {
      fs.mkdirSync(reportsDir, { recursive: true });
    }
    const reportPath = path.join(reportsDir, 'squad_stage_benchmarks.md');
    fs.writeFileSync(reportPath, doc, 'utf-8');
    expect(fs.existsSync(reportPath)).toBe(true);
    expect(doc.length).toBeGreaterThan(200);
  });
});
