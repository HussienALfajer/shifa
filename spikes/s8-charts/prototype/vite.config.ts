// A static page: relative paths, so it opens from any folder or host.
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  assetsInclude: ['**/*.bin'],
  plugins: [react(), tailwindcss()],
  server: { port: 5190 },
  build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 2000 },
});
