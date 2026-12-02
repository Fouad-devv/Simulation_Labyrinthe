import { DIRS, DIR_DELTA, OPPOSITE } from '../constants.js';

/**
 * Exhaustive DFS (Trémaux-like) explorer.
 * Marks passages: 0 = unvisited, 1 = visited once, 2 = visited twice (dead end).
 * @param {import('../maze.js').Maze} realMaze
 * @param {import('../robot/knowledge.js').RobotKnowledge} knowledge
 * @param {number[][]} targets
 * @returns {{ steps: object[], success: boolean }}
 */
export function runDFS(realMaze, knowledge, targets, startPose = null) {
  const { size } = knowledge;
  const targetSet = new Set(targets.map(([gx, gy]) => gy * size + gx));
  const mark = new Uint8Array(size * size * 4); // per (cell, dir) edge
  const maxSteps = size * size * 4 * 2;

  let x = startPose?.x ?? 0;
  let y = startPose?.y ?? 0;
  let heading = startPose?.heading ?? 1;
  const steps = [];

  function edgeIdx(cx, cy, dir) {
    const dirIdx = { 1: 0, 2: 1, 4: 2, 8: 3 };
    return (cy * size + cx) * 4 + dirIdx[dir];
  }

  for (let step = 0; step < maxSteps; step++) {
    // Sense all walls
    for (const dir of DIRS) {
      knowledge.sense(x, y, dir, realMaze.hasWall(x, y, dir));
    }
    knowledge.visit(x, y);
    steps.push({ x, y, heading, type: 'move' });

    if (targetSet.has(y * size + x)) return { steps, success: true };

    // Find unvisited passage
    let moved = false;
    for (const dir of [...DIRS].sort((a, _b) => (a === heading ? -1 : 1))) {
      if (knowledge.isWall(x, y, dir)) continue;
      const ei = edgeIdx(x, y, dir);
      if (mark[ei] === 0) {
        mark[ei] = 1;
        const [dx, dy] = DIR_DELTA[dir];
        const nx = x + dx, ny = y + dy;
        mark[edgeIdx(nx, ny, OPPOSITE[dir])] = 1;
        heading = dir; x = nx; y = ny;
        moved = true;
        break;
      }
    }

    if (!moved) {
      // Trémaux: go back on a singly-marked passage
      for (const dir of DIRS) {
        if (knowledge.isWall(x, y, dir)) continue;
        const ei = edgeIdx(x, y, dir);
        if (mark[ei] === 1) {
          mark[ei] = 2;
          const [dx, dy] = DIR_DELTA[dir];
          const nx = x + dx, ny = y + dy;
          mark[edgeIdx(nx, ny, OPPOSITE[dir])] = 2;
          heading = dir; x = nx; y = ny;
          moved = true;
          break;
        }
      }
    }
    if (!moved) break;
  }

  return { steps, success: false };
}
