import path from 'path';
import { createRequire } from 'node:module';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Load the CommonJS helper in Node, outside Vite's ESM config bundle.
const { getVersion }: typeof import('../../server/version.js') = createRequire(import.meta.url)('../../server/version.js');
const backend = process.env.VITE_SOCKET_URL || 'http://localhost:3000';

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(getVersion().fullVersion),
  },
  server: {
    port: 5173,
    host: '0.0.0.0',
    proxy: {
      '/api': { target: backend, changeOrigin: true },
      '/media': { target: backend, changeOrigin: true },
      '/socket.io': { target: backend, changeOrigin: true, ws: true },
    },
  },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    }
  }
});
