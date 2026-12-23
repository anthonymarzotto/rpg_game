/**
 * Deterministic 32-bit Mulberry32 PRNG.
 * Produces uniform floating-point numbers in [0, 1) from an integer seed.
 */
export function createRng(seed = 1337): () => number {
  let s = seed >>> 0;
  return function (): number {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Fisher-Yates shuffle producing a uniformly random permutation.
 * Returns a new array; does not mutate the input.
 */
export function shuffle<T>(arr: readonly T[], rng: () => number): T[] {
  const result = [...arr];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Deterministic 32-bit FNV-1a hash with Murmur3 finalizer avalanche.
 * Returns an unsigned 32-bit integer in [0, 2^32 - 1].
 */
export function hashU32(inputs: readonly number[]): number {
  let hash = 0x811c9dc5;
  for (const val of inputs) {
    hash ^= val >>> 0;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b) >>> 0;
  hash ^= hash >>> 13;
  return hash >>> 0;
}

/**
 * Deterministic positive 32-bit seed derivation (guarantees non-zero seed).
 */
export function hashSeed(inputs: readonly number[]): number {
  const positive = hashU32(inputs);
  return positive === 0 ? 1 : positive;
}

/**
 * Deterministic 32-bit seed mix combining a numeric seed and a string salt.
 */
export function hashSeedString(seed: number, text: string): number {
  let hash = (seed | 0) ^ 0x9e3779b9;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x45d9f3b);
    hash ^= hash >>> 16;
  }
  return hash >>> 0;
}
