import { HexCoord } from '../../core/grid/hex';
import { TerrainSurface } from '../../core/grid/terrain';

export const TERRAIN_TEX_SIZE = 32;
export const TERRAIN_PIXEL_SCALE = 2;
export const TERRAIN_PATTERN_SIZE = TERRAIN_TEX_SIZE * TERRAIN_PIXEL_SCALE;
export const DEFAULT_TERRAIN_SEED = 42;

export type TextureArchetype =
  | 'speckle'
  | 'rock'
  | 'dune'
  | 'facet'
  | 'strata'
  | 'ripple'
  | 'cracked';

export type Palette4 = readonly [string, string, string, string];

export interface ElevationTierStyle {
  readonly label: string;
  readonly archetype: TextureArchetype;
  readonly top: Palette4;
  readonly lip: string;
}

export interface TerrainSurfaceStyle {
  readonly name: string;
  readonly animated: boolean;
  readonly sunken: boolean;
  /** True for lighter surfaces where dark-stroked coordinate labels improve readability */
  readonly isLightSurface: boolean;
  readonly elevTiers: readonly ElevationTierStyle[];
  readonly wall: Palette4;
  readonly bevelHi: string;
  readonly bevelLo: string;
  readonly propColors: readonly [string, string, string];
}

export interface TerrainTextureBundle {
  /** Data URLs per elevation tier, then per animation frame (null in headless/SSR) */
  readonly tiers: readonly (readonly (string | null)[])[];
  /** Southwest (shadowed) extruded cliff rock-strata data URL (null in headless/SSR) */
  readonly wallSw: string | null;
  /** Southeast (lit) extruded cliff rock-strata data URL (null in headless/SSR) */
  readonly wallSe: string | null;
}

export interface MicroPropRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly fill: string;
  readonly opacity?: number;
}

/**
 * Curated, muted hue-shifted 4-color palettes tuned for tactical unit & overlay readability.
 * Each playable land surface defines distinct +0, +1, and +2+ elevation tiers.
 * Water and lava are included as dormant Horizon 2 capabilities.
 */
