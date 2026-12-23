import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  App,
  beginNewConjunctionInSlot,
  buildCampaignBattleResultFromCombat,
  buildDevConcludedCampaign,
  canDeployCampaignSquad,
  commitCompletedRoundAutoSave,
  commitFallingStarWishGrant,
  resolveCampaignEntryView
} from './App';
import { CombatArena } from './ui/combat/CombatArena';
import { HeroProgressionDrawer } from './ui/camp/HeroProgressionDrawer';
import { createNoviceSandboxEncounter } from './data/encounters/noviceSandbox';
import { buildEncounterState } from './core/combat/encounter';
import { createCampaign } from './core/campaign/campaignFactory';
import { stagePyramidTriangle } from './core/campaign/transitions';
import { Unit } from './core/types/unit';
import { CampaignState } from './core/campaign/types';

import { createRecruit } from './core/units/unitFactory';

function makeMockUnit(): Unit {
  const recruit = createRecruit('hero-1', 'Valerius', { faction: 'PLAYER' });
  return {
    ...recruit,
    baseAttributes: { force: 2, finesse: 1, focus: 0 },
    effectiveVitals: {
      ...recruit.effectiveVitals,
      maxHp: 24,
      maxAp: 3,
      move: 3,
      armor: 0
    },
    progression: {
      ...recruit.progression,
      accumulatedXp: { fighter: 10, rogue: 0, mage: 0 }
    }
  };
}

function makeMockCampaign(hero: Unit): CampaignState {
  const c = createCampaign();
  return {
    ...c,
    roster: [hero]
  };
}

