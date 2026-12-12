// seeded-random.js — deterministic randomness for LANTERNFALL.
// Every maze, pickup and decoration derives from one numeric seed, so a
// depth always regenerates identically and screenshots are reproducible.

/** Hash any string or number into a 32-bit unsigned seed. */
export function hashSeed(value) {
  const text = String(value);
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Mulberry32 generator: tiny, fast, good enough for maze carving. */
export function makeRandom(seed) {
  let state = hashSeed(seed) || 1;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** Float in [min, max). */
    range: (min, max) => min + next() * (max - min),
    /** Integer in [min, max] inclusive. */
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    /** True with probability p. */
    chance: (p) => next() < p,
    /** Pick one element of a non-empty array. */
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    /** In-place Fisher-Yates shuffle; returns the array. */
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    },
  };
}

/** Stable per-tile hash in [0,1): decorations never flicker between frames. */
export function tileHash(tx, ty, salt = 0) {
  let h = Math.imul(tx + 374761393, 668265263) ^ Math.imul(ty + 1274126177, 2246822519) ^ Math.imul(salt + 1, 3266489917);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
