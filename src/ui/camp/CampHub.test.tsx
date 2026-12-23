// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import { CampHub } from './CampHub';
import { createCampaign } from '../../core/campaign/campaignFactory';
import { CampaignState } from '../../core/campaign/types';
import * as environment from '../common/environment';
import {
  setCampActiveSquad,
  recruitNovice,
  allocateCampArchetypePoint,
  stagePyramidTriangle
} from '../../core/campaign/transitions';

describe('CampHub Integration Test Suite', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders full-width Campfire view with twin-view header, unstaged prompt, and no War Room sidebar', () => {
    const campaign = createCampaign({ seed: 42, name: 'Iron Vanguard' });
    const onDeploySquad = vi.fn();
    const onUpdateCampaign = vi.fn();
    const onExitToTitle = vi.fn();

    const { container, getByTestId } = render(
      <CampHub
        campaign={campaign}
        onDeploySquad={onDeploySquad}
        onUpdateCampaign={onUpdateCampaign}
        onExitToTitle={onExitToTitle}
      />
    );
    const html = container.innerHTML;

    // Persistent Header elements & connected workspace tab rail
    expect(html).toContain('THE NEXUS');
    expect(html).toContain('data-testid="camp-tab-rail"');
    expect(html).toContain('data-testid="camp-view-switcher"');
    expect(html).toContain('data-testid="camp-tab-camp"');
    expect(html).toContain('data-testid="camp-tab-pyramid"');
    expect(html).toContain('data-testid="camp-pyramid-attention-dot"');
    expect(html).toContain('Round 1');
    expect(html).toContain('data-testid="camp-league-rank-pill"');
    expect(html).toMatch(/class="camp-rank-num">#[1-4]</);
    expect(html).toContain('0 / 45 LP');
    expect(html).not.toContain('data-testid="camp-standings-overlay"');
    expect(html).toContain('Triumphs: 0');
    expect(html).toContain('Yields: 0');
    expect(html).toContain('data-testid="camp-codex-btn"');
    expect(html).not.toContain('data-testid="astral-codex-overlay"');
    expect(html).toContain('data-testid="camp-exit-title-btn"');

    // No redundant second Pyramid target button; single disabled ENTER BOUT & no recon trigger/popover when unstaged
    expect(html).not.toContain('data-testid="camp-staged-target-btn"');
    expect(html).not.toContain('data-testid="camp-enter-bout-target"');
    expect(html).not.toContain('data-testid="camp-recon-trigger-btn"');
    expect(html).not.toContain('data-testid="camp-recon-popover"');
    expect(html).toContain('ENTER BOUT');
    expect((getByTestId('deploy-squad-btn') as HTMLButtonElement).disabled).toBe(true);
    expect(html).toContain('Select a Trial Ground on the Living Pyramid before entering the bout.');

    // No legacy War Room or Re-roll button on Campfire
    expect(html).not.toContain('expedition-war-room');
    expect(html).not.toContain('reroll-trial-btn');

    // Full-width Campfire: Nexus Hearth, Staging Dais, Campfire Commons
    expect(html).toContain('data-testid="camp-campfire-view"');
    expect(html).toContain('data-testid="nexus-hearth"');
    expect(html).toContain('data-testid="nexus-hearth-campfire"');
    expect(html).toContain('data-testid="hearth-cosmic-sprite"');
    expect(html).toContain('The Staging Dais');
    expect(html).toContain('40 / 40 Pts (4 Staged)');
    for (const unit of campaign.roster) {
      expect(html).toContain(unit.name);
    }
    expect(html).toContain('Campfire Commons');
    expect(html).toContain('+ Welcome Novice');

    // Progression drawer is closed initially
    expect(html).not.toContain('Hero Progression:');
  });

  it('switches to full-page Living Pyramid view while unmounting NexusHearth and keeping persistent header', () => {
    const campaign = stagePyramidTriangle(createCampaign({ seed: 55 }), 'warrior');

    const { container, getByTestId } = render(
      <CampHub
        campaign={campaign}
        onDeploySquad={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );
    fireEvent.click(getByTestId('camp-tab-pyramid'));
    const html = container.innerHTML;

    // Connected tab rail stays mounted with staged ground in ENTER BOUT; recon cap slides collapsed & no popover on Pyramid
    expect(html).toContain('data-testid="camp-view-switcher"');
    expect(html).toContain('data-testid="camp-enter-bout-target">Warrior<');
    expect(html).not.toContain('data-testid="camp-pyramid-attention-dot"');
    expect(html).toContain('data-testid="camp-recon-trigger-wrap" data-expanded="false"');
    expect(html).not.toContain('data-testid="camp-recon-popover"');
    expect((getByTestId('deploy-squad-btn') as HTMLButtonElement).disabled).toBe(false);

    // Living Pyramid view replaces Campfire (NexusHearth unmounted)
    expect(html).toContain('data-testid="living-pyramid-view"');
    expect(html).toContain('data-testid="living-pyramid-svg"');
    expect(html).toContain('data-testid="lp-staged-recon"');
    expect(html).not.toContain('data-testid="nexus-hearth"');
    expect(html).not.toContain('data-testid="camp-campfire-view"');
  });

  it('handles novice recruitment by expanding roster and displaying new unit in reserve', () => {
    let campaign = createCampaign({ seed: 77 });
    expect(campaign.roster).toHaveLength(4);
    expect(campaign.activeSquadIds).toHaveLength(4);

    campaign = recruitNovice(campaign, { rng: () => 0.5 });
    expect(campaign.roster).toHaveLength(5);
    expect(campaign.activeSquadIds).toHaveLength(4);

    const reserveHero = campaign.roster.find((u) => !campaign.activeSquadIds.includes(u.id));
    expect(reserveHero).toBeDefined();

    const { container } = render(
      <CampHub
        campaign={campaign}
        onDeploySquad={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );
    const html = container.innerHTML;

    expect(html).toContain(reserveHero!.name);
    expect(html).toContain('1 Wayfarer');
    expect(html).not.toContain('Campfire Commons is quiet. Welcome a Novice from the Starlight Docks!');
  });

  it('reflects benching and deployment state changes (Smart Two-Way Swapping)', () => {
    let campaign = createCampaign({ seed: 123 });
    const [heroA, heroB, heroC] = campaign.roster;

    campaign = setCampActiveSquad(campaign, [heroA.id, heroB.id]);
    expect(campaign.activeSquadIds).toEqual([heroA.id, heroB.id]);

    const { container, rerender } = render(
      <CampHub
        campaign={campaign}
        onDeploySquad={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );
    const htmlWithEmptySlot = container.innerHTML;

    expect(htmlWithEmptySlot).toContain('2 Staged');
    expect(htmlWithEmptySlot).toContain('Room on the Dais');
    expect(htmlWithEmptySlot).toContain(heroC.name);
    expect(htmlWithEmptySlot).toContain('Stage');

    campaign = setCampActiveSquad(campaign, [heroA.id, heroC.id]);
    expect(campaign.activeSquadIds).toEqual([heroA.id, heroC.id]);

    rerender(
      <CampHub
        campaign={campaign}
        onDeploySquad={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );
    const htmlSwapped = container.innerHTML;

    expect(htmlSwapped).toContain(heroA.name);
    expect(htmlSwapped).toContain(heroC.name);
    expect(htmlSwapped).toContain('Room on the Dais');
    expect(htmlSwapped).toContain('2 Wayfarers');
  });

  it('renders hero progression drawer state updates when spending archetype XP', () => {
    let campaign = createCampaign({ seed: 999 });
    const hero = campaign.roster[0];

    const heroWithXp = {
      ...hero,
      progression: {
        ...hero.progression,
        accumulatedXp: { fighter: 10, rogue: 0, mage: 0 }
      }
    };
    campaign = {
      ...campaign,
      roster: campaign.roster.map((u) => (u.id === hero.id ? heroWithXp : u))
    };

    const updatedCampaign = allocateCampArchetypePoint(campaign, hero.id, 'FIGHTER');
    const leveledHero = updatedCampaign.roster.find((u) => u.id === hero.id)!;

    expect(leveledHero.progression.currentLevel).toBe(1);
    expect(leveledHero.progression.constellation).toContain('warrior');
    expect(leveledHero.baseAttributes.force).toBe(hero.baseAttributes.force + 1);

    const { container } = render(
      <CampHub
        campaign={updatedCampaign}
        onDeploySquad={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );
    const htmlLeveled = container.innerHTML;

    expect(htmlLeveled).toContain('THE NEXUS');
    expect(htmlLeveled).toContain(leveledHero.name);
  });

  it('opens in-place League Standings & H2H overlay over Campfire without switching tabs', () => {
    const base = createCampaign({ seed: 43, name: 'Iron Vanguard' });
    const rival1 = base.rivalCompanies[0];
    const campaign: CampaignState = {
      ...base,
      stage: 3,
      leaguePoints: 4,
      previousRankByCompanyId: {
        player: 3,
        [rival1.id]: 1,
        [base.rivalCompanies[1].id]: 2,
        [base.rivalCompanies[2].id]: 4
      }
    };

    const { container, getByTestId } = render(
      <CampHub
        campaign={campaign}
        onDeploySquad={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );
    fireEvent.click(getByTestId('camp-league-rank-pill'));
    const html = container.innerHTML;

    expect(html).toContain('Round 3');
    expect(html).toContain('data-testid="camp-league-rank-pill"');
    expect(html).toContain('4 / 45 LP');
    expect(html).toContain('First to 45 LP');
    expect(html).toContain('▲');
    expect(html).toContain('data-testid="camp-standings-overlay"');
    expect(html).toContain('data-testid="league-standings-table"');
    expect(html).toContain('data-testid="league-h2h-matrix"');
    // Campfire remains mounted underneath (no tab switch)
    expect(html).toContain('data-testid="camp-campfire-view"');
  });

  it('enables ENTER BOUT with staged ground name and hover Staged Recon popover on Campfire (including Rival Face-Offs)', () => {
    const raw = createCampaign({ seed: 555 });
    const rival1 = raw.rivalCompanies[0];
    const uncontested = {
      ...raw,
      pyramidBoard: { ...raw.pyramidBoard, rivalIntents: [] }
    };
    const campaign = stagePyramidTriangle(uncontested, 'warrior');

    const { container, getByTestId, rerender } = render(
      <CampHub
        campaign={campaign}
        onDeploySquad={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );
    const html = container.innerHTML;

    expect(html).toContain('data-testid="deploy-squad-btn"');
    expect(html).toContain('ENTER BOUT');
    expect(html).toContain('data-testid="camp-enter-bout-target">Warrior<');
    expect(html).toContain('Step onto the Celestial Trial Grounds (Warrior)');
    expect((getByTestId('deploy-squad-btn') as HTMLButtonElement).disabled).toBe(false);

    // Left slide-out Recon hover trigger is expanded with Staged Recon popover on Campfire when a ground is staged
    expect(html).toContain('data-testid="camp-recon-trigger-wrap" data-expanded="true"');
    expect(html).toContain('data-testid="camp-recon-trigger-btn"');
    expect(html).toContain('data-testid="camp-recon-popover"');
    expect(html).toContain('data-testid="camp-recon-star-rank"');
    expect(html).toContain('Staged · 1★ Kindled · Round 1');
    expect(html).not.toContain('data-testid="camp-recon-faceoff-banner"');
    expect(html).toContain('Budget:');
    const enemies = campaign.currentEncounter!.units.filter((u) => u.unit.faction === 'ENEMY');
    for (const enemy of enemies) {
      expect(html).toContain(`data-testid="header-recon-enemy-${enemy.unit.id}"`);
    }

    // Staged Rival Face-Off renders Face-Off callout and Rival Squad in popover
    const withFaceOffIntent = {
      ...raw,
      pyramidBoard: {
        ...raw.pyramidBoard,
        rivalIntents: [{ rivalId: rival1.id, triangleId: 'warrior' }]
      }
    };
    const stagedFaceOff = stagePyramidTriangle(withFaceOffIntent, 'warrior');
    rerender(
      <CampHub
        campaign={stagedFaceOff}
        onDeploySquad={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );
    const htmlFaceOff = container.innerHTML;
    expect(htmlFaceOff).toContain('data-testid="camp-recon-faceoff-banner"');
    expect(htmlFaceOff).toContain(`Rival Face-Off vs.`);
    expect(htmlFaceOff).toContain(rival1.name);
    expect(htmlFaceOff).toContain('Rival Squad (4)');

    // Escalated 2★ staged ground shows 2★ Radiant in popover, including graceful fallback when pyramidContext is absent
    const base2Star = createCampaign({ seed: 556 });
    const with1StarWarrior = {
      ...base2Star,
      stage: 3,
      pyramidBoard: {
        ...base2Star.pyramidBoard,
        rivalIntents: [],
        tiles: {
          ...base2Star.pyramidBoard.tiles,
          warrior: { claims: [{ starRank: 1 as const, ownerId: 'player', round: 1 }] }
        }
      }
    };
    const staged2Star = stagePyramidTriangle(with1StarWarrior, 'warrior');
    rerender(
      <CampHub
        campaign={staged2Star}
        onDeploySquad={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );
    expect(container.innerHTML).toContain('Staged · 2★ Radiant · Round 3');

    const legacyWithoutContext = {
      ...staged2Star,
      currentEncounter: {
        ...staged2Star.currentEncounter!,
        pyramidContext: undefined
      }
    };
    rerender(
      <CampHub
        campaign={legacyWithoutContext}
        onDeploySquad={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );
    expect(container.innerHTML).toContain('Staged · 2★ Radiant · Round 3');
  });

  it('renders save button when onSaveCampaign is provided and omits when not provided', () => {
    const campaign = createCampaign({ seed: 123 });
    const onSave = vi.fn();

    const { container, rerender } = render(
      <CampHub
        campaign={campaign}
        onDeploySquad={vi.fn()}
        onUpdateCampaign={vi.fn()}
        onSaveCampaign={onSave}
      />
    );

    expect(container.innerHTML).toContain('camp-save-btn');
    expect(container.innerHTML).toContain('✦ Save');

    rerender(
      <CampHub
        campaign={campaign}
        onDeploySquad={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );

    expect(container.innerHTML).not.toContain('camp-save-btn');
  });

  it('enforces budget cap on production and allows localhost dev override once a triangle is staged', () => {
    const initial = stagePyramidTriangle(createCampaign({ seed: 750, initialSquadSize: 4 }), 'warrior');
    const promotedRoster = initial.roster.map((u) => ({
      ...u,
      progression: { ...u.progression, currentLevel: 1 }
    }));
    let campaign: CampaignState = {
      ...initial,
      roster: promotedRoster,
      activeSquadIds: [promotedRoster[0].id, promotedRoster[1].id, promotedRoster[2].id] // 3 * 25 = 75 > 40
    };

    // On localhost, over-budget squad with staged ground can still enter trial
    vi.spyOn(environment, 'isLocalhost').mockReturnValue(true);
    const { container, getByTestId, rerender } = render(
      <CampHub
        campaign={campaign}
        onDeploySquad={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );
    const htmlOverBudgetDev = container.innerHTML;
    expect(htmlOverBudgetDev).toContain('75 / 40 Pts (3 Staged)');
    expect((getByTestId('deploy-squad-btn') as HTMLButtonElement).disabled).toBe(false);
    expect(htmlOverBudgetDev).toContain(
      'title="Enter the tournament bout (Dev Mode: Staged weight 75 pts exceeds 40 pts Trial Budget)"'
    );

    // On production hostname, threat cap is strictly enforced in header deploy button
    vi.spyOn(environment, 'isLocalhost').mockReturnValue(false);
    rerender(
      <CampHub
        campaign={campaign}
        onDeploySquad={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );
    const htmlOverBudget = container.innerHTML;
    expect(htmlOverBudget).toContain('75 / 40 Pts (3 Staged)');
    expect(htmlOverBudget).toContain('1 Wayfarer');
    expect(htmlOverBudget).toContain('Rest');
    expect(htmlOverBudget).toContain('title="Staged weight (75 pts) exceeds Trial Budget (40 pts)"');
    expect((getByTestId('deploy-squad-btn') as HTMLButtonElement).disabled).toBe(true);

    // Bench hero 0: still over budget (50 > 40)
    campaign = setCampActiveSquad(campaign, [promotedRoster[1].id, promotedRoster[2].id]);
    rerender(
      <CampHub
        campaign={campaign}
        onDeploySquad={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );
    const htmlAfterBench = container.innerHTML;
    expect(htmlAfterBench).toContain('50 / 40 Pts (2 Staged)');
    expect(htmlAfterBench).toContain('2 Wayfarers');
    expect(htmlAfterBench).toContain('title="Staged weight (50 pts) exceeds Trial Budget (40 pts)"');

    // Bench hero 1: within budget (25 <= 40)
    campaign = setCampActiveSquad(campaign, [promotedRoster[2].id]);
    rerender(
      <CampHub
        campaign={campaign}
        onDeploySquad={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );
    const htmlWithinBudget = container.innerHTML;
    expect(htmlWithinBudget).toContain('25 / 40 Pts (1 Staged)');
    expect(htmlWithinBudget).toContain('3 Wayfarers');
    expect(htmlWithinBudget).toContain('title="Step onto the Celestial Trial Grounds (Warrior)"');
    expect((getByTestId('deploy-squad-btn') as HTMLButtonElement).disabled).toBe(false);
  });

  it('allows deploying a reserve hero even when squad becomes over threat budget', () => {
    const initial = createCampaign({ seed: 750, initialSquadSize: 5 });
    const [heroA, heroB, heroC, heroD, heroE] = initial.roster;
    const campaignWithReserve = {
      ...initial,
      activeSquadIds: [heroA.id, heroB.id, heroC.id, heroD.id]
    };
    const { container, rerender } = render(
      <CampHub
        campaign={campaignWithReserve}
        onDeploySquad={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );
    expect(container.innerHTML).toContain(heroE.name);
    expect(container.innerHTML).toContain('title="Stage on The Staging Dais"');

    const campaignOverBudget = setCampActiveSquad(campaignWithReserve, [
      ...campaignWithReserve.activeSquadIds,
      heroE.id
    ]);
    expect(campaignOverBudget.activeSquadIds).toHaveLength(5);

    rerender(
      <CampHub
        campaign={campaignOverBudget}
        onDeploySquad={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );
    expect(container.innerHTML).toContain('50 / 40 Pts (5 Staged)');
  });

  it('renders single Field Guide header trigger, Nexus SpriteHintBanner, Dais help link, and Pyramid hint', () => {
    const campaign = createCampaign({ seed: 760 });
    const { container, getByTestId, getAllByTestId } = render(
      <CampHub
        campaign={campaign}
        onDeploySquad={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );
    const campHtml = container.innerHTML;

    expect(campHtml).toContain('🧭 Field Guide');
    expect(campHtml).not.toContain('📖 Codex');
    expect(campHtml).toContain('data-testid="sprite-hint-nexus-intro"');
    expect(campHtml).toContain('data-testid="dais-help-btn"');

    // Switch to Living Pyramid tab
    fireEvent.click(getByTestId('camp-tab-pyramid'));
    const pyramidHtml = container.innerHTML;
    expect(pyramidHtml).toContain('data-testid="sprite-hint-pyramid-intro"');
    expect(pyramidHtml).toContain('data-testid="lp-help-btn"');

    // Switch back to Campfire and open Hero Progression drawer
    fireEvent.click(getByTestId('camp-tab-camp'));
    fireEvent.click(getAllByTestId('hero-inspect-btn')[0]);
    const drawerHtml = container.innerHTML;
    expect(drawerHtml).toContain('data-testid="sprite-hint-hero-stats"');
    expect(drawerHtml).toContain('data-testid="sprite-hint-guide-hero-stats"');
    expect(drawerHtml).toContain('Read Guide');
  });
});