describe('Localhost Dev-Mode Restrictions (Task 2.2)', () => {
  beforeEach(() => {
    (globalThis as unknown as { window?: unknown }).window = {
      location: { hostname: 'localhost' },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    };
  });

  afterEach(() => {
    delete (globalThis as unknown as { window?: unknown }).window;
  });

  it('renders dev toggle button and controls when on localhost', () => {
    const html = renderToStaticMarkup(<App />);
    expect(html).toContain('data-testid="app-dev-toggle-btn"');
    expect(html).toContain('Dev Modes');
  });

  it('hides dev toggle button and controls when deployed on production hostnames (e.g. github.io)', () => {
    (globalThis as unknown as { window?: { location: { hostname: string } } }).window!.location.hostname = 'anthonymarzotto.github.io';

    const html = renderToStaticMarkup(<App />);
    expect(html).not.toContain('data-testid="app-dev-toggle-btn"');
    expect(html).not.toContain('app-dev-controls');
  });

  it('renders Rival Camp Lab Suspense shell and dev banner on localhost when DEV_RIVAL_LAB view is active, and blocks it on production hostnames', () => {
    const localHtml = renderToStaticMarkup(<App initialView="DEV_RIVAL_LAB" />);
    expect(localHtml).toContain('Developer Mode: Rival Camp Lab');
    expect(localHtml).toContain('data-testid="rival-camp-lab-loading"');
    expect(localHtml).toContain('Exit Dev Mode');

    (globalThis as unknown as { window?: { location: { hostname: string } } }).window!.location.hostname = 'astral-tactics.com';
    const prodHtml = renderToStaticMarkup(<App initialView="DEV_RIVAL_LAB" />);
    expect(prodHtml).not.toContain('data-testid="rival-camp-lab"');
    expect(prodHtml).not.toContain('data-testid="rival-camp-lab-loading"');
    expect(prodHtml).not.toContain('Developer Mode: Rival Camp Lab');
  });

  it('hides dev dice controls in CombatArena when deployed on production hostnames', () => {
    (globalThis as unknown as { window?: { location: { hostname: string } } }).window!.location.hostname = 'astral-tactics.com';

    const encounter = createNoviceSandboxEncounter();
    const html = renderToStaticMarkup(
      <CombatArena encounter={encounter} onExit={vi.fn()} />
    );

    expect(html).not.toContain('dev-dice-controls');
    expect(html).not.toContain('🎲 Dice:');
  });

  it('hides dev grant XP button in HeroProgressionDrawer when deployed on production hostnames', () => {
    (globalThis as unknown as { window?: { location: { hostname: string } } }).window!.location.hostname = 'astral-tactics.com';

    const hero = makeMockUnit();
    const campaign = makeMockCampaign(hero);
    const html = renderToStaticMarkup(
      <HeroProgressionDrawer
        hero={hero}
        campaign={campaign}
        onClose={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );

    expect(html).not.toContain('data-testid="hero-drawer-dev-xp-btn"');
    expect(html).not.toContain('+10 XP (Dev)');
  });
});

describe('Campaign Embarkation Guard (canDeployCampaignSquad)', () => {
  it('blocks embarkation until a Living Pyramid triangle is staged with an encounter', () => {
    const unstaged = createCampaign({ seed: 42 });
    expect(canDeployCampaignSquad(null, true)).toBe(false);
    expect(canDeployCampaignSquad(unstaged, true)).toBe(false);
    expect(canDeployCampaignSquad(unstaged, false)).toBe(false);

    const staged = stagePyramidTriangle(unstaged, 'warrior');
    expect(canDeployCampaignSquad(staged, false)).toBe(true);
    expect(canDeployCampaignSquad(staged, true)).toBe(true);

    // Blocks if currentEncounter is missing despite stagedTriangleId
    expect(
      canDeployCampaignSquad({ ...staged, currentEncounter: undefined }, true)
    ).toBe(false);
  });

  it('enforces stage threat budget on production while permitting localhost override', () => {
    const base = stagePyramidTriangle(createCampaign({ seed: 88 }), 'warrior');
    const promoted = {
      ...base,
      roster: base.roster.map((u) => ({
        ...u,
        progression: { ...u.progression, currentLevel: 1 }
      }))
    };
    // 3 Level-1 units = 75 pts > Stage 1 budget (30 pts)
    expect(canDeployCampaignSquad(promoted, false)).toBe(false);
    expect(canDeployCampaignSquad(promoted, true)).toBe(true);
  });
});

describe('Post-Combat Round Reconciliation & Auto-Save (2B.3b)', () => {
  it('extracts real enemy-faction combat XP alongside player allocations for live Rival Face-Offs', () => {
    const base = createCampaign({ seed: 612 });
    const rival1 = base.rivalCompanies[0];
    const staged = stagePyramidTriangle(
      {
        ...base,
        pyramidBoard: {
          ...base.pyramidBoard,
          rivalIntents: [{ rivalId: rival1.id, triangleId: 'warrior' }]
        }
      },
      'warrior'
    );

    const combatState = buildEncounterState(staged.currentEncounter!);
    // Simulate real combat XP earned by both factions
    for (const cu of combatState.units.values()) {
      if (cu.faction === 'ENEMY') {
        cu.inBattleXp = { fighter: 2, rogue: 1, mage: 0 };
      }
    }

    const battleResult = buildCampaignBattleResultFromCombat(staged, 'VICTORY', {
      state: combatState,
      unitXpGains: { [staged.roster[0].id]: { fighter: 4, rogue: 0, mage: 0 } }
    });

    expect(battleResult.outcome).toBe('VICTORY');
    expect(battleResult.unitXpGains[staged.roster[0].id]).toEqual({ fighter: 4, rogue: 0, mage: 0 });
    // 4 enemy units * { fighter: 2, rogue: 1, mage: 0 } = { fighter: 8, rogue: 4, mage: 0 }
    expect(battleResult.rivalEnemyXp).toEqual({ fighter: 8, rogue: 4, mage: 0 });
  });

  it('auto-saves completed rounds only when an active save slot is bound', async () => {
    const campaign = createCampaign({ seed: 613 });
    const saveFn = vi.fn().mockResolvedValue(undefined);
    const refreshFn = vi.fn().mockResolvedValue(undefined);

    // Null active slot (e.g. dev mode jump) skips auto-save cleanly
    const didSaveUnbound = await commitCompletedRoundAutoSave(null, campaign, saveFn, refreshFn);
    expect(didSaveUnbound).toBe(false);
    expect(saveFn).not.toHaveBeenCalled();
    expect(refreshFn).not.toHaveBeenCalled();

    // Bound slot persists and refreshes slot summaries
    const didSaveBound = await commitCompletedRoundAutoSave('slot-2', campaign, saveFn, refreshFn);
    expect(didSaveBound).toBe(true);
    expect(saveFn).toHaveBeenCalledWith('slot-2', campaign);
    expect(refreshFn).toHaveBeenCalledTimes(1);
  });
});

describe('Conjunction Closure Routing & Begin New Conjunction (2C.1)', () => {
  it('routes active campaigns to CAMP and concluded campaigns to CONJUNCTION_SUMMARY', () => {
    const active = createCampaign({ seed: 700, name: 'Active Co.' });
    expect(resolveCampaignEntryView(active)).toBe('CAMP');

    const concluded = {
      ...active,
      stage: 27,
      leaguePoints: 45,
      conjunctionResult: {
        concludedAtRound: 27,
        concludedAt: 1700000000000,
        reason: 'DECREE_FULFILLED' as const,
        winnerCompanyId: 'player',
        decidedByLot: false
      }
    };
    expect(resolveCampaignEntryView(concluded)).toBe('CONJUNCTION_SUMMARY');

    const html = renderToStaticMarkup(
      <App initialView="CONJUNCTION_SUMMARY" initialCampaign={concluded} />
    );
    expect(html).toContain('data-testid="conjunction-summary-view"');
    expect(html).toContain('Active Co.');
    expect(html).toContain('Begin New Conjunction');
  });

  it('overwrites the active bound save slot with a fresh Round 1 Conjunction on Begin New Conjunction', async () => {
    const freshRun = createCampaign({ seed: 701, name: 'Fresh Dawn' });
    const saveFn = vi.fn().mockResolvedValue(undefined);
    const refreshFn = vi.fn().mockResolvedValue(undefined);

    const res = await beginNewConjunctionInSlot('slot-2', {
      createCampaignFn: () => freshRun,
      saveSlotFn: saveFn,
      refreshSlotsFn: refreshFn
    });

    expect(res.slotId).toBe('slot-2');
    expect(res.campaign.stage).toBe(1);
    expect(res.campaign.conjunctionResult).toBeUndefined();
    expect(saveFn).toHaveBeenCalledWith('slot-2', freshRun);
    expect(refreshFn).toHaveBeenCalledTimes(1);
  });

  it('persists grantedWishUnitId via commitFallingStarWishGrant and restores summary view before or after granting', async () => {
    const base = createCampaign({ seed: 705, name: 'Lanternwatch Company' });
    const pendingWin = {
      ...base,
      stage: 24,
      leaguePoints: 45,
      conjunctionResult: {
        concludedAtRound: 24,
        concludedAt: 1700000030000,
        reason: 'DECREE_FULFILLED' as const,
        winnerCompanyId: 'player',
        decidedByLot: false
      }
    };

    expect(resolveCampaignEntryView(pendingWin)).toBe('CONJUNCTION_SUMMARY');
    const pendingHtml = renderToStaticMarkup(
      <App initialView="CONJUNCTION_SUMMARY" initialCampaign={pendingWin} />
    );
    expect(pendingHtml).toContain('data-testid="conjunction-wish-picker"');

    const saveFn = vi.fn().mockResolvedValue(undefined);
    const refreshFn = vi.fn().mockResolvedValue(undefined);
    const chosen = pendingWin.roster[2];

    const granted = await commitFallingStarWishGrant(pendingWin, chosen.id, 'slot-1', {
      saveSlotFn: saveFn,
      refreshSlotsFn: refreshFn
    });

    expect(granted.conjunctionResult?.grantedWishUnitId).toBe(chosen.id);
    expect(saveFn).toHaveBeenCalledWith('slot-1', granted);
    expect(refreshFn).toHaveBeenCalledTimes(1);
    expect(resolveCampaignEntryView(granted)).toBe('CONJUNCTION_SUMMARY');

    const grantedHtml = renderToStaticMarkup(
      <App initialView="CONJUNCTION_SUMMARY" initialCampaign={granted} />
    );
    expect(grantedHtml).toContain('data-testid="conjunction-epilogue-card"');
    expect(grantedHtml).toContain(chosen.background!.wish.title);
  });

  it('buildDevConcludedCampaign fast-forwards cleanly into Player #1 and Rival #1 Conjunction Finales', () => {
    const base = createCampaign({ seed: 709, name: 'Starlit Rovers' });

    const playerFinale = buildDevConcludedCampaign(base, 'PLAYER');
    expect(playerFinale.conjunctionResult?.winnerCompanyId).toBe('player');
    expect(playerFinale.conjunctionResult?.grantedWishUnitId).toBeUndefined();
    expect(playerFinale.leaguePoints).toBeGreaterThanOrEqual(45);
    expect(playerFinale.pyramidBoard.rivalIntents).toEqual([]);

    const rivalFinale = buildDevConcludedCampaign(base, 'RIVAL');
    expect(rivalFinale.conjunctionResult?.winnerCompanyId).toBe(base.rivalCompanies[0].id);
    expect(rivalFinale.rivalCompanies[0].leaguePoints).toBeGreaterThan(rivalFinale.leaguePoints);
    expect(rivalFinale.pyramidBoard.rivalIntents).toEqual([]);
  });
});
