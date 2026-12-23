import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { CampaignState } from '../../core/campaign/types';
import { Unit } from '../../core/types/unit';
import { CombatUnit } from '../../core/combat/types';
import { Archetype, ArchetypePoints, ClassDefinition } from '../../core/types/class';
import { Ability } from '../../core/types/ability';
import { NOVICE_CLASS_ID, UnitLoadout } from '../../core/types/loadout';
import {
  allocateCampArchetypePoint,
  updateCampUnitLoadout
} from '../../core/campaign/transitions';
import {
  isClassEligibleNextLevel,
  isClassLockedOut,
  getEligibleClassAtLevel
} from '../../core/progression/pyramid';
import {
  checkHeroLevelReady,
  getArchetypeProgress,
  getHeroDisplayTitle,
  resolveUnitEquippedPassives
} from './heroUtils';
import { resolveTokenAssetPath } from '../combat/tokenAssets';
import { ConstellationSvg } from '../pyramid/ConstellationSvg';
import { POINTS_BY_ID, getOffNodeWaypoint, parseCoordKey } from '../pyramid/geometry';
import {
  getShardById,
  evaluateShardCompatibility,
  getAvailableAttunements,
  WAYFARER_ATTUNEMENTS,
  WayfarerAttunementId,
  AstralAugmentShard,
  ASTRAL_SHARD_CATEGORY_LABELS
} from '../../core/progression/harmonization';
import {
  resolveUnitLoadout,
  getSlotBaseAbilities
} from '../../core/units/loadout';
import { CLASS_REGISTRY } from '../../data/classes';
import { getMortalRegionById } from '../../data/regions';
import { getClassPackage, getAbilityById, getPassiveById, MOMENTUM } from '../../data/packages';
import { OffNodeChoiceModal } from './OffNodeChoiceModal';
import { formatDisciplineName, formatDisciplineBadge } from '../combat/combatXpUtils';
import { isLocalhost } from '../../core/config/environment';
import { getEffectiveAbility, resolvePropertyTier } from '../../core/combat/modifiers';
import { EffectiveAbility, PropertyAttribution } from '../../core/types/modifier';
import { AbilityHybridBody } from '../common/AbilityDescriptionBlock';
import { SpriteHintBanner } from '../common/SpriteHintBanner';
import { buildUnitStatEntries } from '../common/UnitCard';
import { getUnitStatusBadges } from '../combat/conditionBadges';
import { ConditionBadgeItem } from '../combat/UnitStatusCard';

function getAbilityAttributions(ability: Ability | EffectiveAbility): readonly PropertyAttribution[] {
  return 'attributions' in ability && Array.isArray(ability.attributions)
    ? (ability.attributions as readonly PropertyAttribution[])
    : [];
}
import './HeroProgressionDrawer.css';

export interface HeroProgressionDrawerProps {
  readonly hero: Unit;
  readonly campaign?: CampaignState;
  readonly onClose: () => void;
  readonly onUpdateCampaign?: (updatedCampaign: CampaignState) => void;
  readonly onOpenGuide?: (entryId: string) => void;
  readonly readOnly?: boolean;
  readonly combatUnit?: CombatUnit;
  readonly allCombatUnits?: ReadonlyMap<string, CombatUnit>;
  readonly initialHoveredClassId?: string | null;
  readonly initialHoveredWaypointKey?: string | null;
  readonly initialSelectedWaypointKey?: string | null;
  readonly initialLoadoutError?: string | null;
  readonly initialOpenShardPickerSlot?: number | null;
}

export interface SlotShardPickerOption {
  readonly shard: AstralAugmentShard;
  readonly compatible: boolean;
  readonly reason?: string;
}

/**
 * Evaluates unassigned earned shards against a slot's base ability and orders them
 * compatible-first (A-Z), followed by incompatible shards (A-Z) with reasons.
 */
export function buildSlotShardPickerOptions(
  availableShardIds: readonly string[],
  slotAbility: Ability | undefined
): readonly SlotShardPickerOption[] {
  const compatible: SlotShardPickerOption[] = [];
  const incompatible: SlotShardPickerOption[] = [];

  for (const sid of availableShardIds) {
    const shard = getShardById(sid);
    if (!shard) continue;
    const compat = slotAbility
      ? evaluateShardCompatibility(shard, slotAbility)
      : { compatible: false, reason: 'Equip an ability first' };
    const entry: SlotShardPickerOption = {
      shard,
      compatible: compat.compatible,
      ...(compat.reason ? { reason: compat.reason } : {})
    };
    if (compat.compatible) {
      compatible.push(entry);
    } else {
      incompatible.push(entry);
    }
  }

  compatible.sort((a, b) => a.shard.name.localeCompare(b.shard.name));
  incompatible.sort((a, b) => a.shard.name.localeCompare(b.shard.name));
  return [...compatible, ...incompatible];
}

function getNeededArchetype(
  targetPoints: ArchetypePoints,
  currentPoints: ArchetypePoints
): 'Force' | 'Finesse' | 'Focus' | null {
  if (targetPoints.fighter > currentPoints.fighter) return 'Force';
  if (targetPoints.rogue > currentPoints.rogue) return 'Finesse';
  if (targetPoints.mage > currentPoints.mage) return 'Focus';
  return null;
}

const NOVICE_CLASS_DEF: ClassDefinition = {
  no: '--',
  id: NOVICE_CLASS_ID,
  name: 'Novice',
  description: 'A fresh arrival from the Starlight Docks, ready to discover their craft on the trail.',
  requirements: { fighter: 0, rogue: 0, mage: 0 },
  totalPoints: 0
};

function resolveClassDef(classId: string): ClassDefinition | undefined {
  if (classId === NOVICE_CLASS_ID) return NOVICE_CLASS_DEF;
  return POINTS_BY_ID.get(classId)?.cls;
}

export type DrawerLoadoutCommitResult =
  | { readonly ok: true; readonly nextCampaign: CampaignState }
  | { readonly ok: false; readonly error: string };

/**
 * Pure helper applying a partial loadout update from the Hero Progression Drawer through
 * `updateCampUnitLoadout` (which auto-prunes incompatible shards) and capturing any
 * validation rejection message for inline UI display.
 */
export function commitHeroLoadoutChange(
  campaign: CampaignState,
  hero: Unit,
  changed: Partial<UnitLoadout>
): DrawerLoadoutCommitResult {
  const nextLoadout: UnitLoadout = {
    activeClassId: changed.activeClassId ?? hero.loadout.activeClassId,
    wildcardAbilityIds: changed.wildcardAbilityIds ?? hero.loadout.wildcardAbilityIds,
    wildcardPassiveIds: changed.wildcardPassiveIds ?? hero.loadout.wildcardPassiveIds,
    earnedShards: changed.earnedShards ?? hero.loadout.earnedShards,
    slotAugments: changed.slotAugments ?? hero.loadout.slotAugments
  };

  try {
    const nextCampaign = updateCampUnitLoadout(campaign, hero.id, nextLoadout);
    return { ok: true, nextCampaign };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err)
    };
  }
}

interface ConstellationChartPanelProps {
  readonly progression: Unit['progression'];
  readonly unlockedSet: ReadonlySet<string>;
  readonly selectedClassId: string | null;
  readonly selectedWaypointKey: string | null;
  readonly constellationPathD: string;
  readonly onSelectClass: (classId: string) => void;
  readonly onSelectWaypoint: (coordKey: string) => void;
  readonly initialHoveredClassId?: string | null;
  readonly initialHoveredWaypointKey?: string | null;
}

