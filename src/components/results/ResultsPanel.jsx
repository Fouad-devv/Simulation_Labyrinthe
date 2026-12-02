import React, { useState } from 'react';
import { AlgorithmSelect } from '../simulation/AlgorithmSelect.jsx';
import { RobotPanel } from '../simulation/RobotPanel.jsx';
import { Button } from '../ui/Button.jsx';
import { Toggle } from '../ui/Toggle.jsx';
import { Badge } from '../ui/Badge.jsx';
import { PhaseTable } from './PhaseTable.jsx';
import { TimeBreakdownChart } from './TimeBreakdownChart.jsx';
import { useSimulationStore } from '../../store/simulationStore.js';
import { useSettingsStore } from '../../store/settingsStore.js';
import { useMazeStore } from '../../store/mazeStore.js';
import { usePlaybackStore } from '../../store/playbackStore.js';
import { runSimulation } from '../../engine/simulation/runSimulation.js';
import { mazeToJSON } from '../../engine/io/json.js';
import { mazeToMaz } from '../../engine/io/maz.js';
import { mazeToTxt } from '../../engine/io/txt.js';
import { mazeToPngDataUrl } from '../../engine/io/png.js';
import { Play, RotateCcw, Download, FileJson, FileText, GitCompare } from 'lucide-react';
import { CompareModal } from './CompareModal.jsx';

function SectionLabel({ children }) {
  return (
    <div
      style={{
        fontSize: '11px',
        fontWeight: 600,
        color: 'var(--color-text-muted)',
        textTransform: 'uppercase',
        letterSpacing: '0.08em',
        marginBottom: '8px',
      }}
    >
      {children}
    </div>
  );
}

