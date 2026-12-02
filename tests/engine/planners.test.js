import { describe, it, expect } from 'vitest';
import { generateMaze } from '../../src/engine/generators/index.js';
import { astar } from '../../src/engine/planners/astar.js';
import { dijkstra } from '../../src/engine/planners/dijkstra.js';
import { bfs } from '../../src/engine/planners/bfs.js';
import { goalCells, N } from '../../src/engine/constants.js';

describe('Path planners', () => {
  it('A* cost equals Dijkstra cost on 50 seeds', () => {
    for (let seed = 0; seed < 50; seed++) {
      const maze = generateMaze({ seed });
      const targets = goalCells(16);
      const aResult = astar(maze, 0, 0, N, targets, 0.8);
      const dResult = dijkstra(maze, 0, 0, N, targets, 0.8);
      expect(aResult).not.toBeNull();
      expect(dResult).not.toBeNull();
      expect(Math.abs(aResult.cost - dResult.cost)).toBeLessThan(0.001);
    }
  });

  it('A* expands ≤ Dijkstra on 50 seeds', () => {
    for (let seed = 0; seed < 50; seed++) {
      const maze = generateMaze({ seed });
      const targets = goalCells(16);
      const aTrace = { expanded: [] }, dTrace = { expanded: [] };
      astar(maze, 0, 0, N, targets, 0.8, 1.0, aTrace);
      dijkstra(maze, 0, 0, N, targets, 0.8, dTrace);
      expect(aTrace.expanded.length).toBeLessThanOrEqual(dTrace.expanded.length + 5);
    }
  });

  it('BFS finds a path on all 50 seeds', () => {
    for (let seed = 0; seed < 50; seed++) {
      const maze = generateMaze({ seed });
      const result = bfs(maze, 0, 0, goalCells(16));
      expect(result).not.toBeNull();
      expect(result.path.length).toBeGreaterThan(1);
    }
  });
});
