import React, { useState, useEffect, useCallback, useRef, useMemo, useId } from 'react';
import { DiceRollBreakdown, DamageDieRoll, StrikeBreakdownEntry } from '../../core/combat/types';
import { Unit } from '../../core/types/unit';
import { DEFAULT_TERRAIN_BIOME, TerrainBiome, TerrainSurface } from '../../core/grid/terrain';
import { ArenaBackgroundConfig } from './arenaBackground';
import { resolvePixelRotationPath } from '../common/tokenAssets';
import {
  DEFAULT_TERRAIN_SEED,
  TERRAIN_PATTERN_SIZE,
  TERRAIN_SURFACE_STYLES,
  getElevationTier,
  getFallbackSurfaceColors,
  getTerrainTextureBundle
} from './terrainTextures';
import {
  AttackDeliveryStyle,
  ClashSlotRole,
  computeElevationOffsets,
  resolveClashPerspective,
  resolvePlatformPalette
} from './clashDiorama';
import { AttackRollTooltip } from './AttackRollTooltip';
import { DamageRollTooltip } from './DamageRollTooltip';
import './DiceTumblerTray.css';

export interface DiceTumblerTrayProps {
  readonly attackerName: string;
  readonly targetName: string;
  readonly abilityName: string;
  readonly diceBreakdown: DiceRollBreakdown;
  readonly strikeBreakdowns?: readonly StrikeBreakdownEntry[];
  readonly onComplete: () => void;
  readonly attackerUnit?: Unit;
  readonly targetUnit?: Unit;
  readonly attackerHp?: number;
  readonly attackerMaxHp?: number;
  readonly targetHpBefore?: number;
  readonly targetHpAfter?: number;
  readonly targetMaxHp?: number;
  readonly attackDelivery?: AttackDeliveryStyle;
  readonly biome?: TerrainBiome;
  readonly attackerSurface?: TerrainSurface;
  readonly targetSurface?: TerrainSurface;
  readonly attackerElevation?: number;
  readonly targetElevation?: number;
  readonly backgroundConfig?: ArenaBackgroundConfig;
  readonly terrainSeed?: number;
  /** Instant completion without animation for unit testing */
  readonly instant?: boolean;
}

export type RollStage =
  | 'STAGE1_TUMBLE'
  | 'STAGE1_SETTLE'
  | 'STAGE2_TUMBLE'
  | 'STAGE2_SETTLE'
  | 'COMPLETE';

/**
 * Procedural SVG Polyhedral D20 Die with faceted isometric shading.
 */
