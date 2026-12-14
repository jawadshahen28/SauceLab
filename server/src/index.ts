import { createServer } from 'node:http';
import { app } from './app.js';
import { env } from './config/env.js';
import { startDatabase, disconnectDatabase } from './config/database.js';

const server = createServer(app);

server.on('error', (error: NodeJS.ErrnoException) => {
  console.error(`Server could not start (${error.code ?? 'unknown error'})`);
  process.exitCode = 1;
});

const listenHost = env.NODE_ENV === 'development' ? '127.0.0.1' : undefined;

server.listen(env.PORT, listenHost, () => {
  console.info(`SauceLab API listening on http://localhost:${env.PORT}`);
  startDatabase();
});

let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  setTimeout(() => process.exit(1), 10_000).unref();
  await Promise.all([new Promise<void>((resolve) => server.close(() => resolve())), disconnectDatabase()]);
  process.exit(0);
}

process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
