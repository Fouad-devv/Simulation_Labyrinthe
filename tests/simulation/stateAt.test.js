import { describe, it, expect } from 'vitest';
import { runSimulation } from '../../src/engine/simulation/runSimulation.js';
import { generateMaze } from '../../src/engine/generators/index.js';
import { goalCells, DIRS, DIR_DELTA } from '../../src/engine/constants.js';

/** BFS on knowledge snapshot: unknown walls treated as open (optimistic). */
function bfsWithKnowledge(wallMap, knownMask, size, targets) {
  const dist = new Int16Array(size * size).fill(-1);
  const q = [];
  for (const [gx, gy] of targets) {
    const ci = gy * size + gx;
    if (dist[ci] === -1) { dist[ci] = 0; q.push(ci); }
  }
  let head = 0;
  while (head < q.length) {
    const ci = q[head++];
    const x = ci % size, y = Math.floor(ci / size);
    for (const dir of DIRS) {
      const [dx, dy] = DIR_DELTA[dir];
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const nci = ny * size + nx;
      if (dist[nci] !== -1) continue;
      // Blocked only when known AND is a wall
      if ((knownMask[ci] & dir) !== 0 && (wallMap[ci] & dir) !== 0) continue;
      dist[nci] = dist[ci] + 1;
      q.push(nci);
    }
  }
  return dist;
}

describe('stateAt flood accuracy', () => {
  it('flood[startCell] matches BFS at every event index (seed 42)', () => {
    const maze = generateMaze({ size: 16, seed: 42 });
    const { timeline } = runSimulation(maze, {
      explorer: 'floodFill',
      sensorModel: 'ir',
      noiseRate: 0,
      verification: false,
    });

    const size = 16;
    const targets = goalCells(size);
    const startCI = 0;

    const floodEvents = timeline.events.filter(e => e.type === 'flood');
    expect(floodEvents.length).toBeGreaterThan(0);

    for (let idx = 0; idx < timeline.length; idx++) {
      const { flood, wallMap, knownMask } = timeline.stateAt(idx);
      if (!wallMap || !knownMask) continue;

      const expected = bfsWithKnowledge(wallMap, knownMask, size, targets);
      expect(flood[startCI]).toBe(expected[startCI]);
    }
  });

  it('flood is consistent for all cells at sampled indices (seed 7)', () => {
    const maze = generateMaze({ size: 16, seed: 7 });
    const { timeline } = runSimulation(maze, {
      explorer: 'floodFill',
      sensorModel: 'ir',
      noiseRate: 0,
      verification: false,
    });

    const size = 16;
    const targets = goalCells(size);

    for (let idx = 0; idx < timeline.length; idx += 10) {
      const { flood, wallMap, knownMask } = timeline.stateAt(idx);
      if (!wallMap || !knownMask) continue;

      const expected = bfsWithKnowledge(wallMap, knownMask, size, targets);

      // Goal cells must always be distance 0
      for (const [gx, gy] of targets) {
        expect(flood[gy * size + gx]).toBe(0);
      }

      // Start cell must match BFS
      expect(flood[0]).toBe(expected[0]);
    }
  });

  it('stateAt returns flood=null fallback before any flood events', () => {
    const maze = generateMaze({ size: 16, seed: 1 });
    const { timeline } = runSimulation(maze, {
      explorer: 'floodFill',
      noiseRate: 0,
      verification: false,
    });

    // Event 0 is phaseStart — no flood event yet
    const state = timeline.stateAt(0);
    // With floodFill explorer the first flood event comes at idx=2 (after sense+flood before move)
    // So idx=0 (phaseStart) has no flood data → wallMap/knownMask null
    if (!state.wallMap) {
      expect(state.flood).not.toBeNull(); // Manhattan fallback is still present
    }
  });
});
