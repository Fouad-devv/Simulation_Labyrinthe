import { invertHomography, applyHomography } from './homography.js';

const OUTPUT_SIZE = 800;

/**
 * Warp the source image to an 800×800 normalized square using inverse mapping + bilinear sampling.
 * srcCorners: [[x0,y0],[x1,y1],[x2,y2],[x3,y3]] in image pixels (TL,TR,BR,BL).
 * @param {ImageData} imageData - source image
 * @param {Float64Array} H - homography src→dst
 * @returns {Uint8ClampedArray} 800×800 grayscale image (single channel)
 */
export function warpToGrayscale(imageData, H) {
  const { width, height, data } = imageData;
  const Hinv = invertHomography(H);
  const out = new Uint8ClampedArray(OUTPUT_SIZE * OUTPUT_SIZE);

  for (let dy = 0; dy < OUTPUT_SIZE; dy++) {
    for (let dx = 0; dx < OUTPUT_SIZE; dx++) {
      const [sx, sy] = applyHomography(Hinv, dx, dy);
      // Bilinear interpolation
      const gray = bilinearGray(data, width, height, sx, sy);
      out[dy * OUTPUT_SIZE + dx] = gray;
    }
  }
  return out;
}

/**
 * Sample grayscale value at (sx, sy) using bilinear interpolation.
 * @param {Uint8ClampedArray} data - RGBA
 * @param {number} width @param {number} height
 * @param {number} sx @param {number} sy
 * @returns {number} 0-255
 */
export function bilinearGray(data, width, height, sx, sy) {
  const x0 = Math.floor(sx), y0 = Math.floor(sy);
  const x1 = x0 + 1, y1 = y0 + 1;
  const fx = sx - x0, fy = sy - y0;

  function gray(px, py) {
    if (px < 0 || py < 0 || px >= width || py >= height) return 128;
    const idx = (py * width + px) * 4;
    return 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
  }

  const g00 = gray(x0, y0), g10 = gray(x1, y0);
  const g01 = gray(x0, y1), g11 = gray(x1, y1);
  return g00 * (1 - fx) * (1 - fy) + g10 * fx * (1 - fy) + g01 * (1 - fx) * fy + g11 * fx * fy;
}

export const WARP_SIZE = OUTPUT_SIZE;
