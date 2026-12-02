import { describe, it, expect } from 'vitest';
import { generateMaze } from '../../src/engine/generators/index.js';
import { generateSyntheticImage } from '../../src/engine/vision/synthetic.js';
import { detectWalls } from '../../src/engine/vision/wallDetector.js';
import { WARP_SIZE } from '../../src/engine/vision/warp.js';

/**
 * Convert RGBA image to 800×800 grayscale via bilinear sampling.
 * Bypasses homography to test the wall detector in isolation.
 */
function toGrayscale800(imgData) {
  const { width, height, data } = imgData;
  const gray = new Uint8ClampedArray(WARP_SIZE * WARP_SIZE);
  for (let dy = 0; dy < WARP_SIZE; dy++) {
    for (let dx = 0; dx < WARP_SIZE; dx++) {
      // Map output pixel to source pixel (bilinear)
      const sx = dx * (width - 1) / (WARP_SIZE - 1);
      const sy = dy * (height - 1) / (WARP_SIZE - 1);
      const x0 = Math.floor(sx), y0 = Math.floor(sy);
      const x1 = Math.min(x0 + 1, width - 1), y1 = Math.min(y0 + 1, height - 1);
      const fx = sx - x0, fy = sy - y0;
      function px(x, y) {
        const i = (y * width + x) * 4;
        return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      }
      const g = px(x0, y0) * (1 - fx) * (1 - fy) + px(x1, y0) * fx * (1 - fy) +
                px(x0, y1) * (1 - fx) * fy + px(x1, y1) * fx * fy;
      gray[dy * WARP_SIZE + dx] = Math.round(g);
    }
  }
  return gray;
}

describe('Wall detector on synthetic images', () => {
  it('achieves ≥90% wall accuracy on 5 seeds', () => {
    for (let seed = 0; seed < 5; seed++) {
      const maze = generateMaze({ seed });
      const imgData = generateSyntheticImage(maze, { cellPx: 50, wallWidth: 6, noise: 10 });
      const gray = toGrayscale800(imgData);
      const { walls } = detectWalls(gray, 16, 'auto');

      let correct = 0, total = 0;
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          for (const dir of [1, 2]) { // N and E
            const detWall = (walls[y * 16 + x] & dir) !== 0;
            const realWall = maze.hasWall(x, y, dir);
            if (detWall === realWall) correct++;
            total++;
          }
        }
      }
      const accuracy = correct / total;
      expect(accuracy).toBeGreaterThanOrEqual(0.90);
    }
  });
});
