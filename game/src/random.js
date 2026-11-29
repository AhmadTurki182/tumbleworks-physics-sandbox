// Deterministic RNG (mulberry32) so a seed always replays the same scene.
export function createRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Float in [min, max) from the seeded stream. */
export function randRange(rng, min, max) {
  return min + rng() * (max - min);
}

/** Integer in [min, max] from the seeded stream. */
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Pick one element from an array with the seeded stream. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
