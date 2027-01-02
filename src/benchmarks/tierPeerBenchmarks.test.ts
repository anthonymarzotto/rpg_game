import { describe, it, expect, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { runCombatSimulation, SimulationResult } from './simulation';
import { MATCHUP_CLASSES, ClassMatchupProfile } from './crossClassMatchups';

type TierClassInfo = Pick<ClassMatchupProfile, 'classId' | 'name' | 'tier' | 'benchmarkWildcardAbilityIds'>;

interface TierPeerMatchup {
  readonly a: TierClassInfo;
  readonly b: TierClassInfo;
  readonly res: SimulationResult;
}

interface TierPeerRankedRow {
  readonly id: string;
  readonly name: string;
  readonly winRate: number;
  readonly wins: number;
  readonly trials: number;
  readonly avgDmg: number;
  readonly avgTurns: number;
}

function groupClassesByTier(
  classes: readonly TierClassInfo[]
): readonly { tier: number; classes: readonly TierClassInfo[] }[] {
  const byTier = new Map<number, TierClassInfo[]>();
  for (const cls of classes) {
    const list = byTier.get(cls.tier) ?? [];
    list.push(cls);
    byTier.set(cls.tier, list);
  }
  return Array.from(byTier.entries())
    .sort(([a], [b]) => a - b)
    .map(([tier, tierClasses]) => ({ tier, classes: tierClasses }));
}

const AUTHORED_TIER_GROUPS = groupClassesByTier(MATCHUP_CLASSES);

function formatTopAbilitiesInline(usages: Readonly<Record<string, number>>): string {
  const entries = Object.entries(usages).sort(([aId, aCount], [bId, bCount]) => bCount - aCount || aId.localeCompare(bId));
  if (entries.length === 0) return 'None';
  return entries.map(([id, n]) => `\`${id}\` (${n})`).join(', ');
}

function formatTierPeerMarkdownSection(
  tier: number,
  trials: number,
  results: readonly TierPeerMatchup[],
  ranked: readonly TierPeerRankedRow[]
): string {
  const lines: string[] = [
    `## Tier ${tier} Peers (${ranked.length} Classes | ${trials} Trials / Pair)`,
    '',
    '### Overall Leaderboard',
    '',
    '| Rank | Class | Win Rate | Wins / Trials | Avg Dmg | Avg Turns / Trial |',
    '| :---: | :--- | :---: | :---: | :---: | :---: |'
  ];

  ranked.forEach((r, idx) => {
    lines.push(
      `| ${idx + 1} | **${r.name}** | **${r.winRate.toFixed(1)}%** | ${r.wins}/${r.trials} | ${r.avgDmg.toFixed(1)} | ${r.avgTurns.toFixed(1)} |`
    );
  });

  lines.push(
    '',
    '### Head-to-Head Matchups',
    '',
    '| Matchup | Record (A-B) | Timeouts | Avg Turns | Win Split | Top Abilities |',
    '| :--- | :---: | :---: | :---: | :---: | :--- |'
  );

  for (const { a, b, res } of results) {
    const cA = res.combatantA;
    const cB = res.combatantB;
    lines.push(
      `| **${a.name}** vs **${b.name}** | ${cA.wins}-${cB.wins} | ${res.timeouts} | ${res.avgTurnsPerTrial.toFixed(1)} | ${cA.winRatePercent.toFixed(1)}% / ${cB.winRatePercent.toFixed(1)}% | ${a.name}: ${formatTopAbilitiesInline(cA.abilityUsages)}; ${b.name}: ${formatTopAbilitiesInline(cB.abilityUsages)} |`
    );
  }

  return lines.join('\n');
}

function runTierBenchmarks(tierName: string, classes: readonly TierClassInfo[], trials = 25) {
  console.log(`\n================================================================================`);
  console.log(`BENCHMARK SUITE: ${tierName.toUpperCase()} (Trials per matchup: ${trials})`);
  console.log(`================================================================================\n`);

  const results: TierPeerMatchup[] = [];
  const classStats: Record<
    string,
    { name: string; wins: number; matches: number; totalTrials: number; totalDmg: number; totalTurns: number }
  > = {};

  for (const c of classes) {
    classStats[c.classId] = {
      name: c.name,
      wins: 0,
      matches: 0,
      totalTrials: 0,
      totalDmg: 0,
      totalTurns: 0
    };
  }

  // Run all unique pairs
  for (let i = 0; i < classes.length; i++) {
    for (let j = i + 1; j < classes.length; j++) {
      const clsA = classes[i];
      const clsB = classes[j];

      const res = runCombatSimulation({
        combatantA: {
          classId: clsA.classId,
          name: clsA.name,
          ...(clsA.benchmarkWildcardAbilityIds ? { wildcardAbilityIds: clsA.benchmarkWildcardAbilityIds } : {})
        },
        combatantB: {
          classId: clsB.classId,
          name: clsB.name,
          ...(clsB.benchmarkWildcardAbilityIds ? { wildcardAbilityIds: clsB.benchmarkWildcardAbilityIds } : {})
        },
        trials,
        maxTurnsPerTrial: 80,
        alternateFactions: true,
        baseSeed: 54321 + i * 100 + j * 10
      });

      results.push({ a: clsA, b: clsB, res });

      classStats[clsA.classId].wins += res.combatantA.wins;
      classStats[clsA.classId].totalTrials += trials;
      classStats[clsA.classId].totalDmg += res.combatantA.totalDamageDealt;
      classStats[clsA.classId].totalTurns += res.combatantA.totalTurns;

      classStats[clsB.classId].wins += res.combatantB.wins;
      classStats[clsB.classId].totalTrials += trials;
      classStats[clsB.classId].totalDmg += res.combatantB.totalDamageDealt;
      classStats[clsB.classId].totalTurns += res.combatantB.totalTurns;
    }
  }

  // Print Matchup Matrix / Table
  console.log(`--- MATCHUP RESULTS ---`);
  for (const { a, b, res } of results) {
    const cA = res.combatantA;
    const cB = res.combatantB;
    console.log(
      `${a.name.padEnd(14)} vs ${b.name.padEnd(14)} | ${cA.wins.toString().padStart(2)} - ${cB.wins
        .toString()
        .padStart(2)} (Timeouts: ${res.timeouts}) | Avg Turns: ${res.avgTurnsPerTrial.toFixed(
        1
      )} | Win Rate: ${cA.name} ${(cA.winRatePercent).toFixed(1)}% vs ${cB.name} ${(cB.winRatePercent).toFixed(1)}%`
    );
    const formatAbilities = (usages: Readonly<Record<string, number>>) =>
      Object.entries(usages)
        .sort((x, y) => y[1] - x[1])
        .map(([id, n]) => `${id}: ${n}`)
        .join(', ');
    console.log(`   ${a.name} abilities: ${formatAbilities(cA.abilityUsages)}`);
    console.log(`   ${b.name} abilities: ${formatAbilities(cB.abilityUsages)}`);
  }

  console.log(`\n--- ${tierName.toUpperCase()} OVERALL LEADERBOARD ---`);
  const ranked: TierPeerRankedRow[] = Object.entries(classStats)
    .map(([id, s]) => ({
      id,
      name: s.name,
      winRate: s.totalTrials > 0 ? (s.wins / s.totalTrials) * 100 : 0,
      wins: s.wins,
      trials: s.totalTrials,
      avgDmg: s.totalTrials > 0 ? s.totalDmg / s.totalTrials : 0,
      avgTurns: s.totalTrials > 0 ? s.totalTurns / s.totalTrials : 0
    }))
    .sort((x, y) => y.winRate - x.winRate || x.name.localeCompare(y.name));

  for (const r of ranked) {
    console.log(
      `${r.name.padEnd(14)} | Win Rate: ${r.winRate.toFixed(1)}% (${r.wins}/${
        r.trials
      }) | Avg Dmg: ${r.avgDmg.toFixed(1)} | Avg Turns/Trial: ${r.avgTurns.toFixed(1)}`
    );
  }
  console.log(`\n`);

  return { results, ranked };
}

describe('Tier Peer Benchmarks', () => {
  const markdownSections = new Map<number, string>();

  for (const { tier, classes } of AUTHORED_TIER_GROUPS) {
    if (classes.length < 2) {
      it(`awaits a second Tier ${tier} peer before running peer duels (authored: ${classes.map((c) => c.name).join(', ')})`, () => {
        console.log(
          `\n[Tier ${tier} Peer Benchmark] Skipping 1v1 peer duels — only 1 authored class so far (${classes.map((c) => c.name).join(', ')}).\n`
        );
        markdownSections.set(
          tier,
          [
            `## Tier ${tier} Peers (${classes.length} Class)`,
            '',
            `_Awaiting a second authored Tier ${tier} class before running peer duels (currently authored: **${classes.map((c) => c.name).join(', ')}**)._`
          ].join('\n')
        );
        expect(classes.length).toBe(1);
      });
      continue;
    }

    it(`runs 25 trials for Tier ${tier} peers (${classes.length} classes)`, () => {
      const { results, ranked } = runTierBenchmarks(`Tier ${tier}`, classes, 25);
      markdownSections.set(tier, formatTierPeerMarkdownSection(tier, 25, results, ranked));
      expect(results.length).toBe((classes.length * (classes.length - 1)) / 2);
    }, 60000);
  }

  afterAll(() => {
    const sections = AUTHORED_TIER_GROUPS.map(({ tier }) => markdownSections.get(tier)).filter(
      (section): section is string => Boolean(section)
    );
    if (sections.length === 0) return;

    const doc = [
      '# Same-Tier 1v1 Peer Balance Benchmarks',
      '',
      'Intra-tier 1v1 round-robin benchmarks at each class\'s natural tier attributes and vitals (derived dynamically from `CLASS_PACKAGES`).',
      '',
      sections.join('\n\n---\n\n'),
      ''
    ].join('\n');

    const reportsDir = path.resolve(process.cwd(), 'docs', 'reports');
    if (!fs.existsSync(reportsDir)) {
      fs.mkdirSync(reportsDir, { recursive: true });
    }
    const reportPath = path.join(reportsDir, 'tier_peer_benchmarks.md');
    fs.writeFileSync(reportPath, doc, 'utf-8');
    expect(fs.existsSync(reportPath)).toBe(true);
    expect(doc.length).toBeGreaterThan(200);
  });
});
