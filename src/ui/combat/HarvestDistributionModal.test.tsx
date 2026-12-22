import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { HarvestDistributionModal, focusLevelUpPool } from './HarvestDistributionModal';
import { createRecruit } from '../../core/units/unitFactory';

describe('HarvestDistributionModal Component & focusLevelUpPool', () => {
  const heroA = createRecruit('hero-a', 'Alden', { faction: 'PLAYER' });
  const heroB = createRecruit('hero-b', 'Brenna', { faction: 'PLAYER' });
  const heroC = createRecruit('hero-c', 'Cassian', { faction: 'PLAYER' });
  const squad = [heroA, heroB, heroC];

  describe('focusLevelUpPool algorithm', () => {
    it('concentrates XP onto the staged units closest to crossing Req XP first', () => {
      const heroWith3Frc = {
        ...heroB,
        progression: {
          ...heroB.progression,
          currentLevel: 0, // Req XP = 5
          accumulatedXp: { fighter: 3, rogue: 0, mage: 0 }
        }
      };
      const heroWith1Frc = {
        ...heroC,
        progression: {
          ...heroC.progression,
          currentLevel: 0, // Req XP = 5
          accumulatedXp: { fighter: 1, rogue: 4, mage: 0 }
        }
      };

      const retainedPool = { fighter: 6, rogue: 3, mage: 2 };
      const result = focusLevelUpPool(retainedPool, [heroA, heroWith3Frc, heroWith1Frc]);

      // Fighter (6 XP): hero-b needs 2 (gets 2 -> threshold met), hero-c needs 4 (gets 4 -> threshold met), hero-a gets 0
      expect(result['hero-b'].fighter).toBe(2);
      expect(result['hero-c'].fighter).toBe(4);
      expect(result['hero-a'].fighter).toBe(0);

      // Rogue (3 XP): hero-c needs 1 (gets 1 -> threshold met), hero-a needs 5 (gets remaining 2)
      expect(result['hero-c'].rogue).toBe(1);
      expect(result['hero-a'].rogue).toBe(2);
      expect(result['hero-b'].rogue).toBe(0);

      // Mage (2 XP): all tied at 0/5 -> deterministic squad order pours all 2 onto hero-a
      expect(result['hero-a'].mage).toBe(2);
      expect(result['hero-b'].mage).toBe(0);
      expect(result['hero-c'].mage).toBe(0);
    });

    it('allocates 100% of retained pool even when surplus exceeds every hero threshold', () => {
      const result = focusLevelUpPool({ fighter: 18, rogue: 0, mage: 0 }, squad);
      const totalAllocated =
        result['hero-a'].fighter + result['hero-b'].fighter + result['hero-c'].fighter;
      expect(totalAllocated).toBe(18);
      // Each novice needs 5 (15 total), plus 3 leftover onto leading candidate hero-a
      expect(result['hero-a'].fighter).toBe(8);
      expect(result['hero-b'].fighter).toBe(5);
      expect(result['hero-c'].fighter).toBe(5);
    });

    it('handles empty retained pool gracefully', () => {
      const result = focusLevelUpPool({ fighter: 0, rogue: 0, mage: 0 }, [heroA, heroB]);
      expect(result['hero-a']).toEqual({ fighter: 0, rogue: 0, mage: 0 });
      expect(result['hero-b']).toEqual({ fighter: 0, rogue: 0, mage: 0 });
    });

    it('handles empty unit list gracefully', () => {
      const result = focusLevelUpPool({ fighter: 5, rogue: 5, mage: 5 }, []);
      expect(result).toEqual({});
    });
  });

  describe('Markup Rendering', () => {
    it('renders VICTORY modal with Focus Level-Ups, inline focus tip, guide trigger, and disabled confirm button', () => {
      const html = renderToStaticMarkup(
        <HarvestDistributionModal
          isOpen={true}
          outcome="VICTORY"
          squadUnits={squad}
          earnedPool={{ fighter: 3, rogue: 2, mage: 1 }}
          onConfirm={vi.fn()}
          onOpenGuide={vi.fn()}
        />
      );

      expect(html).toContain('harvest-modal-backdrop');
      expect(html).toContain('Share Trail Experience');
      expect(html).toContain('✦ Bout Triumph — Bells Sound Twice!');
      expect(html).toContain('6 XP remaining to allocate');
      expect(html).toContain('⚡ Focus Level-Ups');
      expect(html).not.toContain('Distribute Evenly');
      expect(html).toContain('data-testid="harvest-focus-tip"');
      expect(html).toContain('data-testid="harvest-help-btn"');
      expect(html).toContain('data-testid="sprite-hint-harvest-xp"');
      expect(html).toContain('hero-a');
      expect(html).toContain('hero-b');
      expect(html).toContain('hero-c');
      expect(html).toContain('disabled="" data-testid="harvest-confirm-btn"');
      expect(html).toContain('✦ Return to The Nexus');
    });

    it('renders DEFEAT modal with 50% retained pool and yield messaging', () => {
      const html = renderToStaticMarkup(
        <HarvestDistributionModal
          isOpen={true}
          outcome="DEFEAT"
          squadUnits={squad}
          earnedPool={{ fighter: 5, rogue: 4, mage: 1 }}
          onConfirm={vi.fn()}
        />
      );

      expect(html).toContain('🏳️ Honorable Yield');
      expect(html).toContain('Lessons from a Tough Bout');
      expect(html).toContain('4 XP remaining to allocate');
      expect(html).toContain('⛺ Regroup at The Nexus');
    });

    it('renders immediately ready when earned pool is 0 XP', () => {
      const html = renderToStaticMarkup(
        <HarvestDistributionModal
          isOpen={true}
          outcome="VICTORY"
          squadUnits={squad}
          earnedPool={{ fighter: 0, rogue: 0, mage: 0 }}
          onConfirm={vi.fn()}
        />
      );

      expect(html).toContain('All XP distributed!');
      expect(html).not.toContain('✓ Ready to advance');
      expect(html).not.toContain('disabled="" data-testid="harvest-confirm-btn"');
    });

    it('renders unit level requirement in card header', () => {
      const html = renderToStaticMarkup(
        <HarvestDistributionModal
          isOpen={true}
          outcome="VICTORY"
          squadUnits={squad}
          earnedPool={{ fighter: 1, rogue: 0, mage: 0 }}
          onConfirm={vi.fn()}
        />
      );

      expect(html).toContain('Level 0 (Req: 5 XP)');
      expect(html).toContain('unit-level-badge');
    });

    it('renders milestone star indicator when projected archetype XP meets or exceeds threshold', () => {
      const heroWithXp = {
        ...heroA,
        progression: {
          ...heroA.progression,
          currentLevel: 0,
          accumulatedXp: { fighter: 5, rogue: 2, mage: 0 }
        }
      };

      const html = renderToStaticMarkup(
        <HarvestDistributionModal
          isOpen={true}
          outcome="VICTORY"
          squadUnits={[heroWithXp]}
          earnedPool={{ fighter: 0, rogue: 0, mage: 0 }}
          onConfirm={vi.fn()}
        />
      );

      expect(html).toContain('threshold-met');
      expect(html).toContain('milestone-star');
      expect(html).toContain('★');
    });

    it('renders tooltip on confirm wrapper when pool has unallocated points and omits footer warning text', () => {
      const html = renderToStaticMarkup(
        <HarvestDistributionModal
          isOpen={true}
          outcome="VICTORY"
          squadUnits={squad}
          earnedPool={{ fighter: 2, rogue: 1, mage: 0 }}
          onConfirm={vi.fn()}
        />
      );

      expect(html).toContain('data-testid="harvest-confirm-wrapper"');
      expect(html).toContain('title="Allocate all remaining XP to continue"');
      expect(html).not.toContain('harvest-status-warning');
      expect(html).not.toContain('status-warning');
    });

    it('omits tooltip on confirm wrapper when all pool points are allocated', () => {
      const html = renderToStaticMarkup(
        <HarvestDistributionModal
          isOpen={true}
          outcome="VICTORY"
          squadUnits={squad}
          earnedPool={{ fighter: 0, rogue: 0, mage: 0 }}
          onConfirm={vi.fn()}
        />
      );

      expect(html).toContain('data-testid="harvest-confirm-wrapper"');
      expect(html).not.toContain('title="Allocate all remaining XP to continue"');
    });

    it('renders master-detail squad dock with first unit selected by default', () => {
      const html = renderToStaticMarkup(
        <HarvestDistributionModal
          isOpen={true}
          outcome="VICTORY"
          squadUnits={squad}
          earnedPool={{ fighter: 2, rogue: 1, mage: 0 }}
          onConfirm={vi.fn()}
        />
      );

      expect(html).toContain('data-testid="harvest-main-layout"');
      expect(html).toContain('data-testid="harvest-squad-dock"');
      expect(html).toContain(`data-testid="dock-unit-${squad[0].id}"`);
      expect(html).toContain('dock-unit-item active');
      expect(html).toContain(`data-testid="harvest-inspector-${squad[0].id}"`);
    });

    it('displays milestone star in squad dock when hero reaches promotion threshold', () => {
      const heroWithXp = {
        ...heroB,
        progression: {
          ...heroB.progression,
          currentLevel: 0,
          accumulatedXp: { fighter: 5, rogue: 0, mage: 0 }
        }
      };

      const html = renderToStaticMarkup(
        <HarvestDistributionModal
          isOpen={true}
          outcome="VICTORY"
          squadUnits={[heroA, heroWithXp]}
          earnedPool={{ fighter: 0, rogue: 0, mage: 0 }}
          onConfirm={vi.fn()}
        />
      );

      expect(html).toContain(`data-testid="dock-star-${heroWithXp.id}"`);
    });

    it('displays each hero current Force, Finesse, and Focus attribute rank alongside the XP steppers', () => {
      const seasonedHero = {
        ...heroA,
        baseAttributes: { force: 2, finesse: 1, focus: 3 }
      };

      const html = renderToStaticMarkup(
        <HarvestDistributionModal
          isOpen={true}
          outcome="VICTORY"
          squadUnits={[seasonedHero]}
          earnedPool={{ fighter: 1, rogue: 1, mage: 1 }}
          onConfirm={vi.fn()}
        />
      );

      expect(html).toContain(`data-testid="stepper-rank-${seasonedHero.id}-fighter">2<`);
      expect(html).toContain(`data-testid="stepper-rank-${seasonedHero.id}-rogue">1<`);
      expect(html).toContain(`data-testid="stepper-rank-${seasonedHero.id}-mage">3<`);
    });

    it('returns null when isOpen is false', () => {
      const html = renderToStaticMarkup(
        <HarvestDistributionModal
          isOpen={false}
          outcome="VICTORY"
          squadUnits={squad}
          earnedPool={{ fighter: 2, rogue: 0, mage: 0 }}
          onConfirm={vi.fn()}
        />
      );

      expect(html).toBe('');
    });
  });
});
