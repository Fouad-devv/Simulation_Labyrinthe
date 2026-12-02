import React, { useRef, useState } from 'react';
import { Button } from '../ui/Button.jsx';
import { Select } from '../ui/Select.jsx';
import { useMazeStore } from '../../store/mazeStore.js';
import { useToast } from '../ui/Toast.jsx';
import { mazeFromJSON } from '../../engine/io/json.js';
import { mazeFromMaz } from '../../engine/io/maz.js';
import { mazeFromTxt } from '../../engine/io/txt.js';
import { generateMaze, DEMO_MAZES } from '../../engine/generators/index.js';
import { FileJson, FileText, Upload } from 'lucide-react';

function FileButton({ label, accept, onLoad, icon: Icon }) {
  const ref = useRef(null);
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        onClick={() => ref.current?.click()}
        style={{ justifyContent: 'flex-start', gap: '8px' }}
      >
        <Icon size={13} />
        {label}
      </Button>
      <input
        ref={ref}
        type="file"
        accept={accept}
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onLoad(file);
          e.target.value = '';
        }}
      />
    </>
  );
}

export function FileImport() {
  const setMaze = useMazeStore((s) => s.setMaze);
  const toast = useToast();
  const [demoValue, setDemoValue] = useState(DEMO_MAZES[0].name);

  const handleJSON = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        const maze = mazeFromJSON(data);
        setMaze(maze);
        toast.success(`Labyrinthe JSON chargé (${maze.size}×${maze.size})`);
      } catch (err) {
        toast.error(`Erreur JSON : ${err.message}`);
      }
    };
    reader.readAsText(file);
  };

  const handleMaz = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const maze = mazeFromMaz(e.target.result);
        setMaze(maze);
        toast.success('Labyrinthe .maz chargé (16×16)');
      } catch (err) {
        toast.error(`Erreur .maz : ${err.message}`);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleTxt = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const maze = mazeFromTxt(e.target.result);
        setMaze(maze);
        toast.success(`Labyrinthe .txt chargé (${maze.size}×${maze.size})`);
      } catch (err) {
        toast.error(`Erreur .txt : ${err.message}`);
      }
    };
    reader.readAsText(file);
  };

  const handleLoadDemo = () => {
    const demo = DEMO_MAZES.find((d) => d.name === demoValue);
    if (!demo) return;
    try {
      const maze = generateMaze({ seed: demo.seed, algorithm: demo.algorithm, loops: demo.loops ?? 0, antiFollower: demo.antiFollower ?? false });
      setMaze(maze);
      toast.success(`Démo chargée : ${demo.name}`);
    } catch (err) {
      toast.error(`Erreur démo : ${err.message}`);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '16px' }}>
      <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
        Importer un fichier
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <FileButton label="Ouvrir JSON (.json)" accept=".json" onLoad={handleJSON} icon={FileJson} />
        <FileButton label="Ouvrir .maz binaire" accept=".maz" onLoad={handleMaz} icon={Upload} />
        <FileButton label="Ouvrir texte (.txt)" accept=".txt" onLoad={handleTxt} icon={FileText} />
      </div>

      <div
        style={{
          height: '1px',
          background: 'var(--color-border)',
          margin: '4px 0',
        }}
      />

      <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
        Labyrinthes démo
      </div>

      <Select
        value={demoValue}
        onChange={setDemoValue}
        options={DEMO_MAZES.map((d) => ({ value: d.name, label: d.name }))}
      />

      <Button variant="primary" size="sm" onClick={handleLoadDemo} style={{ justifyContent: 'center' }}>
        Charger la démo
      </Button>

      <div
        style={{
          background: 'var(--color-panel-alt)',
          border: '1px solid var(--color-border)',
          borderRadius: '8px',
          padding: '10px 12px',
          fontSize: '11px',
          color: 'var(--color-text-muted)',
          lineHeight: 1.6,
        }}
      >
        <strong style={{ color: 'var(--color-text)' }}>Formats supportés :</strong>
        <br />• <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-cyan)' }}>.json</span> — format natif MicroMouse Lab
        <br />• <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-cyan)' }}>.maz</span> — binaire 16×16 classique
        <br />• <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-cyan)' }}>.txt</span> — ASCII (posts et murs)
      </div>
    </div>
  );
}