function ConstellationChartPanel({
  progression,
  unlockedSet,
  selectedClassId,
  selectedWaypointKey,
  constellationPathD,
  onSelectClass,
  onSelectWaypoint,
  initialHoveredClassId,
  initialHoveredWaypointKey
}: ConstellationChartPanelProps) {
  const [hoveredClassId, setHoveredClassId] = useState<string | null>(initialHoveredClassId ?? null);
  const [hoveredWaypointKey, setHoveredWaypointKey] = useState<string | null>(
    initialHoveredWaypointKey ?? null
  );

  const hoveredClassDef = hoveredClassId ? resolveClassDef(hoveredClassId) : undefined;
  const isHoveredUnlocked = hoveredClassDef ? unlockedSet.has(hoveredClassDef.id) : false;
  const isHoveredLocked =
    hoveredClassDef && hoveredClassDef.id !== NOVICE_CLASS_ID
      ? isClassLockedOut(
          hoveredClassDef,
          progression.currentLevel,
          progression.archetypePoints,
          isHoveredUnlocked
        )
      : false;
  const isHoveredEligible =
    hoveredClassDef && hoveredClassDef.id !== NOVICE_CLASS_ID
      ? isClassEligibleNextLevel(
          hoveredClassDef,
          progression.currentLevel,
          progression.archetypePoints,
          isHoveredUnlocked
        )
      : false;
  const hoveredClassReqArch = hoveredClassDef
    ? getNeededArchetype(hoveredClassDef.requirements, progression.archetypePoints)
    : null;
  const isHoveredUnauthored =
    hoveredClassDef && hoveredClassDef.id !== NOVICE_CLASS_ID
      ? !getClassPackage(hoveredClassDef.id)
      : false;

  const hoveredWaypointInfo = useMemo(() => {
    if (!hoveredWaypointKey) return null;
    const points = parseCoordKey(hoveredWaypointKey);
    const isUnlocked = (progression.offNodeMilestones ?? []).includes(hoveredWaypointKey);
    const attunements = getAvailableAttunements(points);
    const reqArchetype = getNeededArchetype(points, progression.archetypePoints);

    return {
      coordKey: hoveredWaypointKey,
      points,
      isUnlocked,
      attunements,
      reqArchetype
    };
  }, [hoveredWaypointKey, progression.offNodeMilestones, progression.archetypePoints]);

  const handleMouseLeaveViewport = useCallback(() => {
    setHoveredClassId(null);
    setHoveredWaypointKey(null);
  }, []);

  return (
    <div className="drawer-constellation-section">
      <div className="drawer-section-header">
        <span className="drawer-section-title font-ui">The Constellation</span>
        <span className="drawer-section-hint font-mono">
          Hover node to scan • Click to inspect &amp; equip
        </span>
      </div>

      <div className="drawer-svg-viewport" onMouseLeave={handleMouseLeaveViewport}>
        <ConstellationSvg
          progression={progression}
          unlockedSet={unlockedSet}
          hoveredClassId={hoveredClassId}
          hoveredWaypointKey={hoveredWaypointKey}
          selectedClassId={selectedWaypointKey ? null : selectedClassId}
          selectedWaypointKey={selectedWaypointKey}
          constellationPathD={constellationPathD}
          onHoverNode={setHoveredClassId}
          onHoverWaypoint={setHoveredWaypointKey}
          onClickNode={onSelectClass}
          onClickWaypoint={onSelectWaypoint}
        />

        {/* Pinned Star Scanner HUD (Docked top-right, never covers pyramid) */}
        <div
          className="constellation-scanner-hud glass-panel-elevated"
          data-testid="constellation-hover-tooltip"
        >
          {hoveredWaypointInfo ? (
            <div className="scanner-body active">
              <div className="scanner-header">
                <span className="scanner-name font-display">
                  {hoveredWaypointInfo.isUnlocked
                    ? `★ Waypoint (${hoveredWaypointInfo.coordKey})`
                    : `◇ Waypoint (${hoveredWaypointInfo.coordKey})`}
                </span>
                <span className="scanner-tier font-mono">
                  Tier{' '}
                  {hoveredWaypointInfo.points.fighter +
                    hoveredWaypointInfo.points.rogue +
                    hoveredWaypointInfo.points.mage}
                </span>
              </div>
              <div className="scanner-reqs font-mono">
                Harmonization:{' '}
                <span className="req-fighter font-mono">{hoveredWaypointInfo.points.fighter} FRC</span> /{' '}
                <span className="req-rogue font-mono">{hoveredWaypointInfo.points.rogue} FIN</span> /{' '}
                <span className="req-mage font-mono">{hoveredWaypointInfo.points.mage} FOC</span>
              </div>
              <div className="scanner-status font-ui">
                {hoveredWaypointInfo.isUnlocked ? (
                  <span className="status-unlocked">★ Milestone Attuned</span>
                ) : (
                  <span className="status-eligible">
                    ✦ Next Waypoint
                    {hoveredWaypointInfo.reqArchetype ? ` • +1 ${hoveredWaypointInfo.reqArchetype}` : ''}
                  </span>
                )}
              </div>
            </div>
          ) : hoveredClassDef ? (
            <div className="scanner-body active">
              <div className="scanner-header">
                <span className="scanner-name font-display">{hoveredClassDef.name}</span>
                <span className="scanner-tier font-mono">Tier {hoveredClassDef.totalPoints}</span>
              </div>
              <div className="scanner-reqs font-mono">
                Req:{' '}
                <span className="req-fighter font-mono">{hoveredClassDef.requirements.fighter} FRC</span> /{' '}
                <span className="req-rogue font-mono">{hoveredClassDef.requirements.rogue} FIN</span> /{' '}
                <span className="req-mage font-mono">{hoveredClassDef.requirements.mage} FOC</span>
              </div>
              <div className="scanner-status font-ui">
                {isHoveredUnlocked ? (
                  <span className="status-unlocked">★ Class Unlocked</span>
                ) : isHoveredEligible ? (
                  <span className="status-eligible">
                    ✦ Next Ascension{hoveredClassReqArch ? ` • +1 ${hoveredClassReqArch}` : ''}
                  </span>
                ) : isHoveredLocked ? (
                  <span className="status-locked">✕ Locked Out</span>
                ) : (
                  <span className="status-pathway">○ Future Pathway</span>
                )}
                {isHoveredUnauthored && (
                  <span className="status-unauthored font-mono" data-testid="scanner-unauthored-badge">
                    {' '}• ◌ No Kit Yet
                  </span>
                )}
              </div>
              <div className="scanner-hint font-mono">
                {isHoveredUnlocked ? 'Click node to inspect & equip' : 'Click node to pin details'}
              </div>
            </div>
          ) : (
            <div className="scanner-body idle">
              <div className="scanner-header">
                <span className="scanner-idle-title font-ui">✦ Starlight Chart</span>
                <span className="scanner-idle-badge font-mono">OBSERVING</span>
              </div>
              <p className="scanner-idle-desc font-ui">
                Hover over any star to inspect its tradition &amp; path.
              </p>
              <span className="scanner-idle-hint font-mono">Click star to pin</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function HeroProgressionDrawer({
  hero,
  campaign,
  onClose,
  onUpdateCampaign,
  onOpenGuide,
  readOnly = false,
  combatUnit,
  allCombatUnits,
  initialHoveredClassId,
  initialHoveredWaypointKey,
  initialSelectedWaypointKey,
  initialLoadoutError,
  initialOpenShardPickerSlot
}: HeroProgressionDrawerProps) {
  const isReadOnly = Boolean(readOnly || !campaign || !onUpdateCampaign);
  const resolvedFaction = combatUnit?.faction ?? hero.faction ?? 'PLAYER';
  const isEnemyUnit = resolvedFaction === 'ENEMY';

  const [selectedWaypointKey, setSelectedWaypointKey] = useState<string | null>(initialSelectedWaypointKey ?? null);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(initialSelectedWaypointKey ? null : hero.loadout.activeClassId);
  const [loadoutError, setLoadoutError] = useState<string | null>(initialLoadoutError ?? null);
  const [openShardPickerSlot, setOpenShardPickerSlot] = useState<number | null>(
    initialOpenShardPickerSlot ?? null
  );
  const [pendingOffNode, setPendingOffNode] = useState<{
    readonly archetype: Archetype;
    readonly targetPoints: ArchetypePoints;
  } | null>(null);

  const [isRenaming, setIsRenaming] = useState(false);
  const [draftName, setDraftName] = useState(hero.name);
  const prevHeroIdRef = useRef(hero.id);

  useEffect(() => {
    const handleEscapeClose = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (pendingOffNode || openShardPickerSlot !== null || isRenaming) return;
      e.stopPropagation();
      onClose();
    };
    document.addEventListener('keydown', handleEscapeClose);
    return () => document.removeEventListener('keydown', handleEscapeClose);
  }, [onClose, pendingOffNode, openShardPickerSlot, isRenaming]);

  useEffect(() => {
    if (prevHeroIdRef.current !== hero.id) {
      prevHeroIdRef.current = hero.id;
      setIsRenaming(false);
      setDraftName(hero.name);
      setLoadoutError(null);
      setOpenShardPickerSlot(null);
    } else if (!isRenaming) {
      setDraftName(hero.name);
    }
  }, [hero.id, hero.name, isRenaming]);

  useEffect(() => {
    if (openShardPickerSlot === null) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenShardPickerSlot(null);
      }
    };
    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || !target.closest(`[data-shard-picker-slot="${openShardPickerSlot}"]`)) {
        setOpenShardPickerSlot(null);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, [openShardPickerSlot]);

  const tokenSrc = resolveTokenAssetPath(hero);
  const levelStatus = checkHeroLevelReady(hero);
  const xp = hero.progression.accumulatedXp ?? { fighter: 0, rogue: 0, mage: 0 };
  const constellation = hero.progression.constellation;

  // Unlocked class IDs set
  const unlockedSet = useMemo(() => {
    return new Set([NOVICE_CLASS_ID, ...constellation]);
  }, [constellation]);

  const unlockedClasses = useMemo(() => [NOVICE_CLASS_ID, ...constellation], [constellation]);

  // Polyline for constellation paths including Starlight Waypoints
  const constellationPathD = useMemo(() => {
    const pathSteps: { level: number; x: number; y: number }[] = [];

    for (const classId of constellation) {
      const pt = POINTS_BY_ID.get(classId);
      if (pt) {
        pathSteps.push({
          level: pt.cls.totalPoints,
          x: pt.x,
          y: pt.y
        });
      }
    }

    const rootClassId = hero.progression.constellation?.[0];
    for (const coordKey of hero.progression.offNodeMilestones ?? []) {
      const wp = getOffNodeWaypoint(coordKey, rootClassId);
      const lvl = wp.points.fighter + wp.points.rogue + wp.points.mage;
      pathSteps.push({
        level: lvl,
        x: wp.x,
        y: wp.y
      });
    }

    pathSteps.sort((a, b) => a.level - b.level);

    return pathSteps
      .map((step, idx) => `${idx === 0 ? 'M' : 'L'} ${step.x.toFixed(1)} ${step.y.toFixed(1)}`)
      .join(' ');
  }, [constellation, hero.progression.offNodeMilestones]);

  // Core abilities and innate passive of current active class
  const activeClassId = hero.loadout.activeClassId;
  const { coreAbilities, innatePassive } = useMemo(() => {
    if (activeClassId === NOVICE_CLASS_ID) {
      const starterAbilities = (hero.starterAbilityIds ?? [])
        .map((id) => getAbilityById(id))
        .filter((a): a is Ability => a !== undefined);
      return { coreAbilities: starterAbilities, innatePassive: MOMENTUM };
    }
    const pkg = getClassPackage(activeClassId);
    if (!pkg) {
      return { coreAbilities: [], innatePassive: MOMENTUM };
    }
    return {
      coreAbilities: [pkg.signatureAbility, ...pkg.domainAbilities],
      innatePassive: pkg.passive
    };
  }, [activeClassId, hero.starterAbilityIds]);

  const coreAbilityIds = useMemo(
    () => new Set(coreAbilities.map((a) => a.id)),
    [coreAbilities]
  );

  // Pool of all unlocked abilities across starter kit, unlocked classes, and off-node domain unlocks
  const eligibleWildcardAbilities = useMemo(() => {
    const list: Ability[] = [];
    const seen = new Set<string>();

    for (const aid of hero.starterAbilityIds ?? []) {
      const a = getAbilityById(aid);
      if (a && !seen.has(a.id) && !coreAbilityIds.has(a.id)) {
        seen.add(a.id);
        list.push(a);
      }
    }

    if (hero.progression.unlockedAbilityIds) {
      for (const aid of hero.progression.unlockedAbilityIds) {
        const a = getAbilityById(aid);
        if (a && !seen.has(a.id) && !coreAbilityIds.has(a.id)) {
          seen.add(a.id);
          list.push(a);
        }
      }
    }

    for (const cid of constellation) {
      const pkg = getClassPackage(cid);
      if (pkg) {
        for (const dom of pkg.domainAbilities) {
          if (!seen.has(dom.id) && !coreAbilityIds.has(dom.id)) {
            seen.add(dom.id);
            list.push(dom);
          }
        }
      }
    }

    return list;
  }, [hero.starterAbilityIds, hero.progression.unlockedAbilityIds, constellation, coreAbilityIds]);

  // Pool of eligible wildcard passives
  const eligibleWildcardPassives = useMemo(() => {
    const classPassives = constellation
      .map((cid) => getClassPackage(cid)?.passive)
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    return [MOMENTUM, ...classPassives].filter((p) => p.id !== innatePassive?.id);
  }, [constellation, innatePassive]);

  // Resolve effective unit loadout with slot augment modifiers
  const resolvedLoadout = useMemo(() => {
    try {
      return resolveUnitLoadout(hero, {
        getPackage: getClassPackage,
        getAbility: getAbilityById,
        getPassive: getPassiveById
      });
    } catch {
      return undefined;
    }
  }, [hero]);

  // Handle Level-up archetype spend (canonical class coordinate)
  const handleLevelUp = useCallback(
    (archetype: Archetype) => {
      if (!campaign || !onUpdateCampaign || isReadOnly) return;
      try {
        const nextState = allocateCampArchetypePoint(campaign, hero.id, archetype);
        onUpdateCampaign(nextState);
      } catch (err) {
        console.warn('Level up rejected', err);
      }
    },
    [campaign, hero.id, onUpdateCampaign, isReadOnly]
  );

  // Evaluate impending level-up preview (Off-Node Milestone vs. Class Unlock)
  const getArchetypeSpendPreview = useCallback(
    (arch: Archetype): { isOffNode: boolean; targetPoints: ArchetypePoints; label: string } => {
      const currentPts = hero.progression.archetypePoints;
      const key = arch.toLowerCase() as keyof ArchetypePoints;
      const nextPoints: ArchetypePoints = {
        ...currentPts,
        [key]: currentPts[key] + 1
      };
      const nextLvl = hero.progression.currentLevel + 1;
      const eligibleClass = getEligibleClassAtLevel(nextPoints, nextLvl, CLASS_REGISTRY);
      if (!eligibleClass) {
        return { isOffNode: true, targetPoints: nextPoints, label: '✦ Wayfarer Milestone' };
      }
      return { isOffNode: false, targetPoints: nextPoints, label: `Unlock: ${eligibleClass.name}` };
    },
    [hero.progression]
  );

  // Handle click on level-up spend button
  const handleArchetypeSpendClick = useCallback(
    (arch: Archetype) => {
      const preview = getArchetypeSpendPreview(arch);
      if (preview.isOffNode) {
        setPendingOffNode({ archetype: arch, targetPoints: preview.targetPoints });
      } else {
        handleLevelUp(arch);
      }
    },
    [getArchetypeSpendPreview, handleLevelUp]
  );

  // Handle confirming off-node modal selection
  const handleConfirmOffNode = useCallback(
    (choice: {
      readonly attunementId: WayfarerAttunementId;
      readonly unlockedAbilityId?: string;
      readonly earnedShardId?: string;
    }) => {
      if (!pendingOffNode || !campaign || !onUpdateCampaign || isReadOnly) return;
      try {
        const nextState = allocateCampArchetypePoint(
          campaign,
          hero.id,
          pendingOffNode.archetype,
          choice
        );
        onUpdateCampaign(nextState);
        setPendingOffNode(null);
      } catch (err) {
        console.warn('Off-node level up rejected', err);
      }
    },
    [campaign, hero.id, pendingOffNode, onUpdateCampaign, isReadOnly]
  );

  const baseSlotAbilities = useMemo(
    () =>
      getSlotBaseAbilities(hero, hero.loadout, {
        getPackage: getClassPackage,
        getAbility: getAbilityById
      }),
    [hero]
  );

  // Handle loadout updates (delegating incompatible-shard pruning to updateCampUnitLoadout)
  const handleUpdateLoadout = useCallback(
    (changed: Partial<UnitLoadout>) => {
      if (!campaign || !onUpdateCampaign || isReadOnly) return;
      const res = commitHeroLoadoutChange(campaign, hero, changed);
      if (res.ok) {
        setLoadoutError(null);
        onUpdateCampaign(res.nextCampaign);
        if (changed.activeClassId) {
          setSelectedClassId(changed.activeClassId);
          setSelectedWaypointKey(null);
        }
      } else {
        setLoadoutError(res.error);
        console.warn('Loadout update rejected', res.error);
      }
    },
    [campaign, hero, onUpdateCampaign, isReadOnly]
  );

  // Socket a shard into an ability slot (0..4)
  const handleSocketShard = useCallback(
    (slotIdx: number, shardId: string) => {
      const currentSlotShards = hero.loadout.slotAugments?.[slotIdx] ?? [];
      if (currentSlotShards.length >= 2) return;
      const slotAbility = baseSlotAbilities[slotIdx];
      const shard = getShardById(shardId);
      if (!slotAbility || !shard || !evaluateShardCompatibility(shard, slotAbility).compatible) {
        return;
      }
      const nextSlotAugments = {
        ...hero.loadout.slotAugments,
        [slotIdx]: [...currentSlotShards, shardId]
      };
      handleUpdateLoadout({ slotAugments: nextSlotAugments });
    },
    [hero.loadout.slotAugments, baseSlotAbilities, handleUpdateLoadout]
  );

  // Unsocket a shard from an ability slot
  const handleUnsocketShard = useCallback(
    (slotIdx: number, shardId: string) => {
      const currentSlotShards = hero.loadout.slotAugments?.[slotIdx] ?? [];
      const nextSlotAugments = {
        ...hero.loadout.slotAugments,
        [slotIdx]: currentSlotShards.filter((id) => id !== shardId)
      };
      handleUpdateLoadout({ slotAugments: nextSlotAugments });
    },
    [hero.loadout.slotAugments, handleUpdateLoadout]
  );

  const currentWildcard1 = hero.loadout.wildcardAbilityIds[0] ?? '';
  const currentWildcard2 = hero.loadout.wildcardAbilityIds[1] ?? '';
  const currentWildcardPassive = hero.loadout.wildcardPassiveIds[0] ?? '';

  const equippedWildcard1Ability = currentWildcard1 ? getAbilityById(currentWildcard1) : undefined;
  const equippedWildcard2Ability = currentWildcard2 ? getAbilityById(currentWildcard2) : undefined;
  const equippedWildcardPassive = currentWildcardPassive
    ? eligibleWildcardPassives.find((p) => p.id === currentWildcardPassive)
    : undefined;

  // Selected Class details for the persistent Inspector Card
  const selectedClassDef = resolveClassDef(selectedClassId ?? '') ?? NOVICE_CLASS_DEF;
  const activeClassDef = resolveClassDef(hero.loadout.activeClassId) ?? NOVICE_CLASS_DEF;
  const selectedPackage = selectedClassDef.id !== NOVICE_CLASS_ID ? getClassPackage(selectedClassDef.id) : undefined;
  const isSelectedUnlocked = unlockedSet.has(selectedClassDef.id);
  const isSelectedActive = hero.loadout.activeClassId === selectedClassDef.id;
  const isSelectedLocked = selectedClassDef.id !== NOVICE_CLASS_ID
    ? isClassLockedOut(
      selectedClassDef,
      hero.progression.currentLevel,
      hero.progression.archetypePoints,
      isSelectedUnlocked
    )
    : false;
  const isSelectedEligible = selectedClassDef.id !== NOVICE_CLASS_ID
    ? isClassEligibleNextLevel(
      selectedClassDef,
      hero.progression.currentLevel,
      hero.progression.archetypePoints,
      isSelectedUnlocked
    )
    : false;
  const selectedClassReqArch = selectedClassDef.id !== NOVICE_CLASS_ID
    ? getNeededArchetype(selectedClassDef.requirements, hero.progression.archetypePoints)
    : null;

  const handleSelectClass = useCallback((cid: string) => {
    setSelectedClassId(cid);
    setSelectedWaypointKey(null);
  }, []);

  const handleSelectWaypoint = useCallback((key: string) => {
    setSelectedWaypointKey(key);
    setSelectedClassId(null);
  }, []);

  const selectedWaypointInfo = useMemo(() => {
    if (!selectedWaypointKey) return null;
    const points = parseCoordKey(selectedWaypointKey);
    const isUnlocked = (hero.progression.offNodeMilestones ?? []).includes(selectedWaypointKey);
    const attunements = getAvailableAttunements(points);
    const reqArchetype = getNeededArchetype(points, hero.progression.archetypePoints);
    const selection = hero.progression.milestoneSelections?.[selectedWaypointKey];

    const attunedDef = selection?.attunementId ? WAYFARER_ATTUNEMENTS[selection.attunementId] : null;

    let rewardAbility: Ability | null = null;
    let rewardShard: AstralAugmentShard | null = null;
    if (selection?.reward.type === 'ABILITY') {
      rewardAbility = getAbilityById(selection.reward.abilityId) ?? null;
    } else if (selection?.reward.type === 'SHARD') {
      rewardShard = getShardById(selection.reward.shardId) ?? null;
    }

    return {
      coordKey: selectedWaypointKey,
      points,
      tier: points.fighter + points.rogue + points.mage,
      isUnlocked,
      attunements,
      reqArchetype,
      selection,
      attunedDef,
      rewardAbility,
      rewardShard
    };
  }, [selectedWaypointKey, hero.progression.offNodeMilestones, hero.progression.archetypePoints, hero.progression.milestoneSelections]);

  const renderSlotSockets = (slotIdx: number) => {
    const slotShards = hero.loadout.slotAugments?.[slotIdx] ?? [];
    const slotAbility = baseSlotAbilities[slotIdx];
    const allSocketed = new Set(Object.values(hero.loadout.slotAugments ?? {}).flat());
    const availableToSocket = (hero.loadout.earnedShards ?? []).filter((sid) => !allSocketed.has(sid));

    if (isReadOnly) {
      if (slotShards.length === 0) return null;
      return (
        <div className="slot-sockets-container font-mono" data-testid={`slot-sockets-${slotIdx}`}>
          {slotShards.map((sid) => {
            const shard = getShardById(sid);
            return (
              <span
                key={sid}
                className="socket-pip filled font-mono"
                title={`${shard?.name}: ${shard?.description}`}
              >
                ✦ {shard?.icon} {shard?.name}
              </span>
            );
          })}
        </div>
      );
    }

    return (
      <div className="slot-sockets-container font-mono" data-testid={`slot-sockets-${slotIdx}`}>
        {slotShards.map((sid) => {
          const shard = getShardById(sid);
          return (
            <span
              key={sid}
              className="socket-pip filled font-mono"
              title={`${shard?.name}: ${shard?.description}`}
            >
              ✦ {shard?.icon} {shard?.name}
              <button
                type="button"
                className="btn-unsocket"
                onClick={() => handleUnsocketShard(slotIdx, sid)}
                data-testid={`unsocket-shard-${slotIdx}-${sid}`}
                title="Remove shard"
              >
                ✕
              </button>
            </span>
          );
        })}
        {slotShards.length < 2 && availableToSocket.length > 0 && (() => {
          const isOpen = openShardPickerSlot === slotIdx;
          const pickerOptions = isOpen
            ? buildSlotShardPickerOptions(availableToSocket, slotAbility)
            : [];
          return (
            <div
              className="shard-picker-anchor"
              data-shard-picker-slot={slotIdx}
            >
              <button
                type="button"
                className={`btn-socket-trigger font-mono ${isOpen ? 'open' : ''}`}
                aria-expanded={isOpen}
                aria-haspopup="listbox"
                onClick={() => setOpenShardPickerSlot(isOpen ? null : slotIdx)}
                data-testid={`open-shard-picker-${slotIdx}`}
              >
                ◇ Socket Shard ({availableToSocket.length} avail) {isOpen ? '▴' : '▾'}
              </button>
              {isOpen && (
                <div
                  className={`shard-picker-popover ${slotIdx >= 3 ? 'align-up' : ''}`}
                  role="listbox"
                  aria-label="Available Astral Augment Shards"
                  data-testid={`shard-picker-popover-${slotIdx}`}
                >
                  {pickerOptions.map(({ shard, compatible, reason }) => {
                    const apDelta = shard.modifier.deltas?.apCost ?? 0;
                    return (
                      <button
                        key={shard.id}
                        type="button"
                        role="option"
                        aria-selected={false}
                        disabled={!compatible}
                        className={`shard-picker-option ${compatible ? 'compatible' : 'incompatible'}`}
                        onClick={() => {
                          if (!compatible) return;
                          handleSocketShard(slotIdx, shard.id);
                          setOpenShardPickerSlot(null);
                        }}
                        data-testid={`shard-picker-option-${slotIdx}-${shard.id}`}
                      >
                        <div className="shard-picker-option-head">
                          <span className="shard-picker-option-icon">{shard.icon}</span>
                          <span className="shard-picker-option-name font-display">{shard.name}</span>
                          <span className="shard-picker-option-badges font-mono">
                            {apDelta > 0 && (
                              <span className="shard-picker-ap-badge">+{apDelta} AP</span>
                            )}
                            <span className={`shard-picker-cat-badge ${shard.category.toLowerCase()}`}>
                              {ASTRAL_SHARD_CATEGORY_LABELS[shard.category]}
                            </span>
                          </span>
                        </div>
                        <p className="shard-picker-option-desc font-ui">{shard.description}</p>
                        {!compatible && reason && (
                          <span className="shard-picker-option-reason font-mono">🔒 {reason}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}
        {slotShards.length === 0 && availableToSocket.length === 0 && (
          <>
            <span className="socket-pip empty font-mono" title="No unassigned astral shards in inventory">
              ◇ Empty Socket
            </span>
            <span className="socket-pip empty font-mono" title="No unassigned astral shards in inventory">
              ◇ Empty Socket
            </span>
          </>
        )}
        {slotShards.length === 1 && availableToSocket.length === 0 && (
          <span className="socket-pip empty font-mono" title="No unassigned astral shards in inventory">
            ◇ Empty Socket
          </span>
        )}
      </div>
    );
  };

  const handleDevGrantXp = useCallback(() => {
    if (!campaign || !onUpdateCampaign || isReadOnly) return;
    const currentXp = hero.progression.accumulatedXp ?? { fighter: 0, rogue: 0, mage: 0 };
    const updatedHero: Unit = {
      ...hero,
      progression: {
        ...hero.progression,
        accumulatedXp: {
          fighter: currentXp.fighter + 10,
          rogue: currentXp.rogue + 10,
          mage: currentXp.mage + 10
        }
      }
    };
    const nextRoster = campaign.roster.map((u) => (u.id === hero.id ? updatedHero : u));
    onUpdateCampaign({
      ...campaign,
      roster: nextRoster,
      updatedAt: Date.now()
    });
  }, [hero, campaign, onUpdateCampaign, isReadOnly]);

  const handleStartRename = useCallback(() => {
    if (isReadOnly) return;
    setDraftName(hero.name);
    setIsRenaming(true);
  }, [hero.name, isReadOnly]);

  const handleCancelRename = useCallback(() => {
    setDraftName(hero.name);
    setIsRenaming(false);
  }, [hero.name]);

  const handleCommitRename = useCallback(() => {
    if (!campaign || !onUpdateCampaign || isReadOnly) {
      setIsRenaming(false);
      return;
    }
    const trimmed = draftName.trim();
    if (trimmed.length >= 2 && trimmed.length <= 24) {
      if (trimmed !== hero.name) {
        const updatedHero: Unit = {
          ...hero,
          name: trimmed
        };
        const nextRoster = campaign.roster.map((u) => (u.id === hero.id ? updatedHero : u));
        onUpdateCampaign({
          ...campaign,
          roster: nextRoster,
          updatedAt: Date.now()
        });
      }
      setIsRenaming(false);
    } else {
      setDraftName(hero.name);
      setIsRenaming(false);
    }
  }, [draftName, hero, campaign, onUpdateCampaign, isReadOnly]);

  const handleRenameKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleCommitRename();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleCancelRename();
      }
    },
    [handleCommitRename, handleCancelRename]
  );

  // Derived combat vitals (reusing shared effectiveVitals.ts helpers for both Camp & Battle)
  const equippedCampPassives = useMemo(() => resolveUnitEquippedPassives(hero), [hero]);
  const drawerCombatStats = useMemo(() => {
    if (combatUnit) {
      return buildUnitStatEntries(combatUnit, {
        unit: combatUnit.unit,
        passives: combatUnit.passives
      });
    }
    return buildUnitStatEntries({ unit: hero, passives: equippedCampPassives });
  }, [combatUnit, hero, equippedCampPassives]);

  const drawerConditionBadges = useMemo(() => {
    if (!combatUnit) return [];
    const getUnitName = (id: string) => allCombatUnits?.get(id)?.unit.name ?? id;
    return getUnitStatusBadges(combatUnit, getUnitName);
  }, [combatUnit, allCombatUnits]);

  const combatAbilityById = useMemo(() => {
    const map = new Map<string, Ability>();
    for (const a of combatUnit?.abilities ?? []) {
      map.set(a.id, a);
    }
    return map;
  }, [combatUnit]);

  const resolveDisplayedAbility = useCallback(
    (fallbackAbility: Ability): Ability | EffectiveAbility => {
      if (combatUnit) {
        const runtimeAbility = combatAbilityById.get(fallbackAbility.id) ?? fallbackAbility;
        return getEffectiveAbility(runtimeAbility, combatUnit.abilityModifiers);
      }
      return fallbackAbility;
    },
    [combatUnit, combatAbilityById]
  );

  const displayedCoreAbilities = useMemo(() => {
    if (coreAbilities.length > 0) {
      return coreAbilities.map((a, idx) =>
        resolveDisplayedAbility(resolvedLoadout?.coreAbilities[idx] ?? a)
      );
    }
    if (combatUnit && combatUnit.abilities.length > 0) {
      const wildcardIds = new Set(hero.loadout.wildcardAbilityIds ?? []);
      return combatUnit.abilities
        .filter((a) => !wildcardIds.has(a.id))
        .map((a) => getEffectiveAbility(a, combatUnit.abilityModifiers));
    }
    return [];
  }, [coreAbilities, resolvedLoadout, resolveDisplayedAbility, combatUnit, hero.loadout.wildcardAbilityIds]);

  const displayedInnatePassive = combatUnit?.passives?.[0] ?? innatePassive;
  const displayedWildcardPassive =
    equippedWildcardPassive ??
    (combatUnit?.passives && combatUnit.passives.length > 1
      ? combatUnit.passives.find((p) => p.id !== displayedInnatePassive?.id)
      : undefined);

  const displayMaxHp = hero.effectiveVitals.maxHp;
  const displayCurrentHp = combatUnit ? combatUnit.currentHp : displayMaxHp;
  const displayMaxAp = hero.effectiveVitals.maxAp ?? 3;
  const displayCurrentAp = combatUnit ? combatUnit.currentAp : displayMaxAp;

  const disciplineEntries = [
    {
      key: 'fighter' as const,
      icon: '⚔️',
      label: 'Force',
      rank: hero.baseAttributes.force,
      xpVal: xp.fighter
    },
    {
      key: 'rogue' as const,
      icon: '🗡️',
      label: 'Finesse',
      rank: hero.baseAttributes.finesse,
      xpVal: xp.rogue
    },
    {
      key: 'mage' as const,
      icon: '🔮',
      label: 'Focus',
      rank: hero.baseAttributes.focus,
      xpVal: xp.mage
    }
  ];

  return (
    <div
      className="hero-drawer-backdrop"
      data-testid="hero-progression-drawer"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="hero-drawer-panel glass-panel-elevated">
        {/* Modal Header */}
        <header className="hero-drawer-header">
          <div className="drawer-header-left">
            <div className="drawer-avatar-wrap">
              {tokenSrc ? (
                <img src={tokenSrc} alt={hero.name} className="drawer-token-img pixel-art" />
              ) : (
                <span className="hero-card-avatar-fallback">{hero.name.charAt(0)}</span>
              )}
            </div>
            <div className="drawer-header-titles">
              <div className="drawer-overview-class font-ui">
                {!isReadOnly && isRenaming ? (
                  <span className="drawer-rename-wrap" data-testid="drawer-rename-wrap">
                    <input
                      type="text"
                      className="drawer-rename-input font-ui"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      onKeyDown={handleRenameKeyDown}
                      maxLength={24}
                      autoFocus
                      data-testid="hero-rename-input"
                    />
                    <button
                      type="button"
                      className="btn-rename-save"
                      onClick={handleCommitRename}
                      data-testid="hero-rename-save-btn"
                      title="Confirm Name (Enter)"
                    >
                      ✓
                    </button>
                    <button
                      type="button"
                      className="btn-rename-cancel"
                      onClick={handleCancelRename}
                      data-testid="hero-rename-cancel-btn"
                      title="Cancel (Escape)"
                    >
                      ✕
                    </button>
                  </span>
                ) : (
                  <span className="drawer-name-row">
                    <span className="drawer-overview-name" data-testid="drawer-hero-name">{hero.name}</span>
                    {!isReadOnly && (
                      <button
                        type="button"
                        className="btn-rename-hero"
                        onClick={handleStartRename}
                        data-testid="hero-rename-trigger"
                        title="Rename Wayfarer"
                      >
                        ✎
                      </button>
                    )}
                  </span>
                )}
                {' '}— Level {hero.progression.currentLevel} {getHeroDisplayTitle(hero)}
              </div>
              {hero.background && !isEnemyUnit && (
                <div className="drawer-hero-origin font-ui" data-testid="drawer-hero-origin">
                  {hero.background.origin} of{' '}
                  {getMortalRegionById(hero.background.wish.regionId)?.name ??
                    hero.background.wish.regionId}
                </div>
              )}
            </div>
          </div>

          <div className="drawer-header-right">
            {combatUnit && isEnemyUnit && (
              <span
                className="drawer-readonly-pill enemy font-mono"
                data-testid="drawer-battle-badge"
              >
                Opposing Contender
              </span>
            )}
            {!isReadOnly && isLocalhost() && (
              <button
                type="button"
                className="btn-dev-grant-xp font-mono"
                onClick={handleDevGrantXp}
                data-testid="hero-drawer-dev-xp-btn"
                title="Developer Mode: Grant +10 XP to all disciplines for instant level up testing"
              >
                ⚡ +10 XP (Dev)
              </button>
            )}
            <button
              type="button"
              className="hero-drawer-close-btn"
              onClick={onClose}
              data-testid="hero-drawer-close-btn"
              title="Close Progression"
            >
              ✕
            </button>
          </div>
        </header>

        {/* Dedicated 2-Row Vitals & Disciplines Strip */}
        <div
          className="drawer-vitals-disciplines-strip font-mono"
          data-testid="drawer-vitals-disciplines-strip"
        >
          {/* Row 1: Derived Combat Vitals (+ live conditions in battle) */}
          <div className="drawer-strip-row" data-testid="drawer-combat-vitals">
            <span className="drawer-strip-label font-ui">Combat Vitals</span>
            <div className="drawer-combat-vitals-pills">
              <span className="drawer-vital-chip hp" data-testid="drawer-vital-hp">
                <span className="vital-k">❤️ HP</span>
                <span className="vital-v">
                  {combatUnit ? `${displayCurrentHp} / ${displayMaxHp}` : displayMaxHp}
                </span>
              </span>
              <span className="drawer-vital-chip ap" data-testid="drawer-vital-ap">
                <span className="vital-k">⚡ AP</span>
                <span className="vital-v">
                  {combatUnit ? `${displayCurrentAp} / ${displayMaxAp}` : displayMaxAp}
                </span>
              </span>
              {drawerCombatStats.map((stat) => {
                const delta =
                  stat.baseValue !== undefined ? stat.value - stat.baseValue : 0;
                const toneClass =
                  delta > 0 ? 'stat-buffed' : delta < 0 ? 'stat-debuffed' : '';
                return (
                  <span
                    key={stat.key}
                    className="drawer-vital-chip"
                    title={
                      delta !== 0
                        ? `${stat.title} (Base ${stat.baseValue}, ${delta > 0 ? `+${delta}` : delta})`
                        : stat.title
                    }
                    data-testid={`drawer-vital-${stat.key}`}
                  >
                    <span className="vital-k">{stat.label}</span>
                    <span className={`vital-v ${toneClass}`.trim()}>{stat.value}</span>
                  </span>
                );
              })}
            </div>
            {drawerConditionBadges.length > 0 && (
              <div className="drawer-conditions-inline" data-testid="drawer-active-conditions">
                {drawerConditionBadges.map((entry) => (
                  <ConditionBadgeItem
                    key={`drawer-${entry.key}`}
                    badge={entry.badge}
                    testId={`drawer-cond-${entry.key}`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Row 2: Triad Disciplines & Always-Visible XP Progress (Player heroes) */}
          <div className="drawer-strip-row" data-testid="drawer-disciplines-row">
            <span className="drawer-strip-label font-ui">Disciplines</span>
            <div className="drawer-disciplines-grid">
              {disciplineEntries.map(({ key, icon, label, rank, xpVal }) => {
                const isThresholdMet = !levelStatus.isMaxLevel && xpVal >= levelStatus.threshold;
                const progressPct = levelStatus.isMaxLevel
                  ? 100
                  : getArchetypeProgress(xpVal, levelStatus.threshold);
                return (
                  <div
                    key={key}
                    className={`drawer-discipline-item ${!isEnemyUnit && isThresholdMet ? 'ready' : ''}`.trim()}
                    data-testid={`drawer-discipline-${key}`}
                  >
                    <span className={`drawer-discipline-label ${key}`}>
                      {icon} {label}: {rank}
                    </span>
                    {!isEnemyUnit && (
                      <>
                        <div className="drawer-discipline-xp-track">
                          <div
                            className={`drawer-discipline-xp-fill ${key}`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                        <span
                          className="drawer-discipline-xp-val"
                          data-testid={`drawer-xp-${key}`}
                        >
                          {levelStatus.isMaxLevel
                            ? 'MAX'
                            : `${xpVal} / ${levelStatus.threshold} XP`}
                        </span>
                        {isThresholdMet && (
                          <span
                            className="drawer-discipline-ready-star"
                            title="Ready to Ascend in Camp"
                          >
                            ✦
                          </span>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {hero.background && !isEnemyUnit && (
          <div className="drawer-hero-wish-strip font-ui" data-testid="drawer-hero-wish-strip">
            <span className="drawer-wish-kicker font-mono">✦ Quiet Hope</span>
            <strong className="drawer-wish-title" data-testid="drawer-hero-wish-title">
              {hero.background.wish.title}
            </strong>
            <span className="drawer-wish-summary" data-testid="drawer-hero-wish-summary">
              — {hero.background.wish.summary}
            </span>
          </div>
        )}

        {!isReadOnly && onOpenGuide && (
          <SpriteHintBanner
            hintId="hero-stats"
            message="Force raises Armor & physical damage, Finesse boosts Evasion, Speed, Move & accuracy, and Focus strengthens Resolve, Ward & spells—every Level adds +5 Max HP."
            guideEntryId="attributes-and-stats"
            onOpenGuide={onOpenGuide}
            className="drawer-stats-hint"
          />
        )}

        {/* 2-Column Responsive Body */}
        <div className="hero-drawer-content">
          {/* Left Column: Level Up CTA, Constellation Chart, and Class Inspector Card */}
          <div className="drawer-left-col">
            {/* Level Up Spend Banner */}
            {!isReadOnly && levelStatus.isReady && (
              <div className="drawer-level-up-box" data-testid="drawer-level-up-box">
                <h4 className="level-up-box-title font-ui">
                  ✦ Ascension Ready: Follow a Guiding Star (+1 Tradition Point • {levelStatus.threshold} XP)
                </h4>
                <div className="level-up-archetype-options">
                  {levelStatus.qualifyingArchetypes.includes('FIGHTER') && (() => {
                    const preview = getArchetypeSpendPreview('FIGHTER');
                    return (
                      <button
                        type="button"
                        className="btn-archetype-spend fighter font-ui"
                        onClick={() => handleArchetypeSpendClick('FIGHTER')}
                        data-testid="spend-fighter-btn"
                      >
                        <div className="btn-spend-main">
                          <span>⚔️ Ascend: Force</span>
                          <span className="btn-spend-preview font-mono">{preview.label}</span>
                        </div>
                        <span className="font-mono">Current: {xp.fighter} XP</span>
                      </button>
                    );
                  })()}
                  {levelStatus.qualifyingArchetypes.includes('ROGUE') && (() => {
                    const preview = getArchetypeSpendPreview('ROGUE');
                    return (
                      <button
                        type="button"
                        className="btn-archetype-spend rogue font-ui"
                        onClick={() => handleArchetypeSpendClick('ROGUE')}
                        data-testid="spend-rogue-btn"
                      >
                        <div className="btn-spend-main">
                          <span>🗡️ Ascend: Finesse</span>
                          <span className="btn-spend-preview font-mono">{preview.label}</span>
                        </div>
                        <span className="font-mono">Current: {xp.rogue} XP</span>
                      </button>
                    );
                  })()}
                  {levelStatus.qualifyingArchetypes.includes('MAGE') && (() => {
                    const preview = getArchetypeSpendPreview('MAGE');
                    return (
                      <button
                        type="button"
                        className="btn-archetype-spend mage font-ui"
                        onClick={() => handleArchetypeSpendClick('MAGE')}
                        data-testid="spend-mage-btn"
                      >
                        <div className="btn-spend-main">
                          <span>🔮 Ascend: Focus</span>
                          <span className="btn-spend-preview font-mono">{preview.label}</span>
                        </div>
                        <span className="font-mono">Current: {xp.mage} XP</span>
                      </button>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* Constellation Star Chart Preview (isolated hover state to avoid re-rendering loadout) */}
            <ConstellationChartPanel
              progression={hero.progression}
              unlockedSet={unlockedSet}
              selectedClassId={selectedClassId}
              selectedWaypointKey={selectedWaypointKey}
              constellationPathD={constellationPathD}
              onSelectClass={handleSelectClass}
              onSelectWaypoint={handleSelectWaypoint}
              initialHoveredClassId={initialHoveredClassId}
              initialHoveredWaypointKey={initialHoveredWaypointKey}
            />

            {/* Persistent Inspector Card (Waypoint or Class) */}
            {selectedWaypointInfo ? (
              <div className="drawer-class-inspector-card" data-testid="drawer-waypoint-inspector-card">
                <div className="inspector-card-header">
                  <div className="inspector-title-row">
                    <h4 className="inspector-class-name font-display">
                      {selectedWaypointInfo.isUnlocked
                        ? `★ Waypoint (${selectedWaypointInfo.coordKey})`
                        : `◇ Waypoint (${selectedWaypointInfo.coordKey})`}
                    </h4>
                    <div className="inspector-badges font-mono">
                      <span className="inspector-tier-chip">Tier {selectedWaypointInfo.tier}</span>
                      {selectedWaypointInfo.selection?.levelAwarded !== undefined && (
                        <span className="inspector-tier-chip">Level {selectedWaypointInfo.selection.levelAwarded}</span>
                      )}
                      <span className="inspector-id-chip">Off-Node Milestone</span>
                    </div>
                  </div>

                  <div className="inspector-reqs-row font-mono">
                    <span className="req-chip fighter">⚔️ Force: {selectedWaypointInfo.points.fighter}</span>
                    <span className="req-chip rogue">🗡️ Finesse: {selectedWaypointInfo.points.rogue}</span>
                    <span className="req-chip mage">🔮 Focus: {selectedWaypointInfo.points.mage}</span>
                    <span className="inspector-status-badge font-ui">
                      {selectedWaypointInfo.isUnlocked ? (
                        <span className="status-unlocked">★ Milestone Attuned</span>
                      ) : (
                        <span className="status-eligible">
                          ✦ Next Waypoint{selectedWaypointInfo.reqArchetype ? ` • +1 ${selectedWaypointInfo.reqArchetype}` : ''}
                        </span>
                      )}
                    </span>
                  </div>
                </div>

                <div className="inspector-kit-details">
                  {selectedWaypointInfo.isUnlocked ? (
                    <div className="inspector-abilities-grid" data-testid="waypoint-attuned-details">
                      {/* Step 1: Attuned Defense */}
                      <div className="kit-item signature">
                        <div className="kit-item-head font-ui">
                          <span className="kit-type-tag signature font-mono">ATTUNED DEFENSE</span>
                          <span className="kit-name font-display">
                            {selectedWaypointInfo.attunedDef
                              ? `${selectedWaypointInfo.attunedDef.icon} ${selectedWaypointInfo.attunedDef.name}`
                              : '★ Defensive Surge'}
                          </span>
                        </div>
                        <p className="kit-desc font-ui">
                          {selectedWaypointInfo.attunedDef
                            ? selectedWaypointInfo.attunedDef.description
                            : 'Permanent derived combat vitals bonus active.'}
                        </p>
                      </div>

                      {/* Step 2: Milestone Specialization */}
                      <div className="kit-item domain">
                        <div className="kit-item-head font-ui">
                          <span className="kit-type-tag domain font-mono">
                            {selectedWaypointInfo.rewardShard ? 'ASTRAL AUGMENT SHARD' : 'DOMAIN ABILITY'}
                          </span>
                          <span className="kit-name font-display">
                            {selectedWaypointInfo.rewardShard
                              ? `${selectedWaypointInfo.rewardShard.icon} ${selectedWaypointInfo.rewardShard.name}`
                              : selectedWaypointInfo.rewardAbility
                                ? `✦ ${selectedWaypointInfo.rewardAbility.name}`
                                : '✦ Specialization Reward'}
                          </span>
                          {selectedWaypointInfo.rewardAbility && (
                            <span className="kit-ap font-mono">{selectedWaypointInfo.rewardAbility.apCost} AP</span>
                          )}
                        </div>
                        {selectedWaypointInfo.rewardShard ? (
                          <p className="kit-desc font-ui">
                            {`Socketable into loadout ability slots. ${selectedWaypointInfo.rewardShard.description}`}
                          </p>
                        ) : selectedWaypointInfo.rewardAbility ? (
                          <>
                            <AbilityHybridBody ability={selectedWaypointInfo.rewardAbility} showFlavor={true} />
                            <p className="kit-desc font-ui">(Permanent Wildcard)</p>
                          </>
                        ) : (
                          <p className="kit-desc font-ui">Granted at this milestone.</p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="inspector-abilities-grid" data-testid="waypoint-potential-details">
                      {/* Step 1 Options */}
                      <div className="kit-item signature">
                        <div className="kit-item-head font-ui">
                          <span className="kit-type-tag signature font-mono">DEFENSIVE ATTUNEMENT (CHOOSE 1)</span>
                        </div>
                        <ul className="milestone-options-list font-ui" style={{ margin: '0.35rem 0 0 0', paddingLeft: '1.2rem', lineHeight: '1.4', fontSize: '0.8rem' }}>
                          {selectedWaypointInfo.attunements.map((att) => (
                            <li key={att.id}>
                              <strong>{att.name}:</strong> {att.description}
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Step 2 Options */}
                      <div className="kit-item domain">
                        <div className="kit-item-head font-ui">
                          <span className="kit-type-tag domain font-mono">SPECIALIZATION REWARD (CHOOSE 1)</span>
                        </div>
                        <ul className="milestone-options-list font-ui" style={{ margin: '0.35rem 0 0 0', paddingLeft: '1.2rem', lineHeight: '1.4', fontSize: '0.8rem' }}>
                          <li>
                            <strong>Domain Ability Draft:</strong> Unlock 1 unlearned domain ability from advancing archetype (Tier &le; {selectedWaypointInfo.tier}).
                          </li>
                          <li>
                            <strong>Astral Augment Shard:</strong> Forge 1 augment shard module to socket into loadout ability slots.
                          </li>
                        </ul>
                      </div>
                    </div>
                  )}
                </div>

                <div className="inspector-card-actions">
                  <button
                    type="button"
                    className="btn-equip-class font-ui"
                    onClick={() => {
                      setSelectedClassId(hero.loadout.activeClassId);
                      setSelectedWaypointKey(null);
                    }}
                    data-testid="btn-inspect-active-class"
                  >
                    ✦ Inspect Active Class ({activeClassDef.name})
                  </button>
                </div>
              </div>
            ) : (
              /* Persistent Class Inspector Card */
              <div className="drawer-class-inspector-card" data-testid="drawer-class-inspector-card">
                <div className="inspector-card-header">
                  <div className="inspector-title-row">
                    <h4 className="inspector-class-name font-display">
                      ✦ {selectedClassDef.name}
                    </h4>
                    <div className="inspector-badges font-mono">
                      <span className="inspector-tier-chip">Tier {selectedClassDef.totalPoints}</span>
                      {selectedClassDef.no !== '--' && (
                        <span className="inspector-id-chip">#{selectedClassDef.no}</span>
                      )}
                    </div>
                  </div>

                  <div className="inspector-reqs-row font-mono">
                    <span className="req-chip fighter">⚔️ Force: {selectedClassDef.requirements.fighter}</span>
                    <span className="req-chip rogue">🗡️ Finesse: {selectedClassDef.requirements.rogue}</span>
                    <span className="req-chip mage">🔮 Focus: {selectedClassDef.requirements.mage}</span>
                    <span className="inspector-status-badge font-ui">
                      {isSelectedActive ? (
                        <span className="status-active">★ Active Class</span>
                      ) : isSelectedUnlocked ? (
                        <span className="status-unlocked">★ Unlocked</span>
                      ) : isSelectedEligible ? (
                        <span className="status-eligible">
                          ✦ Next Ascension{selectedClassReqArch ? ` • +1 ${selectedClassReqArch}` : ''}
                        </span>
                      ) : isSelectedLocked ? (
                        <span className="status-locked">✕ Locked Out</span>
                      ) : (
                        <span className="status-pathway">○ Future Pathway</span>
                      )}
                    </span>
                  </div>
                </div>

                {/* Kit Abilities & Passive details */}
                <div className="inspector-kit-details">
                  {selectedPackage ? (
                    <div className="inspector-abilities-grid">
                      <div className="kit-item signature">
                        <div className="kit-item-head font-ui">
                          <span className="kit-type-tag signature font-mono">SIGNATURE</span>
                          <span className="kit-name font-display">{selectedPackage.signatureAbility.name}</span>
                          <span className="kit-ap font-mono">{selectedPackage.signatureAbility.apCost} AP</span>
                        </div>
                        <AbilityHybridBody ability={selectedPackage.signatureAbility} showFlavor={true} />
                      </div>

                      {selectedPackage.domainAbilities.map((dom) => (
                        <div key={dom.id} className="kit-item domain">
                          <div className="kit-item-head font-ui">
                            <span className="kit-type-tag domain font-mono">DOMAIN</span>
                            <span className="kit-name font-display">{dom.name}</span>
                            <span className="kit-ap font-mono">{dom.apCost} AP</span>
                          </div>
                          <AbilityHybridBody ability={dom} showFlavor={true} />
                        </div>
                      ))}

                      <div className="kit-item passive">
                        <div className="kit-item-head font-ui">
                          <span className="kit-type-tag passive font-mono">PASSIVE</span>
                          <span className="kit-name font-display">🛡️ {selectedPackage.passive.name}</span>
                        </div>
                        <p className="kit-desc font-ui">{selectedPackage.passive.description}</p>
                      </div>
                    </div>
                  ) : selectedClassDef.id === NOVICE_CLASS_ID ? (
                    <div className="inspector-abilities-grid">
                      <div className="kit-item signature">
                        <div className="kit-item-head font-ui">
                          <span className="kit-type-tag signature font-mono">STARTER</span>
                          <span className="kit-name font-display">Novice Strike &amp; Tactics</span>
                        </div>
                        <p className="kit-desc font-ui">
                          Disciplined baseline abilities suited for early combat maneuvers before specializing.
                        </p>
                      </div>
                      <div className="kit-item passive">
                        <div className="kit-item-head font-ui">
                          <span className="kit-type-tag passive font-mono">PASSIVE</span>
                          <span className="kit-name font-display">🛡️ {MOMENTUM.name}</span>
                        </div>
                        <p className="kit-desc font-ui">{MOMENTUM.description}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="inspector-unauthored-msg font-ui">
                      <p className="text-dim">
                        Combat abilities for {selectedClassDef.name} unlock in an upcoming expansion.
                        Unlocking this node advances your constellation path toward higher tier capstones.
                      </p>
                    </div>
                  )}
                </div>

                {/* Inspector Action Button */}
                {!isReadOnly && (
                  <div className="inspector-card-actions">
                    {isSelectedUnlocked ? (
                      isSelectedActive ? (
                        <button type="button" className="btn-equip-class equipped font-ui" disabled>
                          ✓ Attuned Class
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn-equip-class font-ui"
                          onClick={() => handleUpdateLoadout({ activeClassId: selectedClassDef.id })}
                          data-testid="btn-equip-active-class"
                        >
                          ✦ Attune Class
                        </button>
                      )
                    ) : isSelectedEligible ? (
                      <div className="inspector-instruction font-ui">
                        ✦ Ascend to unlock this class.
                      </div>
                    ) : isSelectedLocked ? (
                      <div className="inspector-instruction locked font-ui">
                        ✕ Locked Out: This wayfarer's ascension path cannot reach this class.
                      </div>
                    ) : (
                      <div className="inspector-instruction locked font-ui">
                        ○ Future Pathway: Further ascensions required.
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Equipped Loadout & Wildcards */}
          <div className="drawer-right-col">
            <div className="drawer-loadout-section" data-testid="drawer-loadout-section">
              <span className="drawer-section-title font-ui">Combat Manifest</span>

              {!isReadOnly && loadoutError && (
                <div
                  className="drawer-loadout-error font-ui"
                  role="alert"
                  data-testid="loadout-error-banner"
                >
                  <span>{loadoutError}</span>
                  <button
                    type="button"
                    className="drawer-loadout-error-dismiss"
                    onClick={() => setLoadoutError(null)}
                    aria-label="Dismiss loadout error"
                  >
                    ✕
                  </button>
                </div>
              )}

              {/* Active Class */}
              <div className="drawer-loadout-field">
                <label className="drawer-field-label font-ui">Attuned Class:</label>
                {isReadOnly ? (
                  <div className="drawer-readonly-value font-ui" data-testid="readonly-active-class">
                    {activeClassDef.name}
                  </div>
                ) : (
                  <select
                    className="drawer-select font-ui"
                    value={hero.loadout.activeClassId}
                    onChange={(e) => {
                      const newClassId = e.target.value;
                      setSelectedClassId(newClassId);
                      handleUpdateLoadout({ activeClassId: newClassId });
                    }}
                    data-testid="select-active-class"
                  >
                    {unlockedClasses.map((clsId) => {
                      const def = resolveClassDef(clsId);
                      return (
                        <option key={clsId} value={clsId}>
                          {def ? def.name : clsId.charAt(0).toUpperCase() + clsId.slice(1)}
                        </option>
                      );
                    })}
                  </select>
                )}

                {/* Core Abilities for Active Class */}
                <div className="drawer-core-abilities-summary font-ui">
                  {displayedCoreAbilities.map((effectiveAbility, idx) => {
                    const attributions = getAbilityAttributions(effectiveAbility);
                    const apTier = resolvePropertyTier(attributions, 'apCost');
                    const hpTier = resolvePropertyTier(attributions, 'hpCost');
                    const apTierClass =
                      apTier === 'TRIAL'
                        ? 'cost-tier-trial'
                        : apTier === 'SHARD'
                          ? 'cost-tier-shard'
                          : '';
                    const hpTierClass =
                      hpTier === 'TRIAL'
                        ? 'cost-tier-trial'
                        : hpTier === 'SHARD'
                          ? 'cost-tier-shard'
                          : '';
                    return (
                      <div key={effectiveAbility.id} className="drawer-ability-mini-card">
                        <div className="mini-card-head font-ui">
                          <span className={`slot-tag ${effectiveAbility.archetypeTag?.toLowerCase() ?? 'fighter'} font-mono`}>
                            {formatDisciplineBadge(effectiveAbility.archetypeTag)}
                          </span>
                          <span className="mini-card-name font-display">
                            {effectiveAbility.name}
                            {attributions.length > 0 && <span className="tooltip-augment-glyph"> ✦</span>}
                          </span>
                          <span className={`mini-card-ap font-mono ${apTierClass}`.trim()}>
                            {effectiveAbility.apCost} AP
                            {effectiveAbility.hpCost && effectiveAbility.hpCost > 0 ? (
                              <span className={hpTierClass}>
                                {' + '}{effectiveAbility.hpCost} HP
                              </span>
                            ) : null}
                          </span>
                        </div>
                        <AbilityHybridBody ability={effectiveAbility} showFlavor={true} />
                        {renderSlotSockets(idx)}
                      </div>
                    );
                  })}
                  {displayedInnatePassive && (
                    <div className="drawer-passive-mini-card font-ui">
                      <div className="mini-card-head">
                        <span className="mini-card-name font-display">🛡️ {displayedInnatePassive.name}</span>
                        <span className="mini-card-tag font-mono">INNATE</span>
                      </div>
                      <span className="mini-card-desc">{displayedInnatePassive.description}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Wildcard Ability 1 */}
              {(!isReadOnly || equippedWildcard1Ability) && (
                <div className="drawer-loadout-field">
                  <label className="drawer-field-label font-ui">Resonant Ability I:</label>
                  {!isReadOnly && (
                    <select
                      className="drawer-select font-ui"
                      value={currentWildcard1}
                      onChange={(e) => {
                        const val = e.target.value;
                        const newWildcards = [val, currentWildcard2].filter(Boolean);
                        handleUpdateLoadout({ wildcardAbilityIds: newWildcards });
                      }}
                      data-testid="select-wildcard-1"
                    >
                      <option value="">(None)</option>
                      {eligibleWildcardAbilities
                        .filter((a) => a.id !== currentWildcard2)
                        .map((a) => {
                          const archLabel = formatDisciplineName(a.archetypeTag);
                          return (
                            <option key={a.id} value={a.id}>
                              {a.name} ({archLabel} · {a.apCost} AP)
                            </option>
                          );
                        })}
                    </select>
                  )}

                  {equippedWildcard1Ability ? (() => {
                    const effectiveAbility = resolveDisplayedAbility(
                      resolvedLoadout?.wildcardAbilities[0] ?? equippedWildcard1Ability
                    );
                    const attributions = getAbilityAttributions(effectiveAbility);
                    const apTier = resolvePropertyTier(attributions, 'apCost');
                    const hpTier = resolvePropertyTier(attributions, 'hpCost');
                    const apTierClass =
                      apTier === 'TRIAL'
                        ? 'cost-tier-trial'
                        : apTier === 'SHARD'
                          ? 'cost-tier-shard'
                          : '';
                    const hpTierClass =
                      hpTier === 'TRIAL'
                        ? 'cost-tier-trial'
                        : hpTier === 'SHARD'
                          ? 'cost-tier-shard'
                          : '';
                    return (
                      <div className="drawer-tactical-slot-card">
                        <div className="slot-card-header font-ui">
                          <span className={`slot-tag ${effectiveAbility.archetypeTag?.toLowerCase() ?? 'fighter'} font-mono`}>
                            {formatDisciplineBadge(effectiveAbility.archetypeTag)}
                          </span>
                          <span className="slot-name font-display">
                            {effectiveAbility.name}
                            {attributions.length > 0 && <span className="tooltip-augment-glyph"> ✦</span>}
                          </span>
                          <span className={`slot-ap font-mono ${apTierClass}`.trim()}>
                            {effectiveAbility.apCost} AP
                            {effectiveAbility.hpCost && effectiveAbility.hpCost > 0 ? (
                              <span className={hpTierClass}>
                                {' + '}{effectiveAbility.hpCost} HP
                              </span>
                            ) : null}
                          </span>
                        </div>
                        <AbilityHybridBody ability={effectiveAbility} showFlavor={true} />
                        {renderSlotSockets(3)}
                      </div>
                    );
                  })() : (
                    <div className="drawer-tactical-empty-slot font-mono">
                      (No resonant ability slotted)
                      {renderSlotSockets(3)}
                    </div>
                  )}
                </div>
              )}

              {/* Wildcard Ability 2 */}
              {(!isReadOnly || equippedWildcard2Ability) && (
                <div className="drawer-loadout-field">
                  <label className="drawer-field-label font-ui">Resonant Ability II:</label>
                  {!isReadOnly && (
                    <select
                      className="drawer-select font-ui"
                      value={currentWildcard2}
                      onChange={(e) => {
                        const val = e.target.value;
                        const newWildcards = [currentWildcard1, val].filter(Boolean);
                        handleUpdateLoadout({ wildcardAbilityIds: newWildcards });
                      }}
                      data-testid="select-wildcard-2"
                    >
                      <option value="">(None)</option>
                      {eligibleWildcardAbilities
                        .filter((a) => a.id !== currentWildcard1)
                        .map((a) => {
                          const archLabel = formatDisciplineName(a.archetypeTag);
                          return (
                            <option key={a.id} value={a.id}>
                              {a.name} ({archLabel} · {a.apCost} AP)
                            </option>
                          );
                        })}
                    </select>
                  )}

                  {equippedWildcard2Ability ? (() => {
                    const effectiveAbility = resolveDisplayedAbility(
                      resolvedLoadout?.wildcardAbilities[1] ?? equippedWildcard2Ability
                    );
                    const attributions = getAbilityAttributions(effectiveAbility);
                    const apTier = resolvePropertyTier(attributions, 'apCost');
                    const hpTier = resolvePropertyTier(attributions, 'hpCost');
                    const apTierClass =
                      apTier === 'TRIAL'
                        ? 'cost-tier-trial'
                        : apTier === 'SHARD'
                          ? 'cost-tier-shard'
                          : '';
                    const hpTierClass =
                      hpTier === 'TRIAL'
                        ? 'cost-tier-trial'
                        : hpTier === 'SHARD'
                          ? 'cost-tier-shard'
                          : '';
                    return (
                      <div className="drawer-tactical-slot-card">
                        <div className="slot-card-header font-ui">
                          <span className={`slot-tag ${effectiveAbility.archetypeTag?.toLowerCase() ?? 'fighter'} font-mono`}>
                            {formatDisciplineBadge(effectiveAbility.archetypeTag)}
                          </span>
                          <span className="slot-name font-display">
                            {effectiveAbility.name}
                            {attributions.length > 0 && <span className="tooltip-augment-glyph"> ✦</span>}
                          </span>
                          <span className={`slot-ap font-mono ${apTierClass}`.trim()}>
                            {effectiveAbility.apCost} AP
                            {effectiveAbility.hpCost && effectiveAbility.hpCost > 0 ? (
                              <span className={hpTierClass}>
                                {' + '}{effectiveAbility.hpCost} HP
                              </span>
                            ) : null}
                          </span>
                        </div>
                        <AbilityHybridBody ability={effectiveAbility} showFlavor={true} />
                        {renderSlotSockets(4)}
                      </div>
                    );
                  })() : (
                    <div className="drawer-tactical-empty-slot font-mono">
                      (No resonant ability slotted)
                      {renderSlotSockets(4)}
                    </div>
                  )}
                </div>
              )}

              {/* Wildcard Passive */}
              {(!isReadOnly || displayedWildcardPassive) && (
                <div className="drawer-loadout-field">
                  <label className="drawer-field-label font-ui">Resonant Passive:</label>
                  {!isReadOnly && (
                    <select
                      className="drawer-select font-ui"
                      value={currentWildcardPassive}
                      onChange={(e) => {
                        const val = e.target.value;
                        handleUpdateLoadout({ wildcardPassiveIds: val ? [val] : [] });
                      }}
                      data-testid="select-wildcard-passive"
                    >
                      <option value="">(None)</option>
                      {eligibleWildcardPassives.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  )}

                  {displayedWildcardPassive ? (
                    <div className="drawer-tactical-slot-card">
                      <div className="slot-card-header font-ui">
                        <span className="slot-tag passive font-mono">PASSIVE</span>
                        <span className="slot-name font-display">🛡️ {displayedWildcardPassive.name}</span>
                      </div>
                      <p className="slot-desc font-ui">{displayedWildcardPassive.description}</p>
                    </div>
                  ) : (
                    <div className="drawer-tactical-empty-slot font-mono">
                      (No resonant passive slotted)
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {!isReadOnly && pendingOffNode && (
        <OffNodeChoiceModal
          isOpen={Boolean(pendingOffNode)}
          hero={hero}
          archetype={pendingOffNode.archetype}
          targetPoints={pendingOffNode.targetPoints}
          onConfirm={handleConfirmOffNode}
          onCancel={() => setPendingOffNode(null)}
        />
      )}
    </div>
  );
}
