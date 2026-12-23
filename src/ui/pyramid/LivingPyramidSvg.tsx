import { memo, useId, useMemo } from 'react';
import {
  PYRAMID_CORNER_IDS,
  PyramidBoardState,
  getTileOwner,
  getTileStarRank
} from '../../core/campaign/pyramidBoard';
import { RivalCompany } from '../../core/campaign/rivalCompany';
import { POINTS_BY_ID, STAR_POINTS } from './geometry';
import './LivingPyramidSvg.css';

export type PyramidLens = 'territory' | 'my-reach' | (string & {});

export interface LivingPyramidSvgProps {
  readonly board: PyramidBoardState;
  readonly companyUnlockedIds: ReadonlySet<string>;
  readonly reachableIds: ReadonlySet<string>;
  readonly rivalCompanies?: readonly RivalCompany[];
  readonly activeLens?: PyramidLens;
  readonly activeRivalUnlockedIds?: ReadonlySet<string>;
  readonly activeRivalReachableIds?: ReadonlySet<string>;
  readonly hoveredClassId: string | null;
  readonly pinnedClassId: string | null;
  readonly onHoverTile: (classId: string | null) => void;
  readonly onPinTile: (classId: string) => void;
  readonly viewBox?: string;
}

interface OwnerTilePalette {
  readonly rank1Fill: string;
  readonly rank2Fill: string;
  readonly rank3Fill: string;
  readonly stroke: string;
  readonly lockedStroke: string;
  readonly starInk: string;
  readonly lockedStarInk: string;
  readonly lockedLabelColor: string;
}

interface FocusedCompanyLens {
  readonly id: string;
  readonly palette: OwnerTilePalette;
  readonly primaryHex: string;
  readonly lightHex: string;
  readonly unlockedIds: ReadonlySet<string>;
  readonly reachableIds: ReadonlySet<string>;
}

interface InsetBorderEntry {
  readonly classId: string;
  readonly insetPointsStr: string;
  readonly borderStyle: 'dashed' | 'locked' | 'solid';
  readonly stroke: string;
  readonly strokeOpacity?: number;
  readonly strokeWidth: number;
  readonly strokeDasharray?: string;
}

export const PLAYER_PRIMARY_HEX = '#f59e0b';
export const PLAYER_LIGHT_HEX = '#fde68a';
const OUT_OF_FOCUS_FILL = '#1e293b';
const OUT_OF_FOCUS_STAR_INK = '#94a3b8';

const PLAYER_OWNER_PALETTE: OwnerTilePalette = Object.freeze({
  rank1Fill: '#d97706',
  rank2Fill: '#f59e0b',
  rank3Fill: '#fef3c7',
  stroke: '#fbbf24',
  lockedStroke: '#fcd34d',
  starInk: '#fef08a',
  lockedStarInk: '#b45309',
  lockedLabelColor: '#451a03'
});

const CORNER_SET = new Set<string>(PYRAMID_CORNER_IDS);
const EMPTY_SET: ReadonlySet<string> = new Set<string>();
const EMPTY_RIVALS: readonly RivalCompany[] = Object.freeze([]);

export function resolveOwnerTilePalette(
  ownerId: string | null,
  rivalsById: ReadonlyMap<string, RivalCompany>
): OwnerTilePalette {
  if (!ownerId || ownerId === 'player') {
    return PLAYER_OWNER_PALETTE;
  }
  const rival = rivalsById.get(ownerId);
  if (!rival) {
    return PLAYER_OWNER_PALETTE;
  }
  const { primaryHex, lightHex, darkHex } = rival.bannerColor;
  return {
    rank1Fill: darkHex,
    rank2Fill: primaryHex,
    rank3Fill: lightHex,
    stroke: lightHex,
    lockedStroke: primaryHex,
    starInk: lightHex,
    lockedStarInk: darkHex,
    lockedLabelColor: darkHex
  };
}

