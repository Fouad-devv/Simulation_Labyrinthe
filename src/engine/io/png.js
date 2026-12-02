import { N, E, S, W, goalCells } from '../constants.js';

const WALL_FRAC = 0.08;
const POST_FRAC = 0.10;

/**
 * Export maze as PNG data URL using an offscreen canvas.
 * @param {import('../maze.js').Maze} maze
 * @param {number} [size=400] - canvas size in pixels (square)
 * @returns {string} data URL
 */
export function mazeToPngDataUrl(maze, size = 400) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const { size: mazeSize } = maze;

  const cell = size / (mazeSize + 1);
  const baseX = cell * 0.5;
  const baseY = cell * 0.5;

  // Background
  ctx.fillStyle = '#070B14';
  ctx.fillRect(0, 0, size, size);

  const wallW = cell * WALL_FRAC;
  const postW = cell * POST_FRAC;
  const goals = goalCells(mazeSize);
  const _goalSet = new Set(goals.map(([gx, gy]) => `${gx},${gy}`));

  // Helper: cell top-left in canvas coords
  function cellTL(cx, cy) {
    return {
      px: baseX + cx * cell,
      py: baseY + (mazeSize - 1 - cy) * cell,
    };
  }

  // Draw goal cells
  for (const [gx, gy] of goals) {
    const { px, py } = cellTL(gx, gy);
    ctx.fillStyle = 'rgba(46,196,182,0.15)';
    ctx.fillRect(px, py, cell, cell);
  }

  // Draw start cell
  {
    const { px, py } = cellTL(0, 0);
    ctx.fillStyle = 'rgba(255,183,3,0.15)';
    ctx.fillRect(px, py, cell, cell);
  }

  // Draw walls
  ctx.strokeStyle = 'transparent';

  for (let cy = 0; cy < mazeSize; cy++) {
    for (let cx = 0; cx < mazeSize; cx++) {
      const { px, py } = cellTL(cx, cy);

      const drawWall = (dir) => {
        ctx.fillStyle = '#E8EEF7';
        if (dir === N) {
          ctx.fillRect(px - wallW / 2, py - wallW / 2, cell + wallW, wallW);
        } else if (dir === S) {
          ctx.fillRect(px - wallW / 2, py + cell - wallW / 2, cell + wallW, wallW);
        } else if (dir === E) {
          ctx.fillRect(px + cell - wallW / 2, py - wallW / 2, wallW, cell + wallW);
        } else if (dir === W) {
          ctx.fillRect(px - wallW / 2, py - wallW / 2, wallW, cell + wallW);
        }
      };

      if (maze.hasWall(cx, cy, N)) drawWall(N);
      if (maze.hasWall(cx, cy, S)) drawWall(S);
      if (maze.hasWall(cx, cy, E)) drawWall(E);
      if (maze.hasWall(cx, cy, W)) drawWall(W);
    }
  }

  // Draw posts
  ctx.fillStyle = '#E8EEF7';
  for (let py2 = 0; py2 <= mazeSize; py2++) {
    for (let px2 = 0; px2 <= mazeSize; px2++) {
      const sx = baseX + px2 * cell - postW / 2;
      const sy = baseY + (mazeSize - py2) * cell - postW / 2;
      ctx.fillRect(sx, sy, postW, postW);
    }
  }

  // Label
  ctx.fillStyle = 'rgba(138,155,181,0.7)';
  ctx.font = `${Math.round(cell * 0.4)}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText('S', baseX + cell * 0.5, baseY + (mazeSize - 0.4) * cell);

  return canvas.toDataURL('image/png');
}
