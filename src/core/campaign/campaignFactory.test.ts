import { describe, it, expect } from 'vitest';
import { createCampaign } from './campaignFactory';
import { MALE_FIRST_NAMES, FEMALE_FIRST_NAMES, getPrimaryFirstName } from '../../data/names';

describe('Campaign Factory', () => {
  it('initializes a fresh campaign at Stage 1 with 4 Level-0 Novices', () => {
    const campaign = createCampaign({ seed: 12345, name: 'Iron Vanguard' });

    expect(campaign.id).toBe('campaign-12345');
    expect(campaign.name).toBe('Iron Vanguard');
    expect(campaign.stage).toBe(1);
    expect(campaign.roster).toHaveLength(4);
    expect(campaign.activeSquadIds).toHaveLength(4);
    expect(campaign.activeSquadIds).toEqual(campaign.roster.map((u) => u.id));

    // History is blank initially
    expect(campaign.history.victories).toBe(0);
    expect(campaign.history.defeats).toBe(0);
    expect(campaign.history.records).toHaveLength(0);
    expect(campaign.leaguePoints).toBe(0);
    expect(campaign.h2hLedger).toEqual({});
    expect(campaign.previousRankByCompanyId).toBeUndefined();
    expect(campaign.conjunctionDecree).toEqual({ type: 'LP_TARGET', targetLp: 45 });
    expect(campaign.conjunctionResult).toBeUndefined();

    // Living Pyramid board is initialized with 100 Dormant tiles, no staged triangle, and 3 rival intents
    expect(Object.keys(campaign.pyramidBoard.tiles)).toHaveLength(100);
    expect(campaign.pyramidBoard.tiles['warrior']).toEqual({ claims: [] });
    expect(campaign.pyramidBoard.stagedTriangleId).toBeNull();
    expect(campaign.pyramidBoard.rivalIntents).toHaveLength(3);
    expect(campaign.pyramidBoard.rivalIntents.map((i) => i.rivalId)).toEqual(
      campaign.rivalCompanies.map((r) => r.id)
    );
    expect(campaign.currentEncounter).toBeUndefined();

    // 3 Rival Companies are deterministically drafted with distinct banner families and 4 Novices each
    expect(campaign.rivalCompanies).toHaveLength(3);
    expect(new Set(campaign.rivalCompanies.map((r) => r.colorFamily)).size).toBe(3);
    expect(campaign.rivalCompanies.map((r) => r.name)).not.toContain('Iron Vanguard');
    for (const rival of campaign.rivalCompanies) {
      expect(rival.roster).toHaveLength(4);
      expect(rival.activeSquadIds).toHaveLength(4);
      expect(rival.leaguePoints).toBe(0);
      expect(rival.roster.every((u) => u.faction === undefined)).toBe(true);
    }

    // Each recruit has valid blank slate stats and zeroed accumulated XP
    for (const unit of campaign.roster) {
      expect(unit.progression.currentLevel).toBe(0);
      expect(unit.progression.constellation).toHaveLength(0);
      expect(unit.progression.accumulatedXp).toEqual({ fighter: 0, rogue: 0, mage: 0 });
      expect(unit.loadout.activeClassId).toBe('novice');
      expect(unit.starterAbilityIds).toHaveLength(3);
      expect(unit.effectiveVitals.maxHp).toBe(12);
      expect(unit.effectiveVitals.armor).toBe(0);
      expect(unit.effectiveVitals.ward).toBe(0);
    }
  });

  it('generates distinct names and unique IDs for all squad members', () => {
    const campaign = createCampaign({ seed: 999 });

    const ids = campaign.roster.map((u) => u.id);
    const names = campaign.roster.map((u) => u.name);

    expect(new Set(ids).size).toBe(4);
    expect(new Set(names).size).toBe(4);
  });

  it('produces identical recruits and state when initialized with the same seed', () => {
    const run1 = createCampaign({ seed: 42 });
    const run2 = createCampaign({ seed: 42 });

    expect(run1.roster.map((u) => u.name)).toEqual(run2.roster.map((u) => u.name));
    expect(run1.roster.map((u) => u.starterAbilityIds)).toEqual(run2.roster.map((u) => u.starterAbilityIds));
    expect(run1.roster.map((u) => u.gender)).toEqual(run2.roster.map((u) => u.gender));
    expect(run1.rivalCompanies).toEqual(run2.rivalCompanies);
    expect(run1.pyramidBoard.rivalIntents).toEqual(run2.pyramidBoard.rivalIntents);
  });

  it('allows customizing initial squad size', () => {
    const campaign = createCampaign({ seed: 777, initialSquadSize: 3 });

    expect(campaign.roster).toHaveLength(3);
    expect(campaign.activeSquadIds).toHaveLength(3);
  });

  it('guarantees a mixed-gender Trial 1 starting squad with gender-matched names across seeds', () => {
    const slot0Genders = new Set<string>();

    for (let seed = 1; seed <= 50; seed++) {
      const campaign = createCampaign({ seed });
      const genders = campaign.roster.map((u) => u.gender);

      expect(genders).toContain('male');
      expect(genders).toContain('female');
      slot0Genders.add(genders[0]);

      for (const unit of campaign.roster) {
        const firstName = getPrimaryFirstName(unit.name);
        if (unit.gender === 'female') {
          expect(FEMALE_FIRST_NAMES).toContain(firstName);
        } else {
          expect(MALE_FIRST_NAMES).toContain(firstName);
        }
      }
    }

    // Slot 0 should not be hardcoded to a single gender
    expect(slot0Genders.has('male')).toBe(true);
    expect(slot0Genders.has('female')).toBe(true);
  });

  it('supports overriding the initial Conjunction Decree on creation', () => {
    const campaign = createCampaign({
      seed: 808,
      conjunctionDecree: { type: 'LP_TARGET', targetLp: 25 }
    });
    expect(campaign.conjunctionDecree).toEqual({ type: 'LP_TARGET', targetLp: 25 });
    expect(campaign.conjunctionResult).toBeUndefined();
  });

  it('assigns unique deterministic Wayfarer backgrounds to player recruits and omits them on rival units', () => {
    const run1 = createCampaign({ seed: 2026 });
    const run2 = createCampaign({ seed: 2026 });

    expect(run1.roster.map((u) => u.background)).toEqual(run2.roster.map((u) => u.background));

    const wishIds = run1.roster.map((u) => u.background?.wish.id);
    const regionIds = run1.roster.map((u) => u.background?.wish.regionId);
    expect(wishIds.every((id) => typeof id === 'string' && id.length > 0)).toBe(true);
    expect(new Set(wishIds).size).toBe(4);
    expect(new Set(regionIds).size).toBe(4);

    for (const rival of run1.rivalCompanies) {
      expect(rival.companyWish).toBeDefined();
      expect(rival.companyWish.colorFamily).toBe(rival.colorFamily);
      expect(rival.roster.every((u) => u.background === undefined)).toBe(true);
    }
  });
});
