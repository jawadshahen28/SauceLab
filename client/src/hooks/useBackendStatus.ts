import { useEffect, useState } from 'react';
import { getHealth } from '../services/health';
import type { ConnectionStatus } from '../types/api';

export function useBackendStatus() {
  const [status, setStatus] = useState<ConnectionStatus>('checking');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function check() {
      try {
        await getHealth(controller.signal);
        if (!controller.signal.aborted) setStatus('connected');
      } catch {
        if (!controller.signal.aborted) setStatus('unavailable');
      }
    }
    void check();
    const interval = window.setInterval(() => void check(), 15_000);
    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [attempt]);

  function retry() {
    setStatus('checking');
    setAttempt((current) => current + 1);
  }

  return { status, retry };
}
