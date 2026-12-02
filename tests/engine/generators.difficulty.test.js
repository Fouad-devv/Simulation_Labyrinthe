import { describe, it, expect } from 'vitest';
import { generateMaze, computeDifficulty } from '../../src/engine/generators/index.js';
import { goalCells } from '../../src/engine/constants.js';
import { bfs } from '../../src/engine/planners/bfs.js';
import { RobotKnowledge } from '../../src/engine/robot/knowledge.js';
import { runFloodFill } from '../../src/engine/explorers/floodFill.js';

const ALGORITHMS = ['backtracker', 'prim', 'kruskal', 'division'];
const SEEDS = Array.from({ length: 30 }, (_, i) => i + 1);

// ─── Validity ────────────────────────────────────────────────────────────────

describe('Generator validity — all algorithms × 30 seeds', () => {
  for (const algorithm of ALGORITHMS) {
    it(`${algorithm}: 30 seeds produce valid, fully-connected mazes (size 8, loops 0)`, () => {
      for (const seed of SEEDS) {
        const maze = generateMaze({ algorithm, size: 8, seed, loops: 0 });

        // Start cell: E, S, W walls present; N open
        const sw = maze.walls[0];
        expect(sw & 2, `${algorithm} seed ${seed}: E wall missing`).toBeTruthy();
        expect(sw & 4, `${algorithm} seed ${seed}: S wall missing`).toBeTruthy();
        expect(sw & 8, `${algorithm} seed ${seed}: W wall missing`).toBeTruthy();
        expect(sw & 1, `${algorithm} seed ${seed}: N should be open`).toBeFalsy();

        // All 64 cells reachable
        const goals = goalCells(8);
        const dist = maze.floodFill(goals);
        for (let i = 0; i < 64; i++) {
          expect(dist[i], `${algorithm} seed ${seed}: cell ${i} unreachable`).not.toBe(-1);
        }

        // Perfect spanning tree: 63 open passages for 8×8
        let open = 0;
        for (let y = 0; y < 8; y++) {
          for (let x = 0; x < 8; x++) {
            if (x + 1 < 8 && !maze.hasWall(x, y, 2)) open++;
            if (y + 1 < 8 && !maze.hasWall(x, y, 1)) open++;
          }
        }
        expect(open, `${algorithm} seed ${seed}: expected 63 open passages, got ${open}`).toBe(63);
      }
    });
  }
});

// ─── Steps never below optimal ───────────────────────────────────────────────

describe('Explorer steps never below BFS-optimal — all algorithms × 30 seeds', () => {
  for (const algorithm of ALGORITHMS) {
    it(`${algorithm}: flood-fill steps ≥ optimal`, () => {
      for (const seed of SEEDS) {
        const maze = generateMaze({ algorithm, size: 8, seed, loops: 0 });
        const goals = goalCells(8);
        const knowledge = new RobotKnowledge(8);
        const steps = runFloodFill(maze, knowledge, goals, 'ir');
        const opt = bfs(maze, 0, 0, goals, null);
        if (opt?.cost != null) {
          expect(
            steps.length,
            `${algorithm} seed ${seed}: steps (${steps.length}) < optimal (${opt.cost + 1})`
          ).toBeGreaterThanOrEqual(opt.cost + 1);
        }
      }
    });
  }
});

// ─── Difficulty selection ────────────────────────────────────────────────────

describe('Difficulty: moyen — ratio in [1.3, 2.0]', () => {
  it('kruskal × 10 seeds: at least 8/10 produce ratio in [1.3, 2.0] (size 8, loops 2)', () => {
    const goals = goalCells(8);
    let inRange = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const maze = generateMaze({ algorithm: 'kruskal', size: 8, seed, loops: 2, difficulty: 'moyen' });
      const diff = computeDifficulty(maze, goals);
      if (diff.reached && diff.ratio >= 1.3 && diff.ratio <= 2.0) inRange++;
    }
    expect(inRange, 'at least 8/10 seeds should land in Moyen range').toBeGreaterThanOrEqual(8);
  });
});

describe('Difficulty: difficile — ratio > 2.0', () => {
  it('kruskal × 10 seeds: at least 8/10 produce ratio > 2.0 (size 8, loops 2)', () => {
    const goals = goalCells(8);
    let above = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const maze = generateMaze({ algorithm: 'kruskal', size: 8, seed, loops: 2, difficulty: 'difficile' });
      const diff = computeDifficulty(maze, goals);
      if (diff.reached && diff.ratio > 2.0) above++;
    }
    expect(above, 'at least 8/10 seeds should have ratio > 2.0').toBeGreaterThanOrEqual(8);
  });
});

describe('Difficulty: facile — ratio < 1.15', () => {
  it('kruskal × 10 seeds: at least 8/10 produce ratio < 1.15 (size 8, loops 2)', () => {
    const goals = goalCells(8);
    let below = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const maze = generateMaze({ algorithm: 'kruskal', size: 8, seed, loops: 2, difficulty: 'facile' });
      const diff = computeDifficulty(maze, goals);
      if (diff.reached && diff.ratio < 1.15) below++;
    }
    expect(below, 'at least 8/10 seeds should have ratio < 1.15').toBeGreaterThanOrEqual(8);
  });
});
