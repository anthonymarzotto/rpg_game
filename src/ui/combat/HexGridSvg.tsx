import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { HexCoord, HexDirection, hexEquals, toHexKey, getFacingAngleDegrees, hexDistance } from '../../core/grid/hex';
import { resolveTileSurface, TerrainSurface } from '../../core/grid/terrain';
import { CombatState, CombatUnit } from '../../core/combat/types';
import { isUnitConcealedFromPlayer } from '../../core/combat/conditions';
import { TargetPreview } from '../../core/combat/targetPreview';
import { FloatingText, FloatingTextTier, getDefaultFloaterTier } from './useFloatingCombatText';
import { resolveTokenAssetPath } from './tokenAssets';
import { getObstacleRotation, resolveObstacleAssetPath } from './obstacleAssets';
import {
  DEFAULT_HEX_RADIUS,
  hexToPixel,
  projectElevationY,
  getHexVertices,
  pointsToSvgString,
  getHexPolygonPoints,
  getExtrudedPrismWalls
} from './elevationGeometry';
import {
  DEFAULT_TERRAIN_SEED,
  TERRAIN_PATTERN_SIZE,
  TERRAIN_SURFACE_STYLES,
  TerrainTextureBundle,
  getElevationTier,
  getFallbackSurfaceColors,
  getTerrainTextureBundle,
  getTileMicroProps
} from './terrainTextures';
import { MovePathPreview } from './useCombatSimulation';
import { getUnitStatusBadges } from './conditionBadges';
import { ConditionTooltipContent } from './UnitStatusCard';
import { PortalConditionTooltip } from './PortalConditionTooltip';
import { computeArenaCamera, PanOffset } from './cameraGeometry';

export const FLOATER_TIER_STYLES: Record<
  FloatingTextTier,
  { fontSize: number; fontWeight: string }
> = {
  impact: { fontSize: 26, fontWeight: '900' },
  standard: { fontSize: 21, fontWeight: '800' },
  utility: { fontSize: 16, fontWeight: '700' }
};

export interface HexGridSvgProps {
  readonly state: CombatState;
  readonly reachableCoords: readonly HexCoord[];
  readonly abilityRangeCoords: readonly HexCoord[];
  readonly candidateTargetCoords: readonly HexCoord[];
  readonly hoveredCoord: HexCoord | null;
  readonly floatingTexts: readonly FloatingText[];
  readonly targetPreview: TargetPreview | null;
  readonly movePreview?: MovePathPreview | null;
  readonly zoom?: number;
  readonly panOffset?: PanOffset;
  readonly facingCompassCoord?: HexCoord | null;
  readonly onSelectFacing?: (direction: HexDirection) => void;
  readonly highlightedUnitId?: string | null;
  readonly pinnedUnitId?: string | null;
  readonly deploymentZoneCoords?: readonly HexCoord[];
  readonly selectedDeploymentUnitId?: string | null;
  readonly terrainSeed?: number;
  readonly onTileClick: (coord: HexCoord) => void;
  readonly onTileHover: (coord: HexCoord | null) => void;
}

const ALL_HEX_DIRECTIONS: readonly HexDirection[] = [0, 1, 2, 3, 4, 5];

interface StandeeStatusBubbleProps {
  readonly unitId: string;
  readonly cu: CombatUnit;
  readonly statusIcons: readonly string[];
  readonly statusBubbleWidth: number;
  readonly statusBubbleStroke: string;
  readonly yOffset: number;
  readonly state: CombatState;
}

function StandeeStatusBubble({
  unitId,
  cu,
  statusIcons,
  statusBubbleWidth,
  statusBubbleStroke,
  yOffset,
  state
}: StandeeStatusBubbleProps) {
  const bubbleRef = useRef<SVGGElement>(null);
  const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';
  const badges = useMemo(() => {
    return getUnitStatusBadges(cu, (id) => state.units.get(id)?.unit.name ?? id).map(
      (entry) => entry.badge
    );
  }, [cu, cu.activeConditions, cu.activeModifiers, cu.virtualElevation, cu.zeroedInStacks, state.units]);

  const tooltips = useMemo(() => badges.map((b) => b.tooltip), [badges]);

  return (
    <g
      ref={bubbleRef}
      transform={`translate(0, ${yOffset})`}
      className="standee-status-bubble"
      data-testid={`standee-status-bubble-${unitId}`}
      pointerEvents="all"
    >
      <rect
        x={-statusBubbleWidth / 2}
        y="-6"
        width={statusBubbleWidth}
        height="12"
        rx="6"
        fill="rgba(15, 23, 42, 0.92)"
        stroke={statusBubbleStroke}
        strokeWidth="1"
        className="bubble-badge"
        pointerEvents="all"
      />
      <text
        x="0"
        y="3"
        fontSize="7.5"
        textAnchor="middle"
        pointerEvents="none"
      >
        {statusIcons.join('')}
      </text>

      {/* Browser: portal tooltip to document.body above SVG & Initiative Ribbon (B.16) */}
      {isBrowser ? (
        <PortalConditionTooltip tooltips={tooltips} targetRef={bubbleRef} align="center" />
      ) : (
        /* Non-browser SSR/Vitest static fallback */
        <foreignObject
          x="-125"
          y="-230"
          width="250"
          height="220"
          className="standee-tooltip-popup"
          pointerEvents="none"
        >
          <div className="standee-tooltip-fo-container">
            <div className="standee-tooltip-wrapper">
              {badges.map((b, idx) => (
                <ConditionTooltipContent key={idx} tooltip={b.tooltip} />
              ))}
            </div>
          </div>
        </foreignObject>
      )}
    </g>
  );
}

