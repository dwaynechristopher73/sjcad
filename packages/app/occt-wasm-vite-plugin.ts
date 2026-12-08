import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

const OCCT_WASM_GLUE_SUFFIX = '/occt-wasm/dist/occt-wasm.js';
const OCCT_WASM_INDEX_SUFFIX = '/occt-wasm/dist/index.js';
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
 * Explicit denylist of proven-unused `OcctKernel` TS wrapper methods in `occt-wasm/dist/index.js`
 * pruned strictly inside Vite browser builds (ADR 016 §1, Analysis A2 §2.2 Lever 4A; Node Vitest
 * never runs through Vite).
 *
 * INVARIANT: NEVER add any method called by `packages/kernel/src/adapter/occt-wasm-kernel.ts` or
 * Wave 6 Seam Prep / Wave 15 G-11 #3 / Wave 16 INFRA-WASM-2 / Wave 20 INFRA-WASM-3 (`makeWire`,
 * `healWire`, `makeFace`, `addHolesInFace`, `interpolatePoints`, `makeArcEdge`, `makeLineEdge`,
 * `makeCircleEdge`, `wireframe`, `loft`, `sweepFull`, `distanceBetween`, `projectEdges`, `located`,
 * `xcaf*` incl. `xcafAddGeomToleranceEx`, `xcafGetGeomTolerancesEx`, `xcafGetDatums`, `checkpoint`,
 * `releaseSince`, `copy`, `offsetFacesWithHistory`, `defeatureWithHistory`, `moveFacesWithHistory`,
 * `gtransformWithHistory`, `getBoundingBox` / `BRepBndLib::AddOptimal`, etc.). Keep history-less
 * `'generalTransform'` and `'defeature'` pruned below — SJ Cad uses their `*WithHistory`
 * counterparts exclusively, and keep `0` `xcaf*` methods in `UNUSED_OCCT_KERNEL_METHODS`.
 */
const UNUSED_OCCT_KERNEL_METHODS = [
  'makeBoxFromCorners',
  'makeEllipsoid',
  'makeRectangle',
  'fuse',
  'common',
  'intersect',
  'section',
  'sectionPlane',
  'fuseAll',
  'cutAll',
  'intersectionCells',
  'fillet',
  'chamfer',
  'chamferDistAngle',
  'chamferAsymmetric',
  'draft',
  'pipe',
  'simplePipe',
  'sweep',
  'sweepPipeShell',
  'sweepOriented',
  'sweepAdvanced',
  'makeEdge',
  'makeCircleArc',
  'makeEllipseEdge',
  'makeEllipseArc',
  'makeTangentArc',
  'makeHelixWire',
  'makeNonPlanarFace',
  'makeSolid',
  'buildSolidFromFaces',
  'buildTriFace',
  'makeNullShape',
  'alignX',
  'alignY',
  'alignZ',
  'scale',
  'generalTransform',
  'linearPattern',
  'circularPattern',
  'composeTransform',
  'translateBatch',
  'booleanPipeline',
  'queryBatch',
  'filletBatch',
  'transformBatch',
  'rotateBatch',
  'scaleBatch',
  'mirrorBatch',
  'isCompSolid',
  'isShell',
  'isVertex',
  'downcast',
  'isEqual',
  'sharedEdges',
  'adjacentFaces',
  'iterShapes',
  'hasTriangulation',
  'meshBatch',
  'fromBREP',
  'toBREPBinary',
  'fromBREPBinary',
  'cacheStep',
  'loadCached',
  'containsPoint',
  'getLinearCenterOfMass',
  'vertexPosition',
  'reverseSurfaceU',
  'getFaceCylinderData',
  'curveIsPeriodic',
  'projectPointOnEdge',
  'approximatePoints',
  'curveDegreeElevate',
  'curveKnotInsert',
  'curveKnotRemove',
  'curveSplit',
  'liftCurve2dToPlane',
  'toSVG',
  'toMultiviewSVG',
  'defeature',
  'simplify',
  'filletVariable',
  'pipeWithHistory',
  'unifySameDomainWithHistory',
  'fuseWithHistory',
  'cutWithHistory',
  'intersectWithHistory',
  'buildExtrusionLaw',
  'trimLaw',
  'sweepWithLaw',
  'fixShape',
  'unifySameDomain',
  'unifySameDomainWithin',
  'removeDegenerateEdges',
  'buildCurves3d',
  'fixWireOnFace',
  'releaseAll',
  'describe',
  'getRawKernel',
] as const;

