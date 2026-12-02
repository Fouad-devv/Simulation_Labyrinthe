import { Maze } from '../engine/maze.js';
import { runSimulation } from '../engine/simulation/runSimulation.js';

self.onmessage = function (e) {
  const { type, maze: mazePlain, options } = e.data;

  if (type !== 'run') return;

  try {
    // Reconstruct Maze from plain object
    const maze = new Maze(mazePlain.size);
    maze.walls.set(mazePlain.walls);

    const { timeline, results } = runSimulation(maze, options || {});

    // Serialize timeline events (plain objects)
    const serializedTimeline = {
      events: timeline.events.map((ev) => ({
        type: ev.type,
        simTime: ev.simTime,
        dt: ev.dt,
        data: ev.data,
      })),
      currentSimTime: timeline.currentSimTime,
    };

    self.postMessage({ type: 'done', timeline: serializedTimeline, results });
  } catch (err) {
    self.postMessage({ type: 'error', message: err.message });
  }
};