export function HexGridSvg({
  state,
  reachableCoords,
  abilityRangeCoords,
  candidateTargetCoords,
  hoveredCoord,
  highlightedUnitId,
  pinnedUnitId,
  deploymentZoneCoords = [],
  selectedDeploymentUnitId = null,
  terrainSeed = DEFAULT_TERRAIN_SEED,
  floatingTexts,
  targetPreview,
  movePreview,
  zoom = 1,
  panOffset,
  facingCompassCoord,
  onSelectFacing,
  onTileClick,
  onTileHover
}: HexGridSvgProps) {
  const reachableSet = useMemo(
    () => new Set(reachableCoords.map(toHexKey)),
    [reachableCoords]
  );
  const rangeSet = useMemo(
    () => new Set(abilityRangeCoords.map(toHexKey)),
    [abilityRangeCoords]
  );
  const candidateSet = useMemo(
    () => new Set(candidateTargetCoords.map(toHexKey)),
    [candidateTargetCoords]
  );
  const deploymentSet = useMemo(
    () => new Set(deploymentZoneCoords.map(toHexKey)),
    [deploymentZoneCoords]
  );

  // Active Shrapnel Rubble rough terrain lookup
  const rubbleMap = useMemo(() => {
    const map = new Map<string, { durationTurns: number; extraMoveCost: number }>();
    for (const h of state.hexHazards ?? []) {
      if (h.type === 'SHRAPNEL_RUBBLE' && h.durationTurns > 0) {
        for (const c of h.hexCoords) {
          const key = toHexKey(c);
          const existing = map.get(key);
          if (!existing || h.durationTurns > existing.durationTurns) {
            map.set(key, { durationTurns: h.durationTurns, extraMoveCost: h.extraMoveCost });
          }
        }
      }
    }
    return map;
  }, [state.hexHazards]);

  // Active Delayed Bombardment (Siege Barrage) lookup
  const bombardmentMap = useMemo(() => {
    const map = new Map<string, { abilityName: string; sourceUnitName: string; isCenter: boolean }>();
    for (const b of state.pendingBombardments ?? []) {
      for (const c of b.hexCoords) {
        const key = toHexKey(c);
        const isCenter = c.q === b.centerCoord.q && c.r === b.centerCoord.r;
        const existing = map.get(key);
        if (!existing || isCenter) {
          map.set(key, { abilityName: b.abilityName, sourceUnitName: b.sourceUnitName, isCenter });
        }
      }
    }
    return map;
  }, [state.pendingBombardments]);

  // Memoized movement path step lookup map for lifted stepping stones (UX.1)
  const pathStepMap = useMemo(() => {
    if (!movePreview?.path || movePreview.path.length <= 1) {
      return new Map<string, { stepNumber: number; isDestination: boolean; isHazard: boolean }>();
    }
    const map = new Map<string, { stepNumber: number; isDestination: boolean; isHazard: boolean }>();
    const path = movePreview.path;
    for (let i = 1; i < path.length; i++) {
      const coord = path[i];
      const prevCoord = path[i - 1];
      const elev = state.arena.getElevation(coord) ?? 0;
      const prevElev = state.arena.getElevation(prevCoord) ?? 0;
      const isHazard = elev - prevElev <= -2;
      const isDestination = i === path.length - 1;
      map.set(toHexKey(coord), {
        stepNumber: i,
        isDestination,
        isHazard
      });
    }
    return map;
  }, [movePreview, state.arena]);

  // Dynamically collect all arena tiles from the spatial model
  const allTiles = useMemo(() => {
    return state.arena.getAllTiles();
  }, [state.arena]);

  // Active biome, surfaces, and cached procedural pixel-art terrain textures
  // Anchored to the stable encounter terrainSeed (never combat dice state.seed) so terrain never shifts on Begin Bout
  const arenaBiome = state.arena.getBiome();

  const activeSurfaces = useMemo(() => {
    const surfaceSet = new Set<TerrainSurface>();
    for (const tile of allTiles) {
      surfaceSet.add(resolveTileSurface(tile, arenaBiome));
    }
    return Array.from(surfaceSet);
  }, [allTiles, arenaBiome]);

  const hasAnimatedTerrain = useMemo(
    () => activeSurfaces.some((s) => TERRAIN_SURFACE_STYLES[s].animated),
    [activeSurfaces]
  );

  const [terrainAnimFrame, setTerrainAnimFrame] = useState(0);

  useEffect(() => {
    if (!hasAnimatedTerrain || typeof window === 'undefined') {
      return;
    }
    const timerId = window.setInterval(() => {
      setTerrainAnimFrame((prev) => (prev + 1) % 3);
    }, 520);
    return () => window.clearInterval(timerId);
  }, [hasAnimatedTerrain]);

  const textureBundles = useMemo(() => {
    const map = new Map<TerrainSurface, TerrainTextureBundle>();
    for (const surface of activeSurfaces) {
      map.set(surface, getTerrainTextureBundle(surface, terrainSeed));
    }
    return map;
  }, [activeSurfaces, terrainSeed]);

  // Painter's algorithm: sort North-to-South (row r ascending, then column q ascending)
  const sortedTiles = useMemo(() => {
    return [...allTiles].sort((a, b) => a.coord.r - b.coord.r || a.coord.q - b.coord.q);
  }, [allTiles]);

  // Compute dynamic viewBox and backdrop radius based on arena bounds, elevation offsets, zoom, and panOffset
  const { viewBox, backdropRadius } = useMemo(() => {
    return computeArenaCamera(allTiles, zoom, panOffset);
  }, [allTiles, zoom, panOffset]);

  return (
    <svg
      className="arena-hex-svg"
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid meet"
      data-biome={arenaBiome}
    >
      <defs>
        {/* Glow Filters */}
        <filter id="tile-glow-cyan" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="tile-glow-amber" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        {/* Standee Cutout Drop Shadow */}
        <filter id="standee-drop-shadow" x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="2.5" floodColor="#000000" floodOpacity="0.8" />
        </filter>
        {/* Occluded Standee High-Visibility Silhouettes */}
        <filter id="standee-occlusion-glow-player" x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#38bdf8" floodOpacity="0.9" />
        </filter>
        <filter id="standee-occlusion-glow-enemy" x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#f87171" floodOpacity="0.9" />
        </filter>
        {/* Pedestal Ground Blur Shadow */}
        <filter id="pedestal-ground-shadow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="2.5" />
        </filter>
        {/* Dimensional Unit HP Bar Gradients */}
        <linearGradient id="hp-bar-player" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="52%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
        <linearGradient id="hp-bar-enemy" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fbbf24" />
          <stop offset="52%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <linearGradient id="hp-bar-critical" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#f87171" />
          <stop offset="52%" stopColor="#ef4444" />
          <stop offset="100%" stopColor="#991b1b" />
        </linearGradient>
        {/* Procedural Pixel-Art Terrain & Stratified Cliff Patterns */}
        {activeSurfaces.map((surface) => {
          const bundle = textureBundles.get(surface);
          if (!bundle) return null;
          return (
            <Fragment key={`terrain-defs-${surface}`}>
              {bundle.tiers.map((frames, tierIdx) => {
                const topUrl = frames[terrainAnimFrame % frames.length];
                if (!topUrl) return null;
                return (
                  <pattern
                    key={`terrain-top-${surface}-${tierIdx}`}
                    id={`terrain-top-${surface}-${tierIdx}`}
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
                );
              })}
              {bundle.wallSw && (
                <pattern
                  id={`terrain-wall-sw-${surface}`}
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
                  id={`terrain-wall-se-${surface}`}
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
            </Fragment>
          );
        })}
      </defs>

      {/* Grid Backdrop Grid Glow */}
      <circle cx="0" cy="0" r={backdropRadius} fill="rgba(30, 41, 59, 0.35)" />

      {/* 1. Base Terrain Hexes (Sorted North-to-South / Back-to-Front) */}
      <g className="tiles-layer">
        {sortedTiles.map((tile) => {
          const coord = tile.coord;
          const key = toHexKey(coord);
          const isObstacle = !tile.isWalkable;
          const obstacleType = tile.label ?? 'ruins';
          const obstacleRotation = isObstacle ? getObstacleRotation(coord) : undefined;
          const obstacleAssetSrc = isObstacle
            ? resolveObstacleAssetPath(obstacleType, obstacleRotation)
            : null;
          const isReachable = reachableSet.has(key);
          const isRange = rangeSet.has(key);
          const isCandidate = candidateSet.has(key);
          const isDeploymentZone = deploymentSet.has(key);
          const isHovered =
            hoveredCoord && hoveredCoord.q === coord.q && hoveredCoord.r === coord.r;

          const pathInfo = pathStepMap.get(key);
          const isPathStep = pathInfo != null;
          const liftY = isPathStep ? 5 : 0;

          const elevation = tile.elevation ?? 0;
          const basePixel = hexToPixel(coord);
          const topY = projectElevationY(basePixel.y, elevation);
          const liftedTopY = topY - liftY;
          const liftedVerts = getHexVertices(basePixel.x, liftedTopY);
          const polyPoints = pointsToSvgString(liftedVerts);
          const prismWalls = getExtrudedPrismWalls(basePixel.x, basePixel.y, elevation);
          const baseTopVerts = elevation > 0 ? getHexVertices(basePixel.x, topY) : null;

          // Procedural terrain surface & elevation tier resolution
          const surface = resolveTileSurface(tile, arenaBiome);
          const surfaceStyle = TERRAIN_SURFACE_STYLES[surface];
          const { tierIndex, tier } = getElevationTier(surface, elevation);
          const fallbackColors = getFallbackSurfaceColors(surface, elevation);
          const bundle = textureBundles.get(surface);
          const tierFrames = bundle?.tiers[tierIndex];
          const hasTopPattern = Boolean(
            tierFrames && tierFrames[terrainAnimFrame % tierFrames.length]
          );
          const baseTopFill = hasTopPattern
            ? `url(#terrain-top-${surface}-${tierIndex})`
            : fallbackColors.top;
          const wallSwFill = bundle?.wallSw
            ? `url(#terrain-wall-sw-${surface})`
            : fallbackColors.wallSw;
          const wallSeFill = bundle?.wallSe
            ? `url(#terrain-wall-se-${surface})`
            : fallbackColors.wallSe;

          // Dynamic see-through cutaway: transparent if this tile is south of and occludes the hovered/active tile
          const focusCoord =
            hoveredCoord ??
            (state.activeUnitId ? state.arena.getUnitPosition(state.activeUnitId) : null);
          let isCutaway = false;
          if (focusCoord && (coord.q !== focusCoord.q || coord.r !== focusCoord.r)) {
            const focusBase = hexToPixel(focusCoord);
            const focusElevation = state.arena.getElevation(focusCoord);
            const isSouthOfFocus = basePixel.y > focusBase.y + 5;
            const isNearFocus = hexDistance(coord, focusCoord) <= 2;
            if (isSouthOfFocus && isNearFocus && elevation > focusElevation) {
              isCutaway = true;
            }
          }

          // Base terrain border styling (crisp tabletop hex silhouette + subtle elevation contour)
          let baseStrokeColor = 'rgba(7, 10, 18, 0.48)';
          let baseStrokeWidth = 1;
          let baseStrokeDasharray: string | undefined;

          if (isObstacle) {
            baseStrokeColor =
              elevation >= 2 ? '#fbbf24' : elevation === 1 ? '#38bdf8' : '#94a3b8';
            baseStrokeWidth = 1.8;
            baseStrokeDasharray = '4 2';
          } else if (elevation === 1) {
            baseStrokeColor = 'rgba(56, 189, 248, 0.38)';
            baseStrokeWidth = 1.25;
          } else if (elevation >= 2) {
            baseStrokeColor = 'rgba(245, 158, 11, 0.55)';
            baseStrokeWidth = 1.5;
          }

          // Separate semi-transparent tactical state overlay layered ON TOP of terrain texture
          let overlayFill: string | null = null;
          let overlayStroke: string | null = null;
          let overlayStrokeWidth = 1.8;
          let overlayStrokeDasharray: string | undefined;
          let overlayFilter: string | undefined;

          if (!isObstacle) {
            if (isPathStep) {
              if (pathInfo.isHazard) {
                overlayFill = isHovered
                  ? 'rgba(239, 68, 68, 0.46)'
                  : 'rgba(239, 68, 68, 0.32)';
                overlayStroke = '#ef4444';
                overlayStrokeWidth = 2.4;
              } else {
                overlayFill =
                  isHovered || pathInfo.isDestination
                    ? 'rgba(245, 158, 11, 0.44)'
                    : 'rgba(245, 158, 11, 0.30)';
                overlayStroke = '#fbbf24';
                overlayStrokeWidth = pathInfo.isDestination ? 2.6 : 2.1;
                overlayFilter = 'url(#tile-glow-amber)';
              }
            } else if (isReachable) {
              overlayFill = isHovered
                ? 'rgba(6, 182, 212, 0.38)'
                : 'rgba(6, 182, 212, 0.22)';
              overlayStroke = '#06b6d4';
              overlayStrokeWidth = isHovered ? 2.5 : 1.9;
              overlayFilter = 'url(#tile-glow-cyan)';
            } else if (isCandidate) {
              const isBlocked = targetPreview && isHovered && targetPreview.isBlockedLoS;
              if (isBlocked) {
                overlayFill = 'rgba(239, 68, 68, 0.28)';
                overlayStroke = '#ef4444';
              } else {
                overlayFill = isHovered
                  ? 'rgba(245, 158, 11, 0.42)'
                  : 'rgba(245, 158, 11, 0.26)';
                overlayStroke = '#f59e0b';
                overlayFilter = 'url(#tile-glow-amber)';
              }
              overlayStrokeWidth = isHovered ? 2.5 : 2;
            } else if (isRange) {
              overlayFill = isHovered
                ? 'rgba(245, 158, 11, 0.22)'
                : 'rgba(245, 158, 11, 0.12)';
              overlayStroke = surfaceStyle.isLightSurface
                ? 'rgba(180, 83, 9, 0.72)'
                : 'rgba(245, 158, 11, 0.55)';
              overlayStrokeWidth = 1.4;
            } else if (isDeploymentZone) {
              overlayFill = isHovered
                ? 'rgba(56, 189, 248, 0.34)'
                : 'rgba(56, 189, 248, 0.18)';
              overlayStroke = isHovered ? '#7dd3fc' : '#38bdf8';
              overlayStrokeWidth = isHovered ? 2.4 : 1.8;
              overlayStrokeDasharray = '5 2';
              if (isHovered) {
                overlayFilter = 'url(#tile-glow-cyan)';
              }
            } else if (isHovered) {
              overlayFill = 'rgba(255, 255, 255, 0.12)';
              overlayStroke =
                elevation >= 2
                  ? '#fbbf24'
                  : elevation === 1
                    ? '#38bdf8'
                    : 'rgba(255, 255, 255, 0.7)';
              overlayStrokeWidth = 1.8;
            }
          }

          const microProps =
            !isObstacle && !isPathStep
              ? getTileMicroProps(
                  surface,
                  coord,
                  basePixel.x,
                  liftedTopY,
                  terrainSeed,
                  terrainAnimFrame
                )
              : [];

          return (
            <g
              key={key}
              className={`hex-tile-group ${isPathStep ? 'path-step-tile' : ''} ${pathInfo?.isDestination ? 'path-step-destination-tile' : ''} ${isReachable ? 'reachable' : ''} ${isRange ? 'in-range' : ''} ${isCandidate ? 'candidate' : ''} ${isDeploymentZone ? 'deployment-zone-tile' : ''} ${isCutaway ? 'cutaway-translucent' : ''}`}
              data-testid={isDeploymentZone ? `deployment-hex-${coord.q}-${coord.r}` : undefined}
              data-terrain={surface}
              data-elevation-tier={tierIndex}
              style={isCutaway ? { opacity: 0.35, transition: 'opacity 0.15s ease' } : undefined}
              onClick={() => onTileClick(coord)}
              onMouseEnter={() => onTileHover(coord)}
              onMouseLeave={() => onTileHover(null)}
            >
              {/* Extruded Prism Side Walls with Rock-Strata Shading & Top Overhang Lip (strictly pointer-events-none) */}
              {prismWalls.length > 0 && baseTopVerts && (
                <g className="prism-walls pointer-events-none">
                  {prismWalls.map((wall) => {
                    const isSw = wall.id === 'southwest';
                    const edgeStart = isSw ? baseTopVerts[3] : baseTopVerts[2];
                    const edgeEnd = isSw ? baseTopVerts[2] : baseTopVerts[1];
                    const lipDrop = 3.5;
                    const lipPoints = pointsToSvgString([
                      edgeStart,
                      edgeEnd,
                      { x: edgeEnd.x, y: Number((edgeEnd.y + lipDrop).toFixed(1)) },
                      { x: edgeStart.x, y: Number((edgeStart.y + lipDrop).toFixed(1)) }
                    ]);
                    return (
                      <Fragment key={wall.id}>
                        <polygon
                          points={wall.points}
                          fill={isSw ? wallSwFill : wallSeFill}
                          stroke="rgba(8, 12, 20, 0.72)"
                          strokeWidth="1.1"
                        />
                        <polygon
                          points={lipPoints}
                          fill={tier.lip}
                          opacity="0.92"
                          className="cliff-overhang-lip"
                        />
                        <line
                          x1={edgeStart.x}
                          y1={edgeStart.y + lipDrop}
                          x2={edgeEnd.x}
                          y2={edgeEnd.y + lipDrop}
                          stroke="rgba(0, 0, 0, 0.45)"
                          strokeWidth="1"
                        />
                      </Fragment>
                    );
                  })}
                </g>
              )}

              {/* 3D Under-lip shadow for lifted stepping stone */}
              {isPathStep && pathInfo && (
                <polygon
                  points={getHexPolygonPoints(basePixel.x, topY)}
                  fill="rgba(10, 15, 26, 0.85)"
                  stroke="rgba(0, 0, 0, 0.6)"
                  strokeWidth="1.2"
                  className="stepping-stone-lip"
                  style={{
                    animationDelay: `${(pathInfo.stepNumber - 1) * 35}ms`
                  }}
                />
              )}

              {/* Lifted Surface & Badges with Cascading Domino Lift */}
              <g
                key={isPathStep && pathInfo ? `path-step-${pathInfo.stepNumber}` : undefined}
                className={isPathStep ? 'lifted-tile-cap' : undefined}
                style={isPathStep && pathInfo ? { animationDelay: `${(pathInfo.stepNumber - 1) * 35}ms` } : undefined}
              >
                {/* Layer 1: Base Procedural Pixel-Art Terrain Hex Polygon */}
                <polygon
                  points={polyPoints}
                  fill={baseTopFill}
                  stroke={baseStrokeColor}
                  strokeWidth={baseStrokeWidth}
                  strokeDasharray={baseStrokeDasharray}
                  className="hex-terrain-base"
                />

                {/* Sunken inner bank rim for dormant liquid surfaces (water / lava) */}
                {surfaceStyle.sunken && (() => {
                  const innerVerts = getHexVertices(
                    basePixel.x,
                    liftedTopY,
                    DEFAULT_HEX_RADIUS - 4.2
                  );
                  return (
                    <g className="pointer-events-none hex-sunken-bank">
                      <polygon
                        points={pointsToSvgString([
                          liftedVerts[4],
                          liftedVerts[5],
                          innerVerts[5],
                          innerVerts[4]
                        ])}
                        fill="rgba(4, 8, 16, 0.42)"
                      />
                      <polygon
                        points={pointsToSvgString([
                          liftedVerts[5],
                          liftedVerts[0],
                          innerVerts[0],
                          innerVerts[5]
                        ])}
                        fill="rgba(4, 8, 16, 0.30)"
                      />
                    </g>
                  );
                })()}

                {/* Subtle Directional Hex Bevel (North highlight + South shadow) */}
                {!surfaceStyle.sunken && (
                  <g className="pointer-events-none hex-terrain-bevel">
                    <polyline
                      points={pointsToSvgString([
                        liftedVerts[3],
                        liftedVerts[4],
                        liftedVerts[5],
                        liftedVerts[0]
                      ])}
                      fill="none"
                      stroke={surfaceStyle.bevelHi}
                      strokeWidth="1.25"
                    />
                    <polyline
                      points={pointsToSvgString([
                        liftedVerts[0],
                        liftedVerts[1],
                        liftedVerts[2],
                        liftedVerts[3]
                      ])}
                      fill="none"
                      stroke={surfaceStyle.bevelLo}
                      strokeWidth="1.25"
                    />
                  </g>
                )}

                {/* Deterministic Pixel Micro-Props (suppressed on obstacles and path steps) */}
                {microProps.length > 0 && (
                  <g className="pointer-events-none hex-micro-props">
                    {microProps.map((rect, idx) => (
                      <rect
                        key={idx}
                        x={rect.x}
                        y={rect.y}
                        width={rect.width}
                        height={rect.height}
                        fill={rect.fill}
                        opacity={rect.opacity}
                      />
                    ))}
                  </g>
                )}

                {/* Layer 2: Semi-Transparent Tactical State Overlay Polygon */}
                {overlayFill && overlayStroke && (
                  <polygon
                    points={polyPoints}
                    fill={overlayFill}
                    stroke={overlayStroke}
                    strokeWidth={overlayStrokeWidth}
                    strokeDasharray={overlayStrokeDasharray}
                    filter={overlayFilter}
                    className="pointer-events-none hex-tactical-overlay"
                  />
                )}

                {/* Shrapnel Rubble Rough Terrain Overlay */}
                {rubbleMap.has(key) && (() => {
                  const rubble = rubbleMap.get(key)!;
                  return (
                    <g
                      className="pointer-events-none hex-rubble-overlay"
                      data-testid={`hex-rubble-${tile.coord.q}-${tile.coord.r}`}
                    >
                      <title>{`Shrapnel Rubble (+${rubble.extraMoveCost} MP to enter, ${rubble.durationTurns} turn${rubble.durationTurns === 1 ? '' : 's'} remaining)`}</title>
                      <polygon
                        points={polyPoints}
                        fill="rgba(217, 119, 6, 0.24)"
                        stroke="#f59e0b"
                        strokeWidth={1.4}
                        strokeDasharray="3 2"
                      />
                      <text
                        x={basePixel.x}
                        y={liftedTopY + 18}
                        fill="#fcd34d"
                        fontSize="7.5"
                        fontWeight="800"
                        textAnchor="middle"
                      >
                        {`+${rubble.extraMoveCost} MP`}
                      </text>
                    </g>
                  );
                })()}

                {/* Incoming Delayed Bombardment (Siege Barrage) Overlay */}
                {bombardmentMap.has(key) && (() => {
                  const bombard = bombardmentMap.get(key)!;
                  return (
                    <g
                      className="pointer-events-none hex-bombardment-overlay"
                      data-testid={`hex-bombardment-${tile.coord.q}-${tile.coord.r}`}
                    >
                      <title>{`Incoming ${bombard.abilityName} (${bombard.sourceUnitName}) — detonates at next turn start`}</title>
                      <polygon
                        points={polyPoints}
                        fill="rgba(225, 29, 72, 0.28)"
                        stroke="#fb7185"
                        strokeWidth={bombard.isCenter ? 2.4 : 1.6}
                        strokeDasharray="4 2"
                      />
                      <text
                        x={basePixel.x}
                        y={liftedTopY + 4}
                        fill="#fecdd3"
                        fontSize={bombard.isCenter ? '13' : '10'}
                        textAnchor="middle"
                      >
                        {bombard.isCenter ? '💥' : '🎯'}
                      </text>
                    </g>
                  );
                })()}

                {/* Obstacle / Ruins Token Standee */}
                {isObstacle && (
                  <g className="pointer-events-none obstacle-ruins-glyph">
                    {obstacleAssetSrc ? (
                      <image
                        href={obstacleAssetSrc}
                        x={basePixel.x - 34}
                        y={topY - 48}
                        width="68"
                        height="68"
                        preserveAspectRatio="xMidYMax meet"
                        className="pixel-art"
                        filter="url(#standee-drop-shadow)"
                      />
                    ) : (
                      <>
                        {/* Left Ruin Pillar */}
                        <rect
                          x={basePixel.x - 12}
                          y={topY - 14}
                          width={9}
                          height={16}
                          rx={2}
                          fill="rgba(15, 23, 42, 0.92)"
                          stroke={elevation >= 2 ? '#fbbf24' : elevation === 1 ? '#38bdf8' : '#94a3b8'}
                          strokeWidth="1.2"
                        />
                        {/* Right Ruin Pillar (taller) */}
                        <rect
                          x={basePixel.x + 3}
                          y={topY - 20}
                          width={9}
                          height={22}
                          rx={2}
                          fill="rgba(15, 23, 42, 0.92)"
                          stroke={elevation >= 2 ? '#fbbf24' : elevation === 1 ? '#38bdf8' : '#94a3b8'}
                          strokeWidth="1.2"
                        />
                        {/* Crossbeam / fallen lintel cap */}
                        <line
                          x1={basePixel.x - 14}
                          y1={topY - 14}
                          x2={basePixel.x - 1}
                          y2={topY - 14}
                          stroke="#e2e8f0"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                        <line
                          x1={basePixel.x + 1}
                          y1={topY - 20}
                          x2={basePixel.x + 14}
                          y2={topY - 20}
                          stroke="#e2e8f0"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                      </>
                    )}
                    {/* Obstacle / Ruins Label Badge */}
                    <rect
                      x={basePixel.x - 20}
                      y={topY + 6}
                      width={40}
                      height={12}
                      rx={3}
                      fill="rgba(15, 23, 42, 0.85)"
                      stroke={elevation >= 2 ? '#fbbf24' : elevation === 1 ? '#38bdf8' : '#64748b'}
                      strokeWidth="0.8"
                    />
                    <text
                      x={basePixel.x}
                      y={topY + 15}
                      fill={elevation >= 2 ? '#fbbf24' : elevation === 1 ? '#7dd3fc' : '#cbd5e1'}
                      fontSize="7.5"
                      fontWeight="800"
                      letterSpacing="0.6"
                      textAnchor="middle"
                    >
                      {tile.label || 'RUINS'}
                    </text>
                  </g>
                )}

                {/* Elevation Contour Badge */}
                {elevation > 0 && (
                  <g className="pointer-events-none elevation-badge">
                    <rect
                      x={basePixel.x + 8}
                      y={liftedTopY - 24}
                      width={18}
                      height={12}
                      rx={4}
                      fill="rgba(15, 23, 42, 0.88)"
                      stroke={elevation >= 2 ? '#f59e0b' : '#38bdf8'}
                      strokeWidth="1"
                    />
                    <text
                      x={basePixel.x + 17}
                      y={liftedTopY - 15}
                      fill={elevation >= 2 ? '#fbbf24' : '#7dd3fc'}
                      fontSize="8"
                      fontWeight="800"
                      textAnchor="middle"
                    >
                      {`+${elevation}`}
                    </text>
                  </g>
                )}

                {/* Fall Hazard Warning on Hovered Reachable Tile */}
                {movePreview && movePreview.fallDamage > 0 && isHovered && (
                  <g className="pointer-events-none fall-hazard-badge">
                    <rect
                      x={basePixel.x - 54}
                      y={liftedTopY - 40}
                      width={108}
                      height={18}
                      rx={9}
                      fill="rgba(220, 38, 38, 0.95)"
                      stroke="#fca5a5"
                      strokeWidth="1.5"
                    />
                    <text
                      x={basePixel.x}
                      y={liftedTopY - 28}
                      fill="#ffffff"
                      fontSize="9.5"
                      fontWeight="800"
                      textAnchor="middle"
                    >
                      {`⚠️ Fall Hazard: -${movePreview.fallDamage} HP`}
                    </text>
                  </g>
                )}

                {/* Step Number Badge (UX.1: Stepping Stones) */}
                {isPathStep && (
                  <g
                    className={`pointer-events-none path-step-badge ${pathInfo.isHazard ? 'path-step-hazard' : 'path-step-safe'} ${pathInfo.isDestination ? 'path-step-destination' : ''}`}
                    data-testid={`path-step-badge-${pathInfo.stepNumber}`}
                  >
                    {/* Destination Outer Pulse Ring */}
                    {pathInfo.isDestination && (
                      <circle
                        cx={basePixel.x}
                        cy={liftedTopY}
                        r={13}
                        fill="none"
                        stroke={pathInfo.isHazard ? '#ef4444' : '#fbbf24'}
                        strokeWidth="1.2"
                        strokeDasharray="3 2"
                        className="path-dest-ring"
                      />
                    )}

                    {/* Badge Background */}
                    {pathInfo.isHazard ? (
                      <rect
                        x={basePixel.x - 14}
                        y={liftedTopY - 8}
                        width={28}
                        height={16}
                        rx={8}
                        fill="rgba(185, 28, 28, 0.95)"
                        stroke="#fca5a5"
                        strokeWidth="1.2"
                        className="path-step-bg"
                      />
                    ) : (
                      <circle
                        cx={basePixel.x}
                        cy={liftedTopY}
                        r={8.5}
                        fill="rgba(15, 23, 42, 0.92)"
                        stroke={pathInfo.isDestination ? '#fbbf24' : '#f59e0b'}
                        strokeWidth="1.2"
                        className="path-step-bg"
                      />
                    )}

                    {/* Step Number Text */}
                    <text
                      x={basePixel.x}
                      y={liftedTopY + 3.2}
                      fill={pathInfo.isHazard ? '#ffffff' : '#fef08a'}
                      fontSize={pathInfo.isHazard ? '8' : '8.5'}
                      fontWeight="800"
                      textAnchor="middle"
                      className="path-step-text"
                    >
                      {pathInfo.isHazard ? `⚠️${pathInfo.stepNumber}` : pathInfo.stepNumber}
                    </text>
                  </g>
                )}
              </g>

              {/* Subtle coordinate labels (hidden on obstacles and path steps; dark-contrasted on light biomes) */}
              {!isObstacle && !isPathStep && (
                <text
                  x={basePixel.x}
                  y={topY + 13}
                  fill={
                    surfaceStyle.isLightSurface
                      ? 'rgba(15, 23, 42, 0.55)'
                      : 'rgba(255, 255, 255, 0.28)'
                  }
                  fontSize="7"
                  fontWeight={surfaceStyle.isLightSurface ? '700' : undefined}
                  textAnchor="middle"
                  className="pointer-events-none hex-coord-label"
                >
                  {coord.q},{coord.r}
                </text>
              )}
            </g>
          );
        })}
      </g>

      {/* 2. Unit Tokens Layer (Hostile STEALTH units concealed; single dedicated non-filtered active halo) */}
      {(() => {
        const visibleUnits = Array.from(state.units.entries())
          .filter(([_, cu]) => !cu.isDefeated && !isUnitConcealedFromPlayer(cu))
          .map(([unitId, cu]) => {
            const pos = state.arena.getUnitPosition(unitId);
            const basePixel = pos ? hexToPixel(pos) : { x: 0, y: 0 };
            const elev = pos ? (state.arena.getElevation(pos) ?? 0) : 0;
            const pixel = pos
              ? { x: basePixel.x, y: projectElevationY(basePixel.y, elev) }
              : { x: 0, y: 0 };

            // Check if unit is behind higher terrain (adjacent tile to the south has higher elevation)
            let isBehindCliff = false;
            if (pos) {
              const southNeighbors = [
                { q: pos.q, r: pos.r + 1 },
                { q: pos.q + 1, r: pos.r },
                { q: pos.q - 1, r: pos.r + 1 }
              ];
              for (const n of southNeighbors) {
                if (state.arena.getElevation(n) > elev) {
                  isBehindCliff = true;
                  break;
                }
              }
            }

            return { unitId, cu, pos, basePixel, pixel, isBehindCliff };
          })
          .filter((item): item is typeof item & { pos: HexCoord } => item.pos != null)
          .sort((a, b) => a.basePixel.y - b.basePixel.y);

        const activeUnitEntry = visibleUnits.find((item) => item.unitId === state.activeUnitId);
        const activeTokenAssetSrc = activeUnitEntry
          ? resolveTokenAssetPath(activeUnitEntry.cu.unit, activeUnitEntry.cu.facing)
          : null;

        return (
          <g className="units-layer pointer-events-none">
            {/* Single dedicated non-filtered Active Unit Golden Halo (prevents SVG filter ghosting across turns) */}
            {activeUnitEntry && (
              <g
                className="active-actor-halo-layer pointer-events-none"
                transform={`translate(${activeUnitEntry.pixel.x}, ${activeUnitEntry.pixel.y})`}
                data-testid="active-actor-halo-layer"
              >
                {activeTokenAssetSrc ? (
                  <>
                    <ellipse
                      cx="0"
                      cy="2"
                      rx="24.5"
                      ry="9.8"
                      fill="none"
                      stroke="rgba(251, 191, 36, 0.32)"
                      strokeWidth="5"
                      className="unit-active-halo-glow"
                    />
                    <ellipse
                      cx="0"
                      cy="2"
                      rx="22"
                      ry="8.5"
                      fill="none"
                      stroke="#fbbf24"
                      strokeWidth="2.5"
                      className="unit-active-halo"
                      data-testid={`unit-active-halo-${activeUnitEntry.unitId}`}
                    />
                  </>
                ) : (
                  <>
                    <circle
                      r="23.5"
                      fill="none"
                      stroke="rgba(251, 191, 36, 0.32)"
                      strokeWidth="5"
                      className="unit-active-halo-glow"
                    />
                    <circle
                      r="21"
                      fill="none"
                      stroke="#fbbf24"
                      strokeWidth="2.5"
                      className="unit-active-halo"
                      data-testid={`unit-active-halo-${activeUnitEntry.unitId}`}
                    />
                  </>
                )}
              </g>
            )}

            {visibleUnits.map(({ unitId, cu, pos, pixel: { x, y }, isBehindCliff }) => {
            const faction = cu.faction;
            const isPlayer = faction === 'PLAYER';
            const isEnemy = faction === 'ENEMY';
            const isActiveActor = state.activeUnitId === unitId;
            const isHighlighted = highlightedUnitId != null && unitId === highlightedUnitId;
            const hpPercent = (cu.currentHp / cu.unit.effectiveVitals.maxHp) * 100;

            // Visual theme by faction & active status
            const tokenFill = isPlayer ? '#0f2937' : isEnemy ? '#450a0a' : '#1c1917';
            const tokenStroke = isActiveActor
              ? '#fbbf24'
              : isPlayer
                ? '#38bdf8'
                : isEnemy
                  ? '#f87171'
                  : '#a8a29e';
            const nameColor = isHighlighted
              ? '#ffffff'
              : isActiveActor
                ? '#fef08a'
                : isPlayer
                  ? '#bae6fd'
                  : isEnemy
                    ? '#fecaca'
                    : '#f1f5f9';
            const badgeSymbol = isPlayer ? '🛡️' : isEnemy ? '🎯' : '⚪';
            const hpBarFill =
              hpPercent < 35
                ? 'url(#hp-bar-critical)'
                : isPlayer
                  ? 'url(#hp-bar-player)'
                  : 'url(#hp-bar-enemy)';
            const displayName = isPlayer ? cu.unit.name.split(' ')[0] : cu.unit.name;
            const hpBarWidth = 34;
            const hpFilledWidth = Math.max(0, Math.min(hpBarWidth, (hpBarWidth * hpPercent) / 100));

            const tokenAssetSrc = resolveTokenAssetPath(cu.unit, cu.facing);
            const isCandidate = candidateSet.has(toHexKey(pos));
            const candidateReticleStroke = isPlayer ? '#10b981' : '#f59e0b';
            const candidateGlowFilter = isPlayer ? 'url(#tile-glow-cyan)' : 'url(#tile-glow-amber)';

            const isStealthed = (cu.activeConditions ?? []).some((c) => c.type === 'STEALTH');
            const statusEntries = getUnitStatusBadges(cu);
            const statusIcons: string[] = statusEntries.map((entry) => entry.icon);
            const hasDebuff = statusEntries.some((entry) => entry.badge.isDebuff);
            const statusBubbleStroke = isStealthed ? '#c084fc' : hasDebuff ? '#f87171' : '#fbbf24';
            const statusBubbleWidth = Math.max(statusIcons.length * 13 + 6, 20);



            return (
              <g
                key={unitId}
                transform={`translate(${x}, ${y})`}
                className={`unit-render-group ${isHighlighted ? 'unit-highlighted' : ''}`}
                data-testid={`unit-group-${unitId}`}
                onMouseEnter={() => onTileHover(pos)}
              >
                {tokenAssetSrc ? (
                  /* Pixel Token Presentation */
                  <>
                    {/* Base Ground Blur Shadow */}
                    <ellipse
                      cx="0"
                      cy="4"
                      rx="20"
                      ry="7"
                      fill="rgba(0, 0, 0, 0.45)"
                      filter="url(#pedestal-ground-shadow)"
                    />

                    {/* Hover Astral Halo */}
                    {isHighlighted && (
                      <ellipse
                        cx="0"
                        cy="2"
                        rx="23.5"
                        ry="9"
                        fill={isPlayer ? 'rgba(56, 189, 248, 0.22)' : 'rgba(248, 113, 113, 0.22)'}
                        stroke={isPlayer ? '#38bdf8' : '#f87171'}
                        strokeWidth="2.2"
                        filter={isPlayer ? 'url(#tile-glow-cyan)' : 'url(#tile-glow-amber)'}
                        className="unit-hover-halo"
                        data-testid={`unit-hover-halo-${unitId}`}
                      />
                    )}

                    {/* Pinned Unit Celestial Selection Bracket */}
                    {unitId === pinnedUnitId && (
                      <ellipse
                        cx="0"
                        cy="2"
                        rx="25"
                        ry="9.5"
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="2"
                        strokeDasharray="6 3"
                        filter="url(#tile-glow-cyan)"
                        className="unit-pinned-ring"
                        data-testid={`unit-pinned-ring-${unitId}`}
                      />
                    )}

                    {/* Deployment Selected Unit Halo */}
                    {unitId === selectedDeploymentUnitId && (
                      <ellipse
                        cx="0"
                        cy="2"
                        rx="26"
                        ry="10"
                        fill="rgba(16, 185, 129, 0.18)"
                        stroke="#34d399"
                        strokeWidth="2.4"
                        strokeDasharray="5 2"
                        filter="url(#tile-glow-cyan)"
                        className="unit-deployment-selected-ring"
                        data-testid={`unit-deployment-selected-ring-${unitId}`}
                      />
                    )}

                    {/* 3D Pedestal Base Rim / Bevel */}
                    <path
                      d="M -18 2 C -18 8, 18 8, 18 2 L 18 5 C 18 11, -18 11, -18 5 Z"
                      fill={isPlayer ? '#0f172a' : isEnemy ? '#270707' : '#1c1917'}
                      stroke={tokenStroke}
                      strokeWidth={isActiveActor ? 1.5 : 1}
                    />

                    {/* 3D Pedestal Base Top Surface */}
                    <ellipse
                      cx="0"
                      cy="2"
                      rx="18"
                      ry="6.5"
                      fill={tokenFill}
                      stroke={tokenStroke}
                      strokeWidth={isActiveActor ? 2.5 : isPlayer ? 2 : 1.5}
                    />

                    {/* Directional Facing Chevron on Pedestal */}
                    <g transform={`translate(0, 2) rotate(${getFacingAngleDegrees(cu.facing)})`}>
                      <polygon
                        points="13,-3.5 19,0 13,3.5"
                        fill={tokenStroke}
                        stroke="#0f172a"
                        strokeWidth="0.8"
                      />
                    </g>

                    {/* Target Candidate Reticle (Elliptical base ring: Emerald for allies, Amber for enemies) */}
                    {isCandidate && (
                      <ellipse
                        cx="0"
                        cy="2"
                        rx="23"
                        ry="8.5"
                        fill="none"
                        stroke={candidateReticleStroke}
                        strokeWidth="2"
                        strokeDasharray="4 3"
                        filter={candidateGlowFilter}
                      />
                    )}

                    {/* Stealthed Smoke Aura Halo on Pedestal */}
                    {isStealthed && (
                      <ellipse
                        cx="0"
                        cy="2"
                        rx="21"
                        ry="8"
                        fill="rgba(168, 85, 247, 0.22)"
                        stroke="#c084fc"
                        strokeWidth="1.8"
                        strokeDasharray="4 3"
                      />
                    )}

                    {/* Upright Pixel Sprite Image (Native 6-way rotations) */}
                    <image
                      href={tokenAssetSrc}
                      x="-30"
                      y="-58"
                      width="60"
                      height="60"
                      preserveAspectRatio="xMidYMax meet"
                      filter={
                        isBehindCliff
                          ? isPlayer
                            ? 'url(#standee-occlusion-glow-player)'
                            : 'url(#standee-occlusion-glow-enemy)'
                          : 'url(#standee-drop-shadow)'
                      }
                      className="pixel-art"
                      opacity={isStealthed ? 0.52 : 1}
                    />


                    {/* Unit Name Plate (above head, crisp dark-outlined floating text) */}
                    <text
                      x="0"
                      y="-62"
                      fill={nameColor}
                      fontSize="9.5"
                      fontWeight="800"
                      letterSpacing="0.25"
                      textAnchor="middle"
                      className="token-name-label"
                    >
                      {displayName}
                    </text>

                    {/* Active Status Effects on Standee */}
                    {statusIcons.length > 0 && (
                      <StandeeStatusBubble
                        unitId={unitId}
                        cu={cu}
                        statusIcons={statusIcons}
                        statusBubbleWidth={statusBubbleWidth}
                        statusBubbleStroke={statusBubbleStroke}
                        yOffset={-75}
                        state={state}
                      />
                    )}

                    {/* Dimensional Health Bar (below base) */}
                    <g className="unit-hp-bar">
                      {/* Outer dark frame */}
                      <rect
                        x={-hpBarWidth / 2 - 1}
                        y="12.5"
                        width={hpBarWidth + 2}
                        height="7.5"
                        rx="2.4"
                        fill="#090d16"
                        stroke="rgba(226, 232, 240, 0.45)"
                        strokeWidth="0.75"
                      />
                      {/* Recessed dark inner track */}
                      <rect
                        x={-hpBarWidth / 2}
                        y="13.5"
                        width={hpBarWidth}
                        height="5.5"
                        rx="1.6"
                        fill="#1e293b"
                      />
                      {/* Gradient-shaded HP fill */}
                      {hpFilledWidth > 0 && (
                        <rect
                          x={-hpBarWidth / 2}
                          y="13.5"
                          width={hpFilledWidth}
                          height="5.5"
                          rx="1.6"
                          fill={hpBarFill}
                          className="unit-hp-fill"
                        />
                      )}
                      {/* Top specular highlight sheen */}
                      {hpFilledWidth > 2 && (
                        <rect
                          x={-hpBarWidth / 2 + 0.6}
                          y="14.1"
                          width={Math.max(0, hpFilledWidth - 1.2)}
                          height="1.6"
                          rx="0.7"
                          fill="rgba(255, 255, 255, 0.34)"
                        />
                      )}
                      {/* Subtle quarter-segment ticks */}
                      {[-8.5, 0, 8.5].map((tickX) => (
                        <line
                          key={tickX}
                          x1={tickX}
                          y1="13.7"
                          x2={tickX}
                          y2="18.8"
                          stroke="rgba(9, 13, 22, 0.38)"
                          strokeWidth="0.7"
                        />
                      ))}
                    </g>
                  </>
                ) : (
                  /* Classic Vector Token Fallback */
                  <>
                    {/* Hover Astral Halo in Vector Fallback */}
                    {isHighlighted && (
                      <circle
                        r="22.5"
                        fill={isPlayer ? 'rgba(56, 189, 248, 0.22)' : 'rgba(248, 113, 113, 0.22)'}
                        stroke={isPlayer ? '#38bdf8' : '#f87171'}
                        strokeWidth="2.2"
                        filter={isPlayer ? 'url(#tile-glow-cyan)' : 'url(#tile-glow-amber)'}
                        className="unit-hover-halo"
                        data-testid={`unit-hover-halo-${unitId}`}
                      />
                    )}

                    {/* Deployment Selected Unit Halo in Vector Fallback */}
                    {unitId === selectedDeploymentUnitId && (
                      <circle
                        r="23"
                        fill="rgba(16, 185, 129, 0.18)"
                        stroke="#34d399"
                        strokeWidth="2.4"
                        strokeDasharray="5 2"
                        filter="url(#tile-glow-cyan)"
                        className="unit-deployment-selected-ring"
                        data-testid={`unit-deployment-selected-ring-${unitId}`}
                      />
                    )}

                    {/* Unit Token Circle */}
                    <circle
                      r="17"
                      fill={tokenFill}
                      stroke={isStealthed ? '#c084fc' : tokenStroke}
                      strokeWidth={isActiveActor ? 3 : isPlayer ? 2.5 : 2}
                      strokeDasharray={isStealthed ? '4 3' : undefined}
                      opacity={isStealthed ? 0.6 : 1}
                      filter={isPlayer ? 'url(#tile-glow-cyan)' : undefined}
                    />

                    {/* Directional Facing Chevron */}
                    <g transform={`rotate(${getFacingAngleDegrees(cu.facing)})`}>
                      <polygon
                        points="16,-4.5 23.5,0 16,4.5"
                        fill={tokenStroke}
                        stroke="#0f172a"
                        strokeWidth="0.8"
                      />
                    </g>

                    {/* Target Candidate Reticle (Only for valid targets within range) */}
                    {isCandidate && (
                      <circle
                        r="22"
                        fill="none"
                        stroke={candidateReticleStroke}
                        strokeWidth="2"
                        strokeDasharray="4 3"
                        filter={candidateGlowFilter}
                      />
                    )}

                    {/* Unit Symbol / Badge */}
                    <text
                      x="0"
                      y="-1"
                      fill="#ffffff"
                      fontSize="12"
                      fontWeight="800"
                      textAnchor="middle"
                      dominantBaseline="central"
                    >
                      {badgeSymbol}
                    </text>

                    {/* Unit Name Plate (crisp dark-outlined floating text) */}
                    <text
                      x="0"
                      y="-23"
                      fill={nameColor}
                      fontSize="9.5"
                      fontWeight="800"
                      letterSpacing="0.25"
                      textAnchor="middle"
                      className="token-name-label"
                    >
                      {displayName}
                    </text>

                    {/* Active Status Effects on Token */}
                    {statusIcons.length > 0 && (
                      <StandeeStatusBubble
                        unitId={unitId}
                        cu={cu}
                        statusIcons={statusIcons}
                        statusBubbleWidth={statusBubbleWidth}
                        statusBubbleStroke={statusBubbleStroke}
                        yOffset={-35}
                        state={state}
                      />
                    )}

                    {/* Dimensional Health Bar */}
                    <g className="unit-hp-bar">
                      <rect
                        x={-hpBarWidth / 2 - 1}
                        y="18.5"
                        width={hpBarWidth + 2}
                        height="7.5"
                        rx="2.4"
                        fill="#090d16"
                        stroke="rgba(226, 232, 240, 0.45)"
                        strokeWidth="0.75"
                      />
                      <rect
                        x={-hpBarWidth / 2}
                        y="19.5"
                        width={hpBarWidth}
                        height="5.5"
                        rx="1.6"
                        fill="#1e293b"
                      />
                      {hpFilledWidth > 0 && (
                        <rect
                          x={-hpBarWidth / 2}
                          y="19.5"
                          width={hpFilledWidth}
                          height="5.5"
                          rx="1.6"
                          fill={hpBarFill}
                          className="unit-hp-fill"
                        />
                      )}
                      {hpFilledWidth > 2 && (
                        <rect
                          x={-hpBarWidth / 2 + 0.6}
                          y="20.1"
                          width={Math.max(0, hpFilledWidth - 1.2)}
                          height="1.6"
                          rx="0.7"
                          fill="rgba(255, 255, 255, 0.34)"
                        />
                      )}
                      {[-8.5, 0, 8.5].map((tickX) => (
                        <line
                          key={tickX}
                          x1={tickX}
                          y1="19.7"
                          x2={tickX}
                          y2="24.8"
                          stroke="rgba(9, 13, 22, 0.38)"
                          strokeWidth="0.7"
                        />
                      ))}
                    </g>
                  </>
                )}
              </g>
            );
          })}
          </g>
        );
      })()}
 
      {/* 2b. Facing Compass Overlay Layer (rendered above all unit standees to prevent occlusion) */}
      {(() => {
        if (!facingCompassCoord || !state.activeUnitId) return null;
        const activeCu = state.units.get(state.activeUnitId);
        if (!activeCu || activeCu.isDefeated) return null;
        const activePos = state.arena.getUnitPosition(state.activeUnitId);
        if (!activePos || !hexEquals(activePos, facingCompassCoord)) return null;

        const basePixel = hexToPixel(activePos);
        const elev = state.arena.getElevation(activePos) ?? 0;
        const x = basePixel.x;
        const y = projectElevationY(basePixel.y, elev);

        return (
          <g
            className="facing-compass-overlay"
            data-testid="facing-compass-overlay"
            transform={`translate(${x}, ${y})`}
          >
            <g className="facing-compass-ring" data-testid="facing-compass-ring">
              {/* Subtle celestial orbit track at hex perimeter */}
              <circle
                cx="0"
                cy="2"
                r="39"
                fill="none"
                stroke="rgba(56, 189, 248, 0.4)"
                strokeWidth="1.2"
                strokeDasharray="3 3"
                className="compass-orbit-track"
              />
              {ALL_HEX_DIRECTIONS.map((dir) => {
                const isCurrentFacing = dir === activeCu.facing;
                const angle = getFacingAngleDegrees(dir);
                return (
                  <g
                    key={dir}
                    transform={`translate(0, 2) rotate(${angle})`}
                    className={`facing-chevron-group ${isCurrentFacing ? 'active' : 'inactive'}`}
                    data-testid={`facing-chevron-${dir}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectFacing?.(dir);
                    }}
                  >
                    {/* Invisible expanded hit target (diameter 24px) */}
                    <circle
                      cx="39"
                      cy="0"
                      r="12"
                      fill="transparent"
                      className="facing-chevron-hitbox"
                    />
                    {/* Visible Directional Chevron */}
                    <polygon
                      points="34,-6 43,0 34,6 36.5,0"
                      fill={isCurrentFacing ? '#38bdf8' : 'rgba(148, 163, 184, 0.6)'}
                      stroke={isCurrentFacing ? '#ffffff' : 'rgba(203, 213, 225, 0.8)'}
                      strokeWidth={isCurrentFacing ? '1.5' : '1'}
                      filter={isCurrentFacing ? 'url(#tile-glow-cyan)' : undefined}
                      className="facing-chevron-poly"
                    />
                  </g>
                );
              })}
            </g>
          </g>
        );
      })()}

      {/* 3. Floating Combat Feedback Numbers */}
      <g className="floating-text-layer pointer-events-none">
        {(() => {
          const coordOccurrences = new Map<string, number>();

          return floatingTexts.map((ft) => {
            const base = hexToPixel(ft.coord);
            const elev = state.arena.getElevation(ft.coord) ?? 0;
            const x = base.x;
            const y = projectElevationY(base.y, elev);

            // Compute stacking offset for concurrent floaters on the same hex
            const coordKey = toHexKey(ft.coord);
            const stackIndex = coordOccurrences.get(coordKey) ?? 0;
            coordOccurrences.set(coordKey, stackIndex + 1);
            const stackOffsetY = stackIndex * 18;
            const finalY = y - 36 - stackOffsetY;

            // Resolve semantic tier and styling
            const tier = ft.tier ?? getDefaultFloaterTier(ft.type, ft.text);
            const style = FLOATER_TIER_STYLES[tier];

            let color = '#ffffff';
            if (ft.text.includes('Fault')) {
              color = '#f59e0b';
            } else if (ft.type === 'crit') {
              color = '#fbbf24';
            } else if (ft.type === 'damage' || ft.type === 'slam') {
              color = '#f87171';
            } else if (ft.type === 'graze') {
              color = '#cbd5e1';
            } else if (ft.type === 'miss') {
              color = '#94a3b8';
            } else if (ft.type === 'xp') {
              color = '#a855f7';
            } else if (ft.type === 'buff') {
              color = '#38bdf8';
            } else if (ft.type === 'initiative') {
              color = '#38bdf8';
            }

            return (
              <text
                key={ft.id}
                x={x}
                y={finalY}
                fill={color}
                stroke="rgba(0, 0, 0, 0.85)"
                strokeWidth="3.5"
                strokeLinejoin="round"
                paintOrder="stroke fill"
                fontSize={style.fontSize}
                fontWeight={style.fontWeight}
                textAnchor="middle"
                className="floating-combat-text"
              >
                {ft.text}
              </text>
            );
          });
        })()}
      </g>
    </svg>
  );
}
