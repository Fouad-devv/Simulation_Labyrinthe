import { otsuThreshold } from './otsu.js';
import { WARP_SIZE } from './warp.js';

/**
 * Detect walls from an 800×800 grayscale warped image.
 *
 * Coordinate convention: the warped image has maze-y=0 (start row) at the
 * BOTTOM of the image (high pixel-y) and maze-y=size-1 at the TOP (low pixel-y).
 * This matches a printed maze photographed with start at bottom-left.
 *
 * @param {Uint8ClampedArray} gray - 800×800 single-channel
 * @param {number} mazeSize
 * @param {'auto'|'dark'|'light'|'redtop'} polarity
 * @param {number|null} [manualThreshold]
 * @returns {{ walls: Uint8Array, confidence: Float32Array, threshold: number }}
 */
export function detectWalls(gray, mazeSize, polarity = 'auto', manualThreshold = null) {
  const size = mazeSize;
  const cellPx = WARP_SIZE / size;
  const wallThickFrac = 0.08;
  const sampleFrac = 0.3;

  const allScores = [];
  // rawH[cy*size+cx] = score for N wall of (cx,cy)
  const rawH = new Float32Array(size * size);
  // rawV[cy*size+cx] = score for E wall of (cx,cy)
  const rawV = new Float32Array(size * size);

  // Score horizontal walls (N wall of cell (cx,cy), between maze rows cy and cy+1)
  // In image: N wall of (cx,cy) is at the TOP edge of that cell.
  // Top edge of cell (cx,cy) in image: imgY = (size-1-cy)*cellPx
  for (let cy = 0; cy < size - 1; cy++) {
    for (let cx = 0; cx < size; cx++) {
      const wallImgY = (size - 1 - cy) * cellPx;
      const bandH = cellPx * wallThickFrac;
      const startX = cx * cellPx + ((1 - sampleFrac) / 2) * cellPx;
      const endX = startX + sampleFrac * cellPx;
      // Cell centers in image y-coords
      const cell1CenterY = (size - 0.5 - cy) * cellPx;    // cell (cx,cy) center
      const cell2CenterY = (size - 1.5 - cy) * cellPx;    // cell (cx,cy+1) center
      const score = _bandScore(
        gray, startX, wallImgY - bandH / 2, endX, wallImgY + bandH / 2,
        startX, cell1CenterY, endX, cell2CenterY
      );
      rawH[cy * size + cx] = score;
      allScores.push(score);
    }
  }

  // Score vertical walls (E wall of cell (cx,cy), between maze cols cx and cx+1)
  // In image: E wall is at the RIGHT edge of cell cx: imgX = (cx+1)*cellPx
  for (let cy = 0; cy < size; cy++) {
    for (let cx = 0; cx < size - 1; cx++) {
      const wallImgX = (cx + 1) * cellPx;
      const bandW = cellPx * wallThickFrac;
      const startY = (size - 1 - cy) * cellPx + ((1 - sampleFrac) / 2) * cellPx;
      const endY = startY + sampleFrac * cellPx;
      const cell1CenterX = (cx + 0.5) * cellPx;    // cell (cx,cy) center
      const cell2CenterX = (cx + 1.5) * cellPx;    // cell (cx+1,cy) center
      const score = _bandScoreV(
        gray, wallImgX - bandW / 2, startY, wallImgX + bandW / 2, endY,
        cell1CenterX, startY, cell2CenterX, endY
      );
      rawV[cy * size + cx] = score;
      allScores.push(score);
    }
  }

  const threshold = manualThreshold ?? otsuThreshold(allScores);

  const isWall = polarity === 'dark'
    ? (s) => s < threshold
    : (s) => s > threshold; // 'light' or 'auto': high score = wall

  const walls = new Uint8Array(size * size).fill(1 | 2 | 4 | 8);
  const confidence = new Float32Array(size * size * 4);

  for (let cy = 0; cy < size - 1; cy++) {
    for (let cx = 0; cx < size; cx++) {
      const score = rawH[cy * size + cx];
      const conf = Math.abs(score - threshold);
      confidence[cy * size * 4 + cx * 4 + 0] = conf;
      if (!isWall(score)) {
        walls[cy * size + cx] &= ~1;           // clear N of (cx,cy)
        walls[(cy + 1) * size + cx] &= ~4;     // clear S of (cx,cy+1)
      }
    }
  }

  for (let cy = 0; cy < size; cy++) {
    for (let cx = 0; cx < size - 1; cx++) {
      const score = rawV[cy * size + cx];
      const conf = Math.abs(score - threshold);
      confidence[cy * size * 4 + cx * 4 + 1] = conf;
      if (!isWall(score)) {
        walls[cy * size + cx] &= ~2;           // clear E of (cx,cy)
        walls[cy * size + cx + 1] &= ~8;       // clear W of (cx+1,cy)
      }
    }
  }

  return { walls, confidence, threshold };
}

