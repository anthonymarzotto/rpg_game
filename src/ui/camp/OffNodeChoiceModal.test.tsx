import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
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

describe('OffNodeChoiceModal', () => {
  it('renders Step 1 with standard attunements for a standard off-node', () => {
    const html = renderToStaticMarkup(
      <OffNodeChoiceModal
        isOpen={true}
        hero={mockWarrior}
        archetype="ROGUE"
        targetPoints={{ fighter: 1, rogue: 1, mage: 0 }}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    expect(html).toContain('Wayfarer Milestone Reached');
    expect(html).toContain("Wayfarer&#x27;s Bastion");
    expect(html).toContain("Wayfarer&#x27;s Stride");
    expect(html).toContain("Wayfarer&#x27;s Ward");
    expect(html).toContain('FORCE');
    expect(html).toContain('FINESSE');
    expect(html).toContain('FOCUS');
    expect(html).not.toContain('FIGHTER');
    // Not a tri-centroid, so Zenith should not be present
    expect(html).not.toContain("Wayfarer&#x27;s Zenith");
  });

  it('renders Wayfarer Zenith for a tri-centroid coordinate', () => {
    const html = renderToStaticMarkup(
      <OffNodeChoiceModal
        isOpen={true}
        hero={mockWarrior}
        archetype="MAGE"
        targetPoints={{ fighter: 1, rogue: 1, mage: 1 }}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    expect(html).toContain("Wayfarer&#x27;s Zenith");
    expect(html).toContain('+4 Max HP, +1 Armor, +1 Ward, +1 Speed, +1 Evasion, +1 Resolve');
  });

  it('does not render when isOpen is false', () => {
    const html = renderToStaticMarkup(
      <OffNodeChoiceModal
        isOpen={false}
        hero={mockWarrior}
        archetype="ROGUE"
        targetPoints={{ fighter: 1, rogue: 1, mage: 0 }}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    expect(html).toBe('');
  });

  it('renders Step 2 Astral Shards with 5 category tabs, A-Z order, compatibility/+1 AP badges, and no search bar', () => {
    const html = renderToStaticMarkup(
      <OffNodeChoiceModal
        isOpen={true}
        hero={mockWarrior}
        archetype="ROGUE"
        targetPoints={{ fighter: 1, rogue: 1, mage: 0 }}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
        initialStep={2}
        initialStep2Mode="SHARD"
        initialShardCategory="ALL"
      />
    );

    expect(html).toContain('All (37)');
    expect(html).toContain('Power (9)');
    expect(html).toContain('Geometry (10)');
    expect(html).toContain('Affliction (12)');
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
    const html = renderToStaticMarkup(
      <OffNodeChoiceModal
        isOpen={true}
        hero={mockWarrior}
        archetype="ROGUE"
        targetPoints={{ fighter: 1, rogue: 1, mage: 0 }}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
        initialStep={2}
        initialStep2Mode="SHARD"
        initialShardCategory="SUPPORT"
      />
    );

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
  });

  it('disables already-owned shards in their alphabetical position with an OWNED badge', () => {
    const heroWithShard: Unit = {
      ...mockWarrior,
      loadout: {
        ...mockWarrior.loadout,
        earnedShards: ['astral_reach']
      }
    };

    const html = renderToStaticMarkup(
      <OffNodeChoiceModal
        isOpen={true}
        hero={heroWithShard}
        archetype="ROGUE"
        targetPoints={{ fighter: 1, rogue: 1, mage: 0 }}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
        initialStep={2}
        initialStep2Mode="SHARD"
        initialShardCategory="ALL"
      />
    );

    const idxArcing = html.indexOf('btn-astral-shard-arcing_shard');
    const idxAstral = html.indexOf('btn-astral-shard-astral_reach');
    const idxBeckoning = html.indexOf('btn-astral-shard-beckoning_shard');
    expect(idxArcing).toBeLessThan(idxAstral);
    expect(idxAstral).toBeLessThan(idxBeckoning);
    expect(html).toContain('shard-owned-badge-astral_reach');
    expect(html).toMatch(/<button type="button" disabled="" class="offnode-shard-card\s+owned" data-testid="btn-astral-shard-astral_reach">/);
  });
});
