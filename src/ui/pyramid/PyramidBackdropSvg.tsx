/**
 * Shared SVG nebula backdrop, glow filter defs, and archetype directional apex markers
 * rendered behind both ConstellationSvg (hero progression) and LivingPyramidSvg (campaign board).
 */

export interface PyramidBackdropDefsProps {
  readonly glowFilterId: string;
  readonly nebulaGradientId: string;
  readonly filterOffset?: string;
  readonly filterSize?: string;
  readonly blurStdDeviation?: number;
  readonly nebulaInnerStopColor?: string;
  readonly nebulaMidStopColor?: string;
}

export function PyramidBackdropDefs({
  glowFilterId,
  nebulaGradientId,
  filterOffset = '-50%',
  filterSize = '200%',
  blurStdDeviation = 4,
  nebulaInnerStopColor = 'rgba(139, 92, 246, 0.15)',
  nebulaMidStopColor = 'rgba(245, 158, 11, 0.05)'
}: PyramidBackdropDefsProps) {
  return (
    <>
      <filter
        id={glowFilterId}
        x={filterOffset}
        y={filterOffset}
        width={filterSize}
        height={filterSize}
      >
        <feGaussianBlur in="SourceGraphic" stdDeviation={blurStdDeviation} result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <radialGradient id={nebulaGradientId} cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor={nebulaInnerStopColor} />
        <stop offset="60%" stopColor={nebulaMidStopColor} />
        <stop offset="100%" stopColor="transparent" />
      </radialGradient>
    </>
  );
}

export interface PyramidBackdropProps {
  readonly nebulaGradientId: string;
  readonly nebulaCy?: number;
  readonly nebulaRadius?: number;
  readonly apexFontSize?: number;
  readonly apexLetterSpacing?: string;
  readonly lowerApexY?: number;
  readonly apexGroupClassName?: string;
}

export function PyramidBackdrop({
  nebulaGradientId,
  nebulaCy = -90,
  nebulaRadius = 390,
  apexFontSize = 16,
  apexLetterSpacing = '0.06em',
  lowerApexY = 252,
  apexGroupClassName
}: PyramidBackdropProps) {
  return (
    <>
      {/* Cosmic Nebula Backing */}
      <circle cx="0" cy={nebulaCy} r={nebulaRadius} fill={`url(#${nebulaGradientId})`} />

      {/* Archetype Directional Apex Markers */}
      <g opacity="0.95" className={apexGroupClassName}>
        <text
          x="0"
          y={-428}
          fill="#ef4444"
          fontSize={apexFontSize}
          fontWeight="900"
          textAnchor="middle"
          letterSpacing={apexLetterSpacing}
        >
          ▲ FORCE
        </text>
        <text
          x={-355}
          y={lowerApexY}
          fill="#10b981"
          fontSize={apexFontSize}
          fontWeight="900"
          textAnchor="middle"
          letterSpacing={apexLetterSpacing}
        >
          ◀ FINESSE
        </text>
        <text
          x={355}
          y={lowerApexY}
          fill="#8b5cf6"
          fontSize={apexFontSize}
          fontWeight="900"
          textAnchor="middle"
          letterSpacing={apexLetterSpacing}
        >
          FOCUS ▶
        </text>
      </g>
    </>
  );
}