function findMethodBlockEnd(source: string, startIndex: number, methodName: string): number {
  // First advance past the balanced parameter list `(...)` so default object params like
  // `up = { x: 0, y: 0, z: 1 }` are never mistaken for the method body opening brace.
  const openParen = source.indexOf('(', startIndex);
  if (openParen === -1) {
    throw new Error(
      `[sjcad-occt-wasm-browser-optimize] Could not find parameter list for OcctKernel.${methodName}`,
    );
  }
  let parenDepth = 0;
  let bodySearchStart = -1;
  const len = source.length;
  for (let p = openParen; p < len; p++) {
    const ch = source[p]!;
    if (ch === '(') {
      parenDepth++;
    } else if (ch === ')') {
      parenDepth--;
      if (parenDepth === 0) {
        bodySearchStart = p + 1;
        break;
      }
    }
  }
  if (bodySearchStart === -1) {
    throw new Error(
      `[sjcad-occt-wasm-browser-optimize] Unterminated parameter list for OcctKernel.${methodName}`,
    );
  }
  const openBrace = source.indexOf('{', bodySearchStart);
  if (openBrace === -1) {
    throw new Error(
      `[sjcad-occt-wasm-browser-optimize] Could not find opening brace for OcctKernel.${methodName}`,
    );
  }
  let depth = 0;
  let i = openBrace;
  while (i < len) {
    const ch = source[i]!;
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      i++;
      while (i < len) {
        const c = source[i]!;
        if (c === '\\') {
          i += 2;
          continue;
        }
        if (c === quote) {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (ch === '/' && source[i + 1] === '/') {
      const nl = source.indexOf('\n', i + 2);
      i = nl === -1 ? len : nl + 1;
      continue;
    }
    if (ch === '/' && source[i + 1] === '*') {
      const endComment = source.indexOf('*/', i + 2);
      i = endComment === -1 ? len : endComment + 2;
      continue;
    }
    if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return i + 1;
      }
    }
    i++;
  }
  throw new Error(
    `[sjcad-occt-wasm-browser-optimize] Could not locate closing brace for OcctKernel.${methodName}`,
  );
}

function pruneOcctKernelMethods(source: string): string {
  let code = source;
  let pruned = 0;
  for (const methodName of UNUSED_OCCT_KERNEL_METHODS) {
    const headerRe = new RegExp(`^    (?:async )?${methodName}\\([^\\n]*\\) \\{`, 'gm');
    const matches = [...code.matchAll(headerRe)];
    if (matches.length !== 1) {
      throw new Error(
        `[sjcad-occt-wasm-browser-optimize] Expected exactly 1 OcctKernel.${methodName} method in occt-wasm/dist/index.js, found ${String(matches.length)}`,
      );
    }
    const startIdx = matches[0]!.index;
    const endIdx = findMethodBlockEnd(code, startIdx, methodName);
    code = `${code.slice(0, startIdx)}${code.slice(endIdx)}`;
    pruned++;
  }
  if (pruned !== UNUSED_OCCT_KERNEL_METHODS.length) {
    throw new Error(
      `[sjcad-occt-wasm-browser-optimize] Pruned ${String(pruned)} !== ${String(UNUSED_OCCT_KERNEL_METHODS.length)} OcctKernel methods`,
    );
  }
  return code;
}

/**
 * Browser-bundle optimization plugin for `occt-wasm`
 * (ADR 015 §1.3, Analysis A1 §2.2, ADR 016 §1, Analysis A2 §2.2 Lever 4A).
 *
 * NOTE: `clipper2-ts/dist/{RectClip,Minkowski}.js` MUST NOT be stubbed — `M4.3` hide nesting
 * (`packages/leather/src/nesting/nfp.ts`) calls `clipper2-ts::minkowskiDiff` and `M4.4` tiled
 * belt export (`packages/interchange/src/2d/tiled-export.ts`) calls `clipper2-ts::rectClip`!
 *
 * Must run with `enforce: 'pre'` in `load(id)` on BOTH `plugins` and `worker.plugins`
 * so it executes strictly before Vite's built-in `vite:worker-import-meta-url` transform:
 * 1. Rewrites `new URL("occt-wasm.js",import.meta.url)` -> `import.meta.url` inside
 *    `occt-wasm/dist/occt-wasm.js`, eliminating the duplicate 23.6 KB Brotli worker chunk.
 * 2. Folds browser-unreachable `ENVIRONMENT_IS_NODE` branches to `false` in Vite browser bundles
 *    (Node Vitest never runs through Vite).
 * 3. Stubs unused `occt-wasm/dist/{svg,views}.js` helpers (SJ Cad uses headless
 *    `@sjcad/interchange` exporters, never `occt.renderSVG()`).
 * 4. Prunes an explicit denylist of proven-unused `OcctKernel` TS wrapper methods in
 *    `occt-wasm/dist/index.js` strictly in Vite browser builds (A2 Lever 4A).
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
      if (cleanId.endsWith(OCCT_WASM_INDEX_SUFFIX)) {
        const raw = readFileSync(cleanId, 'utf8');
        return pruneOcctKernelMethods(raw);
      }
      if (cleanId.endsWith(OCCT_WASM_SVG_SUFFIX) || cleanId.endsWith(OCCT_WASM_VIEWS_SUFFIX)) {
        return UNUSED_SVG_STUB;
      }
      return null;
    },
  };
}
