// rng.js — the seeded random number generator.
// One job: every die roll in the game comes from here, so the same seed
// always builds the same star system. No Math.random, no clock reads.

/** Mulberry32: a small, fast, deterministic PRNG. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A tiny helper bundle over one seeded stream. */
export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    /** A float in [0, 1). */
    float: () => next(),
    /** A float in [min, max). */
    range: (min, max) => min + next() * (max - min),
    /** A whole number in [min, max] inclusive. */
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    /** One element of an array. */
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    /** An angle in radians, [0, 2π). */
    angle: () => next() * Math.PI * 2,
  };
}
