import { DIRS, DIR_DELTA } from '../constants.js';
import { MinHeap } from './heap.js';

/**
 * Weighted A* with heading-aware turn costs.
 * Heuristic: Manhattan distance to nearest goal cell (admissible).
 * @param {import('../robot/knowledge.js').RobotKnowledge|import('../maze.js').Maze} map
 * @param {number} sx @param {number} sy @param {number} startHeading
 * @param {number[][]} targets
 * @param {number} [turnPenalty=0.8]
 * @param {number} [weight=1.0]
 * @param {{ expanded: number[] }} [trace]
 * @returns {{ path: [number,number][], headings: number[], cost: number, expanded: number } | null}
 */
export function astar(map, sx, sy, startHeading, targets, turnPenalty = 0.8, weight = 1.0, trace = null) {
  const { size } = map;
  const targetSet = new Set(targets.map(([x, y]) => y * size + x));
  const HEADING = [1, 2, 4, 8];
  const hIdx = { 1: 0, 2: 1, 4: 2, 8: 3 };

  function heuristic(cellIdx) {
    const cx = cellIdx % size, cy = Math.floor(cellIdx / size);
    let min = Infinity;
    for (const [gx, gy] of targets) {
      min = Math.min(min, Math.abs(cx - gx) + Math.abs(cy - gy));
    }
    return min;
  }

  const numStates = size * size * 4;
  const gDist = new Float64Array(numStates).fill(Infinity);
  const prev = new Int32Array(numStates).fill(-1);
  const closed = new Set();

  const startState = (sy * size + sx) * 4 + hIdx[startHeading];
  gDist[startState] = 0;
  const heap = new MinHeap();
  heap.push({ cost: heuristic(sy * size + sx) * weight, state: startState });
  let expandedCount = 0;

  while (heap.size > 0) {
    const { state } = heap.pop();
    if (closed.has(state)) continue;
    closed.add(state);
    expandedCount++;
    if (trace) trace.expanded.push(state);

    const cellIdx = Math.floor(state / 4);
    const hI = state % 4;
    const heading = HEADING[hI];
    const cx = cellIdx % size, cy = Math.floor(cellIdx / size);

    if (targetSet.has(cellIdx)) {
      return _reconstruct(state, size, prev, hIdx, HEADING, gDist[state], expandedCount);
    }

    for (const dir of DIRS) {
      const [dx, dy] = DIR_DELTA[dir];
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const hasWall = typeof map.isWall === 'function'
        ? map.isWall(cx, cy, dir)
        : map.hasWall(cx, cy, dir);
      if (hasWall) continue;

      let turnCost = 0;
      if (dir !== heading) {
        const isUTurn = (dir === 1 && heading === 4) || (dir === 4 && heading === 1) ||
                        (dir === 2 && heading === 8) || (dir === 8 && heading === 2);
        turnCost = isUTurn ? turnPenalty * 2 : turnPenalty;
      }

      const newG = gDist[state] + 1 + turnCost;
      const nIdx = (ny * size + nx) * 4 + hIdx[dir];
      if (newG < gDist[nIdx]) {
        gDist[nIdx] = newG;
        prev[nIdx] = state;
        const f = newG + heuristic(ny * size + nx) * weight;
        heap.push({ cost: f, state: nIdx });
      }
    }
  }
  return null;
}

function _reconstruct(finalState, size, prev, hIdx, HEADING, cost, expanded) {
  const path = [];
  const headings = [];
  let s = finalState;
  while (s !== -1) {
    const cellIdx = Math.floor(s / 4);
    path.unshift([cellIdx % size, Math.floor(cellIdx / size)]);
    headings.unshift(HEADING[s % 4]);
    s = prev[s];
  }
  return { path, headings, cost, expanded };
}
