import React from 'react';
import { Modal } from './Modal.jsx';

const SHORTCUTS = [
  { keys: ['Espace'], description: 'Lecture / Pause' },
  { keys: ['←'], description: 'Étape précédente' },
  { keys: ['→'], description: 'Étape suivante' },
  { keys: ['F'], description: 'Mode présentation' },
  { keys: ['Ctrl', 'Z'], description: 'Annuler (éditeur)' },
  { keys: ['Ctrl', 'Y'], description: 'Refaire (éditeur)' },
];

const PHASES = [
  {
    num: 1,
    name: 'Phase 1 — Exploration',
    color: '#FFB703',
    desc: 'Le robot explore le labyrinthe sans connaissance initiale, en mettant à jour sa carte au fur et à mesure.',
  },
  {
    num: 2,
    name: 'Phase 2 — Retour',
    color: '#4EA8DE',
    desc: "Le robot revient à la case départ en continuant d'explorer les zones inconnues.",
  },
  {
    num: 3,
    name: 'Phase 3 — Vérification',
    color: '#B388FF',
    desc: "Le robot vérifie que son chemin optimal est bien le meilleur possible, en effectuant des allers-retours supplémentaires.",
  },
  {
    num: 4,
    name: 'Phase 4 — Calcul',
    color: '#2EC4B6',
    desc: 'L\'algorithme calcule le chemin le plus rapide depuis la case départ jusqu\'à l\'arrivée.',
  },
  {
    num: 5,
    name: 'Phase 5 — Course',
    color: '#52D273',
    desc: 'Le robot parcourt le chemin optimal à vitesse maximale, en utilisant le profil de vitesse compétition.',
  },
];

function Key({ children }) {
  return (
    <kbd
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2px 7px',
        borderRadius: '4px',
        fontSize: '11px',
        fontFamily: 'var(--font-mono)',
        background: 'var(--color-panel-alt)',
        border: '1px solid var(--color-border)',
        color: 'var(--color-text)',
        fontWeight: 600,
        minWidth: '24px',
      }}
    >
      {children}
    </kbd>
  );
}

export function HelpOverlay({ isOpen, onClose }) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Aide — MicroMouse Lab" width="560px">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        {/* Keyboard shortcuts */}
        <div>
          <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-text)', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            Raccourcis clavier
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <tbody>
              {SHORTCUTS.map(({ keys, description }) => (
                <tr key={keys.join('+')}>
                  <td style={{ padding: '6px 0', verticalAlign: 'middle', width: '130px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      {keys.map((k) => <Key key={k}>{k}</Key>)}
                    </div>
                  </td>
                  <td style={{ padding: '6px 0', fontSize: '13px', color: 'var(--color-text)' }}>
                    {description}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Divider */}
        <div style={{ height: '1px', background: 'var(--color-border)' }} />

        {/* Phase explanations */}
        <div>
          <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-text)', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            Phases de simulation
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {PHASES.map((phase) => (
              <div
                key={phase.num}
                style={{
                  display: 'flex',
                  gap: '12px',
                  alignItems: 'flex-start',
                  padding: '10px 12px',
                  background: 'var(--color-panel-alt)',
                  border: '1px solid var(--color-border)',
                  borderRadius: '8px',
                  borderLeft: `3px solid ${phase.color}`,
                }}
              >
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: phase.color, marginBottom: '4px' }}>
                    {phase.name}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', lineHeight: 1.5 }}>
                    {phase.desc}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            textAlign: 'center',
            fontSize: '11px',
            color: 'var(--color-text-muted)',
            borderTop: '1px solid var(--color-border)',
            paddingTop: '12px',
          }}
        >
          MicroMouse Lab — Simulateur de robotique de labyrinthe
        </div>
      </div>
    </Modal>
  );
}
