import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

const THREE_MODULE_SUFFIX = '/three/build/three.module.js';

/**
 * 13 browser-unused ShaderLib material templates (26 vert/frag GLSL entries) in `three@0.175.0`.
 * SJ Cad uses strictly 5 Three.js materials (`MeshStandardMaterial`, `MeshBasicMaterial`,
 * `LineBasicMaterial`, `LineDashedMaterial`, `PointsMaterial`), so `meshbasic`, `meshphysical`
 * (`standard`/`physical`), `linedashed`, and `points` stay 100% intact.
 */
const UNUSED_SHADER_LIB_KEYS = [
  'background_vert',
  'background_frag',
  'backgroundCube_vert',
  'backgroundCube_frag',
  'cube_vert',
  'cube_frag',
  'depth_vert',
  'depth_frag',
  'distanceRGBA_vert',
  'distanceRGBA_frag',
  'equirect_vert',
  'equirect_frag',
  'meshlambert_vert',
  'meshlambert_frag',
  'meshmatcap_vert',
  'meshmatcap_frag',
  'meshnormal_vert',
  'meshnormal_frag',
  'meshphong_vert',
  'meshphong_frag',
  'meshtoon_vert',
  'meshtoon_frag',
  'shadow_vert',
  'shadow_frag',
  'sprite_vert',
  'sprite_frag',
] as const;

/**
 * Browser-unused `ShaderChunk` GLSL string vars in `three@0.175.0` (A2 §2.2 Lever 1D + verified
 * `#ifdef`-only dead texture/clipping/logdepthbuf/dithering chunks).
 * Every entry is either referenced exclusively by the 13 blanked `ShaderLib` templates or
 * completely wrapped inside `#ifdef USE_*` / `#if NUM_CLIPPING_PLANES > 0` guards that are
 * never enabled by SJ Cad's viewport (0 textures, 0 clipping planes, 0 logdepthbuf, 0 fog/XR/shadows).
 */
const UNUSED_SHADER_CHUNK_VARS = [
  'alphahash_fragment',
  'alphahash_pars_fragment',
  'alphamap_fragment',
  'alphamap_pars_fragment',
  'alphatest_fragment',
  'alphatest_pars_fragment',
  'aomap_fragment',
  'aomap_pars_fragment',
  'batching_pars_vertex',
  'batching_vertex',
  'bsdfs',
  'bumpmap_pars_fragment',
  'clearcoat_normal_fragment_begin',
  'clearcoat_normal_fragment_maps',
  'clearcoat_pars_fragment',
  'clipping_planes_fragment',
  'clipping_planes_pars_fragment',
  'clipping_planes_pars_vertex',
  'clipping_planes_vertex',
  'cube_uv_reflection_fragment',
  'displacementmap_pars_vertex',
  'displacementmap_vertex',
  'dithering_fragment',
  'dithering_pars_fragment',
  'emissivemap_fragment',
  'emissivemap_pars_fragment',
  'envmap_common_pars_fragment',
  'envmap_fragment',
  'envmap_pars_fragment',
  'envmap_pars_vertex',
  'envmap_physical_pars_fragment',
  'envmap_vertex',
  'fog_fragment',
  'fog_pars_fragment',
  'fog_pars_vertex',
  'fog_vertex',
  'gradientmap_pars_fragment',
  'iridescence_fragment',
  'iridescence_pars_fragment',
  'lightmap_pars_fragment',
  'lights_lambert_fragment',
  'lights_lambert_pars_fragment',
  'lights_phong_fragment',
  'lights_phong_pars_fragment',
  'lights_toon_fragment',
  'lights_toon_pars_fragment',
  'logdepthbuf_fragment',
  'logdepthbuf_pars_fragment',
  'logdepthbuf_pars_vertex',
  'logdepthbuf_vertex',
  'map_fragment',
  'map_pars_fragment',
  'metalnessmap_pars_fragment',
  'morphcolor_vertex',
  'morphinstance_vertex',
  'morphnormal_vertex',
  'morphtarget_pars_vertex',
  'morphtarget_vertex',
  'normalmap_pars_fragment',
  'roughnessmap_pars_fragment',
  'shadowmap_pars_fragment',
  'shadowmap_pars_vertex',
  'shadowmap_vertex',
  'shadowmask_pars_fragment',
  'skinbase_vertex',
  'skinning_pars_vertex',
  'skinning_vertex',
  'skinnormal_vertex',
  'specularmap_pars_fragment',
  'transmission_fragment',
  'transmission_pars_fragment',
  'uv_pars_fragment',
  'uv_pars_vertex',
  'uv_vertex',
] as const;

