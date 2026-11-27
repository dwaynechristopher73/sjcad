import { defineConfig } from 'vite';
import { sjcadPwaSwPlugin } from './pwa-sw-plugin.js';

const COOP_COEP_HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
} as const;

export default defineConfig({
  plugins: [sjcadPwaSwPlugin()],
  optimizeDeps: {
    exclude: ['occt-wasm'],
  },
  worker: {
    format: 'es',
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
