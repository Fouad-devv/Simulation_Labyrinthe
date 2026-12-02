import React, { useState, useRef, useCallback } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Button } from '../ui/Button.jsx';
import { Slider } from '../ui/Slider.jsx';
import { useMazeStore } from '../../store/mazeStore.js';
import { greedyPath } from '../../engine/learning/qlearning.js';
import { goalCells, CELL_SIZE_M } from '../../engine/constants.js';
import { PRESETS } from '../../engine/motion/profile.js';

const BATCH_EP = 50; // episodes per rAF batch

export function LearningPanel() {
  const maze = useMazeStore((s) => s.maze);

  const [episodes, setEpisodes] = useState(500);
  const [alpha, setAlpha] = useState(0.1);
  const [gamma, setGamma] = useState(0.95);
  const [epsilonDecay, setEpsilonDecay] = useState(0.995);

  const [training, setTraining] = useState(false);
  const [currentEp, setCurrentEp] = useState(0);
  const [curve, setCurve] = useState([]);
  const [result, setResult] = useState(null);

  const cancelRef = useRef(false);

  const handleTrain = useCallback(() => {
    if (!maze) return;
    setTraining(true);
    setResult(null);
    setCurve([]);
    setCurrentEp(0);
    cancelRef.current = false;

    const { size } = maze;
    const targets = goalCells(size);
    const HEADING = [1, 2, 4, 8];
    const DIR_DELTA = { 1: [0, 1], 2: [1, 0], 4: [0, -1], 8: [-1, 0] };
    const _OPPOSITE = { 1: 4, 4: 1, 2: 8, 8: 2 };

    const numStates = size * size;
    const numActions = 4;
    const Q = new Float32Array(numStates * numActions).fill(0);
    const targetSet = new Set(targets.map(([x, y]) => y * size + x));
    const stepsPerEpisode = [];
    let epsilon = 1.0;
    const epsilonEnd = 0.05;
    let ep = 0;

    function runBatch() {
      if (cancelRef.current) {
        setTraining(false);
        return;
      }

      const batchEnd = Math.min(ep + BATCH_EP, episodes);
      for (; ep < batchEnd; ep++) {
        let x = 0, y = 0;
        let steps = 0;
        const maxSteps = size * size * 4;

        while (!targetSet.has(y * size + x) && steps < maxSteps) {
          const state = y * size + x;
          let action;

          if (Math.random() < epsilon) {
            action = Math.floor(Math.random() * numActions);
          } else {
            let best = -Infinity, bestA = 0;
            for (let a = 0; a < numActions; a++) {
              if (Q[state * numActions + a] > best) { best = Q[state * numActions + a]; bestA = a; }
            }
            action = bestA;
          }

          const dir = HEADING[action];
          const [dx, dy] = DIR_DELTA[dir];
          let nx = x, ny = y;
          let reward = -1;

          if (!maze.hasWall(x, y, dir)) {
            nx = x + dx; ny = y + dy;
            if (targetSet.has(ny * size + nx)) reward = 100;
          } else {
            reward = -5;
          }

          const nextState = ny * size + nx;
          let maxNext = -Infinity;
          for (let a = 0; a < numActions; a++) {
            if (Q[nextState * numActions + a] > maxNext) maxNext = Q[nextState * numActions + a];
          }

          Q[state * numActions + action] += alpha * (reward + gamma * maxNext - Q[state * numActions + action]);
          x = nx; y = ny;
          steps++;
        }

        stepsPerEpisode.push(steps);
        epsilon = Math.max(epsilonEnd, epsilon * epsilonDecay);
      }

      setCurrentEp(ep);
      // Downsample curve for performance
      const step = Math.max(1, Math.floor(stepsPerEpisode.length / 200));
      const sampled = stepsPerEpisode.filter((_, i) => i % step === 0).map((s, i) => ({ ep: i * step, steps: s }));
      setCurve(sampled);

      if (ep < episodes) {
        requestAnimationFrame(runBatch);
      } else {
        // Compute greedy path
        const path = greedyPath(Q, size, targets);
        const lastSteps = stepsPerEpisode[stepsPerEpisode.length - 1] || 0;
        const preset = PRESETS.prototype;
        const robotTime = lastSteps * (CELL_SIZE_M / preset.exploreSpeed);

        setResult({
          pathLength: path.length - 1,
          lastSteps,
          robotTime,
        });
        setTraining(false);
      }
    }

    requestAnimationFrame(runBatch);
  }, [maze, episodes, alpha, gamma, epsilonDecay]);

  const handleCancel = () => {
    cancelRef.current = true;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '14px 16px' }}>
      <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
        Q-Learning
      </div>

      {/* Parameters */}
      <Slider
        label="Épisodes"
        min={100}
        max={2000}
        step={100}
        value={episodes}
        onChange={setEpisodes}
        disabled={training}
      />

      <Slider
        label="α (taux d'apprentissage)"
        min={5}
        max={50}
        step={5}
        value={Math.round(alpha * 100)}
        onChange={(v) => setAlpha(v / 100)}
        formatValue={(v) => (v / 100).toFixed(2)}
        disabled={training}
      />

      <Slider
        label="γ (facteur d'actualisation)"
        min={90}
        max={99}
        step={1}
        value={Math.round(gamma * 100)}
        onChange={(v) => setGamma(v / 100)}
        formatValue={(v) => (v / 100).toFixed(2)}
        disabled={training}
      />

      <Slider
        label="Décroissance ε"
        min={990}
        max={999}
        step={1}
        value={Math.round(epsilonDecay * 1000)}
        onChange={(v) => setEpsilonDecay(v / 1000)}
        formatValue={(v) => (v / 1000).toFixed(3)}
        disabled={training}
      />

      {/* Train / Cancel button */}
      <div style={{ display: 'flex', gap: '8px' }}>
        <Button
          variant="primary"
          size="sm"
          onClick={handleTrain}
          disabled={training || !maze}
          style={{ flex: 1, justifyContent: 'center' }}
        >
          {training ? 'Entraînement…' : 'Entraîner'}
        </Button>
        {training && (
          <Button variant="danger" size="sm" onClick={handleCancel}>
            Annuler
          </Button>
        )}
      </div>

      {/* Progress */}
      {(training || currentEp > 0) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
            Épisode <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-cyan)' }}>{currentEp}</span> / {episodes}
          </div>
          <div style={{ height: '4px', background: 'var(--color-border)', borderRadius: '2px', overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${(currentEp / episodes) * 100}%`,
                background: 'var(--color-violet)',
                transition: 'width 100ms linear',
                borderRadius: '2px',
              }}
            />
          </div>
        </div>
      )}

      {/* Learning curve */}
      {curve.length > 2 && (
        <div>
          <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 600 }}>
            Courbe d'apprentissage (étapes / épisode)
          </div>
          <ResponsiveContainer width="100%" height={100}>
            <LineChart data={curve} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
              <XAxis dataKey="ep" tick={{ fill: 'var(--color-text-muted)', fontSize: 9 }} axisLine={false} tickLine={false} />
              <YAxis
                tick={{ fill: 'var(--color-text-muted)', fontSize: 9 }}
                axisLine={false}
                tickLine={false}
                scale="log"
                domain={['auto', 'auto']}
                allowDataOverflow
              />
              <Tooltip
                contentStyle={{
                  background: 'var(--color-panel)',
                  border: '1px solid var(--color-border)',
                  borderRadius: '6px',
                  fontSize: '11px',
                  color: 'var(--color-text)',
                }}
                formatter={(v) => [v, 'étapes']}
                labelFormatter={(l) => `Épisode ${l}`}
              />
              <Line
                type="monotone"
                dataKey="steps"
                stroke="var(--color-violet)"
                dot={false}
                strokeWidth={1.5}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Result */}
      {result && (
        <div
          style={{
            background: 'rgba(179,136,255,0.08)',
            border: '1px solid rgba(179,136,255,0.25)',
            borderRadius: '8px',
            padding: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-violet)' }}>Résultat d'entraînement</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            {[
              { label: 'Longueur du chemin', value: `${result.pathLength} cases` },
              { label: 'Derniers étapes', value: String(result.lastSteps) },
            ].map(({ label, value }) => (
              <div key={label} style={{ background: 'var(--color-panel-alt)', borderRadius: '6px', padding: '7px 10px', border: '1px solid var(--color-border)' }}>
                <div style={{ fontSize: '10px', color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '2px' }}>{label}</div>
                <div style={{ fontSize: '13px', fontWeight: 600, fontFamily: 'var(--font-mono)', color: 'var(--color-text)' }}>{value}</div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
            Temps équivalent robot :{' '}
            <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-cyan)' }}>
              {result.robotTime.toFixed(2)} s
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
