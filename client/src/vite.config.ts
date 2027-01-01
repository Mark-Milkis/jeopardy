import path from 'path';
import { createRequire } from 'node:module';
import { defineConfig, type Connect } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Load the CommonJS helper in Node, outside Vite's ESM config bundle.
const { getVersion }: typeof import('../../server/version.js') = createRequire(import.meta.url)('../../server/version.js');
const backend = process.env.VITE_SOCKET_URL || 'http://localhost:3000';

// Serve the TV HTML before Vite resolves /tv to tv/index.tsx or the SPA.
function tvEntry({ middlewares }: { middlewares: Connect.Server }) {
  middlewares.use((req, _res, next) => {
    if (/^\/tv\/?(\?|$)/.test(req.url || '')) req.url = '/tv/index.html';
    next();
  });
}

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
  plugins: [react(), tailwindcss(), { name: 'tv-entry', configureServer: tvEntry, configurePreviewServer: tvEntry }],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    }
  }
});
