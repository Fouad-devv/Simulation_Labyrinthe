import { useRef, useCallback, useEffect } from 'react';

/**
 * Calls callback(dt) on every requestAnimationFrame.
 * dt is the elapsed time in milliseconds since the last frame.
 * Returns [start, stop].
 *
 * @param {(dt: number) => void} callback
 * @returns {[() => void, () => void]}
 */
export function useAnimationFrame(callback) {
  const rafRef = useRef(null);
  const lastTimeRef = useRef(null);
  const callbackRef = useRef(callback);

  // Keep callback ref up to date without restarting the loop
  useEffect(() => {
    callbackRef.current = callback;
  });

  const stop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      lastTimeRef.current = null;
    }
  }, []);

  const start = useCallback(() => {
    if (rafRef.current !== null) return; // already running

    const loop = (timestamp) => {
      const dt = lastTimeRef.current !== null ? timestamp - lastTimeRef.current : 0;
      lastTimeRef.current = timestamp;
      callbackRef.current(dt);
      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
  }, []);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  return [start, stop];
}
