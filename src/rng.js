// Small, fast, seedable PRNG (mulberry32). Every plant is grown from one of
// these, so the same seed always produces the same plant.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const between = (rng, lo, hi) => lo + (hi - lo) * rng();

export const spread = (rng, amount) => (rng() * 2 - 1) * amount;

export const pick = (rng, list) => list[Math.floor(rng() * list.length)];

export const randomSeed = () => Math.floor(Math.random() * 2 ** 32) >>> 0;