/** Score the difference between a wall band and the two adjacent cell interiors (horizontal wall). */
function _bandScore(gray, bx0, by0, bx1, by1, cx0, cy1Ctr, cx1, cy2Ctr) {
  const W = WARP_SIZE;
  let wallSum = 0, wallN = 0;
  for (let py = Math.round(by0); py <= Math.round(by1); py++) {
    for (let px = Math.round(bx0); px <= Math.round(bx1); px++) {
      if (px >= 0 && py >= 0 && px < W && py < W) { wallSum += gray[py * W + px]; wallN++; }
    }
  }
  if (wallN === 0) return 0;
  const wallMean = wallSum / wallN;

  let cell1Sum = 0, cell2Sum = 0, cn = 0;
  const pcy1 = Math.round(cy1Ctr), pcy2 = Math.round(cy2Ctr);
  for (let px = Math.round(cx0); px <= Math.round(cx1); px++) {
    if (px >= 0 && pcy1 >= 0 && px < W && pcy1 < W) { cell1Sum += gray[pcy1 * W + px]; cn++; }
    if (px >= 0 && pcy2 >= 0 && px < W && pcy2 < W) { cell2Sum += gray[pcy2 * W + px]; cn++; }
  }
  if (cn === 0) return wallMean / 255;
  const cellMean = (cell1Sum + cell2Sum) / cn;
  return Math.abs(wallMean - cellMean) / 255;
}

/** Score the difference between a wall band and the two adjacent cell interiors (vertical wall). */
function _bandScoreV(gray, bx0, by0, bx1, by1, cx1Ctr, sy0, cx2Ctr, sy1) {
  const W = WARP_SIZE;
  let wallSum = 0, wallN = 0;
  for (let py = Math.round(by0); py <= Math.round(by1); py++) {
    for (let px = Math.round(bx0); px <= Math.round(bx1); px++) {
      if (px >= 0 && py >= 0 && px < W && py < W) { wallSum += gray[py * W + px]; wallN++; }
    }
  }
  if (wallN === 0) return 0;
  const wallMean = wallSum / wallN;

  let cell1Sum = 0, cell2Sum = 0, cn = 0;
  const pcx1 = Math.round(cx1Ctr), pcx2 = Math.round(cx2Ctr);
  for (let py = Math.round(sy0); py <= Math.round(sy1); py++) {
    if (pcx1 >= 0 && py >= 0 && pcx1 < W && py < W) { cell1Sum += gray[py * W + pcx1]; cn++; }
    if (pcx2 >= 0 && py >= 0 && pcx2 < W && py < W) { cell2Sum += gray[py * W + pcx2]; cn++; }
  }
  if (cn === 0) return wallMean / 255;
  const cellMean = (cell1Sum + cell2Sum) / cn;
  return Math.abs(wallMean - cellMean) / 255;
}
