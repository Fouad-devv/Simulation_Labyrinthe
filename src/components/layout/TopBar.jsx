import React, { useState } from 'react';
import { Grid3X3, Sun, Moon, Maximize2, HelpCircle } from 'lucide-react';
import { Tabs } from '../ui/Tabs.jsx';
import { Button } from '../ui/Button.jsx';
import { Tooltip } from '../ui/Tooltip.jsx';
import { HelpOverlay } from '../ui/HelpOverlay.jsx';
import { useMazeStore } from '../../store/mazeStore.js';
import { useSettingsStore } from '../../store/settingsStore.js';

const SOURCE_TABS = [
  { id: 'random', label: 'Aléatoire' },
  { id: 'image', label: 'Image' },
  { id: 'file', label: 'Fichier' },
  { id: 'editor', label: 'Éditeur' },
];

export function TopBar() {
  const [helpOpen, setHelpOpen] = useState(false);

  const mazeSource = useMazeStore((s) => s.mazeSource);
  const setMazeSource = useMazeStore((s) => s.setMazeSource);

  const theme = useSettingsStore((s) => s.theme);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const presentationMode = useSettingsStore((s) => s.presentationMode);
  const setPresentationMode = useSettingsStore((s) => s.setPresentationMode);

  const toggleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark');

  return (
    <header
      style={{
        height: 'var(--topbar-height)',
        display: 'flex',
        alignItems: 'center',
        padding: '0 16px',
        background: 'var(--color-panel)',
        borderBottom: '1px solid var(--color-border)',
        gap: '16px',
        flexShrink: 0,
        zIndex: 100,
      }}
    >
      {/* Logo */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          flexShrink: 0,
        }}
      >
        <Grid3X3
          size={20}
          color="var(--color-cyan)"
          strokeWidth={1.8}
        />
        <span
          style={{
            fontSize: '14px',
            fontWeight: 700,
            color: 'var(--color-text)',
            letterSpacing: '-0.02em',
            whiteSpace: 'nowrap',
          }}
        >
          MicroMouse Lab
        </span>
      </div>

      {/* Divider */}
      <div
        style={{
          width: '1px',
          height: '20px',
          background: 'var(--color-border)',
          flexShrink: 0,
        }}
      />

      {/* Source tabs */}
      <div style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
        <Tabs
          items={SOURCE_TABS}
          value={mazeSource}
          onChange={setMazeSource}
          size="sm"
        />
      </div>

      {/* Right controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
        <Tooltip content={theme === 'dark' ? 'Thème clair' : 'Thème sombre'}>
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Passer en thème clair' : 'Passer en thème sombre'}
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </Button>
        </Tooltip>

        <Tooltip content={presentationMode ? 'Quitter le mode présentation' : 'Mode présentation'}>
          <Button
            variant={presentationMode ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setPresentationMode(!presentationMode)}
            aria-label="Mode présentation"
          >
            <Maximize2 size={15} />
          </Button>
        </Tooltip>

        <Tooltip content="Aide">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setHelpOpen(true)}
            aria-label="Aide"
          >
            <HelpCircle size={15} />
          </Button>
        </Tooltip>
      </div>

      {/* Help Overlay */}
      <HelpOverlay isOpen={helpOpen} onClose={() => setHelpOpen(false)} />
    </header>
  );
}
