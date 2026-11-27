import { defineConfig } from 'vite';
import { occtWasmBrowserOptimizePlugin } from './occt-wasm-vite-plugin.js';
import { sjcadPwaSwPlugin } from './pwa-sw-plugin.js';
import { threeBrowserVitePlugin } from './three-browser-vite-plugin.js';

const COOP_COEP_HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
} as const;

export default defineConfig({
  plugins: [threeBrowserVitePlugin(), occtWasmBrowserOptimizePlugin(), sjcadPwaSwPlugin()],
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
    target: 'esnext',
  },
  server: {
    headers: COOP_COEP_HEADERS,
    fs: {
      allow: ['../..'],
    },
  },
  preview: {
    headers: COOP_COEP_HEADERS,
  },
});
