import { useEffect, useRef } from 'react';

/**
 * Registers global keyboard shortcuts.
 *
 * Each binding: { key: string, handler: () => void, deps?: any[] }
 *   key format: 'Space', 'ArrowLeft', 'ArrowRight', 'k', etc.
 *   Optionally: 'ctrl+k', 'shift+ArrowUp', 'ctrl+shift+z'
 *
 * @param {Array<{ key: string, handler: () => void, ctrl?: boolean, shift?: boolean, alt?: boolean }>} bindings
 */
export function useHotkeys(bindings) {
  // Keep latest handlers without re-registering
  const bindingsRef = useRef(bindings);
  useEffect(() => {
    bindingsRef.current = bindings;
  });

  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ignore when typing in an input / textarea / select
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.target?.isContentEditable) return;

      for (const binding of bindingsRef.current) {
        if (!binding) continue;

        const { key, handler, ctrl = false, shift = false, alt = false } = binding;

        // Parse composite keys like 'ctrl+k'
        let matchKey = key;
        let needCtrl = ctrl;
        let needShift = shift;
        let needAlt = alt;

        if (key.includes('+')) {
          const parts = key.toLowerCase().split('+');
          matchKey = parts[parts.length - 1];
          if (parts.includes('ctrl')) needCtrl = true;
          if (parts.includes('shift')) needShift = true;
          if (parts.includes('alt')) needAlt = true;
        }

        const keyMatch = e.key === matchKey || e.code === matchKey ||
          e.key.toLowerCase() === matchKey.toLowerCase();

        if (
          keyMatch &&
          !!e.ctrlKey === needCtrl &&
          !!e.shiftKey === needShift &&
          !!e.altKey === needAlt
        ) {
          e.preventDefault();
          handler();
          break;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []); // runs once; latest bindings accessed via ref
}
