import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

const OCCT_WASM_GLUE_SUFFIX = '/occt-wasm/dist/occt-wasm.js';
const OCCT_WASM_SVG_SUFFIX = '/occt-wasm/dist/svg.js';
const OCCT_WASM_VIEWS_SUFFIX = '/occt-wasm/dist/views.js';

const PTHREAD_WORKER_URL_PATTERN = 'new URL("occt-wasm.js",import.meta.url)';
const ENVIRONMENT_IS_NODE_PATTERN =
  'var ENVIRONMENT_IS_NODE=globalThis.process?.versions?.node&&globalThis.process?.type!="renderer";';
const TAIL_IS_NODE_PATTERN =
  'var isNode=globalThis.process?.versions?.node&&globalThis.process?.type!="renderer";if(isNode)isPthread=(await import(/* webpackIgnore: true */ "node:worker_threads")).workerData==="em-pthread";';
const NODE_MODULE_IMPORT_PATTERN = 'await import(/* webpackIgnore: true */ "node:module")';

const UNUSED_SVG_STUB =
  'const u=()=>{throw new Error("Unused");};export{u as renderMultiviewSVG,u as renderShapeSVG};';

/**
 * Browser-bundle optimization plugin for `occt-wasm` (ADR 015 §1.3, Analysis A1 §2.2).
 *
 * Must run with `enforce: 'pre'` in `load(id)` on BOTH `plugins` and `worker.plugins`
 * so it executes strictly before Vite's built-in `vite:worker-import-meta-url` transform:
 * 1. Rewrites `new URL("occt-wasm.js",import.meta.url)` -> `import.meta.url` inside
 *    `occt-wasm/dist/occt-wasm.js`, eliminating the duplicate 23.6 KB Brotli worker chunk.
 * 2. Folds browser-unreachable `ENVIRONMENT_IS_NODE` branches to `false` in Vite browser bundles
 *    (Node Vitest never runs through Vite).
 * 3. Stubs unused `occt-wasm/dist/{svg,views}.js` helpers (SJ Cad uses headless
 *    `@sjcad/interchange` exporters, never `occt.renderSVG()`).
 */
export function occtWasmBrowserOptimizePlugin(): Plugin {
  return {
    name: 'sjcad-occt-wasm-browser-optimize',
    enforce: 'pre',
    load(id) {
      const cleanId = id.split('?')[0]!.replaceAll('\\', '/');
      if (cleanId.endsWith(OCCT_WASM_GLUE_SUFFIX)) {
        let code = readFileSync(cleanId, 'utf8');
        code = code.replaceAll(PTHREAD_WORKER_URL_PATTERN, 'import.meta.url');
        code = code.replace(ENVIRONMENT_IS_NODE_PATTERN, 'var ENVIRONMENT_IS_NODE=false;');
        code = code.replace(TAIL_IS_NODE_PATTERN, '');
        code = code.replaceAll(NODE_MODULE_IMPORT_PATTERN, '({})');
        return code;
      }
      if (cleanId.endsWith(OCCT_WASM_SVG_SUFFIX) || cleanId.endsWith(OCCT_WASM_VIEWS_SUFFIX)) {
        return UNUSED_SVG_STUB;
      }
      return null;
    },
  };
}
