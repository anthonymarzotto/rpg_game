import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createCampaign } from '../../core/campaign/campaignFactory';
import { stagePyramidTriangle } from '../../core/campaign/transitions';
import { CLASS_CATALOG } from '../../data/classes';
import {
  LivingPyramidView,
  formatStarRankLabel,
  formatChallengeStarRankLabel,
  formatChallengeEscalationNote,
  formatStageButtonLabel,
  resolveInspectedClassId
} from './LivingPyramidView';

describe('LivingPyramidView', () => {
  it('renders all 100 constellation triangles, all-Novice frontier summary, and omits unstaged filler recon', () => {
    const campaign = createCampaign({ seed: 42 });
    const html = renderToStaticMarkup(
      <LivingPyramidView campaign={campaign} onStageTriangle={vi.fn()} />
    );

    // All 100 tiles rendered
    expect(html).toContain('data-testid="living-pyramid-svg"');
    for (const cls of CLASS_CATALOG) {
      expect(html).toContain(`data-testid="pyramid-tile-${cls.id}"`);
    }

    // Summary metrics for fresh board
    expect(html).toContain('Kindled: 0 / 100');
    expect(html).toContain('Locked: 0 / 100');
    expect(html).toContain('Open Reach: 3');
    expect(html).not.toContain('data-testid="lp-all-locked-badge"');

    // Corners are Open, interior tiles are Beyond Reach
    expect(html).toContain('data-testid="pyramid-tile-warrior" data-tile-state="open"');
    expect(html).toContain('data-testid="pyramid-tile-thief" data-tile-state="open"');
    expect(html).toContain('data-testid="pyramid-tile-wizard" data-tile-state="open"');
    expect(html).toContain('data-testid="pyramid-tile-knight" data-tile-state="beyond-reach"');

    // No Staged Recon panel or filler explanation text when unstaged
    expect(html).not.toContain('data-testid="lp-staged-recon"');
    expect(html).not.toContain('First-Clear');
    expect(html).not.toContain('First Clear');
  });

  it('renders mixed Star Ranks (1★, 2★, 3★ Locked), company-unlocked pips, and staged outline', () => {
    const base = createCampaign({ seed: 77 });
    const heroWithWarrior = {
      ...base.roster[0],
      progression: {
        ...base.roster[0].progression,
        currentLevel: 1,
        constellation: ['warrior']
      }
    };
    const withProgress = {
      ...base,
      roster: [heroWithWarrior, ...base.roster.slice(1)],
      pyramidBoard: {
        stagedTriangleId: 'knight',
        tiles: {
          ...base.pyramidBoard.tiles,
          warrior: { claims: [{ starRank: 1 as const, ownerId: 'player', round: 1 }] },
          thief: {
            claims: [
              { starRank: 1 as const, ownerId: 'player', round: 1 },
              { starRank: 2 as const, ownerId: 'player', round: 2 }
            ]
          },
          wizard: {
            claims: [
              { starRank: 1 as const, ownerId: 'player', round: 1 },
              { starRank: 2 as const, ownerId: 'rival-1', round: 2 },
              { starRank: 3 as const, ownerId: 'player', round: 3 }
            ]
          }
        }
      }
    };

    const html = renderToStaticMarkup(
      <LivingPyramidView campaign={withProgress} onStageTriangle={vi.fn()} />
    );

    expect(html).toContain('Kindled: 3 / 100');
    expect(html).toContain('Locked: 1 / 100');
    // Frontier includes unlocked warrior (+knight) plus player-cleared thief (+infiltrator) and wizard (+sorcerer); wizard is 3★ locked -> 5 open grounds
    expect(html).toContain('Open Reach: 5');
    // Unlocked classes use a crisp solid border without a competing dot; open non-unlocked use dashed border
    expect(html).not.toContain('pyramid-unlocked-pip-');
    expect(html).toContain('data-testid="pyramid-tile-warrior"');
    expect(html).toContain('data-company-unlocked="true" data-border-style="solid"');
    expect(html).toContain('data-company-unlocked="false" data-border-style="dashed"');
    expect(html).toContain('stroke-dasharray="4.5 2.8"');
    expect(html).toContain('data-testid="pyramid-stars-warrior"');
    expect(html).toContain('data-testid="pyramid-stars-thief"');
    expect(html).toContain('data-testid="pyramid-stars-wizard"');
    expect(html).toContain('data-testid="pyramid-tile-wizard" data-tile-state="locked"');
    expect(html).toContain('data-testid="pyramid-staged-outline-knight"');
  });

  it('inspects a Beyond Reach triangle showing tier, recipe, 0★ Dormant, and touching prerequisite neighbor without Stage CTA', () => {
    const campaign = createCampaign({ seed: 101 });
    const html = renderToStaticMarkup(
      <LivingPyramidView
        campaign={campaign}
        onStageTriangle={vi.fn()}
        initialPinnedClassId="knight"
      />
    );

    expect(html).toContain('data-testid="lp-inspector-class-name">Knight<');
    expect(html).toContain('Tier 2');
    expect(html).toContain('Force 2');
    expect(html).toContain('Finesse 0');
    expect(html).toContain('Focus 0');
    expect(html).toContain('0★ Dormant');
    expect(html).toContain('Beyond Reach');
    expect(html).toContain('Unlock or claim adjacent: Warrior');
    expect(html).not.toContain('data-testid="stage-trial-ground-btn"');
    expect(html).not.toContain('First-Clear');
  });

  it('displays chronological claim history and escalated 2★/3★ challenge previews in the Node Inspector', () => {
    const base = createCampaign({ seed: 111 });
    const withRadiantWarrior = {
      ...base,
      stage: 5,
      pyramidBoard: {
        ...base.pyramidBoard,
        tiles: {
          ...base.pyramidBoard.tiles,
          warrior: {
            claims: [
              { starRank: 1 as const, ownerId: 'player', round: 1 },
              { starRank: 2 as const, ownerId: 'rival-1', round: 4 }
            ]
          }
        }
      }
    };

    const htmlRadiant = renderToStaticMarkup(
      <LivingPyramidView
        campaign={withRadiantWarrior}
        onStageTriangle={vi.fn()}
        initialPinnedClassId="warrior"
      />
    );

    expect(htmlRadiant).toContain('2★ Radiant');
    expect(htmlRadiant).toContain('data-testid="lp-inspector-claim-history"');
    expect(htmlRadiant).toContain('data-testid="lp-claim-row-1"');
    expect(htmlRadiant).toContain('data-testid="lp-claim-row-2"');
    expect(htmlRadiant).toContain('Your Company');
    expect(htmlRadiant).toContain('Trial 1');
    expect(htmlRadiant).toContain('rival-1');
    expect(htmlRadiant).toContain('Trial 4');
    expect(htmlRadiant).toContain('data-testid="lp-inspector-next-challenge"');
    expect(htmlRadiant).toContain('3★ Ascendant');
    expect(htmlRadiant).toContain('+30% Enemy Threat · Locks Sanctuary');
    expect(htmlRadiant).toContain('Stage 3★ Ascendant Ground');
  });

  it('displays all-sanctuaries-locked completion indicator when all 100 triangles reach 3★', () => {
    const base = createCampaign({ seed: 121 });
    const lockedTiles = Object.fromEntries(
      CLASS_CATALOG.map((cls) => [
        cls.id,
        {
          claims: [
            { starRank: 1 as const, ownerId: 'player', round: 1 },
            { starRank: 2 as const, ownerId: 'player', round: 2 },
            { starRank: 3 as const, ownerId: 'player', round: 3 }
          ]
        }
      ])
    );
    const completed = {
      ...base,
      pyramidBoard: {
        stagedTriangleId: null,
        tiles: lockedTiles
      }
    };

    const html = renderToStaticMarkup(
      <LivingPyramidView campaign={completed} onStageTriangle={vi.fn()} />
    );

    expect(html).toContain('Kindled: 100 / 100');
    expect(html).toContain('Locked: 100 / 100');
    expect(html).toContain('Open Reach: 0');
    expect(html).toContain('data-testid="lp-all-locked-badge"');
    expect(html).toContain('All 100 Sanctuaries Locked');
  });

  it('inspects an open triangle with Stage Trial Ground button and displays Staged Recon once staged', () => {
    const unstaged = createCampaign({ seed: 202 });
    const htmlOpen = renderToStaticMarkup(
      <LivingPyramidView
        campaign={unstaged}
        onStageTriangle={vi.fn()}
        initialPinnedClassId="warrior"
      />
    );
    expect(htmlOpen).toContain('data-testid="stage-trial-ground-btn"');
    expect(htmlOpen).toContain('Stage 1★ Trial Ground');
    expect(htmlOpen).toContain('1★ Kindled');
    expect(htmlOpen).not.toContain('data-testid="lp-staged-recon"');

    const staged = stagePyramidTriangle(unstaged, 'warrior');
    const htmlStaged = renderToStaticMarkup(
      <LivingPyramidView
        campaign={staged}
        onStageTriangle={vi.fn()}
        initialPinnedClassId="warrior"
      />
    );
    expect(htmlStaged).toContain('Staged (1★) for Trial 1');
    expect(htmlStaged).toContain('data-testid="lp-staged-recon"');
    expect(htmlStaged).toContain('data-testid="lp-recon-star-rank"');
    expect(htmlStaged).toContain('1★ Kindled');
    expect(htmlStaged).toContain('data-testid="lp-recon-ground-name">Warrior<');
    expect(htmlStaged).toContain('data-testid="lp-recon-budget"');
    const enemies = staged.currentEncounter!.units.filter((u) => u.unit.faction === 'ENEMY');
    expect(enemies.length).toBeGreaterThan(0);
    for (const enemy of enemies) {
      expect(htmlStaged).toContain(`data-testid="enemy-intel-${enemy.unit.id}"`);
    }

    // Staging an already-1★ tile shows 2★ Radiant badge in Staged Recon
    const kindled = {
      ...unstaged,
      stage: 3,
      pyramidBoard: {
        ...unstaged.pyramidBoard,
        tiles: {
          ...unstaged.pyramidBoard.tiles,
          warrior: { claims: [{ starRank: 1 as const, ownerId: 'player', round: 1 }] }
        }
      }
    };
    const staged2Star = stagePyramidTriangle(kindled, 'warrior');
    const htmlStaged2 = renderToStaticMarkup(
      <LivingPyramidView
        campaign={staged2Star}
        onStageTriangle={vi.fn()}
        initialPinnedClassId="warrior"
      />
    );
    expect(htmlStaged2).toContain('Staged (2★) for Trial 3');
    expect(htmlStaged2).toContain('Staged · 2★ Radiant · Trial 3');
  });

  it('resolves hover preview precedence over pinned and staged triangles, and formats Star Rank labels', () => {
    expect(resolveInspectedClassId('wizard', 'thief', 'warrior')).toBe('wizard');
    expect(resolveInspectedClassId(null, 'thief', 'warrior')).toBe('thief');
    expect(resolveInspectedClassId(null, null, 'warrior')).toBe('warrior');
    expect(resolveInspectedClassId(null, null, null)).toBeNull();

    expect(formatStarRankLabel(0)).toBe('0★ Dormant');
    expect(formatStarRankLabel(1)).toBe('1★ Kindled');
    expect(formatStarRankLabel(2)).toBe('2★ Radiant');
    expect(formatStarRankLabel(3)).toBe('3★ Ascendant Sanctuary');

    expect(formatChallengeStarRankLabel(1)).toBe('1★ Kindled');
    expect(formatChallengeStarRankLabel(2)).toBe('2★ Radiant');
    expect(formatChallengeStarRankLabel(3)).toBe('3★ Ascendant');
    expect(formatChallengeEscalationNote(2)).toBe('+15% Enemy Threat');
    expect(formatChallengeEscalationNote(3)).toBe('+30% Enemy Threat · Locks Sanctuary');
    expect(formatStageButtonLabel(1)).toBe('✦ Stage 1★ Trial Ground');
    expect(formatStageButtonLabel(2)).toBe('✦ Stage 2★ Radiant Ground');
    expect(formatStageButtonLabel(3)).toBe('✦ Stage 3★ Ascendant Ground');
  });
});
