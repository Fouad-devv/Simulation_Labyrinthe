import { Maze } from '../maze.js';
import { DIRS, DIR_DELTA } from '../constants.js';
import { randInt } from '../rng.js';

/**
 * Randomised Prim's algorithm maze generator.
 * @param {number} size
 * @param {() => number} rng
 * @returns {Maze}
 */
export function generatePrim(size, rng) {
  const maze = new Maze(size);
  const visited = new Uint8Array(size * size);
  const frontier = []; // { x, y, dir, fx, fy } — wall to a visited cell

  function addFrontiers(x, y) {
    for (const dir of DIRS) {
      const [dx, dy] = DIR_DELTA[dir];
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      if (!visited[ny * size + nx]) {
        frontier.push({ x: nx, y: ny, dir, fx: x, fy: y });
      }
    }
  }

  visited[0] = 1;
  addFrontiers(0, 0);

  while (frontier.length) {
    const idx = randInt(rng, frontier.length);
    const { x, y, dir, fx, fy } = frontier[idx];
    frontier.splice(idx, 1);
    if (visited[y * size + x]) continue;
    visited[y * size + x] = 1;
    maze.removeWall(fx, fy, dir);
    addFrontiers(x, y);
  }
  return maze;
}
