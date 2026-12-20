import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { createReadStream, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const demoFiles: Readonly<Record<string, string>> = {
  'burger.mp4': 'video/mp4', 'chili.mp4': 'video/mp4',
  'burger.webp': 'image/webp', 'chili.webp': 'image/webp'
};
const demoDirectory = fileURLToPath(new URL('../experiments-v2/assets/', import.meta.url));

// The supplied schematic clips remain outside public/ and production builds.
const localExperimentDemos = {
  name: 'local-experiment-demos', apply: 'serve' as const,
  configureServer(server: { middlewares: { use: (path: string, handler: (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => void) => void } }) {
    server.middlewares.use('/__dev/experiments-v2', (req, res) => {
      const hostname = req.headers.host?.split(':')[0];
      const name = req.url?.split('?')[0]?.replace(/^\//, '') ?? '';
      if (!['localhost', '127.0.0.1'].includes(hostname ?? '') || !Object.hasOwn(demoFiles, name)) { res.writeHead(404).end(); return; }
      const path = resolve(demoDirectory, name);
      let size: number;
      try { size = statSync(path).size; } catch { res.writeHead(404).end(); return; }
      res.setHeader('Content-Type', demoFiles[name]!);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Accept-Ranges', 'bytes');
      const match = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
      if (match) {
        const start = Number(match[1]), end = match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
        if (start >= size || end < start) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end(); return; }
        res.writeHead(206, { 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
        createReadStream(path, { start, end }).pipe(res);
      } else { res.writeHead(200, { 'Content-Length': size }); createReadStream(path).pipe(res); }
    });
  }
};

export default defineConfig({
  plugins: [react(), tailwindcss(), localExperimentDemos],
  build: {
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: 'validation', test: /node_modules[\\/]zod/ }] } }
    }
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    allowedHosts: ['beautiful-dates-mind-coal.trycloudflare.com'],
    proxy: { '/api': { target: 'http://127.0.0.1:5000', changeOrigin: true } }
  }
});
