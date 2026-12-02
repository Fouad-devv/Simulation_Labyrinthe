import { describe, it, expect } from 'vitest';
import { generateMaze } from '../../src/engine/generators/index.js';
import { runSimulation } from '../../src/engine/simulation/runSimulation.js';
import { goalCells } from '../../src/engine/constants.js';
import { bfs } from '../../src/engine/planners/bfs.js';

const GOALS_8 = goalCells(8);

const SIM_OPTIONS = {
  explorer: 'floodFill',
  planner: 'bfs',
  sensorModel: 'ir',
  tofRange: 1,
  noiseRate: 0,
  preset: 'prototype',
  turnPenalty: 0,
  verification: true,
  verificationMaxTrips: 200,
};

// 10 seeds × 3 difficulties = 30 test cases
const TEST_CASES = [
  ...Array.from({ length: 10 }, (_, i) => ({ seed: i + 1, difficulty: 'facile' })),
  ...Array.from({ length: 10 }, (_, i) => ({ seed: i + 1, difficulty: 'moyen' })),
  ...Array.from({ length: 10 }, (_, i) => ({ seed: i + 1, difficulty: 'difficile' })),
];

function runCase({ seed, difficulty }) {
  const maze = generateMaze({ algorithm: 'kruskal', size: 8, seed, loops: 2, difficulty });
  const { results } = runSimulation(maze, SIM_OPTIONS);
  return { maze, results };
}

function dirBetween([x1, y1], [x2, y2]) {
  if (x2 > x1) return 2; // E
  if (x2 < x1) return 8; // W
  if (y2 > y1) return 1; // N
  return 4; // S
}

// ─── Test 1: speed-run path never crosses a real wall ────────────────────────

describe('Speed-run path: no real wall crossings', () => {
  it('30 seeds × 3 difficulties: speedRunPath never crosses a real wall', () => {
    for (const tc of TEST_CASES) {
      const { maze, results } = runCase(tc);
      const path = results.speedRunPath;
      expect(path, `${tc.difficulty} seed=${tc.seed}: speedRunPath missing`).toBeTruthy();
      expect(path.length, `${tc.difficulty} seed=${tc.seed}: path too short`).toBeGreaterThan(1);
      for (let i = 0; i < path.length - 1; i++) {
        const dir = dirBetween(path[i], path[i + 1]);
        const [cx, cy] = path[i];
        expect(
          maze.hasWall(cx, cy, dir),
          `${tc.difficulty} seed=${tc.seed}: step ${i} (${cx},${cy})->(${path[i+1]}) crosses real wall`
        ).toBe(false);
      }
    }
  });
});

// ─── Test 2: every edge of the speed-run path was sensed ─────────────────────

describe('Speed-run path: every edge sensed', () => {
  it('30 seeds × 3 difficulties: every edge of speedRunPath is in knownMask', () => {
    for (const tc of TEST_CASES) {
      const { results } = runCase(tc);
      const { speedRunPath: path, knowledgeSnapshot: ks } = results;
      expect(path, `${tc.difficulty} seed=${tc.seed}: speedRunPath missing`).toBeTruthy();
      expect(ks, `${tc.difficulty} seed=${tc.seed}: knowledgeSnapshot missing`).toBeTruthy();
      for (let i = 0; i < path.length - 1; i++) {
        const dir = dirBetween(path[i], path[i + 1]);
        const [cx, cy] = path[i];
        const ci = cy * ks.size + cx;
        expect(
          (ks.knownMask[ci] & dir) !== 0,
          `${tc.difficulty} seed=${tc.seed}: step ${i} edge (${cx},${cy})->dir ${dir} not in knownMask`
        ).toBe(true);
      }
    }
  });
});

// ─── Test 3: speed-run path ends in a goal cell ───────────────────────────────

describe('Speed-run path: ends in goal cell', () => {
  it('30 seeds × 3 difficulties: last cell of speedRunPath is a goal', () => {
    const goalSet = new Set(GOALS_8.map(([gx, gy]) => gy * 8 + gx));
    for (const tc of TEST_CASES) {
      const { results } = runCase(tc);
      const path = results.speedRunPath;
      expect(path, `${tc.difficulty} seed=${tc.seed}: speedRunPath missing`).toBeTruthy();
      const [lx, ly] = path[path.length - 1];
      expect(
        goalSet.has(ly * 8 + lx),
        `${tc.difficulty} seed=${tc.seed}: last cell (${lx},${ly}) is not a goal`
      ).toBe(true);
    }
  });
});

// ─── Test 4: speed-run path is optimal when proved ───────────────────────────

describe('Speed-run path: optimal when optimalPathProved', () => {
  it('30 seeds × 3 difficulties: speedRunPath.length-1 == BFS cost on real maze when proved', () => {
    for (const tc of TEST_CASES) {
      const { maze, results } = runCase(tc);
      if (!results.optimalPathProved) continue;
      const optimal = bfs(maze, 0, 0, GOALS_8, null);
      expect(optimal, `${tc.difficulty} seed=${tc.seed}: BFS on real maze returned null`).toBeTruthy();
      expect(
        results.speedRunPath.length - 1,
        `${tc.difficulty} seed=${tc.seed}: proved optimal but path length ${results.speedRunPath.length - 1} != BFS cost ${optimal.cost}`
      ).toBe(optimal.cost);
    }
  });
});