export const TERRAIN_SURFACE_STYLES: Record<TerrainSurface, TerrainSurfaceStyle> = {
  grass: {
    name: 'Meadow',
    animated: false,
    sunken: false,
    isLightSurface: false,
    elevTiers: [
      {
        label: '+0 Valley Grass',
        archetype: 'speckle',
        top: ['#223c2f', '#2f543d', '#406b49', '#5a8855'],
        lip: '#2f543d'
      },
      {
        label: '+1 Sunlit Highland Turf',
        archetype: 'speckle',
        top: ['#2e4f33', '#416c40', '#58864b', '#7ba85d'],
        lip: '#416c40'
      },
      {
        label: '+2 Mossy Alpine Ridge',
        archetype: 'rock',
        top: ['#434e44', '#5b6959', '#778772', '#9bae93'],
        lip: '#5b6959'
      }
    ],
    wall: ['#262328', '#3c373d', '#544e52', '#706869'],
    bevelHi: 'rgba(187, 247, 208, 0.28)',
    bevelLo: 'rgba(10, 22, 16, 0.55)',
    propColors: ['#74a862', '#8fc474', '#d9e3a8']
  },
  rock: {
    name: 'Volcanic Rock',
    animated: false,
    sunken: false,
    isLightSurface: false,
    elevTiers: [
      {
        label: '+0 Charcoal Ash Plain',
        archetype: 'rock',
        top: ['#232429', '#34363e', '#494c57', '#656975'],
        lip: '#34363e'
      },
      {
        label: '+1 Smoky Basalt Terrace',
        archetype: 'rock',
        top: ['#332e33', '#494247', '#635a5f', '#807679'],
        lip: '#494247'
      },
      {
        label: '+2 Scorched Caldera Rim',
        archetype: 'rock',
        top: ['#3e302c', '#59443d', '#785d51', '#9e7f6c'],
        lip: '#59443d'
      }
    ],
    wall: ['#1b1b20', '#2b2c33', '#3f404a', '#595a66'],
    bevelHi: 'rgba(226, 232, 240, 0.24)',
    bevelLo: 'rgba(9, 10, 14, 0.68)',
    propColors: ['#7d818f', '#9ca0ad', '#383a42']
  },
  desert: {
    name: 'Desert',
    animated: false,
    sunken: false,
    isLightSurface: true,
    elevTiers: [
      {
        label: '+0 Shifting Dunes',
        archetype: 'dune',
        top: ['#694b30', '#8c6742', '#ad8455', '#cfa774'],
        lip: '#8c6742'
      },
      {
        label: '+1 Terracotta Sandstone',
        archetype: 'rock',
        top: ['#6e432d', '#8f5a3d', '#b37552', '#d4966e'],
        lip: '#8f5a3d'
      },
      {
        label: '+2 Sun-Bleached Mesa Cap',
        archetype: 'rock',
        top: ['#826a4f', '#a68b6a', '#c4a984', '#e0c9a4'],
        lip: '#a68b6a'
      }
    ],
    wall: ['#472d1f', '#66412b', '#87583a', '#a8744f'],
    bevelHi: 'rgba(254, 243, 199, 0.30)',
    bevelLo: 'rgba(41, 22, 11, 0.60)',
    propColors: ['#d9b882', '#6b4c30', '#4f6e44']
  },
  ice: {
    name: 'Glacier',
    animated: false,
    sunken: false,
    isLightSurface: true,
    elevTiers: [
      {
        label: '+0 Deep Glacial Ice',
        archetype: 'facet',
        top: ['#294761', '#3d6887', '#5d8eb0', '#96c5e3'],
        lip: '#3d6887'
      },
      {
        label: '+1 Frosted Ice Shelf',
        archetype: 'facet',
        top: ['#3d6582', '#5b8bab', '#85b5d1', '#bfe1f5'],
        lip: '#5b8bab'
      },
      {
        label: '+2 Wind-Swept Snow Cap',
        archetype: 'speckle',
        top: ['#6a8aa8', '#90b0cc', '#bbd4e8', '#e3effa'],
        lip: '#90b0cc'
      }
    ],
    wall: ['#1d3247', '#2b4966', '#40688c', '#618db3'],
    bevelHi: 'rgba(240, 249, 255, 0.45)',
    bevelLo: 'rgba(12, 25, 41, 0.58)',
    propColors: ['#e0f2fe', '#bae6fd', '#7dd3fc']
  },
  water: {
    name: 'Water',
    animated: true,
    sunken: true,
    isLightSurface: false,
    elevTiers: [
      {
        label: '+0 River / Water',
        archetype: 'ripple',
        top: ['#132f4c', '#1c466e', '#28608f', '#5ea1c9'],
        lip: '#1c466e'
      }
    ],
    wall: ['#102338', '#173452', '#224970', '#346694'],
    bevelHi: 'rgba(186, 230, 253, 0.25)',
    bevelLo: 'rgba(7, 17, 30, 0.72)',
    propColors: ['#93c5fd', '#bae6fd', '#38bdf8']
  },
  lava: {
    name: 'Lava',
    animated: true,
    sunken: true,
    isLightSurface: false,
    elevTiers: [
      {
        label: '+0 Molten Lava',
        archetype: 'cracked',
        top: ['#22191c', '#36272c', '#b8421b', '#f59e0b'],
        lip: '#36272c'
      }
    ],
    wall: ['#171114', '#291e23', '#422f34', '#634141'],
    bevelHi: 'rgba(251, 146, 60, 0.35)',
    bevelLo: 'rgba(10, 5, 7, 0.80)',
    propColors: ['#fb923c', '#fde047', '#ef4444']
  }
};

const BAYER4: readonly (readonly number[])[] = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5]
];

/**
 * Deterministic 2D integer hash returning a uniform float in [0, 1).
 */
