import { describe, it, expect, beforeEach } from 'vitest';
import { useMazeStore } from '../../src/store/mazeStore.js';
import { useSimulationStore } from '../../src/store/simulationStore.js';
import { usePlaybackStore } from '../../src/store/playbackStore.js';
import { bfs } from '../../src/engine/planners/bfs.js';
import { goalCells } from '../../src/engine/constants.js';

describe('generateNewMaze — random seed each call', () => {
  beforeEach(() => {
    // Ensure fixedSeed is off for all tests in this suite
    useMazeStore.getState().setGeneratorOptions({ fixedSeed: false });
    useSimulationStore.getState().resetSimulation();
    usePlaybackStore.setState({ eventIdx: 0, playing: false });
  });

  it('two successive calls produce different walls and shortest paths', () => {
    useMazeStore.getState().generateNewMaze();
    const maze1 = useMazeStore.getState().maze;
    const walls1 = new Uint8Array(maze1.walls);

    useMazeStore.getState().generateNewMaze();
    const maze2 = useMazeStore.getState().maze;
    const walls2 = new Uint8Array(maze2.walls);

    // Walls must differ (retry logic ensures this)
    let wallsDiffer = false;
    for (let i = 0; i < walls1.length; i++) {
      if (walls1[i] !== walls2[i]) { wallsDiffer = true; break; }
    }
    expect(wallsDiffer, 'each call must generate different walls').toBe(true);

    // BFS shortest paths must differ
    const goals = goalCells(maze1.size);
    const path1 = bfs(maze1, 0, 0, goals, null);
    const path2 = bfs(maze2, 0, 0, goals, null);
    const pathsDiffer = path1?.cost !== path2?.cost ||
      JSON.stringify(path1?.path) !== JSON.stringify(path2?.path);
    expect(pathsDiffer, 'shortest paths must differ for different mazes').toBe(true);
  });

  it('fixedSeed=true reuses the typed seed unchanged', () => {
    useMazeStore.getState().setGeneratorOptions({ seed: 77777, fixedSeed: true });

    useMazeStore.getState().generateNewMaze();
    const walls1 = new Uint8Array(useMazeStore.getState().maze.walls);

    useMazeStore.getState().generateNewMaze();
    const walls2 = new Uint8Array(useMazeStore.getState().maze.walls);

    let wallsEqual = true;
    for (let i = 0; i < walls1.length; i++) {
      if (walls1[i] !== walls2[i]) { wallsEqual = false; break; }
    }
    expect(wallsEqual, 'fixed seed must produce identical walls each call').toBe(true);
  });

  it('seed field in generatorOptions is updated after each random call', () => {
    useMazeStore.getState().generateNewMaze();
    const seed1 = useMazeStore.getState().generatorOptions.seed;

    useMazeStore.getState().generateNewMaze();
    const seed2 = useMazeStore.getState().generatorOptions.seed;

    expect(seed1).not.toBe(seed2);
  });
});