function downloadBlob(data, filename, mime) {
  const blob = new Blob([data], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ResultsPanel() {
  const maze = useMazeStore((s) => s.maze);
  const options = useSimulationStore((s) => s.options);
  const status = useSimulationStore((s) => s.status);
  const results = useSimulationStore((s) => s.results);
  const setTimeline = useSimulationStore((s) => s.setTimeline);
  const setResults = useSimulationStore((s) => s.setResults);
  const setStatus = useSimulationStore((s) => s.setStatus);
  const resetSimulation = useSimulationStore((s) => s.resetSimulation);

  const setEventIdx = usePlaybackStore((s) => s.setEventIdx);
  const setPlaying = usePlaybackStore((s) => s.setPlaying);

  const showFloodValues = useSettingsStore((s) => s.showFloodValues);
  const toggleFloodValues = useSettingsStore((s) => s.toggleFloodValues);
  const showRealMaze = useSettingsStore((s) => s.showRealMaze);
  const toggleRealMaze = useSettingsStore((s) => s.toggleRealMaze);
  const splitView = useSettingsStore((s) => s.splitView);
  const setSplitView = useSettingsStore((s) => s.setSplitView);

  const [compareOpen, setCompareOpen] = useState(false);

  const handleRunSimulation = () => {
    if (!maze) return;
    setStatus('running');
    resetSimulation();

    setTimeout(() => {
      try {
        const { timeline, results: res } = runSimulation(maze, { ...options });
        setTimeline(timeline);
        setResults(res);
        setStatus('done');
        setEventIdx(0);
        setPlaying(true);
      } catch (err) {
        console.error('[simulation] Error:', err);
        setStatus('error');
      }
    }, 10);
  };

  const handleReset = () => {
    resetSimulation();
    setEventIdx(0);
    setPlaying(false);
  };

  const handleExportPng = () => {
    if (!maze) return;
    try {
      const dataUrl = mazeToPngDataUrl(maze, 512);
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = 'labyrinthe.png';
      a.click();
    } catch (err) {
      console.error('[export] PNG error:', err);
    }
  };

  const handleExportJson = () => {
    if (!maze) return;
    const json = JSON.stringify(mazeToJSON(maze), null, 2);
    downloadBlob(json, 'labyrinthe.json', 'application/json');
  };

  const handleExportMaz = () => {
    if (!maze) return;
    try {
      const data = mazeToMaz(maze);
      downloadBlob(data, 'labyrinthe.maz', 'application/octet-stream');
    } catch (err) {
      console.error('[export] .maz error:', err);
    }
  };

  const handleExportTxt = () => {
    if (!maze) return;
    const txt = mazeToTxt(maze);
    downloadBlob(txt, 'labyrinthe.txt', 'text/plain');
  };

  const statusColors = {
    idle: 'muted',
    running: 'amber',
    done: 'green',
    error: 'red',
  };

  const statusLabels = {
    idle: 'Prêt',
    running: 'En cours…',
    done: 'Terminé',
    error: 'Erreur',
  };

  return (
    <aside
      style={{
        width: 'var(--panel-right-width)',
        flexShrink: 0,
        background: 'var(--color-panel)',
        borderLeft: '1px solid var(--color-border)',
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto',
        overflowX: 'hidden',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '14px 16px 12px',
          borderBottom: '1px solid var(--color-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0,
        }}
      >
        <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text)' }}>
          Résultats
        </span>
        <Badge color={statusColors[status] ?? 'muted'}>
          {statusLabels[status] ?? status}
        </Badge>
      </div>

      {/* Run / Reset buttons */}
      <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--color-border)', display: 'flex', gap: '8px', flexShrink: 0 }}>
        <Button
          variant="primary"
          size="md"
          onClick={handleRunSimulation}
          disabled={!maze || status === 'running'}
          style={{ flex: 1, justifyContent: 'center' }}
        >
          <Play size={14} />
          {status === 'running' ? 'Simulation…' : 'Simuler'}
        </Button>
        <Button
          variant="ghost"
          size="md"
          onClick={handleReset}
          disabled={status === 'idle'}
          title="Réinitialiser"
        >
          <RotateCcw size={14} />
        </Button>
      </div>

      {/* Results */}
      {results && status === 'done' && (
        <>
          {/* Phase table */}
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--color-border)', flexShrink: 0 }}>
            <SectionLabel>Phases</SectionLabel>
            <PhaseTable results={results} />
          </div>

          {/* Time breakdown chart */}
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--color-border)' }}>
            <TimeBreakdownChart results={results} />
          </div>

          {/* Path stats */}
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--color-border)', flexShrink: 0 }}>
            <SectionLabel>Statistiques du chemin</SectionLabel>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              {[
                { label: 'Longueur', value: results.pathLength != null ? `${results.pathLength} cases` : '—' },
                { label: 'Virages', value: results.pathTurns != null ? String(results.pathTurns) : '—' },
                { label: 'Planif.', value: results.plannerMs != null ? `${results.plannerMs.toFixed(1)} ms` : '—' },
                { label: 'Nœuds', value: results.plannerExpanded != null ? String(results.plannerExpanded) : '—' },
              ].map(({ label, value }) => (
                <div
                  key={label}
                  style={{
                    background: 'var(--color-panel-alt)',
                    border: '1px solid var(--color-border)',
                    borderRadius: '6px',
                    padding: '8px 10px',
                  }}
                >
                  <div style={{ fontSize: '10px', color: 'var(--color-text-muted)', marginBottom: '3px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    {label}
                  </div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text)', fontFamily: 'var(--font-mono)' }}>
                    {value}
                  </div>
                </div>
              ))}
            </div>
            {results.success != null && (
              <div style={{ marginTop: '8px' }}>
                <Badge color={results.success ? 'green' : 'red'}>
                  {results.success ? '✓ Succès' : '✗ Échec'}
                </Badge>
              </div>
            )}
          </div>
        </>
      )}

      {/* View toggles */}
      <div
        style={{
          padding: '12px 16px',
          borderBottom: '1px solid var(--color-border)',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          flexShrink: 0,
        }}
      >
        <SectionLabel>Affichage</SectionLabel>
        <Toggle
          checked={showFloodValues}
          onChange={toggleFloodValues}
          label="Valeurs Flood Fill"
          size="sm"
        />
        <Toggle
          checked={showRealMaze}
          onChange={toggleRealMaze}
          label="Vue réelle (vs carte robot)"
          size="sm"
        />
        <Toggle
          checked={splitView}
          onChange={setSplitView}
          label="Vue divisée"
          size="sm"
        />
      </div>

      {/* Algorithm select */}
      <AlgorithmSelect />

      {/* Robot panel */}
      <RobotPanel />

      {/* Compare algorithms button */}
      <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--color-border)', flexShrink: 0 }}>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setCompareOpen(true)}
          disabled={!maze}
          style={{ justifyContent: 'center', width: '100%', gap: '6px' }}
        >
          <GitCompare size={13} />
          Comparer les algorithmes
        </Button>
      </div>

      <CompareModal
        isOpen={compareOpen}
        onClose={() => setCompareOpen(false)}
        maze={maze}
        options={options}
      />

      {/* Export section */}
      <div
        style={{
          padding: '12px 16px',
          borderTop: '1px solid var(--color-border)',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          flexShrink: 0,
          marginTop: 'auto',
        }}
      >
        <SectionLabel>Exporter le labyrinthe</SectionLabel>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleExportPng}
            disabled={!maze}
            style={{ justifyContent: 'center', gap: '5px' }}
          >
            <Download size={12} />
            PNG
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleExportJson}
            disabled={!maze}
            style={{ justifyContent: 'center', gap: '5px' }}
          >
            <FileJson size={12} />
            JSON
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleExportMaz}
            disabled={!maze}
            style={{ justifyContent: 'center', gap: '5px' }}
          >
            <Download size={12} />
            .maz
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleExportTxt}
            disabled={!maze}
            style={{ justifyContent: 'center', gap: '5px' }}
          >
            <FileText size={12} />
            .txt
          </Button>
        </div>
      </div>
    </aside>
  );
}