export const LivingPyramidSvg = memo(function LivingPyramidSvg({
  board,
  companyUnlockedIds,
  reachableIds,
  rivalCompanies = EMPTY_RIVALS,
  activeLens = 'territory',
  activeRivalUnlockedIds,
  activeRivalReachableIds,
  hoveredClassId,
  pinnedClassId,
  onHoverTile,
  onPinTile,
  viewBox = '-420 -452 840 716'
}: LivingPyramidSvgProps) {
  const uid = useId();
  const lpGlowId = `${uid}-lp-glow`;
  const lpNebulaId = `${uid}-lp-nebula`;
  const lpRivalHatchId = `${uid}-lp-rival-lock-hatch`;

  const rivalsById = useMemo(
    () => new Map(rivalCompanies.map((rival) => [rival.id, rival])),
    [rivalCompanies]
  );

  const intentsByTriangle = useMemo(() => {
    const map = new Map<string, RivalCompany[]>();
    for (const intent of board.rivalIntents) {
      if (!intent.triangleId) continue;
      const rival = rivalsById.get(intent.rivalId);
      if (!rival) continue;
      const list = map.get(intent.triangleId);
      if (list) {
        list.push(rival);
      } else {
        map.set(intent.triangleId, [rival]);
      }
    }
    return map;
  }, [board.rivalIntents, rivalsById]);

  const isRivalLens = activeLens !== 'territory' && activeLens !== 'my-reach';
  const activeRival = isRivalLens ? rivalsById.get(activeLens) : undefined;
  const rivalUnlockedSet = activeRivalUnlockedIds ?? EMPTY_SET;
  const rivalReachableSet = activeRivalReachableIds ?? EMPTY_SET;

  const focusedCompany: FocusedCompanyLens | null = useMemo(() => {
    if (activeLens === 'my-reach') {
      return {
        id: 'player',
        palette: PLAYER_OWNER_PALETTE,
        primaryHex: PLAYER_PRIMARY_HEX,
        lightHex: PLAYER_LIGHT_HEX,
        unlockedIds: companyUnlockedIds,
        reachableIds
      };
    }
    if (activeRival) {
      return {
        id: activeRival.id,
        palette: resolveOwnerTilePalette(activeRival.id, rivalsById),
        primaryHex: activeRival.bannerColor.primaryHex,
        lightHex: activeRival.bannerColor.lightHex,
        unlockedIds: rivalUnlockedSet,
        reachableIds: rivalReachableSet
      };
    }
    return null;
  }, [
    activeLens,
    activeRival,
    companyUnlockedIds,
    reachableIds,
    rivalsById,
    rivalUnlockedSet,
    rivalReachableSet
  ]);

  const stagedId = board.stagedTriangleId;
  const stagedStar = stagedId ? POINTS_BY_ID.get(stagedId) : undefined;
  const pinnedStar =
    pinnedClassId && pinnedClassId !== stagedId
      ? POINTS_BY_ID.get(pinnedClassId)
      : undefined;
  const hoveredStar =
    hoveredClassId && hoveredClassId !== stagedId && hoveredClassId !== pinnedClassId
      ? POINTS_BY_ID.get(hoveredClassId)
      : undefined;

  const tileRenderData = useMemo(() => {
    const dashedBorders: InsetBorderEntry[] = [];
    const lockedBorders: InsetBorderEntry[] = [];
    const solidBorders: InsetBorderEntry[] = [];

    const tiles = STAR_POINTS.map((pt) => {
      const classId = pt.cls.id;
      const tileState = board.tiles[classId] ?? { claims: [] };
      const starRank = getTileStarRank(tileState);
      const ownerId = getTileOwner(tileState);
      const isLocked = starRank >= 3;
      const isReachable = reachableIds.has(classId);
      const isCompanyUnlocked = companyUnlockedIds.has(classId);
      const intentRivals = intentsByTriangle.get(classId) ?? [];
      const isRivalLocked = intentRivals.length >= 2;
      const isStaged = stagedId === classId;
      const isPinned = pinnedClassId === classId;
      const isHovered = hoveredClassId === classId;
      const isCorner = CORNER_SET.has(classId);
      const ownerPalette = resolveOwnerTilePalette(ownerId, rivalsById);

      const tileVisualState = isLocked
        ? 'locked'
        : isStaged
        ? 'staged'
        : isReachable
        ? 'open'
        : 'beyond-reach';

      let fill: string;
      let fillOpacity: number;
      let gridStroke: string;
      let gridStrokeWidth: number;
      let starColor: string;
      let starOpacity = 1;
      let isForeignHolderStar = false;
      let showLabel: boolean;
      let labelColor: string;
      let isLightLockedFill: boolean;
      let borderStyle: 'solid' | 'dashed' | 'locked' | 'muted';

      if (!focusedCompany) {
        // Territory Lens: pure multi-company political ownership map + clean gridlines
        fill = isLocked
          ? ownerPalette.rank3Fill
          : starRank === 2
          ? ownerPalette.rank2Fill
          : starRank === 1
          ? ownerPalette.rank1Fill
          : pt.color;

        fillOpacity = isLocked
          ? 0.9
          : starRank === 2
          ? 0.86
          : starRank === 1
          ? 0.78
          : isStaged
          ? 0.72
          : isReachable
          ? 0.4
          : isHovered || isPinned
          ? 0.3
          : 0.14;

        gridStroke =
          starRank >= 1
            ? 'rgba(15, 23, 42, 0.55)'
            : 'rgba(148, 163, 184, 0.22)';
        gridStrokeWidth = 0.9;

        starColor = isLocked ? ownerPalette.lockedStarInk : ownerPalette.starInk;
        isLightLockedFill = isLocked;
        labelColor = isLocked
          ? ownerPalette.lockedLabelColor
          : starRank >= 1
          ? '#fffbeb'
          : isStaged
          ? '#e0f2fe'
          : '#f8fafc';

        showLabel =
          isCorner ||
          isReachable ||
          starRank > 0 ||
          intentRivals.length > 0 ||
          isStaged ||
          isPinned ||
          isHovered;

        if (isLocked) {
          borderStyle = 'locked';
          lockedBorders.push({
            classId,
            insetPointsStr: pt.triangle.insetPointsStr,
            borderStyle: 'locked',
            stroke: ownerPalette.lockedStroke,
            strokeWidth: 1.6
          });
        } else {
          borderStyle = 'muted';
        }
      } else {
        // Unified Company Lens ('my-reach' or any Rival Company)
        const isOwnedByFocused = ownerId === focusedCompany.id;
        const isFocusedReachable = focusedCompany.reachableIds.has(classId);
        const isFocusedUnlocked = focusedCompany.unlockedIds.has(classId);
        const isFocusedRivalTarget =
          focusedCompany.id !== 'player' &&
          intentRivals.some((r) => r.id === focusedCompany.id);
        const isPlayerStagedFocus = isStaged && focusedCompany.id === 'player';
        const isForeignHeld = starRank > 0 && ownerId !== null && !isOwnedByFocused;

        if (isOwnedByFocused) {
          fill = isLocked
            ? focusedCompany.palette.rank3Fill
            : starRank === 2
            ? focusedCompany.palette.rank2Fill
            : focusedCompany.palette.rank1Fill;
          fillOpacity = isLocked ? 0.92 : starRank === 2 ? 0.88 : 0.8;
        } else if (isFocusedReachable) {
          fill = focusedCompany.primaryHex;
          fillOpacity =
            isPlayerStagedFocus || isFocusedRivalTarget
              ? 0.34
              : isHovered || isPinned
              ? 0.32
              : 0.24;
        } else if (isFocusedUnlocked) {
          fill = OUT_OF_FOCUS_FILL;
          fillOpacity = 0.42;
        } else {
          fill = OUT_OF_FOCUS_FILL;
          fillOpacity = isHovered || isPinned ? 0.42 : 0.34;
        }

        gridStroke = isOwnedByFocused
          ? 'rgba(15, 23, 42, 0.55)'
          : 'rgba(148, 163, 184, 0.16)';
        gridStrokeWidth = 0.85;

        if (isOwnedByFocused) {
          starColor = isLocked
            ? focusedCompany.palette.lockedStarInk
            : focusedCompany.palette.starInk;
          starOpacity = 1;
        } else if ((isFocusedReachable || isFocusedUnlocked) && isForeignHeld) {
          starColor = ownerPalette.starInk;
          starOpacity = 1;
          isForeignHolderStar = true;
        } else {
          starColor = OUT_OF_FOCUS_STAR_INK;
          starOpacity = 0.35;
        }

        isLightLockedFill = isOwnedByFocused && isLocked;
        labelColor = isLightLockedFill
          ? focusedCompany.palette.lockedLabelColor
          : isOwnedByFocused
          ? '#fffbeb'
          : isPlayerStagedFocus
          ? '#e0f2fe'
          : '#f8fafc';

        const inFocus =
          isOwnedByFocused ||
          isFocusedReachable ||
          isFocusedUnlocked ||
          isFocusedRivalTarget;
        showLabel = inFocus || isPlayerStagedFocus || isPinned || isHovered;

        if (isFocusedUnlocked) {
          borderStyle = 'solid';
          solidBorders.push({
            classId,
            insetPointsStr: pt.triangle.insetPointsStr,
            borderStyle: 'solid',
            stroke: focusedCompany.lightHex,
            strokeWidth: 1.7
          });
        } else if (isFocusedReachable) {
          borderStyle = 'dashed';
          dashedBorders.push({
            classId,
            insetPointsStr: pt.triangle.insetPointsStr,
            borderStyle: 'dashed',
            stroke: focusedCompany.lightHex,
            strokeOpacity: 0.88,
            strokeWidth: 1.45,
            strokeDasharray: '4.5 2.8'
          });
        } else if (isLocked && isOwnedByFocused) {
          borderStyle = 'locked';
          lockedBorders.push({
            classId,
            insetPointsStr: pt.triangle.insetPointsStr,
            borderStyle: 'locked',
            stroke: focusedCompany.palette.lockedStroke,
            strokeWidth: 1.6
          });
        } else {
          borderStyle = 'muted';
        }
      }

      const isUpright = pt.triangle.orientation === 'up';
      const starsY = isUpright
        ? pt.triangle.centroidY - 5
        : pt.triangle.centroidY + 6;
      const labelY =
        starRank > 0
          ? isUpright
            ? pt.triangle.centroidY + 8
            : pt.triangle.centroidY - 6
          : isUpright
          ? pt.triangle.centroidY + 4
          : pt.triangle.centroidY - 3;
      const labelFontSize = pt.cls.name.length > 10 ? 6.8 : 7.6;

      return {
        pt,
        classId,
        starRank,
        ownerId,
        isReachable,
        isCompanyUnlocked,
        intentRivals,
        isRivalLocked,
        isStaged,
        isPinned,
        isHovered,
        tileVisualState,
        fill,
        fillOpacity,
        gridStroke,
        gridStrokeWidth,
        starColor,
        starOpacity,
        isForeignHolderStar,
        showLabel,
        labelColor,
        isLightLockedFill,
        borderStyle,
        starsY,
        labelY,
        labelFontSize
      };
    });

    return {
      tiles,
      insetBorders: [...dashedBorders, ...lockedBorders, ...solidBorders]
    };
  }, [
    board.tiles,
    companyUnlockedIds,
    focusedCompany,
    hoveredClassId,
    intentsByTriangle,
    pinnedClassId,
    reachableIds,
    rivalsById,
    stagedId
  ]);

  return (
    <svg
      className="living-pyramid-svg"
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Living Pyramid 100-Triangle Constellation Board"
      data-testid="living-pyramid-svg"
      data-lens={activeLens}
    >
      <defs>
        <filter id={lpGlowId} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="3.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <radialGradient id={lpNebulaId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(139, 92, 246, 0.16)" />
          <stop offset="60%" stopColor="rgba(245, 158, 11, 0.06)" />
          <stop offset="100%" stopColor="transparent" />
        </radialGradient>
        <pattern
          id={lpRivalHatchId}
          width="8"
          height="8"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="8" height="8" fill="rgba(7, 10, 24, 0.36)" />
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="8"
            stroke="rgba(248, 250, 252, 0.28)"
            strokeWidth="2.2"
          />
        </pattern>
      </defs>

      {/* Cosmic Nebula Backing */}
      <circle cx="0" cy="-95" r="395" fill={`url(#${lpNebulaId})`} />

      {/* Archetype Directional Apex Markers */}
      <g opacity="0.95" className="lp-pointer-none">
        <text
          x="0"
          y={-428}
          fill="#ef4444"
          fontSize="15"
          fontWeight="900"
          textAnchor="middle"
          letterSpacing="0.08em"
        >
          ▲ FORCE
        </text>
        <text
          x={-355}
          y={244}
          fill="#10b981"
          fontSize="15"
          fontWeight="900"
          textAnchor="middle"
          letterSpacing="0.08em"
        >
          ◀ FINESSE
        </text>
        <text
          x={355}
          y={244}
          fill="#8b5cf6"
          fontSize="15"
          fontWeight="900"
          textAnchor="middle"
          letterSpacing="0.08em"
        >
          FOCUS ▶
        </text>
      </g>

      {/* 100 Constellation Ground Tiles */}
      <g className="lp-mosaic-layer" onMouseLeave={() => onHoverTile(null)}>
        {tileRenderData.tiles.map((tile) => {
          const {
            pt,
            classId,
            starRank,
            ownerId,
            isReachable,
            isCompanyUnlocked,
            intentRivals,
            isRivalLocked,
            isStaged,
            isPinned,
            isHovered,
            tileVisualState,
            fill,
            fillOpacity,
            gridStroke,
            gridStrokeWidth,
            starColor,
            starOpacity,
            isForeignHolderStar,
            showLabel,
            labelColor,
            isLightLockedFill,
            borderStyle,
            starsY,
            labelY,
            labelFontSize
          } = tile;

          return (
            <g
              key={classId}
              className={`lp-tile lp-tile--${tileVisualState} ${isLightLockedFill ? 'lp-tile--locked-light' : ''} ${starRank > 0 ? `lp-tile--star-${starRank}` : ''} ${isCompanyUnlocked ? 'lp-tile--unlocked' : ''} ${isRivalLocked ? 'lp-tile--rival-locked' : ''} ${isPinned ? 'lp-tile--pinned' : ''} ${isHovered ? 'lp-tile--hovered' : ''}`}
              onMouseEnter={() => onHoverTile(classId)}
              onClick={() => onPinTile(classId)}
              data-testid={`pyramid-tile-${classId}`}
              data-tile-state={tileVisualState}
              data-star-rank={starRank}
              data-owner={ownerId ?? ''}
              data-reachable={isReachable ? 'true' : 'false'}
              data-company-unlocked={isCompanyUnlocked ? 'true' : 'false'}
              data-border-style={borderStyle}
              data-rival-locked={isRivalLocked ? 'true' : 'false'}
              data-intent-rivals={intentRivals.map((r) => r.id).join(',')}
              data-staged={isStaged ? 'true' : 'false'}
              data-pinned={isPinned ? 'true' : 'false'}
            >
              <polygon
                points={pt.triangle.pointsStr}
                className="lp-tile-polygon"
                fill={fill}
                fillOpacity={fillOpacity}
                stroke={gridStroke}
                strokeWidth={gridStrokeWidth}
              />

              {/* Star Rank Pips (1★ / 2★ / 3★) */}
              {starRank > 0 && (
                <text
                  x={pt.triangle.centroidX}
                  y={starsY}
                  fill={starColor}
                  fillOpacity={starOpacity}
                  fontSize={starRank === 3 ? '7.8' : '8.5'}
                  fontWeight="800"
                  textAnchor="middle"
                  dominantBaseline="central"
                  letterSpacing="0.04em"
                  className={`lp-pointer-none ${isForeignHolderStar ? 'lp-tile-stars--foreign' : ''}`}
                  data-testid={`pyramid-stars-${classId}`}
                  data-foreign-holder={isForeignHolderStar ? 'true' : undefined}
                >
                  {'★'.repeat(starRank)}
                </text>
              )}

              {/* Tile Class Name */}
              {showLabel && (
                <text
                  x={pt.triangle.centroidX}
                  y={labelY}
                  fill={labelColor}
                  fontSize={labelFontSize}
                  fontWeight="700"
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="lp-tile-label lp-pointer-none"
                >
                  {pt.cls.name}
                </text>
              )}
            </g>
          );
        })}
      </g>

      {/* Dedicated Non-Overlapping Inset Frontier & Sanctuary Border Layer */}
      <g className="lp-borders-layer lp-pointer-none" data-testid="lp-borders-layer">
        {tileRenderData.insetBorders.map((border) => (
          <polygon
            key={`border-${border.classId}`}
            points={border.insetPointsStr}
            fill="none"
            stroke={border.stroke}
            strokeOpacity={border.strokeOpacity}
            strokeWidth={border.strokeWidth}
            strokeDasharray={border.strokeDasharray}
            strokeLinejoin="round"
            data-testid={`pyramid-border-${border.classId}`}
            data-border-style={border.borderStyle}
          />
        ))}
      </g>

      {/* Non-Interactive Rival Intent Banners & Rival-vs-Rival Lockout Overlay Layer */}
      <g className="lp-intents-layer lp-pointer-none" data-testid="lp-intents-layer">
        {Array.from(intentsByTriangle.entries()).map(([classId, rivals]) => {
          const pt = POINTS_BY_ID.get(classId);
          if (!pt) return null;

          const isUpright = pt.triangle.orientation === 'up';
          const cx = pt.triangle.centroidX;
          const markerY = isUpright
            ? pt.triangle.centroidY - 22
            : pt.triangle.centroidY + 22;

          if (rivals.length >= 2) {
            const [rivalA, rivalB] = rivals;
            const includesActiveRival =
              !isRivalLens ||
              rivals.some((r) => r.id === activeLens);
            const overlayOpacity = includesActiveRival ? 1 : 0.32;

            return (
              <g
                key={`lockout-${classId}`}
                opacity={overlayOpacity}
                data-testid={`pyramid-rival-lockout-${classId}`}
                data-rival-pair={`${rivalA.id},${rivalB.id}`}
              >
                <polygon
                  points={pt.triangle.pointsStr}
                  fill={`url(#${lpRivalHatchId})`}
                  stroke="rgba(248, 250, 252, 0.72)"
                  strokeWidth={1.6}
                />
                {/* Split dual-color diamond badge */}
                <polygon
                  points={`${cx},${markerY - 8.5} ${cx - 9.5},${markerY} ${cx},${markerY + 8.5}`}
                  fill={rivalA.bannerColor.primaryHex}
                  stroke="#f8fafc"
                  strokeWidth={0.9}
                />
                <polygon
                  points={`${cx},${markerY - 8.5} ${cx + 9.5},${markerY} ${cx},${markerY + 8.5}`}
                  fill={rivalB.bannerColor.primaryHex}
                  stroke="#f8fafc"
                  strokeWidth={0.9}
                />
                <text
                  x={cx}
                  y={markerY + 0.5}
                  fill="#ffffff"
                  fontSize="8.5"
                  fontWeight="900"
                  textAnchor="middle"
                  dominantBaseline="central"
                >
                  ⚔
                </text>
              </g>
            );
          }

          const rival = rivals[0];
          const isFocusedRival = !isRivalLens || rival.id === activeLens;
          const bannerOpacity = isFocusedRival ? 1 : 0.28;
          const pennantTop = markerY - 6;

          return (
            <g
              key={`intent-${classId}`}
              opacity={bannerOpacity}
              className={isRivalLens && rival.id === activeLens ? 'lp-intent-spotlight' : undefined}
              data-testid={`pyramid-intent-banner-${classId}`}
              data-rival-id={rival.id}
            >
              <polygon
                points={pt.triangle.pointsStr}
                fill="none"
                stroke={rival.bannerColor.primaryHex}
                strokeWidth={isRivalLens && rival.id === activeLens ? 2.6 : 1.7}
                filter={isRivalLens && rival.id === activeLens ? `url(#${lpGlowId})` : undefined}
              />
              {/* Compact swallowtail Intent Banner pennant */}
              <line
                x1={cx - 5.5}
                y1={pennantTop - 1}
                x2={cx - 5.5}
                y2={pennantTop + 12.5}
                stroke={rival.bannerColor.lightHex}
                strokeWidth={1.4}
                strokeLinecap="round"
              />
              <polygon
                points={`${cx - 5},${pennantTop} ${cx + 6.5},${pennantTop + 1.5} ${cx + 3.5},${pennantTop + 4.5} ${cx + 6.5},${pennantTop + 7.5} ${cx - 5},${pennantTop + 9}`}
                fill={rival.bannerColor.primaryHex}
                stroke={rival.bannerColor.lightHex}
                strokeWidth={0.95}
              />
            </g>
          );
        })}
      </g>

      {/* Top Overlay Layer for Unclipped Hover, Pinned & Staged Outlines */}
      <g className="lp-highlights-layer lp-pointer-none">
        {hoveredStar && (
          <polygon
            points={hoveredStar.triangle.pointsStr}
            fill="rgba(255, 255, 255, 0.1)"
            stroke="#f8fafc"
            strokeWidth={2}
          />
        )}

        {pinnedStar && (
          <polygon
            points={pinnedStar.triangle.pointsStr}
            fill="none"
            stroke="#ffffff"
            strokeWidth={2.6}
            filter={`url(#${lpGlowId})`}
            data-testid={`pyramid-pinned-outline-${pinnedStar.cls.id}`}
          />
        )}

        {stagedStar && (
          <g data-testid={`pyramid-staged-outline-${stagedStar.cls.id}`}>
            <polygon
              points={stagedStar.triangle.pointsStr}
              fill="rgba(56, 189, 248, 0.14)"
              stroke="#38bdf8"
              strokeWidth={3}
              filter={`url(#${lpGlowId})`}
              className="lp-staged-polygon"
            />
            <circle
              cx={stagedStar.triangle.centroidX}
              cy={stagedStar.triangle.centroidY}
              r={14}
              fill="none"
              stroke="#38bdf8"
              strokeWidth={1.5}
              strokeDasharray="3 2"
              className="lp-staged-ring"
            />
          </g>
        )}
      </g>
    </svg>
  );
});