export const SvgD20: React.FC<{
  value: number;
  isDiscarded?: boolean;
  isCrit?: boolean;
  isMiss?: boolean;
  isTumbling?: boolean;
  displayNumber: number;
}> = ({ isDiscarded, isCrit, isMiss, isTumbling, displayNumber }) => {
  const uid = useId();
  const facetGoldId = `${uid}-facetGold`;
  const facetCyanId = `${uid}-facetCyan`;
  const facetDarkId = `${uid}-facetDark`;

  return (
    <div
      className={`dice-wrapper dice-d20 ${isTumbling ? 'tumbling' : 'settled'} ${
        isDiscarded ? 'discarded' : ''
      } ${isCrit ? 'crit' : ''} ${isMiss ? 'fumble' : ''}`}
      data-testid="die-d20"
    >
      <svg viewBox="0 0 100 100" className="polyhedral-svg">
        <defs>
          <linearGradient id={facetGoldId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#b45309" />
          </linearGradient>
          <linearGradient id={facetCyanId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#0369a1" />
          </linearGradient>
          <linearGradient id={facetDarkId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
        </defs>

        {/* Outer Hexagon Shell */}
        <polygon
          points="50,5 90,26 90,74 50,95 10,74 10,26"
          className="d20-outer-hex"
        />

        {/* Inner Facet Triangles creating 2.5D Icosahedral depth */}
        <polygon points="50,5 90,26 50,38" className="d20-facet facet-top-right" />
        <polygon points="50,5 10,26 50,38" className="d20-facet facet-top-left" />
        <polygon points="10,26 10,74 50,65" className="d20-facet facet-mid-left" />
        <polygon points="90,26 90,74 50,65" className="d20-facet facet-mid-right" />
        <polygon points="10,74 50,95 50,65" className="d20-facet facet-bot-left" />
        <polygon points="90,74 50,95 50,65" className="d20-facet facet-bot-right" />

        {/* Central Triangle Facet displaying the face value */}
        <polygon points="50,38 90,26 50,65" className="d20-center-facet" />
        <polygon points="50,38 10,26 50,65" className="d20-center-facet-left" />

        {/* Center Face Number */}
        <text x="50" y="56" className="d20-value-text" textAnchor="middle">
          {displayNumber}
        </text>
      </svg>
      {isDiscarded && <div className="die-discard-slash" title="Discarded Roll" />}
    </div>
  );
};

/**
 * Procedural SVG Polyhedral Damage Die (d4, d6, d8, d10, d12).
 */
export const SvgDamageDie: React.FC<{
  die: DamageDieRoll;
  displayNumber: number | string;
  isTumbling?: boolean;
}> = ({ die, displayNumber, isTumbling }) => {
  const sides = die.sides;

  let content: React.ReactNode;

  if (sides === 4) {
    // D4 Caltrop Tetrahedron (Equilateral Triangle with central isometric ridge)
    content = (
      <g>
        <polygon points="50,14 14,82 50,58" className="d4-facet-left" />
        <polygon points="50,14 86,82 50,58" className="d4-facet-right" />
        <polygon points="14,82 86,82 50,58" className="d4-facet-bottom" />
        <polygon points="50,14 86,82 14,82" className="d4-outer-border" fill="none" />
        <text x="50" y="52" className="damage-value-text" textAnchor="middle">
          {displayNumber}
        </text>
      </g>
    );
  } else if (sides === 6) {
    // D6 Isometric Cube (Top, Left, Right faces)
    content = (
      <g>
        <polygon points="50,12 88,34 50,56 12,34" className="d6-facet-top" />
        <polygon points="12,34 50,56 50,92 12,70" className="d6-facet-left" />
        <polygon points="50,56 88,34 88,70 50,92" className="d6-facet-right" />
        <polygon points="50,12 88,34 88,70 50,92 12,70 12,34" className="d6-outer-border" fill="none" />
        <text x="50" y="58" className="damage-value-text d6-text" textAnchor="middle">
          {displayNumber}
        </text>
      </g>
    );
  } else if (sides === 10) {
    // D10 Kite Pentagonal Trapezohedron
    content = (
      <g>
        <polygon points="50,8 14,36 50,52" className="d10-facet-top-left" />
        <polygon points="50,8 86,36 50,52" className="d10-facet-top-right" />
        <polygon points="14,36 26,82 50,94 50,52" className="d10-facet-bot-left" />
        <polygon points="86,36 74,82 50,94 50,52" className="d10-facet-bot-right" />
        <polygon points="50,8 86,36 74,82 50,94 26,82 14,36" className="d10-outer-border" fill="none" />
        <text x="50" y="58" className="damage-value-text" textAnchor="middle">
          {displayNumber}
        </text>
      </g>
    );
  } else if (sides === 12) {
    // D12 Dodecahedron (Central Pentagon surrounded by 5 facets)
    content = (
      <g>
        <polygon points="50,30 70,44 62,68 38,68 30,44" className="d12-center-pentagon" />
        <polygon points="50,30 30,44 14,26 50,12" className="d12-facet-top-left" />
        <polygon points="50,30 70,44 86,26 50,12" className="d12-facet-top-right" />
        <polygon points="70,44 62,68 88,74 86,26" className="d12-facet-right" />
        <polygon points="62,68 38,68 50,94 88,74" className="d12-facet-bot-right" />
        <polygon points="38,68 30,44 14,26 12,74 50,94" className="d12-facet-left" />
        <polygon points="50,12 86,26 88,74 50,94 12,74 14,26" className="d12-outer-border" fill="none" />
        <text x="50" y="55" className="damage-value-text" textAnchor="middle">
          {displayNumber}
        </text>
      </g>
    );
  } else {
    // D8 Octahedron Diamond (and generic fallback)
    content = (
      <g>
        <polygon points="50,8 90,50 50,92 10,50" className="d8-outer-diamond" />
        <polygon points="50,8 90,50 50,50" className="d8-facet-top-right" />
        <polygon points="50,8 10,50 50,50" className="d8-facet-top-left" />
        <polygon points="50,50 90,50 50,92" className="d8-facet-bot-right" />
        <polygon points="50,50 10,50 50,92" className="d8-facet-bot-left" />
        <text x="50" y="56" className="damage-value-text" textAnchor="middle">
          {displayNumber}
        </text>
      </g>
    );
  }

  return (
    <div
      className={`dice-wrapper dice-damage sides-${sides} ${isTumbling ? 'tumbling' : 'settled'}`}
      data-testid="die-damage"
    >
      <svg viewBox="0 0 100 100" className="polyhedral-svg">
        {content}
      </svg>
      <span className="die-label">d{sides}</span>
    </div>
  );
};

export const DICE_TRAY_TIMINGS = {
  STAGE1_TUMBLE_MS: 1000,  // D20 tumble duration (~1.0s)
  STAGE1_SETTLE_MS: 1800,  // Pause on attack check vs defense & hit outcome (~1.8s)
  STAGE1_MISS_MS: 2200,    // Pause on miss before dismissing (~2.2s)
  STAGE2_TUMBLE_MS: 1000,  // Damage dice tumble duration (~1.0s)
  STAGE2_SETTLE_MS: 2200,  // Pause on damage dice, impact & total damage before finishing (~2.2s)
  NUMBER_CYCLE_MS: 55      // Dice face number cycling speed during tumble
} as const;

export const MULTI_STRIKE_TRAY_TIMINGS = {
  STAGE1_TUMBLE_MS: 400,   // Accelerated d20 tumble per combo strike
  STAGE1_SETTLE_MS: 450,   // Brief hit confirmation before damage roll
  STAGE1_MISS_MS: 550,     // Brief miss flash before advancing to next strike
  STAGE2_TUMBLE_MS: 350,   // Accelerated damage die tumble
  STAGE2_SETTLE_MS: 450,   // Impact & HP step before advancing to next strike (~1.65s/beat)
  NUMBER_CYCLE_MS: 45
} as const;

/**
 * Foreshortened 2.5D extruded pixel-art hex platform matching the battlefield's
 * procedural terrain textures, rock-strata cliff walls, overhang lip, and bevels.
 */
const HexPedestalSvg: React.FC<{
  readonly idPrefix: string;
  readonly surface: TerrainSurface;
  readonly elevation: number;
  readonly cliffHeight: number;
  readonly isForeground: boolean;
  readonly terrainSeed: number;
}> = ({ idPrefix, surface, elevation, cliffHeight, isForeground, terrainSeed }) => {
  const bundle = useMemo(
    () => getTerrainTextureBundle(surface, terrainSeed),
    [surface, terrainSeed]
  );
  const surfaceStyle = TERRAIN_SURFACE_STYLES[surface] ?? TERRAIN_SURFACE_STYLES.grass;
  const { tierIndex, tier } = getElevationTier(surface, elevation);
  const fallback = getFallbackSurfaceColors(surface, elevation);

  const width = isForeground ? 176 : 132;
  const rx = isForeground ? 74 : 55;
  const ry = isForeground ? 26 : 20;
  const cx = width / 2;
  const cy = ry + 4;
  const wallDrop = Math.max(8, cliffHeight);
  const height = Math.ceil(cy + ry + wallDrop + 6);

  // Pointy-topped foreshortened hex vertices (North -> NE -> SE -> South -> SW -> NW)
  const v0 = { x: cx, y: cy - ry };
  const v1 = { x: cx + rx, y: cy - ry * 0.5 };
  const v2 = { x: cx + rx, y: cy + ry * 0.5 };
  const v3 = { x: cx, y: cy + ry };
  const v4 = { x: cx - rx, y: cy + ry * 0.5 };
  const v5 = { x: cx - rx, y: cy - ry * 0.5 };

  const fmt = (pts: ReadonlyArray<{ x: number; y: number }>) =>
    pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  const topPoints = fmt([v0, v1, v2, v3, v4, v5]);
  const swWallPoints = fmt([
    v4,
    v3,
    { x: v3.x, y: v3.y + wallDrop },
    { x: v4.x, y: v4.y + wallDrop }
  ]);
  const seWallPoints = fmt([
    v3,
    v2,
    { x: v2.x, y: v2.y + wallDrop },
    { x: v3.x, y: v3.y + wallDrop }
  ]);
  const lipDrop = 3.5;
  const swLipPoints = fmt([
    v4,
    v3,
    { x: v3.x, y: v3.y + lipDrop },
    { x: v4.x, y: v4.y + lipDrop }
  ]);
  const seLipPoints = fmt([
    v3,
    v2,
    { x: v2.x, y: v2.y + lipDrop },
    { x: v3.x, y: v3.y + lipDrop }
  ]);

  const topUrl = bundle.tiers[tierIndex]?.[0] ?? null;
  const topPatternId = `${idPrefix}-top-${surface}-${tierIndex}`;
  const wallSwPatternId = `${idPrefix}-wall-sw-${surface}`;
  const wallSePatternId = `${idPrefix}-wall-se-${surface}`;

  const topFill = topUrl ? `url(#${topPatternId})` : fallback.top;
  const wallSwFill = bundle.wallSw ? `url(#${wallSwPatternId})` : fallback.wallSw;
  const wallSeFill = bundle.wallSe ? `url(#${wallSePatternId})` : fallback.wallSe;

  const borderStroke =
    elevation >= 2
      ? 'rgba(245, 158, 11, 0.62)'
      : elevation === 1
      ? 'rgba(56, 189, 248, 0.48)'
      : 'rgba(7, 10, 18, 0.58)';
  const borderWidth = elevation >= 2 ? 1.6 : elevation === 1 ? 1.35 : 1.1;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="diorama-hex-svg"
      aria-hidden="true"
      data-testid={`${idPrefix}-hex-pedestal`}
    >
      <defs>
        {topUrl && (
          <pattern
            id={topPatternId}
            patternUnits="userSpaceOnUse"
            width={TERRAIN_PATTERN_SIZE}
            height={TERRAIN_PATTERN_SIZE}
          >
            <image
              href={topUrl}
              width={TERRAIN_PATTERN_SIZE}
              height={TERRAIN_PATTERN_SIZE}
              className="pixel-art"
              style={{ imageRendering: 'pixelated' }}
              preserveAspectRatio="none"
            />
          </pattern>
        )}
        {bundle.wallSw && (
          <pattern
            id={wallSwPatternId}
            patternUnits="userSpaceOnUse"
            width={TERRAIN_PATTERN_SIZE}
            height={TERRAIN_PATTERN_SIZE}
          >
            <image
              href={bundle.wallSw}
              width={TERRAIN_PATTERN_SIZE}
              height={TERRAIN_PATTERN_SIZE}
              className="pixel-art"
              style={{ imageRendering: 'pixelated' }}
              preserveAspectRatio="none"
            />
          </pattern>
        )}
        {bundle.wallSe && (
          <pattern
            id={wallSePatternId}
            patternUnits="userSpaceOnUse"
            width={TERRAIN_PATTERN_SIZE}
            height={TERRAIN_PATTERN_SIZE}
          >
            <image
              href={bundle.wallSe}
              width={TERRAIN_PATTERN_SIZE}
              height={TERRAIN_PATTERN_SIZE}
              className="pixel-art"
              style={{ imageRendering: 'pixelated' }}
              preserveAspectRatio="none"
            />
          </pattern>
        )}
        <radialGradient id={`${idPrefix}-shadow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(2, 6, 23, 0.72)" />
          <stop offset="75%" stopColor="rgba(2, 6, 23, 0.25)" />
          <stop offset="100%" stopColor="rgba(2, 6, 23, 0)" />
        </radialGradient>
      </defs>

      {/* Extruded SW (shadowed) & SE (lit) rock-strata cliff walls */}
      <polygon points={swWallPoints} fill={wallSwFill} stroke="rgba(8, 12, 20, 0.75)" strokeWidth="1.1" />
      <polygon points={seWallPoints} fill={wallSeFill} stroke="rgba(8, 12, 20, 0.75)" strokeWidth="1.1" />

      {/* Overhang Lip & Under-Lip Crease */}
      <polygon points={swLipPoints} fill={tier.lip} opacity="0.94" />
      <polygon points={seLipPoints} fill={tier.lip} opacity="0.94" />
      <line
        x1={v4.x}
        y1={v4.y + lipDrop}
        x2={v3.x}
        y2={v3.y + lipDrop}
        stroke="rgba(0, 0, 0, 0.48)"
        strokeWidth="1"
      />
      <line
        x1={v3.x}
        y1={v3.y + lipDrop}
        x2={v2.x}
        y2={v2.y + lipDrop}
        stroke="rgba(0, 0, 0, 0.48)"
        strokeWidth="1"
      />

      {/* Hex Top Surface */}
      <polygon points={topPoints} fill={topFill} stroke={borderStroke} strokeWidth={borderWidth} />

      {/* Sunlit Top Bevel Highlight & South Bevel Shadow */}
      <polyline
        points={fmt([v5, v0, v1])}
        fill="none"
        stroke={surfaceStyle.bevelHi}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polyline
        points={fmt([v4, v3, v2])}
        fill="none"
        stroke={surfaceStyle.bevelLo}
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Contact Ground Shadow under Combatant */}
      <ellipse cx={cx} cy={cy + 2} rx={rx * 0.42} ry={ry * 0.4} fill={`url(#${idPrefix}-shadow)`} />
    </svg>
  );
};

/**
 * Visual Dice Tumbler Tray: Top-center celestial clash banner providing
 * physical 2.5D tumbling dice and combatant token clash animations.
 */
export const DiceTumblerTray: React.FC<DiceTumblerTrayProps> = ({
  attackerName,
  targetName,
  abilityName,
  diceBreakdown,
  strikeBreakdowns,
  onComplete,
  attackerUnit,
  targetUnit,
  attackerHp,
  attackerMaxHp,
  targetHpBefore,
  targetHpAfter,
  targetMaxHp,
  attackDelivery = 'MELEE',
  biome = DEFAULT_TERRAIN_BIOME,
  attackerSurface,
  targetSurface,
  attackerElevation = 0,
  targetElevation = 0,
  backgroundConfig,
  terrainSeed = DEFAULT_TERRAIN_SEED,
  instant = false
}) => {
  const isMultiStrike = Boolean(strikeBreakdowns && strikeBreakdowns.length > 1);
  const [strikeIndex, setStrikeIndex] = useState(0);
  const activeStrike = isMultiStrike ? strikeBreakdowns![Math.min(strikeIndex, strikeBreakdowns!.length - 1)] : undefined;
  const activeBreakdown = activeStrike ? activeStrike.diceBreakdown : diceBreakdown;
  const activeTargetHpBefore = activeStrike ? activeStrike.targetHpBefore : targetHpBefore;
  const activeTargetHpAfter = activeStrike ? activeStrike.targetHpAfter : targetHpAfter;
  const timings = isMultiStrike ? MULTI_STRIKE_TRAY_TIMINGS : DICE_TRAY_TIMINGS;

  const [stage, setStage] = useState<RollStage>(
    instant ? 'COMPLETE' : 'STAGE1_TUMBLE'
  );
  const [d20DisplayNumbers, setD20DisplayNumbers] = useState<number[]>(
    activeBreakdown.d20Rolls.map(() => 10)
  );
  const [damageDisplayNumbers, setDamageDisplayNumbers] = useState<number[]>(
    activeBreakdown.damageDice.map((d) => d.roll)
  );

  const isCompletedRef = useRef(false);
  const finish = useCallback(() => {
    if (!isCompletedRef.current) {
      isCompletedRef.current = true;
      setStage('COMPLETE');
      onComplete();
    }
  }, [onComplete]);

  const advanceStrikeOrFinish = useCallback(() => {
    if (isMultiStrike && strikeBreakdowns && strikeIndex + 1 < strikeBreakdowns.length) {
      const nextIdx = strikeIndex + 1;
      const nextBreakdown = strikeBreakdowns[nextIdx].diceBreakdown;
      setStrikeIndex(nextIdx);
      setD20DisplayNumbers(nextBreakdown.d20Rolls.map(() => 10));
      setDamageDisplayNumbers(nextBreakdown.damageDice.map((d) => d.roll));
      setStage('STAGE1_TUMBLE');
      return;
    }
    finish();
  }, [isMultiStrike, strikeBreakdowns, strikeIndex, finish]);

  // Handle instant mode (e.g. unit tests or when disabled)
  useEffect(() => {
    if (instant) {
      finish();
    }
  }, [instant, finish]);

  // Stage 1: Attack Check Tumble & Settle
  useEffect(() => {
    if (instant || stage !== 'STAGE1_TUMBLE') return;

    // Cycle random d20 numbers rapidly during tumble
    const interval = setInterval(() => {
      setD20DisplayNumbers(activeBreakdown.d20Rolls.map(() => Math.floor(Math.random() * 20) + 1));
    }, timings.NUMBER_CYCLE_MS);

    const tumbleTimer = setTimeout(() => {
      clearInterval(interval);
      setD20DisplayNumbers([...activeBreakdown.d20Rolls]);
      setStage('STAGE1_SETTLE');
    }, timings.STAGE1_TUMBLE_MS);

    return () => {
      clearInterval(interval);
      clearTimeout(tumbleTimer);
    };
  }, [stage, instant, strikeIndex, activeBreakdown.d20Rolls, timings.NUMBER_CYCLE_MS, timings.STAGE1_TUMBLE_MS]);

  // Stage 1 -> Stage 2 (or Advance/Dismiss on Miss)
  useEffect(() => {
    if (instant || stage !== 'STAGE1_SETTLE') return;

    const delay =
      activeBreakdown.hitOutcome === 'MISS' || activeBreakdown.damageDice.length === 0
        ? timings.STAGE1_MISS_MS
        : timings.STAGE1_SETTLE_MS;

    const timer = setTimeout(() => {
      if (activeBreakdown.hitOutcome === 'MISS' || activeBreakdown.damageDice.length === 0) {
        advanceStrikeOrFinish();
      } else {
        setStage('STAGE2_TUMBLE');
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [
    stage,
    instant,
    strikeIndex,
    activeBreakdown.hitOutcome,
    activeBreakdown.damageDice.length,
    timings.STAGE1_MISS_MS,
    timings.STAGE1_SETTLE_MS,
    advanceStrikeOrFinish
  ]);

  // Stage 2: Damage Dice Tumble & Settle
  useEffect(() => {
    if (instant || stage !== 'STAGE2_TUMBLE') return;

    const interval = setInterval(() => {
      setDamageDisplayNumbers(
        activeBreakdown.damageDice.map((d) => Math.floor(Math.random() * d.sides) + 1)
      );
    }, timings.NUMBER_CYCLE_MS);

    const timer = setTimeout(() => {
      clearInterval(interval);
      setDamageDisplayNumbers(activeBreakdown.damageDice.map((d) => d.roll));
      setStage('STAGE2_SETTLE');
    }, timings.STAGE2_TUMBLE_MS);

    return () => {
      clearInterval(interval);
      clearTimeout(timer);
    };
  }, [stage, instant, strikeIndex, activeBreakdown.damageDice, timings.NUMBER_CYCLE_MS, timings.STAGE2_TUMBLE_MS]);

  // Stage 2 Settle -> Advance Strike or Finish
  useEffect(() => {
    if (instant || stage !== 'STAGE2_SETTLE') return;

    const timer = setTimeout(() => {
      advanceStrikeOrFinish();
    }, timings.STAGE2_SETTLE_MS);

    return () => clearTimeout(timer);
  }, [stage, instant, strikeIndex, timings.STAGE2_SETTLE_MS, advanceStrikeOrFinish]);

  // Global click-to-skip & Spacebar handler
  useEffect(() => {
    if (instant || stage === 'COMPLETE') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        finish();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [instant, stage, finish]);

  if (stage === 'COMPLETE') {
    return null;
  }

  const isAdvantage = activeBreakdown.advantage === 'ADVANTAGE';
  const isDisadvantage = activeBreakdown.advantage === 'DISADVANTAGE';
  const isCrit = activeBreakdown.hitOutcome === 'CRITICAL_HIT';
  const isGraze = activeBreakdown.hitOutcome === 'GRAZE';
  const isMiss = activeBreakdown.hitOutcome === 'MISS';

  const sign = activeBreakdown.netModifier >= 0 ? `+${activeBreakdown.netModifier}` : `${activeBreakdown.netModifier}`;
  const dmgModSign = activeBreakdown.damageModifier >= 0 ? `+${activeBreakdown.damageModifier}` : `${activeBreakdown.damageModifier}`;

  const isDamageSettled = stage === 'STAGE2_SETTLE';
  const displayedTargetHp = isDamageSettled
    ? (activeTargetHpAfter ?? activeTargetHpBefore)
    : (activeTargetHpBefore ?? activeTargetHpAfter);
  const resolvedTargetMaxHp = targetMaxHp ?? targetUnit?.effectiveVitals.maxHp;
  const resolvedAttackerMaxHp = attackerMaxHp ?? attackerUnit?.effectiveVitals.maxHp;
  const resolvedAttackerHp = attackerHp ?? resolvedAttackerMaxHp;
  const isTargetDefeatedVisible =
    isDamageSettled && activeTargetHpAfter !== undefined && activeTargetHpAfter <= 0;

  const perspective = resolveClashPerspective(attackerUnit, targetUnit);
  const fgIsAttacker = perspective.foregroundRole === 'ATTACKER';
  const attackDirClass = perspective.attackDirection === 'FG_TO_BG' ? 'dir-fg-to-bg' : 'dir-bg-to-fg';
  const deliveryClass = `delivery-${attackDelivery.toLowerCase()}`;

  const buildSlot = (role: ClashSlotRole, isForeground: boolean) => {
    const isAttacker = role === 'ATTACKER';
    const unit = isAttacker ? attackerUnit : targetUnit;
    const name = isAttacker ? attackerName : targetName;
    const faction = (unit?.faction ?? (isAttacker ? 'PLAYER' : 'ENEMY')).toLowerCase();
    const rotation = isForeground ? perspective.foregroundRotation : perspective.backgroundRotation;
    const spriteSrc = unit ? resolvePixelRotationPath(unit, rotation) : null;
    const hp = isAttacker ? resolvedAttackerHp : displayedTargetHp;
    const maxHp = isAttacker ? resolvedAttackerMaxHp : resolvedTargetMaxHp;
    const hpPct =
      hp !== undefined && maxHp !== undefined && maxHp > 0
        ? Math.max(0, Math.min(100, Math.round((hp / maxHp) * 100)))
        : undefined;
    const surface = isAttacker ? attackerSurface : targetSurface;
    const elevation = isAttacker ? attackerElevation : targetElevation;
    const palette = resolvePlatformPalette(surface, elevation, biome);
    const isDefeated = !isAttacker && isTargetDefeatedVisible;
    const isDamaged = !isAttacker && isDamageSettled && !isMiss;

    let animClass = 'diorama-idle';
    const slotKey = isForeground ? 'fg' : 'bg';
    if (isAttacker) {
      if (stage === 'STAGE1_TUMBLE') {
        animClass = attackDelivery === 'MAGIC' ? `diorama-cast-charge-${slotKey}` : `diorama-windup-${slotKey}`;
      } else if (stage === 'STAGE1_SETTLE') {
        if (attackDelivery === 'MELEE') {
          animClass = isMiss ? `diorama-melee-whiff-${slotKey}` : `diorama-melee-dash-${slotKey}`;
        } else if (attackDelivery === 'RANGED') {
          animClass = `diorama-ranged-fire-${slotKey}`;
        } else {
          animClass = `diorama-magic-release-${slotKey}`;
        }
      } else if (stage === 'STAGE2_TUMBLE') {
        animClass =
          attackDelivery === 'MELEE'
            ? `diorama-melee-poise-${slotKey}`
            : `diorama-followthrough-${slotKey}`;
      } else if (stage === 'STAGE2_SETTLE') {
        animClass =
          attackDelivery === 'MELEE'
            ? `diorama-melee-strike-${slotKey}`
            : `diorama-followthrough-${slotKey}`;
      }
    } else {
      if (stage === 'STAGE1_SETTLE' && isMiss) {
        animClass = `diorama-evade-${slotKey}`;
      } else if (isDamageSettled && !isMiss) {
        animClass = `${isCrit ? `diorama-crit-hit-${slotKey}` : `diorama-hit-${slotKey}`} ${
          isDefeated ? 'clash-defeated' : ''
        }`.trim();
      }
    }

    return {
      role,
      isAttacker,
      isForeground,
      name,
      unit,
      faction,
      spriteSrc,
      hp,
      maxHp,
      hpPct,
      elevation,
      palette,
      isDefeated,
      isDamaged,
      animClass
    };
  };

  const fgSlot = buildSlot(perspective.foregroundRole, true);
  const bgSlot = buildSlot(perspective.backgroundRole, false);
  const elevationOffsets = computeElevationOffsets(fgSlot.elevation, bgSlot.elevation);

  const stageShakeClass =
    isDamageSettled && !isMiss
      ? isCrit
        ? 'stage-impact-crit'
        : 'stage-impact-hit'
      : '';

  const showMagicCastSigil =
    attackDelivery === 'MAGIC' &&
    (stage === 'STAGE1_TUMBLE' || stage === 'STAGE1_SETTLE' || stage === 'STAGE2_TUMBLE');
  const showProjectileVfx =
    (attackDelivery === 'RANGED' || attackDelivery === 'MAGIC') &&
    (stage === 'STAGE1_SETTLE' || stage === 'STAGE2_TUMBLE');
  const showImpactVfx = isDamageSettled && !isMiss;
  const showMissCallout = stage === 'STAGE1_SETTLE' && isMiss;
  const showDamageCallout = isDamageSettled && !isMiss;

  const targetIsFg = !fgIsAttacker;
  const targetPoint = targetIsFg ? { x: 382, y: 132 } : { x: 162, y: 90 };
  const attackerPoint = fgIsAttacker ? { x: 382, y: 132 } : { x: 162, y: 90 };

  const deliveryIcon = attackDelivery === 'MAGIC' ? '✨' : attackDelivery === 'RANGED' ? '🏹' : '⚔️';

  const rolledDiceSum = activeBreakdown.damageDice.reduce((sum, d) => sum + d.roll, 0);
  const critMaxBonus = activeBreakdown.critMaxBonus ?? 0;
  const mitigation = activeBreakdown.mitigation ?? 0;
  const mitigationType = activeBreakdown.mitigationType ?? 'Armor';
  const hasDamageTooltip = Boolean(
    activeBreakdown.damageBreakdownComponents && activeBreakdown.damageBreakdownComponents.length > 0
  );

  // Compute running combo total damage across completed beats (and current beat once STAGE2_SETTLE)
  const runningComboDamage = isMultiStrike && strikeBreakdowns
    ? strikeBreakdowns.reduce((sum, entry, i) => {
        if (i < strikeIndex || (i === strikeIndex && stage === 'STAGE2_SETTLE')) {
          return sum + entry.diceBreakdown.totalDamage;
        }
        return sum;
      }, 0)
    : 0;
  const showActiveCadenceBadge =
    isMultiStrike &&
    stage !== 'STAGE1_TUMBLE' &&
    Boolean(activeStrike?.cadenceStacksAfter && activeStrike.cadenceStacksAfter > 0);
  const showActiveStaggerBadge =
    isMultiStrike &&
    stage !== 'STAGE1_TUMBLE' &&
    Boolean(activeStrike?.triggeredStagger);

  const renderHudPlate = (slot: ReturnType<typeof buildSlot>, placementClass: string) => {
    const hpStateClass =
      slot.hpPct !== undefined && slot.hpPct <= 25
        ? 'hp-critical'
        : slot.hpPct !== undefined && slot.hpPct <= 55
        ? 'hp-warning'
        : 'hp-healthy';

    return (
      <div
        className={`diorama-hud-plate ${placementClass} faction-${slot.faction} ${
          slot.isAttacker ? 'is-attacker' : 'is-target'
        }`}
        data-testid={slot.isAttacker ? 'diorama-attacker-hud' : 'diorama-target-hud'}
      >
        <div className="diorama-hud-top">
          <span className="unit-name">{slot.name}</span>
          {!slot.isAttacker && (
            <span className="defense-badge">
              {activeBreakdown.defenseType} {activeBreakdown.targetDefense}
            </span>
          )}
        </div>
        {slot.hp !== undefined && slot.maxHp !== undefined && (
          <div className="diorama-hp-row">
            <div className="diorama-hp-track" aria-hidden="true">
              <div
                className={`diorama-hp-fill ${hpStateClass} ${slot.isDamaged ? 'hp-draining' : ''}`}
                style={{ width: `${slot.hpPct ?? 100}%` }}
              />
            </div>
            <span
              className={`diorama-hp-text ${slot.isDamaged ? 'hp-damaged' : ''} ${
                slot.isDefeated ? 'hp-zero' : ''
              }`}
              data-testid={slot.isAttacker ? 'clash-attacker-hp' : 'clash-target-hp'}
            >
              {slot.hp}/{slot.maxHp}
            </span>
          </div>
        )}
      </div>
    );
  };

  const renderCombatantSlot = (
    slot: ReturnType<typeof buildSlot>,
    offsetY: number,
    cliffHeight: number
  ) => {
    const posClass = slot.isForeground ? 'slot-foreground' : 'slot-background';
    const idPrefix = slot.isForeground ? 'diorama-fg' : 'diorama-bg';
    const hexRy = slot.isForeground ? 26 : 20;
    const wallDrop = Math.max(8, cliffHeight);
    const hexCenterFromBottom = hexRy + wallDrop + 6;
    const spriteFootInset = slot.isForeground ? 20 : 14;
    const spriteMarginBottom = Math.max(8, hexCenterFromBottom - spriteFootInset);

    return (
      <div
        className={`diorama-slot ${posClass}`}
        style={{ transform: `translateY(${offsetY}px)` }}
        data-testid={slot.isForeground ? 'diorama-foreground-slot' : 'diorama-background-slot'}
        data-elevation-offset={offsetY}
        data-surface={slot.palette.surface}
      >
        {/* 2.5D Procedural Pixel-Art Hex Platform */}
        <div className="diorama-platform">
          <HexPedestalSvg
            idPrefix={idPrefix}
            surface={slot.palette.surface}
            elevation={slot.elevation}
            cliffHeight={cliffHeight}
            isForeground={slot.isForeground}
            terrainSeed={terrainSeed}
          />
          {showMagicCastSigil && slot.isAttacker && (
            <div
              className="diorama-magic-sigil"
              style={{ bottom: `${hexCenterFromBottom}px` }}
              data-testid="diorama-magic-sigil"
              aria-hidden="true"
            />
          )}
        </div>

        {/* Combatant Pixel Sprite */}
        <div
          className={`diorama-sprite-wrap ${
            slot.isForeground ? 'sprite-fg' : 'sprite-bg'
          } ${slot.isAttacker ? 'attacker-token' : 'target-token'} faction-${slot.faction} ${
            slot.animClass
          }`}
          style={{ marginBottom: `${spriteMarginBottom}px` }}
          data-testid={slot.isAttacker ? 'clash-attacker-token' : 'clash-target-token'}
        >
          {slot.spriteSrc ? (
            <img
              src={slot.spriteSrc}
              alt={slot.name}
              className="diorama-sprite-img pixel-art"
            />
          ) : (
            <div className={`diorama-sprite-fallback faction-${slot.faction}`} aria-hidden="true">
              {slot.isAttacker ? '⚔️' : '🛡️'}
            </div>
          )}
          {slot.isDefeated && (
            <span
              className="clash-defeated-skull-overlay"
              data-testid="clash-defeated-badge"
              aria-label="Yielded"
            >
              🏳️
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className="dice-tumbler-tray-overlay"
      onClick={finish}
      data-testid="dice-tumbler-tray"
    >
      <div
        className="dice-tumbler-tray-card"
        onClick={(e) => {
          e.stopPropagation();
          finish();
        }}
      >
        {/* Shining Force Style 2.5D Over-the-Shoulder Clash Diorama */}
        <div
          className={`clash-diorama-stage ${attackDirClass} ${deliveryClass} ${stageShakeClass}`}
          data-testid="clash-diorama-stage"
          data-attack-direction={perspective.attackDirection}
          data-attack-delivery={attackDelivery}
          data-strike-index={isMultiStrike ? strikeIndex : undefined}
        >
          {/* Cosmic Arena Backdrop */}
          <div
            className="diorama-sky-backdrop"
            style={
              backgroundConfig
                ? {
                    backgroundImage: `url(${backgroundConfig.image})`,
                    filter: backgroundConfig.filter
                  }
                : undefined
            }
            aria-hidden="true"
          />
          <div className="diorama-atmosphere-overlay" aria-hidden="true" />

          {/* Active Ability Banner (Top-Right) */}
          <div className="diorama-ability-banner" data-testid="diorama-ability-banner">
            <span className="ability-badge">
              <span className="ability-delivery-icon" aria-hidden="true">{deliveryIcon}</span>
              {abilityName}
            </span>
            {isMultiStrike && strikeBreakdowns && (
              <div className="diorama-combo-strip" data-testid="diorama-combo-strip">
                {strikeBreakdowns.map((entry, i) => {
                  const isDone =
                    i < strikeIndex ||
                    (i === strikeIndex &&
                      (stage === 'STAGE2_SETTLE' ||
                        (stage === 'STAGE1_SETTLE' && entry.diceBreakdown.hitOutcome === 'MISS')));
                  const isCurrent = i === strikeIndex;
                  let pillTone = '';
                  let pillText = `Strike ${entry.strikeIndex}`;
                  if (isDone) {
                    const out = entry.diceBreakdown.hitOutcome;
                    if (out === 'MISS') {
                      pillTone = 'pill-miss';
                      pillText = `#${entry.strikeIndex} MISS`;
                    } else if (out === 'CRITICAL_HIT') {
                      pillTone = 'pill-crit';
                      pillText = `#${entry.strikeIndex} CRIT -${entry.diceBreakdown.totalDamage}`;
                    } else if (out === 'GRAZE') {
                      pillTone = 'pill-graze';
                      pillText = `#${entry.strikeIndex} GRZ -${entry.diceBreakdown.totalDamage}`;
                    } else {
                      pillTone = 'pill-hit';
                      pillText = `#${entry.strikeIndex} -${entry.diceBreakdown.totalDamage}`;
                    }
                  }
                  return (
                    <span
                      key={entry.strikeIndex}
                      className={`combo-strike-pill ${isCurrent ? 'is-active' : ''} ${pillTone}`.trim()}
                      data-testid={`combo-strike-pill-${i}`}
                    >
                      {pillText}
                    </span>
                  );
                })}
                {runningComboDamage > 0 && (
                  <span className="combo-total-pill" data-testid="combo-total-pill">
                    Total -{runningComboDamage}
                  </span>
                )}
              </div>
            )}
            {(showActiveCadenceBadge || showActiveStaggerBadge) && (
              <div className="diorama-combo-badges">
                {showActiveCadenceBadge && (
                  <span className="diorama-cadence-badge" data-testid="diorama-cadence-badge">
                    Cadence ×{activeStrike!.cadenceStacksAfter}
                  </span>
                )}
                {showActiveStaggerBadge && (
                  <span className="diorama-stagger-badge" data-testid="diorama-stagger-badge">
                    ⚡ STAGGERED!
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Background-Left Combatant (South-East) */}
          {renderCombatantSlot(bgSlot, elevationOffsets.bgOffsetY, elevationOffsets.bgCliffHeight)}

          {/* Diagonal Delivery & Impact SVG VFX Layer */}
          <svg
            viewBox="0 0 520 210"
            className="diorama-vfx-layer"
            aria-hidden="true"
            data-testid="diorama-vfx-layer"
          >
            <defs>
              <linearGradient id="vfxBoltGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#fde68a" stopOpacity="0" />
                <stop offset="55%" stopColor="#fbbf24" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="1" />
              </linearGradient>
              <radialGradient id="vfxMagicOrb" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
                <stop offset="45%" stopColor="#c084fc" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="vfxSlashSteel" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={isCrit ? '#fef08a' : '#e0f2fe'} stopOpacity="0.1" />
                <stop offset="45%" stopColor="#ffffff" stopOpacity="1" />
                <stop offset="100%" stopColor={isCrit ? '#f59e0b' : '#38bdf8'} stopOpacity="0.15" />
              </linearGradient>
            </defs>

            {/* RANGED Projectile Streak */}
            {showProjectileVfx && attackDelivery === 'RANGED' && (
              <g key={`ranged-${strikeIndex}`} className={`vfx-ranged-projectile ${attackDirClass}`} data-testid="vfx-ranged-projectile">
                <line
                  x1={attackerPoint.x}
                  y1={attackerPoint.y}
                  x2={targetPoint.x}
                  y2={targetPoint.y}
                  stroke="url(#vfxBoltGrad)"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray="52 260"
                />
                <circle
                  cx={targetPoint.x}
                  cy={targetPoint.y}
                  r="4"
                  fill="#fef08a"
                  className="vfx-projectile-tip"
                />
              </g>
            )}

            {/* MAGIC Arcane Surge / Bolt */}
            {showProjectileVfx && attackDelivery === 'MAGIC' && (
              <g key={`magic-${strikeIndex}`} className={`vfx-magic-bolt ${attackDirClass}`} data-testid="vfx-magic-bolt">
                <line
                  x1={attackerPoint.x}
                  y1={attackerPoint.y}
                  x2={targetPoint.x}
                  y2={targetPoint.y}
                  stroke="#a855f7"
                  strokeOpacity="0.55"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray="64 260"
                />
                <circle
                  cx={(attackerPoint.x + targetPoint.x) / 2}
                  cy={(attackerPoint.y + targetPoint.y) / 2}
                  r="18"
                  fill="url(#vfxMagicOrb)"
                  className="vfx-magic-orb-pulse"
                />
              </g>
            )}

            {/* STAGE2_SETTLE Impact Effects */}
            {showImpactVfx && attackDelivery === 'MELEE' && (
              <g
                key={`melee-impact-${strikeIndex}`}
                className={`vfx-melee-slash ${isCrit ? 'vfx-crit' : ''}`}
                transform={`translate(${targetPoint.x}, ${targetPoint.y})`}
                data-testid="vfx-melee-slash"
              >
                <path
                  d="M -42 -28 Q 2 -10 42 32 Q 6 6 -42 -28 Z"
                  fill="url(#vfxSlashSteel)"
                />
                <path
                  d="M -30 22 Q 4 -4 34 -24"
                  fill="none"
                  stroke={isCrit ? '#fbbf24' : '#7dd3fc'}
                  strokeWidth={isCrit ? '4' : '2.5'}
                  strokeLinecap="round"
                  opacity="0.85"
                />
              </g>
            )}

            {showImpactVfx && attackDelivery === 'RANGED' && (
              <g
                key={`ranged-impact-${strikeIndex}`}
                className={`vfx-ranged-impact ${isCrit ? 'vfx-crit' : ''}`}
                transform={`translate(${targetPoint.x}, ${targetPoint.y})`}
                data-testid="vfx-ranged-impact"
              >
                <circle cx="0" cy="0" r={isCrit ? '26' : '18'} fill="none" stroke="#fbbf24" strokeWidth="3" />
                <path
                  d="M -22 -14 L 22 14 M -14 22 L 14 -22 M -26 0 L 26 0"
                  stroke="#fef08a"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </g>
            )}

            {showImpactVfx && attackDelivery === 'MAGIC' && (
              <g
                key={`magic-impact-${strikeIndex}`}
                className={`vfx-magic-impact ${isCrit ? 'vfx-crit' : ''}`}
                transform={`translate(${targetPoint.x}, ${targetPoint.y})`}
                data-testid="vfx-magic-impact"
              >
                <circle cx="0" cy="0" r={isCrit ? '36' : '28'} fill="url(#vfxMagicOrb)" />
                <circle
                  cx="0"
                  cy="0"
                  r={isCrit ? '34' : '24'}
                  fill="none"
                  stroke={isCrit ? '#fbbf24' : '#e879f9'}
                  strokeWidth="2.5"
                />
                <path
                  d="M 0 -34 L 6 -6 L 34 0 L 6 6 L 0 34 L -6 6 L -34 0 L -6 -6 Z"
                  fill="#ffffff"
                  opacity="0.9"
                />
              </g>
            )}
          </svg>

          {/* Foreground-Right Combatant (North-West) */}
          {renderCombatantSlot(fgSlot, elevationOffsets.fgOffsetY, elevationOffsets.fgCliffHeight)}

          {/* In-Stage Floating Callout (MISS / Damage) */}
          {(showMissCallout || showDamageCallout) && (
            <div
              key={`callout-${strikeIndex}-${stage}`}
              className={`diorama-callout ${targetIsFg ? 'callout-fg' : 'callout-bg'} ${
                showMissCallout
                  ? 'callout-miss'
                  : isCrit
                  ? 'callout-crit'
                  : isGraze
                  ? 'callout-graze'
                  : 'callout-hit'
              }`}
              data-testid="diorama-callout"
            >
              {showMissCallout
                ? 'MISS!'
                : isCrit
                ? `CRIT -${activeBreakdown.totalDamage}!`
                : isGraze
                ? `GRAZE -${activeBreakdown.totalDamage}`
                : `-${activeBreakdown.totalDamage}`}
            </div>
          )}

          {/* Dual Shining Force Style HUD Plates */}
          {renderHudPlate(bgSlot, 'hud-bg')}
          {renderHudPlate(fgSlot, 'hud-fg')}
        </div>

        {/* Roll Stages Grid */}
        <div className="tray-stages-container">
          {/* Stage 1: Attack Check */}
          <div className="tray-stage stage-attack-check">
            <div className="stage-title">
              <span>
                {isMultiStrike && activeStrike
                  ? `Strike ${activeStrike.strikeIndex}/${strikeBreakdowns!.length} — Attack (d20)`
                  : 'Attack Check (d20)'}
              </span>
              {isAdvantage && <span className="advantage-pill advantage">ADVANTAGE</span>}
              {isDisadvantage && <span className="advantage-pill disadvantage">DISADVANTAGE</span>}
            </div>

            <div className="d20-rolls-row">
              {activeBreakdown.d20Rolls.map((roll, idx) => {
                const isDiscarded =
                  activeBreakdown.d20Rolls.length > 1 &&
                  (isAdvantage
                    ? roll < activeBreakdown.keptD20 || (roll === activeBreakdown.keptD20 && idx > 0 && activeBreakdown.d20Rolls[0] === roll)
                    : roll > activeBreakdown.keptD20 || (roll === activeBreakdown.keptD20 && idx > 0 && activeBreakdown.d20Rolls[0] === roll));

                return (
                  <SvgD20
                    key={`${strikeIndex}-${idx}`}
                    value={roll}
                    displayNumber={d20DisplayNumbers[idx] ?? roll}
                    isDiscarded={stage !== 'STAGE1_TUMBLE' && isDiscarded}
                    isCrit={stage !== 'STAGE1_TUMBLE' && !isDiscarded && isCrit}
                    isMiss={stage !== 'STAGE1_TUMBLE' && !isDiscarded && isMiss}
                    isTumbling={stage === 'STAGE1_TUMBLE'}
                  />
                );
              })}
            </div>

            {/* Score Equation (Spoiler-free during STAGE1_TUMBLE - UX.11) */}
            <div className="tray-equation">
              {stage === 'STAGE1_TUMBLE' ? (
                <span className="pending-text">
                  Rolling vs {activeBreakdown.defenseType} {activeBreakdown.targetDefense}...
                </span>
              ) : (
                <>
                  <span className="die-val">{activeBreakdown.keptD20}</span>
                  <span
                    className={`mod-val ${
                      activeBreakdown.modifierBreakdown && activeBreakdown.modifierBreakdown.length > 0
                        ? 'has-tooltip'
                        : ''
                    }`}
                  >
                    {sign}
                    {activeBreakdown.modifierBreakdown && activeBreakdown.modifierBreakdown.length > 0 && (
                      <AttackRollTooltip
                        breakdown={activeBreakdown.modifierBreakdown}
                        d20={activeBreakdown.keptD20}
                        netModifier={activeBreakdown.netModifier}
                        totalScore={activeBreakdown.totalScore}
                        targetDefense={activeBreakdown.targetDefense}
                        defenseType={activeBreakdown.defenseType}
                        placement="top"
                      />
                    )}
                  </span>
                  <span className="equals">=</span>
                  <span className={`score-val ${isCrit ? 'crit' : ''}`}>
                    {activeBreakdown.totalScore}
                  </span>
                  <span className="vs-label">vs {activeBreakdown.targetDefense}</span>
                </>
              )}
            </div>

            {/* Hit Outcome Stamp */}
            {stage !== 'STAGE1_TUMBLE' && (
              <div
                key={`stamp-${strikeIndex}`}
                className={`hit-outcome-stamp ${
                  isCrit
                    ? 'stamp-crit'
                    : isMiss
                    ? 'stamp-miss'
                    : isGraze
                    ? 'stamp-graze'
                    : 'stamp-solid'
                }`}
              >
                {isCrit
                  ? 'CRITICAL HIT!'
                  : isMiss
                  ? 'MISS'
                  : isGraze
                  ? 'GRAZE (50%)'
                  : 'SOLID HIT!'}
              </div>
            )}
          </div>

          {/* Stage 2: Damage Dice (Always visible if ability has damage dice, preserving spoiler-free layout) */}
          {activeBreakdown.damageDice.length > 0 && (
            <div
              className={`tray-stage stage-damage ${
                stage === 'STAGE2_TUMBLE' || stage === 'STAGE2_SETTLE'
                  ? 'active'
                  : isMiss && stage !== 'STAGE1_TUMBLE'
                  ? 'missed'
                  : 'pending'
              }`}
            >
              <div className="stage-title">Damage Roll</div>
              <div className="damage-rolls-row">
                {activeBreakdown.damageDice.map((d, idx) => {
                  const isPending = stage === 'STAGE1_TUMBLE' || (stage === 'STAGE1_SETTLE' && !isMiss);
                  const showMissed = isMiss && stage !== 'STAGE1_TUMBLE';
                  const disp = isPending ? '?' : showMissed ? '-' : (damageDisplayNumbers[idx] ?? d.roll);

                  return (
                    <SvgDamageDie
                      key={`${strikeIndex}-${idx}`}
                      die={d}
                      displayNumber={disp}
                      isTumbling={stage === 'STAGE2_TUMBLE'}
                    />
                  );
                })}
              </div>

              {/* Damage Equation (Spoiler-free during STAGE2_TUMBLE, includes soak & tooltip - UX.11, B.14, UX.14) */}
              <div className="tray-equation damage-equation">
                {stage === 'STAGE1_TUMBLE' ? (
                  <span className="pending-text">Awaiting Attack Check...</span>
                ) : isMiss ? (
                  <span className="missed-text">0 DMG (Missed)</span>
                ) : stage === 'STAGE1_SETTLE' ? (
                  <span className="pending-text">Hit Confirmed! Rolling...</span>
                ) : stage === 'STAGE2_TUMBLE' ? (
                  <span className="pending-text">Rolling Damage Dice...</span>
                ) : (
                  <>
                    <span className="die-val">{rolledDiceSum}</span>
                    {critMaxBonus > 0 && (
                      <span className="crit-max-val">+{critMaxBonus}</span>
                    )}
                    {activeBreakdown.damageModifier !== 0 && (
                      <span className={`mod-val ${hasDamageTooltip ? 'has-tooltip' : ''}`}>
                        {dmgModSign}
                        {hasDamageTooltip && (
                          <DamageRollTooltip
                            breakdown={activeBreakdown.damageBreakdownComponents}
                            totalDamage={activeBreakdown.totalDamage}
                            placement="top"
                          />
                        )}
                      </span>
                    )}
                    {mitigation > 0 && (
                      <span
                        className={`soak-val ${hasDamageTooltip ? 'has-tooltip' : ''}`}
                        data-testid="tray-damage-soak"
                      >
                        - {mitigation} {mitigationType}
                        {hasDamageTooltip && (
                          <DamageRollTooltip
                            breakdown={activeBreakdown.damageBreakdownComponents}
                            totalDamage={activeBreakdown.totalDamage}
                            placement="top"
                          />
                        )}
                      </span>
                    )}
                    {isGraze && <span className="graze-mult-val">×0.5</span>}
                    <span className="equals">=</span>
                    <span className={`score-val dmg-val ${hasDamageTooltip ? 'has-tooltip' : ''}`}>
                      {activeBreakdown.totalDamage} DMG
                      {hasDamageTooltip && (
                        <DamageRollTooltip
                          breakdown={activeBreakdown.damageBreakdownComponents}
                          totalDamage={activeBreakdown.totalDamage}
                          placement="top"
                        />
                      )}
                    </span>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Skip Hint */}
        <div className="tray-skip-hint">Click or press Space to skip</div>
      </div>
    </div>
  );
};
