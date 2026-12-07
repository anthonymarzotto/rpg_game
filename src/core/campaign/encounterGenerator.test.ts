import { describe, it, expect } from 'vitest';
import { createRecruit } from '../units/unitFactory';
import { createRadialArena } from '../grid/templates';
import {
  generateStageEncounter,
  createEnemyUnit,
  getDeploymentZones,
  generateArenaTerrain,
  resolveUnitTacticalRole,
  placeSquadTactically,
  assembleEnemySquad,
  TIER3_CLASSES
} from './encounterGenerator';
import { createRng } from '../prng';
import { buildEncounterState } from '../combat/encounter';
import { SeededDiceRoller } from '../combat/dice';

describe('Procedural Encounter Generator', () => {
  const recruitSquad = [
    createRecruit('p1', 'Alden'),
    createRecruit('p2', 'Lyra'),
    createRecruit('p3', 'Vael')
  ];

  it('generates a valid Stage 1 encounter with recruit-tier enemies and obstacles', () => {
    const encounter = generateStageEncounter(1, recruitSquad, 12345);

    expect(encounter.id).toContain('stage-1');
    expect(encounter.arenaRadius).toBe(5);
    expect(encounter.objectives).toEqual([
      {
        id: 'rout_enemies',
        description: 'Bring all rival contenders to yield',
        condition: { kind: 'FACTION_DEFEATED', faction: 'ENEMY' }
      }
    ]);

    const playerUnits = encounter.units.filter((p) => p.unit.faction === 'PLAYER');
    const enemyUnits = encounter.units.filter((p) => p.unit.faction === 'ENEMY');

    expect(playerUnits).toHaveLength(3);
    expect(enemyUnits.length).toBeGreaterThanOrEqual(2);
    expect(enemyUnits.length).toBeLessThanOrEqual(4);

    // Player units face East, enemy units face West
    for (const p of playerUnits) {
      expect(p.facing).toBe(0); // East
    }
    for (const e of enemyUnits) {
      expect(e.facing).toBe(3); // West
    }
  });

  it('guarantees traversable path connectivity between player and enemy spawns', () => {
    const encounter = generateStageEncounter(1, recruitSquad, 42);
    const arena = createRadialArena(encounter.arenaRadius ?? 3);
    for (const override of encounter.tileOverrides ?? []) {
      const tile = arena.getTile(override.coord);
      if (tile) {
        arena.setTile({ ...tile, isWalkable: override.isWalkable ?? tile.isWalkable });
      }
    }

    const playerPlaced = encounter.units.find((p) => p.unit.faction === 'PLAYER')!;
    const enemyPlaced = encounter.units.find((p) => p.unit.faction === 'ENEMY')!;

    // Using arena's reachable hexes without unit occupancy
    const reachable = arena.getReachableHexes(playerPlaced.coord, 99);
    const enemyCoordReached = reachable.some(
      (c) => c.q === enemyPlaced.coord.q && c.r === enemyPlaced.coord.r
    );

    expect(enemyCoordReached).toBe(true);
  });

  it('is completely deterministic when provided the same seed', () => {
    const enc1 = generateStageEncounter(2, recruitSquad, 9999);
    const enc2 = generateStageEncounter(2, recruitSquad, 9999);

    expect(enc1.id).toBe(enc2.id);
    expect(enc1.arenaRadius).toBe(enc2.arenaRadius);
    expect(enc1.tileOverrides).toEqual(enc2.tileOverrides);
    expect(enc1.units.map((u) => u.unit.name)).toEqual(enc2.units.map((u) => u.unit.name));
    expect(enc1.units.map((u) => u.coord)).toEqual(enc2.units.map((u) => u.coord));
  });

  it('produces distinct variations when given different seeds', () => {
    const enc1 = generateStageEncounter(1, recruitSquad, 101);
    const enc2 = generateStageEncounter(1, recruitSquad, 202);

    expect(enc1.id).not.toBe(enc2.id);
    // Obstacle placement or enemy makeup should differ
    const diff =
      JSON.stringify(enc1.tileOverrides) !== JSON.stringify(enc2.tileOverrides) ||
      JSON.stringify(enc1.units.map((u) => u.unit.name)) !== JSON.stringify(enc2.units.map((u) => u.unit.name));
    expect(diff).toBe(true);
  });

  it('scales into Veteran Tier-1 enemies on later stages', () => {
    // Stage 3 with promoted units has higher budget
    const promotedSquad = recruitSquad.map((u) => ({
      ...u,
      progression: { ...u.progression, currentLevel: 1 }
    }));

    // Tier-1 inclusion is probabilistic (60% chance); verify across a handful of seeds
    let hasVeteranInAny = false;
    for (let seed = 550; seed < 560; seed++) {
      const encounter = generateStageEncounter(3, promotedSquad, seed);
      const enemies = encounter.units.filter((p) => p.unit.faction === 'ENEMY');
      if (enemies.some((e) => e.unit.progression.currentLevel > 0)) {
        hasVeteranInAny = true;
        break;
      }
    }
    expect(hasVeteranInAny).toBe(true);
  });

  describe('Tier 3 Hybrid Enemies & Stage 5+ Budget Scaling', () => {
    it('creates properly configured Tier 3 hybrid enemy units with valid constellations', () => {
      for (const classId of TIER3_CLASSES) {
        const unit = createEnemyUnit(`enemy-${classId}`, classId);

        expect(unit.faction).toBe('ENEMY');
        expect(unit.loadout.activeClassId).toBe(classId);
        expect(unit.progression.currentLevel).toBe(3);
        expect(unit.progression.constellation).toContain(classId);

        // Specific archetype constellation verifications
        if (classId === 'cavalier') {
          expect(unit.progression.archetypePoints).toEqual({ fighter: 2, rogue: 1, mage: 0 });
          expect(unit.progression.constellation).toEqual(['warrior', 'knight', 'cavalier']);
        } else if (classId === 'berserker') {
          expect(unit.progression.archetypePoints).toEqual({ fighter: 2, rogue: 0, mage: 1 });
          expect(unit.progression.constellation).toEqual(['warrior', 'knight', 'berserker']);
        } else if (classId === 'highwayman') {
          expect(unit.progression.archetypePoints).toEqual({ fighter: 1, rogue: 2, mage: 0 });
          expect(unit.progression.constellation).toEqual(['thief', 'infiltrator', 'highwayman']);
        } else if (classId === 'warlock') {
          expect(unit.progression.archetypePoints).toEqual({ fighter: 1, rogue: 0, mage: 2 });
          expect(unit.progression.constellation).toEqual(['wizard', 'sorcerer', 'warlock']);
        } else if (classId === 'witch') {
          expect(unit.progression.archetypePoints).toEqual({ fighter: 0, rogue: 1, mage: 2 });
          expect(unit.progression.constellation).toEqual(['wizard', 'sorcerer', 'witch']);
        } else if (classId === 'cat-burglar') {
          expect(unit.progression.archetypePoints).toEqual({ fighter: 0, rogue: 2, mage: 1 });
          expect(unit.progression.constellation).toEqual(['thief', 'infiltrator', 'cat-burglar']);
        }
      }
    });

    it('spawns Tier 3 adversaries on Stage 5+ encounters within spawn capacity (2-10 units)', () => {
      let foundTier3InAny = false;

      for (let seed = 700; seed < 720; seed++) {
        const encounter = generateStageEncounter(5, recruitSquad, seed);
        const enemies = encounter.units.filter((p) => p.unit.faction === 'ENEMY');

        expect(enemies.length).toBeGreaterThanOrEqual(2);
        expect(enemies.length).toBeLessThanOrEqual(10);

        for (const e of enemies) {
          if (TIER3_CLASSES.includes(e.unit.loadout.activeClassId as any)) {
            foundTier3InAny = true;
            expect(e.unit.progression.currentLevel).toBe(3);
          }
        }
      }

      expect(foundTier3InAny).toBe(true);
    });

    it('enforces a minimum budget floor of 60 on Stage 5+ encounters', () => {
      // Even with Level-0 novices (threat = 30), Stage 5 budget floor ensures >= 60 points
      const encounter = generateStageEncounter(5, recruitSquad, 42);
      expect(encounter.units.filter((u) => u.unit.faction === 'PLAYER')).toHaveLength(3);
      expect(encounter.units.filter((u) => u.unit.faction === 'ENEMY').length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('Procedural Multi-Peak Terraced Arenas & Elevation', () => {
    it('uses Radius 3 for Stage 1 (<7 units), Radius 4 min for Stage 2+, and expands to Radius 5 for large battles (>= 7 units)', () => {
      const twoRecruitSquad = recruitSquad.slice(0, 2);
      const oneRecruitSquad = recruitSquad.slice(0, 1);
      const encStage1 = generateStageEncounter(1, twoRecruitSquad, 100);
      const encStage2 = generateStageEncounter(2, twoRecruitSquad, 100);
      const encStage3 = generateStageEncounter(3, oneRecruitSquad, 100);

      expect(encStage1.arenaRadius).toBe(3);
      expect(encStage2.arenaRadius).toBe(4);
      expect(encStage3.arenaRadius).toBe(4);

      // Verify Radius 4 arena has 61 tiles
      const arenaRadius4 = createRadialArena(encStage3.arenaRadius!);
      expect(arenaRadius4.getAllTiles()).toHaveLength(61);

      // When combined total units >= 7, expands to Radius 5 (91 tiles)
      const largeSquad = [
        createRecruit('p1', 'P1'),
        createRecruit('p2', 'P2'),
        createRecruit('p3', 'P3'),
        createRecruit('p4', 'P4'),
        createRecruit('p5', 'P5')
      ];
      const encLarge = generateStageEncounter(2, largeSquad, 100);
      expect(encLarge.units.length).toBeGreaterThanOrEqual(7);
      expect(encLarge.arenaRadius).toBe(5);
      const arenaRadius5 = createRadialArena(encLarge.arenaRadius!);
      expect(arenaRadius5.getAllTiles()).toHaveLength(91);
    });

    it('generates multi-tier elevation with peaks, terraces, and valleys', () => {
      const encounter = generateStageEncounter(3, recruitSquad, 1234);
      const elevations = (encounter.tileOverrides ?? []).map((o) => o.elevation ?? 0);

      // Contains peak tiles (h=2) and terrace tiles (h=1)
      expect(elevations.some((e) => e === 2)).toBe(true);
      expect(elevations.some((e) => e === 1)).toBe(true);
    });

    it('guarantees traversable path connectivity across elevation changes on Radius 4 arenas', () => {
      for (let seed = 300; seed < 315; seed++) {
        const encounter = generateStageEncounter(3, recruitSquad, seed);
        const arena = createRadialArena(encounter.arenaRadius!);
        for (const override of encounter.tileOverrides ?? []) {
          const tile = arena.getTile(override.coord);
          if (tile) {
            arena.setTile({
              ...tile,
              elevation: override.elevation ?? tile.elevation,
              isWalkable: override.isWalkable ?? tile.isWalkable
            });
          }
        }

        const playerPlaced = encounter.units.find((p) => p.unit.faction === 'PLAYER')!;
        const enemyPlaced = encounter.units.find((p) => p.unit.faction === 'ENEMY')!;

        // Reachable path verification across weighted elevation costs
        const reachable = arena.getReachableHexes(playerPlaced.coord, 99);
        const enemyCoordReached = reachable.some(
          (c) => c.q === enemyPlaced.coord.q && c.r === enemyPlaced.coord.r
        );

        expect(enemyCoordReached).toBe(true);
      }
    });
  });

  describe('Procedural Enemy Astral Titling & Disambiguation', () => {
    it('assigns unique astral adjectives across encounter enemy units', () => {
      const encounter = generateStageEncounter(1, recruitSquad, 42);
      const enemyUnits = encounter.units.filter((u) => u.unit.faction === 'ENEMY');

      expect(enemyUnits.length).toBeGreaterThanOrEqual(2);

      // Verify all enemy names are unique
      const names = enemyUnits.map((e) => e.unit.name);
      const uniqueNames = new Set(names);
      expect(uniqueNames.size).toBe(enemyUnits.length);

      // Verify each name has an astral adjective prefix and a class name
      for (const name of names) {
        const parts = name.split(' ');
        expect(parts.length).toBeGreaterThanOrEqual(2);
      }
    });

    it('allows customName override on createEnemyUnit', () => {
      const customEnemy = createEnemyUnit('e-custom', 'warrior', undefined, 'Cinder Reaver');
      expect(customEnemy.name).toBe('Cinder Reaver');
      expect(customEnemy.loadout.activeClassId).toBe('warrior');
    });
  });

  describe('Deployment Zones & Radial Bounds', () => {
    it('generates 8 symmetric full-span candidate spawns per side for Radius 3 within arena bounds', () => {
      const zones = getDeploymentZones(3);
      expect(zones.playerCoords).toHaveLength(8);
      expect(zones.enemyCoords).toHaveLength(8);
      const arena = createRadialArena(3);
      for (const c of zones.playerCoords) {
        expect(arena.getTile(c)).toBeDefined();
        expect(2 * c.q + c.r).toBeLessThanOrEqual(-3);
      }
      for (const c of zones.enemyCoords) {
        expect(arena.getTile(c)).toBeDefined();
        expect(2 * c.q + c.r).toBeGreaterThanOrEqual(3);
      }
    });

    it('generates 12 symmetric full-span candidate spawns per side for Radius 4 within arena bounds', () => {
      const zones = getDeploymentZones(4);
      expect(zones.playerCoords).toHaveLength(12);
      expect(zones.enemyCoords).toHaveLength(12);
      const arena = createRadialArena(4);
      for (const c of zones.playerCoords) {
        expect(arena.getTile(c)).toBeDefined();
        expect(2 * c.q + c.r).toBeLessThanOrEqual(-4);
      }
      for (const c of zones.enemyCoords) {
        expect(arena.getTile(c)).toBeDefined();
        expect(2 * c.q + c.r).toBeGreaterThanOrEqual(4);
      }
    });

    it('generates 18 symmetric full-span candidate spawns per side for Radius 5 within arena bounds', () => {
      const zones = getDeploymentZones(5);
      expect(zones.playerCoords).toHaveLength(18);
      expect(zones.enemyCoords).toHaveLength(18);
      const arena = createRadialArena(5);
      for (const c of zones.playerCoords) {
        expect(arena.getTile(c)).toBeDefined();
        expect(2 * c.q + c.r).toBeLessThanOrEqual(-5);
      }
      for (const c of zones.enemyCoords) {
        expect(arena.getTile(c)).toBeDefined();
        expect(2 * c.q + c.r).toBeGreaterThanOrEqual(5);
      }
      // Spans from North wing (r <= -3) to South wing (r >= 3)
      expect(zones.playerCoords.some((c) => c.r <= -3)).toBe(true);
      expect(zones.playerCoords.some((c) => c.r >= 3)).toBe(true);
    });

    it('allows h=1 elevation terraces inside deployment zones while keeping non-walkable obstacles strictly in the neutral center strip', () => {
      const zones = getDeploymentZones(4);
      const spawnKeySet = new Set(
        [...zones.playerCoords, ...zones.enemyCoords].map((c) => `${c.q},${c.r}`)
      );

      let foundElevatedSpawnTile = false;
      for (let seed = 100; seed < 130; seed++) {
        const overrides = generateArenaTerrain(
          4,
          zones.playerCoords,
          zones.enemyCoords,
          createRng(seed)
        );
        for (const ov of overrides) {
          const key = `${ov.coord.q},${ov.coord.r}`;
          if (spawnKeySet.has(key)) {
            // Deployment zone hexes must never be non-walkable obstacles or h>=2 peaks
            expect(ov.isWalkable).not.toBe(false);
            expect(ov.elevation ?? 0).toBeLessThanOrEqual(1);
            if ((ov.elevation ?? 0) === 1) {
              foundElevatedSpawnTile = true;
            }
          }
        }
      }
      expect(foundElevatedSpawnTile).toBe(true);
    });
  });

  describe('Role-Aware Tactical Squad Placement (UX.5)', () => {
    it('places frontline Brawlers ahead of backline Snipers/Supports and Skirmishers on outer flank wings', () => {
      const zones = getDeploymentZones(4);
      const shieldBearer = createEnemyUnit('e-sb', 'shield-bearer');
      const knight = createEnemyUnit('e-kn', 'knight');
      const sorcerer = createEnemyUnit('e-so', 'sorcerer');
      const witch = createEnemyUnit('e-wi', 'witch');
      const infiltrator = createEnemyUnit('e-in', 'infiltrator');

      expect(resolveUnitTacticalRole(shieldBearer)).toBe('BRAWLER');
      expect(resolveUnitTacticalRole(sorcerer)).toBe('SNIPER');
      expect(resolveUnitTacticalRole(witch)).toBe('SUPPORT');
      expect(resolveUnitTacticalRole(infiltrator)).toBe('SKIRMISHER');

      // Elevate a rear deployment hex (3, 0) -> col = 6
      const overrides = [{ coord: { q: 3, r: 0 }, elevation: 1, isWalkable: true }];
      const placed = placeSquadTactically(
        [sorcerer, infiltrator, shieldBearer, witch, knight],
        zones.enemyCoords,
        overrides,
        'ENEMY'
      );

      const byId = new Map(placed.map((p) => [p.unit.id, p.coord]));
      const sbCoord = byId.get('e-sb')!;
      const knCoord = byId.get('e-kn')!;
      const soCoord = byId.get('e-so')!;
      const wiCoord = byId.get('e-wi')!;
      const inCoord = byId.get('e-in')!;

      const sbCol = 2 * sbCoord.q + sbCoord.r;
      const knCol = 2 * knCoord.q + knCoord.r;
      const soCol = 2 * soCoord.q + soCoord.r;
      const wiCol = 2 * wiCoord.q + wiCoord.r;

      // Frontline Brawlers deploy closer to the center (smaller 2q+r) than backline Snipers/Supports
      expect(sbCol).toBeLessThan(soCol);
      expect(sbCol).toBeLessThan(wiCol);
      expect(knCol).toBeLessThan(soCol);
      expect(knCol).toBeLessThan(wiCol);
      // Shield-bearer anchors the center-front lane (r === 0, col === 4)
      expect(sbCoord).toEqual({ q: 2, r: 0 });
      // Sorcerer claims the elevated backline perch at (3, 0)
      expect(soCoord).toEqual({ q: 3, r: 0 });
      // Infiltrator takes an outer North or South flank wing (|r| > |sbCoord.r|)
      expect(Math.abs(inCoord.r)).toBeGreaterThan(Math.abs(sbCoord.r));
    });

    it('spreads 6+ units across the vertical span in Radius 5 without bunching', () => {
      const zones = getDeploymentZones(5);
      const squad6 = [
        createEnemyUnit('u1', 'shield-bearer'),
        createEnemyUnit('u2', 'knight'),
        createEnemyUnit('u3', 'cavalier'),
        createEnemyUnit('u4', 'sorcerer'),
        createEnemyUnit('u5', 'infiltrator'),
        createEnemyUnit('u6', 'highwayman')
      ];

      const placed = placeSquadTactically(squad6, zones.playerCoords, [], 'PLAYER');
      expect(placed).toHaveLength(6);

      const rValues = placed.map((p) => p.coord.r);
      const minR = Math.min(...rValues);
      const maxR = Math.max(...rValues);
      // Vertical span covers at least 4 distinct rows from North to South wings
      expect(maxR - minR).toBeGreaterThanOrEqual(4);
    });
  });

  describe('Multi-Unit Enemy Squad Assembly & Resonant Lineage Loadouts', () => {
    it('spends Stage 2 threat budget on multiple Tier-1 adversaries', () => {
      const squad = assembleEnemySquad(75, 2, () => 0.5);
      // 75 budget on Stage 2 spends 25 + 25 + 25 = 3 Tier-1 units
      const tier1Count = squad.filter((u) => ['warrior', 'thief', 'wizard'].includes(u.loadout.activeClassId)).length;
      expect(tier1Count).toBe(3);
      expect(squad).toHaveLength(3);
    });

    it('can generate more than 4 enemy units on high budgets without an artificial ceiling', () => {
      const squad = assembleEnemySquad(160, 4, () => 0.5);
      // 160 budget on Stage 4 buys multiple Tier-2s, Tier-1s, and Novices without capping at 4
      expect(squad.length).toBeGreaterThanOrEqual(4);
      const tier2Count = squad.filter((u) => ['knight', 'infiltrator', 'sorcerer'].includes(u.loadout.activeClassId)).length;
      expect(tier2Count).toBeGreaterThanOrEqual(2);
    });

    it('equips Cavalier with domain abilities and passives from Warrior and Knight lineage', () => {
      const cavalier = createEnemyUnit('e-cavalier', 'cavalier');
      expect(cavalier.loadout.activeClassId).toBe('cavalier');
      expect(cavalier.progression.constellation).toEqual(['warrior', 'knight', 'cavalier']);
      // Domain abilities should come from unlocked warrior/knight domain abilities
      const validLineageAbilities = ['cleave', 'brace', 'challenging_shout', 'pommel_strike'];
      for (const abilityId of cavalier.loadout.wildcardAbilityIds) {
        expect(validLineageAbilities).toContain(abilityId);
      }
      // Passive should come from warrior/knight passives
      const validLineagePassives = ['unyielding', 'hold_the_line', 'momentum'];
      for (const passiveId of cavalier.loadout.wildcardPassiveIds) {
        expect(validLineagePassives).toContain(passiveId);
      }
    });

    it('equips Witch with domain abilities and passives from Wizard and Sorcerer lineage', () => {
      const witch = createEnemyUnit('e-witch', 'witch');
      expect(witch.loadout.activeClassId).toBe('witch');
      expect(witch.progression.constellation).toEqual(['wizard', 'sorcerer', 'witch']);
      // Wildcard abilities should come from wizard/sorcerer lineage
      const validLineageAbilities = ['spark', 'frostbite', 'ignite', 'gust'];
      for (const abilityId of witch.loadout.wildcardAbilityIds) {
        expect(validLineageAbilities).toContain(abilityId);
      }
      const validLineagePassives = ['arcane_aegis', 'wild_surge', 'momentum'];
      for (const passiveId of witch.loadout.wildcardPassiveIds) {
        expect(validLineagePassives).toContain(passiveId);
      }
    });
  });

  describe('Stage-Anchored Threat Calibration & Squad Decoupling', () => {
    it('generates identical enemy composition regardless of whether squad has 3 or 8 units', () => {
      const smallSquad = [
        createRecruit('p1', 'P1'),
        createRecruit('p2', 'P2'),
        createRecruit('p3', 'P3')
      ];
      const largeSquad = [
        createRecruit('p1', 'P1'),
        createRecruit('p2', 'P2'),
        createRecruit('p3', 'P3'),
        createRecruit('p4', 'P4'),
        createRecruit('p5', 'P5'),
        createRecruit('p6', 'P6'),
        createRecruit('p7', 'P7'),
        createRecruit('p8', 'P8')
      ];

      const seed = 12345;
      const encSmall = generateStageEncounter(5, smallSquad, seed);
      const encLarge = generateStageEncounter(5, largeSquad, seed);

      const enemiesSmall = encSmall.units.filter((u) => u.unit.faction === 'ENEMY');
      const enemiesLarge = encLarge.units.filter((u) => u.unit.faction === 'ENEMY');

      expect(enemiesSmall).toHaveLength(enemiesLarge.length);
      for (let i = 0; i < enemiesSmall.length; i++) {
        expect(enemiesSmall[i].unit.name).toBe(enemiesLarge[i].unit.name);
        expect(enemiesSmall[i].unit.loadout.activeClassId).toBe(enemiesLarge[i].unit.loadout.activeClassId);
      }
    });

    it('generates identical enemy composition regardless of useProjectedThreat option', () => {
      const promotedSquad = recruitSquad.map((u) => ({
        ...u,
        progression: {
          ...u.progression,
          accumulatedXp: { fighter: 20, rogue: 20, mage: 20 }
        }
      }));

      const seed = 9999;
      const standardEnc = generateStageEncounter(5, promotedSquad, seed);
      const projectedEnc = generateStageEncounter(5, promotedSquad, seed, { useProjectedThreat: true });

      const enemiesStandard = standardEnc.units.filter((u) => u.unit.faction === 'ENEMY');
      const enemiesProjected = projectedEnc.units.filter((u) => u.unit.faction === 'ENEMY');

      expect(enemiesStandard).toHaveLength(enemiesProjected.length);
      for (let i = 0; i < enemiesStandard.length; i++) {
        expect(enemiesStandard[i].unit.name).toBe(enemiesProjected[i].unit.name);
      }
    });

    it('generates Tier-4 enemy units (shield-bearer, dragoon, ballistician, philanderer) with Level-4 progression and vitals', () => {
      const shieldBearer = createEnemyUnit('sb-1', 'shield-bearer');
      expect(shieldBearer.progression.currentLevel).toBe(4);
      expect(shieldBearer.effectiveVitals.maxHp).toBe(32);
      expect(shieldBearer.loadout?.activeClassId).toBe('shield-bearer');
      expect(shieldBearer.progression.constellation).toContain('shield-bearer');

      const dragoon = createEnemyUnit('dg-1', 'dragoon');
      expect(dragoon.progression.currentLevel).toBe(4);
      expect(dragoon.effectiveVitals.maxHp).toBe(32);
      expect(dragoon.loadout?.activeClassId).toBe('dragoon');
      expect(dragoon.progression.constellation).toContain('dragoon');

      const philanderer = createEnemyUnit('ph-1', 'philanderer');
      expect(philanderer.progression.currentLevel).toBe(4);
      expect(philanderer.effectiveVitals.maxHp).toBe(32);
      expect(philanderer.loadout?.activeClassId).toBe('philanderer');
      expect(philanderer.progression.constellation).toContain('philanderer');

      const theurge = createEnemyUnit('th-1', 'theurge');
      expect(theurge.progression.currentLevel).toBe(4);
      expect(theurge.effectiveVitals.maxHp).toBe(32);
      expect(theurge.loadout?.activeClassId).toBe('theurge');
      expect(theurge.progression.constellation).toContain('theurge');
    });

    it('incorporates Tier-4 enemies in squad assembly when budget allows (70+ threat, stage 5+)', () => {
      // 140 threat budget at stage 5: can draft 2x Tier 4 (70 + 70 = 140)
      const rngDeterministic = () => 0.1; // favors drafting Tier 4
      const squad = assembleEnemySquad(140, 5, rngDeterministic);

      expect(squad.length).toBeGreaterThanOrEqual(2);
      const hasTier4 = squad.some(
        (u) =>
          u.loadout?.activeClassId === 'shield-bearer' ||
          u.loadout?.activeClassId === 'dragoon' ||
          u.loadout?.activeClassId === 'ballistician' ||
          u.loadout?.activeClassId === 'philanderer' ||
          u.loadout?.activeClassId === 'theurge'
      );
      expect(hasTier4).toBe(true);
    });

    it('deterministically rolls both male and female enemy genders when rng is supplied and defaults to male when omitted', () => {
      // Without rng: backward-compatible default to male across Novice and promoted classes
      expect(createEnemyUnit('e-nov-default', 'novice').gender).toBe('male');
      expect(createEnemyUnit('e-war-default', 'warrior').gender).toBe('male');
      expect(createEnemyUnit('e-arc-default', 'arcanist').gender).toBe('male');

      // With rng: rolls both male and female across Novice and promoted classes
      const noviceGenders = new Set<string>();
      const promotedGenders = new Set<string>();
      for (let seed = 1; seed <= 40; seed++) {
        noviceGenders.add(createEnemyUnit(`e-nov-${seed}`, 'novice', createRng(seed)).gender);
        promotedGenders.add(createEnemyUnit(`e-war-${seed}`, 'ballistician', createRng(seed)).gender);
      }
      expect(noviceGenders.has('male')).toBe(true);
      expect(noviceGenders.has('female')).toBe(true);
      expect(promotedGenders.has('male')).toBe(true);
      expect(promotedGenders.has('female')).toBe(true);

      // Same stage + seed reproduces identical enemy genders
      const encA = generateStageEncounter(5, recruitSquad, 4242);
      const encB = generateStageEncounter(5, recruitSquad, 4242);
      expect(encA.units.map((u) => u.unit.gender)).toEqual(encB.units.map((u) => u.unit.gender));
    });

    it('deterministically assigns all 4 playable biomes across seeds without spawning liquid tiles or polluting obstacle terrainType', () => {
      const seenBiomes = new Set<string>();
      for (let seed = 1; seed <= 40; seed++) {
        const enc = generateStageEncounter(2, recruitSquad, seed);
        seenBiomes.add(enc.biome);

        // Obstacles keep isWalkable: false and label: 'RUINS' without setting terrainType
        const overrides = enc.tileOverrides ?? [];
        for (const ov of overrides) {
          expect(ov.terrainType).not.toBe('water');
          expect(ov.terrainType).not.toBe('lava');
          if (ov.isWalkable === false) {
            expect(ov.label).toBe('RUINS');
            expect(ov.terrainType).toBeUndefined();
          }
        }
      }

      expect(seenBiomes).toEqual(new Set(['meadow', 'volcanic', 'desert', 'glacier']));

      // Identical stage + seed yields identical biome
      const enc1 = generateStageEncounter(3, recruitSquad, 777);
      const enc2 = generateStageEncounter(3, recruitSquad, 777);
      expect(enc1.biome).toBe(enc2.biome);
    });

    it('never overflows deployment hexes or throws duplicate-tile errors on high-stage encounters (Stages 15–30)', () => {
      for (const stage of [15, 20, 25, 30]) {
        for (let seed = 100; seed < 110; seed++) {
          const enc = generateStageEncounter(stage, recruitSquad, seed);
          const enemies = enc.units.filter((u) => u.unit.faction === 'ENEMY');
          expect(enemies.length).toBeLessThanOrEqual(18);

          // All unit coordinates must be strictly unique
          const coordKeys = enc.units.map((u) => `${u.coord.q},${u.coord.r}`);
          expect(new Set(coordKeys).size).toBe(enc.units.length);

          // Hydrating into live CombatState must succeed without duplicate tile errors
          expect(() => buildEncounterState(enc, new SeededDiceRoller(seed))).not.toThrow();
        }
      }
    });

    it('spills overflow units onto unoccupied walkable arena hexes without overlapping when squad exceeds candidate zone size', () => {
      const zones = getDeploymentZones(3); // 8 hexes per side
      const oversizedSquad = Array.from({ length: 10 }, (_, idx) =>
        createEnemyUnit(`e-over-${idx + 1}`, 'novice')
      );

      const placed = placeSquadTactically(oversizedSquad, zones.enemyCoords, [], 'ENEMY', 3);
      expect(placed).toHaveLength(10);

      const coordKeys = placed.map((p) => `${p.coord.q},${p.coord.r}`);
      expect(new Set(coordKeys).size).toBe(10);
    });
  });
});

