import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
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