interface SubsystemStubSpec {
  readonly label: string;
  readonly header: string;
  readonly minOriginalChars: number;
  readonly replacement: string;
}

/**
 * Browser-unused WebGLRenderer subsystems stubbed with exact property contracts (A2 §2.2 Lever 1E
 * plus `WebGLClipping` & `WebGLCubeMaps`, both 0-reference in SJ Cad's viewport).
 * Stubbing `WebXRManager` also enables Rollup to tree-shake `WebXRController` from `three.core.js`,
 * and stubbing `WebGLCubeMaps` enables Rollup to tree-shake `WebGLCubeRenderTarget` / `CubeCamera`.
 */
const UNUSED_WEBGL_SUBSYSTEMS: readonly SubsystemStubSpec[] = [
  {
    label: 'WebGLClipping',
    header: 'function WebGLClipping( properties ) {',
    minOriginalChars: 3000,
    replacement:
      'function WebGLClipping() { this.uniform = { value: null, needsUpdate: false }; this.numPlanes = 0; this.numIntersection = 0; this.init = function () { return false; }; this.beginShadows = function () {}; this.endShadows = function () {}; this.setGlobalState = function () {}; this.setState = function () {}; }',
  },
  {
    label: 'WebGLCubeMaps',
    header: 'function WebGLCubeMaps( renderer ) {',
    minOriginalChars: 1500,
    replacement:
      'function WebGLCubeMaps() { return { get( texture ) { return texture; }, dispose() {} }; }',
  },
  {
    label: 'PMREMGenerator',
    header: 'class PMREMGenerator {',
    minOriginalChars: 8000,
    replacement:
      'class PMREMGenerator { constructor() {} fromScene() { return null; } fromEquirectangular() { return null; } fromCubemap() { return null; } compileCubemapShader() {} compileEquirectangularShader() {} dispose() {} }',
  },
  {
    label: 'WebGLCubeUVMaps',
    header: 'function WebGLCubeUVMaps( renderer ) {',
    minOriginalChars: 2000,
    replacement:
      'function WebGLCubeUVMaps() { return { get( texture ) { return texture; }, dispose() {} }; }',
  },
  {
    label: 'WebGLMorphtargets',
    header: 'function WebGLMorphtargets( gl, capabilities, textures ) {',
    minOriginalChars: 2500,
    replacement: 'function WebGLMorphtargets() { return { update() {} }; }',
  },
  {
    label: 'WebGLShadowMap',
    header: 'function WebGLShadowMap( renderer, objects, capabilities ) {',
    minOriginalChars: 8000,
    replacement:
      'function WebGLShadowMap() { this.enabled = false; this.autoUpdate = true; this.needsUpdate = false; this.type = PCFShadowMap; this.render = function () {}; }',
  },
  {
    label: 'WebXRDepthSensing',
    header: 'class WebXRDepthSensing {',
    minOriginalChars: 1500,
    replacement:
      'class WebXRDepthSensing { constructor() { this.texture = null; this.mesh = null; this.depthNear = 0; this.depthFar = 0; } init() {} getMesh() { return null; } reset() {} getDepthInMeters() { return 0; } }',
  },
  {
    label: 'WebXRManager',
    header: 'class WebXRManager extends EventDispatcher {',
    minOriginalChars: 15000,
    replacement:
      'class WebXRManager extends EventDispatcher { constructor() { super(); this.cameraAutoUpdate = true; this.enabled = false; this.isPresenting = false; } getCamera() { return null; } getDepthSensingMesh() { return null; } getEnvironmentBlendMode() { return undefined; } hasDepthSensing() { return false; } updateCamera() {} setAnimationLoop() {} dispose() {} }',
  },
];

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Find the matching closing brace index for a top-level JS class/function block starting at
 * `startIndex` (which must contain an opening `{`). Handles single/double/template strings
 * and line/block comments so braces inside literals never skew depth.
 */
function findMatchingBlockEnd(source: string, startIndex: number, label: string): number {
  const openBrace = source.indexOf('{', startIndex);
  if (openBrace === -1) {
    throw new Error(`[sjcad-three-browser-optimize] Could not find opening brace for ${label}`);
  }
  let depth = 0;
  let i = openBrace;
  const len = source.length;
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
  throw new Error(`[sjcad-three-browser-optimize] Unterminated block while pruning ${label}`);
}

function assertSingleMatch(source: string, re: RegExp, label: string): RegExpExecArray {
  const flags = re.flags.includes('g') ? re.flags : `${re.flags}g`;
  const globalRe = new RegExp(re.source, flags);
  const matches = [...source.matchAll(globalRe)];
  if (matches.length !== 1) {
    throw new Error(
      `[sjcad-three-browser-optimize] Expected exactly 1 match for ${label}, found ${String(matches.length)} (check Three.js version upgrade)`,
    );
  }
  return matches[0]!;
}