export function hash2D(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function periodicNoise(px: number, py: number, period: number, seed: number): number {
  const gx = (px / TERRAIN_TEX_SIZE) * period;
  const gy = (py / TERRAIN_TEX_SIZE) * period;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const tx = gx - x0;
  const ty = gy - y0;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const x0w = ((x0 % period) + period) % period;
  const y0w = ((y0 % period) + period) % period;
  const x1w = (x0w + 1) % period;
  const y1w = (y0w + 1) % period;
  const n00 = hash2D(x0w, y0w, seed);
  const n10 = hash2D(x1w, y0w, seed);
  const n01 = hash2D(x0w, y1w, seed);
  const n11 = hash2D(x1w, y1w, seed);
  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function fbmPeriodic(px: number, py: number, seed: number): number {
  return (
    periodicNoise(px, py, 4, seed) * 0.55 +
    periodicNoise(px, py, 8, seed + 17) * 0.30 +
    periodicNoise(px, py, 16, seed + 41) * 0.15
  );
}

function quantize4(val: number, x: number, y: number, ditherStrength = 0.22): number {
  const bayer = (BAYER4[y & 3][x & 3] / 16 - 0.5) * ditherStrength;
  const v = Math.max(0, Math.min(0.999, val + bayer));
  if (v < 0.24) return 0;
  if (v < 0.54) return 1;
  if (v < 0.80) return 2;
  return 3;
}

/**
 * Generates a tileable 32x32 4-shade grayscale value mask (entries in 0..3).
 * Pure headless math with zero DOM dependencies.
 */
export function generateTerrainMask(
  archetype: TextureArchetype,
  seed: number = DEFAULT_TERRAIN_SEED,
  frame = 0
): Uint8Array {
  const size = TERRAIN_TEX_SIZE;
  const mask = new Uint8Array(size * size);

  if (archetype === 'speckle') {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        mask[y * size + x] = quantize4(fbmPeriodic(x, y, seed), x, y, 0.24);
      }
    }
    for (let i = 0; i < 16; i++) {
      const bx = Math.floor(hash2D(i, 1, seed + 99) * size);
      const by = Math.floor(hash2D(i, 2, seed + 99) * size);
      mask[by * size + bx] = 3;
      mask[((by + 1) % size) * size + bx] = 0;
      if (i % 3 === 0) {
        mask[by * size + ((bx + 1) % size)] = 2;
      }
    }
  } else if (archetype === 'rock') {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        mask[y * size + x] = quantize4(fbmPeriodic(x, y, seed + 7), x, y, 0.25);
      }
    }
    for (let i = 0; i < 14; i++) {
      const rx = Math.floor(hash2D(i, 5, seed + 131) * size);
      const ry = Math.floor(hash2D(i, 6, seed + 131) * size);
      mask[ry * size + rx] = 3;
      mask[ry * size + ((rx + 1) % size)] = 2;
      mask[((ry + 1) % size) * size + rx] = 0;
      mask[((ry + 1) % size) * size + ((rx + 1) % size)] = 0;
    }
  } else if (archetype === 'dune') {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const phase = (y / size) * Math.PI * 4 + Math.sin((x / size) * Math.PI * 2) * 0.9;
        const ridge = Math.sin(phase) * 0.5 + 0.5;
        const grain = periodicNoise(x, y, 16, seed + 23) * 0.25;
        mask[y * size + x] = quantize4(ridge * 0.78 + grain, x, y, 0.20);
      }
    }
  } else if (archetype === 'facet') {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const diag = ((x + y) % size) / size;
        const band = Math.sin(diag * Math.PI * 4) * 0.3 + 0.5;
        const n = periodicNoise(x, y, 8, seed + 12) * 0.35;
        let idx = quantize4(band * 0.68 + n, x, y, 0.14);
        if ((x - y + 64) % 16 === 0 && x % 7 < 3) idx = 3;
        mask[y * size + x] = idx;
      }
    }
  } else if (archetype === 'ripple') {
    const shift = Math.floor(((frame % 3) * size) / 3);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const sx = (x + shift) % size;
        const wave = Math.sin((y / size) * Math.PI * 6 + periodicNoise(sx, y, 4, seed) * 2.8) * 0.5 + 0.5;
        const n = wave * 0.6 + periodicNoise(sx, y * 2, 8, seed + 5) * 0.4;
        mask[y * size + x] = quantize4(n, x, y, 0.16);
      }
    }
    for (let i = 0; i < 9; i++) {
      const rx = (Math.floor(hash2D(i, 3, seed + 7) * size) + shift) % size;
      const ry = Math.floor(hash2D(i, 4, seed + 7) * size);
      const len = 2 + (i % 3);
      for (let dx = 0; dx < len; dx++) {
        const px = (rx + dx) % size;
        mask[ry * size + px] = 3;
        mask[((ry + 1) % size) * size + px] = 0;
      }
    }
  } else if (archetype === 'cracked') {
    const cells = 7;
    const ptsList: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < cells; i++) {
      ptsList.push({
        x: hash2D(i, 10, seed) * size,
        y: hash2D(i, 20, seed) * size
      });
    }
    const fMod = frame % 3;
    const pulse = fMod === 1 ? 0.08 : fMod === 2 ? -0.05 : 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let d1 = 999;
        let d2 = 999;
        for (const p of ptsList) {
          let dx = Math.abs(x - p.x);
          let dy = Math.abs(y - p.y);
          if (dx > size / 2) dx = size - dx;
          if (dy > size / 2) dy = size - dy;
          const dist = Math.hypot(dx, dy);
          if (dist < d1) {
            d2 = d1;
            d1 = dist;
          } else if (dist < d2) {
            d2 = dist;
          }
        }
        const edge = d2 - d1;
        const n = periodicNoise(x, y, 8, seed + 3) * 0.35;
        if (edge < 1.35 + pulse * 4) mask[y * size + x] = 3;
        else if (edge < 2.6 + pulse * 3) mask[y * size + x] = 2;
        else mask[y * size + x] = n > 0.22 ? 1 : 0;
      }
    }
  } else {
    // 'strata': horizontal layered rock cliff walls with staggered vertical fissures
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const wobble = Math.floor(Math.sin((x / size) * Math.PI * 4 + seed) * 1.3);
        const wy = (y + wobble + size) % size;
        const band = wy % 8 === 0 ? 0 : wy % 8 === 1 ? 3 : null;
        const verticalCrack = (x + Math.floor(wy / 8) * 9) % 16 === 0 && wy % 8 < 5;
        if (band !== null) {
          mask[y * size + x] = band;
        } else if (verticalCrack) {
          mask[y * size + x] = 0;
        } else {
          const n = periodicNoise(x, y, 8, seed + 55);
          mask[y * size + x] = quantize4(0.28 + n * 0.52, x, y, 0.18);
        }
      }
    }
  }

  return mask;
}

