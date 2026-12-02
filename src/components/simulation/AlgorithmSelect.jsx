import React from 'react';
import { Select } from '../ui/Select.jsx';
import { Slider } from '../ui/Slider.jsx';
import { useSimulationStore } from '../../store/simulationStore.js';

const EXPLORER_OPTIONS = [
  { value: 'floodFill', label: 'Flood Fill modifié' },
  { value: 'wallLeft', label: 'Suivi de mur gauche' },
  { value: 'wallRight', label: 'Suivi de mur droit' },
  { value: 'dfs', label: 'DFS Trémaux' },
];

const PLANNER_OPTIONS = [
  { value: 'astar', label: 'A* pondéré' },
  { value: 'dijkstra', label: 'Dijkstra pondéré' },
  { value: 'bfs', label: 'BFS (cases)' },
];

const SENSOR_OPTIONS = [
  { value: 'ir', label: 'IR latéraux + frontal' },
  { value: 'tof', label: 'ToF longue portée' },
];

export function AlgorithmSelect() {
  const options = useSimulationStore((s) => s.options);
  const setOptions = useSimulationStore((s) => s.setOptions);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '16px' }}>
      <div
        style={{
          fontSize: '11px',
          fontWeight: 600,
          color: 'var(--color-text-muted)',
          textTransform: 'uppercase',
          letterSpacing: '0.08em',
          paddingBottom: '4px',
          borderBottom: '1px solid var(--color-border)',
        }}
      >
        Algorithmes
      </div>

      <Select
        label="Exploration"
        value={options.explorer}
        onChange={(val) => setOptions({ explorer: val })}
        options={EXPLORER_OPTIONS}
      />

      <Select
        label="Planification"
        value={options.planner}
        onChange={(val) => setOptions({ planner: val })}
        options={PLANNER_OPTIONS}
      />

      <Select
        label="Modèle de capteur"
        value={options.sensorModel}
        onChange={(val) => setOptions({ sensorModel: val })}
        options={SENSOR_OPTIONS}
      />

      {options.sensorModel === 'tof' && (
        <Slider
          label="Portée ToF (cases)"
          min={1}
          max={4}
          step={1}
          value={options.tofRange}
          onChange={(val) => setOptions({ tofRange: val })}
        />
      )}

      <Slider
        label="Taux de bruit"
        min={0}
        max={10}
        step={1}
        value={options.noiseRate}
        onChange={(val) => setOptions({ noiseRate: val })}
        formatValue={(v) => `${v}%`}
      />
    </div>
  );
}
