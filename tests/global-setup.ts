import { setTimeout } from 'node:timers/promises';

export default async function globalSetup() {
  // Vite can be available before the watched backend finishes loading shared code.
  // Liveness, not DB readiness, is the prerequisite for credential-free browser tests.
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch('http://localhost:5000/api/health', { signal: AbortSignal.timeout(1000) });
      const data = await response.json() as { status?: string; service?: string };
      if (response.ok && data.status === 'ok' && data.service === 'SauceLab API') return;
    } catch { /* Wait for process startup/restart, never require MongoDB. */ }
    await setTimeout(200);
  }
  throw new Error('SauceLab API did not become available at port 5000. Start the backend before browser tests.');
}
