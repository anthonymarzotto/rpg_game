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
import { getStageDeploymentBudget } from '../core/campaign/threatBudget';

const HIGHEST_TIER = getHighestAuthoredTier();
const STAGE_BANDS = buildStageBandDefinitions(HIGHEST_TIER);
const MID_THREAT_STAGE = 5;
const MID_THREAT_BUDGET = getStageDeploymentBudget(MID_THREAT_STAGE);
const LATE_THREAT_STAGE = Math.max(8, HIGHEST_TIER + 1);
const LATE_THREAT_BUDGET = getStageDeploymentBudget(LATE_THREAT_STAGE);

describe('Squad Combat Benchmarks (Natural-Tier Stage Bands & Campaign Threat-Budget)', () => {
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

  it(`runs 80 Campaign Threat-Budget Mid matches (Stage ${MID_THREAT_STAGE} | ${MID_THREAT_BUDGET} pts) on a Radius-4 arena`, () => {
    const result = runSquadSimulation({
      matches: 80,
      maxTurnsPerMatch: 120,
      arenaRadius: 4,
      enableElevationTopography: true,
      campaignThreatBudget: {
        stage: MID_THREAT_STAGE,
        budget: MID_THREAT_BUDGET
      },
      baseSeed: 992005
    });

    const heading = `Campaign Threat-Budget Mid (Stage ${MID_THREAT_STAGE} | ${MID_THREAT_BUDGET} pts / Radius-4 Arena)`;
    console.log('\n' + formatSquadSimulationReport(result, heading.toUpperCase()) + '\n');

    markdownSections.set('threat-budget-mid', formatSquadSimulationMarkdown(result, heading));

    expect(result.totalMatches).toBe(80);
    expect(result.teamAWins + result.teamBWins + result.timeouts).toBe(80);
  }, 180000);

  it(`runs 80 Campaign Threat-Budget Late matches (Stage ${LATE_THREAT_STAGE} | ${LATE_THREAT_BUDGET} pts) on a Radius-5 arena`, () => {
    const result = runSquadSimulation({
      matches: 80,
      maxTurnsPerMatch: 140,
      arenaRadius: 5,
      enableElevationTopography: true,
      campaignThreatBudget: {
        stage: LATE_THREAT_STAGE,
        budget: LATE_THREAT_BUDGET
      },
      baseSeed: 992008
    });

    const heading = `Campaign Threat-Budget Late (Stage ${LATE_THREAT_STAGE} | ${LATE_THREAT_BUDGET} pts / Radius-5 Arena)`;
    console.log('\n' + formatSquadSimulationReport(result, heading.toUpperCase()) + '\n');

    markdownSections.set('threat-budget-late', formatSquadSimulationMarkdown(result, heading));

    expect(result.totalMatches).toBe(80);
    expect(result.teamAWins + result.teamBWins + result.timeouts).toBe(80);
  }, 180000);

  afterAll(() => {
    const orderedKeys = [
      ...STAGE_BANDS.map((b) => b.id),
      'threat-budget-mid',
      'threat-budget-late'
    ];
    const sections = orderedKeys
      .map((key) => markdownSections.get(key))
      .filter((section): section is string => Boolean(section));
    if (sections.length === 0) return;

    const doc = [
      '# Natural-Tier Stage-Band & Campaign Threat-Budget Squad Benchmarks',
      '',
      `Generated from all authored classes up to **Tier ${HIGHEST_TIER}** at natural tier attributes and vitals (using tier-balanced snake drafting for stage bands, campaign \`assembleEnemySquad\` for threat-budget bouts, tactical squad deployment via \`placeSquadTactically\`, and elevation topography).`,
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
