import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronRight, Image } from 'lucide-react';
import { RandomPanel } from '../sources/RandomPanel.jsx';
import { FileImport } from '../sources/FileImport.jsx';
import { EditorTools } from '../sources/EditorTools.jsx';
import { ImageImportWizard } from '../sources/ImageImportWizard.jsx';
import { BenchmarkPanel } from '../results/BenchmarkPanel.jsx';
import { LearningPanel } from '../results/LearningPanel.jsx';
import { useMazeStore } from '../../store/mazeStore.js';
import { Button } from '../ui/Button.jsx';

function ImageSourcePanel({ onOpenWizard }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px' }}>
      <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
        Importation depuis image
      </div>
      <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', lineHeight: 1.5 }}>
        Importez une photo ou capture de labyrinthe réel. L'assistant détecte automatiquement les murs.
      </div>
      <Button
        variant="primary"
        size="md"
        onClick={onOpenWizard}
        style={{ justifyContent: 'center', gap: '7px' }}
      >
        <Image size={14} />
        Ouvrir l'assistant
      </Button>
    </div>
  );
}

function AccordionSection({ title, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div style={{ borderTop: '1px solid var(--color-border)' }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '11px 16px',
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          color: 'var(--color-text)',
          fontSize: '12px',
          fontWeight: 600,
          textTransform: 'uppercase',
          letterSpacing: '0.07em',
        }}
      >
        <span style={{ color: 'var(--color-text-muted)' }}>{title}</span>
        {open ? (
          <ChevronDown size={14} color="var(--color-text-muted)" />
        ) : (
          <ChevronRight size={14} color="var(--color-text-muted)" />
        )}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            style={{ overflow: 'hidden' }}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function LeftPanel() {
  const mazeSource = useMazeStore((s) => s.mazeSource);
  const [wizardOpen, setWizardOpen] = useState(false);

  return (
    <aside
      style={{
        width: 'var(--panel-left-width)',
        flexShrink: 0,
        background: 'var(--color-panel)',
        borderRight: '1px solid var(--color-border)',
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto',
        overflowX: 'hidden',
      }}
    >
      {/* Main source panel */}
      <AnimatePresence mode="wait">
        <motion.div
          key={mazeSource}
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 8 }}
          transition={{ duration: 0.18 }}
        >
          {mazeSource === 'random' && <RandomPanel />}
          {mazeSource === 'image' && (
            <ImageSourcePanel onOpenWizard={() => setWizardOpen(true)} />
          )}
          {mazeSource === 'file' && <FileImport />}
          {mazeSource === 'editor' && <EditorTools />}
        </motion.div>
      </AnimatePresence>

      {/* Spacer */}
      <div style={{ flex: 1 }} />

      {/* Benchmark accordion section */}
      <AccordionSection title="Benchmark" defaultOpen={false}>
        <BenchmarkPanel />
      </AccordionSection>

      {/* Q-learning accordion section */}
      <AccordionSection title="Apprentissage (Q-learning)" defaultOpen={false}>
        <LearningPanel />
      </AccordionSection>

      {/* Image import wizard modal */}
      <ImageImportWizard isOpen={wizardOpen} onClose={() => setWizardOpen(false)} />
    </aside>
  );
}
