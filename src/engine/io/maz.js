import { Maze } from '../maze.js';

/**
 * Parse classic .maz binary format: 256 bytes, one byte per cell.
 * Column order, bottom-left origin.
 * Bit mapping: N=0x01, E=0x02, S=0x04, W=0x08
 * @param {ArrayBuffer} buffer
 * @returns {Maze}
 */
export function mazeFromMaz(buffer) {
  const data = new Uint8Array(buffer);
  const size = 16; // .maz is always 16×16
  if (data.length < size * size) throw new Error('Fichier .maz trop court');
  const maze = new Maze(size);
  // .maz is column-major: data[x * size + y] for cell (x, y)
  for (let x = 0; x < size; x++) {
    for (let y = 0; y < size; y++) {
      maze.walls[y * size + x] = data[x * size + y];
    }
  }
  return maze;
}

/**
 * Serialize a 16×16 maze to .maz binary format.
 * @param {Maze} maze
 * @returns {Uint8Array}
 */
export function mazeToMaz(maze) {
  if (maze.size !== 16) throw new Error('.maz ne supporte que 16×16');
  const size = maze.size;
  const data = new Uint8Array(size * size);
  for (let x = 0; x < size; x++) {
    for (let y = 0; y < size; y++) {
      data[x * size + y] = maze.walls[y * size + x];
    }
  }
  return data;
}
