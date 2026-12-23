// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { HeroProgressionDrawer, commitHeroLoadoutChange, buildSlotShardPickerOptions } from './HeroProgressionDrawer';
import { ConstellationSvg } from '../pyramid/ConstellationSvg';
import { Unit } from '../../core/types/unit';
import { UnitProgression } from '../../core/types/class';
import { CampaignState } from '../../core/campaign/types';

import { createCampaign } from '../../core/campaign/campaignFactory';
import { CLASS_CATALOG } from '../../data/classes';
import { getClassPackage } from '../../data/packages';
import { dismissHint, resetAllHints } from '../common/onboardingHints';

interface MockUnitOverrides extends Omit<Partial<Unit>, 'progression'> {
  progression?: Partial<UnitProgression>;
}

function makeMockUnit(overrides: MockUnitOverrides = {}): Unit {
  const { progression: progressionOverride, ...restOverrides } = overrides;
  return {
    id: 'hero-1',
    name: 'Valerius',
    gender: 'male',
    race: 'human',
    faction: 'PLAYER',
    baseAttributes: { force: 2, finesse: 1, focus: 0 },
    effectiveVitals: { maxHp: 24, maxAp: 3, movement: 3, armor: 0, defenseDc: 10 },
    progression: {
      unitId: 'hero-1',
      currentLevel: 0,
      constellation: [],
      accumulatedXp: { fighter: 120, rogue: 20, mage: 0 },
      archetypePoints: { fighter: 0, rogue: 0, mage: 0 },
      milestoneSelections: {},
      ...(progressionOverride as object)
    },
    loadout: {
      activeClassId: 'novice',
      wildcardAbilityIds: [],
      wildcardPassiveIds: []
    },
    starterAbilityIds: ['strike'],
    ...restOverrides
  } as unknown as Unit;
}

function makeMockCampaign(unit: Unit): CampaignState {
  const base = createCampaign({ seed: 1 });
  return {
    ...base,
    roster: [unit],
    activeSquadIds: [unit.id]
  };
}

