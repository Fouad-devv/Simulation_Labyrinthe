import { create } from 'zustand';

export const SPEED_OPTIONS = [0.25, 0.5, 1, 2, 5, 10, 50, Infinity];

export const usePlaybackStore = create((set, get) => ({
  eventIdx: 0,
  playing: false,
  speed: 5, // multiplier

  setEventIdx: (n) => set({ eventIdx: n }),

  setPlaying: (b) => set({ playing: b }),

  setSpeed: (s) => set({ speed: s }),

  step: (delta) => {
    const { eventIdx } = get();
    const next = Math.max(0, eventIdx + delta);
    set({ eventIdx: next });
  },

  seek: (n) => {
    set({ eventIdx: Math.max(0, n) });
  },
}));
