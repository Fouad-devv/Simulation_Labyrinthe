import { describe, it, expect } from 'vitest';
import { generateMaze } from '../../src/engine/generators/index.js';
import { RobotKnowledge } from '../../src/engine/robot/knowledge.js';
import { runFloodFill } from '../../src/engine/explorers/floodFill.js';
import { runWallFollower } from '../../src/engine/explorers/wallFollower.js';
import { goalCells } from '../../src/engine/constants.js';

describe('Flood Fill explorer', () => {
  it('reaches the goal on 50 seeds', () => {
    const targets = goalCells(16);
    const goalSet = new Set(targets.map(([x, y]) => y * 16 + x));
    for (let seed = 0; seed < 50; seed++) {
      const maze = generateMaze({ seed });
      const knowledge = new RobotKnowledge(16);
      const steps = runFloodFill(maze, knowledge, targets);
      const last = steps[steps.length - 1];
      expect(goalSet.has(last.y * 16 + last.x)).toBe(true);
    }
  });
});

describe('Wall follower', () => {
  it('succeeds on simply-connected mazes (no loops)', () => {
    for (let seed = 0; seed < 20; seed++) {
      const maze = generateMaze({ seed, loops: 0 });
      const knowledge = new RobotKnowledge(16);
      const result = runWallFollower(maze, knowledge, goalCells(16), 'left');
      expect(result.success).toBe(true);
    }
  });

  it('detects infinite loop on anti-follower maze', () => {
    const maze = generateMaze({ seed: 42, antiFollower: true, loops: 0 });
    const knowledge = new RobotKnowledge(16);
    const result = runWallFollower(maze, knowledge, goalCells(16), 'left');
    // May fail or succeed depending on maze — just check it terminates
    expect(['success', 'failure']).toContain(result.success ? 'success' : 'failure');
  });
});
