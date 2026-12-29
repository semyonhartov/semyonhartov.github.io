import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const ROOT_DIR = fileURLToPath(new URL('.', import.meta.url));

/**
 * Copies dist/index.html -> dist/404.html so GitHub Pages serves the React Router SPA
 * directly for /news, /projects, /trackadvent, /roulette, /_template, /admin without 404.
 */
function ghPagesSpaPlugin(): Plugin {
  return {
    name: 'gh-pages-spa-404',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(ROOT_DIR, 'dist');
      const indexHtml = path.join(distDir, 'index.html');
      const fallback404 = path.join(distDir, '404.html');
      if (fs.existsSync(indexHtml)) {
        fs.copyFileSync(indexHtml, fallback404);
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), ghPagesSpaPlugin()],
  base: '/',
  build: {
    outDir: 'dist',
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          motion: ['framer-motion'],
          supabase: ['@supabase/supabase-js'],
          'm3-color': ['@material/material-color-utilities'],
        },
      },
    },
  },
});