/**
 * Resolves the clamped elevation tier index and style for a surface + elevation height.
 */
export function getElevationTier(
  surface: TerrainSurface,
  elevation: number
): { readonly tierIndex: number; readonly tier: ElevationTierStyle } {
  const style = TERRAIN_SURFACE_STYLES[surface];
  const clamped = Math.max(0, Math.min(style.elevTiers.length - 1, Math.floor(elevation)));
  return {
    tierIndex: clamped,
    tier: style.elevTiers[clamped]
  };
}

/**
 * Returns deterministic solid-color fallbacks for SSR / Vitest environments without canvas 2D.
 */
export function getFallbackSurfaceColors(
  surface: TerrainSurface,
  elevation: number
): {
  readonly top: string;
  readonly wallSw: string;
  readonly wallSe: string;
  readonly lip: string;
} {
  const style = TERRAIN_SURFACE_STYLES[surface];
  const { tier } = getElevationTier(surface, elevation);
  return {
    top: tier.top[1],
    wallSw: style.wall[1],
    wallSe: style.wall[2],
    lip: tier.lip
  };
}

/**
 * Computes deterministic pixel micro-prop rectangles for a walkable hex surface.
 */
export function getTileMicroProps(
  surface: TerrainSurface,
  coord: HexCoord,
  cx: number,
  cy: number,
  seed: number = DEFAULT_TERRAIN_SEED,
  animFrame = 0
): readonly MicroPropRect[] {
  const h = hash2D(coord.q + 10, coord.r + 10, seed + 777);
  if (h > 0.62) return [];

  const style = TERRAIN_SURFACE_STYLES[surface];
  const colors = style.propColors;
  const ox = Number((cx + (hash2D(coord.q, coord.r, seed + 11) - 0.5) * 26).toFixed(1));
  const oy = Number((cy + (hash2D(coord.q, coord.r, seed + 22) - 0.5) * 16).toFixed(1));
  const s = TERRAIN_PIXEL_SCALE;

  if (surface === 'grass') {
    const rects: MicroPropRect[] = [
      { x: ox - s, y: oy, width: s, height: s * 2, fill: colors[0] },
      { x: ox + s, y: oy - s * 0.5, width: s, height: s * 2, fill: colors[1] },
      { x: ox, y: oy + s, width: s, height: s, fill: colors[0] }
    ];
    if (h < 0.22) {
      rects.push({ x: ox + s * 2.5, y: oy + s, width: s, height: s, fill: colors[2] });
    }
    return rects;
  }

  if (surface === 'water') {
    const shift = ((animFrame * 3) % 9) - 3;
    return [
      { x: ox + shift, y: oy, width: s * 3, height: s, fill: colors[0], opacity: 0.7 },
      { x: ox + shift + s * 2, y: oy + s * 2.5, width: s * 2, height: s, fill: colors[1], opacity: 0.55 }
    ];
  }

  if (surface === 'lava') {
    const pulse = animFrame % 3 === 1 ? 0.95 : 0.6;
    return [
      { x: ox, y: oy, width: s, height: s, fill: colors[1], opacity: pulse },
      { x: ox + s, y: oy - s, width: s, height: s, fill: colors[0], opacity: 0.75 }
    ];
  }

  if (surface === 'ice') {
    return [
      { x: ox, y: oy, width: s, height: s, fill: colors[0], opacity: 0.85 },
      { x: ox + s, y: oy - s, width: s, height: s, fill: colors[1], opacity: 0.7 }
    ];
  }

  // rock / desert: small 2-pixel pebble cluster
  return [
    { x: ox, y: oy, width: s * 2, height: s, fill: colors[0], opacity: 0.75 },
    { x: ox + s, y: oy - s, width: s, height: s, fill: colors[1], opacity: 0.65 }
  ];
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16)
  ];
}

