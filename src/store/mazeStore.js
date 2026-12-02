import { create } from 'zustand';
import { generateMaze } from '../engine/generators/index.js';
import { N, E, S, W } from '../engine/constants.js';
import { useSimulationStore } from './simulationStore.js';
import { usePlaybackStore } from './playbackStore.js';

const HISTORY_LIMIT = 100;

function _resetSimAndPlayback() {
  useSimulationStore.getState().resetSimulation();
  usePlaybackStore.getState().setPlaying(false);
  usePlaybackStore.getState().seek(0);
}

function _wallsEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export const useMazeStore = create((set, get) => ({
  maze: null,
  mazeSource: 'random',
  realDifficulty: null,

  generatorOptions: {
    seed: 42,
    algorithm: 'kruskal',
    loops: 3,
    antiFollower: false,
    size: 16,
    fixedSeed: false,
    difficulty: 'moyen',
  },

  // Editor state
  editorHistory: [],  // array of Uint8Array snapshots (past states)
  editorFuture: [],   // redo stack

  setMaze: (maze) => {
    set({ maze, editorHistory: [], editorFuture: [] });
    _resetSimAndPlayback();
  },

  setMazeSource: (src) => set({ mazeSource: src }),

  setGeneratorOptions: (opts) =>
    set((state) => ({
      generatorOptions: { ...state.generatorOptions, ...opts },
    })),

  generateNewMaze: () => {
    const { generatorOptions, maze: currentMaze } = get();
    const { fixedSeed, seed: fixedSeedValue, algorithm, loops, antiFollower, size, difficulty } = generatorOptions;

    try {
      let newSeed = fixedSeed ? fixedSeedValue : Math.floor(Math.random() * 1_000_000);
      let newMaze = generateMaze({ seed: newSeed, algorithm, loops, antiFollower, size, difficulty });

      // Retry if walls identical to current maze (only when randomising)
      if (!fixedSeed && currentMaze && currentMaze.size === newMaze.size) {
        let attempts = 0;
        while (attempts < 10 && _wallsEqual(newMaze.walls, currentMaze.walls)) {
          newSeed = Math.floor(Math.random() * 1_000_000);
          newMaze = generateMaze({ seed: newSeed, algorithm, loops, antiFollower, size, difficulty });
          attempts++;
        }
      }

      set({
        maze: newMaze,
        realDifficulty: newMaze._realDifficulty ?? null,
        editorHistory: [],
        editorFuture: [],
        generatorOptions: { ...generatorOptions, seed: newSeed },
      });
      _resetSimAndPlayback();
    } catch (err) {
      console.error('[mazeStore] generateNewMaze failed:', err);
    }
  },

  /**
   * Toggle a wall at (x, y) in direction dir.
   * Saves current state to history before modifying.
   */
  toggleWall: (x, y, dir) => {
    const { maze, editorHistory } = get();
    if (!maze) return;

    // Save snapshot
    const snapshot = new Uint8Array(maze.walls);

    const newMaze = maze.clone();
    if (newMaze.hasWall(x, y, dir)) {
      newMaze.removeWall(x, y, dir);
    } else {
      newMaze.addWall(x, y, dir);
    }

    // Trim history if needed
    const history = [...editorHistory, snapshot].slice(-HISTORY_LIMIT);

    set({ maze: newMaze, editorHistory: history, editorFuture: [] });
    _resetSimAndPlayback();
  },

  /**
   * Undo the last wall toggle.
   */
  undoWall: () => {
    const { maze, editorHistory, editorFuture } = get();
    if (!maze || editorHistory.length === 0) return;

    const prevWalls = editorHistory[editorHistory.length - 1];
    const newHistory = editorHistory.slice(0, -1);

    // Save current to future
    const currentSnapshot = new Uint8Array(maze.walls);
    const newFuture = [...editorFuture, currentSnapshot].slice(-HISTORY_LIMIT);

    const newMaze = maze.clone();
    newMaze.walls.set(prevWalls);

    set({ maze: newMaze, editorHistory: newHistory, editorFuture: newFuture });
    _resetSimAndPlayback();
  },

  /**
   * Redo the last undone wall toggle.
   */
  redoWall: () => {
    const { maze, editorHistory, editorFuture } = get();
    if (!maze || editorFuture.length === 0) return;

    const nextWalls = editorFuture[editorFuture.length - 1];
    const newFuture = editorFuture.slice(0, -1);

    // Save current to history
    const currentSnapshot = new Uint8Array(maze.walls);
    const newHistory = [...editorHistory, currentSnapshot].slice(-HISTORY_LIMIT);

    const newMaze = maze.clone();
    newMaze.walls.set(nextWalls);

    set({ maze: newMaze, editorHistory: newHistory, editorFuture: newFuture });
    _resetSimAndPlayback();
  },

  /**
   * Remove all interior (non-perimeter) walls.
   */
  clearInteriorWalls: () => {
    const { maze, editorHistory } = get();
    if (!maze) return;

    const snapshot = new Uint8Array(maze.walls);
    const { size } = maze;
    const newMaze = maze.clone();

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // North: interior if y < size-1
        if (y < size - 1) newMaze.removeWall(x, y, N);
        // South: interior if y > 0
        if (y > 0) newMaze.removeWall(x, y, S);
        // East: interior if x < size-1
        if (x < size - 1) newMaze.removeWall(x, y, E);
        // West: interior if x > 0
        if (x > 0) newMaze.removeWall(x, y, W);
      }
    }

    const history = [...editorHistory, snapshot].slice(-HISTORY_LIMIT);
    set({ maze: newMaze, editorHistory: history, editorFuture: [] });
    _resetSimAndPlayback();
  },

  /**
   * Keep only perimeter walls (alias for clearInteriorWalls).
   */
  setPerimeterOnly: () => {
    get().clearInteriorWalls();
  },
}));

// Initialise with a random maze on import
useMazeStore.getState().generateNewMaze();
