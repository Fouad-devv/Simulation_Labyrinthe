import { Maze } from '../maze.js';
import { DIRS, DIR_DELTA } from '../constants.js';
import { shuffle } from '../rng.js';

/**
 * Recursive backtracker (depth-first) maze generator.
 * @param {number} size
 * @param {() => number} rng
 * @returns {Maze} fully walled maze with a perfect spanning tree carved out
 */
export function generateBacktracker(size, rng) {
  const maze = new Maze(size);
  // Start fully walled (default). Carve passages.
  const visited = new Uint8Array(size * size);
  const stack = [[0, 0]];
  visited[0] = 1;

  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const dirs = shuffle([...DIRS], rng);
    let moved = false;
    for (const dir of dirs) {
      const [dx, dy] = DIR_DELTA[dir];
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      if (visited[ny * size + nx]) continue;
      maze.removeWall(x, y, dir);
      visited[ny * size + nx] = 1;
      stack.push([nx, ny]);
      moved = true;
      break;
    }
    if (!moved) stack.pop();
  }

  return maze;
}
