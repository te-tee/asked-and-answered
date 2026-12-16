import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// Forge serves Custom UI from a relative path inside an iframe, so the base must be relative.
// `@engine` is the backend's pure engine (src/engine), shared with the UI and the judge sandbox.
export default defineConfig({
  plugins: [react()],
  base: './',
  resolve: { alias: { '@engine': fileURLToPath(new URL('../src/engine', import.meta.url)) } },
  server: { fs: { allow: ['..'] } },
  build: { outDir: 'dist', emptyOutDir: true, sourcemap: false },
});
