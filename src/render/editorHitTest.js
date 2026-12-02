import { N, E, S, W } from '../engine/constants.js';

/**
 * Given a click at canvas CSS pixel (canvasX, canvasY), returns the
 * wall closest to the click if within 25% of a cell edge, or null.
 * Never returns a perimeter wall (outer boundary of the maze).
 *
 * @param {number} canvasX  - CSS pixel x, relative to canvas top-left
 * @param {number} canvasY  - CSS pixel y, relative to canvas top-left
 * @param {{ baseX: number, baseY: number, cell: number, size: number }} layout
 * @returns {{ x: number, y: number, dir: number } | null}
 */
export function hitTestWall(canvasX, canvasY, { baseX, baseY, cell, size }) {
  const THRESHOLD = 0.25;

  const cellFX = (canvasX - baseX) / cell;
  const cellFY = (canvasY - baseY) / cell; // canvas y grows downward

  const cx    = Math.floor(cellFX);
  const rawCY = Math.floor(cellFY);
  const cy    = size - 1 - rawCY; // maze y: 0 = bottom row

  if (cx < 0 || cx >= size || cy < 0 || cy >= size) return null;

  const fx = cellFX - cx;          // 0..1 in cell, 0 = W edge, 1 = E edge
  const fy = 1 - (cellFY - rawCY); // 0..1 in cell, 0 = S edge, 1 = N edge

  const candidates = [];
  if (fy >= 1 - THRESHOLD) candidates.push({ dir: N, dist: 1 - fy });
  if (fy <= THRESHOLD)     candidates.push({ dir: S, dist: fy });
  if (fx >= 1 - THRESHOLD) candidates.push({ dir: E, dist: 1 - fx });
  if (fx <= THRESHOLD)     candidates.push({ dir: W, dist: fx });

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => a.dist - b.dist);
  const { dir } = candidates[0];

  // Reject outer perimeter walls (adjacent cell would be out of bounds)
  if (dir === N && cy === size - 1) return null;
  if (dir === S && cy === 0)        return null;
  if (dir === E && cx === size - 1) return null;
  if (dir === W && cx === 0)        return null;

  return { x: cx, y: cy, dir };
}
