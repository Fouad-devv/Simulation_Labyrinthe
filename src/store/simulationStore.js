import { create } from 'zustand';

export const useSimulationStore = create((set) => ({
  timeline: null,
  results: null,
  status: 'idle', // 'idle' | 'running' | 'done' | 'error'

  options: {
    explorer: 'floodFill',
    planner: 'astar',
    sensorModel: 'ir',
    tofRange: 1,
    noiseRate: 0,
    preset: 'prototype',
    turnPenalty: 0.8,
    verification: true,
    verificationMaxTrips: 10,
  },

  setTimeline: (timeline) => set({ timeline }),

  setResults: (results) => set({ results }),

  setStatus: (status) => set({ status }),

  setOptions: (opts) =>
    set((state) => ({
      options: { ...state.options, ...opts },
    })),

  resetSimulation: () =>
    set({
      timeline: null,
      results: null,
      status: 'idle',
    }),
}));
