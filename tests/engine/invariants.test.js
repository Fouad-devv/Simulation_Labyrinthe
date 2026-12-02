import { describe, it, expect } from 'vitest';
import { generateMaze } from '../../src/engine/generators/index.js';
import { runSimulation } from '../../src/engine/simulation/runSimulation.js';

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);
const comp = (seed) => generateMaze({ size: 16, seed, loops: 6, antiFollower: true });
const phase = (r, re) => r.results.phases.find((p) => re.test(p.name));
const isGoal = (x, y) => x >= 7 && x <= 8 && y >= 7 && y <= 8;
const CELL = 0.18;

describe('Maze generation', () => {
  it('BUG-07: wall followers never reach the goal on competition mazes', () => {
    for (const seed of SEEDS) {
      const m = comp(seed);
      for (const explorer of ['wallLeft', 'wallRight']) {
        const r = runSimulation(m, { explorer, verification: false });
        expect(r.results.phases[0].success, `seed ${seed} ${explorer}`).toBe(false);
      }
    }
  });
});

describe('Simulation invariants (Flood Fill + A*)', () => {
  it('BUG-08: always succeeds and proves the optimal path', () => {
    for (const seed of SEEDS) {
      const r = runSimulation(comp(seed), {});
      expect(r.results.success, `seed ${seed}`).toBe(true);
      expect(r.results.optimalPathProved, `seed ${seed}`).toBe(true);
    }
  });

  it('BUG-03: sum of phase times === timeline duration', () => {
    for (const seed of SEEDS) {
      const r = runSimulation(comp(seed), {});
      const sum = r.results.phases.reduce((s, p) => s + (p.time ?? 0), 0);
      expect(Math.abs(sum - r.timeline.currentSimTime), `seed ${seed}`).toBeLessThan(1e-6);
    }
  });

  it('BUG-03: speed-run phase time === sum of runSegment times', () => {
    for (const seed of SEEDS) {
      const r = runSimulation(comp(seed), {});
      const segs = r.timeline.events.filter((e) => e.type === 'runSegment');
      const sum = segs.reduce((s, e) => s + e.data.time, 0);
      expect(Math.abs(sum - phase(r, /Course/).time), `seed ${seed}`).toBeLessThan(1e-6);
    }
  });

  it('BUG-03: weighted A* run is never slower than BFS run (same motion model)', () => {
    for (const seed of SEEDS) {
      const m = comp(seed);
      const a = phase(runSimulation(m, { planner: 'astar' }), /Course/).time;
      const b = phase(runSimulation(m, { planner: 'bfs' }), /Course/).time;
      expect(a, `seed ${seed}`).toBeLessThanOrEqual(b + 1e-6);
    }
  });

  it('BUG-03: speed changes respect the acceleration limit', () => {
    const r = runSimulation(comp(42), { preset: 'prototype' });
    for (const e of r.timeline.events.filter((e) => e.type === 'runSegment')) {
      const { v0, v1, dist } = e.data;
      // v1² ≤ v0² + 2·a·d with a = 3 m/s² (prototype run acceleration), small tolerance
      expect(Math.abs(v1 * v1 - v0 * v0)).toBeLessThanOrEqual(2 * 3 * dist + 1e-6);
    }
  });

  it('BUG-01 / NEW-03: consecutive moves are exactly one cell apart', () => {
    for (const seed of SEEDS) {
      const mv = runSimulation(comp(seed), {}).timeline.events.filter((e) => e.type === 'move');
      for (let i = 1; i < mv.length; i++) {
        const a = mv[i - 1].data, b = mv[i].data;
        expect(Math.abs(a.x - b.x) + Math.abs(a.y - b.y), `seed ${seed} move ${i}`).toBe(1);
      }
    }
  });

  it('BUG-05: distance = moves × 0.18 m for every driving phase', () => {
    const r = runSimulation(comp(42), {});
    const mv = r.timeline.events.filter((e) => e.type === 'move');
    for (const [name, key] of [['Exploration', 'explore'], ['Retour', 'return'], ['Vérification', 'verify']]) {
      const n = mv.filter((e) => e.data.phase === key).length;
      const p = phase(r, new RegExp(name));
      expect(p.distance, name).toBeCloseTo(n * CELL, 6);
    }
    expect(phase(r, /Course/).distance).toBeCloseTo(r.results.pathLength * CELL, 6);
  });

  it('BUG-02: the speed run ends inside the goal', () => {
    for (const seed of SEEDS) {
      const r = runSimulation(comp(seed), {});
      const segs = r.timeline.events.filter((e) => e.type === 'runSegment');
      const last = segs[segs.length - 1].data;
      expect(isGoal(last.x2, last.y2), `seed ${seed}`).toBe(true);
      const st = r.timeline.stateAt(r.timeline.events.length - 1);
      expect(isGoal(st.robot.x, st.robot.y), `seed ${seed}`).toBe(true);
    }
  });

  it('BUG-06: the robot map starts almost empty and grows', () => {
    const r = runSimulation(comp(42), {});
    const s1 = r.timeline.stateAt(1);
    const knownCount = (s) => s.known.reduce((a, b) => a + (b ? 1 : 0), 0);
    expect(knownCount(s1)).toBeLessThan(40); // perimeter cells + 1–2 sensed cells
    const sEnd = r.timeline.stateAt(r.timeline.events.length - 1);
    expect(knownCount(sEnd)).toBeGreaterThan(knownCount(s1) + 30);
    expect(s1.flood.some((v) => v > 0)).toBe(true); // flood values available for drawing
  });
});
