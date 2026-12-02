import { useRef, useState, useEffect } from 'react';

/**
 * Attaches a ResizeObserver to an element and returns its current dimensions.
 * Returns [ref, { width, height }] where ref should be attached to the element.
 *
 * @returns {[React.RefObject, { width: number, height: number }]}
 */
export function useResizeObserver() {
  const ref = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        setSize({ width, height });
      }
    });

    observer.observe(el);

    // Measure immediately
    const rect = el.getBoundingClientRect();
    setSize({ width: rect.width, height: rect.height });

    return () => observer.disconnect();
  }, []);

  return [ref, size];
}
