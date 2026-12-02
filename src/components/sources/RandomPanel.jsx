import React, { useState, useCallback } from 'react';
import { RefreshCw, Copy, Check, AlertCircle, CheckCircle2, Lock, Unlock } from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { Select } from '../ui/Select.jsx';
import { Slider } from '../ui/Slider.jsx';
import { Toggle } from '../ui/Toggle.jsx';
import { useMazeStore } from '../../store/mazeStore.js';
import { usePlaybackStore } from '../../store/playbackStore.js';
import { useSimulationStore } from '../../store/simulationStore.js';

const ALGORITHM_OPTIONS = [
  { value: 'backtracker', label: 'Backtracker (DFS)' },
  { value: 'prim', label: 'Prim aléatoire' },
  { value: 'kruskal', label: 'Kruskal' },
  { value: 'division', label: 'Division récursive' },
];

const DIFFICULTY_OPTIONS = [
  { value: 'facile', label: 'Facile' },
  { value: 'moyen', label: 'Moyen' },
  { value: 'difficile', label: 'Difficile' },
];

const SIZE_OPTIONS = [
  { label: '8×8', size: 8 },
  { label: '16×16', size: 16 },
  { label: '32×32', size: 32 },
];

export function RandomPanel() {
  const maze = useMazeStore((s) => s.maze);
  const realDifficulty = useMazeStore((s) => s.realDifficulty);
  const generatorOptions = useMazeStore((s) => s.generatorOptions);
  const setGeneratorOptions = useMazeStore((s) => s.setGeneratorOptions);
  const generateNewMaze = useMazeStore((s) => s.generateNewMaze);
  const resetSimulation = useSimulationStore((s) => s.resetSimulation);
  const setEventIdx = usePlaybackStore((s) => s.setEventIdx);

  const [copied, setCopied] = useState(false);
  const [validationErrors, setValidationErrors] = useState([]);
  const [showValidation, setShowValidation] = useState(false);

  const runValidation = useCallback(() => {
    const freshMaze = useMazeStore.getState().maze;
    if (freshMaze) {
      setValidationErrors(freshMaze.validate());
      setShowValidation(true);
    }
  }, []);

  const handleGenerate = useCallback(() => {
    generateNewMaze();
    runValidation();
  }, [generateNewMaze, runValidation]);

  const handleSeedKeyDown = useCallback((e) => {
    if (e.key === 'Enter') {
      setGeneratorOptions({ fixedSeed: true });
      generateNewMaze();
      runValidation();
    }
  }, [setGeneratorOptions, generateNewMaze, runValidation]);

  const handleNewSeed = useCallback(() => {
    const newSeed = Math.floor(Math.random() * 999999) + 1;
    setGeneratorOptions({ seed: newSeed, fixedSeed: false });
  }, [setGeneratorOptions]);

  const handleCopySeed = useCallback(() => {
    navigator.clipboard.writeText(String(generatorOptions.seed)).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }, [generatorOptions.seed]);

  const handleToggleLock = useCallback(() => {
    setGeneratorOptions({ fixedSeed: !generatorOptions.fixedSeed });
  }, [setGeneratorOptions, generatorOptions.fixedSeed]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '16px' }}>
      {/* Seed */}
      <div>
        <div
          style={{
            fontSize: '11px',
            fontWeight: 500,
            color: 'var(--color-text-muted)',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            marginBottom: '6px',
          }}
        >
          Graine aléatoire
        </div>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          <input
            type="number"
            value={generatorOptions.seed}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              if (!isNaN(val)) setGeneratorOptions({ seed: val });
            }}
            onKeyDown={handleSeedKeyDown}
            style={{
              flex: 1,
              background: 'var(--color-panel-alt)',
              border: `1px solid ${generatorOptions.fixedSeed ? 'var(--color-cyan)' : 'var(--color-border)'}`,
              borderRadius: '6px',
              padding: '6px 10px',
              fontSize: '13px',
              fontFamily: 'var(--font-mono)',
              color: 'var(--color-cyan)',
              fontVariantNumeric: 'tabular-nums',
              outline: 'none',
              minWidth: 0,
            }}
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={handleToggleLock}
            title={generatorOptions.fixedSeed ? 'Graine fixe — cliquer pour libérer' : 'Graine libre — cliquer pour fixer'}
          >
            {generatorOptions.fixedSeed
              ? <Lock size={14} color="var(--color-cyan)" />
              : <Unlock size={14} />}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCopySeed}
            title="Copier la graine"
          >
            {copied ? <Check size={14} color="var(--color-green)" /> : <Copy size={14} />}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleNewSeed}
            title="Nouvelle graine aléatoire"
          >
            <RefreshCw size={14} />
          </Button>
        </div>
      </div>

      {/* Algorithm */}
      <Select
        label="Algorithme"
        value={generatorOptions.algorithm}
        onChange={(val) => setGeneratorOptions({ algorithm: val })}
        options={ALGORITHM_OPTIONS}
      />

      {/* Difficulty */}
      <Select
        label="Difficulté"
        value={generatorOptions.difficulty ?? 'moyen'}
        onChange={(val) => setGeneratorOptions({ difficulty: val })}
        options={DIFFICULTY_OPTIONS}
      />

      {/* Loops */}
      <Slider
        label="Boucles (ouvertures extra)"
        min={0}
        max={40}
        step={1}
        value={generatorOptions.loops}
        onChange={(val) => setGeneratorOptions({ loops: val })}
      />

      {/* Size */}
      <div>
        <div
          style={{
            fontSize: '11px',
            fontWeight: 500,
            color: 'var(--color-text-muted)',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            marginBottom: '6px',
          }}
        >
          Taille
        </div>
        <div style={{ display: 'flex', gap: '6px' }}>
          {SIZE_OPTIONS.map(({ label, size }) => {
            const active = generatorOptions.size === size;
            return (
              <button
                key={size}
                type="button"
                onClick={() => setGeneratorOptions({ size })}
                style={{
                  flex: 1,
                  padding: '6px 0',
                  borderRadius: '6px',
                  border: `1px solid ${active ? 'var(--color-cyan)' : 'var(--color-border)'}`,
                  background: active ? 'rgba(46,196,182,0.12)' : 'var(--color-panel-alt)',
                  color: active ? 'var(--color-cyan)' : 'var(--color-text-muted)',
                  fontSize: '12px',
                  fontWeight: active ? 600 : 400,
                  cursor: 'pointer',
                  transition: 'all 150ms ease',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Anti-follower / competition rules */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <Toggle
          checked={generatorOptions.antiFollower}
          onChange={(val) => setGeneratorOptions({ antiFollower: val })}
          label="Anti-suiveur de mur"
        />
        <Toggle
          checked={false}
          onChange={(val) => {
            if (val) {
              setGeneratorOptions({ antiFollower: true, loops: 0, size: 16 });
            }
          }}
          label="Règlement concours"
        />
      </div>

      {/* Generate button */}
      <Button
        variant="primary"
        size="md"
        onClick={handleGenerate}
        style={{ width: '100%', justifyContent: 'center' }}
      >
        <RefreshCw size={14} />
        Générer
      </Button>

      {/* Real difficulty badge */}
      {realDifficulty?.ratio != null && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '7px 10px',
            borderRadius: '6px',
            background: 'var(--color-panel-alt)',
            border: '1px solid var(--color-border)',
            fontSize: '12px',
          }}
        >
          <span style={{ color: 'var(--color-text-muted)' }}>Difficulté réelle</span>
          <span style={{ fontWeight: 600, color: 'var(--color-cyan)', fontVariantNumeric: 'tabular-nums' }}>
            ×{realDifficulty.ratio.toFixed(2)}
          </span>
        </div>
      )}

      {/* Validation results */}
      {showValidation && maze && (
        <div
          style={{
            border: `1px solid ${validationErrors.length === 0 ? 'rgba(82,210,115,0.3)' : 'rgba(230,57,70,0.3)'}`,
            borderRadius: '8px',
            padding: '10px 12px',
            background: validationErrors.length === 0
              ? 'rgba(82,210,115,0.06)'
              : 'rgba(230,57,70,0.06)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              marginBottom: validationErrors.length > 0 ? '8px' : 0,
              fontSize: '12px',
              fontWeight: 600,
              color: validationErrors.length === 0 ? 'var(--color-green)' : 'var(--color-red)',
            }}
          >
            {validationErrors.length === 0 ? (
              <>
                <CheckCircle2 size={14} />
                Labyrinthe valide
              </>
            ) : (
              <>
                <AlertCircle size={14} />
                {validationErrors.length} erreur{validationErrors.length > 1 ? 's' : ''}
              </>
            )}
          </div>

          {validationErrors.length > 0 && (
            <ul style={{ margin: 0, padding: '0 0 0 16px' }}>
              {validationErrors.slice(0, 8).map((err, i) => (
                <li
                  key={i}
                  style={{
                    fontSize: '11px',
                    color: 'var(--color-text-muted)',
                    lineHeight: 1.5,
                  }}
                >
                  {err}
                </li>
              ))}
              {validationErrors.length > 8 && (
                <li style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                  … et {validationErrors.length - 8} autre(s)
                </li>
              )}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
