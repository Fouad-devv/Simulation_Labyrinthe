import { useRef, useState, useCallback, useEffect } from 'react';

/**
 * Hook for using a Web Worker.
 * @param {() => Worker} workerFactory - factory that creates a new Worker
 * @param {(msg: MessageEvent) => void} onMessage - called on each message from the worker
 * @returns {{ post: (msg: any) => void, terminate: () => void, loading: boolean, error: string | null }}
 */
export function useWorker(workerFactory, onMessage) {
  const workerRef = useRef(null);
  const onMessageRef = useRef(onMessage);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Keep onMessage ref fresh without recreating the worker
  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  const ensureWorker = useCallback(() => {
    if (!workerRef.current) {
      try {
        workerRef.current = workerFactory();

        workerRef.current.onmessage = (e) => {
          const { type } = e.data;
          if (type === 'done' || type === 'error') {
            setLoading(false);
          }
          if (type === 'error') {
            setError(e.data.message || 'Worker error');
          }
          onMessageRef.current?.(e);
        };

        workerRef.current.onerror = (err) => {
          setLoading(false);
          setError(err.message || 'Worker error');
        };
      } catch (err) {
        setError(err.message || 'Failed to create worker');
      }
    }
    return workerRef.current;
  }, [workerFactory]);

  const post = useCallback((msg) => {
    setError(null);
    setLoading(true);
    const worker = ensureWorker();
    if (worker) {
      worker.postMessage(msg);
    } else {
      setLoading(false);
    }
  }, [ensureWorker]);

  const terminate = useCallback(() => {
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
      setLoading(false);
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
    };
  }, []);

  return { post, terminate, loading, error };
}
