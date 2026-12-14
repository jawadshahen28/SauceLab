import { env } from './env.js';

const clientUrl = new URL(env.CLIENT_URL);
const trustedOrigins = new Set([clientUrl.origin]);

if (env.NODE_ENV === 'development') {
  // Trust only the current preview tunnel; never all trycloudflare.com origins.
  trustedOrigins.add('https://beautiful-dates-mind-coal.trycloudflare.com');
  const port = clientUrl.port ? `:${clientUrl.port}` : '';
  trustedOrigins.add(`${clientUrl.protocol}//localhost${port}`);
  trustedOrigins.add(`${clientUrl.protocol}//127.0.0.1${port}`);
}

export const isTrustedClientOrigin = (origin: string | undefined): boolean =>
  origin !== undefined && trustedOrigins.has(origin);
