import { DIRS, DIR_DELTA } from '../constants.js';

/**
 * BFS path planner — fewest cells, ignores turns.
 * Works on RobotKnowledge or Maze (both have hasWall / isWall).
 * @param {import('../robot/knowledge.js').RobotKnowledge|import('../maze.js').Maze} map
 * @param {number} sx @param {number} sy - start
 * @param {number[][]} targets - goal cells
 * @param {{ expanded: number[] }} [trace] - optional expansion trace for visualisation
 * @returns {{ path: [number,number][], cost: number, expanded: number } | null}
 */
export function bfs(map, sx, sy, targets, trace = null) {
  const { size } = map;
  const targetSet = new Set(targets.map(([x, y]) => y * size + x));
  const dist = new Int32Array(size * size).fill(-1);
  const prev = new Int32Array(size * size).fill(-1);
  const startIdx = sy * size + sx;
  dist[startIdx] = 0;
  const queue = [startIdx];
  let head = 0;
  let expandedCount = 0;

  while (head < queue.length) {
    const cur = queue[head++];
    expandedCount++;
    if (trace) trace.expanded.push(cur);
    if (targetSet.has(cur)) {
      // Reconstruct path
      const path = [];
      let c = cur;
      while (c !== -1) {
        path.unshift([c % size, Math.floor(c / size)]);
        c = prev[c];
      }
      return { path, cost: dist[cur], expanded: expandedCount };
    }
    const cx = cur % size, cy = Math.floor(cur / size);
    for (const dir of DIRS) {
      const [dx, dy] = DIR_DELTA[dir];
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const nIdx = ny * size + nx;
      if (dist[nIdx] !== -1) continue;
      // Check wall
      const hasWall = typeof map.isWall === 'function'
        ? map.isWall(cx, cy, dir)
        : map.hasWall(cx, cy, dir);
      if (hasWall) continue;
      dist[nIdx] = dist[cur] + 1;
      prev[nIdx] = cur;
      queue.push(nIdx);
    }
  }
  return null;
}
