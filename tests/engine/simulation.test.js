import { describe, it, expect } from 'vitest';
import { generateMaze } from '../../src/engine/generators/index.js';
import { runSimulation } from '../../src/engine/simulation/runSimulation.js';
import { goalCells } from '../../src/engine/constants.js';
import { computeExploreTimings, computeExploreTime, PRESETS } from '../../src/engine/motion/profile.js';
import { RobotKnowledge } from '../../src/engine/robot/knowledge.js';
import { runFloodFill } from '../../src/engine/explorers/floodFill.js';

const DEFAULT_OPTIONS = {
  explorer: 'floodFill',
  planner: 'astar',
  sensorModel: 'ir',
  tofRange: 1,
  noiseRate: 0,
  preset: 'prototype',
  turnPenalty: 0.8,
  verification: false,
};

// BUG-01 regression: return phase must start from goal, not from (0,0)
describe('BUG-01: Return phase pose chaining', () => {
  it('phase 2 first step is at the goal cell, not (0,0)', () => {
    // Use explicit options to pin the maze used in the original bug report
    const maze = generateMaze({ seed: 42, algorithm: 'backtracker', loops: 0 });
    const targets = goalCells(16);
    const goalSet = new Set(targets.map(([x, y]) => y * 16 + x));
    const { timeline } = runSimulation(maze, DEFAULT_OPTIONS);

    // Find the first 'move' event after the phase 2 phaseStart
    const events = timeline.events;
    let inPhase2 = false;
    let firstPhase2Move = null;
    for (const ev of events) {
      if (ev.type === 'phaseStart' && ev.data?.phase === 2) { inPhase2 = true; continue; }
      if (ev.type === 'phaseStart' && ev.data?.phase !== 2) { inPhase2 = false; }
      if (inPhase2 && ev.type === 'move' && firstPhase2Move === null) {
        firstPhase2Move = ev;
        break;
      }
    }

    expect(firstPhase2Move).not.toBeNull();
    const idx = firstPhase2Move.data.y * 16 + firstPhase2Move.data.x;
    // The first move in phase 2 must start at the goal (not at 0,0)
    expect(goalSet.has(idx)).toBe(true);
  });

  it('explorer starts from provided startPose', () => {
    const maze = generateMaze({ seed: 42, algorithm: 'backtracker', loops: 0 });
    const targets = goalCells(16);
    const knowledge = new RobotKnowledge(16);
    const startPose = { x: 7, y: 7, heading: 1 };
    const steps = runFloodFill(maze, knowledge, targets, 'ir', 1, 0, null, startPose);
    // First step must be at startPose
    expect(steps[0].x).toBe(7);
    expect(steps[0].y).toBe(7);
  });
});

// BUG-04 regression: per-step timing sum must equal computeExploreTime total
describe('BUG-04: Physical per-step explore timing', () => {
  it('computeExploreTimings sum equals computeExploreTime', () => {
    const maze = generateMaze({ seed: 42, algorithm: 'backtracker', loops: 0 });
    const targets = goalCells(16);
    const knowledge = new RobotKnowledge(16);
    const steps = runFloodFill(maze, knowledge, targets);
    const preset = PRESETS.prototype;

    const total = computeExploreTime(steps, preset);
    const timings = computeExploreTimings(steps, preset);
    const sum = timings.reduce((a, b) => a + b, 0);

    expect(Math.abs(total - sum)).toBeLessThan(1e-9);
    expect(timings.length).toBe(steps.length);
  });

  it('timings[0] is always 0 (start is instant)', () => {
    const maze = generateMaze({ seed: 7, algorithm: 'backtracker', loops: 0 });
    const targets = goalCells(16);
    const knowledge = new RobotKnowledge(16);
    const steps = runFloodFill(maze, knowledge, targets);
    const timings = computeExploreTimings(steps, PRESETS.prototype);
    expect(timings[0]).toBe(0);
  });

  it('each timing is non-negative', () => {
    const maze = generateMaze({ seed: 13, algorithm: 'backtracker', loops: 0 });
    const targets = goalCells(16);
    const knowledge = new RobotKnowledge(16);
    const steps = runFloodFill(maze, knowledge, targets);
    const timings = computeExploreTimings(steps, PRESETS.competition);
    expect(timings.every((t) => t >= 0)).toBe(true);
  });
});

// BUG-10 regression: plan expand events must have nonzero sim-time delta
describe('BUG-10: Plan expand events have nonzero simTime', () => {
  it('planExpand events span > 0 simTime total', () => {
    const maze = generateMaze({ seed: 42, algorithm: 'backtracker', loops: 0 });
    const { timeline } = runSimulation(maze, DEFAULT_OPTIONS);
    const expandEvents = timeline.events.filter((e) => e.type === 'planExpand');
    if (expandEvents.length === 0) return; // no events = no problem

    const totalDelta = expandEvents.reduce((s, e) => s + (e.simTime - (s === 0 ? e.simTime : 0)), 0);
    // Check that at least some events have nonzero dt (not all bunched at same simTime)
    const times = expandEvents.map((e) => e.simTime);
    const unique = new Set(times.map((t) => t.toFixed(6)));
    expect(unique.size).toBeGreaterThan(1);
  });
});

// Full simulation smoke test: all phases complete successfully
describe('Full simulation', () => {
  it('succeeds on 20 seeds with floodFill + astar', () => {
    for (let seed = 0; seed < 20; seed++) {
      const maze = generateMaze({ seed });
      const { results } = runSimulation(maze, DEFAULT_OPTIONS);
      expect(results.success).toBe(true);
    }
  });
});
