import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { occtWasmBrowserOptimizePlugin } from './occt-wasm-vite-plugin.js';
import { threeBrowserVitePlugin } from './three-browser-vite-plugin.js';

const APP_DIR = path.dirname(fileURLToPath(import.meta.url));
const PERF_ROOT = path.join(APP_DIR, 'perf');
const PERF_OUT_DIR = path.join(APP_DIR, 'perf-dist');
const COOP_COEP_HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
} as const;

export default defineConfig({
  root: PERF_ROOT,
  plugins: [threeBrowserVitePlugin({ trackRenderInfo: true }), occtWasmBrowserOptimizePlugin()],
  optimizeDeps: {
    exclude: ['occt-wasm'],
  },
  worker: {
    format: 'es',
    plugins: () => [occtWasmBrowserOptimizePlugin()],
  },
  esbuild: {
    legalComments: 'none',
  },
  build: {
    outDir: PERF_OUT_DIR,
    emptyOutDir: true,
    target: 'esnext',
    rollupOptions: {
      input: path.join(PERF_ROOT, 'viewport-bench.html'),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 4174,
    strictPort: true,
    headers: COOP_COEP_HEADERS,
  },
  preview: {
    host: '127.0.0.1',
    port: 4174,
    strictPort: true,
    headers: COOP_COEP_HEADERS,
  },
});
