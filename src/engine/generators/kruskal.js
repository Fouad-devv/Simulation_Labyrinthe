import { Maze } from '../maze.js';
import { DIRS, DIR_DELTA } from '../constants.js';
import { shuffle } from '../rng.js';

/**
 * Randomised Kruskal's algorithm maze generator.
 * @param {number} size
 * @param {() => number} rng
 * @returns {Maze}
 */
export function generateKruskal(size, rng) {
  const maze = new Maze(size);
  const parent = Array.from({ length: size * size }, (_, i) => i);
  const rank = new Uint8Array(size * size);

  function find(a) {
    while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; }
    return a;
  }
  function union(a, b) {
    a = find(a); b = find(b);
    if (a === b) return false;
    if (rank[a] < rank[b]) [a, b] = [b, a];
    parent[b] = a;
    if (rank[a] === rank[b]) rank[a]++;
    return true;
  }

  // Build edge list (each interior wall once)
  const edges = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (x + 1 < size) edges.push([x, y, DIRS[1]]); // E
      if (y + 1 < size) edges.push([x, y, DIRS[0]]); // N
    }
  }
  shuffle(edges, rng);
  for (const [x, y, dir] of edges) {
    const [dx, dy] = DIR_DELTA[dir];
    const nx = x + dx, ny = y + dy;
    if (union(y * size + x, ny * size + nx)) {
      maze.removeWall(x, y, dir);
    }
  }
  return maze;
}
