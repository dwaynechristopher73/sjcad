import { defineConfig } from 'vite';
import { knowledgePackVitePlugin } from './knowledge-pack-vite-plugin.js';
import { occtWasmBrowserOptimizePlugin } from './occt-wasm-vite-plugin.js';
import { sjcadPwaSwPlugin } from './pwa-sw-plugin.js';
import { threeBrowserVitePlugin } from './three-browser-vite-plugin.js';

const COOP_COEP_HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
} as const;

export default defineConfig({
  plugins: [
    knowledgePackVitePlugin(),
    threeBrowserVitePlugin(),
    occtWasmBrowserOptimizePlugin(),
    sjcadPwaSwPlugin(),
  ],
  optimizeDeps: {
    exclude: ['occt-wasm'],
  },
  worker: {
    format: 'es',
    plugins: () => [knowledgePackVitePlugin(), occtWasmBrowserOptimizePlugin()],
    rollupOptions: {
      treeshake: {
        propertyReadSideEffects: false,
        tryCatchDeoptimization: false,
        unknownGlobalSideEffects: false,
      },
    },
  },
  esbuild: {
    legalComments: 'none',
  },
  build: {
    target: 'esnext',
    modulePreload: { polyfill: false },
    rollupOptions: {
      treeshake: {
        propertyReadSideEffects: false,
        tryCatchDeoptimization: false,
        unknownGlobalSideEffects: false,
      },
    },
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
