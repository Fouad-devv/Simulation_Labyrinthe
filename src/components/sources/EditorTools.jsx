import React, { useEffect, useCallback } from 'react';
import { Button } from '../ui/Button.jsx';
import { useMazeStore } from '../../store/mazeStore.js';
import { CheckCircle2, AlertCircle, Undo2, Redo2, Eraser, Square } from 'lucide-react';

export function EditorTools() {
  const maze = useMazeStore((s) => s.maze);
  const undoWall = useMazeStore((s) => s.undoWall);
  const redoWall = useMazeStore((s) => s.redoWall);
  const clearInteriorWalls = useMazeStore((s) => s.clearInteriorWalls);
  const setPerimeterOnly = useMazeStore((s) => s.setPerimeterOnly);
  const editorHistory = useMazeStore((s) => s.editorHistory);
  const editorFuture = useMazeStore((s) => s.editorFuture);

  const errors = maze ? maze.validate() : [];
  const isValid = errors.length === 0;

  // Keyboard shortcuts
  const handleKeyDown = useCallback((e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
      e.preventDefault();
      undoWall();
    } else if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
      e.preventDefault();
      redoWall();
    }
  }, [undoWall, redoWall]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '14px 16px' }}>
      <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
        Éditeur de labyrinthe
      </div>

      <div
        style={{
          background: 'rgba(78,168,222,0.08)',
          border: '1px solid rgba(78,168,222,0.2)',
          borderRadius: '8px',
          padding: '10px 12px',
          fontSize: '12px',
          color: 'var(--color-text-muted)',
          lineHeight: 1.5,
        }}
      >
        Cliquez sur une position entre les cases pour ajouter / supprimer un mur.
        Raccourcis : <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-cyan)' }}>Ctrl+Z</span> (annuler),{' '}
        <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-cyan)' }}>Ctrl+Y</span> (refaire).
      </div>

      {/* Undo / Redo */}
      <div style={{ display: 'flex', gap: '8px' }}>
        <Button
          variant="secondary"
          size="sm"
          onClick={undoWall}
          disabled={!editorHistory || editorHistory.length === 0}
          style={{ flex: 1, justifyContent: 'center', gap: '5px' }}
          title="Annuler (Ctrl+Z)"
        >
          <Undo2 size={13} />
          Annuler
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={redoWall}
          disabled={!editorFuture || editorFuture.length === 0}
          style={{ flex: 1, justifyContent: 'center', gap: '5px' }}
          title="Refaire (Ctrl+Y)"
        >
          <Redo2 size={13} />
          Refaire
        </Button>
      </div>

      {/* Clear / Perimeter */}
      <div style={{ display: 'flex', gap: '8px' }}>
        <Button
          variant="secondary"
          size="sm"
          onClick={clearInteriorWalls}
          disabled={!maze}
          style={{ flex: 1, justifyContent: 'center', gap: '5px' }}
          title="Supprimer tous les murs intérieurs"
        >
          <Eraser size={13} />
          Vider
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={setPerimeterOnly}
          disabled={!maze}
          style={{ flex: 1, justifyContent: 'center', gap: '5px' }}
          title="Conserver uniquement le périmètre"
        >
          <Square size={13} />
          Contour
        </Button>
      </div>

      {/* Validation */}
      <div>
        <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '8px' }}>
          Validation
        </div>
        <div
          style={{
            border: `1px solid ${isValid ? 'rgba(82,210,115,0.3)' : 'rgba(230,57,70,0.3)'}`,
            borderRadius: '8px',
            padding: '10px 12px',
            background: isValid ? 'rgba(82,210,115,0.06)' : 'rgba(230,57,70,0.06)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '12px',
              fontWeight: 600,
              color: isValid ? 'var(--color-green)' : 'var(--color-red)',
              marginBottom: errors.length > 0 ? '8px' : 0,
            }}
          >
            {isValid ? (
              <>
                <CheckCircle2 size={14} />
                Labyrinthe valide
              </>
            ) : (
              <>
                <AlertCircle size={14} />
                {errors.length} erreur{errors.length > 1 ? 's' : ''}
              </>
            )}
          </div>

          {errors.length > 0 && (
            <ul style={{ margin: 0, padding: '0 0 0 16px' }}>
              {errors.slice(0, 6).map((err, i) => (
                <li key={i} style={{ fontSize: '11px', color: 'var(--color-text-muted)', lineHeight: 1.5 }}>
                  {err}
                </li>
              ))}
              {errors.length > 6 && (
                <li style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                  … et {errors.length - 6} autre(s)
                </li>
              )}
            </ul>
          )}
        </div>
      </div>

      {/* History info */}
      <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', display: 'flex', justifyContent: 'space-between' }}>
        <span>Historique : {editorHistory?.length ?? 0} étape(s)</span>
        <span>Futur : {editorFuture?.length ?? 0}</span>
      </div>
    </div>
  );
}
