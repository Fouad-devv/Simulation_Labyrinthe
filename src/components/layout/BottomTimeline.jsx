import React from 'react';
import { PlaybackControls } from '../simulation/PlaybackControls.jsx';

export function BottomTimeline() {
  return (
    <div
      style={{
        flexShrink: 0,
        zIndex: 50,
      }}
    >
      <PlaybackControls />
    </div>
  );
}
