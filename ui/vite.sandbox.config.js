import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// Judge sandbox: the same UI and the same backend code, with @forge/* swapped for in-browser stand-ins and the
// Atlassian site replaced by the in-memory one the tests use. Static output for GitHub Pages.
const here = (p) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: here('./sandbox'),
  publicDir: here('./public'),
  base: './',
  plugins: [react()],
  resolve: {
    alias: {
      '@engine': here('../src/engine'),
      '@forge/bridge': here('./sandbox/bridge.js'),
      '@forge/api': here('./sandbox/forge-api.js'),
      '@forge/resolver': here('./sandbox/forge-resolver.js'),
      '@forge/llm': here('./sandbox/forge-llm.js'),
      '@forge/kvs': here('./sandbox/forge-kvs.js'),
      '@forge/teamwork-graph': here('./sandbox/forge-teamwork-graph.js'),
    },
  },
  server: { fs: { allow: [here('..')] } },
  build: { outDir: here('./sandbox-dist'), emptyOutDir: true, sourcemap: false },
});
