// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import { OffNodeChoiceModal } from './OffNodeChoiceModal';
import { Unit } from '../../core/types/unit';

const mockWarrior: Unit = {
  id: 'unit-1',
  name: 'Alden',
  gender: 'male',
  race: 'human',
  faction: 'PLAYER',
  baseAttributes: { force: 10, finesse: 10, focus: 10 },
  effectiveVitals: {
    maxHp: 65,
    maxAp: 3,
    speed: 10,
    move: 4,
    evasion: 2,
    resolve: 2,
    armor: 2,
    ward: 0
  },
  starterAbilityIds: ['strike', 'defend'],
  progression: {
    unitId: 'unit-1',
    currentLevel: 1,
    archetypePoints: { fighter: 1, rogue: 0, mage: 0 },
    constellation: ['warrior'],
    milestoneSelections: {}
  },
  loadout: {
    activeClassId: 'warrior',
    wildcardAbilityIds: [],
    wildcardPassiveIds: []
  }
};

function advanceToShardTab(getByTestId: (id: string) => HTMLElement) {
  fireEvent.click(getByTestId('btn-attunement-wayfarer_bastion'));
  fireEvent.click(getByTestId('btn-proceed-step2'));
  fireEvent.click(getByTestId('tab-astral-shards'));
}

describe('OffNodeChoiceModal', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders Step 1 with standard attunements for a standard off-node', () => {
    const { container } = render(
      <OffNodeChoiceModal
        isOpen={true}
        hero={mockWarrior}
        archetype="ROGUE"
        targetPoints={{ fighter: 1, rogue: 1, mage: 0 }}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    const text = container.textContent ?? '';

    expect(text).toContain('Wayfarer Milestone Reached');
    expect(text).toContain("Wayfarer's Bastion");
    expect(text).toContain("Wayfarer's Stride");
    expect(text).toContain("Wayfarer's Ward");
    expect(text).toContain('FORCE');
    expect(text).toContain('FINESSE');
    expect(text).toContain('FOCUS');
    expect(text).not.toContain('FIGHTER');
    // Not a tri-centroid, so Zenith should not be present
    expect(text).not.toContain("Wayfarer's Zenith");
  });

  it('renders Wayfarer Zenith for a tri-centroid coordinate', () => {
    const { container } = render(
      <OffNodeChoiceModal
        isOpen={true}
        hero={mockWarrior}
        archetype="MAGE"
        targetPoints={{ fighter: 1, rogue: 1, mage: 1 }}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    const text = container.textContent ?? '';

    expect(text).toContain("Wayfarer's Zenith");
    expect(text).toContain('+4 Max HP, +1 Armor, +1 Ward, +1 Speed, +1 Evasion, +1 Resolve');
  });

  it('does not render when isOpen is false', () => {
    const { container } = render(
      <OffNodeChoiceModal
        isOpen={false}
        hero={mockWarrior}
        archetype="ROGUE"
        targetPoints={{ fighter: 1, rogue: 1, mage: 0 }}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    expect(container.innerHTML).toBe('');
  });

  it('renders Step 2 Astral Shards with 5 category tabs, A-Z order, compatibility/+1 AP badges, and no search bar', () => {
    const { container, getByTestId } = render(
      <OffNodeChoiceModal
        isOpen={true}
        hero={mockWarrior}
        archetype="ROGUE"
        targetPoints={{ fighter: 1, rogue: 1, mage: 0 }}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    advanceToShardTab(getByTestId);
    const html = container.innerHTML;

    expect(html).toContain('All (38)');
    expect(html).toContain('Power (9)');
    expect(html).toContain('Geometry (10)');
    expect(html).toContain('Affliction (13)');
    expect(html).toContain('Support (6)');
    expect(html).not.toContain('<input');

    // Verify alphabetical ordering in All tab (Adaptive Shard < Astral Reach < Breath Shard < Warding Shard)
    const idxAdaptive = html.indexOf('btn-astral-shard-adaptive_shard');
    const idxAstral = html.indexOf('btn-astral-shard-astral_reach');
    const idxBreath = html.indexOf('btn-astral-shard-breath_shard');
    const idxWarding = html.indexOf('btn-astral-shard-warding_shard');
    expect(idxAdaptive).toBeGreaterThan(-1);
    expect(idxAdaptive).toBeLessThan(idxAstral);
    expect(idxAstral).toBeLessThan(idxBreath);
    expect(idxBreath).toBeLessThan(idxWarding);

    // Verify +1 AP badge on Breath Shard and compatibility label
    expect(html).toContain('shard-ap-badge-breath_shard');
    expect(html).toContain('+1 AP');
    expect(html).toContain('Fits: Single-Target Attack');
  });

  it('filters shards by category tab in strict A-Z order', () => {
    const { container, getByTestId } = render(
      <OffNodeChoiceModal
        isOpen={true}
        hero={mockWarrior}
        archetype="ROGUE"
        targetPoints={{ fighter: 1, rogue: 1, mage: 0 }}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    advanceToShardTab(getByTestId);
    fireEvent.click(getByTestId('shard-category-tab-support'));
    const html = container.innerHTML;

    const supportIds = [
      'aegis_shard',
      'flourish_shard',
      'purifying_shard',
      'shadow_shard',
      'tempo_shard',
      'warding_shard'
    ];
    let prevIdx = -1;
    for (const id of supportIds) {
      const idx = html.indexOf(`btn-astral-shard-${id}`);
      expect(idx).toBeGreaterThan(prevIdx);
      prevIdx = idx;
    }
    expect(html).not.toContain('btn-astral-shard-starlight_lens');
    expect(html).not.toContain('btn-astral-shard-venom_shard');

    // Affliction tab renders all 13 affliction shards including Knockout Shard in strict A-Z order
    fireEvent.click(getByTestId('shard-category-tab-affliction'));
    const afflictionHtml = container.innerHTML;
    const idxHex = afflictionHtml.indexOf('btn-astral-shard-hex_shard');
    const idxKnockout = afflictionHtml.indexOf('btn-astral-shard-knockout_shard');
    const idxMarking = afflictionHtml.indexOf('btn-astral-shard-marking_shard');
    expect(idxHex).toBeGreaterThan(-1);
    expect(idxHex).toBeLessThan(idxKnockout);
    expect(idxKnockout).toBeLessThan(idxMarking);
    expect(afflictionHtml).toContain('Knockout Shard');
  });

  it('disables already-owned shards in their alphabetical position with an OWNED badge', () => {
    const heroWithShard: Unit = {
      ...mockWarrior,
      loadout: {
        ...mockWarrior.loadout,
        earnedShards: ['astral_reach']
      }
    };

    const { container, getByTestId } = render(
      <OffNodeChoiceModal
        isOpen={true}
        hero={heroWithShard}
        archetype="ROGUE"
        targetPoints={{ fighter: 1, rogue: 1, mage: 0 }}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    advanceToShardTab(getByTestId);
    const html = container.innerHTML;

    const idxArcing = html.indexOf('btn-astral-shard-arcing_shard');
    const idxAstral = html.indexOf('btn-astral-shard-astral_reach');
    const idxBeckoning = html.indexOf('btn-astral-shard-beckoning_shard');
    expect(idxArcing).toBeLessThan(idxAstral);
    expect(idxAstral).toBeLessThan(idxBeckoning);
    expect(html).toContain('shard-owned-badge-astral_reach');
    const ownedBtn = getByTestId('btn-astral-shard-astral_reach') as HTMLButtonElement;
    expect(ownedBtn.disabled).toBe(true);
    expect(ownedBtn.className).toContain('owned');
  });
});
