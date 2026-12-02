import { generateMaze } from '../engine/generators/index.js';
import { runSimulation } from '../engine/simulation/runSimulation.js';

let cancelled = false;

self.onmessage = function (e) {
  if (e.data.type === 'cancel') {
    cancelled = true;
    return;
  }

  if (e.data.type !== 'run') return;

  cancelled = false;
  const { n, generatorOptions = {}, simOptions = {} } = e.data.options || {};
  const total = n || 100;

  const results = [];

  function runBatch(start) {
    if (cancelled) {
      self.postMessage({ type: 'cancel' });
      return;
    }

    const end = Math.min(start + 10, total);
    for (let i = start; i < end; i++) {
      const seed = (generatorOptions.seed ?? 1) + i;
      try {
        const maze = generateMaze({
          seed,
          algorithm: generatorOptions.algorithm || 'backtracker',
          size: generatorOptions.size || 16,
          loops: generatorOptions.loops ?? 0,
        });

        const { results: res } = runSimulation(maze, {
          explorer: simOptions.explorer || 'floodFill',
          planner: simOptions.planner || 'astar',
          verification: simOptions.verification ?? false,
        });

        const explorePhase = res.phases?.find((p) => p.phase === 1);
        results.push({
          seed,
          success: res.success,
          totalTime: res.totalSimTime || 0,
          exploredCells: explorePhase?.cells || 0,
          pathLength: res.pathLength || 0,
        });
      } catch {
        results.push({ seed, success: false, totalTime: 0, exploredCells: 0, pathLength: 0 });
      }
    }

    self.postMessage({ type: 'progress', done: end, total });

    if (end >= total) {
      self.postMessage({ type: 'done', results });
    } else {
      setTimeout(() => runBatch(end), 0);
    }
  }

  runBatch(0);
};
