import { describe, it, expect } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { parseCombatLogMessage, CombatLogPanel, presentEffectOutcome, formatD20Roll } from './CombatLogPanel';
import { CombatLogEntry } from '../../core/combat/types';

describe('parseCombatLogMessage', () => {
  it('parses universal move action entry', () => {
    const entry: CombatLogEntry = {
      turnNumber: 1,
      actorUnitId: 'player-warrior',
      actionId: 'move',
      message: 'Alden (Warrior) moved to (1, 0). [Remaining AP: 2]',
      metadata: {
        type: 'MOVE',
        actor: 'Alden (Warrior)',
        coord: { q: 1, r: 0 },
        remainingAp: 2
      }
    };

    const parsed = parseCombatLogMessage(entry);
    expect(parsed.type).toBe('MOVE');
    if (parsed.type === 'MOVE') {
      expect(parsed.actor).toBe('Alden (Warrior)');
      expect(parsed.isPlayer).toBe(true);
      expect(parsed.coord).toEqual({ q: 1, r: 0 });
      expect(parsed.remainingAp).toBe(2);
      expect(parsed.turn).toBe(1);
    }
  });

  it('parses real engine damaging attack with mitigation and breakdown', () => {
    const entry: CombatLogEntry = {
      turnNumber: 2,
      actorUnitId: 'player-warrior',
      actionId: 'power_strike',
      message:
        'Alden (Warrior) used Power Strike on Bandit Brute A: [d20: 16+1 vs DC 11 -> HIT] [Damage: 1d6(4)+0 - 0 Armor -> 4] (HP: 16/20)',
      metadata: {
        type: 'ATTACK',
        actor: 'Alden (Warrior)',
        ability: 'Power Strike',
        target: 'Bandit Brute A',
        d20: '16+1',
        defenseTarget: 11,
        hitOutcome: 'HIT',
        damageTotal: '4',
        damageBreakdown: '1d6(4)+0 - 0 Armor',
        targetHp: 16,
        targetMaxHp: 20
      }
    };

    const parsed = parseCombatLogMessage(entry);
    expect(parsed.type).toBe('ATTACK');
    if (parsed.type === 'ATTACK') {
      expect(parsed.actor).toBe('Alden (Warrior)');
      expect(parsed.isPlayer).toBe(true);
      expect(parsed.ability).toBe('Power Strike');
      expect(parsed.target).toBe('Bandit Brute A');
      expect(parsed.d20).toBe('16+1');
      expect(parsed.defenseTarget).toBe(11);
      expect(parsed.hitOutcome).toBe('HIT');
      expect(parsed.damageTotal).toBe('4');
      expect(parsed.damageBreakdown).toBe('1d6(4)+0 - 0 Armor');
      expect(parsed.targetHp).toBe(16);
      expect(parsed.targetMaxHp).toBe(20);
    }
  });

  it('parses critical hit attack entry', () => {
    const entry: CombatLogEntry = {
      turnNumber: 3,
      actorUnitId: 'player-thief',
      actionId: 'sneak_attack',
      message:
        'Lyra (Thief) used Sneak Attack on Bandit Skirmisher B: [d20: 20+2 vs DC 12 -> CRITICAL_HIT] [Damage: 2d6(6, 6)+2 - 0 Armor -> 14] (HP: 0/20)',
      metadata: {
        type: 'ATTACK',
        actor: 'Lyra (Thief)',
        ability: 'Sneak Attack',
        target: 'Bandit Skirmisher B',
        d20: '20+2',
        defenseTarget: 12,
        hitOutcome: 'CRITICAL_HIT',
        damageTotal: '14',
        damageBreakdown: '2d6(6, 6)+2 - 0 Armor',
        targetHp: 0,
        targetMaxHp: 20
      }
    };

    const parsed = parseCombatLogMessage(entry);
    expect(parsed.type).toBe('ATTACK');
    if (parsed.type === 'ATTACK') {
      expect(parsed.hitOutcome).toBe('CRITICAL_HIT');
      expect(parsed.damageTotal).toBe('14');
      expect(parsed.targetHp).toBe(0);
    }
  });

  it('parses miss attack entry', () => {
    const entry: CombatLogEntry = {
      turnNumber: 1,
      actorUnitId: 'dummy-a',
      actionId: 'strike',
      message:
        'Bandit Brute A used Strike on Alden (Warrior): [d20: 4+1 vs DC 13 -> MISS] [Damage: 0 (Miss)] (HP: 20/20)',
      metadata: {
        type: 'ATTACK',
        actor: 'Bandit Brute A',
        ability: 'Strike',
        target: 'Alden (Warrior)',
        d20: '4+1',
        defenseTarget: 13,
        hitOutcome: 'MISS',
        damageTotal: '0',
        damageBreakdown: '0 (Miss)',
        targetHp: 20,
        targetMaxHp: 20
      }
    };

    const parsed = parseCombatLogMessage(entry);
    expect(parsed.type).toBe('ATTACK');
    if (parsed.type === 'ATTACK') {
      expect(parsed.isPlayer).toBe(false);
      expect(parsed.hitOutcome).toBe('MISS');
      expect(parsed.damageTotal).toBe('0');
      expect(parsed.targetHp).toBe(20);
    }
  });

  it('parses attack with secondary details such as knockback and wall collision', () => {
    const entry: CombatLogEntry = {
      turnNumber: 2,
      actorUnitId: 'player-warrior',
      actionId: 'shield_bash',
      message:
        'Alden (Warrior) used Shield Bash on Bandit Brute A: [d20: 15+1 vs DC 11 -> HIT] [Damage: 1d6(5)+1 - 1 Armor -> 5] (HP: 15/20) 💥 [Knockback Collision: Slammed into Map Boundary! Took +1 collision damage.]',
      metadata: {
        type: 'ATTACK',
        actor: 'Alden (Warrior)',
        ability: 'Shield Bash',
        target: 'Bandit Brute A',
        d20: '15+1',
        defenseTarget: 11,
        hitOutcome: 'HIT',
        damageTotal: '5',
        damageBreakdown: '1d6(5)+1 - 1 Armor',
        targetHp: 15,
        targetMaxHp: 20,
        effects: [{ kind: 'COLLISION', collisionType: 'BOUNDARY', damage: 0 }]
      }
    };

    const parsed = parseCombatLogMessage(entry);
    expect(parsed.type).toBe('ATTACK');
    if (parsed.type === 'ATTACK') {
      expect(parsed.effects).toEqual([{ kind: 'COLLISION', collisionType: 'BOUNDARY', damage: 0 }]);
    }
  });

  it('parses hex ground AoE attack entry with (Total) damage tag and spellcast score', () => {
    const entry: CombatLogEntry = {
      turnNumber: 2,
      actorUnitId: 'player-wizard',
      actionId: 'arcane_blast',
      message:
        'Vael (Wizard) cast Arcane Blast at hex (2, 0): [Spellcast roll: 14+2 -> score 16] 💥 [Blast: Bandit Brute -4 (16/20 HP)]',
      metadata: {
        type: 'ATTACK',
        actor: 'Vael (Wizard)',
        ability: 'Arcane Blast',
        target: 'hex (2, 0)',
        d20: '14+2',
        totalScore: 16,
        isAreaTarget: true,
        hitOutcome: 'SOLID_HIT',
        damageTotal: '4',
        effects: [
          {
            kind: 'COLLATERAL_HIT',
            sourceLabel: 'Blast',
            targetName: 'Bandit Brute',
            damage: 4,
            damageType: 'MAGICAL',
            hitOutcome: 'SOLID_HIT',
            defenseTarget: 11,
            targetHp: 16,
            targetMaxHp: 20
          }
        ]
      }
    };

    const parsed = parseCombatLogMessage(entry);
    expect(parsed.type).toBe('ATTACK');
    if (parsed.type === 'ATTACK') {
      expect(parsed.isAreaTarget).toBe(true);
      expect(parsed.d20).toBe('14+2');
      expect(parsed.totalScore).toBe(16);
      expect(parsed.defenseTarget).toBeUndefined();
      expect(parsed.damageTotal).toBe('4');
    }

    const html = renderToStaticMarkup(
      React.createElement(CombatLogPanel, {
        logEntries: [entry],
        turnNumber: 2
      })
    );

    expect(html).toContain('hex (2, 0)');
    expect(html).toContain('4');
    expect(html).toContain('(Total)');
    expect(html).toContain('roll-outcome-hit');
    expect(html).toContain('✓</span> 16');
    expect(html).not.toContain('SOLID_HIT');
    expect(html).toContain('Solid Hit');
    expect(html).not.toContain('Spellcast Roll &amp; Score');
    expect(html).toContain('Blast: Bandit Brute -4');
    expect(html).toContain('effect-badge-tooltip');
  });

  it('parses buff/ward ability entry with status tag', () => {
    const entry: CombatLogEntry = {
      turnNumber: 1,
      actorUnitId: 'player-wizard',
      actionId: 'minor_ward',
      message: 'Vael (Wizard) used Minor Ward. +2 Armor (2t)',
      metadata: {
        type: 'BUFF',
        actor: 'Vael (Wizard)',
        ability: 'Minor Ward',
        effects: [
          {
            kind: 'MODIFIER',
            label: 'Armor Buff',
            entries: [{ stat: 'Armor', value: 2 }],
            durationTurns: 2
          }
        ]
      }
    };

    const parsed = parseCombatLogMessage(entry);
    expect(parsed.type).toBe('BUFF');
    if (parsed.type === 'BUFF') {
      expect(parsed.actor).toBe('Vael (Wizard)');
      expect(parsed.ability).toBe('Minor Ward');
      expect(parsed.target).toBeUndefined();
      expect(parsed.effects).toHaveLength(1);
    }
  });

  it('parses targeted buff/debuff ability entry with target', () => {
    const entry: CombatLogEntry = {
      turnNumber: 2,
      actorUnitId: 'player-witch',
      actionId: 'witchs_talisman',
      message: "Morrigan (Witch) used Witch's Talisman on Alden (Warrior). +2 Initiative (2t)",
      metadata: {
        type: 'BUFF',
        actor: 'Morrigan (Witch)',
        ability: "Witch's Talisman",
        target: 'Alden (Warrior)',
        effects: [
          {
            kind: 'MODIFIER',
            label: 'Speed Buff',
            entries: [{ stat: 'Initiative', value: 2 }],
            durationTurns: 2
          }
        ]
      }
    };

    const parsed = parseCombatLogMessage(entry);
    expect(parsed.type).toBe('BUFF');
    if (parsed.type === 'BUFF') {
      expect(parsed.actor).toBe('Morrigan (Witch)');
      expect(parsed.ability).toBe("Witch's Talisman");
      expect(parsed.target).toBe('Alden (Warrior)');
      expect(parsed.effects).toHaveLength(1);
    }
  });

  it('falls back to generic on unrecognized or generic actions', () => {
    const entry: CombatLogEntry = {
      turnNumber: 5,
      actorUnitId: 'dummy-a',
      actionId: 'special',
      message: 'A mysterious omen echoes through the arena.',
      metadata: {
        type: 'GENERIC',
        actor: 'dummy-a',
        text: 'A mysterious omen echoes through the arena.'
      }
    };

    const parsed = parseCombatLogMessage(entry);
    expect(parsed.type).toBe('GENERIC');
    if (parsed.type === 'GENERIC') {
      expect(parsed.rawMessage).toBe('A mysterious omen echoes through the arena.');
    }
  });

  it('safely handles empty or malformed entries with action not defined fallback', () => {
    const parsed = parseCombatLogMessage({
      turnNumber: 1,
      actorUnitId: '',
      actionId: '',
      message: '',
      metadata: {
        type: 'GENERIC'
      }
    });
    expect(parsed.type).toBe('GENERIC');
    expect(parsed.rawMessage).toBe('This action is not yet defined');
  });

  it('falls back gracefully when metadata is missing on legacy or untyped entry', () => {
    const parsed = parseCombatLogMessage({
      turnNumber: 1,
      actorUnitId: '',
      actionId: '',
      message: ''
    } as unknown as CombatLogEntry);
    expect(parsed.type).toBe('GENERIC');
    expect(parsed.rawMessage).toBe('This action is not yet defined');
  });

  it('parses UTILITY entry with collision damage and secondary collision detail', () => {
    const entry: CombatLogEntry = {
      turnNumber: 2,
      actorUnitId: 'player-sorcerer',
      actionId: 'gust',
      message:
        'Sorcerer used Gust on Goblin. 💥 [Knockback Collision: Slammed into Obstacle! Took +2 collision damage.]',
      metadata: {
        type: 'UTILITY',
        actor: 'Sorcerer',
        ability: 'Gust',
        target: 'Goblin',
        damageTotal: '2',
        targetHp: 8,
        targetMaxHp: 10,
        effects: [
          { kind: 'DISPLACEMENT', displacement: 'KNOCKBACK', toCoord: { q: 1, r: 0 } },
          { kind: 'COLLISION', collisionType: 'WALL', damage: 2 }
        ]
      }
    };

    const parsed = parseCombatLogMessage(entry);
    expect(parsed.type).toBe('UTILITY');
    if (parsed.type === 'UTILITY') {
      expect(parsed.actor).toBe('Sorcerer');
      expect(parsed.isPlayer).toBe(true);
      expect(parsed.ability).toBe('Gust');
      expect(parsed.target).toBe('Goblin');
      expect(parsed.damageTotal).toBe('2');
      expect(parsed.targetHp).toBe(8);
      expect(parsed.targetMaxHp).toBe(10);
      expect(parsed.effects).toHaveLength(2);
    }

    const html = renderToStaticMarkup(
      React.createElement(CombatLogPanel, {
        logEntries: [entry],
        turnNumber: 3
      })
    );
    expect(html).toContain('Knockback (1, 0)');
    expect(html).toContain('Wall Slam -2');
    expect(html).toContain('effect-pill-displacement');
    expect(html).toContain('effect-pill-damage');
  });

  it('parses UTILITY entry for open displacement without damage', () => {
    const entry: CombatLogEntry = {
      turnNumber: 3,
      actorUnitId: 'player-sorcerer',
      actionId: 'gust',
      message: 'Sorcerer used Gust on Goblin. Knockback to (2, 0)',
      metadata: {
        type: 'UTILITY',
        actor: 'Sorcerer',
        ability: 'Gust',
        target: 'Goblin',
        effects: [{ kind: 'DISPLACEMENT', displacement: 'KNOCKBACK', toCoord: { q: 2, r: 0 } }]
      }
    };

    const parsed = parseCombatLogMessage(entry);
    expect(parsed.type).toBe('UTILITY');
    if (parsed.type === 'UTILITY') {
      expect(parsed.damageTotal).toBeUndefined();
      expect(parsed.targetHp).toBeUndefined();
      expect(parsed.effects).toEqual([
        { kind: 'DISPLACEMENT', displacement: 'KNOCKBACK', toCoord: { q: 2, r: 0 } }
      ]);
    }
  });

  it('parses and renders diagnostic warning entries (ai_fault) as amber fault cards', () => {
    const entry: CombatLogEntry = {
      turnNumber: 3,
      actorUnitId: 'enemy-goblin',
      actionId: 'ai_fault',
      message:
        '⚠️ [AI Fault] Goblin Mage could not execute Spark: Destination is not reachable. Conserving remaining AP.',
      metadata: {
        type: 'GENERIC',
        actor: 'Goblin Mage',
        text: '⚠️ [AI Fault] Spark: Destination is not reachable'
      }
    };

    const parsed = parseCombatLogMessage(entry);
    expect(parsed.type).toBe('FAULT');
    if (parsed.type === 'FAULT') {
      expect(parsed.actor).toBe('Goblin Mage');
      expect(parsed.actionName).toBe('Spark');
      expect(parsed.isPlayer).toBe(false);
      expect(parsed.reason).toContain('Destination is not reachable');
    }

    // Render component and verify .log-fault-card markup
    const html = renderToStaticMarkup(
      React.createElement(CombatLogPanel, {
        logEntries: [entry],
        turnNumber: 3
      })
    );

    expect(html).toContain('log-fault-card');
    expect(html).toContain('⚠️ AI FAULT');
    expect(html).toContain('Goblin Mage');
    expect(html).toContain('Spark');
    expect(html).toContain('Destination is not reachable');
  });

  it('parses structured INITIATIVE log entry and renders formatted initiative card', () => {
    const entry: CombatLogEntry = {
      turnNumber: 0,
      actorUnitId: '',
      actionId: 'initiative',
      message: 'Combat begins! Initiative rolled: Alden (18), Goblin Scout (9)',
      metadata: {
        type: 'INITIATIVE',
        rolls: [
          { unitName: 'Alden', roll: 18, isPlayer: true },
          { unitName: 'Goblin Scout', roll: 9, isPlayer: false }
        ]
      }
    };

    const parsed = parseCombatLogMessage(entry);
    expect(parsed.type).toBe('INITIATIVE');
    if (parsed.type === 'INITIATIVE') {
      expect(parsed.rolls).toHaveLength(2);
      expect(parsed.rolls[0].unitName).toBe('Alden');
      expect(parsed.rolls[0].roll).toBe(18);
      expect(parsed.rolls[0].isPlayer).toBe(true);
      expect(parsed.rolls[1].unitName).toBe('Goblin Scout');
      expect(parsed.rolls[1].roll).toBe(9);
      expect(parsed.rolls[1].isPlayer).toBe(false);
    }

    const html = renderToStaticMarkup(
      React.createElement(CombatLogPanel, {
        logEntries: [entry],
        turnNumber: 1
      })
    );

    expect(html).toContain('log-initiative-card');
    expect(html).toContain('log-turn-init');
    expect(html).toContain('START');
    expect(html).toContain('🎲 INITIATIVE');
    expect(html).toContain('Opening Turn Order');
    expect(html).toContain('chip-player');
    expect(html).toContain('Alden');
    expect(html).toContain('🎲 18');
    expect(html).toContain('chip-enemy');
    expect(html).toContain('Goblin Scout');
    expect(html).toContain('🎲 9');
  });

  it('parses unstructured initiative message fallback gracefully', () => {
    const entry: CombatLogEntry = {
      turnNumber: 0,
      actorUnitId: '',
      actionId: 'initiative',
      message: 'Combat begins! Initiative rolled: Alden (20), Brenna (15), Bandit (8)',
      metadata: {
        type: 'GENERIC',
        text: 'Initiative rolled: Alden (20), Brenna (15), Bandit (8)'
      }
    };

    const parsed = parseCombatLogMessage(entry);
    expect(parsed.type).toBe('INITIATIVE');
    if (parsed.type === 'INITIATIVE') {
      expect(parsed.rolls).toHaveLength(3);
      expect(parsed.rolls[0].unitName).toBe('Alden');
      expect(parsed.rolls[0].roll).toBe(20);
      expect(parsed.rolls[0].isPlayer).toBe(true);
      expect(parsed.rolls[2].unitName).toBe('Bandit');
      expect(parsed.rolls[2].roll).toBe(8);
      expect(parsed.rolls[2].isPlayer).toBe(false);
    }
  });

  describe('PASSIVE cards (Elusive Stride and other innate traits)', () => {
    it('maps structured passive and effect outcomes to compact pill presentations', () => {
      const evasion = presentEffectOutcome({
        kind: 'MODIFIER',
        label: 'Elusive Stride',
        entries: [{ stat: 'Evasion', value: 2 }],
        durationTurns: 1
      });
      expect(evasion.pillText).toBe('+2 Evasion 1t');
      expect(evasion.tone).toBe('buff');
      expect(evasion.tooltipRows).toEqual([{ label: 'Evasion', value: '+2', tone: 'positive' }]);

      const ctb = presentEffectOutcome({
        kind: 'INITIATIVE',
        direction: 'BOOST',
        amount: 15
      });
      expect(ctb.icon).toBe('⏩');
      expect(ctb.pillText).toBe('+15 Init');
      expect(ctb.tone).toBe('buff');

      const armor = presentEffectOutcome({
        kind: 'MODIFIER',
        label: 'Armor Buff',
        entries: [{ stat: 'Armor', value: 2 }],
        durationTurns: 1
      });
      expect(armor.pillText).toBe('+2 Armor 1t');
      expect(armor.tone).toBe('buff');
    });

    it('parses typed PASSIVE metadata and renders structured effect pills', () => {
      const entry: CombatLogEntry = {
        turnNumber: 2,
        actorUnitId: 'player-infiltrator',
        actionId: 'elusive_stride',
        message: "Lyra (Infiltrator)'s Elusive Stride triggered: +2 Evasion (1t)",
        metadata: {
          type: 'PASSIVE',
          actor: 'Lyra (Infiltrator)',
          passiveName: 'Elusive Stride',
          effects: [
            {
              kind: 'MODIFIER',
              label: 'Elusive Stride',
              entries: [{ stat: 'Evasion', value: 2 }],
              durationTurns: 1
            }
          ]
        }
      };

      const parsed = parseCombatLogMessage(entry);
      expect(parsed.type).toBe('PASSIVE');
      if (parsed.type === 'PASSIVE') {
        expect(parsed.actor).toBe('Lyra (Infiltrator)');
        expect(parsed.isPlayer).toBe(true);
        expect(parsed.passiveName).toBe('Elusive Stride');
        expect(parsed.effects).toHaveLength(1);
      }

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 2
        })
      );

      expect(html).toContain('log-passive-card');
      expect(html).toContain('player-card');
      expect(html).toContain('⚡ PASSIVE');
      expect(html).toContain('Lyra (Infiltrator)');
      expect(html).toContain('Elusive Stride');
      expect(html).toContain('log-effect-pills');
      expect(html).toContain('log-effect-pill');
      expect(html).toContain('effect-pill-buff');
      expect(html).toContain('+2 Evasion 1t');
      expect(html).toContain('effect-badge-tooltip');
    });

    it('parses unstructured passive trigger message fallback into PASSIVE card', () => {
      const entry: CombatLogEntry = {
        turnNumber: 3,
        actorUnitId: 'enemy-stalker',
        actionId: 'elusive_stride',
        message: "Shadow Infiltrator's Elusive Stride triggered: 📊 [Stat Modifier: +2 EVASION for 1 turn(s)]",
        metadata: {
          type: 'GENERIC',
          actor: 'Shadow Infiltrator',
          text: 'Elusive Stride triggered: 📊 [Stat Modifier: +2 EVASION for 1 turn(s)]'
        }
      };

      const parsed = parseCombatLogMessage(entry);
      expect(parsed.type).toBe('PASSIVE');
      if (parsed.type === 'PASSIVE') {
        expect(parsed.actor).toBe('Shadow Infiltrator');
        expect(parsed.isPlayer).toBe(false);
        expect(parsed.passiveName).toBe('Elusive Stride');
      }

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 3
        })
      );

      expect(html).toContain('log-passive-card');
      expect(html).toContain('enemy-card');
      expect(html).toContain('⚡ PASSIVE');
      expect(html).toContain('Shadow Infiltrator');
    });
  });

  describe('DETECTION cards (SPOTTED! events)', () => {
    it('parses typed DETECTION metadata and renders SPOTTED! card for enemy spotting player', () => {
      const entry: CombatLogEntry = {
        turnNumber: 4,
        actorUnitId: 'enemy-novice',
        actionId: 'stealth_spotted',
        message: '⚠️ Spotted! Hollow Novice spotted Lyra in their direct field of view! Stealth broken!',
        metadata: {
          type: 'DETECTION',
          actor: 'Hollow Novice',
          target: 'Lyra',
          targetUnitId: 'player-infiltrator',
          isTurnStart: false
        }
      };

      const parsed = parseCombatLogMessage(entry);
      expect(parsed.type).toBe('DETECTION');
      if (parsed.type === 'DETECTION') {
        expect(parsed.actor).toBe('Hollow Novice');
        expect(parsed.target).toBe('Lyra');
        expect(parsed.isPlayer).toBe(false);
        expect(parsed.isTargetPlayer).toBe(true);
        expect(parsed.isTurnStart).toBe(false);
      }

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 4
        })
      );

      expect(html).toContain('log-detection-card');
      expect(html).toContain('enemy-card');
      expect(html).toContain('👁️ SPOTTED!');
      expect(html).toContain('Mid-Move');
      expect(html).toContain('Hollow Novice');
      expect(html).toContain('Lyra');
      expect(html).toContain('STEALTH BROKEN');
      expect(html).toContain('Detected in front arc field of view!');
    });

    it('parses turn-start detection and handles player spotting enemy', () => {
      const entry: CombatLogEntry = {
        turnNumber: 5,
        actorUnitId: 'player-infiltrator',
        actionId: 'stealth_spotted_turn_start',
        message: '⚠️ [Turn Start] Lyra spotted Shadow Infiltrator D in their direct field of view! Stealth broken!',
        metadata: {
          type: 'DETECTION',
          actor: 'Lyra',
          target: 'Shadow Infiltrator D',
          targetUnitId: 'enemy-infiltrator',
          isTurnStart: true
        }
      };

      const parsed = parseCombatLogMessage(entry);
      expect(parsed.type).toBe('DETECTION');
      if (parsed.type === 'DETECTION') {
        expect(parsed.isPlayer).toBe(true);
        expect(parsed.isTargetPlayer).toBe(false);
        expect(parsed.isTurnStart).toBe(true);
      }

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 5
        })
      );

      expect(html).toContain('log-detection-card');
      expect(html).toContain('player-card');
      expect(html).toContain('Turn Start');
      expect(html).toContain('Shadow Infiltrator D');
    });

    it('parses unstructured stealth spotted message fallback into DETECTION card', () => {
      const entry: CombatLogEntry = {
        turnNumber: 6,
        actorUnitId: 'enemy-novice',
        actionId: 'stealth_spotted',
        message: '⚠️ Spotted! Hollow Novice spotted Lyra in their direct field of view! Stealth broken!',
        metadata: {
          type: 'GENERIC',
          actor: 'Hollow Novice',
          text: 'Spotted Lyra in direct field of view! Stealth broken!'
        }
      };

      const parsed = parseCombatLogMessage(entry);
      expect(parsed.type).toBe('DETECTION');
      if (parsed.type === 'DETECTION') {
        expect(parsed.actor).toBe('Hollow Novice');
        expect(parsed.target).toBe('Lyra');
        expect(parsed.isTurnStart).toBe(false);
      }

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 6
        })
      );

      expect(html).toContain('log-detection-card');
      expect(html).toContain('👁️ SPOTTED!');
      expect(html).toContain('STEALTH BROKEN');
    });
  });

  describe('CONDITION_BROKEN cards (Stealth and condition loss)', () => {
    it('parses typed CONDITION_BROKEN metadata and renders 👤 STEALTH BROKEN card', () => {
      const entry: CombatLogEntry = {
        turnNumber: 3,
        actorUnitId: 'player-infiltrator',
        actionId: 'condition_removed',
        message: "Lyra (Infiltrator)'s STEALTH was broken by taking damage!",
        metadata: {
          type: 'CONDITION_BROKEN',
          actor: 'Lyra (Infiltrator)',
          condition: 'STEALTH',
          reason: 'taking damage'
        }
      };

      const parsed = parseCombatLogMessage(entry);
      expect(parsed.type).toBe('CONDITION_BROKEN');
      if (parsed.type === 'CONDITION_BROKEN') {
        expect(parsed.actor).toBe('Lyra (Infiltrator)');
        expect(parsed.isPlayer).toBe(true);
        expect(parsed.condition).toBe('STEALTH');
      }

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 3
        })
      );

      expect(html).toContain('log-condition-broken-card');
      expect(html).toContain('player-card');
      expect(html).toContain('👤 STEALTH BROKEN');
      expect(html).toContain('Lyra (Infiltrator)');
      expect(html).toContain('Concealment lost due to taking damage!');
    });

    it('parses actionId condition_removed message fallback into CONDITION_BROKEN card', () => {
      const entry: CombatLogEntry = {
        turnNumber: 4,
        actorUnitId: 'enemy-stalker',
        actionId: 'condition_removed',
        message: "Shadow Infiltrator's STEALTH was broken by taking damage!",
        metadata: {
          type: 'GENERIC',
          actor: 'Shadow Infiltrator',
          text: 'STEALTH broken by damage'
        }
      };

      const parsed = parseCombatLogMessage(entry);
      expect(parsed.type).toBe('CONDITION_BROKEN');
      if (parsed.type === 'CONDITION_BROKEN') {
        expect(parsed.actor).toBe('Shadow Infiltrator');
        expect(parsed.isPlayer).toBe(false);
        expect(parsed.condition).toBe('STEALTH');
      }

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 4
        })
      );

      expect(html).toContain('log-condition-broken-card');
      expect(html).toContain('enemy-card');
      expect(html).toContain('👤 STEALTH BROKEN');
      expect(html).toContain('Shadow Infiltrator');
    });
  });

  describe('DOT_DAMAGE cards (Turn-start condition damage)', () => {
    it('parses typed DOT_DAMAGE for Burn and renders 🔥 BURN TICK card with vitals', () => {
      const entry: CombatLogEntry = {
        turnNumber: 2,
        actorUnitId: 'player-warrior',
        actionId: 'burn',
        message: 'Alden suffered 3 BURN damage! (HP: 17/20)',
        metadata: {
          type: 'DOT_DAMAGE',
          actor: 'Alden',
          condition: 'BURN',
          damage: 3,
          targetHp: 17,
          targetMaxHp: 20
        }
      };

      const parsed = parseCombatLogMessage(entry);
      expect(parsed.type).toBe('DOT_DAMAGE');
      if (parsed.type === 'DOT_DAMAGE') {
        expect(parsed.actor).toBe('Alden');
        expect(parsed.isPlayer).toBe(true);
        expect(parsed.condition).toBe('BURN');
        expect(parsed.damage).toBe(3);
        expect(parsed.targetHp).toBe(17);
        expect(parsed.targetMaxHp).toBe(20);
      }

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 2
        })
      );

      expect(html).toContain('log-dot-card');
      expect(html).toContain('player-card');
      expect(html).toContain('🔥 BURN TICK');
      expect(html).toContain('log-burn-badge');
      expect(html).toContain('3');
      expect(html).toContain('17/20');
    });

    it('parses actionId poison message fallback into DOT_DAMAGE card with 🧪 POISON TICK', () => {
      const entry: CombatLogEntry = {
        turnNumber: 3,
        actorUnitId: 'enemy-goblin',
        actionId: 'poison',
        message: 'Goblin Scout suffered 2 POISON damage! (HP: 6/10)',
        metadata: {
          type: 'GENERIC',
          actor: 'Goblin Scout',
          text: 'Suffered 2 POISON status damage'
        }
      };

      const parsed = parseCombatLogMessage(entry);
      expect(parsed.type).toBe('DOT_DAMAGE');
      if (parsed.type === 'DOT_DAMAGE') {
        expect(parsed.actor).toBe('Goblin Scout');
        expect(parsed.isPlayer).toBe(false);
        expect(parsed.condition).toBe('POISON');
        expect(parsed.damage).toBe(2);
        expect(parsed.targetHp).toBe(6);
        expect(parsed.targetMaxHp).toBe(10);
      }

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 3
        })
      );

      expect(html).toContain('log-dot-card');
      expect(html).toContain('enemy-card');
      expect(html).toContain('🧪 POISON TICK');
      expect(html).toContain('log-poison-badge');
      expect(html).toContain('2');
      expect(html).toContain('6/10');
    });

    it('renders challenge defied into a dedicated CONDITION_BROKEN card', () => {
      const entry: CombatLogEntry = {
        turnNumber: 12,
        actorUnitId: 'enemy-infiltrator',
        actionId: 'condition_applied',
        message: 'Nebula Infiltrator defied the challenge and became EXPOSED!',
        metadata: {
          type: 'CONDITION_BROKEN',
          actor: 'Nebula Infiltrator',
          condition: 'CHALLENGED',
          reason: 'defied',
          text: 'Nebula Infiltrator defied the challenge and became EXPOSED!'
        }
      };

      const parsed = parseCombatLogMessage(entry);
      expect(parsed.type).toBe('CONDITION_BROKEN');
      if (parsed.type === 'CONDITION_BROKEN') {
        expect(parsed.actor).toBe('Nebula Infiltrator');
        expect(parsed.condition).toBe('CHALLENGED');
      }

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 12
        })
      );

      expect(html).toContain('log-condition-broken-card');
      expect(html).toContain('⚔️ CHALLENGE DEFIED');
      expect(html).toContain('Defied the challenge and became EXPOSED!');
    });

    it('renders source_defeated CONDITION_BROKEN entries with cleared badges rather than CHALLENGE DEFIED (B.15)', () => {
      const entries: CombatLogEntry[] = [
        {
          turnNumber: 4,
          actorUnitId: 'enemy-1',
          faction: 'ENEMY',
          actionId: 'condition_removed',
          message: 'Garrick was defeated — CHALLENGED cleared from Goblin!',
          metadata: {
            type: 'CONDITION_BROKEN',
            actor: 'Goblin',
            condition: 'CHALLENGED',
            reason: 'source_defeated',
            text: 'Garrick was defeated — CHALLENGED cleared from Goblin!'
          }
        },
        {
          turnNumber: 5,
          actorUnitId: 'enemy-2',
          faction: 'ENEMY',
          actionId: 'condition_removed',
          message: 'Sylvia was defeated — CHARMED cleared from Orc!',
          metadata: {
            type: 'CONDITION_BROKEN',
            actor: 'Orc',
            condition: 'CHARMED',
            reason: 'source_defeated',
            text: 'Sylvia was defeated — CHARMED cleared from Orc!'
          }
        },
        {
          turnNumber: 6,
          actorUnitId: 'player-2',
          faction: 'PLAYER',
          actionId: 'condition_removed',
          message: 'Aurelia was defeated — HENOSIS cleared from Knight!',
          metadata: {
            type: 'CONDITION_BROKEN',
            actor: 'Knight',
            condition: 'HENOSIS',
            reason: 'source_defeated',
            text: 'Aurelia was defeated — HENOSIS cleared from Knight!'
          }
        }
      ];

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: entries,
          turnNumber: 6
        })
      );

      expect(html).toContain('⚔️ CHALLENGED CLEARED');
      expect(html).toContain('💘 CHARMED CLEARED');
      expect(html).toContain('✨ HENOSIS CLEARED');
      expect(html).not.toContain('CHALLENGE DEFIED');
      expect(html).toContain('Garrick was defeated — CHALLENGED cleared from Goblin!');
    });

    it('renders attack-roll-tooltip on log-roll-chip when attackRollBreakdown is present (B.13)', () => {
      const entry: CombatLogEntry = {
        turnNumber: 3,
        actorUnitId: 'player-archer',
        actionId: 'shoot',
        message: 'Archer used Shoot on Sentry: [d20: 17 + 0 vs DC 12 -> SOLID_HIT] [Elevation: Low ground (-2)] [Damage: 4]',
        metadata: {
          type: 'ATTACK',
          actor: 'Archer',
          ability: 'Shoot',
          target: 'Sentry',
          d20: '17 + 0',
          defenseTarget: 12,
          hitOutcome: 'SOLID_HIT',
          damageTotal: '4',
          totalScore: 17,
          attackRollBreakdown: [
            { label: 'Finesse', value: 2, source: 'ATTRIBUTE' },
            { label: 'Low Ground', value: -2, source: 'ELEVATION' }
          ]
        }
      };

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 3
        })
      );

      expect(html).toContain('log-roll-chip');
      expect(html).toContain('attack-roll-tooltip');
      expect(html).toContain('Attack Roll Formula');
      expect(html).toContain('Low Ground');
      expect(html).toContain('-2');
      expect(html).toContain('Finesse');
      expect(html).toContain('+2');
    });

    it('renders damage-roll-tooltip on impact-damage when damageBreakdownComponents is present (UX.14)', () => {
      const entry: CombatLogEntry = {
        turnNumber: 4,
        actorUnitId: 'player-warrior',
        actionId: 'power_strike',
        message: 'Warrior used Power Strike on Sentry: [d20: 15 + 2 vs DC 12 -> SOLID_HIT] [Damage: 2d6(8)+2 - 3 Armor -> 7]',
        metadata: {
          type: 'ATTACK',
          actor: 'Warrior',
          ability: 'Power Strike',
          target: 'Sentry',
          d20: '15 + 2',
          defenseTarget: 12,
          hitOutcome: 'SOLID_HIT',
          damageTotal: '7',
          damageBreakdown: '2d6(8)+2 - 3 Armor -> 7',
          damageBreakdownComponents: [
            { label: 'Base Dice (2d6)', value: 8, source: 'DICE' },
            { label: 'Force Bonus', value: 2, source: 'ATTRIBUTE' },
            { label: 'Target Armor', value: -3, source: 'MITIGATION' }
          ]
        }
      };

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 4
        })
      );

      expect(html).toContain('damage-roll-tooltip');
      expect(html).toContain('Damage Breakdown');
      expect(html).toContain('Base Dice (2d6)');
      expect(html).toContain('Force Bonus');
      expect(html).toContain('Target Armor');
      expect(html).toContain('-3');
    });

    it('omits zero-value components and zero formula terms in the damage chip and tooltip', () => {
      const entry: CombatLogEntry = {
        turnNumber: 5,
        actorUnitId: 'player-rogue',
        actionId: 'strike',
        message: 'Rogue used Strike on Target: [d20: 15 + 2 vs DC 12 -> SOLID_HIT] [Damage: 1d6(4)+0 - 0 Armor -> 4]',
        metadata: {
          type: 'ATTACK',
          actor: 'Rogue',
          ability: 'Strike',
          target: 'Target',
          d20: '15 + 2',
          defenseTarget: 12,
          hitOutcome: 'SOLID_HIT',
          damageTotal: '4',
          damageBreakdown: '1d6(4)+0 - 0 Armor -> 4',
          damageBreakdownComponents: [
            { label: 'Base Dice (1d6)', value: 4, source: 'DICE' },
            { label: 'Force Bonus', value: 0, source: 'ATTRIBUTE' },
            { label: 'Target Armor', value: 0, source: 'MITIGATION' }
          ]
        }
      };

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 5
        })
      );

      expect(html).toContain('1d6(4) -&gt; 4');
      expect(html).not.toContain('(1d6(4) -&gt; 4)');
      expect(html).not.toContain('- 0 Armor');
      expect(html).not.toContain('Force Bonus');
      expect(html).not.toContain('Target Armor');
      expect(html).toContain('Base Dice (1d6)');
    });

    it('renders roll chip before damage chip with concise final results when breakdowns are present (UX.21, UX.22)', () => {
      const entry: CombatLogEntry = {
        turnNumber: 6,
        actorUnitId: 'player-fighter',
        faction: 'PLAYER',
        actionId: 'power_strike',
        message: 'Alden used Power Strike on Goblin: [d20: 17 + 4 vs DC 11 -> SOLID_HIT] [Damage: 1d6(5)+4 -> 9]',
        metadata: {
          type: 'ATTACK',
          actor: 'Alden',
          ability: 'Power Strike',
          target: 'Goblin',
          d20: '17 + 4',
          defenseTarget: 11,
          totalScore: 21,
          hitOutcome: 'SOLID_HIT',
          damageTotal: '9',
          damageBreakdown: '1d6(5)+4 -> 9',
          attackRollBreakdown: [
            { label: 'Force', value: 4, source: 'ATTRIBUTE' }
          ],
          damageBreakdownComponents: [
            { label: 'Base Dice (1d6)', value: 5, source: 'DICE' },
            { label: 'Force Bonus', value: 4, source: 'ATTRIBUTE' }
          ]
        }
      };

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 6
        })
      );

      expect(html).toContain('roll-outcome-hit');
      expect(html).toContain('✓</span> 21 vs DC 11');
      expect(html).not.toContain('log-outcome-badge');
      expect(html).toContain('Solid Hit');
      expect(html).not.toContain('SOLID_HIT');
      expect(html).not.toContain('17 + 4 vs DC 11');
      expect(html).toContain('💥 <strong>9</strong> dmg');
      expect(html.indexOf('log-roll-chip')).toBeLessThan(html.indexOf('impact-damage'));
    });

    it('renders AttackRollTooltip and concise roll chip on ground-targeted HEX spells without Spellcast Roll & Score (UX.23)', () => {
      const entry: CombatLogEntry = {
        turnNumber: 7,
        actorUnitId: 'player-dragoon',
        faction: 'PLAYER',
        actionId: 'wyrmflame_breath',
        message: 'Kael cast Wyrmflame Breath at hex (1, 0): [Spellcast roll: 13 + 2 -> score 15]',
        metadata: {
          type: 'ATTACK',
          actor: 'Kael',
          ability: 'Wyrmflame Breath',
          target: 'hex (1, 0)',
          d20: '13 + 2',
          totalScore: 15,
          isAreaTarget: true,
          hitOutcome: 'SOLID_HIT',
          damageTotal: '6',
          attackRollBreakdown: [
            { label: 'Focus', value: 2, source: 'ATTRIBUTE' }
          ],
          effects: [
            {
              kind: 'COLLATERAL_HIT',
              sourceLabel: 'Breath',
              targetName: 'Goblin',
              damage: 6,
              damageType: 'MAGICAL',
              hitOutcome: 'SOLID_HIT',
              defenseTarget: 10,
              targetHp: 4,
              targetMaxHp: 10,
              conditions: [{ condition: 'BURN', durationTurns: 2, damagePerTurn: 1 }]
            }
          ]
        }
      };

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 7
        })
      );

      expect(html).toContain('roll-outcome-hit');
      expect(html).toContain('✓</span> 15');
      expect(html).not.toContain('Score 15');
      expect(html).not.toContain('Spellcast Roll');
      expect(html).not.toContain('SOLID_HIT');
      expect(html).toContain('Solid Hit');
      expect(html).toContain('attack-roll-tooltip');
      expect(html).toContain('Focus');
      expect(html).toContain('Breath: Goblin -6 (Burn)');
      expect(html).toContain('effect-badge-tooltip');
      expect(html).toContain('Defense DC');
      expect(html).toContain('1 dmg/turn');
    });

    it('renders wrapped compact effect pills with tone styling and hover tooltips for multi-effect attacks', () => {
      const entry: CombatLogEntry = {
        turnNumber: 4,
        actorUnitId: 'player-vanguard',
        actionId: 'shield_slam',
        message: 'Alden (Vanguard) attacked Goblin!',
        metadata: {
          type: 'ATTACK',
          actor: 'Alden (Vanguard)',
          ability: 'Shield Slam',
          target: 'Goblin',
          d20: '12+2',
          defenseTarget: 12,
          hitOutcome: 'GRAZE',
          damageTotal: '3',
          targetHp: 7,
          targetMaxHp: 10,
          effects: [
            {
              kind: 'CONTEXT',
              context: 'ELEVATION',
              label: 'High Ground +2',
              detail: '+2 Attack Roll from height advantage'
            },
            {
              kind: 'CONTEXT',
              context: 'GRAZE_NEGATED',
              label: 'Graze: 2nd Negated',
              detail: 'Graze hit prevented secondary effect(s).'
            },
            {
              kind: 'CONDITION',
              condition: 'BURN',
              durationTurns: 2,
              damagePerTurn: 1
            },
            {
              kind: 'DISPLACEMENT',
              displacement: 'KNOCKBACK',
              toCoord: { q: 2, r: 0 }
            }
          ]
        }
      };

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 4
        })
      );

      expect(html).toContain('log-effect-pills');
      expect(html).toContain('effect-pill-context');
      expect(html).toContain('High Ground +2');
      expect(html).toContain('Graze: 2nd Negated');
      expect(html).toContain('effect-pill-debuff');
      expect(html).toContain('Burn 2t');
      expect(html).toContain('effect-pill-displacement');
      expect(html).toContain('Knockback (2, 0)');
      expect(html).toContain('Graze Mitigation');
      expect(html).toContain('attack-roll-formula-summary');
      expect(html).toContain('Graze hit prevented secondary effect(s).');

      const grazePres = presentEffectOutcome({
        kind: 'CONTEXT',
        context: 'GRAZE_NEGATED',
        label: 'Graze: Secondary Negated',
        detail: 'Secondary effect(s) negated due to Graze hit outcome'
      });
      expect(grazePres.tooltipTitle).toBe('Graze Mitigation');
      expect(grazePres.tooltipRows).toEqual([]);
      expect(grazePres.tooltipSummary).toBe('Secondary effect(s) negated due to Graze hit outcome');
    });

    it('renders HENOSIS and MORTAL_EBB condition pills and tooltips cleanly', () => {
      const entry: CombatLogEntry = {
        turnNumber: 5,
        actorUnitId: 'player-theurge',
        actionId: 'henosis',
        message: 'Theurge used Henosis on Alden.',
        metadata: {
          type: 'BUFF',
          actor: 'Theurge',
          ability: 'Henosis',
          target: 'Alden',
          effects: [
            {
              kind: 'CONDITION',
              condition: 'HENOSIS',
              durationTurns: 2,
              targetName: 'Alden'
            },
            {
              kind: 'CONDITION',
              condition: 'MORTAL_EBB',
              durationTurns: 1,
              targetName: 'Alden'
            }
          ]
        }
      };

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 5
        })
      );

      expect(html).toContain('Henosis 2t');
      expect(html).toContain('Mortal Ebb 1t');
    });
  });

  describe('formatD20Roll', () => {
    it('formats operators with spaces for both positive and negative modifiers', () => {
      expect(formatD20Roll('20+-2')).toBe('20 - 2');
      expect(formatD20Roll('20-2')).toBe('20 - 2');
      expect(formatD20Roll('16+1')).toBe('16 + 1');
      expect(formatD20Roll('20 + 2')).toBe('20 + 2');
      expect(formatD20Roll('20 - 2')).toBe('20 - 2');
      expect(formatD20Roll('-')).toBe('-');
    });
  });

  describe('Turn Demarcation Dividers', () => {
    it('renders turn header divider banners separating cards into turns', () => {
      const entries: CombatLogEntry[] = [
        {
          turnNumber: 9,
          actorUnitId: 'enemy-1',
          actionId: 'move',
          message: 'Ash Thief moved to (1, 2). [Remaining AP: 2]',
          metadata: { type: 'MOVE', actor: 'Ash Thief', coord: { q: 1, r: 2 }, remainingAp: 2 }
        },
        {
          turnNumber: 9,
          actorUnitId: 'enemy-1',
          actionId: 'skirmish',
          message: 'Ash Thief used Skirmish on Osric Brand: [d20: 17 - 1 vs DC 10 -> SOLID_HIT] [Damage: 3] (HP: 9/12)',
          metadata: {
            type: 'ATTACK',
            actor: 'Ash Thief',
            ability: 'Skirmish',
            target: 'Osric Brand',
            d20: '17 - 1',
            defenseTarget: 10,
            hitOutcome: 'SOLID_HIT',
            damageTotal: '3',
            targetHp: 9,
            targetMaxHp: 12
          }
        },
        {
          turnNumber: 10,
          actorUnitId: 'enemy-1',
          actionId: 'skirmish',
          message: 'Ash Thief used Skirmish on Osric Brand: [d20: 4 - 1 vs DC 10 -> MISS] [Damage: 0]',
          metadata: {
            type: 'ATTACK',
            actor: 'Ash Thief',
            ability: 'Skirmish',
            target: 'Osric Brand',
            d20: '4 - 1',
            defenseTarget: 10,
            hitOutcome: 'MISS',
            damageTotal: '0',
            targetHp: 9,
            targetMaxHp: 12
          }
        }
      ];

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: entries,
          turnNumber: 10
        })
      );

      // Verify turn dividers exist for both Turn 10 and Turn 9
      expect(html).toContain('data-testid="log-turn-divider-10"');
      expect(html).toContain('data-testid="log-turn-divider-9"');
      expect(html).toContain('Turn 10');
      expect(html).toContain('Turn 9');
      expect(html).toContain('Ash Thief');

      // Verify action cards within both turns remain intact
      expect(html).toContain('Skirmish');
      expect(html).toContain('moved to <strong>(1, 2)</strong>');
    });
  });

  describe('Faction Theming (UX.18)', () => {
    it('correctly styles player cards with procedural campaign IDs using faction: PLAYER', () => {
      const entry: CombatLogEntry = {
        turnNumber: 1,
        actorUnitId: 'campaign-1731034-unit-1',
        faction: 'PLAYER',
        actionId: 'power_strike',
        message: 'Alden used Power Strike on Goblin: [d20: 15 + 1 vs DC 10 -> SOLID_HIT] [Damage: 5] (HP: 5/10)',
        metadata: {
          type: 'ATTACK',
          actor: 'Alden',
          ability: 'Power Strike',
          target: 'Goblin',
          d20: '15 + 1',
          hitOutcome: 'SOLID_HIT',
          damageTotal: '5'
        }
      };

      const parsed = parseCombatLogMessage(entry);
      expect(parsed.faction).toBe('PLAYER');
      expect(parsed.isPlayer).toBe(true);

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 1
        })
      );

      expect(html).toContain('faction-player');
      expect(html).toContain('actor-faction-player');
      expect(html).not.toContain('faction-enemy');
    });

    it('correctly styles enemy cards using faction: ENEMY', () => {
      const entry: CombatLogEntry = {
        turnNumber: 2,
        actorUnitId: 'custom-bandit-boss',
        faction: 'ENEMY',
        actionId: 'cleave',
        message: 'Bandit Boss used Cleave on Alden: [d20: 12 + 2 vs DC 11 -> SOLID_HIT] [Damage: 4]',
        metadata: {
          type: 'ATTACK',
          actor: 'Bandit Boss',
          ability: 'Cleave',
          target: 'Alden',
          hitOutcome: 'SOLID_HIT',
          damageTotal: '4'
        }
      };

      const parsed = parseCombatLogMessage(entry);
      expect(parsed.faction).toBe('ENEMY');
      expect(parsed.isPlayer).toBe(false);

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 2
        })
      );

      expect(html).toContain('faction-enemy');
      expect(html).toContain('actor-faction-enemy');
    });

    it('correctly styles neutral entity cards using faction: NEUTRAL', () => {
      const entry: CombatLogEntry = {
        turnNumber: 3,
        actorUnitId: 'arena-spire-trap',
        faction: 'NEUTRAL',
        actionId: 'arcane_pulse',
        message: 'Arcane Spire emitted a pulse: [Damage: 3]',
        metadata: {
          type: 'ENVIRONMENT',
          actor: 'Arcane Spire',
          hazardName: 'Pylon Pulse',
          damage: 3
        }
      };

      const parsed = parseCombatLogMessage(entry);
      expect(parsed.faction).toBe('NEUTRAL');
      expect(parsed.isPlayer).toBe(false);

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 3
        })
      );

      expect(html).toContain('faction-neutral');
      expect(html).toContain('actor-faction-neutral');
    });
  });

  describe('Structured Passive and Hazard Cards (UX.13)', () => {
    it('renders Feline Grace negating fall damage into a styled PASSIVE card', () => {
      const entry: CombatLogEntry = {
        turnNumber: 1,
        actorUnitId: 'campaign-thief-1',
        faction: 'PLAYER',
        actionId: 'feline_grace',
        message: '🐾 Lyra plunged from a ledge safely with Fall Damage Immunity!',
        metadata: {
          type: 'PASSIVE',
          actor: 'Lyra',
          passiveName: 'Feline Grace',
          effects: [{ kind: 'FALL', damage: 0, negated: true }]
        }
      };

      const parsed = parseCombatLogMessage(entry);
      expect(parsed.type).toBe('PASSIVE');

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 1
        })
      );

      expect(html).toContain('log-passive-card');
      expect(html).toContain('⚡ PASSIVE');
      expect(html).toContain('Feline Grace');
      expect(html).toContain('Lyra');
      expect(html).toContain('Fall Negated');
    });

    it('renders direct ledge plunge fall damage into a styled ENVIRONMENT card', () => {
      const entry: CombatLogEntry = {
        turnNumber: 2,
        actorUnitId: 'goblin-scout',
        faction: 'ENEMY',
        actionId: 'environment_hazard',
        message: '💥 Goblin Scout plunged from a ledge and suffered 4 direct Fall Impact Damage! (HP: 6/10)',
        metadata: {
          type: 'ENVIRONMENT',
          actor: 'Goblin Scout',
          hazardName: 'Ledge Plunge',
          damage: 4,
          targetHp: 6,
          targetMaxHp: 10,
          detail: 'Direct Fall Impact Damage'
        }
      };

      const parsed = parseCombatLogMessage(entry);
      expect(parsed.type).toBe('ENVIRONMENT');

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 2
        })
      );

      expect(html).toContain('log-environment-card');
      expect(html).toContain('⚠️ HAZARD');
      expect(html).toContain('Ledge Plunge');
      expect(html).toContain('Goblin Scout');
      expect(html).toContain('4');
      expect(html).toContain('6/10');
      expect(html).toContain('Direct Fall Impact Damage');
    });
  });

  describe('Interactive Unit Filtering (UX.4)', () => {
    const heroEntry: CombatLogEntry = {
      turnNumber: 1,
      actorUnitId: 'hero-1',
      affectedUnitIds: ['hero-1', 'boss-1'],
      faction: 'PLAYER',
      actionId: 'slash',
      message: 'Hero slashed Boss: [Damage: 5]',
      metadata: {
        type: 'ATTACK',
        actor: 'Hero',
        ability: 'Slash',
        target: 'Boss',
        hitOutcome: 'SOLID_HIT',
        damageTotal: '5'
      }
    };

    const bossEntry: CombatLogEntry = {
      turnNumber: 2,
      actorUnitId: 'boss-1',
      affectedUnitIds: ['boss-1', 'minion-1'],
      faction: 'ENEMY',
      actionId: 'rally',
      message: 'Boss rallied Minion.',
      metadata: {
        type: 'BUFF',
        actor: 'Boss',
        ability: 'Rally',
        target: 'Minion',
        effects: [
          { kind: 'MODIFIER', label: 'Rally', entries: [{ stat: 'Attack', value: 1 }] }
        ]
      }
    };

    it('renders unit filter selector controls in the chronicle header', () => {
      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [heroEntry, bossEntry],
          turnNumber: 2,
          combatants: [
            { id: 'hero-1', name: 'Hero' },
            { id: 'boss-1', name: 'Boss' },
            { id: 'minion-1', name: 'Minion' }
          ]
        })
      );

      expect(html).toContain('log-unit-select');
      expect(html).toContain('value="ALL"');
      expect(html).toContain('All Units');
      expect(html).toContain('<option value="hero-1">Hero</option>');
      expect(html).toContain('<option value="boss-1">Boss</option>');
      expect(html).toContain('<option value="minion-1">Minion</option>');
    });

    it('displays all events when All Units is selected', () => {
      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [heroEntry, bossEntry],
          turnNumber: 2
        })
      );

      expect(html).toContain('Slash');
      expect(html).toContain('Rally');
    });
  });

  describe('Structured DEFEATED, ZONE_OF_CONTROL, and Faction-Themed Fallback Cards (UX.24, UX.25)', () => {
    it('renders structured DEFEATED card naming the lethal status condition', () => {
      const entry: CombatLogEntry = {
        turnNumber: 4,
        actorUnitId: 'player-novice',
        faction: 'PLAYER',
        actionId: 'defeat',
        message: 'Cinder Novice was defeated by Burn!',
        metadata: {
          type: 'DEFEATED',
          actor: 'Cinder Novice',
          condition: 'BURN',
          cause: 'Defeated by Burn'
        }
      };

      const parsed = parseCombatLogMessage(entry);
      expect(parsed.type).toBe('DEFEATED');

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 4
        })
      );

      expect(html).toContain('log-defeated-card');
      expect(html).toContain('faction-player');
      expect(html).toContain('🏳️ YIELDED');
      expect(html).toContain('Cinder Novice');
      expect(html).toContain('Defeated by Burn');
    });

    it('renders structured ZONE_OF_CONTROL card with halted unit, guardian, and ability', () => {
      const entry: CombatLogEntry = {
        turnNumber: 5,
        actorUnitId: 'enemy-skirmisher',
        faction: 'ENEMY',
        affectedUnitIds: ['enemy-skirmisher', 'player-shieldbearer'],
        actionId: 'zone_of_control_halted',
        message: "🛡️ [Zone of Control] Ash Stalker's advance was halted by Bastion's Phalanx Front!",
        metadata: {
          type: 'ZONE_OF_CONTROL',
          actor: 'Ash Stalker',
          guardian: 'Bastion',
          ability: 'Phalanx Front'
        }
      };

      const parsed = parseCombatLogMessage(entry);
      expect(parsed.type).toBe('ZONE_OF_CONTROL');

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 5
        })
      );

      expect(html).toContain('log-zoc-card');
      expect(html).toContain('faction-enemy');
      expect(html).toContain('🛡️ ZONE OF CONTROL');
      expect(html).toContain('Ash Stalker');
      expect(html).toContain('Bastion');
      expect(html).toContain('Phalanx Front');
    });

    it('applies faction theming and header framing to GENERIC fallback cards', () => {
      const entry: CombatLogEntry = {
        turnNumber: 6,
        actorUnitId: 'player-hero',
        faction: 'PLAYER',
        actionId: 'custom_event',
        message: 'Alden inspected the astral beacon.',
        metadata: {
          type: 'GENERIC',
          actor: 'Alden',
          text: 'Alden inspected the astral beacon.'
        }
      };

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 6
        })
      );

      expect(html).toContain('log-generic-card');
      expect(html).toContain('faction-player');
      expect(html).toContain('📜 EVENT');
      expect(html).toContain('Alden');
      expect(html).toContain('Alden inspected the astral beacon.');
    });

    it('renders CHARMED, BLINDED, and PULL structured effect outcome badges in CombatLogPanel', () => {
      const entry: CombatLogEntry = {
        turnNumber: 4,
        actorUnitId: 'player-philanderer',
        faction: 'PLAYER',
        actionId: 'billet_doux',
        message: 'Casanova used Billet-Doux on Enemy Knight.',
        metadata: {
          type: 'ATTACK',
          actor: 'Casanova',
          ability: 'Billet-Doux',
          target: 'Enemy Knight',
          d20: '18 + 4',
          defenseTarget: 11,
          totalScore: 22,
          hitOutcome: 'SOLID_HIT',
          damageTotal: '0',
          effects: [
            {
              kind: 'CONDITION',
              condition: 'CHARMED',
              durationTurns: 1,
              sourceName: 'Casanova',
              targetName: 'Enemy Knight'
            },
            {
              kind: 'CONDITION',
              condition: 'BLINDED',
              durationTurns: 1,
              targetName: 'Enemy Knight'
            },
            {
              kind: 'DISPLACEMENT',
              displacement: 'PULL',
              toCoord: { q: 1, r: 0 }
            }
          ]
        }
      };

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 4
        })
      );

      expect(html).toContain('Charmed 1t');
      expect(html).toContain('Blinded 1t');
      expect(html).toContain('Pull (1, 0)');
    });

    it('renders concealed MOVE entries as shifted unseen without leaking hex coordinates (B.4)', () => {
      const entry: CombatLogEntry = {
        turnNumber: 3,
        actorUnitId: 'enemy-rogue',
        faction: 'ENEMY',
        actionId: 'move',
        message: 'Ash Rogue shifted unseen. [Remaining AP: 1]',
        metadata: {
          type: 'MOVE',
          actor: 'Ash Rogue',
          coord: { q: 2, r: -1 },
          remainingAp: 1,
          concealed: true
        }
      };

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [entry],
          turnNumber: 3
        })
      );

      expect(html).toContain('shifted unseen');
      expect(html).not.toContain('(2, -1)');
    });

    it('renders Stealth buff tooltip cleanly and formats Critical Hit / Solid Hit / Graze / Miss without raw enum strings (B.21, B.22)', () => {
      const stealthBuff: CombatLogEntry = {
        turnNumber: 2,
        actorUnitId: 'player-thief',
        faction: 'PLAYER',
        actionId: 'smoke_veil',
        message: 'Silas activated Smoke Veil',
        metadata: {
          type: 'BUFF',
          actor: 'Silas',
          ability: 'Smoke Veil',
          effects: [
            {
              kind: 'CONDITION',
              condition: 'STEALTH',
              durationTurns: 2,
              targetName: 'Silas',
              sourceName: 'Silas'
            }
          ]
        }
      };

      const critAttack: CombatLogEntry = {
        turnNumber: 3,
        actorUnitId: 'player-dragoon',
        faction: 'PLAYER',
        actionId: 'dragon_dive',
        message: 'Kael used Dragon Dive',
        metadata: {
          type: 'ATTACK',
          actor: 'Kael',
          ability: 'Dragon Dive',
          target: 'Bandit',
          d20: '20 + 4',
          totalScore: 24,
          defenseTarget: 12,
          hitOutcome: 'CRITICAL_HIT',
          damageTotal: '14',
          attackRollBreakdown: [{ label: 'Force', value: 4, source: 'ATTRIBUTE' }],
          effects: [
            {
              kind: 'COLLATERAL_HIT',
              sourceLabel: 'Shockwave',
              targetName: 'Bandit B',
              damage: 3,
              damageType: 'PHYSICAL',
              hitOutcome: 'SOLID_HIT',
              defenseTarget: 10
            }
          ]
        }
      };

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [stealthBuff, critAttack],
          turnNumber: 3
        })
      );

      // Stealth buff pill & wrapping summary tooltip (derived from CONDITION_REGISTRY)
      expect(html).toContain('Stealth 2t');
      expect(html).toContain('Untargetable by direct attacks.');
      expect(html).toContain('attack-roll-formula-summary');

      // Compact roll chip folded outcome + unified human-readable labels (no raw enum strings, no header badge)
      expect(html).not.toContain('log-outcome-badge');
      expect(html).toContain('roll-outcome-crit');
      expect(html).toContain('★</span> 24 vs DC 12');
      expect(html).toContain('Critical Hit');
      expect(html).toContain('Solid Hit');
      expect(html).not.toContain('SOLID_HIT');
      expect(html).not.toContain('CRITICAL_HIT');
    });

    it('renders STAGGERED condition pill and tooltip metadata derived from CONDITION_REGISTRY', () => {
      const staggeredAttack: CombatLogEntry = {
        turnNumber: 4,
        actorUnitId: 'pugilist-1',
        faction: 'PLAYER',
        actionId: 'flurry_of_blows',
        message: 'Pugilist staggered Bruiser!',
        metadata: {
          type: 'ATTACK',
          actor: 'Pugilist',
          ability: 'Flurry of Blows',
          target: 'Bruiser',
          hitOutcome: 'SOLID_HIT',
          damageTotal: '8',
          effects: [
            {
              kind: 'CONDITION',
              condition: 'STAGGERED',
              durationTurns: 1,
              sourceName: 'Pugilist',
              targetName: 'Bruiser'
            }
          ]
        }
      };

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [staggeredAttack],
          turnNumber: 4
        })
      );

      expect(html).toContain('Staggered 1t');
      expect(html).toContain('-1 AP');
    });

    it('renders structured Tempo Surge (Initiative + Armor/Ward) and Aether Temper outcomes cleanly', () => {
      const tempoAttack: CombatLogEntry = {
        turnNumber: 5,
        actorUnitId: 'wm-1',
        faction: 'PLAYER',
        actionId: 'strike',
        message: 'Weapon Master triggered Tempo Surge!',
        metadata: {
          type: 'ATTACK',
          actor: 'Weapon Master',
          ability: 'Strike',
          target: 'Guard',
          hitOutcome: 'SOLID_HIT',
          damageTotal: '9',
          effects: [
            { kind: 'INITIATIVE', direction: 'BOOST', amount: 25 },
            {
              kind: 'MODIFIER',
              label: 'Tempo Surge',
              entries: [
                { stat: 'Armor', value: 1 },
                { stat: 'Ward', value: 1 }
              ],
              durationTurns: 1
            }
          ]
        }
      };

      const temperBuff: CombatLogEntry = {
        turnNumber: 5,
        actorUnitId: 'wm-1',
        faction: 'PLAYER',
        actionId: 'aether_temper',
        message: 'Weapon Master tempered Ally.',
        metadata: {
          type: 'BUFF',
          actor: 'Weapon Master',
          ability: 'Aether Temper',
          target: 'Ally',
          effects: [
            {
              kind: 'MODIFIER',
              label: 'Aether Temper',
              entries: [
                { stat: 'Damage Type', value: 'Magical' },
                { stat: 'Target Defense', value: 'Resolve' },
                { stat: 'Dice Step', value: 1 }
              ],
              note: 'Next physical attack on Ally'
            }
          ]
        }
      };

      const html = renderToStaticMarkup(
        React.createElement(CombatLogPanel, {
          logEntries: [tempoAttack, temperBuff],
          turnNumber: 5
        })
      );

      expect(html).toContain('+25 Init');
      expect(html).toContain('Tempo Surge 1t');
      expect(html).toContain('Aether Temper');
      expect(html).toContain('Magical');
      expect(html).toContain('Resolve');
    });
  });
});




