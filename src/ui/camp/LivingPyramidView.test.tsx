// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import { createCampaign } from '../../core/campaign/campaignFactory';
import { stagePyramidTriangle } from '../../core/campaign/transitions';
import { CLASS_CATALOG } from '../../data/classes';
import { POINTS_BY_ID } from '../pyramid/geometry';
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
  afterEach(() => {
    cleanup();
  });

  it('renders all 100 constellation triangles, all-Novice frontier summary, and omits unstaged filler recon', () => {
    const campaign = createCampaign({ seed: 42 });
    const { container } = render(
      <LivingPyramidView campaign={campaign} onStageTriangle={vi.fn()} />
    );
    const html = container.innerHTML;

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

    const { container, getByTestId } = render(
      <LivingPyramidView campaign={withProgress} onStageTriangle={vi.fn()} />
    );
    const html = container.innerHTML;

    expect(html).toContain('Kindled: 3 / 100');
    expect(html).toContain('Locked: 1 / 100');
    // Frontier includes unlocked warrior (+knight) plus player-cleared thief (+infiltrator) and wizard (+sorcerer); wizard is 3★ locked -> 5 open grounds
    expect(html).toContain('Open Reach: 5');
    // Territory lens renders clean gridlines (only 3★ sanctuary frame in lp-borders-layer, no dashed reach clutter)
    expect(html).not.toContain('pyramid-unlocked-pip-');
    expect(html).toContain('data-testid="lp-borders-layer"');
    expect(html).toContain('data-testid="pyramid-border-wizard" data-border-style="locked"');
    expect(html).not.toContain('stroke-dasharray="4.5 2.8"');
    expect(html).toContain('data-testid="pyramid-stars-warrior"');
    expect(html).toContain('data-testid="pyramid-stars-thief"');
    expect(html).toContain('data-testid="pyramid-stars-wizard"');
    expect(html).toContain('data-testid="pyramid-tile-wizard" data-tile-state="locked"');
    expect(html).toContain('data-testid="pyramid-staged-outline-knight"');

    // My Reach lens renders solid inset borders for unlocked classes and dashed inset borders for open non-unlocked grounds
    fireEvent.click(getByTestId('lp-lens-my-reach'));
    const htmlMyReach = container.innerHTML;
    expect(htmlMyReach).not.toContain('pyramid-unlocked-pip-');
    expect(htmlMyReach).toContain('data-testid="pyramid-tile-warrior"');
    expect(htmlMyReach).toContain('data-company-unlocked="true" data-border-style="solid"');
    expect(htmlMyReach).toContain('data-company-unlocked="false" data-border-style="dashed"');
    expect(htmlMyReach).toContain('data-testid="pyramid-border-warrior" data-border-style="solid"');
    expect(htmlMyReach).toContain('data-testid="pyramid-border-thief" data-border-style="dashed"');
    expect(htmlMyReach).toContain('stroke-dasharray="4.5 2.8"');
  });

  it('inspects a Beyond Reach triangle showing tier, recipe, 0★ Dormant, and touching prerequisite neighbor without Stage CTA', () => {
    const campaign = createCampaign({ seed: 101 });
    const { container, getByTestId } = render(
      <LivingPyramidView
        campaign={campaign}
        onStageTriangle={vi.fn()}
      />
    );
    fireEvent.click(getByTestId('pyramid-tile-knight'));
    const html = container.innerHTML;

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

    const { container, getByTestId } = render(
      <LivingPyramidView
        campaign={withRadiantWarrior}
        onStageTriangle={vi.fn()}
      />
    );
    fireEvent.click(getByTestId('pyramid-tile-warrior'));
    const htmlRadiant = container.innerHTML;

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

    const { container } = render(
      <LivingPyramidView campaign={completed} onStageTriangle={vi.fn()} />
    );
    const html = container.innerHTML;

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
    const { container, getByTestId, rerender } = render(
      <LivingPyramidView
        campaign={unstaged}
        onStageTriangle={vi.fn()}
      />
    );
    fireEvent.click(getByTestId('pyramid-tile-warrior'));
    const htmlOpen = container.innerHTML;
    expect(htmlOpen).toContain('data-testid="stage-trial-ground-btn"');
    expect(htmlOpen).toContain('Stage 1★ Trial Ground');
    expect(htmlOpen).toContain('1★ Kindled');
    expect(htmlOpen).not.toContain('data-testid="lp-staged-recon"');

    const staged = stagePyramidTriangle(unstaged, 'warrior');
    rerender(
      <LivingPyramidView
        campaign={staged}
        onStageTriangle={vi.fn()}
      />
    );
    const htmlStaged = container.innerHTML;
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
    rerender(
      <LivingPyramidView
        campaign={staged2Star}
        onStageTriangle={vi.fn()}
      />
    );
    const htmlStaged2 = container.innerHTML;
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

    const { container, getByTestId } = render(
      <LivingPyramidView
        campaign={withTerritoryAndIntents}
        onStageTriangle={vi.fn()}
      />
    );
    fireEvent.click(getByTestId('pyramid-tile-warrior'));
    const htmlLockedInspect = container.innerHTML;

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
    fireEvent.click(getByTestId('pyramid-tile-thief'));
    const htmlSingleIntent = container.innerHTML;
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

    // Territory lens (default) shows Staged Recon with Rival Face-Off callout and active Conjunction Decree goal
    const { container, getByTestId } = render(
      <LivingPyramidView campaign={staged} onStageTriangle={vi.fn()} />
    );
    const htmlTerritory = container.innerHTML;
    expect(htmlTerritory).toContain('data-testid="ls-decree-goal"');
    expect(htmlTerritory).toContain('First to 45 LP');
    expect(htmlTerritory).toContain('data-testid="lp-staged-recon"');
    expect(htmlTerritory).not.toContain('data-testid="lp-rival-scouting-card"');
    expect(htmlTerritory).toContain('data-testid="lp-recon-rival-intent-note"');
    expect(htmlTerritory).toContain('⚔ Rival Face-Off vs.');
    expect(htmlTerritory).toContain('Rival Squad (4)');
    expect(htmlTerritory).toContain(rival3.name);

    // My Reach lens keeps Staged Recon visible and updates SVG data-lens
    fireEvent.click(getByTestId('lp-lens-my-reach'));
    const htmlMyReach = container.innerHTML;
    expect(htmlMyReach).toContain('data-lens="my-reach"');
    expect(htmlMyReach).toContain('data-testid="lp-staged-recon"');
    expect(htmlMyReach).not.toContain('data-testid="lp-rival-scouting-card"');

    // Rival lens replaces Staged Recon with Compact Rival Scouting Card (never both stacked)
    fireEvent.click(getByTestId(`lp-lens-${rival1.id}`));
    const htmlRivalLens = container.innerHTML;
    expect(htmlRivalLens).toContain(`data-lens="${rival1.id}"`);
    expect(htmlRivalLens).toContain('data-testid="lp-rival-scouting-card"');
    expect(htmlRivalLens).not.toContain('data-testid="lp-staged-recon"');
    expect(htmlRivalLens).toContain(`data-testid="lp-scouting-company-name">${rival1.name}<`);
    expect(htmlRivalLens).toContain('data-testid="lp-scouting-active-squad"');
    expect(htmlRivalLens).toContain('data-testid="lp-scouting-reserves"');
    expect(htmlRivalLens).toContain('Bram Reserve');
    expect(htmlRivalLens).toContain('data-testid="lp-scouting-target-btn"');

    // Extract just the scouting card markup and ensure zero internal AI personality tags or hidden wishes leak
    const scoutingStart = htmlRivalLens.indexOf('data-testid="lp-rival-scouting-card"');
    const scoutingMarkup = htmlRivalLens.slice(scoutingStart);
    expect(scoutingMarkup).not.toMatch(/\b(TALL|BALANCED|WIDE|FORCE|FINESSE|FOCUS)\b/);
    expect(scoutingMarkup).not.toContain(rival1.companyWish.title);
    expect(scoutingMarkup).not.toContain(rival1.companyWish.summary);
  });

  it('applies unified Company lens fills, foreign-holder star pips, lit 3★ sanctuaries, and inset borders identically for My Reach and Rival lenses', () => {
    const raw = createCampaign({ seed: 505 });
    const [rival1, rival2, rival3] = raw.rivalCompanies;

    const playerWithWarrior = {
      ...raw.roster[0],
      progression: {
        ...raw.roster[0].progression,
        currentLevel: 1,
        constellation: ['warrior']
      }
    };
    const rival1WithWarrior = {
      ...rival1,
      roster: [
        {
          ...rival1.roster[0],
          progression: {
            ...rival1.roster[0].progression,
            currentLevel: 1,
            constellation: ['warrior']
          }
        },
        ...rival1.roster.slice(1)
      ]
    };

    const boardState = {
      ...raw,
      roster: [playerWithWarrior, ...raw.roster.slice(1)],
      rivalCompanies: [rival1WithWarrior, rival2, rival3],
      pyramidBoard: {
        stagedTriangleId: null,
        rivalIntents: [],
        tiles: {
          ...raw.pyramidBoard.tiles,
          warrior: { claims: [{ starRank: 1 as const, ownerId: 'player', round: 1 }] },
          thief: {
            claims: [
              { starRank: 1 as const, ownerId: rival1.id, round: 1 },
              { starRank: 2 as const, ownerId: rival1.id, round: 2 }
            ]
          },
          wizard: {
            claims: [
              { starRank: 1 as const, ownerId: 'player', round: 1 },
              { starRank: 2 as const, ownerId: 'player', round: 2 },
              { starRank: 3 as const, ownerId: 'player', round: 3 }
            ]
          },
          knight: {
            claims: [
              { starRank: 1 as const, ownerId: rival1.id, round: 1 },
              { starRank: 2 as const, ownerId: rival1.id, round: 2 },
              { starRank: 3 as const, ownerId: rival1.id, round: 3 }
            ]
          },
          warlock: { claims: [{ starRank: 1 as const, ownerId: rival2.id, round: 1 }] }
        }
      }
    };

    const extractTileMarkup = (html: string, id: string): string => {
      const marker = `data-testid="pyramid-tile-${id}"`;
      const start = html.indexOf(marker);
      expect(start).toBeGreaterThan(-1);
      const end = html.indexOf('</g>', start);
      return html.slice(start, end);
    };

    // 1. My Reach lens
    const { container, getByTestId } = render(
      <LivingPyramidView campaign={boardState} onStageTriangle={vi.fn()} />
    );
    fireEvent.click(getByTestId('lp-lens-my-reach'));
    const htmlMyReach = container.innerHTML;

    // Player's own 3★ sanctuary stays lit in gold sanctuary fill
    const myReachWizard = extractTileMarkup(htmlMyReach, 'wizard');
    expect(myReachWizard).toContain('fill="#fef3c7"');
    expect(myReachWizard).toContain('fill-opacity="0.92"');

    // Reachable rival-held thief uses player soft reach tint (not rival1 crimson fill) + rival1-colored ★★ pips
    const myReachThief = extractTileMarkup(htmlMyReach, 'thief');
    expect(myReachThief).toContain('fill="#f59e0b"');
    expect(myReachThief).toContain('fill-opacity="0.24"');
    expect(myReachThief).not.toContain(`fill="${rival1.bannerColor.primaryHex}"`);
    expect(myReachThief).toContain(`fill="${rival1.bannerColor.lightHex}"`);
    expect(myReachThief).toContain('data-foreign-holder="true"');

    // Out-of-reach rival2 warlock drops rival2 color to muted dark slate
    const myReachWarlock = extractTileMarkup(htmlMyReach, 'warlock');
    expect(myReachWarlock).toContain('fill="#1e293b"');
    expect(myReachWarlock).not.toContain(`fill="${rival2.bannerColor.darkHex}"`);

    // Inset border layer uses precomputed insetPointsStr for unlocked warrior (solid) & reachable thief (dashed)
    const warriorInset = POINTS_BY_ID.get('warrior')!.triangle.insetPointsStr;
    const thiefInset = POINTS_BY_ID.get('thief')!.triangle.insetPointsStr;
    expect(htmlMyReach).toContain(
      `points="${warriorInset}" fill="none" stroke="#fde68a" stroke-width="1.7" stroke-linejoin="round" data-testid="pyramid-border-warrior" data-border-style="solid"`
    );
    expect(htmlMyReach).toContain(
      `points="${thiefInset}" fill="none" stroke="#fde68a" stroke-opacity="0.88" stroke-width="1.45" stroke-dasharray="4.5 2.8" stroke-linejoin="round" data-testid="pyramid-border-thief" data-border-style="dashed"`
    );

    // 2. Rival1 lens applies identical unified Company lens rules in rival1's banner palette
    fireEvent.click(getByTestId(`lp-lens-${rival1.id}`));
    const htmlRival1 = container.innerHTML;

    // Rival1's own 3★ sanctuary (knight) stays lit in rival1's locked sanctuary fill
    const rival1Knight = extractTileMarkup(htmlRival1, 'knight');
    expect(rival1Knight).toContain(`fill="${rival1.bannerColor.lightHex}"`);
    expect(rival1Knight).toContain('fill-opacity="0.92"');

    // Player-held warrior (reachable & unlocked by rival1) uses rival1 soft reach tint + player gold ★ pip
    const rival1Warrior = extractTileMarkup(htmlRival1, 'warrior');
    expect(rival1Warrior).toContain(`fill="${rival1.bannerColor.primaryHex}"`);
    expect(rival1Warrior).toContain('fill-opacity="0.24"');
    expect(rival1Warrior).toContain('fill="#fef08a"');
    expect(rival1Warrior).toContain('data-foreign-holder="true"');

    // Out-of-reach rival2 warlock drops rival2 color to muted dark slate
    const rival1Warlock = extractTileMarkup(htmlRival1, 'warlock');
    expect(rival1Warlock).toContain('fill="#1e293b"');

    // Inset borders in rival1's banner palette: warrior solid (unlocked), wizard/infiltrator dashed (open reach)
    expect(htmlRival1).toContain(
      `points="${warriorInset}" fill="none" stroke="${rival1.bannerColor.lightHex}" stroke-width="1.7" stroke-linejoin="round" data-testid="pyramid-border-warrior" data-border-style="solid"`
    );
    expect(htmlRival1).toContain('data-testid="pyramid-border-infiltrator" data-border-style="dashed"');
  });

  it('renders a lens-aware legend tailored to Territory, My Reach, and Rival lenses', () => {
    const campaign = createCampaign({ seed: 606 });
    const [rival1] = campaign.rivalCompanies;

    const extractLegend = (html: string): string => {
      const start = html.indexOf('data-testid="lp-legend"');
      expect(start).toBeGreaterThan(-1);
      const end = html.indexOf('</div>', start);
      return html.slice(start, end);
    };

    const { container, getByTestId } = render(
      <LivingPyramidView campaign={campaign} onStageTriangle={vi.fn()} />
    );

    // Territory lens legend
    const territoryLegend = extractLegend(container.innerHTML);
    expect(territoryLegend).toContain('data-legend-mode="territory"');
    expect(territoryLegend).toContain('0★ Open');
    expect(territoryLegend).toContain('1★–2★ Claimed');
    expect(territoryLegend).toContain('3★ Locked');
    expect(territoryLegend).toContain('Staged');
    expect(territoryLegend).toContain('Rival Bout');
    expect(territoryLegend).not.toContain('Unlocked');
    expect(territoryLegend).not.toContain('Holder ★');

    const hexToRgb = (hex: string): string => {
      const clean = hex.replace('#', '');
      const r = parseInt(clean.slice(0, 2), 16);
      const g = parseInt(clean.slice(2, 4), 16);
      const b = parseInt(clean.slice(4, 6), 16);
      return `rgb(${r}, ${g}, ${b})`;
    };

    // My Reach lens legend (Player gold palette + Staged)
    fireEvent.click(getByTestId('lp-lens-my-reach'));
    const myReachLegend = extractLegend(container.innerHTML);
    expect(myReachLegend).toContain('data-legend-mode="company"');
    expect(myReachLegend).toContain('Owned');
    expect(myReachLegend).toContain('Open Reach');
    expect(myReachLegend).toContain('Unlocked');
    expect(myReachLegend).toContain('Holder ★');
    expect(myReachLegend).toContain('Staged');
    expect(myReachLegend).toContain(hexToRgb('#f59e0b'));
    expect(myReachLegend).not.toContain('Intent');

    // Rival lens legend (Rival banner palette + Intent)
    fireEvent.click(getByTestId(`lp-lens-${rival1.id}`));
    const rivalLegend = extractLegend(container.innerHTML);
    expect(rivalLegend).toContain('data-legend-mode="company"');
    expect(rivalLegend).toContain('Owned');
    expect(rivalLegend).toContain('Open Reach');
    expect(rivalLegend).toContain('Unlocked');
    expect(rivalLegend).toContain('Holder ★');
    expect(rivalLegend).toContain('Intent');
    expect(rivalLegend).toContain(hexToRgb(rival1.bannerColor.primaryHex));
    expect(rivalLegend).not.toContain('Staged');

    // Switching back to Territory restores Territory legend
    fireEvent.click(getByTestId('lp-lens-territory'));
    expect(extractLegend(container.innerHTML)).toContain('data-legend-mode="territory"');
  });

  it('renders Pyramid help trigger and pyramid-intro SpriteHintBanner when onOpenGuide is wired', () => {
    const campaign = createCampaign({ seed: 42 });
    const { container } = render(
      <LivingPyramidView
        campaign={campaign}
        onStageTriangle={vi.fn()}
        onOpenGuide={vi.fn()}
      />
    );
    const html = container.innerHTML;

    expect(html).toContain('data-testid="lp-help-btn"');
    expect(html).toContain('data-testid="sprite-hint-pyramid-intro"');
    expect(html).toContain('data-testid="sprite-hint-guide-pyramid-intro"');
  });
});
