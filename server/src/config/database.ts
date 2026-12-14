import mongoose from 'mongoose';
import { env } from './env.js';

mongoose.set('bufferCommands', false);
mongoose.set('autoIndex', false);
export type DatabaseStatus = 'connected' | 'disconnected' | 'not_configured';
let pending: Promise<boolean> | undefined;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let stopping = false;
let started = false;

mongoose.connection.on('connected', () => console.info('MongoDB connected'));
mongoose.connection.on('disconnected', () => console.info('MongoDB disconnected'));
mongoose.connection.on('error', () => console.error('MongoDB connection error; sensitive details withheld'));

export function databaseStatus(): DatabaseStatus {
  if (!env.MONGODB_URI) return 'not_configured';
  return mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
}

export async function connectDatabase(): Promise<boolean> {
  if (stopping || !env.MONGODB_URI) return false;
  if (mongoose.connection.readyState === 1) return true;
  if (pending) return pending;
  pending = (async () => {
    try {
      await mongoose.connect(env.MONGODB_URI, {
        serverSelectionTimeoutMS: 5000, connectTimeoutMS: 5000, socketTimeoutMS: 10_000,
        heartbeatFrequencyMS: 5000, maxPoolSize: 5, minPoolSize: 0, autoCreate: false
      });
      return true;
    } catch {
      console.error('MongoDB connection unavailable; API remains online');
      return false;
    } finally { pending = undefined; }
  })();
  return pending;
}

export function startDatabase() {
  if (started) return;
  started = true;
  stopping = false;
  if (!env.MONGODB_URI) { console.info('MongoDB not configured; product API will report unavailable'); return; }
  const attempt = async () => {
    const connected = await connectDatabase();
    if (!connected && !stopping) { retryTimer = setTimeout(() => void attempt(), 30_000); retryTimer.unref(); }
  };
  void attempt();
}

export async function databaseReadiness(): Promise<DatabaseStatus> {
  const status = databaseStatus();
  if (status !== 'connected') return status;
  try {
    const database = mongoose.connection.db;
    if (!database) return 'disconnected';
    await database.admin().command({ ping: 1, maxTimeMS: 2000 });
    return mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  } catch { return 'disconnected'; }
}

export async function disconnectDatabase() {
  stopping = true;
  started = false;
  if (retryTimer) clearTimeout(retryTimer);
  if (pending) await pending;
  await mongoose.disconnect();
}
