import { memo } from 'react';
import {
  PYRAMID_CORNER_IDS,
  PyramidBoardState,
  getTileOwner,
  getTileStarRank
} from '../../core/campaign/pyramidBoard';
import { POINTS_BY_ID, STAR_POINTS } from './geometry';
import './LivingPyramidSvg.css';

export interface LivingPyramidSvgProps {
  readonly board: PyramidBoardState;
  readonly companyUnlockedIds: ReadonlySet<string>;
  readonly reachableIds: ReadonlySet<string>;
  readonly hoveredClassId: string | null;
  readonly pinnedClassId: string | null;
  readonly onHoverTile: (classId: string | null) => void;
  readonly onPinTile: (classId: string) => void;
  readonly viewBox?: string;
}

const CORNER_SET = new Set<string>(PYRAMID_CORNER_IDS);

export const LivingPyramidSvg = memo(function LivingPyramidSvg({
  board,
  companyUnlockedIds,
  reachableIds,
  hoveredClassId,
  pinnedClassId,
  onHoverTile,
  onPinTile,
  viewBox = '-420 -452 840 716'
}: LivingPyramidSvgProps) {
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

  return (
    <svg
      className="living-pyramid-svg"
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Living Pyramid 100-Triangle Constellation Board"
      data-testid="living-pyramid-svg"
    >
      <defs>
        <filter id="lp-glow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="3.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <radialGradient id="lp-nebula" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(139, 92, 246, 0.16)" />
          <stop offset="60%" stopColor="rgba(245, 158, 11, 0.06)" />
          <stop offset="100%" stopColor="transparent" />
        </radialGradient>
      </defs>

      {/* Cosmic Nebula Backing */}
      <circle cx="0" cy="-95" r="395" fill="url(#lp-nebula)" />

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
        {STAR_POINTS.map((pt) => {
          const classId = pt.cls.id;
          const tileState = board.tiles[classId] ?? { claims: [] };
          const starRank = getTileStarRank(tileState);
          const ownerId = getTileOwner(tileState);
          const isLocked = starRank >= 3;
          const isReachable = reachableIds.has(classId);
          const isCompanyUnlocked = companyUnlockedIds.has(classId);
          const isStaged = stagedId === classId;
          const isPinned = pinnedClassId === classId;
          const isHovered = hoveredClassId === classId;
          const isCorner = CORNER_SET.has(classId);

          const tileVisualState = isLocked
            ? 'locked'
            : isStaged
            ? 'staged'
            : isReachable
            ? 'open'
            : 'beyond-reach';

          const fill = isLocked
            ? '#fef3c7'
            : starRank === 2
            ? '#f59e0b'
            : starRank === 1
            ? '#d97706'
            : pt.color;

          const fillOpacity = isLocked
            ? 0.9
            : starRank === 2
            ? 0.84
            : starRank === 1
            ? 0.72
            : isStaged
            ? 0.78
            : isReachable
            ? 0.56
            : isHovered || isPinned
            ? 0.34
            : 0.16;

          const isOpenNonUnlocked = isReachable && !isCompanyUnlocked;

          const stroke = isLocked
            ? '#fcd34d'
            : isCompanyUnlocked
            ? starRank >= 1
              ? '#fbbf24'
              : '#fde68a'
            : starRank >= 1
            ? '#fbbf24'
            : isReachable
            ? 'rgba(226, 232, 240, 0.9)'
            : 'rgba(148, 163, 184, 0.2)';

          const strokeWidth = isLocked
            ? 1.9
            : isCompanyUnlocked
            ? 1.9
            : isReachable
            ? 1.5
            : starRank >= 1
            ? 1.5
            : 0.9;

          const strokeDasharray = isOpenNonUnlocked ? '4.5 2.8' : undefined;
          const borderStyle = isLocked
            ? 'locked'
            : isCompanyUnlocked
            ? 'solid'
            : isReachable
            ? 'dashed'
            : 'muted';

          const showLabel =
            isCorner || isReachable || starRank > 0 || isStaged || isPinned;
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

          const labelColor = isLocked
            ? '#451a03'
            : starRank >= 1
            ? '#fffbeb'
            : isStaged
            ? '#e0f2fe'
            : '#f8fafc';

          const labelFontSize = pt.cls.name.length > 10 ? 6.8 : 7.6;

          return (
            <g
              key={classId}
              className={`lp-tile lp-tile--${tileVisualState} ${starRank > 0 ? `lp-tile--star-${starRank}` : ''} ${isCompanyUnlocked ? 'lp-tile--unlocked' : ''} ${isPinned ? 'lp-tile--pinned' : ''} ${isHovered ? 'lp-tile--hovered' : ''}`}
              onMouseEnter={() => onHoverTile(classId)}
              onClick={() => onPinTile(classId)}
              data-testid={`pyramid-tile-${classId}`}
              data-tile-state={tileVisualState}
              data-star-rank={starRank}
              data-owner={ownerId ?? ''}
              data-reachable={isReachable ? 'true' : 'false'}
              data-company-unlocked={isCompanyUnlocked ? 'true' : 'false'}
              data-border-style={borderStyle}
              data-staged={isStaged ? 'true' : 'false'}
              data-pinned={isPinned ? 'true' : 'false'}
            >
              <polygon
                points={pt.triangle.pointsStr}
                className="lp-tile-polygon"
                fill={fill}
                fillOpacity={fillOpacity}
                stroke={stroke}
                strokeWidth={strokeWidth}
                strokeDasharray={strokeDasharray}
              />

              {/* Star Rank Pips (1★ / 2★ / 3★) */}
              {starRank > 0 && (
                <text
                  x={pt.triangle.centroidX}
                  y={starsY}
                  fill={isLocked ? '#b45309' : '#fef08a'}
                  fontSize={starRank === 3 ? '7.8' : '8.5'}
                  fontWeight="800"
                  textAnchor="middle"
                  dominantBaseline="central"
                  letterSpacing="0.04em"
                  className="lp-pointer-none"
                  data-testid={`pyramid-stars-${classId}`}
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
            filter="url(#lp-glow)"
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
              filter="url(#lp-glow)"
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
