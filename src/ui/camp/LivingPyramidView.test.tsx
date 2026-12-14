import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createCampaign } from '../../core/campaign/campaignFactory';
import { stagePyramidTriangle } from '../../core/campaign/transitions';
import { CLASS_CATALOG } from '../../data/classes';
import {
  LivingPyramidView,
  formatClaimOwnerLabel,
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
        rivalIntents: [],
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
        rivalIntents: [],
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
    expect(htmlRadiant).toContain('Round 1');
    expect(htmlRadiant).toContain(withRadiantWarrior.rivalCompanies[0].name);
    expect(htmlRadiant).toContain('Round 4');
    expect(htmlRadiant).toContain('data-testid="lp-inspector-next-challenge"');
    expect(htmlRadiant).toContain('3★ Ascendant');
    expect(htmlRadiant).toContain('+30% Enemy Threat · Locks Sanctuary');
    expect(htmlRadiant).toContain('Stage 3★ Ascendant Ground');
    expect(htmlRadiant).toContain('data-testid="league-standings-strip"');
    expect(htmlRadiant).toContain('data-expand-mode="overlay"');
    expect(formatClaimOwnerLabel('rival-1', withRadiantWarrior.rivalCompanies)).toBe(
      withRadiantWarrior.rivalCompanies[0].name
    );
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
        rivalIntents: [],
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
    const raw = createCampaign({ seed: 202 });
    const unstaged = {
      ...raw,
      pyramidBoard: { ...raw.pyramidBoard, rivalIntents: [] }
    };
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
    expect(htmlStaged).toContain('Staged (1★) for Round 1');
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
    expect(htmlStaged2).toContain('Staged (2★) for Round 3');
    expect(htmlStaged2).toContain('Staged · 2★ Radiant · Round 3');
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
    expect(formatStageButtonLabel(2, true)).toBe('⚔ Stage 2★ Rival Face-Off');
  });

  it('renders company-colored Territory tiles, single-rival Intent Banners, and 2-rival lockout indicators', () => {
    const base = createCampaign({ seed: 303 });
    const [rival1, rival2, rival3] = base.rivalCompanies;

    const withTerritoryAndIntents = {
      ...base,
      pyramidBoard: {
        ...base.pyramidBoard,
        tiles: {
          ...base.pyramidBoard.tiles,
          warrior: { claims: [{ starRank: 1 as const, ownerId: 'player', round: 1 }] },
          thief: {
            claims: [
              { starRank: 1 as const, ownerId: rival1.id, round: 1 },
              { starRank: 2 as const, ownerId: rival1.id, round: 2 }
            ]
          },
          wizard: {
            claims: [
              { starRank: 1 as const, ownerId: rival2.id, round: 1 },
              { starRank: 2 as const, ownerId: rival2.id, round: 2 },
              { starRank: 3 as const, ownerId: rival2.id, round: 3 }
            ]
          }
        },
        rivalIntents: [
          { rivalId: rival1.id, triangleId: 'warrior' },
          { rivalId: rival2.id, triangleId: 'warrior' },
          { rivalId: rival3.id, triangleId: 'thief' }
        ]
      }
    };

    const htmlLockedInspect = renderToStaticMarkup(
      <LivingPyramidView
        campaign={withTerritoryAndIntents}
        onStageTriangle={vi.fn()}
        initialPinnedClassId="warrior"
      />
    );

    // Default lens is Territory
    expect(htmlLockedInspect).toContain('data-lens="territory"');
    expect(htmlLockedInspect).toContain('data-testid="lp-lens-territory"');
    expect(htmlLockedInspect).toContain('aria-pressed="true" data-testid="lp-lens-territory"');

    // Territory owner fills reflect rival banner palettes (2★ primaryHex for rival1, 3★ lightHex for rival2)
    expect(htmlLockedInspect).toContain(`fill="${rival1.bannerColor.primaryHex}"`);
    expect(htmlLockedInspect).toContain(`fill="${rival2.bannerColor.lightHex}"`);

    // 2-rival lockout on warrior & single-rival banner on thief
    expect(htmlLockedInspect).toContain('data-testid="pyramid-rival-lockout-warrior"');
    expect(htmlLockedInspect).toContain(`data-rival-pair="${rival1.id},${rival2.id}"`);
    expect(htmlLockedInspect).toContain('data-testid="pyramid-intent-banner-thief"');
    expect(htmlLockedInspect).toContain(`data-rival-id="${rival3.id}"`);
    expect(htmlLockedInspect).toContain('data-rival-locked="true"');

    // Node Inspector displays Rival Bout lockout and omits enabled stage button
    expect(htmlLockedInspect).toContain('data-testid="lp-inspector-rival-lockout"');
    expect(htmlLockedInspect).toContain(`Rival Bout: ${rival1.name} vs. ${rival2.name}`);
    expect(htmlLockedInspect).not.toContain('data-testid="stage-trial-ground-btn"');

    // Inspecting single-rival tile shows clickable intent chip AND frames equal-cap Rival Face-Off stakes
    const htmlSingleIntent = renderToStaticMarkup(
      <LivingPyramidView
        campaign={withTerritoryAndIntents}
        onStageTriangle={vi.fn()}
        initialPinnedClassId="thief"
      />
    );
    expect(htmlSingleIntent).toContain('data-testid="lp-inspector-rival-intent"');
    expect(htmlSingleIntent).toContain(`data-testid="lp-intent-jump-${rival3.id}"`);
    expect(htmlSingleIntent).toContain(rival3.name);
    expect(htmlSingleIntent).toContain('data-testid="lp-inspector-faceoff-stakes"');
    expect(htmlSingleIntent).toContain(`Equal-cap vs. ${rival3.name}`);
    expect(htmlSingleIntent).toContain('Locks Sanctuary');
    expect(htmlSingleIntent).not.toContain('+30% Enemy Threat');
    expect(htmlSingleIntent).toContain('⚔ Stage 3★ Rival Face-Off');
    expect(htmlSingleIntent).toContain('data-testid="stage-trial-ground-btn"');
  });

  it('switches to My Reach and Rival lenses cleanly and renders mutually exclusive Rival Scouting Card without internal AI tags', () => {
    const raw = createCampaign({ seed: 404 });
    const [rival1, rival2, rival3] = raw.rivalCompanies;

    // Add a reserve unit to rival1 so both Active Squad and Reserves are exercised
    const extraReserve = { ...rival1.roster[0], id: 'rival-1-reserve-99', name: 'Bram Reserve' };
    const rival1WithReserve = {
      ...rival1,
      roster: [...rival1.roster, extraReserve]
    };

    const uncontested = {
      ...raw,
      rivalCompanies: [rival1WithReserve, rival2, rival3],
      pyramidBoard: {
        ...raw.pyramidBoard,
        rivalIntents: [
          { rivalId: rival1.id, triangleId: 'warrior' },
          { rivalId: rival2.id, triangleId: 'thief' },
          { rivalId: rival3.id, triangleId: 'wizard' }
        ]
      }
    };

    const staged = stagePyramidTriangle(uncontested, 'wizard');

    // Territory lens shows Staged Recon with Rival Face-Off callout and active Conjunction Decree goal
    const htmlTerritory = renderToStaticMarkup(
      <LivingPyramidView campaign={staged} onStageTriangle={vi.fn()} initialLens="territory" />
    );
    expect(htmlTerritory).toContain('data-testid="ls-decree-goal"');
    expect(htmlTerritory).toContain('First to 45 LP');
    expect(htmlTerritory).toContain('data-testid="lp-staged-recon"');
    expect(htmlTerritory).not.toContain('data-testid="lp-rival-scouting-card"');
    expect(htmlTerritory).toContain('data-testid="lp-recon-rival-intent-note"');
    expect(htmlTerritory).toContain('⚔ Rival Face-Off vs.');
    expect(htmlTerritory).toContain('Rival Squad (4)');
    expect(htmlTerritory).toContain(rival3.name);

    // My Reach lens keeps Staged Recon visible and updates SVG data-lens
    const htmlMyReach = renderToStaticMarkup(
      <LivingPyramidView campaign={staged} onStageTriangle={vi.fn()} initialLens="my-reach" />
    );
    expect(htmlMyReach).toContain('data-lens="my-reach"');
    expect(htmlMyReach).toContain('data-testid="lp-staged-recon"');
    expect(htmlMyReach).not.toContain('data-testid="lp-rival-scouting-card"');

    // Rival lens replaces Staged Recon with Compact Rival Scouting Card (never both stacked)
    const htmlRivalLens = renderToStaticMarkup(
      <LivingPyramidView campaign={staged} onStageTriangle={vi.fn()} initialLens={rival1.id} />
    );
    expect(htmlRivalLens).toContain(`data-lens="${rival1.id}"`);
    expect(htmlRivalLens).toContain('data-testid="lp-rival-scouting-card"');
    expect(htmlRivalLens).not.toContain('data-testid="lp-staged-recon"');
    expect(htmlRivalLens).toContain(`data-testid="lp-scouting-company-name">${rival1.name}<`);
    expect(htmlRivalLens).toContain('data-testid="lp-scouting-active-squad"');
    expect(htmlRivalLens).toContain('data-testid="lp-scouting-reserves"');
    expect(htmlRivalLens).toContain('Bram Reserve');
    expect(htmlRivalLens).toContain('data-testid="lp-scouting-target-btn"');

    // Extract just the scouting card markup and ensure zero internal AI personality tags leak
    const scoutingStart = htmlRivalLens.indexOf('data-testid="lp-rival-scouting-card"');
    const scoutingMarkup = htmlRivalLens.slice(scoutingStart);
    expect(scoutingMarkup).not.toMatch(/\b(TALL|BALANCED|WIDE|FORCE|FINESSE|FOCUS)\b/);
  });
});
