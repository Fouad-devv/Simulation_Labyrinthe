/**
 * Otsu's thresholding on a 1D array of scores.
 * Returns the threshold value that minimises intra-class variance.
 * @param {number[]} scores
 * @returns {number}
 */
export function otsuThreshold(scores) {
  if (scores.length === 0) return 0.5;
  const min = Math.min(...scores), max = Math.max(...scores);
  if (min === max) return min;
  const BINS = 256;
  const range = max - min;
  const hist = new Float64Array(BINS);
  for (const s of scores) {
    const bin = Math.min(BINS - 1, Math.floor(((s - min) / range) * (BINS - 1)));
    hist[bin]++;
  }
  const total = scores.length;
  let sumAll = 0;
  for (let i = 0; i < BINS; i++) sumAll += i * hist[i];

  let sumB = 0, wB = 0, maxVar = 0, threshold = 0;
  for (let i = 0; i < BINS; i++) {
    wB += hist[i];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += i * hist[i];
    const mB = sumB / wB;
    const mF = (sumAll - sumB) / wF;
    const variance = wB * wF * (mB - mF) * (mB - mF);
    if (variance > maxVar) {
      maxVar = variance;
      threshold = i;
    }
  }
  return min + (threshold / (BINS - 1)) * range;
}
