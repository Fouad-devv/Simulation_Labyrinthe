/**
 * Mulberry32 seeded pseudo-random number generator.
 * Returns a function that produces floats in [0, 1).
 * @param {number} seed - 32-bit integer seed
 * @returns {() => number}
 */
export function mulberry32(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) >>> 0;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Returns a random integer in [0, n).
 * @param {() => number} rng
 * @param {number} n
 * @returns {number}
 */
export function randInt(rng, n) {
  return Math.floor(rng() * n);
}

/**
 * Fisher-Yates shuffle in place.
 * @template T
 * @param {T[]} arr
 * @param {() => number} rng
 * @returns {T[]}
 */
export function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(rng, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
