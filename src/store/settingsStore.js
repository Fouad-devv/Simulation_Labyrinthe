import { create } from 'zustand';

const STORAGE_KEY = 'micromouse-settings';

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return {};
}

function saveToStorage(state) {
  try {
    const { theme, splitView, presentationMode, showFloodValues, showRealMaze, cameraFollow } = state;
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ theme, splitView, presentationMode, showFloodValues, showRealMaze, cameraFollow })
    );
  } catch {
    // ignore
  }
}

const persisted = loadFromStorage();

export const useSettingsStore = create((set, get) => ({
  theme: persisted.theme ?? 'dark',
  splitView: persisted.splitView ?? false,
  presentationMode: persisted.presentationMode ?? false,
  showFloodValues: persisted.showFloodValues ?? false,
  showRealMaze: persisted.showRealMaze ?? false,
  cameraFollow: persisted.cameraFollow ?? true,

  setTheme: (theme) => {
    set({ theme });
    saveToStorage({ ...get(), theme });
  },

  setSplitView: (splitView) => {
    set({ splitView });
    saveToStorage({ ...get(), splitView });
  },

  setPresentationMode: (presentationMode) => {
    set({ presentationMode });
    saveToStorage({ ...get(), presentationMode });
  },

  toggleFloodValues: () => {
    const showFloodValues = !get().showFloodValues;
    set({ showFloodValues });
    saveToStorage({ ...get(), showFloodValues });
  },

  toggleRealMaze: () => {
    const showRealMaze = !get().showRealMaze;
    set({ showRealMaze });
    saveToStorage({ ...get(), showRealMaze });
  },

  toggleCameraFollow: () => {
    const cameraFollow = !get().cameraFollow;
    set({ cameraFollow });
    saveToStorage({ ...get(), cameraFollow });
  },
}));
