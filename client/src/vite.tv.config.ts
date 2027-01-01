import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The dev server serves public/ directly; the main build copies it into dist/.
export default defineConfig({
  publicDir: false,
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname, '.') } },
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    target: 'chrome56',
    outDir: 'public/tv',
    emptyOutDir: false,
    lib: { entry: 'tv/index.tsx', formats: ['iife'], name: 'TvBoard', fileName: () => 'board.js' },
  },
});
