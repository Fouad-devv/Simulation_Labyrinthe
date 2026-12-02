import React, { useEffect } from 'react';
import { TopBar } from './components/layout/TopBar.jsx';
import { LeftPanel } from './components/layout/LeftPanel.jsx';
import { RightPanel } from './components/layout/RightPanel.jsx';
import { BottomTimeline } from './components/layout/BottomTimeline.jsx';
import { MazeCanvas } from './components/maze/MazeCanvas.jsx';
import { SplitView } from './components/maze/SplitView.jsx';
import { PresentationMode } from './components/maze/PresentationMode.jsx';
import { ToastProvider } from './components/ui/Toast.jsx';
import { useSettingsStore } from './store/settingsStore.js';

function AppInner() {
  const theme = useSettingsStore((s) => s.theme);
  const splitView = useSettingsStore((s) => s.splitView);
  const presentationMode = useSettingsStore((s) => s.presentationMode);

  // Apply theme to document element
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // On mount, the mazeStore already initialised with seed 42
  // (the generateNewMaze() call at module load time)

  return (
    <div
      className="app-layout"
      data-theme={theme}
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        overflow: 'hidden',
        background: 'var(--color-bg)',
        color: 'var(--color-text)',
        fontFamily: 'var(--font-sans)',
      }}
    >
      {!presentationMode && <TopBar />}

      <div
        className="content-area"
        style={{
          display: 'flex',
          flex: 1,
          overflow: 'hidden',
          minHeight: 0,
        }}
      >
        {!presentationMode && <LeftPanel />}

        <main
          className="canvas-area"
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            position: 'relative',
            minWidth: 0,
            background: 'var(--color-bg)',
          }}
        >
          {splitView ? <SplitView /> : <MazeCanvas />}
        </main>

        {!presentationMode && <RightPanel />}
      </div>

      <BottomTimeline />

      {/* Presentation mode overlay */}
      {presentationMode && <PresentationMode />}
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AppInner />
    </ToastProvider>
  );
}