/**
 * Browser-bundle structural reclamation plugin for `three@0.175.0` (ADR 016 §1, Analysis A2 §2.2
 * Levers 1D & 1E). Runs strictly at `enforce: 'pre'` in `load(id)` for Vite browser builds with
 * exact-match build-time assertions so future Three.js upgrades fail loudly instead of silently
 * skipping replacements or corrupting shaders.
 */
export function threeBrowserVitePlugin(): Plugin {
  return {
    name: 'sjcad-three-browser-optimize',
    enforce: 'pre',
    load(id) {
      const cleanId = id.split('?')[0]!.replaceAll('\\', '/');
      if (!cleanId.endsWith(THREE_MODULE_SUFFIX)) {
        return null;
      }

      let code = readFileSync(cleanId, 'utf8');

      // Lever 1D-a: Blank 13 unused ShaderLib templates (26 vert/frag vars) via ShaderChunk map.
      const chunkMapMatch = assertSingleMatch(
        code,
        /const ShaderChunk = \{[\s\S]*?\n\};/,
        'ShaderChunk object',
      );
      const chunkMapSource = chunkMapMatch[0];
      let blankedTemplates = 0;
      for (const shaderKey of UNUSED_SHADER_LIB_KEYS) {
        const keyMatch = assertSingleMatch(
          chunkMapSource,
          new RegExp(`^\\t${escapeRegExp(shaderKey)}:\\s*([a-zA-Z0-9_$]+),?\\s*$`, 'm'),
          `ShaderChunk.${shaderKey}`,
        );
        const varName = keyMatch[1]!;
        const declRe = new RegExp(
          `^const ${escapeRegExp(varName)} = "(?:[^"\\\\]|\\\\.)*";$`,
          'm',
        );
        assertSingleMatch(code, declRe, `ShaderLib template ${shaderKey} (${varName})`);
        code = code.replace(declRe, `const ${varName} = "";`);
        blankedTemplates++;
      }
      if (blankedTemplates !== UNUSED_SHADER_LIB_KEYS.length) {
        throw new Error(
          `[sjcad-three-browser-optimize] Lever 1D template count mismatch: ${String(blankedTemplates)} !== ${String(UNUSED_SHADER_LIB_KEYS.length)}`,
        );
      }

      // Lever 1D-b: Blank 47 unused ShaderChunk GLSL string declarations.
      let blankedChunks = 0;
      for (const chunkName of UNUSED_SHADER_CHUNK_VARS) {
        const declRe = new RegExp(
          `^var ${escapeRegExp(chunkName)} = "(?:[^"\\\\]|\\\\.)*";$`,
          'm',
        );
        assertSingleMatch(code, declRe, `ShaderChunk var ${chunkName}`);
        code = code.replace(declRe, `var ${chunkName} = "";`);
        blankedChunks++;
      }
      if (blankedChunks !== UNUSED_SHADER_CHUNK_VARS.length) {
        throw new Error(
          `[sjcad-three-browser-optimize] Lever 1D chunk count mismatch: ${String(blankedChunks)} !== ${String(UNUSED_SHADER_CHUNK_VARS.length)}`,
        );
      }

      // Lever 1E: Replace 6 unused WebGLRenderer subsystems with exact-contract stubs.
      let stubbedSubsystems = 0;
      for (const spec of UNUSED_WEBGL_SUBSYSTEMS) {
        const headerRe = new RegExp(`^${escapeRegExp(spec.header)}`, 'm');
        const match = assertSingleMatch(code, headerRe, `WebGL subsystem ${spec.label}`);
        const startIdx = match.index;
        const endIdx = findMatchingBlockEnd(code, startIdx, spec.label);
        const originalLen = endIdx - startIdx;
        if (originalLen < spec.minOriginalChars) {
          throw new Error(
            `[sjcad-three-browser-optimize] Lever 1E ${spec.label} block unexpectedly small (${String(originalLen)} < ${String(spec.minOriginalChars)})`,
          );
        }
        code = `${code.slice(0, startIdx)}${spec.replacement}${code.slice(endIdx)}`;
        stubbedSubsystems++;
      }
      if (stubbedSubsystems !== UNUSED_WEBGL_SUBSYSTEMS.length) {
        throw new Error(
          `[sjcad-three-browser-optimize] Lever 1E subsystem count mismatch: ${String(stubbedSubsystems)} !== ${String(UNUSED_WEBGL_SUBSYSTEMS.length)}`,
        );
      }

      return code;
    },
  };
}
