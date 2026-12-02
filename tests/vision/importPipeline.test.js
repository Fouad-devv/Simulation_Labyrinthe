import { describe, it, expect } from 'vitest';
import { generateMaze } from '../../src/engine/generators/index.js';
import { generateSyntheticImage, generateRotatedImage } from '../../src/engine/vision/synthetic.js';
import { computeHomography } from '../../src/engine/vision/homography.js';
import { warpToGrayscale, WARP_SIZE } from '../../src/engine/vision/warp.js';
import { detectWalls } from '../../src/engine/vision/wallDetector.js';
import { N, E } from '../../src/engine/constants.js';

const DST_CORNERS = [[0, 0], [WARP_SIZE, 0], [WARP_SIZE, WARP_SIZE], [0, WARP_SIZE]];

function accuracy(maze, walls) {
  const SIZE = maze.size;
  let correct = 0, total = 0;
  for (let cy = 0; cy < SIZE - 1; cy++) {
    for (let cx = 0; cx < SIZE; cx++) {
      const exp = maze.hasWall(cx, cy, N) ? 1 : 0;
      const got = (walls[cy * SIZE + cx] & N) ? 1 : 0;
      if (exp === got) correct++;
      total++;
    }
  }
  for (let cy = 0; cy < SIZE; cy++) {
    for (let cx = 0; cx < SIZE - 1; cx++) {
      const exp = maze.hasWall(cx, cy, E) ? 1 : 0;
      const got = (walls[cy * SIZE + cx] & E) ? 1 : 0;
      if (exp === got) correct++;
      total++;
    }
  }
  return correct / total;
}

function runPipeline(imageData, srcCorners) {
  const H = computeHomography(srcCorners, DST_CORNERS);
  const gray = warpToGrayscale(imageData, H);
  const { walls } = detectWalls(gray, 16);
  return walls;
}

describe('Image import pipeline — accuracy ≥ 99%', () => {
  it('886×886 square, no rotation', { timeout: 20000 }, () => {
    const maze = generateMaze({ size: 16, seed: 42 });
    // cellPx=55, wallWidth=6 → 16*55+6=886×886 (thick walls for reliable sampling)
    const src = generateSyntheticImage(maze, { cellPx: 55, wallWidth: 6 });
    const W = src.width; // 886
    const walls = runPipeline(src, [[0, 0], [W, 0], [W, W], [0, W]]);
    expect(accuracy(maze, walls)).toBeGreaterThanOrEqual(0.99);
  });

  it('1200×1600 portrait, no rotation', { timeout: 30000 }, () => {
    const maze = generateMaze({ size: 16, seed: 7 });
    const { imageData, corners } = generateRotatedImage(maze, { outW: 1200, outH: 1600, angle: 0 });
    const walls = runPipeline(imageData, corners);
    expect(accuracy(maze, walls)).toBeGreaterThanOrEqual(0.99);
  });

  it('1600×1200 landscape, 4° rotation, noise ±20', { timeout: 30000 }, () => {
    const maze = generateMaze({ size: 16, seed: 13 });
    const { imageData, corners } = generateRotatedImage(maze, {
      outW: 1600, outH: 1200, angle: 4, noise: 20,
    });
    const walls = runPipeline(imageData, corners);
    expect(accuracy(maze, walls)).toBeGreaterThanOrEqual(0.99);
  });
});
