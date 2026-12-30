import { describe, it, expect, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import {
  formatSquadSimulationMarkdown,
  formatSquadSimulationReport,
  runSquadSimulation
} from './squadSimulation';
import { getHighestAuthoredTier } from './simulation';

const PARITY_LEVEL = getHighestAuthoredTier();

describe(`Normalized Squad Combat Benchmarks (Level-${PARITY_LEVEL} Parity)`, () => {
  const markdownSections = new Map<string, string>();

  it(`runs 100 randomized Level-${PARITY_LEVEL} normalized 3v3 matches with full telemetry`, () => {
    const result = runSquadSimulation({
      matches: 100,
      maxTurnsPerMatch: 80,
      arenaRadius: 4,
      enableElevationTopography: true,
      normalizedLevel: PARITY_LEVEL,
      baseSeed: 991122
    });

    const report = formatSquadSimulationReport(
      result,
      `NORMALIZED SQUAD COMBAT BENCHMARK REPORT (Level ${PARITY_LEVEL} Parity / Archetype-Weighted Stats)`
    );
    console.log('\n' + report + '\n');

    markdownSections.set(
      'parity-3v3',
      formatSquadSimulationMarkdown(
        result,
        `Normalized 3v3 Squads (Level ${PARITY_LEVEL} Parity | Radius-4 Arena)`
      )
    );

    expect(result.totalMatches).toBe(100);
    expect(result.teamAWins + result.teamBWins + result.timeouts).toBe(100);
  }, 60000);

  it(`runs 60 randomized Level-${PARITY_LEVEL} normalized 6v6 matches on a Radius-5 arena with full telemetry`, () => {
    const result = runSquadSimulation({
      matches: 60,
      maxTurnsPerMatch: 140,
      arenaRadius: 5,
      squadSize: 6,
      enableElevationTopography: true,
      normalizedLevel: PARITY_LEVEL,
      baseSeed: 664422
    });

    const report = formatSquadSimulationReport(
      result,
      `NORMALIZED 6v6 SQUAD COMBAT BENCHMARK REPORT (Level ${PARITY_LEVEL} Parity / Radius-5 Arena)`
    );
    console.log('\n' + report + '\n');

    markdownSections.set(
      'parity-6v6',
      formatSquadSimulationMarkdown(
        result,
        `Normalized 6v6 Squads (Level ${PARITY_LEVEL} Parity | Radius-5 Arena)`
      )
    );

    expect(result.totalMatches).toBe(60);
    expect(result.teamAWins + result.teamBWins + result.timeouts).toBe(60);
  }, 120000);

  afterAll(() => {
    const sections = ['parity-3v3', 'parity-6v6']
      .map((key) => markdownSections.get(key))
      .filter((section): section is string => Boolean(section));
    if (sections.length === 0) return;

    const doc = [
      `# Normalized Squad Combat Benchmarks (Level ${PARITY_LEVEL} Parity)`,
      '',
      `All authored classes scaled up to **Level ${PARITY_LEVEL}** parity with archetype-weighted attributes and equal derived HP (with default resonant loadouts and elevation topography enabled).`,
      '',
      sections.join('\n\n---\n\n'),
      ''
    ].join('\n');

    const reportsDir = path.resolve(process.cwd(), 'docs', 'reports');
    if (!fs.existsSync(reportsDir)) {
      fs.mkdirSync(reportsDir, { recursive: true });
    }
    const reportPath = path.join(reportsDir, 'squad_normalized_benchmarks.md');
    fs.writeFileSync(reportPath, doc, 'utf-8');
    expect(fs.existsSync(reportPath)).toBe(true);
    expect(doc.length).toBeGreaterThan(200);
  });
});