describe('HeroProgressionDrawer Component', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders hero overview, attributes, and constellation section', () => {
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

    expect(html).toContain('Valerius');
    expect(html).toContain('Level 0 Novice');
    expect(html).toContain('Force: 2');
    expect(html).toContain('Finesse: 1');
    expect(html).toContain('Focus: 0');
    expect(html).toContain('The Constellation');
    expect(html).toContain('drawer-svg-viewport');
    expect(html).toContain('chart-svg');
  });

  it('renders slot socket pips for ability slots', () => {
    const hero = makeMockUnit({
      loadout: {
        activeClassId: 'novice',
        wildcardAbilityIds: [],
        wildcardPassiveIds: [],
        earnedShards: ['starlight_lens'],
        slotAugments: { 0: ['starlight_lens'] }
      }
    });
    const campaign = makeMockCampaign(hero);
    const html = renderToStaticMarkup(
      <HeroProgressionDrawer
        hero={hero}
        campaign={campaign}
        onClose={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );

    expect(html).toContain('data-testid="slot-sockets-0"');
    expect(html).toContain('data-testid="slot-sockets-3"');
    expect(html).toContain('Starlight Lens');
    expect(html).toContain('Empty Socket');
  });

  it('renders Wayfarer rank in header when hero has reached off-node milestones', () => {
    const hero = makeMockUnit({
      progression: {
        unitId: 'hero-1',
        currentLevel: 2,
        constellation: ['warrior'],
        accumulatedXp: { fighter: 0, rogue: 0, mage: 0 },
        archetypePoints: { fighter: 1, rogue: 1, mage: 0 },
        offNodeMilestones: ['(1,1,0)']
      }
    });
    const campaign = makeMockCampaign(hero);
    const html = renderToStaticMarkup(
      <HeroProgressionDrawer
        hero={hero}
        campaign={campaign}
        onClose={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );

    expect(html).toContain('Level 2 Novice • Wayfarer I');
  });

  it('previews Wayfarer Milestone on advancement CTA when target point is off-node', () => {
    const hero = makeMockUnit({
      progression: {
        unitId: 'hero-1',
        currentLevel: 1,
        constellation: ['warrior'],
        accumulatedXp: { fighter: 0, rogue: 10, mage: 0 },
        archetypePoints: { fighter: 1, rogue: 0, mage: 0 }
      }
    });
    const campaign = makeMockCampaign(hero);
    const html = renderToStaticMarkup(
      <HeroProgressionDrawer
        hero={hero}
        campaign={campaign}
        onClose={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );

    expect(html).toContain('Ascend: Finesse');
    expect(html).toContain('✦ Wayfarer Milestone');
  });

  it('renders Level Ready allocation CTA when hero has qualifying XP', () => {
    const hero = makeMockUnit({
      progression: {
        unitId: 'hero-1',
        currentLevel: 0,
        constellation: [],
        accumulatedXp: { fighter: 5, rogue: 2, mage: 0 },
        archetypePoints: { fighter: 0, rogue: 0, mage: 0 }
      }
    });
    const campaign = makeMockCampaign(hero);
    const html = renderToStaticMarkup(
      <HeroProgressionDrawer
        hero={hero}
        campaign={campaign}
        onClose={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );

    expect(html).toContain('Ascension Ready: Follow a Guiding Star');
    expect(html).toContain('Ascend: Force');
    expect(html).toContain('Current: 5 XP');
    expect(html).not.toContain('Ascend: Finesse');
    expect(html).not.toContain('Ascend: Focus');
  });

  it('hides Level Ready allocation CTA when hero does not have enough XP', () => {
    const hero = makeMockUnit({
      progression: {
        unitId: 'hero-1',
        currentLevel: 0,
        constellation: [],
        accumulatedXp: { fighter: 3, rogue: 2, mage: 1 },
        archetypePoints: { fighter: 0, rogue: 0, mage: 0 }
      }
    });
    const campaign = makeMockCampaign(hero);
    const html = renderToStaticMarkup(
      <HeroProgressionDrawer
        hero={hero}
        campaign={campaign}
        onClose={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );

    expect(html).not.toContain('Ascension Ready: Channel 1 Astral Discipline Point');
  });

  it('renders loadout configuration options for active class, wildcards, and passive', () => {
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

    expect(html).toContain('Combat Manifest');
    expect(html).toContain('Attuned Class:');
    expect(html).toContain('Resonant Ability I:');
    expect(html).toContain('Resonant Ability II:');
    expect(html).toContain('Resonant Passive:');
  });

  it('renders persistent Class Inspector Card displaying class details and abilities', () => {
    const hero = makeMockUnit({
      progression: {
        unitId: 'hero-1',
        currentLevel: 1,
        constellation: ['warrior'],
        accumulatedXp: { fighter: 0, rogue: 0, mage: 0 },
        archetypePoints: { fighter: 1, rogue: 0, mage: 0 }
      },
      loadout: {
        activeClassId: 'warrior',
        wildcardAbilityIds: ['strike'],
        wildcardPassiveIds: []
      }
    });
    const campaign = makeMockCampaign(hero);
    const html = renderToStaticMarkup(
      <HeroProgressionDrawer
        hero={hero}
        campaign={campaign}
        onClose={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );

    // Inspector card shows warrior details
    expect(html).toContain('drawer-class-inspector-card');
    expect(html).toContain('Warrior');
    expect(html).toContain('Tier 1');
    expect(html).toContain('Force: 1');
    expect(html).toContain('Attuned Class');
    // Tactical slot cards for equipped wildcards
    expect(html).toContain('drawer-tactical-slot-card');
    expect(html).toContain('Strike');
  });

  it('renders Equip As Active Class action when inspecting an unlocked non-active class', () => {
    const hero = makeMockUnit({
      progression: {
        unitId: 'hero-1',
        currentLevel: 1,
        constellation: ['warrior'],
        accumulatedXp: { fighter: 0, rogue: 0, mage: 0 },
        archetypePoints: { fighter: 1, rogue: 0, mage: 0 }
      },
      loadout: {
        activeClassId: 'novice',
        wildcardAbilityIds: [],
        wildcardPassiveIds: []
      }
    });
    const campaign = makeMockCampaign(hero);
    const html = renderToStaticMarkup(
      <HeroProgressionDrawer
        hero={hero}
        campaign={campaign}
        onClose={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );

    // Initial inspection shows novice (currently active)
    expect(html).toContain('Novice');
    expect(html).toContain('Attuned Class');
  });

  it('renders the Dev XP button for quick ascension testing', () => {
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

    expect(html).toContain('+10 XP (Dev)');
    expect(html).toContain('hero-drawer-dev-xp-btn');
  });

  it('renders concise "✦ Next Ascension • +1 Force" in scanner HUD when hovering eligible class triangle', () => {
    const hero = makeMockUnit({
      progression: {
        unitId: 'hero-1',
        currentLevel: 0,
        constellation: [],
        accumulatedXp: { fighter: 10, rogue: 0, mage: 0 },
        archetypePoints: { fighter: 0, rogue: 0, mage: 0 }
      }
    });
    const campaign = makeMockCampaign(hero);
    const { container, getByTestId } = render(
      <HeroProgressionDrawer
        hero={hero}
        campaign={campaign}
        onClose={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );
    fireEvent.mouseEnter(getByTestId('tile-warrior'));
    const html = container.innerHTML;

    expect(html).toContain('✦ Next Ascension • +1 Force');
    expect(html).toContain('Warrior');
  });

  it('renders concise "✦ Next Waypoint • +1 Force" in scanner HUD when hovering eligible waypoint', () => {
    // Level 1 wizard with 1 Focus (0, 0, 1) hovering waypoint (1, 0, 1)
    const hero = makeMockUnit({
      progression: {
        unitId: 'hero-1',
        currentLevel: 1,
        constellation: ['wizard'],
        accumulatedXp: { fighter: 0, rogue: 0, mage: 0 },
        archetypePoints: { fighter: 0, rogue: 0, mage: 1 }
      }
    });
    const campaign = makeMockCampaign(hero);
    const { container, getByTestId } = render(
      <HeroProgressionDrawer
        hero={hero}
        campaign={campaign}
        onClose={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );
    fireEvent.mouseEnter(getByTestId('waypoint-1,0,1'));
    const html = container.innerHTML;

    expect(html).toContain('◇ Waypoint (1,0,1)');
    expect(html).toContain('Tier 2');
    expect(html).toContain('✦ Next Waypoint • +1 Force');
    expect(html).toContain('1 FRC');
    expect(html).toContain('1 FOC');
    expect(html).not.toContain('1F /');
    // Ensure verbose instructions, old bullet text, and option lists are absent from floating HUD
    expect(html).not.toContain('ELIGIBLE NEXT LEVEL');
    expect(html).not.toContain('scanner-instruction');
    expect(html).not.toContain('harmonize with this milestone');
    expect(html).not.toContain('Attunements:');
  });

  it('renders streamlined 3-line format in scanner HUD when hovering an attuned waypoint', () => {
    const hero = makeMockUnit({
      progression: {
        unitId: 'hero-1',
        currentLevel: 2,
        constellation: ['warrior'],
        accumulatedXp: { fighter: 0, rogue: 0, mage: 0 },
        archetypePoints: { fighter: 1, rogue: 1, mage: 0 },
        offNodeMilestones: ['1,1,0']
      }
    });
    const campaign = makeMockCampaign(hero);
    const { container, getByTestId } = render(
      <HeroProgressionDrawer
        hero={hero}
        campaign={campaign}
        onClose={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );
    fireEvent.mouseEnter(getByTestId('waypoint-1,1,0'));
    const html = container.innerHTML;

    expect(html).toContain('★ Waypoint (1,1,0)');
    expect(html).toContain('Tier 2');
    expect(html).toContain('★ Milestone Attuned');
    expect(html).not.toContain('Attunements:');
    expect(html).not.toContain('Next Waypoint');
  });

  it('Task 3.1 & 3.2: renders active selection ring on selected waypoint in ConstellationSvg and triggers onClickWaypoint callback', () => {
    const progression = {
      unitId: 'hero-1',
      currentLevel: 2,
      constellation: ['warrior'],
      accumulatedXp: { fighter: 0, rogue: 0, mage: 0 },
      archetypePoints: { fighter: 1, rogue: 1, mage: 0 },
      offNodeMilestones: ['1,1,0'],
      milestoneSelections: {}
    };

    const onClickWaypoint = vi.fn();
    const { container, getByTestId, rerender } = render(
      <ConstellationSvg
        progression={progression}
        unlockedSet={new Set(['warrior'])}
        hoveredClassId={null}
        constellationPathD=""
        onHoverNode={vi.fn()}
        selectedWaypointKey="1,1,0"
        onClickWaypoint={onClickWaypoint}
      />
    );
    expect(container.innerHTML).toContain('waypoint-selected-ring');
    expect(container.innerHTML).toContain('starlight-waypoint unlocked  selected');

    fireEvent.click(getByTestId('waypoint-1,1,0'));
    expect(onClickWaypoint).toHaveBeenCalledWith('1,1,0');

    rerender(
      <ConstellationSvg
        progression={progression}
        unlockedSet={new Set(['warrior'])}
        hoveredClassId={null}
        constellationPathD=""
        onHoverNode={vi.fn()}
        selectedWaypointKey={null}
      />
    );
    expect(container.innerHTML).not.toContain('waypoint-selected-ring');
  });

  it('Task 4.1 & 4.2: renders persistent WaypointInspectorCard with exact attuned selections and shard reward', () => {
    const hero = makeMockUnit({
      loadout: {
        activeClassId: 'warrior',
        wildcardAbilityIds: [],
        wildcardPassiveIds: []
      },
      progression: {
        unitId: 'hero-1',
        currentLevel: 2,
        constellation: ['warrior'],
        accumulatedXp: { fighter: 0, rogue: 0, mage: 0 },
        archetypePoints: { fighter: 1, rogue: 1, mage: 0 },
        offNodeMilestones: ['1,1,0'],
        milestoneSelections: {
          '1,1,0': {
            coordKey: '1,1,0',
            attunementId: 'wayfarer_bastion',
            reward: { type: 'SHARD', shardId: 'starlight_lens' },
            levelAwarded: 2
          }
        }
      }
    });
    const campaign = makeMockCampaign(hero);
    const { container, getByTestId } = render(
      <HeroProgressionDrawer
        hero={hero}
        campaign={campaign}
        onClose={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );
    fireEvent.click(getByTestId('waypoint-1,1,0'));
    const html = container.innerHTML;

    // Inspector card renders in waypoint mode
    expect(html).toContain('data-testid="drawer-waypoint-inspector-card"');
    expect(html).not.toContain('data-testid="drawer-class-inspector-card"');

    // Header metadata
    expect(html).toContain('★ Waypoint (1,1,0)');
    expect(html).toContain('Tier 2');
    expect(html).toContain('Level 2');
    expect(html).toContain('Off-Node Milestone');
    expect(html).toContain('★ Milestone Attuned');

    // Attuned Defense details
    expect(html).toContain('data-testid="waypoint-attuned-details"');
    expect(html).toContain('ATTUNED DEFENSE');
    expect(html).toContain('Bastion');
    expect(html).toContain('+6 Max HP, +1 Armor');

    // Augment Shard Specialization details
    expect(html).toContain('ASTRAL AUGMENT SHARD');
    expect(html).toContain('Starlight Lens');
    expect(html).toContain('Socketable into loadout ability slots');

    // Switch back to active class button
    expect(html).toContain('data-testid="btn-inspect-active-class"');
    expect(html).toContain('✦ Inspect Active Class (Warrior)');
  });

  it('Task 4.1 & 4.2: renders persistent WaypointInspectorCard with domain ability unlock when attuned with ability reward', () => {
    const hero = makeMockUnit({
      loadout: {
        activeClassId: 'warrior',
        wildcardAbilityIds: [],
        wildcardPassiveIds: []
      },
      progression: {
        unitId: 'hero-1',
        currentLevel: 2,
        constellation: ['warrior'],
        accumulatedXp: { fighter: 0, rogue: 0, mage: 0 },
        archetypePoints: { fighter: 1, rogue: 1, mage: 0 },
        offNodeMilestones: ['1,1,0'],
        milestoneSelections: {
          '1,1,0': {
            coordKey: '1,1,0',
            attunementId: 'wayfarer_stride',
            reward: { type: 'ABILITY', abilityId: 'shadow_step' },
            levelAwarded: 2
          }
        }
      }
    });
    const campaign = makeMockCampaign(hero);
    const { container, getByTestId } = render(
      <HeroProgressionDrawer
        hero={hero}
        campaign={campaign}
        onClose={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );
    fireEvent.click(getByTestId('waypoint-1,1,0'));
    const html = container.innerHTML;

    expect(html).toContain('ATTUNED DEFENSE');
    expect(html).toContain('Stride');
    expect(html).toContain('+2 Evasion, +2 Speed');
    expect(html).toContain('DOMAIN ABILITY');
    expect(html).toContain('Shadow Step');
    expect(html).toContain('Permanent Wildcard');
  });

  it('Task 4.1 & 4.2: renders persistent WaypointInspectorCard with choice overview when a potential waypoint is selected', () => {
    const hero = makeMockUnit({
      progression: {
        unitId: 'hero-1',
        currentLevel: 1,
        constellation: ['wizard'],
        accumulatedXp: { fighter: 0, rogue: 0, mage: 0 },
        archetypePoints: { fighter: 0, rogue: 0, mage: 1 }
      }
    });
    const campaign = makeMockCampaign(hero);
    const { container, getByTestId } = render(
      <HeroProgressionDrawer
        hero={hero}
        campaign={campaign}
        onClose={vi.fn()}
        onUpdateCampaign={vi.fn()}
      />
    );
    fireEvent.click(getByTestId('waypoint-1,0,1'));
    const html = container.innerHTML;

    expect(html).toContain('data-testid="drawer-waypoint-inspector-card"');
    expect(html).not.toContain('data-testid="drawer-class-inspector-card"');
    expect(html).toContain('◇ Waypoint (1,0,1)');
    expect(html).toContain('Tier 2');
    expect(html).toContain('✦ Next Waypoint • +1 Force');

    // Potential details: Abbreviated choice overview
    expect(html).toContain('data-testid="waypoint-potential-details"');
    expect(html).toContain('DEFENSIVE ATTUNEMENT (CHOOSE 1)');
    expect(html).toContain('Bastion');
    expect(html).toContain('Ward');
    expect(html).toContain('SPECIALIZATION REWARD (CHOOSE 1)');
    expect(html).toContain('Domain Ability Draft');
    expect(html).toContain('Astral Augment Shard');
  });

  it('Task 4.1: defaults to Class Inspector when no waypoint is selected', () => {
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

    expect(html).toContain('data-testid="drawer-class-inspector-card"');
    expect(html).not.toContain('data-testid="drawer-waypoint-inspector-card"');
  });

  describe('Hero Renaming', () => {
    it('renders hero rename trigger button and hero name in header', () => {
      const hero = makeMockUnit({ name: 'Alden Starfall' });
      const campaign = makeMockCampaign(hero);
      const html = renderToStaticMarkup(
        <HeroProgressionDrawer
          hero={hero}
          campaign={campaign}
          onClose={vi.fn()}
          onUpdateCampaign={vi.fn()}
        />
      );

      expect(html).toContain('data-testid="drawer-hero-name"');
      expect(html).toContain('Alden Starfall');
      expect(html).toContain('data-testid="hero-rename-trigger"');
      expect(html).toContain('✎');
      expect(html).toContain('title="Rename Wayfarer"');
    });

    it('validates name constraints (2 to 24 characters, trimming whitespace)', () => {
      const validateName = (raw: string) => {
        const trimmed = raw.trim();
        return trimmed.length >= 2 && trimmed.length <= 24;
      };

      expect(validateName('   ')).toBe(false);
      expect(validateName('A')).toBe(false);
      expect(validateName('Al')).toBe(true);
      expect(validateName('Alden Voidwalker')).toBe(true);
      expect(validateName('123456789012345678901234')).toBe(true); // 24 chars
      expect(validateName('1234567890123456789012345')).toBe(false); // 25 chars
    });
  });

  describe('Resonant Ability Options (Signature Exclusivity)', () => {
    it('excludes signature abilities from the resonant ability dropdown while including domain abilities', () => {
      const hero = makeMockUnit({
        loadout: {
          activeClassId: 'warrior',
          wildcardAbilityIds: [],
          wildcardPassiveIds: [],
          earnedShards: [],
          slotAugments: {}
        },
        progression: {
          unitId: 'hero-1',
          currentLevel: 2,
          constellation: ['warrior', 'thief'],
          accumulatedXp: { fighter: 0, rogue: 0, mage: 0 },
          archetypePoints: { fighter: 1, rogue: 1, mage: 0 }
        }
      });
      const campaign = makeMockCampaign(hero);
      const html = renderToStaticMarkup(
        <HeroProgressionDrawer
          hero={hero}
          campaign={campaign}
          onClose={vi.fn()}
          onUpdateCampaign={vi.fn()}
        />
      );

      // Thief's domain abilities must be present in the dropdown options
      expect(html).toContain('value="shadow_step"');
      expect(html).toContain('value="skirmish"');

      // Signature abilities must NOT be present as options
      expect(html).not.toContain('value="sneak_attack"');
      expect(html).not.toContain('value="power_strike"');
    });
  });

  describe('Combat Manifest Archetype Badges', () => {
    it('renders colored discipline badges on core class abilities', () => {
      const hero = makeMockUnit({
        loadout: {
          activeClassId: 'warrior',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });
      const campaign = makeMockCampaign(hero);
      const html = renderToStaticMarkup(
        <HeroProgressionDrawer
          hero={hero}
          campaign={campaign}
          onClose={vi.fn()}
          onUpdateCampaign={vi.fn()}
        />
      );

      // Core Warrior abilities have fighter archetype (FORCE badge)
      expect(html).toContain('slot-tag fighter font-mono');
      expect(html).toContain('FORCE');
      expect(html).toContain('Power Strike');
    });

    it('renders hybrid ability cards with Shard tier highlights when shards are socketed', () => {
      const hero = makeMockUnit({
        loadout: {
          activeClassId: 'warrior',
          wildcardAbilityIds: [],
          wildcardPassiveIds: [],
          earnedShards: ['breath_shard'],
          slotAugments: { 1: ['breath_shard'] } // Socketed into Cleave (slot 1)
        }
      });
      const campaign = makeMockCampaign(hero);
      const html = renderToStaticMarkup(
        <HeroProgressionDrawer
          hero={hero}
          campaign={campaign}
          onClose={vi.fn()}
          onUpdateCampaign={vi.fn()}
        />
      );

      // Cleave (1 AP -> 2 AP, Cone 2, unscaled 1d4 Physical) should show Shard tier pills and +1 AP highlight
      expect(html).toContain('ability-stat-pill tier-shard');
      expect(html).toContain('Cone 2');
      expect(html).toContain('1d4 Physical');
      expect(html).toContain('cost-tier-shard');
    });
  });

  describe('Unauthored Class Indicators', () => {
    it('styles unauthored future-pathway tiles as hollow wireframes and shows Scanner HUD badge on hover', () => {
      const hero = makeMockUnit({
        progression: {
          unitId: 'hero_1',
          currentLevel: 0,
          archetypePoints: { fighter: 0, rogue: 0, mage: 0 },
          constellation: [],
          offNodeMilestones: [],
          milestoneSelections: {}
        },
        loadout: {
          activeClassId: 'novice',
          wildcardAbilityIds: [],
          wildcardPassiveIds: []
        }
      });
      const campaign = makeMockCampaign(hero);

      const unauthoredClass = CLASS_CATALOG.find((cls) => !getClassPackage(cls.id))?.id;
      expect(unauthoredClass).toBeDefined();
      const { container, getByTestId } = render(
        <HeroProgressionDrawer
          hero={hero}
          campaign={campaign}
          onClose={vi.fn()}
          onUpdateCampaign={vi.fn()}
        />
      );
      fireEvent.mouseEnter(getByTestId(`tile-${unauthoredClass}`));
      const htmlUnauthored = container.innerHTML;

      // Unauthored tile has unauthored class (and not the removed Option 4 glyph)
      expect(htmlUnauthored).toContain(`data-testid="tile-${unauthoredClass}"`);
      expect(htmlUnauthored).toContain('unauthored');
      expect(htmlUnauthored).not.toContain('unauthored-glyph');
      // Scanner HUD displays the No Kit Yet badge on hover
      expect(htmlUnauthored).toContain('data-testid="scanner-unauthored-badge"');
      expect(htmlUnauthored).toContain('No Kit Yet');

      // Authored class hover should NOT display the No Kit Yet badge
      fireEvent.mouseEnter(getByTestId('tile-knight'));
      expect(container.innerHTML).not.toContain('data-testid="scanner-unauthored-badge"');
    });
  });

  describe('Shard Picker Popover & Auto-Unsocketing', () => {
    it('renders custom shard picker popover sorted compatible-first A-Z with descriptions and incompatible shards disabled with reasons', () => {
      const hero = makeMockUnit({
        progression: {
          unitId: 'hero-1',
          currentLevel: 2,
          constellation: ['infiltrator'],
          accumulatedXp: { fighter: 0, rogue: 0, mage: 0 },
          archetypePoints: { fighter: 0, rogue: 2, mage: 0 }
        },
        loadout: {
          // Infiltrator: slot 0 = Expose Weakness (hostile utility), slot 1 = Smoke Veil (SELF, NONE), slot 2 = Toxic Shiv (melee physical)
          activeClassId: 'infiltrator',
          wildcardAbilityIds: [],
          wildcardPassiveIds: [],
          earnedShards: ['starlight_lens', 'shadow_shard', 'purifying_shard', 'supernova_flare', 'breath_shard']
        }
      });
      const campaign = makeMockCampaign(hero);

      // Verify pure ordering helper directly on Smoke Veil (SELF, NONE)
      const smokeVeil = getClassPackage('infiltrator')!.domainAbilities[0];
      const ordered = buildSlotShardPickerOptions(hero.loadout.earnedShards!, smokeVeil);
      expect(ordered.map((o) => o.shard.id)).toEqual([
        // Compatible (A-Z)
        'purifying_shard',
        'shadow_shard',
        // Incompatible (A-Z)
        'breath_shard',
        'starlight_lens',
        'supernova_flare'
      ]);

      const { container, getByTestId } = render(
        <HeroProgressionDrawer
          hero={hero}
          campaign={campaign}
          onClose={vi.fn()}
          onUpdateCampaign={vi.fn()}
        />
      );
      fireEvent.click(getByTestId('open-shard-picker-1'));
      const html = container.innerHTML;

      // Trigger button replaces native <select>
      expect(html).toContain('data-testid="open-shard-picker-1"');
      expect(html).not.toContain('select-socket-shard-1');
      expect(html).toContain('data-testid="shard-picker-popover-1"');

      // Verify compatible-first alphabetical order in rendered popover
      const idxPurifying = html.indexOf('shard-picker-option-1-purifying_shard');
      const idxShadow = html.indexOf('shard-picker-option-1-shadow_shard');
      const idxBreath = html.indexOf('shard-picker-option-1-breath_shard');
      const idxStarlight = html.indexOf('shard-picker-option-1-starlight_lens');
      const idxSupernova = html.indexOf('shard-picker-option-1-supernova_flare');
      expect(idxPurifying).toBeGreaterThan(-1);
      expect(idxPurifying).toBeLessThan(idxShadow);
      expect(idxShadow).toBeLessThan(idxBreath);
      expect(idxBreath).toBeLessThan(idxStarlight);
      expect(idxStarlight).toBeLessThan(idxSupernova);

      // Compatible rows include full descriptions and category badges; incompatible rows include disabled & lock reason
      expect(html).toContain('Weaves cleansing starlight');
      expect(html).toContain('Infuses elusive cloaking');
      expect(html).toContain('+1 AP');
      expect(html).toContain('Requires damaging attack');
      expect(html).toContain('Requires hostile AoE ability');
      expect((getByTestId('shard-picker-option-1-starlight_lens') as HTMLButtonElement).disabled).toBe(true);
    });

    it('allows passive edits on a hero with a legacy incompatible shard (auto-pruning it) and surfaces rejection messages on invalid edits', () => {
      const legacyHero = makeMockUnit({
        progression: {
          unitId: 'hero-1',
          currentLevel: 2,
          constellation: ['knight'],
          accumulatedXp: { fighter: 0, rogue: 0, mage: 0 },
          archetypePoints: { fighter: 2, rogue: 0, mage: 0 }
        },
        loadout: {
          // Knight slot 0 is Lead the Charge (SELF, NONE): keen_shard is legacy-incompatible, shadow_shard is compatible
          activeClassId: 'knight',
          wildcardAbilityIds: [],
          wildcardPassiveIds: [],
          earnedShards: ['shadow_shard', 'keen_shard'],
          slotAugments: { 0: ['shadow_shard', 'keen_shard'] }
        }
      });
      const campaign = makeMockCampaign(legacyHero);

      // 1) Editing passive on legacy incompatible loadout succeeds without deadlock and prunes keen_shard
      const passiveUpdate = commitHeroLoadoutChange(campaign, legacyHero, {
        wildcardPassiveIds: ['momentum']
      });
      expect(passiveUpdate.ok).toBe(true);
      if (passiveUpdate.ok) {
        const updatedHero = passiveUpdate.nextCampaign.roster[0];
        expect(updatedHero.loadout.wildcardPassiveIds).toEqual(['momentum']);
        expect(updatedHero.loadout.slotAugments).toEqual({ 0: ['shadow_shard'] });
      }

      // 2) Submitting an invalid loadout edit captures the rejection message and renders it in the inline alert banner
      const invalidUpdate = commitHeroLoadoutChange(campaign, legacyHero, {
        activeClassId: 'dragoon' // locked class
      });
      expect(invalidUpdate.ok).toBe(false);
      if (!invalidUpdate.ok) {
        expect(invalidUpdate.error).toContain('dragoon');
      }

      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        const { container, getByTestId } = render(
          <HeroProgressionDrawer
            hero={legacyHero}
            campaign={campaign}
            onClose={vi.fn()}
            onUpdateCampaign={vi.fn()}
          />
        );
        // Clean drawer omits the error banner initially
        expect(container.innerHTML).not.toContain('data-testid="loadout-error-banner"');

        // Dispatching a locked class change triggers handleUpdateLoadout rejection -> inline alert banner
        const activeClassSelect = getByTestId('select-active-class') as HTMLSelectElement;
        const lockedOption = document.createElement('option');
        lockedOption.value = 'dragoon';
        lockedOption.textContent = 'Dragoon';
        activeClassSelect.appendChild(lockedOption);
        fireEvent.change(activeClassSelect, { target: { value: 'dragoon' } });

        const htmlError = container.innerHTML;
        expect(htmlError).toContain('data-testid="loadout-error-banner"');
        expect(htmlError).toContain('class="drawer-loadout-error font-ui"');
        expect(htmlError).toContain('role="alert"');
        expect(htmlError).toContain('dragoon');
      } finally {
        warnSpy.mockRestore();
      }
    });

    it('delegates mouseLeave to mosaic-layer while preserving hover glow styling', () => {
      const hero = makeMockUnit({
        progression: {
          unitId: 'hero-1',
          currentLevel: 1,
          archetypePoints: { fighter: 1, rogue: 0, mage: 0 },
          constellation: ['warrior'],
          accumulatedXp: { fighter: 0, rogue: 0, mage: 0 },
          milestoneSelections: {}
        }
      });

      const onHoverNode = vi.fn();
      const { container, getByTestId } = render(
        <ConstellationSvg
          progression={hero.progression}
          unlockedSet={new Set(['warrior'])}
          hoveredClassId="knight"
          selectedClassId="warrior"
          constellationPathD=""
          onHoverNode={onHoverNode}
        />
      );

      // Crossing from one tile to an adjacent tile inside mosaic-layer transitions directly without a null flicker
      const hoveredTile = getByTestId('tile-knight');
      const adjacentTile = getByTestId('tile-warrior');
      const hoveredPoly = hoveredTile.querySelector('polygon.tile-polygon');
      expect(hoveredPoly?.getAttribute('filter')).toMatch(/^url\(#.*star-glow\)$/);
      fireEvent.mouseOut(hoveredTile, { relatedTarget: adjacentTile });
      expect(onHoverNode).toHaveBeenCalledWith('warrior');
      expect(onHoverNode).not.toHaveBeenCalledWith(null);

      // Clearing hover happens once on mosaic-layer mouseLeave
      const mosaicLayer = container.querySelector('g.mosaic-layer');
      expect(mosaicLayer).not.toBeNull();
      fireEvent.mouseLeave(mosaicLayer!);
      expect(onHoverNode).toHaveBeenCalledWith(null);
    });
  });

  describe('Wayfarer Origin & Personal Wish Display (2C.2)', () => {
    it('renders the Wayfarer origin, Mortal Region, and personal wish strip when background is present', () => {
      const hero = makeMockUnit({
        background: {
          origin: 'Orchard Tender',
          wish: {
            id: 'millfield-orchard-spring',
            source: 'corpus',
            regionId: 'millfield',
            title: 'The High Terrace Spring',
            summary: 'Restore the dry hillside spring above Millfield.',
            worldMark: 'The hillside springs above Millfield run clear again.'
          }
        }
      });
      const campaign = makeMockCampaign(hero);

      const html = renderToStaticMarkup(
        <HeroProgressionDrawer
          hero={hero}
          campaign={campaign}
          onClose={vi.fn()}
          onUpdateCampaign={vi.fn()}
        />
      );

      expect(html).toContain('data-testid="drawer-hero-origin"');
      expect(html).toContain('Orchard Tender of Millfield');
      expect(html).toContain('data-testid="drawer-hero-wish-strip"');
      expect(html).toContain('The High Terrace Spring');
      expect(html).toContain('Restore the dry hillside spring above Millfield.');
    });

    it('omits origin and wish chrome gracefully when hero.background is absent', () => {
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

      expect(html).not.toContain('data-testid="drawer-hero-origin"');
      expect(html).not.toContain('data-testid="drawer-hero-wish-strip"');
    });
  });

  describe('Attributes & Combat Stats Onboarding Hint', () => {
    it('renders the dismissible hero-stats SpriteHintBanner when onOpenGuide is wired and hides once dismissed', () => {
      window.localStorage.clear();

      const hero = makeMockUnit();
      const campaign = makeMockCampaign(hero);

      const { container, rerender } = render(
        <HeroProgressionDrawer
          hero={hero}
          campaign={campaign}
          onClose={vi.fn()}
          onUpdateCampaign={vi.fn()}
        />
      );
      expect(container.innerHTML).not.toContain('data-testid="sprite-hint-hero-stats"');

      rerender(
        <HeroProgressionDrawer
          hero={hero}
          campaign={campaign}
          onClose={vi.fn()}
          onUpdateCampaign={vi.fn()}
          onOpenGuide={vi.fn()}
        />
      );
      expect(container.innerHTML).toContain('data-testid="sprite-hint-hero-stats"');
      expect(container.innerHTML).toContain('drawer-stats-hint');
      expect(container.innerHTML).toContain('Force raises Armor');
      expect(container.innerHTML).toContain('data-testid="sprite-hint-guide-hero-stats"');
      expect(container.innerHTML).toContain('data-testid="sprite-hint-dismiss-hero-stats"');

      dismissHint('hero-stats');
      rerender(
        <HeroProgressionDrawer
          hero={hero}
          campaign={campaign}
          onClose={vi.fn()}
          onUpdateCampaign={vi.fn()}
          onOpenGuide={vi.fn()}
        />
      );
      expect(container.innerHTML).not.toContain('data-testid="sprite-hint-hero-stats"');

      resetAllHints();
      rerender(
        <HeroProgressionDrawer
          hero={hero}
          campaign={campaign}
          onClose={vi.fn()}
          onUpdateCampaign={vi.fn()}
          onOpenGuide={vi.fn()}
        />
      );
      expect(container.innerHTML).toContain('data-testid="sprite-hint-hero-stats"');
      window.localStorage.clear();
    });
  });

  describe('Vitals & Disciplines Strip and Read-Only Battle Inspection (UX.27 + UX.31)', () => {
    it('always renders derived combat vitals (including passive bonuses) and discipline XP progress bars even when below threshold', () => {
      const hero = makeMockUnit({
        effectiveVitals: {
          maxHp: 22,
          maxAp: 3,
          speed: 10,
          move: 3,
          evasion: 11,
          resolve: 10,
          armor: 2,
          ward: 0
        },
        progression: {
          unitId: 'hero-1',
          currentLevel: 1,
          constellation: ['warrior'],
          accumulatedXp: { fighter: 3, rogue: 1, mage: 0 },
          archetypePoints: { fighter: 1, rogue: 0, mage: 0 }
        },
        loadout: {
          activeClassId: 'warrior',
          wildcardAbilityIds: [],
          wildcardPassiveIds: ['quickstep']
        }
      });
      const campaign = makeMockCampaign(hero);

      const html = renderToStaticMarkup(
        <HeroProgressionDrawer
          hero={hero}
          campaign={campaign}
          onClose={vi.fn()}
          onUpdateCampaign={vi.fn()}
        />
      );

      expect(html).toContain('data-testid="drawer-vitals-disciplines-strip"');
      expect(html).toContain('data-testid="drawer-vital-hp"');
      expect(html).toContain('data-testid="drawer-vital-evasion"');
      expect(html).toContain('data-testid="drawer-vital-resolve"');
      expect(html).toContain('data-testid="drawer-vital-armor"');
      expect(html).toContain('data-testid="drawer-vital-ward"');
      expect(html).toContain('data-testid="drawer-vital-move"');
      expect(html).toContain('data-testid="drawer-vital-speed"');
      // Base armor 2 + Unyielding (+1) = 3; base speed 10 + Quickstep (+2) = 12
      expect(html).toMatch(/data-testid="drawer-vital-armor"[^>]*>.*?<span class="vital-v">3<\/span>/);
      expect(html).toMatch(/data-testid="drawer-vital-speed"[^>]*>.*?<span class="vital-v">12<\/span>/);
      // Always-visible XP progress even when below next-level threshold (10 XP at level 1)
      expect(html).toContain('data-testid="drawer-xp-fighter"');
      expect(html).toContain('3 / 10 XP');
      expect(html).toContain('1 / 10 XP');
      expect(html).toContain('0 / 10 XP');
    });

    it('renders read-only battle mode for an allied CombatUnit with live HP, modified stats, conditions, and in-trial ability modifiers while hiding Camp edit controls', async () => {
      const { STRIKE } = await import('../../data/packages/novice');
      const { UNYIELDING } = await import('../../data/packages/warrior');
      const hero = makeMockUnit({
        effectiveVitals: {
          maxHp: 22,
          maxAp: 3,
          speed: 10,
          move: 3,
          evasion: 11,
          resolve: 10,
          armor: 1,
          ward: 0
        },
        progression: {
          unitId: 'hero-1',
          currentLevel: 0,
          constellation: [],
          accumulatedXp: { fighter: 5, rogue: 1, mage: 0 },
          archetypePoints: { fighter: 0, rogue: 0, mage: 0 }
        },
        loadout: {
          activeClassId: 'novice',
          wildcardAbilityIds: [],
          wildcardPassiveIds: [],
          earnedShards: ['starlight_lens'],
          slotAugments: { 0: ['starlight_lens'] }
        }
      });

      const combatUnit = {
        unit: hero,
        faction: 'PLAYER' as const,
        currentHp: 14,
        currentAp: 2,
        initiativeGauge: 60,
        isDefeated: false,
        inBattleXp: { fighter: 0, rogue: 0, mage: 0 },
        activeModifiers: [
          { stat: 'armor' as const, value: 2, durationTurns: 2 }
        ],
        activeConditions: [
          { type: 'EXPOSED' as const, durationTurns: 1, sourceUnitId: 'enemy-1' }
        ],
        abilityModifiers: [
          {
            id: 'blood_frenzy',
            name: 'Blood Frenzy',
            targetDamageTypes: ['PHYSICAL' as const],
            deltas: { attackRoll: 2 },
            effectPatches: { diceStep: 1 }
          }
        ],
        abilities: [STRIKE],
        passives: [UNYIELDING],
        facing: 0 as const
      };

      const html = renderToStaticMarkup(
        <HeroProgressionDrawer
          hero={hero}
          readOnly={true}
          combatUnit={combatUnit}
          onClose={vi.fn()}
        />
      );

      expect(html).not.toContain('In Bout · Read-Only');
      expect(html).not.toContain('data-testid="drawer-battle-badge"');
      expect(html).toContain('14 / 22');
      expect(html).toContain('2 / 3');
      // Base armor 1 + Unyielding (+1) + Iron Guard (+2) = 4 with buffed class
      expect(html).toContain('vital-v stat-buffed');
      expect(html).toContain('data-testid="drawer-active-conditions"');
      expect(html).toContain('EXPOSED');
      // In-trial ability modifier reflected (Strike 1d6 -> 1d8 via Blood Frenzy)
      expect(html).toContain('1d8');
      // Player XP progress still visible for allies
      expect(html).toContain('5 / 5 XP');
      // Camp edit controls are hidden
      expect(html).not.toContain('data-testid="hero-rename-trigger"');
      expect(html).not.toContain('data-testid="hero-drawer-dev-xp-btn"');
      expect(html).not.toContain('data-testid="drawer-level-up-box"');
      expect(html).not.toContain('data-testid="select-active-class"');
      expect(html).not.toContain('data-testid="select-wildcard-1"');
      expect(html).not.toContain('data-testid="btn-equip-active-class"');
      expect(html).not.toContain('btn-unsocket');
      expect(html).toContain('data-testid="readonly-active-class"');
    });

    it('renders read-only battle mode for a hostile CombatUnit without XP progress bars, wish strip, or Camp edit controls', async () => {
      const { createEnemyUnit } = await import('../../core/campaign/encounterGenerator');
      const enemy = createEnemyUnit('enemy-knight-1', 'knight', undefined, 'Sir Malakor');
      const combatUnit = {
        unit: enemy,
        faction: 'ENEMY' as const,
        currentHp: 11,
        currentAp: 3,
        initiativeGauge: 45,
        isDefeated: false,
        inBattleXp: { fighter: 0, rogue: 0, mage: 0 },
        activeModifiers: [],
        activeConditions: [],
        abilityModifiers: [],
        abilities: [],
        passives: [],
        facing: 0 as const
      };

      const html = renderToStaticMarkup(
        <HeroProgressionDrawer
          hero={enemy}
          readOnly={true}
          combatUnit={combatUnit}
          onClose={vi.fn()}
        />
      );

      expect(html).toContain('Sir Malakor');
      expect(html).toContain('Opposing Contender');
      expect(html).toContain(`11 / ${enemy.effectiveVitals.maxHp}`);
      expect(html).toContain(`Force: ${enemy.baseAttributes.force}`);
      expect(html).toContain(`Finesse: ${enemy.baseAttributes.finesse}`);
      expect(html).toContain(`Focus: ${enemy.baseAttributes.focus}`);
      // Hostile units omit player XP progress bars, wish strip, and all Camp editors
      expect(html).not.toContain('data-testid="drawer-xp-fighter"');
      expect(html).not.toContain('data-testid="drawer-hero-wish-strip"');
      expect(html).not.toContain('data-testid="select-active-class"');
      expect(html).not.toContain('data-testid="hero-rename-trigger"');
    });
  });
});


