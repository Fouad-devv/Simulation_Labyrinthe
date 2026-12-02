import { Maze } from '../maze.js';
import { N, E } from '../constants.js';
import { randInt } from '../rng.js';

/**
 * Recursive division maze generator.
 * @param {number} size
 * @param {() => number} rng
 * @returns {Maze}
 */
export function generateDivision(size, rng) {
  const maze = new Maze(size);
  // Start fully open (remove all interior walls)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (x + 1 < size) maze.removeWall(x, y, E);
      if (y + 1 < size) maze.removeWall(x, y, N);
    }
  }

  divide(maze, 0, 0, size, size, rng);
  return maze;
}

function divide(maze, x, y, w, h, rng) {
  if (w <= 1 || h <= 1) return;

  const horizontal = w < h ? true : w > h ? false : rng() < 0.5;

  if (horizontal) {
    // Add horizontal wall at some row wy (between y and y+h-1)
    const wy = y + randInt(rng, h - 1); // row where top of cell = wy, wall is on N side
    // Passage at random column
    const px = x + randInt(rng, w);
    for (let cx = x; cx < x + w; cx++) {
      if (cx !== px) maze.addWall(cx, wy, N);
    }
    divide(maze, x, y, w, wy - y + 1, rng);
    divide(maze, x, wy + 1, w, y + h - wy - 1, rng);
  } else {
    // Vertical wall at some col wx
    const wx = x + randInt(rng, w - 1);
    const py = y + randInt(rng, h);
    for (let cy = y; cy < y + h; cy++) {
      if (cy !== py) maze.addWall(wx, cy, E);
    }
    divide(maze, x, y, wx - x + 1, h, rng);
    divide(maze, wx + 1, y, x + w - wx - 1, h, rng);
  }
}
