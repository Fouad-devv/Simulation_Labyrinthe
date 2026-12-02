import { Maze } from '../maze.js';
import { goalCells } from '../constants.js';

/**
 * Serialize a maze to the native JSON format.
 * @param {Maze} maze
 * @param {object} [meta]
 * @returns {object}
 */
export function mazeToJSON(maze, meta = {}) {
  return {
    format: 'micromouse-lab',
    version: 1,
    size: maze.size,
    walls: Array.from(maze.walls),
    start: [0, 0],
    goal: goalCells(maze.size),
    meta,
  };
}

/**
 * Deserialize a maze from the native JSON format.
 * @param {object} data
 * @returns {Maze}
 */
export function mazeFromJSON(data) {
  if (data.format !== 'micromouse-lab') throw new Error('Format JSON invalide');
  const maze = new Maze(data.size);
  maze.walls.set(data.walls);
  return maze;
}
