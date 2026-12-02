import { describe, it, expect, beforeEach } from 'vitest';
import { useMazeStore } from '../../src/store/mazeStore.js';
import { useSimulationStore } from '../../src/store/simulationStore.js';
import { usePlaybackStore } from '../../src/store/playbackStore.js';
import { generateMaze } from '../../src/engine/generators/index.js';

function injectFakeSimulation() {
  useSimulationStore.setState({
    timeline: { events: [], length: 0, currentSimTime: 1 },
    results: { success: true, phases: [] },
    status: 'done',
  });
  usePlaybackStore.setState({ eventIdx: 42, playing: true });
}

describe('mazeStore — simulation reset on maze change', () => {
  beforeEach(() => {
    // Reset all stores to a known baseline
    useSimulationStore.getState().resetSimulation();
    usePlaybackStore.setState({ eventIdx: 0, playing: false });
  });

  it('setMaze clears timeline, results and playback', () => {
    injectFakeSimulation();
    const m2 = generateMaze({ size: 16, seed: 99 });
    useMazeStore.getState().setMaze(m2);

    expect(useSimulationStore.getState().timeline).toBeNull();
    expect(useSimulationStore.getState().results).toBeNull();
    expect(useSimulationStore.getState().status).toBe('idle');
    expect(usePlaybackStore.getState().eventIdx).toBe(0);
    expect(usePlaybackStore.getState().playing).toBe(false);
  });

  it('generateNewMaze clears timeline and playback', () => {
    injectFakeSimulation();
    useMazeStore.getState().generateNewMaze();

    expect(useSimulationStore.getState().timeline).toBeNull();
    expect(usePlaybackStore.getState().eventIdx).toBe(0);
    expect(usePlaybackStore.getState().playing).toBe(false);
  });

  it('toggleWall clears timeline and playback', () => {
    injectFakeSimulation();
    const maze = useMazeStore.getState().maze;
    // Toggle an interior N wall (not on perimeter)
    useMazeStore.getState().toggleWall(0, 0, 1 /* N */);

    expect(useSimulationStore.getState().timeline).toBeNull();
    expect(usePlaybackStore.getState().eventIdx).toBe(0);
    expect(usePlaybackStore.getState().playing).toBe(false);
  });
});