function shadeRgb(rgb: [number, number, number], factor: number): [number, number, number] {
  return [
    Math.max(0, Math.min(255, Math.round(rgb[0] * factor))),
    Math.max(0, Math.min(255, Math.round(rgb[1] * factor))),
    Math.max(0, Math.min(255, Math.round(rgb[2] * factor)))
  ];
}

function encodeMaskToPngDataUrl(
  mask: Uint8Array,
  palette: Palette4,
  brightnessFactor = 1.0
): string | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = TERRAIN_TEX_SIZE;
  canvas.height = TERRAIN_TEX_SIZE;
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext('2d');
  } catch {
    return null;
  }
  if (!ctx) {
    return null;
  }

  const img = ctx.createImageData(TERRAIN_TEX_SIZE, TERRAIN_TEX_SIZE);
  const rgbs = palette.map((hex) => shadeRgb(hexToRgb(hex), brightnessFactor));
  for (let i = 0; i < mask.length; i++) {
    const rgb = rgbs[mask[i]] ?? rgbs[0];
    img.data[i * 4 + 0] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  try {
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

const textureBundleCache = new Map<string, TerrainTextureBundle>();

/**
 * Clears cached terrain PNG data URLs (primarily for test isolation).
 */
export function clearTerrainTextureCache(): void {
  textureBundleCache.clear();
}

/**
 * Returns cached procedural pixel-art PNG data URLs for a terrain surface and seed.
 * In headless/SSR environments lacking canvas 2D support, URL fields safely resolve to null.
 */
export function getTerrainTextureBundle(
  surface: TerrainSurface,
  seed: number = DEFAULT_TERRAIN_SEED
): TerrainTextureBundle {
  const cacheKey = `${surface}:${seed}`;
  const cached = textureBundleCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const style = TERRAIN_SURFACE_STYLES[surface];
  const frameCount = style.animated ? 3 : 1;
  const strataMask = generateTerrainMask('strata', seed + 200, 0);
  const surfaceSeedOffset = surface.charCodeAt(0) * 13;

  const tiers = style.elevTiers.map((tier, tierIdx) => {
    const frames: (string | null)[] = [];
    for (let f = 0; f < frameCount; f++) {
      const mask = generateTerrainMask(tier.archetype, seed + surfaceSeedOffset + tierIdx * 29, f);
      frames.push(encodeMaskToPngDataUrl(mask, tier.top, 1.0));
    }
    return frames;
  });

  const wallSw = encodeMaskToPngDataUrl(strataMask, style.wall, 0.78);
  const wallSe = encodeMaskToPngDataUrl(strataMask, style.wall, 1.04);

  const bundle: TerrainTextureBundle = {
    tiers,
    wallSw,
    wallSe
  };
  textureBundleCache.set(cacheKey, bundle);
  return bundle;
}
