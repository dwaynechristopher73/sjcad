import { defineConfig } from 'vite';
import { sjcadPwaSwPlugin } from './pwa-sw-plugin.js';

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
    fs: {
      allow: ['../..'],
    },
  },
});
