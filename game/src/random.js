// Skylark Courier — deterministic randomness.
// A small seeded generator and a two-octave value-noise field, so the same
// seed always builds the same island. The game never reads Math.random for
// world layout, which keeps screenshots reproducible.

/** Mulberry32: a tiny seeded PRNG. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash two integer grid coordinates into a stable 0..1 value. */
function hash2(ix, iz, seed) {
  let h = (ix * 374761393 + iz * 668265263 + seed * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

/** Value noise over the x/z plane, one octave, in roughly -1..1. */
export function noise2(x, z, cellSize, seed) {
  const gx = x / cellSize;
  const gz = z / cellSize;
  const ix = Math.floor(gx);
  const iz = Math.floor(gz);
  const fx = smooth(gx - ix);
  const fz = smooth(gz - iz);
  const a = hash2(ix, iz, seed) * 2 - 1;
  const b = hash2(ix + 1, iz, seed) * 2 - 1;
  const c = hash2(ix, iz + 1, seed) * 2 - 1;
  const d = hash2(ix + 1, iz + 1, seed) * 2 - 1;
  const top = a + (b - a) * fx;
  const bottom = c + (d - c) * fx;
  return top + (bottom - top) * fz;
}

/** Two octaves of value noise, in roughly -1..1. */
export function fbm2(x, z, seed) {
  return noise2(x, z, 420, seed) * 0.65 + noise2(x, z, 150, seed + 7) * 0.35;
}

/** Pick a value from a list with the seeded RNG. */
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
