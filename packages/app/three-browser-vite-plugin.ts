import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

const THREE_MODULE_SUFFIX = '/three/build/three.module.js';
const THREE_CORE_SUFFIX = '/three/build/three.core.js';
const THREE_ORBIT_CONTROLS_SUFFIX = '/three/examples/jsm/controls/OrbitControls.js';

/**
 * Exact count of browser-unused `toJSON` / `fromJSON` serialization methods in `three@0.175.0`
 * `three.core.js` (ADR 017 / Analysis A3 Lever `1G`: 43 `toJSON` + 15 `fromJSON` = 58).
 */
const EXPECTED_CORE_JSON_METHOD_COUNT = 58;

/**
 * Exact count of 100%-sound AST-verified unreachable class methods across `three@0.175.0`
 * `three.core.js` (Lever `1S`: 121 method names verified zero-call across `packages/app/src`,
 * `OrbitControls.js`, post-plugin `three.module.js`, and reachable `three.core.js` helpers).
 */
const EXPECTED_CORE_DEAD_METHOD_COUNT = 171;

const UNUSED_CORE_DEAD_METHOD_NAMES = [
  'addColors', 'angleTo', 'applyAxisAngle', 'applyEuler', 'attach', 'clampScalar',
  'computeTangents', 'containsBox', 'convertLinearToSRGB', 'convertSRGBToLinear',
  'copyAt', 'copyLinearToSRGB', 'copyPosition', 'copySRGBToLinear', 'disableAll',
  'distanceToSphere', 'enableAll', 'expandByObject', 'expandByScalar', 'expandByVector',
  'extractBasis', 'getArea', 'getBoundingBox', 'getBoundingSphere', 'getColorAt',
  'getEffectiveFOV', 'getFilmHeight', 'getFocalLength', 'getHSL', 'getHexString',
  'getIndirect', 'getMidpoint', 'getMorphAt', 'getObjectById', 'getObjectByName',
  'getObjectByProperty', 'getObjectsByProperty', 'getPlane', 'getStyle', 'getViewBounds',
  'getViewSize', 'getWorldDirection', 'getWorldPosition', 'getWorldQuaternion',
  'getWorldScale', 'hasAttribute', 'identity', 'intersectLine', 'intersectsLine',
  'intersectsSprite', 'isEnabled', 'lerpColors', 'lerpHSL', 'lerpVectors', 'localToWorld',
  'makeRotationAxis', 'makeRotationFromEuler', 'makeRotationY', 'makeRotationZ',
  'makeShear', 'manhattanDistanceTo', 'manhattanLength', 'multiplyVectors', 'offsetHSL',
  'onAfterShadow', 'onBeforeShadow', 'onBuild', 'onUpload', 'projectOnPlane',
  'projectOnVector', 'projectPoint', 'randomDirection', 'reflect', 'rotateAround',
  'rotateOnWorldAxis', 'rotateTowards', 'rotateY', 'rotateZ', 'roundToZero',
  'setAxisAngleFromQuaternion', 'setAxisAngleFromRotationMatrix', 'setColorName',
  'setFocalLength', 'setFromArray', 'setFromAttributeAndIndices', 'setFromCenterAndSize',
  'setFromColor', 'setFromCoplanarPoints', 'setFromCylindrical', 'setFromCylindricalCoords',
  'setFromMatrix3', 'setFromMatrix3Column', 'setFromMatrixScale', 'setFromObject',
  'setFromPointsAndIndices', 'setFromXRController', 'setHSL', 'setIndirect',
  'setRotationFromAxisAngle', 'setRotationFromEuler', 'setRotationFromMatrix',
  'setRotationFromQuaternion', 'setUsage', 'setUvTransform', 'setW', 'setX', 'setXYZW',
  'setY', 'setZ', 'slerp', 'slerpQuaternions', 'subScalar', 'toNonIndexed',
  'translateOnAxis', 'translateX', 'translateY', 'translateZ', 'transposeIntoArray',
  'traverseAncestors', 'traverseVisible', 'worldToLocal',
] as const;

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
 * 13 already-blanked `ShaderLib` entries whose uniform merges are dead in SJ Cad (Lever `1N`).
 * `basic`, `standard`, `points`, and `dashed` remain 100% untouched.
 */
const UNUSED_SHADER_LIB_OBJECT_KEYS = [
  'lambert',
  'phong',
  'toon',
  'matcap',
  'depth',
  'normal',
  'sprite',
  'background',
  'backgroundCube',
  'cube',
  'equirect',
  'distanceRGBA',
  'shadow',
] as const;

/**
 * Browser-unused `ShaderChunk` GLSL string vars in `three@0.175.0` (A2 §2.2 Lever 1D + verified
 * `#ifdef`-only dead texture/clipping/logdepthbuf/dithering chunks + A4 Lever 1H-d `tonemapping_pars_fragment`).
 * Verified `common` independently defines `#define saturate(a) clamp(a,0.0,1.0)` and SJ Cad uses
 * `NoToneMapping` default across all viewports.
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
  'lights_fragment_maps',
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
  'map_particle_fragment',
  'map_particle_pars_fragment',
  'metalnessmap_pars_fragment',
  'morphcolor_vertex',
  'morphinstance_vertex',
  'morphnormal_vertex',
  'morphtarget_pars_vertex',
  'morphtarget_vertex',
  'normal_fragment_maps',
  'normalmap_pars_fragment',
  'packing',
  'roughnessmap_pars_fragment',
  'shadowmap_pars_fragment',
  'shadowmap_pars_vertex',
  'shadowmap_vertex',
  'shadowmask_pars_fragment',
  'skinbase_vertex',
  'skinning_pars_vertex',
  'skinning_vertex',
  'skinnormal_vertex',
  'specularmap_fragment',
  'specularmap_pars_fragment',
  'tonemapping_pars_fragment',
  'transmission_fragment',
  'transmission_pars_fragment',
  'uv_pars_fragment',
  'uv_pars_vertex',
  'uv_vertex',
] as const;

/**
 * Dead GLSL `#ifdef` / `#if` blocks stripped inside active PBR light chunks (Levers `1H-d` & `1S`).
 * Preserves `#else` branches (e.g., `IOR`, `USE_ANISOTROPY`, and `USE_IRIDESCENCE` fallbacks).
 */
const GLSL_DEAD_BLOCK_SPECS = [
  {
    chunkVar: 'lights_physical_fragment',
    expectedStrippedBlocks: 6,
    deadTokens: [
      'IOR',
      'USE_CLEARCOAT',
      'USE_DISPERSION',
      'USE_IRIDESCENCE',
      'USE_SHEEN',
      'USE_ANISOTROPY',
    ],
  },
  {
    chunkVar: 'lights_physical_pars_fragment',
    expectedStrippedBlocks: 18,
    deadTokens: [
      'USE_CLEARCOAT',
      'USE_IRIDESCENCE',
      'USE_SHEEN',
      'USE_TRANSMISSION',
      'USE_ANISOTROPY',
      'NUM_RECT_AREA_LIGHTS',
    ],
  },
  {
    chunkVar: 'lights_fragment_begin',
    expectedStrippedBlocks: 8,
    deadTokens: [
      'USE_CLEARCOAT',
      'USE_IRIDESCENCE',
      'NUM_POINT_LIGHTS',
      'NUM_SPOT_LIGHTS',
      'NUM_RECT_AREA_LIGHTS',
      'USE_LIGHT_PROBES',
      'USE_SHADOWMAP',
    ],
  },
  {
    chunkVar: 'lights_pars_begin',
    expectedStrippedBlocks: 4,
    deadTokens: [
      'USE_LIGHT_PROBES',
      'NUM_POINT_LIGHTS',
      'NUM_SPOT_LIGHTS',
      'NUM_RECT_AREA_LIGHTS',
    ],
  },
] as const;

/**
 * 12 dead `WebGLState` texture/UBO upload wrappers (Levers `1N` + `1S`).
 */
const UNUSED_WEBGL_STATE_TEX_HELPERS = [
  'compressedTexImage2D',
  'compressedTexImage3D',
  'compressedTexSubImage2D',
  'compressedTexSubImage3D',
  'texStorage2D',
  'texStorage3D',
  'texSubImage2D',
  'texSubImage3D',
  'texImage2D',
  'texImage3D',
  'updateUBOMapping',
  'uniformBlockBinding',
] as const;

/**
 * Dead `UniformsLib` groups (Lever `1Q`): `fog`, `sprite`, `gradientmap`, and the 10 guarded
 * texture-map groups (verified every reference in `refreshUniformsCommon`/`refreshUniformsStandard`
 * is guarded behind `if ( material.<map> )` or `if ( envMap )`).
 */
const UNUSED_UNIFORMS_LIB_KEYS = [
  'specularmap',
  'envmap',
  'aomap',
  'lightmap',
  'bumpmap',
  'normalmap',
  'displacementmap',
  'emissivemap',
  'metalnessmap',
  'roughnessmap',
  'gradientmap',
  'fog',
  'sprite',
] as const;

interface SubsystemStubSpec {
  readonly label: string;
  readonly header: string;
  readonly minOriginalChars: number;
  readonly replacement: string;
}

/**
 * Browser-unused `three.core.js` classes stubbed with exact property/method contracts (Lever `1M`).
 */
const UNUSED_CORE_CLASSES: readonly SubsystemStubSpec[] = [
  {
    label: 'Texture',
    header: 'class Texture extends EventDispatcher {',
    minOriginalChars: 10000,
    replacement:
      'class Texture extends EventDispatcher { constructor( image = Texture.DEFAULT_IMAGE ) { super(); this.isTexture = true; Object.defineProperty( this, \'id\', { value: _textureId ++ } ); this.uuid = generateUUID(); this.image = image; this.matrix = new Matrix3(); this.matrixAutoUpdate = true; this.source = null; } dispose() {} copy() { return this; } clone() { return new this.constructor().copy( this ); } }',
  },
  {
    label: 'RenderTarget',
    header: 'class RenderTarget extends EventDispatcher {',
    minOriginalChars: 6000,
    replacement:
      'class RenderTarget extends EventDispatcher { constructor( width = 1, height = 1 ) { super(); this.isRenderTarget = true; this.width = width; this.height = height; this.depth = 1; this.textures = []; } get texture() { return this.textures[ 0 ]; } dispose() {} copy() { return this; } clone() { return new this.constructor().copy( this ); } }',
  },
  {
    label: 'DataArrayTexture',
    header: 'class DataArrayTexture extends Texture {',
    minOriginalChars: 2000,
    replacement:
      'class DataArrayTexture extends Texture { constructor( data = null, width = 1, height = 1, depth = 1 ) { super( { data, width, height, depth } ); this.isDataArrayTexture = true; } }',
  },
  {
    label: 'LightShadow',
    header: 'class LightShadow {',
    minOriginalChars: 5000,
    replacement:
      'class LightShadow { constructor( camera ) { this.camera = camera; this.intensity = 1; this.bias = 0; this.normalBias = 0; this.radius = 1; this.blurSamples = 8; this.mapSize = new Vector2( 512, 512 ); this.map = null; this.mapPass = null; this.matrix = new Matrix4(); this.autoUpdate = true; this.needsUpdate = false; } dispose() {} copy() { return this; } clone() { return new this.constructor().copy( this ); } }',
  },
];

/**
 * 7 empirically verified browser-unused `three.core.js` classes stubbed with exact contracts
 * (ADR 019 §1 / Analysis A5 §2.2 Lever `1R`, 60,381 B raw).
 */
const UNUSED_CORE_CLASSES_1R: readonly SubsystemStubSpec[] = [
  {
    label: 'BatchedMesh',
    header: 'class BatchedMesh extends Mesh {',
    minOriginalChars: 35000,
    replacement:
      'class BatchedMesh extends Mesh { constructor() { super(); this.isBatchedMesh = true; } dispose() {} }',
  },
  {
    label: 'SkinnedMesh',
    header: 'class SkinnedMesh extends Mesh {',
    minOriginalChars: 6000,
    replacement:
      'class SkinnedMesh extends Mesh { constructor( g, m ) { super( g, m ); this.isSkinnedMesh = true; this.bindMode = AttachedBindMode; this.bindMatrix = new Matrix4(); this.bindMatrixInverse = new Matrix4(); } bind() {} pose() {} normalizeSkinWeights() {} }',
  },
  {
    label: 'Data3DTexture',
    header: 'class Data3DTexture extends Texture {',
    minOriginalChars: 2000,
    replacement:
      'class Data3DTexture extends Texture { constructor( d = null, w = 1, h = 1, dp = 1 ) { super( { data: d, width: w, height: h, depth: dp } ); this.isData3DTexture = true; } }',
  },
  {
    label: 'DepthTexture',
    header: 'class DepthTexture extends Texture {',
    minOriginalChars: 1800,
    replacement:
      'class DepthTexture extends Texture { constructor( w, h ) { super( { width: w, height: h } ); this.isDepthTexture = true; } }',
  },
  {
    label: 'DataTexture',
    header: 'class DataTexture extends Texture {',
    minOriginalChars: 1600,
    replacement:
      'class DataTexture extends Texture { constructor( d = null, w = 1, h = 1 ) { super( { data: d, width: w, height: h } ); this.isDataTexture = true; } }',
  },
  {
    label: 'VideoTexture',
    header: 'class VideoTexture extends Texture {',
    minOriginalChars: 1600,
    replacement:
      'class VideoTexture extends Texture { constructor( v ) { super( v ); this.isVideoTexture = true; } update() {} }',
  },
  {
    label: 'CubeTexture',
    header: 'class CubeTexture extends Texture {',
    minOriginalChars: 1200,
    replacement:
      'class CubeTexture extends Texture { constructor( i = [] ) { super( i ); this.isCubeTexture = true; } }',
  },
];

/**
 * Browser-unused WebGLRenderer subsystems & helpers stubbed with exact property contracts
 * (A2 §2.2 Lever `1E`, A4 §2.3 Levers `1J`, `1O`, `1N`, `1Q`).
 */
const UNUSED_WEBGL_SUBSYSTEMS: readonly SubsystemStubSpec[] = [
  {
    label: 'WebGLBackground',
    header:
      'function WebGLBackground( renderer, cubemaps, cubeuvmaps, state, objects, alpha, premultipliedAlpha ) {',
    minOriginalChars: 5000,
    replacement:
      'function WebGLBackground( renderer, cubemaps, cubeuvmaps, state, objects, alpha, premultipliedAlpha ) { const clearColor = new Color( 0x000000 ); let clearAlpha = alpha === true ? 0 : 1; function setClear( color, a ) { color.getRGB( _rgb, getUnlitUniformColorSpace( renderer ) ); state.buffers.color.setClear( _rgb.r, _rgb.g, _rgb.b, a, premultipliedAlpha ); } return { getClearColor() { return clearColor; }, setClearColor( color, a = 1 ) { clearColor.set( color ); clearAlpha = a; setClear( clearColor, clearAlpha ); }, getClearAlpha() { return clearAlpha; }, setClearAlpha( a ) { clearAlpha = a; setClear( clearColor, clearAlpha ); }, render( scene ) { let forceClear = false; const bg = scene.isScene === true ? scene.background : null; if ( bg === null ) { setClear( clearColor, clearAlpha ); } else if ( bg && bg.isColor ) { setClear( bg, 1 ); forceClear = true; } if ( renderer.autoClear || forceClear ) { state.buffers.depth.setTest( true ); state.buffers.depth.setMask( true ); state.buffers.color.setMask( true ); renderer.clear( renderer.autoClearColor, renderer.autoClearDepth, renderer.autoClearStencil ); } }, addToRenderList() {}, dispose() {} }; }',
  },
  {
    label: 'WebGLTextures',
    header: 'function WebGLTextures( _gl, extensions, state, properties, capabilities, utils, info ) {',
    minOriginalChars: 50000,
    replacement:
      'function WebGLTextures() { this.allocateTextureUnit = function () { return 0; }; this.resetTextureUnits = function () {}; this.setTexture2D = function () {}; this.setTexture2DArray = function () {}; this.setTexture3D = function () {}; this.setTextureCube = function () {}; this.rebindTextures = function () {}; this.setupRenderTarget = function () {}; this.updateRenderTargetMipmap = function () {}; this.updateMultisampleRenderTarget = function () {}; this.setupDepthRenderbuffer = function () {}; this.setupFrameBufferTexture = function () {}; this.useMultisampledRTT = function () { return false; }; }',
  },
  {
    label: 'WebGLUniformsGroups',
    header: 'function WebGLUniformsGroups( gl, info, capabilities, state ) {',
    minOriginalChars: 6000,
    replacement: 'function WebGLUniformsGroups() { return { bind() {}, update() {}, dispose() {} }; }',
  },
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
  // Lever 1J: Minimal 8-type scalar converter WebGLUtils (0 compressed textures in SJ Cad).
  {
    label: 'WebGLUtils',
    header: 'function WebGLUtils( gl, extensions ) {',
    minOriginalChars: 7000,
    replacement:
      'function WebGLUtils( gl ) { function convert( p ) { if ( p === UnsignedByteType ) return gl.UNSIGNED_BYTE; if ( p === ByteType ) return gl.BYTE; if ( p === ShortType ) return gl.SHORT; if ( p === UnsignedShortType ) return gl.UNSIGNED_SHORT; if ( p === IntType ) return gl.INT; if ( p === UnsignedIntType ) return gl.UNSIGNED_INT; if ( p === FloatType ) return gl.FLOAT; if ( p === HalfFloatType ) return gl.HALF_FLOAT; return null; } return { convert }; }',
  },
  // Lever 1N: Stub ShadowUniformsCache (0 castShadow lights).
  {
    label: 'ShadowUniformsCache',
    header: 'function ShadowUniformsCache() {',
    minOriginalChars: 600,
    replacement: 'function ShadowUniformsCache() { return { get() { return {}; } }; }',
  },
  // Lever 1O: Exact-contract DirectionalLight + HemisphereLight + AmbientLight WebGLLights.
  {
    label: 'WebGLLights',
    header: 'function WebGLLights( extensions ) {',
    minOriginalChars: 8000,
    replacement:
      'function WebGLLights() { const cache = new UniformsCache(); const state = { version: 0, hash: { directionalLength: - 1, pointLength: - 1, spotLength: - 1, rectAreaLength: - 1, hemiLength: - 1, numDirectionalShadows: - 1, numPointShadows: - 1, numSpotShadows: - 1, numSpotMaps: - 1, numLightProbes: - 1 }, ambient: [ 0, 0, 0 ], probe: [], directional: [], directionalShadow: [], directionalShadowMap: [], directionalShadowMatrix: [], spot: [], spotLightMap: [], spotShadow: [], spotShadowMap: [], spotLightMatrix: [], rectArea: [], rectAreaLTC1: null, rectAreaLTC2: null, point: [], pointShadow: [], pointShadowMap: [], pointShadowMatrix: [], hemi: [], numSpotLightShadowsWithMaps: 0, numLightProbes: 0 }; for ( let i = 0; i < 9; i ++ ) state.probe.push( new Vector3() ); const vector3 = new Vector3(); function setup( lights ) { let r = 0, g = 0, b = 0, directionalLength = 0, hemiLength = 0; for ( let i = 0, l = lights.length; i < l; i ++ ) { const light = lights[ i ]; const color = light.color; const intensity = light.intensity; if ( light.isAmbientLight ) { r += color.r * intensity; g += color.g * intensity; b += color.b * intensity; } else if ( light.isDirectionalLight ) { const uniforms = cache.get( light ); uniforms.color.copy( color ).multiplyScalar( intensity ); state.directional[ directionalLength ++ ] = uniforms; } else if ( light.isHemisphereLight ) { const uniforms = cache.get( light ); uniforms.skyColor.copy( color ).multiplyScalar( intensity ); uniforms.groundColor.copy( light.groundColor ).multiplyScalar( intensity ); state.hemi[ hemiLength ++ ] = uniforms; } } state.ambient[ 0 ] = r; state.ambient[ 1 ] = g; state.ambient[ 2 ] = b; const hash = state.hash; if ( hash.directionalLength !== directionalLength || hash.hemiLength !== hemiLength || hash.pointLength !== 0 || hash.spotLength !== 0 || hash.rectAreaLength !== 0 || hash.numDirectionalShadows !== 0 || hash.numPointShadows !== 0 || hash.numSpotShadows !== 0 || hash.numSpotMaps !== 0 || hash.numLightProbes !== 0 ) { state.directional.length = directionalLength; state.hemi.length = hemiLength; hash.directionalLength = directionalLength; hash.hemiLength = hemiLength; hash.pointLength = 0; hash.spotLength = 0; hash.rectAreaLength = 0; hash.numDirectionalShadows = 0; hash.numPointShadows = 0; hash.numSpotShadows = 0; hash.numSpotMaps = 0; hash.numLightProbes = 0; state.version = nextVersion ++; } } function setupView( lights, camera ) { let directionalLength = 0, hemiLength = 0; const viewMatrix = camera.matrixWorldInverse; for ( let i = 0, l = lights.length; i < l; i ++ ) { const light = lights[ i ]; if ( light.isDirectionalLight ) { const uniforms = state.directional[ directionalLength ++ ]; uniforms.direction.setFromMatrixPosition( light.matrixWorld ); vector3.setFromMatrixPosition( light.target.matrixWorld ); uniforms.direction.sub( vector3 ).transformDirection( viewMatrix ); } else if ( light.isHemisphereLight ) { const uniforms = state.hemi[ hemiLength ++ ]; uniforms.direction.setFromMatrixPosition( light.matrixWorld ).transformDirection( viewMatrix ); } } } return { setup, setupView, state }; }',
  },
  // Lever 1Q: Stub getToneMappingFunction & getShaderErrors.
  {
    label: 'getToneMappingFunction',
    header: 'function getToneMappingFunction( functionName, toneMapping ) {',
    minOriginalChars: 600,
    replacement: "function getToneMappingFunction() { return ''; }",
  },
  {
    label: 'getShaderErrors',
    header: 'function getShaderErrors( gl, shader, type ) {',
    minOriginalChars: 400,
    replacement: "function getShaderErrors() { return ''; }",
  },
  // Lever 1S: Exact-contract 5-material WebGLPrograms (eliminates 100+ unused texture/shadow/fog/morph/skin/clipping params & WebGLShaderCache).
  {
    label: 'WebGLPrograms',
    header:
      'function WebGLPrograms( renderer, cubemaps, cubeuvmaps, extensions, capabilities, bindingStates, clipping ) {',
    minOriginalChars: 20000,
    replacement:
      "function WebGLPrograms( renderer, _cm, _cu, extensions, capabilities, bindingStates ) { const programs = []; const shaderIDs = { MeshBasicMaterial: 'basic', MeshStandardMaterial: 'physical', LineBasicMaterial: 'basic', LineDashedMaterial: 'dashed', PointsMaterial: 'points' }; function getParameters( material, lights, _s, _sc, object ) { const shaderID = shaderIDs[ material.type ]; const shader = ShaderLib[ shaderID ]; const precision = material.precision !== null ? capabilities.getMaxPrecision( material.precision ) : capabilities.precision; const isInst = object.isInstancedMesh === true; const attrs = object.geometry.attributes; return { shaderID, shaderType: material.type, shaderName: material.name, vertexShader: shader.vertexShader, fragmentShader: shader.fragmentShader, defines: material.defines, isRawShaderMaterial: false, glslVersion: null, precision, batching: false, batchingColor: false, instancing: isInst, instancingColor: isInst && object.instanceColor !== null, instancingMorph: false, supportsVertexTextures: capabilities.vertexTextures, outputColorSpace: renderer.outputColorSpace, alphaToCoverage: !! material.alphaToCoverage, opaque: material.transparent === false && material.blending === NormalBlending && material.alphaToCoverage === false, alphaTest: material.alphaTest > 0, vertexTangents: false, vertexColors: material.vertexColors, vertexAlphas: material.vertexColors === true && !! attrs.color && attrs.color.itemSize === 4, flatShading: material.flatShading === true, sizeAttenuation: material.sizeAttenuation === true, skinning: false, morphTargets: false, morphNormals: false, morphColors: false, morphTargetsCount: 0, morphTextureStride: 0, numDirLights: lights.directional.length, numPointLights: 0, numSpotLights: 0, numSpotLightMaps: 0, numRectAreaLights: 0, numHemiLights: lights.hemi.length, numDirLightShadows: 0, numPointLightShadows: 0, numSpotLightShadows: 0, numSpotLightShadowsWithMaps: 0, numLightProbes: 0, numClippingPlanes: 0, numClipIntersection: 0, shadowMapEnabled: false, shadowMapType: PCFShadowMap, toneMapping: NoToneMapping, premultipliedAlpha: material.premultipliedAlpha, doubleSided: material.side === DoubleSide, flipSided: material.side === BackSide, useDepthPacking: false, depthPacking: 0, rendererExtensionParallelShaderCompile: extensions.has( 'KHR_parallel_shader_compile' ) }; } function getProgramCacheKey( p ) { const a = [ p.shaderID, p.precision, p.outputColorSpace, p.instancing ? 1 : 0, p.instancingColor ? 1 : 0, p.vertexColors ? 1 : 0, p.vertexAlphas ? 1 : 0, p.flatShading ? 1 : 0, p.doubleSided ? 1 : 0, p.flipSided ? 1 : 0, p.sizeAttenuation ? 1 : 0, p.alphaToCoverage ? 1 : 0, p.alphaTest ? 1 : 0, p.premultipliedAlpha ? 1 : 0, p.opaque ? 1 : 0, p.numDirLights, p.numHemiLights ]; if ( p.defines ) { for ( const k in p.defines ) a.push( k, p.defines[ k ] ); } return a.join( ',' ); } function getUniforms( material ) { return UniformsUtils.clone( ShaderLib[ shaderIDs[ material.type ] ].uniforms ); } function acquireProgram( parameters, cacheKey ) { for ( let i = 0; i < programs.length; i ++ ) { if ( programs[ i ].cacheKey === cacheKey ) { ++ programs[ i ].usedTimes; return programs[ i ]; } } const program = new WebGLProgram( renderer, cacheKey, parameters, bindingStates ); programs.push( program ); return program; } function releaseProgram( program ) { if ( -- program.usedTimes === 0 ) { const i = programs.indexOf( program ); programs[ i ] = programs[ programs.length - 1 ]; programs.pop(); program.destroy(); } } return { getParameters, getProgramCacheKey, getUniforms, acquireProgram, releaseProgram, releaseShaderCache() {}, programs, dispose() {} }; }",
  },
  // Lever 1S: Exact-contract 5-material WebGLMaterials (zero textures/fog/sprites/physical/phong/toon/matcap).
  {
    label: 'WebGLMaterials',
    header: 'function WebGLMaterials( renderer, properties ) {',
    minOriginalChars: 13000,
    replacement:
      'function WebGLMaterials() { function refreshCommon( u, m ) { u.opacity.value = m.opacity; if ( m.color ) u.diffuse.value.copy( m.color ); if ( m.emissive ) u.emissive.value.copy( m.emissive ).multiplyScalar( m.emissiveIntensity ); if ( m.alphaTest > 0 ) u.alphaTest.value = m.alphaTest; } function refreshMaterialUniforms( u, m, pixelRatio, height ) { if ( m.isMeshStandardMaterial ) { refreshCommon( u, m ); u.metalness.value = m.metalness; u.roughness.value = m.roughness; } else if ( m.isMeshBasicMaterial ) { refreshCommon( u, m ); } else if ( m.isLineBasicMaterial ) { u.diffuse.value.copy( m.color ); u.opacity.value = m.opacity; if ( m.isLineDashedMaterial ) { u.dashSize.value = m.dashSize; u.totalSize.value = m.dashSize + m.gapSize; u.scale.value = m.scale; } } else if ( m.isPointsMaterial ) { u.diffuse.value.copy( m.color ); u.opacity.value = m.opacity; u.size.value = m.size * pixelRatio; u.scale.value = height * 0.5; if ( m.alphaTest > 0 ) u.alphaTest.value = m.alphaTest; } } return { refreshFogUniforms() {}, refreshMaterialUniforms }; }',
  },
  // Lever 1S: Dead WebGLProgram shadow/envMap/cubeUV define generators (0 shadows, 0 envMaps).
  {
    label: 'generateShadowMapTypeDefine',
    header: 'function generateShadowMapTypeDefine( parameters ) {',
    minOriginalChars: 300,
    replacement: "function generateShadowMapTypeDefine() { return 'SHADOWMAP_TYPE_BASIC'; }",
  },
  {
    label: 'generateEnvMapTypeDefine',
    header: 'function generateEnvMapTypeDefine( parameters ) {',
    minOriginalChars: 300,
    replacement: "function generateEnvMapTypeDefine() { return 'ENVMAP_TYPE_CUBE'; }",
  },
  {
    label: 'generateEnvMapModeDefine',
    header: 'function generateEnvMapModeDefine( parameters ) {',
    minOriginalChars: 200,
    replacement: "function generateEnvMapModeDefine() { return 'ENVMAP_MODE_REFLECTION'; }",
  },
  {
    label: 'generateEnvMapBlendingDefine',
    header: 'function generateEnvMapBlendingDefine( parameters ) {',
    minOriginalChars: 350,
    replacement: "function generateEnvMapBlendingDefine() { return 'ENVMAP_BLENDING_NONE'; }",
  },
  {
    label: 'generateCubeUVSize',
    header: 'function generateCubeUVSize( parameters ) {',
    minOriginalChars: 250,
    replacement: 'function generateCubeUVSize() { return null; }',
  },
  // Lever 1S: Dead WebGLState internal subsystems (0 stencil, 0 MRT, canvas NormalBlending only, 0 textures).
  {
    label: 'WebGLState.StencilBuffer',
    header: '\tfunction StencilBuffer() {',
    minOriginalChars: 1800,
    replacement:
      '\tfunction StencilBuffer() { return { setTest() {}, setMask() {}, setFunc() {}, setOp() {}, setLocked() {}, setClear() {}, reset() {} }; }',
  },
  {
    label: 'WebGLState.drawBuffers',
    header: '\tfunction drawBuffers( renderTarget, framebuffer ) {',
    minOriginalChars: 700,
    replacement: '\tfunction drawBuffers() {}',
  },
  {
    label: 'WebGLState.setBlending',
    header:
      '\tfunction setBlending( blending, blendEquation, blendSrc, blendDst, blendEquationAlpha, blendSrcAlpha, blendDstAlpha, blendColor, blendAlpha, premultipliedAlpha ) {',
    minOriginalChars: 3000,
    replacement:
      '\tfunction setBlending( blending, _e, _s, _d, _ea, _sa, _da, _c, _a, premultipliedAlpha ) { if ( blending === NoBlending ) { if ( currentBlendingEnabled === true ) { disable( gl.BLEND ); currentBlendingEnabled = false; } return; } if ( currentBlendingEnabled === false ) { enable( gl.BLEND ); currentBlendingEnabled = true; } if ( blending !== currentBlending || premultipliedAlpha !== currentPremultipledAlpha ) { if ( currentBlendEquation !== AddEquation || currentBlendEquationAlpha !== AddEquation ) { gl.blendEquation( gl.FUNC_ADD ); currentBlendEquation = AddEquation; currentBlendEquationAlpha = AddEquation; } if ( premultipliedAlpha ) { gl.blendFuncSeparate( gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA ); } else { gl.blendFuncSeparate( gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA ); } currentBlendSrc = null; currentBlendDst = null; currentBlendSrcAlpha = null; currentBlendDstAlpha = null; currentBlending = blending; currentPremultipledAlpha = premultipliedAlpha; } }',
  },
  {
    label: 'WebGLState.createTexture',
    header: '\tfunction createTexture( type, target, count, dimensions ) {',
    minOriginalChars: 500,
    replacement: '\tfunction createTexture() { return null; }',
  },
  {
    label: 'WebGLState.bindTexture',
    header: '\tfunction bindTexture( webglType, webglTexture, webglSlot ) {',
    minOriginalChars: 700,
    replacement: '\tfunction bindTexture() {}',
  },
  {
    label: 'WebGLState.unbindTexture',
    header: '\tfunction unbindTexture() {',
    minOriginalChars: 200,
    replacement: '\tfunction unbindTexture() {}',
  },
  // Lever 1S-b: Exact-contract WebGLProgram (GLSL 3.00 es + 12 live viewport #defines; zero raw shader/morph/skin/shadow/envMap/fog/clipping/diagnostics bloat).
  {
    label: 'WebGLProgram',
    header: 'function WebGLProgram( renderer, cacheKey, parameters, bindingStates ) {',
    minOriginalChars: 18000,
    replacement:
      "function WebGLProgram( renderer, cacheKey, parameters, bindingStates ) { const gl = renderer.getContext(); const customDefines = generateDefines( parameters.defines ); const program = gl.createProgram(); const prec = generatePrecision( parameters ); const hdr = [ prec, '#define SHADER_TYPE ' + parameters.shaderType, '#define SHADER_NAME ' + parameters.shaderName, customDefines ]; let prefixVertex = [ '#define attribute in', '#define varying out', '#define texture2D texture', ...hdr, parameters.instancing ? '#define USE_INSTANCING' : '', parameters.instancingColor ? '#define USE_INSTANCING_COLOR' : '', parameters.vertexColors ? '#define USE_COLOR' : '', parameters.vertexAlphas ? '#define USE_COLOR_ALPHA' : '', parameters.flatShading ? '#define FLAT_SHADED' : '', parameters.doubleSided ? '#define DOUBLE_SIDED' : '', parameters.flipSided ? '#define FLIP_SIDED' : '', parameters.sizeAttenuation ? '#define USE_SIZEATTENUATION' : '', 'uniform mat4 modelMatrix;', 'uniform mat4 modelViewMatrix;', 'uniform mat4 projectionMatrix;', 'uniform mat4 viewMatrix;', 'uniform mat3 normalMatrix;', 'uniform vec3 cameraPosition;', 'uniform bool isOrthographic;', '#ifdef USE_INSTANCING', 'attribute mat4 instanceMatrix;', '#endif', '#ifdef USE_INSTANCING_COLOR', 'attribute vec3 instanceColor;', '#endif', 'attribute vec3 position;', 'attribute vec3 normal;', 'attribute vec2 uv;', '#if defined( USE_COLOR_ALPHA )', 'attribute vec4 color;', '#elif defined( USE_COLOR )', 'attribute vec3 color;', '#endif', '\\n' ].filter( filterEmptyLine ).join( '\\n' ); let prefixFragment = [ '#define varying in', 'layout(location = 0) out highp vec4 pc_fragColor;', '#define gl_FragColor pc_fragColor', '#define texture2D texture', ...hdr, parameters.alphaToCoverage ? '#define ALPHA_TO_COVERAGE' : '', parameters.alphaTest ? '#define USE_ALPHATEST' : '', parameters.vertexColors || parameters.instancingColor ? '#define USE_COLOR' : '', parameters.vertexAlphas ? '#define USE_COLOR_ALPHA' : '', parameters.flatShading ? '#define FLAT_SHADED' : '', parameters.doubleSided ? '#define DOUBLE_SIDED' : '', parameters.flipSided ? '#define FLIP_SIDED' : '', parameters.premultipliedAlpha ? '#define PREMULTIPLIED_ALPHA' : '', 'uniform mat4 viewMatrix;', 'uniform vec3 cameraPosition;', 'uniform bool isOrthographic;', parameters.opaque ? '#define OPAQUE' : '', ShaderChunk.colorspace_pars_fragment, getTexelEncodingFunction( 'linearToOutputTexel', parameters.outputColorSpace ), getLuminanceFunction(), '\\n' ].filter( filterEmptyLine ).join( '\\n' ); const compileSrc = ( s ) => unrollLoops( replaceClippingPlaneNums( replaceLightNums( resolveIncludes( s ), parameters ), parameters ) ); const glVertexShader = WebGLShader( gl, gl.VERTEX_SHADER, '#version 300 es\\n' + prefixVertex + compileSrc( parameters.vertexShader ) ); const glFragmentShader = WebGLShader( gl, gl.FRAGMENT_SHADER, '#version 300 es\\n' + prefixFragment + compileSrc( parameters.fragmentShader ) ); gl.attachShader( program, glVertexShader ); gl.attachShader( program, glFragmentShader ); gl.linkProgram( program ); let cachedUniforms; let cachedAttributes; function onFirstUse() { gl.deleteShader( glVertexShader ); gl.deleteShader( glFragmentShader ); cachedUniforms = new WebGLUniforms( gl, program ); cachedAttributes = fetchAttributeLocations( gl, program ); } this.getUniforms = function () { if ( cachedUniforms === undefined ) onFirstUse(); return cachedUniforms; }; this.getAttributes = function () { if ( cachedAttributes === undefined ) onFirstUse(); return cachedAttributes; }; let programReady = parameters.rendererExtensionParallelShaderCompile === false; this.isReady = function () { if ( programReady === false ) programReady = gl.getProgramParameter( program, COMPLETION_STATUS_KHR ); return programReady; }; this.destroy = function () { bindingStates.releaseStatesOfProgram( this ); gl.deleteProgram( program ); this.program = undefined; }; this.type = parameters.shaderType; this.name = parameters.shaderName; this.id = programIdCount ++; this.cacheKey = cacheKey; this.usedTimes = 1; this.program = program; this.vertexShader = glVertexShader; this.fragmentShader = glFragmentShader; return this; }",
  },
  // Lever 1S-b: Standard non-reversed DepthBuffer (zero EXT_clip_control reversed-depth branch).
  {
    label: 'WebGLState.DepthBuffer',
    header: '\tfunction DepthBuffer() {',
    minOriginalChars: 2000,
    replacement:
      '\tfunction DepthBuffer() { let locked = false, currentDepthMask = null, currentDepthFunc = null, currentDepthClear = null; return { setReversed() {}, getReversed() { return false; }, setTest( t ) { if ( t ) enable( gl.DEPTH_TEST ); else disable( gl.DEPTH_TEST ); }, setMask( m ) { if ( currentDepthMask !== m && ! locked ) { gl.depthMask( m ); currentDepthMask = m; } }, setFunc( f ) { if ( currentDepthFunc !== f ) { gl.depthFunc( f === NeverDepth ? gl.NEVER : f === AlwaysDepth ? gl.ALWAYS : f === LessDepth ? gl.LESS : f === EqualDepth ? gl.EQUAL : f === GreaterEqualDepth ? gl.GEQUAL : f === GreaterDepth ? gl.GREATER : f === NotEqualDepth ? gl.NOTEQUAL : gl.LEQUAL ); currentDepthFunc = f; } }, setLocked( l ) { locked = l; }, setClear( d ) { if ( currentDepthClear !== d ) { gl.clearDepth( d ); currentDepthClear = d; } }, reset() { locked = false; currentDepthMask = null; currentDepthFunc = null; currentDepthClear = null; } }; }',
  },
  // Lever 1S-c: Prune dead sampler/uint/ivec/mat2 uniform setters so Rollup tree-shakes 22+ unused uploaders & emptyTextures.
  {
    label: 'getSingularSetter',
    header: 'function getSingularSetter( type ) {',
    minOriginalChars: 1200,
    replacement:
      'function getSingularSetter( type ) { switch ( type ) { case 0x1406: return setValueV1f; case 0x8b50: return setValueV2f; case 0x8b51: return setValueV3f; case 0x8b52: return setValueV4f; case 0x8b5b: return setValueM3; case 0x8b5c: return setValueM4; case 0x1404: case 0x8b56: return setValueV1i; } }',
  },
  {
    label: 'getPureArraySetter',
    header: 'function getPureArraySetter( type ) {',
    minOriginalChars: 1200,
    replacement:
      'function getPureArraySetter( type ) { switch ( type ) { case 0x1406: return setValueV1fArray; case 0x8b50: return setValueV2fArray; case 0x8b51: return setValueV3fArray; case 0x8b52: return setValueV4fArray; case 0x8b5c: return setValueM4Array; } }',
  },
  // Lever 1S-c: Compact WebGLState.reset (zero stencil/texture/MRT/blendColor bloat).
  {
    label: 'WebGLState.reset',
    header: '\tfunction reset() {\n\n\t\t// reset state',
    minOriginalChars: 1800,
    replacement:
      '\tfunction reset() { gl.disable( gl.BLEND ); gl.disable( gl.CULL_FACE ); gl.disable( gl.DEPTH_TEST ); gl.disable( gl.POLYGON_OFFSET_FILL ); gl.disable( gl.SCISSOR_TEST ); gl.disable( gl.SAMPLE_ALPHA_TO_COVERAGE ); gl.blendEquation( gl.FUNC_ADD ); gl.blendFuncSeparate( gl.ONE, gl.ZERO, gl.ONE, gl.ZERO ); gl.colorMask( true, true, true, true ); gl.clearColor( 0, 0, 0, 0 ); gl.depthMask( true ); gl.depthFunc( gl.LESS ); gl.clearDepth( 1 ); gl.cullFace( gl.BACK ); gl.frontFace( gl.CCW ); gl.polygonOffset( 0, 0 ); gl.bindFramebuffer( gl.FRAMEBUFFER, null ); gl.useProgram( null ); gl.lineWidth( 1 ); gl.scissor( 0, 0, gl.canvas.width, gl.canvas.height ); gl.viewport( 0, 0, gl.canvas.width, gl.canvas.height ); enabledCapabilities = {}; currentBoundFramebuffers = {}; currentProgram = null; currentBlendingEnabled = false; currentBlending = null; currentBlendEquation = null; currentBlendSrc = null; currentBlendDst = null; currentBlendEquationAlpha = null; currentBlendSrcAlpha = null; currentBlendDstAlpha = null; currentPremultipledAlpha = false; currentFlipSided = null; currentCullFace = null; currentLineWidth = null; currentPolygonOffsetFactor = null; currentPolygonOffsetUnits = null; currentScissor.set( 0, 0, gl.canvas.width, gl.canvas.height ); currentViewport.set( 0, 0, gl.canvas.width, gl.canvas.height ); colorBuffer.reset(); depthBuffer.reset(); }',
  },
  // Lever 1S-d: Compact exact-contract WebGL2 WebGLCapabilities, WebGLExtensions, WebGLAttributes, and BufferRenderers.
  {
    label: 'WebGLCapabilities',
    header: 'function WebGLCapabilities( gl, extensions, parameters, utils ) {',
    minOriginalChars: 3000,
    replacement:
      "function WebGLCapabilities( gl, _ext, parameters ) { function getMaxPrecision( p ) { if ( p === 'highp' ) { if ( gl.getShaderPrecisionFormat( gl.VERTEX_SHADER, gl.HIGH_FLOAT ).precision > 0 && gl.getShaderPrecisionFormat( gl.FRAGMENT_SHADER, gl.HIGH_FLOAT ).precision > 0 ) return 'highp'; p = 'mediump'; } if ( p === 'mediump' && gl.getShaderPrecisionFormat( gl.VERTEX_SHADER, gl.MEDIUM_FLOAT ).precision > 0 && gl.getShaderPrecisionFormat( gl.FRAGMENT_SHADER, gl.MEDIUM_FLOAT ).precision > 0 ) return 'mediump'; return 'lowp'; } const precision = getMaxPrecision( parameters.precision !== undefined ? parameters.precision : 'highp' ); const maxVertexTextures = gl.getParameter( gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS ); return { isWebGL2: true, getMaxAnisotropy() { return 0; }, getMaxPrecision, textureFormatReadable() { return false; }, textureTypeReadable() { return false; }, precision, logarithmicDepthBuffer: false, reverseDepthBuffer: false, maxTextures: gl.getParameter( gl.MAX_TEXTURE_IMAGE_UNITS ), maxVertexTextures, maxTextureSize: gl.getParameter( gl.MAX_TEXTURE_SIZE ), maxCubemapSize: gl.getParameter( gl.MAX_CUBE_MAP_TEXTURE_SIZE ), maxAttributes: gl.getParameter( gl.MAX_VERTEX_ATTRIBS ), maxVertexUniforms: gl.getParameter( gl.MAX_VERTEX_UNIFORM_VECTORS ), maxVaryings: gl.getParameter( gl.MAX_VARYING_VECTORS ), maxFragmentUniforms: gl.getParameter( gl.MAX_FRAGMENT_UNIFORM_VECTORS ), vertexTextures: maxVertexTextures > 0, maxSamples: gl.getParameter( gl.MAX_SAMPLES ) }; }",
  },
  {
    label: 'WebGLExtensions',
    header: 'function WebGLExtensions( gl ) {',
    minOriginalChars: 1400,
    replacement:
      'function WebGLExtensions( gl ) { const extensions = {}; function getExtension( name ) { if ( extensions[ name ] !== undefined ) return extensions[ name ]; const ext = gl.getExtension( name ); extensions[ name ] = ext; return ext; } return { has( name ) { return getExtension( name ) !== null; }, init() {}, get( name ) { return getExtension( name ); } }; }',
  },
  {
    label: 'WebGLAttributes',
    header: 'function WebGLAttributes( gl ) {',
    minOriginalChars: 4000,
    replacement:
      'function WebGLAttributes( gl ) { const buffers = new WeakMap(); function createBuffer( attribute, bufferType ) { const array = attribute.array; const buffer = gl.createBuffer(); gl.bindBuffer( bufferType, buffer ); gl.bufferData( bufferType, array, attribute.usage ); attribute.onUploadCallback(); const type = array instanceof Float32Array ? gl.FLOAT : array instanceof Uint16Array ? ( attribute.isFloat16BufferAttribute ? gl.HALF_FLOAT : gl.UNSIGNED_SHORT ) : array instanceof Int16Array ? gl.SHORT : array instanceof Uint32Array ? gl.UNSIGNED_INT : array instanceof Int32Array ? gl.INT : array instanceof Int8Array ? gl.BYTE : gl.UNSIGNED_BYTE; return { buffer, type, bytesPerElement: array.BYTES_PER_ELEMENT, version: attribute.version, size: array.byteLength }; } return { get( a ) { return buffers.get( a ); }, remove( a ) { const d = buffers.get( a ); if ( d ) { gl.deleteBuffer( d.buffer ); buffers.delete( a ); } }, update( a, bufferType ) { const d = buffers.get( a ); if ( d === undefined ) { buffers.set( a, createBuffer( a, bufferType ) ); } else if ( d.version < a.version ) { gl.bindBuffer( bufferType, d.buffer ); gl.bufferSubData( bufferType, 0, a.array ); if ( a.updateRanges.length > 0 ) a.clearUpdateRanges(); a.onUploadCallback(); d.version = a.version; } } }; }',
  },
  {
    label: 'WebGLBufferRenderer',
    header: 'function WebGLBufferRenderer( gl, extensions, info ) {',
    minOriginalChars: 1200,
    replacement:
      'function WebGLBufferRenderer( gl, _ext, info ) { let mode; this.setMode = function ( v ) { mode = v; }; this.render = function ( s, c ) { gl.drawArrays( mode, s, c ); info.update( c, mode, 1 ); }; this.renderInstances = function ( s, c, p ) { if ( p === 0 ) return; gl.drawArraysInstanced( mode, s, c, p ); info.update( c, mode, p ); }; }',
  },
  {
    label: 'WebGLIndexedBufferRenderer',
    header: 'function WebGLIndexedBufferRenderer( gl, extensions, info ) {',
    minOriginalChars: 1400,
    replacement:
      'function WebGLIndexedBufferRenderer( gl, _ext, info ) { let mode, type, bpe; this.setMode = function ( v ) { mode = v; }; this.setIndex = function ( v ) { type = v.type; bpe = v.bytesPerElement; }; this.render = function ( s, c ) { gl.drawElements( mode, c, type, s * bpe ); info.update( c, mode, 1 ); }; this.renderInstances = function ( s, c, p ) { if ( p === 0 ) return; gl.drawElementsInstanced( mode, c, type, s * bpe, p ); info.update( c, mode, p ); }; }',
  },
  // Lever 1S-b: Exact-contract WebGLBindingStates.setupVertexAttributes (standard float & InstancedBufferAttribute only; zero interleaved/defaultAttributeValues).
  {
    label: 'WebGLBindingStates.setupVertexAttributes',
    header: '\tfunction setupVertexAttributes( object, material, program, geometry ) {',
    minOriginalChars: 3500,
    replacement:
      "\tfunction setupVertexAttributes( object, _material, program, geometry ) { initAttributes(); const geometryAttributes = geometry.attributes; const programAttributes = program.getAttributes(); for ( const name in programAttributes ) { const pa = programAttributes[ name ]; if ( pa.location >= 0 ) { let ga = geometryAttributes[ name ]; if ( ga === undefined ) { if ( name === 'instanceMatrix' && object.instanceMatrix ) ga = object.instanceMatrix; if ( name === 'instanceColor' && object.instanceColor ) ga = object.instanceColor; } if ( ga !== undefined ) { const attr = attributes.get( ga ); if ( attr === undefined ) continue; const size = ga.itemSize; const integer = attr.type === gl.INT || attr.type === gl.UNSIGNED_INT || ga.gpuType === IntType; if ( ga.isInstancedBufferAttribute ) { for ( let i = 0; i < pa.locationSize; i ++ ) enableAttributeAndDivisor( pa.location + i, ga.meshPerAttribute ); if ( object.isInstancedMesh !== true && geometry._maxInstanceCount === undefined ) geometry._maxInstanceCount = ga.meshPerAttribute * ga.count; } else { for ( let i = 0; i < pa.locationSize; i ++ ) enableAttribute( pa.location + i ); } gl.bindBuffer( gl.ARRAY_BUFFER, attr.buffer ); for ( let i = 0; i < pa.locationSize; i ++ ) vertexAttribPointer( pa.location + i, size / pa.locationSize, attr.type, ga.normalized, size * attr.bytesPerElement, ( size / pa.locationSize ) * i * attr.bytesPerElement, integer ); } } } disableUnusedAttributes(); }",
  },
];

/**
 * 7 uncalled GLSL functions inside `lights_physical_pars_fragment` (0 rect-area lights, 0 sheen, 0 envMap, 0 aoMap).
 */
const DEAD_PHYSICAL_GLSL_FUNCTIONS = [
  'vec2 LTC_Uv(',
  'float LTC_ClippedSphereFormFactor(',
  'vec3 LTC_EdgeVectorFormFactor(',
  'vec3 LTC_Evaluate(',
  'float IBLSheenBRDF(',
  'vec3 EnvironmentBRDF(',
  'float computeSpecularOcclusion(',
  'vec3 Schlick_to_F0(',
] as const;

const DEAD_LIGHTS_PARS_GLSL_FUNCTIONS = [
  'vec3 shGetIrradianceAt(',
  'vec3 getLightProbeIrradiance(',
  'float getDistanceAttenuation(',
  'float getSpotAttenuation(',
] as const;

const DEAD_COMMON_GLSL_FUNCTIONS = [
  'highp float rand(',
  'mat3 transposeMat3(',
  'vec2 equirectUv(',
] as const;

/**
 * 8 active `ShaderLib` template keys whose dead `#include <...>` lines can be stripped cleanly
 * alongside their blanked `ShaderChunk` entries (Lever `1S-b`).
 */
const ACTIVE_SHADER_LIB_KEYS = [
  'meshbasic_vert',
  'meshbasic_frag',
  'meshphysical_vert',
  'meshphysical_frag',
  'linedashed_vert',
  'linedashed_frag',
  'points_vert',
  'points_frag',
] as const;

/**
 * 8 dead `WebGLRenderer` methods stubbed with exact canvas-only contracts (Lever `1I`).
 */
const UNUSED_RENDERER_METHODS: readonly SubsystemStubSpec[] = [
  {
    label: 'WebGLRenderer.copyTextureToTexture',
    header:
      '\t\tthis.copyTextureToTexture = function ( srcTexture, dstTexture, srcRegion = null, dstPosition = null, srcLevel = 0, dstLevel = null ) {',
    minOriginalChars: 6000,
    replacement: '\t\tthis.copyTextureToTexture = function () {}',
  },
  {
    label: 'WebGLRenderer.copyFramebufferToTexture',
    header:
      '\t\tthis.copyFramebufferToTexture = function ( texture, position = null, level = 0 ) {',
    minOriginalChars: 400,
    replacement: '\t\tthis.copyFramebufferToTexture = function () {}',
  },
  {
    label: 'WebGLRenderer.readRenderTargetPixels',
    header:
      '\t\tthis.readRenderTargetPixels = function ( renderTarget, x, y, width, height, buffer, activeCubeFaceIndex ) {',
    minOriginalChars: 1200,
    replacement: '\t\tthis.readRenderTargetPixels = function () {}',
  },
  {
    label: 'WebGLRenderer.readRenderTargetPixelsAsync',
    header:
      '\t\tthis.readRenderTargetPixelsAsync = async function ( renderTarget, x, y, width, height, buffer, activeCubeFaceIndex ) {',
    minOriginalChars: 2000,
    replacement: '\t\tthis.readRenderTargetPixelsAsync = async function () { return null; }',
  },
  {
    label: 'WebGLRenderer.copyTextureToTexture3D',
    header:
      '\t\tthis.copyTextureToTexture3D = function ( srcTexture, dstTexture, srcRegion = null, dstPosition = null, level = 0 ) {',
    minOriginalChars: 250,
    replacement: '\t\tthis.copyTextureToTexture3D = function () {}',
  },
  {
    label: 'WebGLRenderer.setRenderTargetFramebuffer',
    header:
      '\t\tthis.setRenderTargetFramebuffer = function ( renderTarget, defaultFramebuffer ) {',
    minOriginalChars: 200,
    replacement: '\t\tthis.setRenderTargetFramebuffer = function () {}',
  },
  {
    label: 'WebGLRenderer.initRenderTarget',
    header: '\t\tthis.initRenderTarget = function ( target ) {',
    minOriginalChars: 120,
    replacement: '\t\tthis.initRenderTarget = function () {}',
  },
  {
    label: 'WebGLRenderer.initTexture',
    header: '\t\tthis.initTexture = function ( texture ) {',
    minOriginalChars: 300,
    replacement: '\t\tthis.initTexture = function () {}',
  },
  {
    label: 'WebGLRenderer.onContextRestore',
    header: '\t\tfunction onContextRestore( /* event */ ) {',
    minOriginalChars: 450,
    replacement: '\t\tfunction onContextRestore() { _isContextLost = false; initGLContext(); }',
  },
  {
    label: 'WebGLRenderer.forceContextLoss',
    header: '\t\tthis.forceContextLoss = function () {',
    minOriginalChars: 100,
    replacement: '\t\tthis.forceContextLoss = function () {}',
  },
  {
    label: 'WebGLRenderer.forceContextRestore',
    header: '\t\tthis.forceContextRestore = function () {',
    minOriginalChars: 100,
    replacement: '\t\tthis.forceContextRestore = function () {}',
  },
  {
    label: 'WebGLRenderer.setRenderTargetTextures',
    header:
      '\t\tthis.setRenderTargetTextures = function ( renderTarget, colorTexture, depthTexture ) {',
    minOriginalChars: 600,
    replacement: '\t\tthis.setRenderTargetTextures = function () {}',
  },
  {
    label: 'WebGLRenderer.renderTransmissionPass',
    header:
      '\t\tfunction renderTransmissionPass( opaqueObjects, transmissiveObjects, scene, camera ) {',
    minOriginalChars: 3000,
    replacement: '\t\tfunction renderTransmissionPass() {}',
  },
  {
    label: 'WebGLRenderer.compile',
    header: '\t\tthis.compile = function ( scene, camera, targetScene = null ) {',
    minOriginalChars: 1200,
    replacement: '\t\tthis.compile = function () { return new Set(); }',
  },
  {
    label: 'WebGLRenderer.compileAsync',
    header: '\t\tthis.compileAsync = function ( scene, camera, targetScene = null ) {',
    minOriginalChars: 1000,
    replacement: '\t\tthis.compileAsync = function () { return Promise.resolve( new Set() ); }',
  },
  {
    label: 'WebGLRenderer.setRenderTarget',
    header:
      '\t\tthis.setRenderTarget = function ( renderTarget, activeCubeFace = 0, activeMipmapLevel = 0 ) {',
    minOriginalChars: 4000,
    replacement:
      '\t\tthis.setRenderTarget = function ( renderTarget = null ) { _currentRenderTarget = renderTarget; _currentActiveCubeFace = 0; _currentActiveMipmapLevel = 0; _currentViewport.copy( _viewport ).multiplyScalar( _pixelRatio ).floor(); _currentScissor.copy( _scissor ).multiplyScalar( _pixelRatio ).floor(); _currentScissorTest = _scissorTest; state.bindFramebuffer( _gl.FRAMEBUFFER, null ); state.viewport( _currentViewport ); state.scissor( _currentScissor ); state.setScissorTest( _currentScissorTest ); _currentMaterialId = - 1; }',
  },
  {
    label: 'WebGLRenderer.clear',
    header: '\t\tthis.clear = function ( color = true, depth = true, stencil = true ) {',
    minOriginalChars: 1400,
    replacement:
      '\t\tthis.clear = function ( color = true, depth = true, stencil = true ) { let bits = 0; if ( color ) bits |= _gl.COLOR_BUFFER_BIT; if ( depth ) bits |= _gl.DEPTH_BUFFER_BIT; if ( stencil ) bits |= _gl.STENCIL_BUFFER_BIT; _gl.clear( bits ); }',
  },
  // Lever 1S-b: Exact-contract canvas-only WebGLRenderer hot path (zero XR/shadow/clipping/fog/envMap/morph/skin/batched/sprite/renderTarget).
  {
    label: 'WebGLRenderer.render',
    header: '\t\tthis.render = function ( scene, camera ) {',
    minOriginalChars: 4000,
    replacement:
      '\t\tthis.render = function ( scene, camera ) { if ( _isContextLost === true ) return; if ( scene.matrixWorldAutoUpdate === true ) scene.updateMatrixWorld(); if ( camera.parent === null && camera.matrixWorldAutoUpdate === true ) camera.updateMatrixWorld(); if ( scene.isScene === true ) scene.onBeforeRender( _this, scene, camera, _currentRenderTarget ); currentRenderState = renderStates.get( scene, renderStateStack.length ); currentRenderState.init( camera ); renderStateStack.push( currentRenderState ); _projScreenMatrix.multiplyMatrices( camera.projectionMatrix, camera.matrixWorldInverse ); _frustum.setFromProjectionMatrix( _projScreenMatrix ); currentRenderList = renderLists.get( scene, renderListStack.length ); currentRenderList.init(); renderListStack.push( currentRenderList ); projectObject( scene, camera, 0, _this.sortObjects ); currentRenderList.finish(); if ( _this.sortObjects === true ) currentRenderList.sort( _opaqueSort, _transparentSort ); this.info.render.frame ++; if ( this.info.autoReset === true ) this.info.reset(); currentRenderState.setupLights(); background.render( scene ); renderScene( currentRenderList, scene, camera ); if ( scene.isScene === true ) scene.onAfterRender( _this, scene, camera ); bindingStates.resetDefaultState(); _currentMaterialId = - 1; _currentCamera = null; renderStateStack.pop(); currentRenderState = renderStateStack.length > 0 ? renderStateStack[ renderStateStack.length - 1 ] : null; renderListStack.pop(); currentRenderList = renderListStack.length > 0 ? renderListStack[ renderListStack.length - 1 ] : null; }',
  },
  {
    label: 'WebGLRenderer.projectObject',
    header: '\t\tfunction projectObject( object, camera, groupOrder, sortObjects ) {',
    minOriginalChars: 2000,
    replacement:
      '\t\tfunction projectObject( object, camera, groupOrder, sortObjects ) { if ( object.visible === false ) return; if ( object.layers.test( camera.layers ) ) { if ( object.isGroup ) { groupOrder = object.renderOrder; } else if ( object.isLight ) { currentRenderState.pushLight( object ); } else if ( object.isMesh || object.isLine || object.isPoints ) { if ( ! object.frustumCulled || _frustum.intersectsObject( object ) ) { const geometry = objects.update( object ); const material = object.material; if ( sortObjects ) { if ( object.boundingSphere !== undefined ) { if ( object.boundingSphere === null ) object.computeBoundingSphere(); _vector4.copy( object.boundingSphere.center ); } else { if ( geometry.boundingSphere === null ) geometry.computeBoundingSphere(); _vector4.copy( geometry.boundingSphere.center ); } _vector4.applyMatrix4( object.matrixWorld ).applyMatrix4( _projScreenMatrix ); } if ( Array.isArray( material ) ) { const groups = geometry.groups; for ( let i = 0, l = groups.length; i < l; i ++ ) { const group = groups[ i ]; const gm = material[ group.materialIndex ]; if ( gm && gm.visible ) currentRenderList.push( object, geometry, gm, groupOrder, _vector4.z, group ); } } else if ( material.visible ) { currentRenderList.push( object, geometry, material, groupOrder, _vector4.z, null ); } } } } const children = object.children; for ( let i = 0, l = children.length; i < l; i ++ ) projectObject( children[ i ], camera, groupOrder, sortObjects ); }',
  },
  {
    label: 'WebGLRenderer.renderBufferDirect',
    header:
      '\t\tthis.renderBufferDirect = function ( camera, scene, geometry, material, object, group ) {',
    minOriginalChars: 3500,
    replacement:
      '\t\tthis.renderBufferDirect = function ( camera, scene, geometry, material, object, group ) { if ( scene === null ) scene = _emptyScene; const frontFaceCW = object.isMesh && object.matrixWorld.determinant() < 0; const program = setProgram( camera, scene, geometry, material, object ); state.setMaterial( material, frontFaceCW ); let index = geometry.index; let rangeFactor = 1; if ( material.wireframe === true ) { index = geometries.getWireframeAttribute( geometry ); if ( index === undefined ) return; rangeFactor = 2; } const drawRange = geometry.drawRange; const position = geometry.attributes.position; let drawStart = drawRange.start * rangeFactor; let drawEnd = ( drawRange.start + drawRange.count ) * rangeFactor; if ( group !== null ) { drawStart = Math.max( drawStart, group.start * rangeFactor ); drawEnd = Math.min( drawEnd, ( group.start + group.count ) * rangeFactor ); } if ( index !== null ) { drawStart = Math.max( drawStart, 0 ); drawEnd = Math.min( drawEnd, index.count ); } else if ( position !== undefined && position !== null ) { drawStart = Math.max( drawStart, 0 ); drawEnd = Math.min( drawEnd, position.count ); } const drawCount = drawEnd - drawStart; if ( drawCount < 0 || drawCount === Infinity ) return; bindingStates.setup( object, material, program, geometry, index ); let renderer = bufferRenderer; if ( index !== null ) { renderer = indexedBufferRenderer; renderer.setIndex( attributes.get( index ) ); } if ( object.isMesh ) { if ( material.wireframe === true ) { state.setLineWidth( material.wireframeLinewidth * getTargetPixelRatio() ); renderer.setMode( _gl.LINES ); } else { renderer.setMode( _gl.TRIANGLES ); } } else if ( object.isLine ) { state.setLineWidth( ( material.linewidth ?? 1 ) * getTargetPixelRatio() ); renderer.setMode( object.isLineSegments ? _gl.LINES : object.isLineLoop ? _gl.LINE_LOOP : _gl.LINE_STRIP ); } else if ( object.isPoints ) { renderer.setMode( _gl.POINTS ); } if ( object.isInstancedMesh ) { renderer.renderInstances( drawStart, drawCount, object.count ); } else { renderer.render( drawStart, drawCount ); } }',
  },
  {
    label: 'WebGLRenderer.getProgram',
    header: '\t\tfunction getProgram( material, scene, object ) {',
    minOriginalChars: 3500,
    replacement:
      '\t\tfunction getProgram( material, scene, object ) { if ( scene.isScene !== true ) scene = _emptyScene; const mp = properties.get( material ); const lights = currentRenderState.state.lights; const lsv = lights.state.version; const parameters = programCache.getParameters( material, lights.state, currentRenderState.state.shadowsArray, scene, object ); const key = programCache.getProgramCacheKey( parameters ); let programs = mp.programs; if ( programs === undefined ) { material.addEventListener( \'dispose\', onMaterialDispose ); programs = new Map(); mp.programs = programs; } let program = programs.get( key ); if ( program !== undefined ) { if ( mp.currentProgram === program && mp.lightsStateVersion === lsv ) { updateCommonMaterialProperties( material, parameters ); return program; } } else { parameters.uniforms = programCache.getUniforms( material ); program = programCache.acquireProgram( parameters, key ); programs.set( key, program ); mp.uniforms = parameters.uniforms; } const uniforms = mp.uniforms; updateCommonMaterialProperties( material, parameters ); mp.needsLights = materialNeedsLights( material ); mp.lightsStateVersion = lsv; if ( mp.needsLights ) { uniforms.ambientLightColor.value = lights.state.ambient; uniforms.lightProbe.value = lights.state.probe; uniforms.directionalLights.value = lights.state.directional; uniforms.hemisphereLights.value = lights.state.hemi; } mp.currentProgram = program; mp.uniformsList = null; return program; }',
  },
  {
    label: 'WebGLRenderer.updateCommonMaterialProperties',
    header: '\t\tfunction updateCommonMaterialProperties( material, parameters ) {',
    minOriginalChars: 900,
    replacement:
      '\t\tfunction updateCommonMaterialProperties( material, p ) { const mp = properties.get( material ); mp.outputColorSpace = p.outputColorSpace; mp.instancing = p.instancing; mp.instancingColor = p.instancingColor; mp.vertexAlphas = p.vertexAlphas; }',
  },
  {
    label: 'WebGLRenderer.setProgram',
    header: '\t\tfunction setProgram( camera, scene, geometry, material, object ) {',
    minOriginalChars: 10000,
    replacement:
      "\t\tfunction setProgram( camera, scene, geometry, material, object ) { if ( scene.isScene !== true ) scene = _emptyScene; const colorSpace = _this.outputColorSpace; const vertexAlphas = material.vertexColors === true && !! geometry.attributes.color && geometry.attributes.color.itemSize === 4; const mp = properties.get( material ); const lights = currentRenderState.state.lights; let needsProgramChange = false; if ( material.version === mp.__version ) { if ( ( mp.needsLights && mp.lightsStateVersion !== lights.state.version ) || mp.outputColorSpace !== colorSpace || ( !! object.isInstancedMesh !== mp.instancing ) || ( object.isInstancedMesh && ( object.instanceColor !== null ) !== mp.instancingColor ) || mp.vertexAlphas !== vertexAlphas ) needsProgramChange = true; } else { needsProgramChange = true; mp.__version = material.version; } let program = mp.currentProgram; if ( needsProgramChange === true ) program = getProgram( material, scene, object ); let refreshProgram = false; let refreshMaterial = false; let refreshLights = false; const p_uniforms = program.getUniforms(); const m_uniforms = mp.uniforms; if ( state.useProgram( program.program ) ) { refreshProgram = true; refreshMaterial = true; refreshLights = true; } if ( material.id !== _currentMaterialId ) { _currentMaterialId = material.id; refreshMaterial = true; } if ( refreshProgram || _currentCamera !== camera ) { p_uniforms.setValue( _gl, 'projectionMatrix', camera.projectionMatrix ); p_uniforms.setValue( _gl, 'viewMatrix', camera.matrixWorldInverse ); const uCamPos = p_uniforms.map.cameraPosition; if ( uCamPos !== undefined ) uCamPos.setValue( _gl, _vector3.setFromMatrixPosition( camera.matrixWorld ) ); if ( material.isMeshBasicMaterial || material.isMeshStandardMaterial ) p_uniforms.setValue( _gl, 'isOrthographic', camera.isOrthographicCamera === true ); if ( _currentCamera !== camera ) { _currentCamera = camera; refreshMaterial = true; refreshLights = true; } } if ( refreshMaterial ) { p_uniforms.setValue( _gl, 'toneMappingExposure', _this.toneMappingExposure ); if ( mp.needsLights ) markUniformsLightsNeedsUpdate( m_uniforms, refreshLights ); materials.refreshMaterialUniforms( m_uniforms, material, _pixelRatio, _height ); WebGLUniforms.upload( _gl, getUniformList( mp ), m_uniforms, textures ); } p_uniforms.setValue( _gl, 'modelViewMatrix', object.modelViewMatrix ); p_uniforms.setValue( _gl, 'normalMatrix', object.normalMatrix ); p_uniforms.setValue( _gl, 'modelMatrix', object.matrixWorld ); return program; }",
  },
];

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Find the matching closing brace index for a top-level JS class/function/object block starting at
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

function replaceBlockSpecs(
  code: string,
  specs: readonly SubsystemStubSpec[],
  leverLabel: string,
): string {
  let out = code;
  let replaced = 0;
  for (const spec of specs) {
    const headerRe = new RegExp(`^${escapeRegExp(spec.header)}`, 'm');
    const match = assertSingleMatch(out, headerRe, `${leverLabel} ${spec.label}`);
    const startIdx = match.index;
    const endIdx = findMatchingBlockEnd(out, startIdx, spec.label);
    const originalLen = endIdx - startIdx;
    if (originalLen < spec.minOriginalChars) {
      throw new Error(
        `[sjcad-three-browser-optimize] ${leverLabel} ${spec.label} block unexpectedly small (${String(originalLen)} < ${String(spec.minOriginalChars)})`,
      );
    }
    out = `${out.slice(0, startIdx)}${spec.replacement}${out.slice(endIdx)}`;
    replaced++;
  }
  if (replaced !== specs.length) {
    throw new Error(
      `[sjcad-three-browser-optimize] ${leverLabel} count mismatch: ${String(replaced)} !== ${String(specs.length)}`,
    );
  }
  return out;
}

/**
 * Strip dead GLSL `#ifdef` / `#if` blocks whose guard matches any token in `deadTokens`,
 * preserving `#else` fallback branches verbatim and asserting exact stripped block count.
 */
function stripDeadGlslBlocks(
  glsl: string,
  deadTokens: readonly string[],
  expectedBlocks: number,
  chunkVar: string,
): string {
  const lines = glsl.split('\n');
  const out: string[] = [];
  interface Frame {
    readonly dead: boolean;
    inElse: boolean;
  }
  const stack: Frame[] = [];
  let strippedCount = 0;

  const isOutputActive = (): boolean => {
    for (const frame of stack) {
      if (frame.dead && !frame.inElse) return false;
    }
    return true;
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^#(?:ifdef|ifndef|if)\b/.test(trimmed)) {
      const parentActive = isOutputActive();
      const isDead =
        parentActive &&
        !trimmed.startsWith('#ifndef') &&
        deadTokens.some((tok) => trimmed.includes(tok));
      if (isDead) {
        strippedCount++;
        stack.push({ dead: true, inElse: false });
      } else {
        stack.push({ dead: false, inElse: false });
        if (parentActive) out.push(line);
      }
      continue;
    }
    if (/^#else\b/.test(trimmed)) {
      const top = stack[stack.length - 1];
      if (!top) {
        throw new Error(`[sjcad-three-browser-optimize] Unbalanced #else in ${chunkVar}`);
      }
      if (top.dead) {
        top.inElse = true;
      } else if (isOutputActive()) {
        out.push(line);
      }
      continue;
    }
    if (/^#endif\b/.test(trimmed)) {
      const top = stack.pop();
      if (!top) {
        throw new Error(`[sjcad-three-browser-optimize] Unbalanced #endif in ${chunkVar}`);
      }
      if (!top.dead && isOutputActive()) {
        out.push(line);
      }
      continue;
    }
    if (isOutputActive()) {
      out.push(line);
    }
  }

  if (stack.length !== 0) {
    throw new Error(`[sjcad-three-browser-optimize] Unclosed #if stack in ${chunkVar}`);
  }
  if (strippedCount !== expectedBlocks) {
    throw new Error(
      `[sjcad-three-browser-optimize] Lever 1H-d ${chunkVar} dead block count mismatch: expected ${String(expectedBlocks)}, found ${String(strippedCount)}`,
    );
  }
  return out.join('\n');
}

/**
 * Verified zero-call `three.core.js` tables & minimal overrides stripped with exact-match assertions (Lever `1S`).
 * SJ Cad uses hex color literals exclusively (zero CSS named colors) and zero shadow maps.
 */
const UNUSED_CORE_BLOCKS_1S: readonly SubsystemStubSpec[] = [
  {
    label: '_colorKeywords',
    header: 'const _colorKeywords = {',
    minOriginalChars: 3000,
    replacement: 'const _colorKeywords = {}',
  },
  {
    label: 'DirectionalLightShadow',
    header: 'class DirectionalLightShadow extends LightShadow {',
    minOriginalChars: 300,
    replacement:
      'class DirectionalLightShadow extends LightShadow { constructor() { super( null ); this.isDirectionalLightShadow = true; } }',
  },
  // Lever 1S-d: Minimal exact-contract sRGB/LinearSRGB ColorManagement (zero non-sRGB XYZ matrix conversions).
  {
    label: 'createColorManagement',
    header: 'function createColorManagement() {',
    minOriginalChars: 3500,
    replacement:
      'function createColorManagement() { const REC709_PRIMARIES = [ 0.640, 0.330, 0.300, 0.600, 0.150, 0.060 ]; const REC709_LUM = [ 0.2126, 0.7152, 0.0722 ]; const D65 = [ 0.3127, 0.3290 ]; const spaces = { [ LinearSRGBColorSpace ]: { primaries: REC709_PRIMARIES, whitePoint: D65, transfer: LinearTransfer, luminanceCoefficients: REC709_LUM, workingColorSpaceConfig: { unpackColorSpace: SRGBColorSpace }, outputColorSpaceConfig: { drawingBufferColorSpace: SRGBColorSpace } }, [ SRGBColorSpace ]: { primaries: REC709_PRIMARIES, whitePoint: D65, transfer: SRGBTransfer, luminanceCoefficients: REC709_LUM, outputColorSpaceConfig: { drawingBufferColorSpace: SRGBColorSpace } } }; return { enabled: true, workingColorSpace: LinearSRGBColorSpace, spaces, convert( color, src, dst ) { if ( this.enabled === false || src === dst || ! src || ! dst ) return color; if ( spaces[ src ].transfer === SRGBTransfer ) { color.r = SRGBToLinear( color.r ); color.g = SRGBToLinear( color.g ); color.b = SRGBToLinear( color.b ); } if ( spaces[ dst ].transfer === SRGBTransfer ) { color.r = LinearToSRGB( color.r ); color.g = LinearToSRGB( color.g ); color.b = LinearToSRGB( color.b ); } return color; }, fromWorkingColorSpace( c, dst ) { return this.convert( c, this.workingColorSpace, dst ); }, toWorkingColorSpace( c, src ) { return this.convert( c, src, this.workingColorSpace ); }, getPrimaries( cs ) { return spaces[ cs ].primaries; }, getTransfer( cs ) { return cs === NoColorSpace ? LinearTransfer : spaces[ cs ].transfer; }, getLuminanceCoefficients( t, cs = this.workingColorSpace ) { return t.fromArray( spaces[ cs ].luminanceCoefficients ); }, define( s ) { Object.assign( spaces, s ); }, _getMatrix( t ) { return t.set( 1, 0, 0, 0, 1, 0, 0, 0, 1 ); }, _getDrawingBufferColorSpace( cs ) { return spaces[ cs ].outputColorSpaceConfig.drawingBufferColorSpace; }, _getUnpackColorSpace( cs = this.workingColorSpace ) { return spaces[ cs ].workingColorSpaceConfig.unpackColorSpace; } }; }',
  },
  // Lever 1S-d: Minimal exact-contract Color (hex/RGB/copy/clone/multiplyScalar; zero HSL/CSS named colors/color-space bloat).
  {
    label: 'Color',
    header: 'class Color {',
    minOriginalChars: 10000,
    replacement:
      "class Color { constructor( r, g, b ) { Color.prototype.isColor = true; this.r = 1; this.g = 1; this.b = 1; return this.set( r, g, b ); } set( r, g, b ) { if ( g === undefined && b === undefined ) { if ( r && r.isColor ) this.copy( r ); else if ( typeof r === 'number' ) this.setHex( r ); else if ( typeof r === 'string' ) this.setStyle( r ); } else { this.setRGB( r, g, b ); } return this; } setScalar( s ) { this.r = s; this.g = s; this.b = s; return this; } setHex( hex, colorSpace = SRGBColorSpace ) { hex = Math.floor( hex ); this.r = ( hex >> 16 & 255 ) / 255; this.g = ( hex >> 8 & 255 ) / 255; this.b = ( hex & 255 ) / 255; ColorManagement.toWorkingColorSpace( this, colorSpace ); return this; } setRGB( r, g, b, colorSpace = ColorManagement.workingColorSpace ) { this.r = r; this.g = g; this.b = b; ColorManagement.toWorkingColorSpace( this, colorSpace ); return this; } setStyle( style, colorSpace = SRGBColorSpace ) { const m = /^#([A-Fa-f\\d]+)$/.exec( style ); if ( m ) { const hex = m[ 1 ]; if ( hex.length === 3 ) return this.setRGB( parseInt( hex.charAt( 0 ), 16 ) / 15, parseInt( hex.charAt( 1 ), 16 ) / 15, parseInt( hex.charAt( 2 ), 16 ) / 15, colorSpace ); if ( hex.length === 6 ) return this.setHex( parseInt( hex, 16 ), colorSpace ); } return this; } clone() { return new this.constructor( this.r, this.g, this.b ); } copy( c ) { this.r = c.r; this.g = c.g; this.b = c.b; return this; } getHex( colorSpace = SRGBColorSpace ) { ColorManagement.fromWorkingColorSpace( _color.copy( this ), colorSpace ); return Math.round( clamp( _color.r * 255, 0, 255 ) ) * 65536 + Math.round( clamp( _color.g * 255, 0, 255 ) ) * 256 + Math.round( clamp( _color.b * 255, 0, 255 ) ); } getRGB( target, colorSpace = ColorManagement.workingColorSpace ) { ColorManagement.fromWorkingColorSpace( _color.copy( this ), colorSpace ); target.r = _color.r; target.g = _color.g; target.b = _color.b; return target; } multiplyScalar( s ) { this.r *= s; this.g *= s; this.b *= s; return this; } equals( c ) { return c.r === this.r && c.g === this.g && c.b === this.b; } fromArray( a, o = 0 ) { this.r = a[ o ]; this.g = a[ o + 1 ]; this.b = a[ o + 2 ]; return this; } toArray( a = [], o = 0 ) { a[ o ] = this.r; a[ o + 1 ] = this.g; a[ o + 2 ] = this.b; return a; } }",
  },
  // Lever 1S-d: Minimal exact-contract Triangle preserving all 6 static raycast methods verbatim.
  {
    label: 'Triangle',
    header: 'class Triangle {',
    minOriginalChars: 10000,
    replacement:
      "class Triangle { constructor( a = new Vector3(), b = new Vector3(), c = new Vector3() ) { this.a = a; this.b = b; this.c = c; } static getNormal( a, b, c, target ) { target.subVectors( c, b ); _v0$1.subVectors( a, b ); target.cross( _v0$1 ); const l2 = target.lengthSq(); return l2 > 0 ? target.multiplyScalar( 1 / Math.sqrt( l2 ) ) : target.set( 0, 0, 0 ); } static getBarycoord( point, a, b, c, target ) { _v0$1.subVectors( c, a ); _v1$3.subVectors( b, a ); _v2$2.subVectors( point, a ); const d00 = _v0$1.dot( _v0$1 ), d01 = _v0$1.dot( _v1$3 ), d02 = _v0$1.dot( _v2$2 ), d11 = _v1$3.dot( _v1$3 ), d12 = _v1$3.dot( _v2$2 ), denom = d00 * d11 - d01 * d01; if ( denom === 0 ) { target.set( 0, 0, 0 ); return null; } const inv = 1 / denom, u = ( d11 * d02 - d01 * d12 ) * inv, v = ( d00 * d12 - d01 * d02 ) * inv; return target.set( 1 - u - v, v, u ); } static containsPoint( point, a, b, c ) { if ( this.getBarycoord( point, a, b, c, _v3$2 ) === null ) return false; return _v3$2.x >= 0 && _v3$2.y >= 0 && _v3$2.x + _v3$2.y <= 1; } static getInterpolation( point, p1, p2, p3, v1, v2, v3, target ) { if ( this.getBarycoord( point, p1, p2, p3, _v3$2 ) === null ) { target.x = 0; target.y = 0; if ( 'z' in target ) target.z = 0; if ( 'w' in target ) target.w = 0; return null; } target.setScalar( 0 ); target.addScaledVector( v1, _v3$2.x ); target.addScaledVector( v2, _v3$2.y ); target.addScaledVector( v3, _v3$2.z ); return target; } static getInterpolatedAttribute( attr, i1, i2, i3, barycoord, target ) { _v40.setScalar( 0 ); _v41.setScalar( 0 ); _v42.setScalar( 0 ); _v40.fromBufferAttribute( attr, i1 ); _v41.fromBufferAttribute( attr, i2 ); _v42.fromBufferAttribute( attr, i3 ); target.setScalar( 0 ); target.addScaledVector( _v40, barycoord.x ); target.addScaledVector( _v41, barycoord.y ); target.addScaledVector( _v42, barycoord.z ); return target; } static isFrontFacing( a, b, c, dir ) { _v0$1.subVectors( c, b ); _v1$3.subVectors( a, b ); return _v0$1.cross( _v1$3 ).dot( dir ) < 0; } set( a, b, c ) { this.a.copy( a ); this.b.copy( b ); this.c.copy( c ); return this; } copy( t ) { this.a.copy( t.a ); this.b.copy( t.b ); this.c.copy( t.c ); return this; } clone() { return new this.constructor().copy( this ); } getNormal( target ) { return Triangle.getNormal( this.a, this.b, this.c, target ); } equals( t ) { return t.a.equals( this.a ) && t.b.equals( this.b ) && t.c.equals( this.c ); } }",
  },
  // Lever 1S-c: Minimal exact-contract Vector4 (viewport/scissor/projectObject + Triangle.getInterpolatedAttribute).
  {
    label: 'Vector4',
    header: 'class Vector4 {',
    minOriginalChars: 10000,
    replacement:
      'class Vector4 { constructor( x = 0, y = 0, z = 0, w = 1 ) { Vector4.prototype.isVector4 = true; this.x = x; this.y = y; this.z = z; this.w = w; } get width() { return this.z; } set width( v ) { this.z = v; } get height() { return this.w; } set height( v ) { this.w = v; } set( x, y, z, w ) { this.x = x; this.y = y; this.z = z; this.w = w; return this; } setScalar( s ) { this.x = s; this.y = s; this.z = s; this.w = s; return this; } copy( v ) { this.x = v.x; this.y = v.y; this.z = v.z; this.w = v.w !== undefined ? v.w : 1; return this; } clone() { return new this.constructor( this.x, this.y, this.z, this.w ); } equals( v ) { return v.x === this.x && v.y === this.y && v.z === this.z && v.w === this.w; } multiplyScalar( s ) { this.x *= s; this.y *= s; this.z *= s; this.w *= s; return this; } floor() { this.x = Math.floor( this.x ); this.y = Math.floor( this.y ); this.z = Math.floor( this.z ); this.w = Math.floor( this.w ); return this; } round() { this.x = Math.round( this.x ); this.y = Math.round( this.y ); this.z = Math.round( this.z ); this.w = Math.round( this.w ); return this; } applyMatrix4( m ) { const x = this.x, y = this.y, z = this.z, w = this.w, e = m.elements; this.x = e[ 0 ] * x + e[ 4 ] * y + e[ 8 ] * z + e[ 12 ] * w; this.y = e[ 1 ] * x + e[ 5 ] * y + e[ 9 ] * z + e[ 13 ] * w; this.z = e[ 2 ] * x + e[ 6 ] * y + e[ 10 ] * z + e[ 14 ] * w; this.w = e[ 3 ] * x + e[ 7 ] * y + e[ 11 ] * z + e[ 15 ] * w; return this; } setFromMatrixPosition( m ) { const e = m.elements; this.x = e[ 12 ]; this.y = e[ 13 ]; this.z = e[ 14 ]; this.w = 1; return this; } fromArray( a, o = 0 ) { this.x = a[ o ]; this.y = a[ o + 1 ]; this.z = a[ o + 2 ]; this.w = a[ o + 3 ]; return this; } fromBufferAttribute( a, i ) { this.x = a.getX( i ); this.y = a.getY( i ); this.z = a.getZ( i ); this.w = a.getW( i ); return this; } }',
  },
  // Lever 1S-c: Prune 15 unreferenced helpers from MathUtils namespace object so Rollup tree-shakes them cleanly.
  {
    label: 'MathUtils',
    header: 'const MathUtils = {',
    minOriginalChars: 4000,
    replacement:
      'const MathUtils = { DEG2RAD, RAD2DEG, generateUUID, clamp, lerp, smoothstep, degToRad, radToDeg, normalize }',
  },
  // Lever 1S-e: Exact-contract XYZ-only Euler/Quaternion conversions + lean Matrix3, Vector2, Box3, Sphere, Plane.
  {
    label: 'Euler.setFromRotationMatrix',
    header: '\tsetFromRotationMatrix( m, order = this._order, update = true ) {',
    minOriginalChars: 1800,
    replacement:
      '\tsetFromRotationMatrix( m, order = this._order, update = true ) { const te = m.elements, m11 = te[ 0 ], m12 = te[ 4 ], m13 = te[ 8 ], m22 = te[ 5 ], m23 = te[ 9 ], m32 = te[ 6 ], m33 = te[ 10 ]; this._y = Math.asin( clamp( m13, - 1, 1 ) ); if ( Math.abs( m13 ) < 0.9999999 ) { this._x = Math.atan2( - m23, m33 ); this._z = Math.atan2( - m12, m11 ); } else { this._x = Math.atan2( m32, m22 ); this._z = 0; } this._order = order; if ( update === true ) this._onChangeCallback(); return this; }',
  },
  {
    label: 'Quaternion.setFromEuler',
    header: '\tsetFromEuler( euler, update = true ) {',
    minOriginalChars: 1500,
    replacement:
      '\tsetFromEuler( euler, update = true ) { const x = euler._x, y = euler._y, z = euler._z; const c1 = Math.cos( x / 2 ), c2 = Math.cos( y / 2 ), c3 = Math.cos( z / 2 ), s1 = Math.sin( x / 2 ), s2 = Math.sin( y / 2 ), s3 = Math.sin( z / 2 ); this._x = s1 * c2 * c3 + c1 * s2 * s3; this._y = c1 * s2 * c3 - s1 * c2 * s3; this._z = c1 * c2 * s3 + s1 * s2 * c3; this._w = c1 * c2 * c3 - s1 * s2 * s3; if ( update !== false ) this._onChangeCallback(); return this; }',
  },
  {
    label: 'Matrix3',
    header: 'class Matrix3 {',
    minOriginalChars: 10000,
    replacement:
      'class Matrix3 { constructor( n11, n12, n13, n21, n22, n23, n31, n32, n33 ) { Matrix3.prototype.isMatrix3 = true; this.elements = [ 1, 0, 0, 0, 1, 0, 0, 0, 1 ]; if ( n11 !== undefined ) this.set( n11, n12, n13, n21, n22, n23, n31, n32, n33 ); } set( n11, n12, n13, n21, n22, n23, n31, n32, n33 ) { const te = this.elements; te[ 0 ] = n11; te[ 1 ] = n21; te[ 2 ] = n31; te[ 3 ] = n12; te[ 4 ] = n22; te[ 5 ] = n32; te[ 6 ] = n13; te[ 7 ] = n23; te[ 8 ] = n33; return this; } copy( m ) { const te = this.elements, me = m.elements; for ( let i = 0; i < 9; i ++ ) te[ i ] = me[ i ]; return this; } clone() { return new this.constructor().copy( this ); } fromArray( a, o = 0 ) { for ( let i = 0; i < 9; i ++ ) this.elements[ i ] = a[ i + o ]; return this; } setFromMatrix4( m ) { const me = m.elements; return this.set( me[ 0 ], me[ 4 ], me[ 8 ], me[ 1 ], me[ 5 ], me[ 9 ], me[ 2 ], me[ 6 ], me[ 10 ] ); } invert() { const te = this.elements, n11 = te[ 0 ], n21 = te[ 1 ], n31 = te[ 2 ], n12 = te[ 3 ], n22 = te[ 4 ], n32 = te[ 5 ], n13 = te[ 6 ], n23 = te[ 7 ], n33 = te[ 8 ], t11 = n33 * n22 - n32 * n23, t12 = n32 * n13 - n33 * n12, t13 = n23 * n12 - n22 * n13, det = n11 * t11 + n21 * t12 + n31 * t13; if ( det === 0 ) return this.set( 0, 0, 0, 0, 0, 0, 0, 0, 0 ); const d = 1 / det; te[ 0 ] = t11 * d; te[ 1 ] = ( n31 * n23 - n33 * n21 ) * d; te[ 2 ] = ( n32 * n21 - n31 * n22 ) * d; te[ 3 ] = t12 * d; te[ 4 ] = ( n33 * n11 - n31 * n13 ) * d; te[ 5 ] = ( n31 * n12 - n32 * n11 ) * d; te[ 6 ] = t13 * d; te[ 7 ] = ( n21 * n13 - n23 * n11 ) * d; te[ 8 ] = ( n22 * n11 - n21 * n12 ) * d; return this; } transpose() { let t; const m = this.elements; t = m[ 1 ]; m[ 1 ] = m[ 3 ]; m[ 3 ] = t; t = m[ 2 ]; m[ 2 ] = m[ 6 ]; m[ 6 ] = t; t = m[ 5 ]; m[ 5 ] = m[ 7 ]; m[ 7 ] = t; return this; } getNormalMatrix( m4 ) { return this.setFromMatrix4( m4 ).invert().transpose(); } equals( m ) { const te = this.elements, me = m.elements; for ( let i = 0; i < 9; i ++ ) if ( te[ i ] !== me[ i ] ) return false; return true; } }',
  },
  {
    label: 'Vector2',
    header: 'class Vector2 {',
    minOriginalChars: 12000,
    replacement:
      'class Vector2 { constructor( x = 0, y = 0 ) { Vector2.prototype.isVector2 = true; this.x = x; this.y = y; } get width() { return this.x; } set width( v ) { this.x = v; } get height() { return this.y; } set height( v ) { this.y = v; } set( x, y ) { this.x = x; this.y = y; return this; } setScalar( s ) { this.x = s; this.y = s; return this; } clone() { return new this.constructor( this.x, this.y ); } copy( v ) { this.x = v.x; this.y = v.y; return this; } add( v ) { this.x += v.x; this.y += v.y; return this; } sub( v ) { this.x -= v.x; this.y -= v.y; return this; } subVectors( a, b ) { this.x = a.x - b.x; this.y = a.y - b.y; return this; } addScaledVector( v, s ) { this.x += v.x * s; this.y += v.y * s; return this; } multiplyScalar( s ) { this.x *= s; this.y *= s; return this; } divideScalar( s ) { return this.multiplyScalar( 1 / s ); } min( v ) { this.x = Math.min( this.x, v.x ); this.y = Math.min( this.y, v.y ); return this; } max( v ) { this.x = Math.max( this.x, v.x ); this.y = Math.max( this.y, v.y ); return this; } clamp( min, max ) { this.x = Math.max( min.x, Math.min( max.x, this.x ) ); this.y = Math.max( min.y, Math.min( max.y, this.y ) ); return this; } floor() { this.x = Math.floor( this.x ); this.y = Math.floor( this.y ); return this; } ceil() { this.x = Math.ceil( this.x ); this.y = Math.ceil( this.y ); return this; } round() { this.x = Math.round( this.x ); this.y = Math.round( this.y ); return this; } negate() { this.x = - this.x; this.y = - this.y; return this; } dot( v ) { return this.x * v.x + this.y * v.y; } cross( v ) { return this.x * v.y - this.y * v.x; } lengthSq() { return this.x * this.x + this.y * this.y; } length() { return Math.sqrt( this.x * this.x + this.y * this.y ); } normalize() { return this.divideScalar( this.length() || 1 ); } distanceTo( v ) { return Math.sqrt( this.distanceToSquared( v ) ); } distanceToSquared( v ) { const dx = this.x - v.x, dy = this.y - v.y; return dx * dx + dy * dy; } lerp( v, a ) { this.x += ( v.x - this.x ) * a; this.y += ( v.y - this.y ) * a; return this; } equals( v ) { return v.x === this.x && v.y === this.y; } fromArray( a, o = 0 ) { this.x = a[ o ]; this.y = a[ o + 1 ]; return this; } toArray( a = [], o = 0 ) { a[ o ] = this.x; a[ o + 1 ] = this.y; return a; } fromBufferAttribute( a, i ) { this.x = a.getX( i ); this.y = a.getY( i ); return this; } }',
  },
  {
    label: 'Box3',
    header: 'class Box3 {',
    minOriginalChars: 12000,
    replacement:
      'class Box3 { constructor( min = new Vector3( + Infinity, + Infinity, + Infinity ), max = new Vector3( - Infinity, - Infinity, - Infinity ) ) { this.isBox3 = true; this.min = min; this.max = max; } set( min, max ) { this.min.copy( min ); this.max.copy( max ); return this; } setFromBufferAttribute( a ) { let minX = + Infinity, minY = + Infinity, minZ = + Infinity, maxX = - Infinity, maxY = - Infinity, maxZ = - Infinity; for ( let i = 0, l = a.count; i < l; i ++ ) { const x = a.getX( i ), y = a.getY( i ), z = a.getZ( i ); if ( x < minX ) minX = x; if ( y < minY ) minY = y; if ( z < minZ ) minZ = z; if ( x > maxX ) maxX = x; if ( y > maxY ) maxY = y; if ( z > maxZ ) maxZ = z; } this.min.set( minX, minY, minZ ); this.max.set( maxX, maxY, maxZ ); return this; } setFromPoints( pts ) { this.makeEmpty(); for ( let i = 0, l = pts.length; i < l; i ++ ) this.expandByPoint( pts[ i ] ); return this; } clone() { return new this.constructor().copy( this ); } copy( b ) { this.min.copy( b.min ); this.max.copy( b.max ); return this; } makeEmpty() { this.min.x = this.min.y = this.min.z = + Infinity; this.max.x = this.max.y = this.max.z = - Infinity; return this; } isEmpty() { return this.max.x < this.min.x || this.max.y < this.min.y || this.max.z < this.min.z; } getCenter( t ) { return this.isEmpty() ? t.set( 0, 0, 0 ) : t.addVectors( this.min, this.max ).multiplyScalar( 0.5 ); } expandByPoint( p ) { this.min.min( p ); this.max.max( p ); return this; } union( b ) { this.min.min( b.min ); this.max.max( b.max ); return this; } applyMatrix4( m ) { if ( this.isEmpty() ) return this; const xs = [ this.min.x, this.max.x ], ys = [ this.min.y, this.max.y ], zs = [ this.min.z, this.max.z ]; const p = new Vector3(); this.makeEmpty(); for ( let i = 0; i < 2; i ++ ) for ( let j = 0; j < 2; j ++ ) for ( let k = 0; k < 2; k ++ ) this.expandByPoint( p.set( xs[ i ], ys[ j ], zs[ k ] ).applyMatrix4( m ) ); return this; } equals( b ) { return b.min.equals( this.min ) && b.max.equals( this.max ); } }',
  },
  {
    label: 'Sphere',
    header: 'class Sphere {',
    minOriginalChars: 6000,
    replacement:
      'class Sphere { constructor( center = new Vector3(), radius = - 1 ) { this.center = center; this.radius = radius; } set( c, r ) { this.center.copy( c ); this.radius = r; return this; } setFromPoints( pts, optCenter ) { const c = this.center; if ( optCenter !== undefined ) c.copy( optCenter ); else _box$3.setFromPoints( pts ).getCenter( c ); let maxR2 = 0; for ( let i = 0, l = pts.length; i < l; i ++ ) maxR2 = Math.max( maxR2, c.distanceToSquared( pts[ i ] ) ); this.radius = Math.sqrt( maxR2 ); return this; } copy( s ) { this.center.copy( s.center ); this.radius = s.radius; return this; } clone() { return new this.constructor().copy( this ); } isEmpty() { return this.radius < 0; } makeEmpty() { this.center.set( 0, 0, 0 ); this.radius = - 1; return this; } containsPoint( p ) { return p.distanceToSquared( this.center ) <= this.radius * this.radius; } expandByPoint( p ) { if ( this.isEmpty() ) { this.center.copy( p ); this.radius = 0; return this; } _v1$2.subVectors( p, this.center ); const l2 = _v1$2.lengthSq(); if ( l2 > this.radius * this.radius ) { const hl = Math.sqrt( l2 ); const nr = ( this.radius + hl ) * 0.5; const k = ( nr - this.radius ) / hl; this.radius = nr; this.center.addScaledVector( _v1$2, k ); } return this; } applyMatrix4( m ) { this.center.applyMatrix4( m ); this.radius = this.radius * m.getMaxScaleOnAxis(); return this; } union( s ) { if ( s.isEmpty() ) return this; if ( this.isEmpty() ) { this.copy( s ); return this; } if ( this.center.equals( s.center ) ) { this.radius = Math.max( this.radius, s.radius ); } else { _v2$1.subVectors( s.center, this.center ).setLength( s.radius ); this.expandByPoint( _v1$2.copy( s.center ).add( _v2$1 ) ); this.expandByPoint( _v1$2.copy( s.center ).sub( _v2$1 ) ); } return this; } equals( s ) { return s.center.equals( this.center ) && s.radius === this.radius; } }',
  },
  {
    label: 'Plane',
    header: 'class Plane {',
    minOriginalChars: 5500,
    replacement:
      'class Plane { constructor( normal = new Vector3( 1, 0, 0 ), constant = 0 ) { this.isPlane = true; this.normal = normal; this.constant = constant; } set( n, c ) { this.normal.copy( n ); this.constant = c; return this; } setComponents( x, y, z, w ) { this.normal.set( x, y, z ); this.constant = w; return this; } setFromNormalAndCoplanarPoint( n, p ) { this.normal.copy( n ); this.constant = - p.dot( this.normal ); return this; } clone() { return new this.constructor().copy( this ); } copy( p ) { this.normal.copy( p.normal ); this.constant = p.constant; return this; } normalize() { const inv = 1.0 / this.normal.length(); this.normal.multiplyScalar( inv ); this.constant *= inv; return this; } distanceToPoint( p ) { return this.normal.dot( p ) + this.constant; } equals( p ) { return p.normal.equals( this.normal ) && p.constant === this.constant; } }',
  },
  // Lever 1S-g: Remaining verified zero-call geometry/matrix/frustum methods.
  {
    label: 'BufferGeometry.setFromPoints',
    header: "\tsetFromPoints( points ) {\n\n\t\tconst positionAttribute = this.getAttribute( 'position' );",
    minOriginalChars: 750,
    replacement: '\tsetFromPoints() { return this; }',
  },
  {
    label: 'BufferGeometry.normalizeNormals',
    header: '\tnormalizeNormals() {',
    minOriginalChars: 200,
    replacement: '\tnormalizeNormals() {}',
  },
  {
    label: 'Matrix4.makeTranslation',
    header: '\tmakeTranslation( x, y, z ) {',
    minOriginalChars: 200,
    replacement: '\tmakeTranslation() { return this; }',
  },
  {
    label: 'Matrix4.makeRotationX',
    header: '\tmakeRotationX( theta ) {',
    minOriginalChars: 140,
    replacement: '\tmakeRotationX() { return this; }',
  },
  {
    label: 'Matrix4.makeScale',
    header: '\tmakeScale( x, y, z ) {',
    minOriginalChars: 100,
    replacement: '\tmakeScale() { return this; }',
  },
  {
    label: 'Matrix4.extractRotation',
    header: '\textractRotation( m ) {',
    minOriginalChars: 550,
    replacement: '\textractRotation() { return this; }',
  },
  {
    label: 'Object3D.rotateOnAxis',
    header: '\trotateOnAxis( axis, angle ) {',
    minOriginalChars: 150,
    replacement: '\trotateOnAxis() { return this; }',
  },
  {
    label: 'Object3D.removeFromParent',
    header: '\tremoveFromParent() {',
    minOriginalChars: 100,
    replacement: '\tremoveFromParent() { return this; }',
  },
  {
    label: 'Frustum.intersectsBox',
    header: '\tintersectsBox( box ) {\n\n\t\tconst planes = this.planes;',
    minOriginalChars: 350,
    replacement: '\tintersectsBox() { return false; }',
  },
  {
    label: 'Frustum.containsPoint',
    header: '\tcontainsPoint( point ) {\n\n\t\tconst planes = this.planes;',
    minOriginalChars: 140,
    replacement: '\tcontainsPoint() { return false; }',
  },
  {
    label: 'BufferAttribute.copyArray',
    header: '\tcopyArray( array ) {',
    minOriginalChars: 50,
    replacement: '\tcopyArray() { return this; }',
  },
];

/**
 * Lever `1T-a` (`W12-R1`): Exact-contract lean Material, Camera, Scene, Points, and dead-method
 * replacements in `three.core.js` preserving every property & math branch used by SJ Cad's
 * 5 active materials (`MeshStandardMaterial`, `MeshBasicMaterial`, `LineBasicMaterial`,
 * `LineDashedMaterial`, `PointsMaterial`), Perspective/Orthographic cameras, and WebGL2 renderer.
 */
const UNUSED_CORE_BLOCKS_1T: readonly SubsystemStubSpec[] = [
  {
    label: 'Material',
    header: 'class Material extends EventDispatcher {',
    minOriginalChars: 18000,
    replacement:
      "class Material extends EventDispatcher { constructor() { super(); this.isMaterial = true; Object.defineProperty( this, 'id', { value: _materialId ++ } ); this.uuid = generateUUID(); this.name = ''; this.type = 'Material'; this.blending = NormalBlending; this.side = FrontSide; this.vertexColors = false; this.opacity = 1; this.transparent = false; this.alphaHash = false; this.blendSrc = SrcAlphaFactor; this.blendDst = OneMinusSrcAlphaFactor; this.blendEquation = AddEquation; this.blendSrcAlpha = null; this.blendDstAlpha = null; this.blendEquationAlpha = null; this.blendColor = new Color( 0, 0, 0 ); this.blendAlpha = 0; this.depthFunc = LessEqualDepth; this.depthTest = true; this.depthWrite = true; this.colorWrite = true; this.stencilWrite = false; this.polygonOffset = false; this.polygonOffsetFactor = 0; this.polygonOffsetUnits = 0; this.premultipliedAlpha = false; this.forceSinglePass = false; this.allowOverride = true; this.visible = true; this.toneMapped = true; this.userData = {}; this.version = 0; this._alphaTest = 0; } get alphaTest() { return this._alphaTest; } set alphaTest( v ) { if ( ( this._alphaTest > 0 ) !== ( v > 0 ) ) this.version ++; this._alphaTest = v; } onBeforeRender() {} setValues( values ) { if ( values === undefined ) return; for ( const key in values ) { const nv = values[ key ]; if ( nv === undefined ) continue; const cv = this[ key ]; if ( cv && cv.isColor ) cv.set( nv ); else if ( cv && cv.isVector3 && nv && nv.isVector3 ) cv.copy( nv ); else this[ key ] = nv; } } dispose() { this.dispatchEvent( { type: 'dispose' } ); } set needsUpdate( v ) { if ( v === true ) this.version ++; } }",
  },
  {
    label: 'MeshStandardMaterial',
    header: 'class MeshStandardMaterial extends Material {',
    minOriginalChars: 8000,
    replacement:
      "class MeshStandardMaterial extends Material { constructor( parameters ) { super(); this.isMeshStandardMaterial = true; this.defines = { 'STANDARD': '' }; this.type = 'MeshStandardMaterial'; this.color = new Color( 0xffffff ); this.roughness = 1.0; this.metalness = 0.0; this.emissive = new Color( 0x000000 ); this.emissiveIntensity = 1.0; this.wireframe = false; this.wireframeLinewidth = 1; this.flatShading = false; this.fog = true; this.setValues( parameters ); } }",
  },
  {
    label: 'MeshBasicMaterial',
    header: 'class MeshBasicMaterial extends Material {',
    minOriginalChars: 4500,
    replacement:
      "class MeshBasicMaterial extends Material { constructor( parameters ) { super(); this.isMeshBasicMaterial = true; this.type = 'MeshBasicMaterial'; this.color = new Color( 0xffffff ); this.wireframe = false; this.wireframeLinewidth = 1; this.fog = true; this.setValues( parameters ); } }",
  },
  {
    label: 'LineBasicMaterial',
    header: 'class LineBasicMaterial extends Material {',
    minOriginalChars: 1800,
    replacement:
      "class LineBasicMaterial extends Material { constructor( parameters ) { super(); this.isLineBasicMaterial = true; this.type = 'LineBasicMaterial'; this.color = new Color( 0xffffff ); this.linewidth = 1; this.fog = true; this.setValues( parameters ); } }",
  },
  {
    label: 'LineDashedMaterial',
    header: 'class LineDashedMaterial extends LineBasicMaterial {',
    minOriginalChars: 1000,
    replacement:
      "class LineDashedMaterial extends LineBasicMaterial { constructor( parameters ) { super(); this.isLineDashedMaterial = true; this.type = 'LineDashedMaterial'; this.scale = 1; this.dashSize = 3; this.gapSize = 1; this.setValues( parameters ); } }",
  },
  {
    label: 'PointsMaterial',
    header: 'class PointsMaterial extends Material {',
    minOriginalChars: 2200,
    replacement:
      "class PointsMaterial extends Material { constructor( parameters ) { super(); this.isPointsMaterial = true; this.type = 'PointsMaterial'; this.color = new Color( 0xffffff ); this.size = 1; this.sizeAttenuation = true; this.fog = true; this.setValues( parameters ); } }",
  },
  {
    label: 'Camera',
    header: 'class Camera extends Object3D {',
    minOriginalChars: 1800,
    replacement:
      "class Camera extends Object3D { constructor() { super(); this.isCamera = true; this.type = 'Camera'; this.matrixWorldInverse = new Matrix4(); this.projectionMatrix = new Matrix4(); this.projectionMatrixInverse = new Matrix4(); this.coordinateSystem = WebGLCoordinateSystem; } updateMatrixWorld( force ) { super.updateMatrixWorld( force ); this.matrixWorldInverse.copy( this.matrixWorld ).invert(); } updateWorldMatrix( up, uc ) { super.updateWorldMatrix( up, uc ); this.matrixWorldInverse.copy( this.matrixWorld ).invert(); } }",
  },
  {
    label: 'PerspectiveCamera',
    header: 'class PerspectiveCamera extends Camera {',
    minOriginalChars: 7000,
    replacement:
      "class PerspectiveCamera extends Camera { constructor( fov = 50, aspect = 1, near = 0.1, far = 2000 ) { super(); this.isPerspectiveCamera = true; this.type = 'PerspectiveCamera'; this.fov = fov; this.zoom = 1; this.near = near; this.far = far; this.focus = 10; this.aspect = aspect; this.view = null; this.filmGauge = 35; this.filmOffset = 0; this.updateProjectionMatrix(); } updateProjectionMatrix() { const near = this.near; const top = near * Math.tan( DEG2RAD * 0.5 * this.fov ) / this.zoom; const height = 2 * top; const width = this.aspect * height; const left = - 0.5 * width; this.projectionMatrix.makePerspective( left, left + width, top, top - height, near, this.far, this.coordinateSystem ); this.projectionMatrixInverse.copy( this.projectionMatrix ).invert(); } }",
  },
  {
    label: 'OrthographicCamera',
    header: 'class OrthographicCamera extends Camera {',
    minOriginalChars: 4000,
    replacement:
      "class OrthographicCamera extends Camera { constructor( left = - 1, right = 1, top = 1, bottom = - 1, near = 0.1, far = 2000 ) { super(); this.isOrthographicCamera = true; this.type = 'OrthographicCamera'; this.zoom = 1; this.view = null; this.left = left; this.right = right; this.top = top; this.bottom = bottom; this.near = near; this.far = far; this.updateProjectionMatrix(); } updateProjectionMatrix() { const dx = ( this.right - this.left ) / ( 2 * this.zoom ); const dy = ( this.top - this.bottom ) / ( 2 * this.zoom ); const cx = ( this.right + this.left ) / 2; const cy = ( this.top + this.bottom ) / 2; this.projectionMatrix.makeOrthographic( cx - dx, cx + dx, cy + dy, cy - dy, this.near, this.far, this.coordinateSystem ); this.projectionMatrixInverse.copy( this.projectionMatrix ).invert(); } }",
  },
  {
    label: 'Scene',
    header: 'class Scene extends Object3D {',
    minOriginalChars: 2800,
    replacement:
      "class Scene extends Object3D { constructor() { super(); this.isScene = true; this.type = 'Scene'; this.background = null; this.environment = null; this.fog = null; this.backgroundBlurriness = 0; this.backgroundIntensity = 1; this.overrideMaterial = null; } }",
  },
  {
    label: 'Points',
    header: 'class Points extends Object3D {',
    minOriginalChars: 3500,
    replacement:
      "class Points extends Object3D { constructor( geometry = new BufferGeometry(), material = new PointsMaterial() ) { super(); this.isPoints = true; this.type = 'Points'; this.geometry = geometry; this.material = material; } }",
  },
  {
    label: 'Quaternion.slerpFlat',
    header: '\tstatic slerpFlat( dst, dstOffset, src0, srcOffset0, src1, srcOffset1, t ) {',
    minOriginalChars: 1200,
    replacement: '\tstatic slerpFlat() {}',
  },
  {
    label: 'Quaternion.multiplyQuaternionsFlat',
    header: '\tstatic multiplyQuaternionsFlat( dst, dstOffset, src0, srcOffset0, src1, srcOffset1 ) {',
    minOriginalChars: 400,
    replacement: '\tstatic multiplyQuaternionsFlat( dst ) { return dst; }',
  },
  {
    label: 'InstancedMesh.setMorphAt',
    header: '\tsetMorphAt( index, object ) {',
    minOriginalChars: 600,
    replacement: '\tsetMorphAt() {}',
  },
  {
    label: 'Mesh.getVertexPosition',
    header: '\tgetVertexPosition( index, target ) {\n\n\t\tconst geometry = this.geometry;\n\t\tconst position = geometry.attributes.position;\n\t\tconst morphPosition = geometry.morphAttributes.position;',
    minOriginalChars: 700,
    replacement: '\tgetVertexPosition( _i, target ) { return target; }',
  },
  {
    label: 'Euler.reorder',
    header: '\treorder( newOrder ) {',
    minOriginalChars: 100,
    replacement: '\treorder() { return this; }',
  },
  {
    label: 'BufferGeometry.clearGroups',
    header: '\tclearGroups() {',
    minOriginalChars: 40,
    replacement: '\tclearGroups() { this.groups = []; }',
  },
  // Lever 1T-d: Morph-free BufferGeometry bounding/normal computation & dead math methods.
  {
    label: 'BufferGeometry.computeBoundingBox',
    header: '\tcomputeBoundingBox() {\n\n\t\tif ( this.boundingBox === null ) {',
    minOriginalChars: 1400,
    replacement:
      '\tcomputeBoundingBox() { if ( this.boundingBox === null ) this.boundingBox = new Box3(); const pos = this.attributes.position; if ( pos !== undefined ) this.boundingBox.setFromBufferAttribute( pos ); else this.boundingBox.makeEmpty(); }',
  },
  {
    label: 'BufferGeometry.computeBoundingSphere',
    header: '\tcomputeBoundingSphere() {\n\n\t\tif ( this.boundingSphere === null ) {',
    minOriginalChars: 2000,
    replacement:
      '\tcomputeBoundingSphere() { if ( this.boundingSphere === null ) this.boundingSphere = new Sphere(); const pos = this.attributes.position; if ( pos ) { const c = this.boundingSphere.center; _box$1.setFromBufferAttribute( pos ); _box$1.getCenter( c ); let maxR2 = 0; for ( let i = 0, il = pos.count; i < il; i ++ ) { _vector$3.fromBufferAttribute( pos, i ); maxR2 = Math.max( maxR2, c.distanceToSquared( _vector$3 ) ); } this.boundingSphere.radius = Math.sqrt( maxR2 ); } }',
  },
  {
    label: 'BufferGeometry.computeVertexNormals',
    header: '\tcomputeVertexNormals() {\n\n\t\tconst index = this.index;',
    minOriginalChars: 1800,
    replacement:
      "\tcomputeVertexNormals() { const index = this.index, pos = this.getAttribute( 'position' ); if ( pos === undefined ) return; let n = this.getAttribute( 'normal' ); if ( n === undefined ) { n = new BufferAttribute( new Float32Array( pos.count * 3 ), 3 ); this.setAttribute( 'normal', n ); } else { for ( let i = 0, il = n.count; i < il; i ++ ) n.setXYZ( i, 0, 0, 0 ); } const pA = new Vector3(), pB = new Vector3(), pC = new Vector3(), nA = new Vector3(), nB = new Vector3(), nC = new Vector3(), cb = new Vector3(), ab = new Vector3(); if ( index ) { for ( let i = 0, il = index.count; i < il; i += 3 ) { const vA = index.getX( i ), vB = index.getX( i + 1 ), vC = index.getX( i + 2 ); pA.fromBufferAttribute( pos, vA ); pB.fromBufferAttribute( pos, vB ); pC.fromBufferAttribute( pos, vC ); cb.subVectors( pC, pB ); ab.subVectors( pA, pB ); cb.cross( ab ); nA.fromBufferAttribute( n, vA ).add( cb ); nB.fromBufferAttribute( n, vB ).add( cb ); nC.fromBufferAttribute( n, vC ).add( cb ); n.setXYZ( vA, nA.x, nA.y, nA.z ); n.setXYZ( vB, nB.x, nB.y, nB.z ); n.setXYZ( vC, nC.x, nC.y, nC.z ); } } else { for ( let i = 0, il = pos.count; i < il; i += 3 ) { pA.fromBufferAttribute( pos, i ); pB.fromBufferAttribute( pos, i + 1 ); pC.fromBufferAttribute( pos, i + 2 ); cb.subVectors( pC, pB ); ab.subVectors( pA, pB ); cb.cross( ab ); n.setXYZ( i, cb.x, cb.y, cb.z ); n.setXYZ( i + 1, cb.x, cb.y, cb.z ); n.setXYZ( i + 2, cb.x, cb.y, cb.z ); } } const v = new Vector3(); for ( let i = 0, il = n.count; i < il; i ++ ) { v.fromBufferAttribute( n, i ).normalize(); n.setXYZ( i, v.x, v.y, v.z ); } n.needsUpdate = true; }",
  },
  {
    label: 'Mesh._computeIntersections',
    header: '\t_computeIntersections( raycaster, intersects, rayLocalSpace ) {',
    minOriginalChars: 2800,
    replacement:
      '\t_computeIntersections( raycaster, intersects, ray ) { const g = this.geometry, m = this.material, idx = g.index, pos = g.attributes.position; if ( pos === undefined ) return; const dr = g.drawRange, lim = idx !== null ? idx.count : pos.count; const run = ( s, e, mat, mi ) => { for ( let i = s; i < e; i += 3 ) { const a = idx !== null ? idx.getX( i ) : i, b = idx !== null ? idx.getX( i + 1 ) : i + 1, c = idx !== null ? idx.getX( i + 2 ) : i + 2; _vA$1.fromBufferAttribute( pos, a ); _vB$1.fromBufferAttribute( pos, b ); _vC$1.fromBufferAttribute( pos, c ); const res = checkIntersection$1( this, mat, raycaster, ray, _vA$1, _vB$1, _vC$1, _intersectionPoint ); if ( res ) { res.face = { a, b, c, normal: Triangle.getNormal( _vA$1, _vB$1, _vC$1, new Vector3() ), materialIndex: mi }; res.faceIndex = Math.floor( i / 3 ); intersects.push( res ); } } }; if ( Array.isArray( m ) ) { for ( let i = 0; i < g.groups.length; i ++ ) { const gr = g.groups[ i ], gm = m[ gr.materialIndex ]; if ( gm !== undefined ) run( Math.max( gr.start, dr.start ), Math.min( lim, Math.min( gr.start + gr.count, dr.start + dr.count ) ), gm, gr.materialIndex ); } } else { run( Math.max( 0, dr.start ), Math.min( lim, dr.start + dr.count ), m, 0 ); } }',
  },
  {
    label: 'Quaternion.random',
    header: '\trandom() {\n\n\t\t// Ken Shoemake',
    minOriginalChars: 350,
    replacement: '\trandom() { return this; }',
  },
  {
    label: 'Quaternion.fromBufferAttribute',
    header: '\tfromBufferAttribute( attribute, index ) {\n\n\t\tthis._x = attribute.getX( index );',
    minOriginalChars: 180,
    replacement: '\tfromBufferAttribute() { return this; }',
  },
  {
    label: 'Ray.closestPointToPoint',
    header: '\tclosestPointToPoint( point, target ) {',
    minOriginalChars: 250,
    replacement: '\tclosestPointToPoint( _p, t ) { return t; }',
  },
  {
    label: 'Ray.intersectsPlane',
    header: '\tintersectsPlane( plane ) {',
    minOriginalChars: 300,
    replacement: '\tintersectsPlane() { return false; }',
  },
  {
    label: 'Ray.recast',
    header: '\trecast( t ) {',
    minOriginalChars: 60,
    replacement: '\trecast() { return this; }',
  },
  {
    label: 'Matrix4.transpose',
    header: '\ttranspose() {\n\n\t\tconst te = this.elements;\n\t\tlet tmp;',
    minOriginalChars: 300,
    replacement: '\ttranspose() { return this; }',
  },
  {
    label: 'Matrix4.scale',
    header: '\tscale( v ) {\n\n\t\tconst te = this.elements;\n\t\tconst x = v.x, y = v.y, z = v.z;',
    minOriginalChars: 200,
    replacement: '\tscale() { return this; }',
  },
  // Lever 1T-e: Lean Spherical, Frustum, dead BufferAttribute & morph stubs.
  {
    label: 'Spherical',
    header: 'class Spherical {',
    minOriginalChars: 2000,
    replacement:
      'class Spherical { constructor( r = 1, p = 0, t = 0 ) { this.radius = r; this.phi = p; this.theta = t; } set( r, p, t ) { this.radius = r; this.phi = p; this.theta = t; return this; } copy( s ) { return this.set( s.radius, s.phi, s.theta ); } makeSafe() { const e = 1e-6; this.phi = Math.max( e, Math.min( Math.PI - e, this.phi ) ); return this; } setFromVector3( v ) { return this.setFromCartesianCoords( v.x, v.y, v.z ); } setFromCartesianCoords( x, y, z ) { this.radius = Math.sqrt( x * x + y * y + z * z ); if ( this.radius === 0 ) { this.theta = 0; this.phi = 0; } else { this.theta = Math.atan2( x, z ); this.phi = Math.acos( clamp( y / this.radius, - 1, 1 ) ); } return this; } }',
  },
  {
    label: 'Frustum',
    header: 'class Frustum {',
    minOriginalChars: 4000,
    replacement:
      'class Frustum { constructor( p0 = new Plane(), p1 = new Plane(), p2 = new Plane(), p3 = new Plane(), p4 = new Plane(), p5 = new Plane() ) { this.planes = [ p0, p1, p2, p3, p4, p5 ]; } setFromProjectionMatrix( m ) { const p = this.planes, me = m.elements, m0 = me[ 0 ], m1 = me[ 1 ], m2 = me[ 2 ], m3 = me[ 3 ], m4 = me[ 4 ], m5 = me[ 5 ], m6 = me[ 6 ], m7 = me[ 7 ], m8 = me[ 8 ], m9 = me[ 9 ], m10 = me[ 10 ], m11 = me[ 11 ], m12 = me[ 12 ], m13 = me[ 13 ], m14 = me[ 14 ], m15 = me[ 15 ]; p[ 0 ].setComponents( m3 - m0, m7 - m4, m11 - m8, m15 - m12 ).normalize(); p[ 1 ].setComponents( m3 + m0, m7 + m4, m11 + m8, m15 + m12 ).normalize(); p[ 2 ].setComponents( m3 + m1, m7 + m5, m11 + m9, m15 + m13 ).normalize(); p[ 3 ].setComponents( m3 - m1, m7 - m5, m11 - m9, m15 - m13 ).normalize(); p[ 4 ].setComponents( m3 - m2, m7 - m6, m11 - m10, m15 - m14 ).normalize(); p[ 5 ].setComponents( m3 + m2, m7 + m6, m11 + m10, m15 + m14 ).normalize(); return this; } intersectsObject( obj ) { if ( obj.boundingSphere !== undefined ) { if ( obj.boundingSphere === null ) obj.computeBoundingSphere(); _sphere$1.copy( obj.boundingSphere ).applyMatrix4( obj.matrixWorld ); } else { const g = obj.geometry; if ( g.boundingSphere === null ) g.computeBoundingSphere(); _sphere$1.copy( g.boundingSphere ).applyMatrix4( obj.matrixWorld ); } return this.intersectsSphere( _sphere$1 ); } intersectsSphere( s ) { const p = this.planes, c = s.center, nr = - s.radius; for ( let i = 0; i < 6; i ++ ) if ( p[ i ].distanceToPoint( c ) < nr ) return false; return true; } }',
  },
  {
    label: 'BufferAttribute.applyMatrix3',
    header: '\tapplyMatrix3( m ) {\n\n\t\tif ( this.itemSize === 2 ) {',
    minOriginalChars: 400,
    replacement:
      '\tapplyMatrix3( m ) { if ( this.itemSize === 3 ) { for ( let i = 0, l = this.count; i < l; i ++ ) { _vector$9.fromBufferAttribute( this, i ).applyMatrix3( m ); this.setXYZ( i, _vector$9.x, _vector$9.y, _vector$9.z ); } } return this; }',
  },
];

const NON_MATH_COPY_CLONE_CLASSES = [
  'Object3D',
  'BufferGeometry',
  'BufferAttribute',
  'Mesh',
  'InstancedMesh',
  'Line',
  'EdgesGeometry',
  'Group',
  'Light',
  'DirectionalLight',
  'HemisphereLight',
  'AmbientLight',
  'LineSegments',
  'LineLoop',
] as const;

function stripClassMethods(
  source: string,
  classNames: readonly string[],
  methodNames: readonly string[],
  label: string,
): string {
  let out = source;
  const methodRe = new RegExp(`^\\t(?:${methodNames.join('|')})\\([^)]*\\)\\s*\\{`, 'gm');
  for (const cls of classNames) {
    const classMatch = assertSingleMatch(
      out,
      new RegExp(`^class ${escapeRegExp(cls)}(?:\\s+extends\\s+[A-Za-z0-9_$]+)?\\s*\\{`, 'm'),
      `${label} class ${cls}`,
    );
    const startIdx = classMatch.index;
    const endIdx = findMatchingBlockEnd(out, startIdx, `${label} class ${cls}`);
    const body = out.slice(startIdx, endIdx);
    const matches = [...body.matchAll(methodRe)];
    if (matches.length === 0) continue;
    const parts: string[] = [];
    let cursor = 0;
    for (const m of matches) {
      const ms = m.index;
      const me = findMatchingBlockEnd(body, ms, `${cls}.${m[0].trim()}`);
      parts.push(body.slice(cursor, ms));
      cursor = me;
    }
    parts.push(body.slice(cursor));
    out = `${out.slice(0, startIdx)}${parts.join('')}${out.slice(endIdx)}`;
  }
  return out;
}

/**
 * Lossless GLSL whitespace & comment minifier preserving all `#` preprocessor directives verbatim
 * (Lever `1T-b` / `W12-R1`). Produces byte-for-byte identical compiled WebGL2 GPU shaders.
 */
function minifyGlsl(glsl: string): string {
  const noBlock = glsl.replace(/\/\*[\s\S]*?\*\//g, '');
  const out: string[] = [];
  for (const rawLine of noBlock.split('\n')) {
    const noLineComment = rawLine.replace(/\/\/.*$/, '').trim();
    if (noLineComment.length === 0) continue;
    if (noLineComment.startsWith('#')) {
      out.push(noLineComment);
    } else {
      out.push(
        noLineComment
          .replace(/\s+/g, ' ')
          .replace(/\s*([;,{}()[\]=+\-*/<>!&|?:])\s*/g, '$1'),
      );
    }
  }
  return out.join('\n');
}

/**
 * Lever `1T-b` (`W12-R1`): Exact-contract canvas-only WebGL2 `WebGLRenderer`, `WebGLState`,
 * and `WebGLBindingStates` (native VAO + `InstancedMesh` + transparent double-sided two-pass
 * rendering; zero XR/shadowMap/clipping/renderTarget/WebGL1/stencil/texture upload dead paths).
 */
const UNUSED_WEBGL_SUBSYSTEMS_1T: readonly SubsystemStubSpec[] = [
  {
    label: 'WebGLState',
    header: 'function WebGLState( gl, extensions ) {',
    minOriginalChars: 8000,
    replacement:
      "function WebGLState( gl ) { function ColorBuffer() { let locked = false, mask = null; const c = new Vector4(), cc = new Vector4( 0, 0, 0, 0 ); return { setMask( m ) { if ( mask !== m && ! locked ) { gl.colorMask( m, m, m, m ); mask = m; } }, setLocked( l ) { locked = l; }, setClear( r, g, b, a, pma ) { if ( pma === true ) { r *= a; g *= a; b *= a; } c.set( r, g, b, a ); if ( ! cc.equals( c ) ) { gl.clearColor( r, g, b, a ); cc.copy( c ); } }, reset() { locked = false; mask = null; cc.set( -1, 0, 0, 0 ); } }; } function DepthBuffer() { let locked = false, mask = null, fn = null, clr = null; return { setReversed() {}, getReversed() { return false; }, setTest( t ) { if ( t ) enable( gl.DEPTH_TEST ); else disable( gl.DEPTH_TEST ); }, setMask( m ) { if ( mask !== m && ! locked ) { gl.depthMask( m ); mask = m; } }, setFunc( f ) { if ( fn !== f ) { gl.depthFunc( f === NeverDepth ? gl.NEVER : f === AlwaysDepth ? gl.ALWAYS : f === LessDepth ? gl.LESS : f === EqualDepth ? gl.EQUAL : f === GreaterEqualDepth ? gl.GEQUAL : f === GreaterDepth ? gl.GREATER : f === NotEqualDepth ? gl.NOTEQUAL : gl.LEQUAL ); fn = f; } }, setLocked( l ) { locked = l; }, setClear( d ) { if ( clr !== d ) { gl.clearDepth( d ); clr = d; } }, reset() { locked = false; mask = null; fn = null; clr = null; } }; } const colorBuffer = ColorBuffer(), depthBuffer = DepthBuffer(), stencilBuffer = { setTest() {}, setMask() {}, setFunc() {}, setOp() {}, setLocked() {}, setClear() {}, reset() {} }; let caps = {}, fbs = {}, curProg = null, blendOn = false, curBlend = null, curPma = false, curFlip = null, curCull = null, curLW = null, curPOF = null, curPOU = null; const curScissor = new Vector4().fromArray( gl.getParameter( gl.SCISSOR_BOX ) ), curViewport = new Vector4().fromArray( gl.getParameter( gl.VIEWPORT ) ); function enable( id ) { if ( caps[ id ] !== true ) { gl.enable( id ); caps[ id ] = true; } } function disable( id ) { if ( caps[ id ] !== false ) { gl.disable( id ); caps[ id ] = false; } } function bindFramebuffer( t, fb ) { if ( fbs[ t ] !== fb ) { gl.bindFramebuffer( t, fb ); fbs[ t ] = fb; return true; } return false; } function useProgram( p ) { if ( curProg !== p ) { gl.useProgram( p ); curProg = p; return true; } return false; } function setBlending( b, _e, _s, _d, _ea, _sa, _da, _c, _a, pma ) { if ( b === NoBlending ) { if ( blendOn ) { disable( gl.BLEND ); blendOn = false; } return; } if ( ! blendOn ) { enable( gl.BLEND ); blendOn = true; } if ( b !== curBlend || pma !== curPma ) { gl.blendEquation( gl.FUNC_ADD ); gl.blendFuncSeparate( pma ? gl.ONE : gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA ); curBlend = b; curPma = pma; } } function setFlipSided( f ) { if ( curFlip !== f ) { gl.frontFace( f ? gl.CW : gl.CCW ); curFlip = f; } } function setCullFace( c ) { if ( c !== CullFaceNone ) { enable( gl.CULL_FACE ); if ( c !== curCull ) gl.cullFace( c === CullFaceBack ? gl.BACK : c === CullFaceFront ? gl.FRONT : gl.FRONT_AND_BACK ); } else disable( gl.CULL_FACE ); curCull = c; } function setLineWidth( w ) { if ( w !== curLW ) { gl.lineWidth( w ); curLW = w; } } function setPolygonOffset( on, f, u ) { if ( on ) { enable( gl.POLYGON_OFFSET_FILL ); if ( curPOF !== f || curPOU !== u ) { gl.polygonOffset( f, u ); curPOF = f; curPOU = u; } } else disable( gl.POLYGON_OFFSET_FILL ); } function setScissorTest( on ) { if ( on ) enable( gl.SCISSOR_TEST ); else disable( gl.SCISSOR_TEST ); } function setMaterial( m, cw ) { m.side === DoubleSide ? disable( gl.CULL_FACE ) : enable( gl.CULL_FACE ); let f = m.side === BackSide; if ( cw ) f = ! f; setFlipSided( f ); ( m.blending === NormalBlending && ! m.transparent ) ? setBlending( NoBlending ) : setBlending( m.blending, 0, 0, 0, 0, 0, 0, 0, 0, m.premultipliedAlpha ); depthBuffer.setFunc( m.depthFunc ); depthBuffer.setTest( m.depthTest ); depthBuffer.setMask( m.depthWrite ); colorBuffer.setMask( m.colorWrite ); setPolygonOffset( m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits ); m.alphaToCoverage === true ? enable( gl.SAMPLE_ALPHA_TO_COVERAGE ) : disable( gl.SAMPLE_ALPHA_TO_COVERAGE ); } function scissor( s ) { if ( ! curScissor.equals( s ) ) { gl.scissor( s.x, s.y, s.z, s.w ); curScissor.copy( s ); } } function viewport( v ) { if ( ! curViewport.equals( v ) ) { gl.viewport( v.x, v.y, v.z, v.w ); curViewport.copy( v ); } } function reset() { gl.disable( gl.BLEND ); gl.disable( gl.CULL_FACE ); gl.disable( gl.DEPTH_TEST ); gl.disable( gl.POLYGON_OFFSET_FILL ); gl.disable( gl.SCISSOR_TEST ); gl.disable( gl.SAMPLE_ALPHA_TO_COVERAGE ); gl.blendEquation( gl.FUNC_ADD ); gl.blendFuncSeparate( gl.ONE, gl.ZERO, gl.ONE, gl.ZERO ); gl.colorMask( true, true, true, true ); gl.clearColor( 0, 0, 0, 0 ); gl.depthMask( true ); gl.depthFunc( gl.LESS ); gl.clearDepth( 1 ); gl.frontFace( gl.CCW ); gl.cullFace( gl.BACK ); gl.useProgram( null ); gl.bindFramebuffer( gl.FRAMEBUFFER, null ); caps = {}; fbs = {}; curProg = null; blendOn = false; curBlend = null; curPma = false; curFlip = null; curCull = null; curLW = null; curPOF = null; curPOU = null; colorBuffer.reset(); depthBuffer.reset(); } colorBuffer.setClear( 0, 0, 0, 1 ); depthBuffer.setClear( 1 ); enable( gl.DEPTH_TEST ); depthBuffer.setFunc( LessEqualDepth ); setFlipSided( false ); setCullFace( CullFaceBack ); enable( gl.CULL_FACE ); setBlending( NoBlending ); return { buffers: { color: colorBuffer, depth: depthBuffer, stencil: stencilBuffer }, enable, disable, bindFramebuffer, drawBuffers() {}, useProgram, setBlending, setMaterial, setFlipSided, setCullFace, setLineWidth, setPolygonOffset, setScissorTest, activeTexture() {}, bindTexture() {}, unbindTexture() {}, scissor, viewport, reset }; }",
  },
  {
    label: 'WebGLBindingStates',
    header: 'function WebGLBindingStates( gl, attributes ) {',
    minOriginalChars: 7000,
    replacement:
      "function WebGLBindingStates( gl, attributes ) { const maxAttribs = gl.getParameter( gl.MAX_VERTEX_ATTRIBS ), states = {}; const mkState = ( vao ) => ( { newA: new Uint8Array( maxAttribs ), enA: new Uint8Array( maxAttribs ), divA: new Uint32Array( maxAttribs ), object: vao, attrs: {}, num: 0, index: null } ); const defState = mkState( null ); let cur = defState, force = false; function getState( g, p, m ) { const w = m.wireframe === true; const pm = states[ g.id ] || ( states[ g.id ] = {} ); const sm = pm[ p.id ] || ( pm[ p.id ] = {} ); return sm[ w ] || ( sm[ w ] = mkState( gl.createVertexArray() ) ); } function resolveAttr( o, ga, name ) { let a = ga[ name ]; if ( a === undefined ) { if ( name === 'instanceMatrix' && o.instanceMatrix ) a = o.instanceMatrix; else if ( name === 'instanceColor' && o.instanceColor ) a = o.instanceColor; } return a; } function needsUpdate( o, g, p, idx ) { const ca = cur.attrs, ga = g.attributes, pa = p.getAttributes(); let n = 0; for ( const name in pa ) { if ( pa[ name ].location >= 0 ) { const a = resolveAttr( o, ga, name ), c = ca[ name ]; if ( ! c || c.a !== a || ( a && c.d !== a.data ) ) return true; n ++; } } return cur.num !== n || cur.index !== idx; } function saveCache( o, g, p, idx ) { const ca = {}, ga = g.attributes, pa = p.getAttributes(); let n = 0; for ( const name in pa ) { if ( pa[ name ].location >= 0 ) { const a = resolveAttr( o, ga, name ); ca[ name ] = { a, d: a ? a.data : undefined }; n ++; } } cur.attrs = ca; cur.num = n; cur.index = idx; } function enDiv( loc, div ) { cur.newA[ loc ] = 1; if ( cur.enA[ loc ] === 0 ) { gl.enableVertexAttribArray( loc ); cur.enA[ loc ] = 1; } if ( cur.divA[ loc ] !== div ) { gl.vertexAttribDivisor( loc, div ); cur.divA[ loc ] = div; } } function setupAttrs( o, p, g ) { cur.newA.fill( 0 ); const ga = g.attributes, pa = p.getAttributes(); for ( const name in pa ) { const info = pa[ name ]; if ( info.location >= 0 ) { const a = resolveAttr( o, ga, name ); if ( ! a ) continue; const buf = attributes.get( a ); if ( ! buf ) continue; const sz = a.itemSize, isInt = buf.type === gl.INT || buf.type === gl.UNSIGNED_INT || a.gpuType === IntType, div = a.isInstancedBufferAttribute ? a.meshPerAttribute : 0; gl.bindBuffer( gl.ARRAY_BUFFER, buf.buffer ); for ( let i = 0; i < info.locationSize; i ++ ) { const loc = info.location + i; enDiv( loc, div ); const comp = sz / info.locationSize, stride = sz * buf.bytesPerElement, off = comp * i * buf.bytesPerElement; if ( isInt ) gl.vertexAttribIPointer( loc, comp, buf.type, stride, off ); else gl.vertexAttribPointer( loc, comp, buf.type, a.normalized, stride, off ); } } } for ( let i = 0; i < maxAttribs; i ++ ) if ( cur.enA[ i ] !== cur.newA[ i ] ) { gl.disableVertexAttribArray( i ); cur.enA[ i ] = 0; } } function setup( o, m, p, g, idx ) { const st = getState( g, p, m ); if ( cur !== st ) { cur = st; gl.bindVertexArray( cur.object ); } const upd = needsUpdate( o, g, p, idx ); if ( upd ) saveCache( o, g, p, idx ); if ( idx !== null ) attributes.update( idx, gl.ELEMENT_ARRAY_BUFFER ); if ( upd || force ) { force = false; setupAttrs( o, p, g ); if ( idx !== null ) gl.bindBuffer( gl.ELEMENT_ARRAY_BUFFER, attributes.get( idx ).buffer ); } } function delMap( sm ) { for ( const w in sm ) { gl.deleteVertexArray( sm[ w ].object ); delete sm[ w ]; } } function releaseStatesOfGeometry( g ) { const pm = states[ g.id ]; if ( ! pm ) return; for ( const pid in pm ) { delMap( pm[ pid ] ); delete pm[ pid ]; } delete states[ g.id ]; } function releaseStatesOfProgram( p ) { for ( const gid in states ) { const pm = states[ gid ]; if ( pm[ p.id ] ) { delMap( pm[ p.id ] ); delete pm[ p.id ]; } } } function reset() { force = true; if ( cur !== defState ) { cur = defState; gl.bindVertexArray( null ); } } function dispose() { reset(); for ( const gid in states ) { for ( const pid in states[ gid ] ) delMap( states[ gid ][ pid ] ); delete states[ gid ]; } } return { setup, reset, resetDefaultState() {}, dispose, releaseStatesOfGeometry, releaseStatesOfProgram }; }",
  },
  {
    label: 'WebGLRenderer',
    header: 'class WebGLRenderer {',
    minOriginalChars: 25000,
    replacement:
      "class WebGLRenderer { constructor( parameters = {} ) { const { canvas = createCanvasElement(), depth = true, stencil = false, alpha = false, antialias = false, premultipliedAlpha = true, preserveDrawingBuffer = false, powerPreference = 'default', failIfMajorPerformanceCaveat = false } = parameters; this.isWebGLRenderer = true; this.domElement = canvas; this.debug = { checkShaderErrors: true, onShaderError: null }; this.autoClear = true; this.autoClearColor = true; this.autoClearDepth = true; this.autoClearStencil = true; this.sortObjects = true; this.clippingPlanes = []; this.localClippingEnabled = false; this.toneMapping = NoToneMapping; this.toneMappingExposure = 1.0; this._outputColorSpace = SRGBColorSpace; const _this = this; let _isContextLost = false, _currentMaterialId = - 1, _currentCamera = null, _width = canvas.width, _height = canvas.height, _pixelRatio = 1, currentRenderList = null, currentRenderState = null; const renderListStack = [], renderStateStack = [], _viewport = new Vector4( 0, 0, _width, _height ), _currentViewport = new Vector4(), _frustum = new Frustum(), _projScreenMatrix = new Matrix4(), _vector3 = new Vector3(), _vector4 = new Vector4(), _emptyScene = { background: null, fog: null, environment: null, overrideMaterial: null, isScene: true }; if ( 'setAttribute' in canvas ) canvas.setAttribute( 'data-engine', `three.js r${REVISION}` ); const _gl = parameters.context || canvas.getContext( 'webgl2', { alpha: true, depth, stencil, antialias, premultipliedAlpha, preserveDrawingBuffer, powerPreference, failIfMajorPerformanceCaveat } ); if ( ! _gl ) throw new Error( 'Error creating WebGL context.' ); let extensions, capabilities, state, info, properties, attributes, bindingStates, geometries, objects, programCache, materials, renderLists, renderStates, background, bufferRenderer, indexedBufferRenderer; const _noopMap = { get( v ) { return v; }, dispose() {} }, _noopClip = { numPlanes: 0, numIntersection: 0 }; function initGLContext() { extensions = new WebGLExtensions( _gl ); extensions.init(); capabilities = new WebGLCapabilities( _gl, extensions, parameters, null ); state = new WebGLState( _gl ); info = new WebGLInfo( _gl ); properties = new WebGLProperties(); attributes = new WebGLAttributes( _gl ); bindingStates = new WebGLBindingStates( _gl, attributes ); geometries = new WebGLGeometries( _gl, attributes, info, bindingStates ); objects = new WebGLObjects( _gl, geometries, attributes, info ); programCache = new WebGLPrograms( _this, _noopMap, _noopMap, extensions, capabilities, bindingStates, _noopClip ); materials = new WebGLMaterials( _this, properties ); renderLists = new WebGLRenderLists(); renderStates = new WebGLRenderStates( extensions ); background = new WebGLBackground( _this, _noopMap, _noopMap, state, objects, alpha, premultipliedAlpha ); bufferRenderer = new WebGLBufferRenderer( _gl, extensions, info ); indexedBufferRenderer = new WebGLIndexedBufferRenderer( _gl, extensions, info ); info.programs = programCache.programs; _this.capabilities = capabilities; _this.extensions = extensions; _this.properties = properties; _this.renderLists = renderLists; _this.shadowMap = { enabled: false, type: PCFShadowMap }; _this.state = state; _this.info = info; } const onLost = ( e ) => { e.preventDefault(); _isContextLost = true; }, onRestored = () => { _isContextLost = false; initGLContext(); }; canvas.addEventListener( 'webglcontextlost', onLost, false ); canvas.addEventListener( 'webglcontextrestored', onRestored, false ); initGLContext(); this.getContext = () => _gl; this.getRenderTarget = () => null; this.getPixelRatio = () => _pixelRatio; this.setPixelRatio = ( v ) => { if ( v === undefined ) return; _pixelRatio = v; this.setSize( _width, _height, false ); }; this.getSize = ( t ) => t.set( _width, _height ); this.setSize = ( w, h, upd = true ) => { _width = w; _height = h; canvas.width = Math.floor( w * _pixelRatio ); canvas.height = Math.floor( h * _pixelRatio ); if ( upd ) { canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; } this.setViewport( 0, 0, w, h ); }; this.setViewport = ( x, y, w, h ) => { if ( x.isVector4 ) _viewport.set( x.x, x.y, x.z, x.w ); else _viewport.set( x, y, w, h ); state.viewport( _currentViewport.copy( _viewport ).multiplyScalar( _pixelRatio ).round() ); }; this.setClearColor = ( ...a ) => background.setClearColor( ...a ); this.getClearColor = ( t ) => t.copy( background.getClearColor() ); this.getClearAlpha = () => background.getClearAlpha(); this.clear = ( c = true, d = true, s = true ) => { let bits = 0; if ( c ) bits |= _gl.COLOR_BUFFER_BIT; if ( d ) bits |= _gl.DEPTH_BUFFER_BIT; if ( s ) bits |= _gl.STENCIL_BUFFER_BIT; _gl.clear( bits ); }; this.dispose = () => { canvas.removeEventListener( 'webglcontextlost', onLost, false ); canvas.removeEventListener( 'webglcontextrestored', onRestored, false ); background.dispose(); renderLists.dispose(); renderStates.dispose(); properties.dispose(); objects.dispose(); bindingStates.dispose(); programCache.dispose(); }; function onMatDispose( e ) { const m = e.target; m.removeEventListener( 'dispose', onMatDispose ); const progs = properties.get( m ).programs; if ( progs !== undefined ) progs.forEach( ( p ) => programCache.releaseProgram( p ) ); properties.remove( m ); } function getProgram( m, scene, obj ) { if ( scene.isScene !== true ) scene = _emptyScene; const mp = properties.get( m ), lights = currentRenderState.state.lights, lsv = lights.state.version; const p = programCache.getParameters( m, lights.state, currentRenderState.state.shadowsArray, scene, obj ); const key = programCache.getProgramCacheKey( p ); let progs = mp.programs; if ( progs === undefined ) { m.addEventListener( 'dispose', onMatDispose ); progs = new Map(); mp.programs = progs; } let prog = progs.get( key ); if ( prog !== undefined ) { if ( mp.currentProgram === prog && mp.lightsStateVersion === lsv ) { mp.outputColorSpace = p.outputColorSpace; mp.instancing = p.instancing; mp.instancingColor = p.instancingColor; mp.vertexAlphas = p.vertexAlphas; return prog; } } else { p.uniforms = programCache.getUniforms( m ); prog = programCache.acquireProgram( p, key ); progs.set( key, prog ); mp.uniforms = p.uniforms; } mp.outputColorSpace = p.outputColorSpace; mp.instancing = p.instancing; mp.instancingColor = p.instancingColor; mp.vertexAlphas = p.vertexAlphas; mp.needsLights = m.isMeshStandardMaterial === true; mp.lightsStateVersion = lsv; if ( mp.needsLights ) { mp.uniforms.ambientLightColor.value = lights.state.ambient; mp.uniforms.lightProbe.value = lights.state.probe; mp.uniforms.directionalLights.value = lights.state.directional; mp.uniforms.hemisphereLights.value = lights.state.hemi; } mp.currentProgram = prog; mp.uniformsList = null; return prog; } function setProgram( cam, scene, geom, m, obj ) { if ( scene.isScene !== true ) scene = _emptyScene; const cs = _this.outputColorSpace, va = m.vertexColors === true && !! geom.attributes.color && geom.attributes.color.itemSize === 4, mp = properties.get( m ), lights = currentRenderState.state.lights; let chg = false; if ( m.version === mp.__version ) { if ( ( mp.needsLights && mp.lightsStateVersion !== lights.state.version ) || mp.outputColorSpace !== cs || ( !! obj.isInstancedMesh !== mp.instancing ) || ( obj.isInstancedMesh && ( obj.instanceColor !== null ) !== mp.instancingColor ) || mp.vertexAlphas !== va ) chg = true; } else { chg = true; mp.__version = m.version; } const prog = chg ? getProgram( m, scene, obj ) : mp.currentProgram; let rP = false, rM = false, rL = false; const pu = prog.getUniforms(), mu = mp.uniforms; if ( state.useProgram( prog.program ) ) { rP = rM = rL = true; } if ( m.id !== _currentMaterialId ) { _currentMaterialId = m.id; rM = true; } if ( rP || _currentCamera !== cam ) { pu.setValue( _gl, 'projectionMatrix', cam.projectionMatrix ); pu.setValue( _gl, 'viewMatrix', cam.matrixWorldInverse ); const uCam = pu.map.cameraPosition; if ( uCam !== undefined ) uCam.setValue( _gl, _vector3.setFromMatrixPosition( cam.matrixWorld ) ); if ( m.isMeshBasicMaterial || m.isMeshStandardMaterial ) pu.setValue( _gl, 'isOrthographic', cam.isOrthographicCamera === true ); if ( _currentCamera !== cam ) { _currentCamera = cam; rM = rL = true; } } if ( rM ) { pu.setValue( _gl, 'toneMappingExposure', _this.toneMappingExposure ); if ( mp.needsLights ) { mu.ambientLightColor.needsUpdate = rL; mu.lightProbe.needsUpdate = rL; mu.directionalLights.needsUpdate = rL; mu.hemisphereLights.needsUpdate = rL; } materials.refreshMaterialUniforms( mu, m, _pixelRatio, _height ); if ( mp.uniformsList === null ) mp.uniformsList = WebGLUniforms.seqWithValue( pu.seq, mu ); WebGLUniforms.upload( _gl, mp.uniformsList, mu, null ); } pu.setValue( _gl, 'modelViewMatrix', obj.modelViewMatrix ); pu.setValue( _gl, 'normalMatrix', obj.normalMatrix ); pu.setValue( _gl, 'modelMatrix', obj.matrixWorld ); return prog; } this.renderBufferDirect = ( cam, scene, geom, m, obj, grp ) => { if ( scene === null ) scene = _emptyScene; const cw = obj.isMesh && obj.matrixWorld.determinant() < 0, prog = setProgram( cam, scene, geom, m, obj ); state.setMaterial( m, cw ); let idx = geom.index, rf = 1; if ( m.wireframe === true ) { idx = geometries.getWireframeAttribute( geom ); if ( idx === undefined ) return; rf = 2; } const dr = geom.drawRange, pos = geom.attributes.position; let s = dr.start * rf, e = ( dr.start + dr.count ) * rf; if ( grp !== null ) { s = Math.max( s, grp.start * rf ); e = Math.min( e, ( grp.start + grp.count ) * rf ); } if ( idx !== null ) { s = Math.max( s, 0 ); e = Math.min( e, idx.count ); } else if ( pos ) { s = Math.max( s, 0 ); e = Math.min( e, pos.count ); } const cnt = e - s; if ( cnt < 0 || cnt === Infinity ) return; bindingStates.setup( obj, m, prog, geom, idx ); let r = bufferRenderer; if ( idx !== null ) { r = indexedBufferRenderer; r.setIndex( attributes.get( idx ) ); } if ( obj.isMesh ) { if ( m.wireframe === true ) { state.setLineWidth( m.wireframeLinewidth * _pixelRatio ); r.setMode( _gl.LINES ); } else r.setMode( _gl.TRIANGLES ); } else if ( obj.isLine ) { state.setLineWidth( ( m.linewidth ?? 1 ) * _pixelRatio ); r.setMode( obj.isLineSegments ? _gl.LINES : obj.isLineLoop ? _gl.LINE_LOOP : _gl.LINE_STRIP ); } else if ( obj.isPoints ) r.setMode( _gl.POINTS ); if ( obj.isInstancedMesh ) r.renderInstances( s, cnt, obj.count ); else r.render( s, cnt ); }; function renderObject( obj, scene, cam, geom, m, grp ) { obj.onBeforeRender( _this, scene, cam, geom, m, grp ); obj.modelViewMatrix.multiplyMatrices( cam.matrixWorldInverse, obj.matrixWorld ); obj.normalMatrix.getNormalMatrix( obj.modelViewMatrix ); m.onBeforeRender( _this, scene, cam, geom, obj, grp ); if ( m.transparent === true && m.side === DoubleSide && m.forceSinglePass === false ) { m.side = BackSide; m.needsUpdate = true; _this.renderBufferDirect( cam, scene, geom, m, obj, grp ); m.side = FrontSide; m.needsUpdate = true; _this.renderBufferDirect( cam, scene, geom, m, obj, grp ); m.side = DoubleSide; } else _this.renderBufferDirect( cam, scene, geom, m, obj, grp ); obj.onAfterRender( _this, scene, cam, geom, m, grp ); } function renderObjects( list, scene, cam ) { const om = scene.isScene ? scene.overrideMaterial : null; for ( let i = 0, l = list.length; i < l; i ++ ) { const it = list[ i ]; let m = it.material; if ( m.allowOverride && om !== null ) m = om; if ( it.object.layers.test( cam.layers ) ) renderObject( it.object, scene, cam, it.geometry, m, it.group ); } } function projectObject( obj, cam, go, sort ) { if ( obj.visible === false ) return; if ( obj.layers.test( cam.layers ) ) { if ( obj.isGroup ) go = obj.renderOrder; else if ( obj.isLight ) currentRenderState.pushLight( obj ); else if ( obj.isMesh || obj.isLine || obj.isPoints ) { if ( ! obj.frustumCulled || _frustum.intersectsObject( obj ) ) { const g = objects.update( obj ), m = obj.material; if ( sort ) { if ( obj.boundingSphere !== undefined ) { if ( obj.boundingSphere === null ) obj.computeBoundingSphere(); _vector4.copy( obj.boundingSphere.center ); } else { if ( g.boundingSphere === null ) g.computeBoundingSphere(); _vector4.copy( g.boundingSphere.center ); } _vector4.applyMatrix4( obj.matrixWorld ).applyMatrix4( _projScreenMatrix ); } if ( Array.isArray( m ) ) { for ( let i = 0, l = g.groups.length; i < l; i ++ ) { const gr = g.groups[ i ], gm = m[ gr.materialIndex ]; if ( gm && gm.visible ) currentRenderList.push( obj, g, gm, go, _vector4.z, gr ); } } else if ( m.visible ) currentRenderList.push( obj, g, m, go, _vector4.z, null ); } } } for ( let i = 0, l = obj.children.length; i < l; i ++ ) projectObject( obj.children[ i ], cam, go, sort ); } this.render = ( scene, cam ) => { if ( _isContextLost ) return; if ( scene.matrixWorldAutoUpdate ) scene.updateMatrixWorld(); if ( cam.parent === null && cam.matrixWorldAutoUpdate ) cam.updateMatrixWorld(); if ( scene.isScene ) scene.onBeforeRender( _this, scene, cam, null ); currentRenderState = renderStates.get( scene, renderStateStack.length ); currentRenderState.init( cam ); renderStateStack.push( currentRenderState ); _projScreenMatrix.multiplyMatrices( cam.projectionMatrix, cam.matrixWorldInverse ); _frustum.setFromProjectionMatrix( _projScreenMatrix ); currentRenderList = renderLists.get( scene, renderListStack.length ); currentRenderList.init(); renderListStack.push( currentRenderList ); projectObject( scene, cam, 0, this.sortObjects ); currentRenderList.finish(); if ( this.sortObjects ) currentRenderList.sort( null, null ); info.render.frame ++; if ( info.autoReset ) info.reset(); currentRenderState.setupLights(); background.render( scene ); currentRenderState.setupLightsView( cam ); if ( currentRenderList.opaque.length > 0 ) renderObjects( currentRenderList.opaque, scene, cam ); if ( currentRenderList.transparent.length > 0 ) renderObjects( currentRenderList.transparent, scene, cam ); state.buffers.depth.setTest( true ); state.buffers.depth.setMask( true ); state.buffers.color.setMask( true ); state.setPolygonOffset( false ); if ( scene.isScene ) scene.onAfterRender( _this, scene, cam ); _currentMaterialId = - 1; _currentCamera = null; renderStateStack.pop(); currentRenderState = renderStateStack.length > 0 ? renderStateStack[ renderStateStack.length - 1 ] : null; renderListStack.pop(); currentRenderList = renderListStack.length > 0 ? renderListStack[ renderListStack.length - 1 ] : null; }; } get coordinateSystem() { return WebGLCoordinateSystem; } get outputColorSpace() { return this._outputColorSpace; } set outputColorSpace( cs ) { this._outputColorSpace = cs; const gl = this.getContext(); gl.drawingBufferColorSpace = ColorManagement._getDrawingBufferColorSpace( cs ); gl.unpackColorSpace = ColorManagement._getUnpackColorSpace(); } }",
  },
  {
    label: 'WebGLRenderList',
    header: 'function WebGLRenderList() {',
    minOriginalChars: 2000,
    replacement:
      'function WebGLRenderList() { const items = [], opaque = [], transparent = []; let n = 0; return { opaque, transparent, init() { n = 0; opaque.length = 0; transparent.length = 0; }, push( object, geometry, material, groupOrder, z, group ) { let it = items[ n ]; if ( ! it ) { it = { id: object.id, object, geometry, material, groupOrder, renderOrder: object.renderOrder, z, group }; items[ n ] = it; } else { it.id = object.id; it.object = object; it.geometry = geometry; it.material = material; it.groupOrder = groupOrder; it.renderOrder = object.renderOrder; it.z = z; it.group = group; } n ++; ( material.transparent ? transparent : opaque ).push( it ); }, finish() { for ( let i = n; i < items.length; i ++ ) { const it = items[ i ]; if ( it.id === null ) break; it.id = it.object = it.geometry = it.material = it.group = null; } }, sort() { if ( opaque.length > 1 ) opaque.sort( painterSortStable ); if ( transparent.length > 1 ) transparent.sort( reversePainterSortStable ); } }; }',
  },
  {
    label: 'WebGLObjects',
    header: 'function WebGLObjects( gl, geometries, attributes, info ) {',
    minOriginalChars: 1100,
    replacement:
      "function WebGLObjects( gl, geometries, attributes, info ) { let map = new WeakMap(); function onInstDispose( e ) { const im = e.target; im.removeEventListener( 'dispose', onInstDispose ); attributes.remove( im.instanceMatrix ); if ( im.instanceColor !== null ) attributes.remove( im.instanceColor ); } return { update( obj ) { const f = info.render.frame, g = geometries.get( obj, obj.geometry ); if ( map.get( g ) !== f ) { geometries.update( g ); map.set( g, f ); } if ( obj.isInstancedMesh ) { if ( ! obj.hasEventListener( 'dispose', onInstDispose ) ) obj.addEventListener( 'dispose', onInstDispose ); if ( map.get( obj ) !== f ) { attributes.update( obj.instanceMatrix, gl.ARRAY_BUFFER ); if ( obj.instanceColor !== null ) attributes.update( obj.instanceColor, gl.ARRAY_BUFFER ); map.set( obj, f ); } } return g; }, dispose() { map = new WeakMap(); } }; }",
  },
  {
    label: 'WebGLInfo',
    header: 'function WebGLInfo( gl ) {',
    minOriginalChars: 700,
    replacement:
      'function WebGLInfo() { const render = { frame: 0, calls: 0, triangles: 0, points: 0, lines: 0 }; return { memory: { geometries: 0, textures: 0 }, render, programs: null, autoReset: true, reset() { render.calls = render.triangles = render.points = render.lines = 0; }, update() { render.calls ++; } }; }',
  },
  {
    label: 'WebGLCapabilities',
    header: 'function WebGLCapabilities( gl, _ext, parameters ) {',
    minOriginalChars: 1100,
    replacement:
      "function WebGLCapabilities( gl ) { const p = ( k ) => gl.getParameter( k ); return { isWebGL2: true, getMaxAnisotropy() { return 0; }, getMaxPrecision( v ) { return v || 'highp'; }, textureFormatReadable() { return false; }, textureTypeReadable() { return false; }, precision: 'highp', logarithmicDepthBuffer: false, reverseDepthBuffer: false, maxTextures: p( gl.MAX_TEXTURE_IMAGE_UNITS ), maxVertexTextures: p( gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS ), maxTextureSize: p( gl.MAX_TEXTURE_SIZE ), maxCubemapSize: p( gl.MAX_CUBE_MAP_TEXTURE_SIZE ), maxAttributes: p( gl.MAX_VERTEX_ATTRIBS ), maxVertexUniforms: p( gl.MAX_VERTEX_UNIFORM_VECTORS ), maxVaryings: p( gl.MAX_VARYING_VECTORS ), maxFragmentUniforms: p( gl.MAX_FRAGMENT_UNIFORM_VECTORS ), vertexTextures: true, maxSamples: p( gl.MAX_SAMPLES ) }; }",
  },
  {
    label: 'UniformsLib',
    header: 'const UniformsLib = {',
    minOriginalChars: 1500,
    replacement:
      'const UniformsLib = { common: { diffuse: { value: /*@__PURE__*/ new Color( 0xffffff ) }, opacity: { value: 1.0 }, alphaTest: { value: 0 } }, lights: { ambientLightColor: { value: [] }, lightProbe: { value: [] }, directionalLights: { value: [], properties: { direction: {}, color: {} } }, hemisphereLights: { value: [], properties: { direction: {}, skyColor: {}, groundColor: {} } } }, points: { diffuse: { value: /*@__PURE__*/ new Color( 0xffffff ) }, opacity: { value: 1.0 }, size: { value: 1.0 }, scale: { value: 1.0 }, alphaTest: { value: 0 } } }',
  },
  {
    label: 'ShaderLib',
    header: 'const ShaderLib = {',
    minOriginalChars: 1200,
    replacement:
      'const ShaderLib = { basic: { uniforms: /*@__PURE__*/ mergeUniforms( [ UniformsLib.common ] ), vertexShader: ShaderChunk.meshbasic_vert, fragmentShader: ShaderChunk.meshbasic_frag }, standard: { uniforms: /*@__PURE__*/ mergeUniforms( [ UniformsLib.common, UniformsLib.lights, { emissive: { value: /*@__PURE__*/ new Color( 0x000000 ) }, roughness: { value: 1.0 }, metalness: { value: 0.0 }, envMapIntensity: { value: 1 } } ] ), vertexShader: ShaderChunk.meshphysical_vert, fragmentShader: ShaderChunk.meshphysical_frag }, points: { uniforms: /*@__PURE__*/ mergeUniforms( [ UniformsLib.points ] ), vertexShader: ShaderChunk.points_vert, fragmentShader: ShaderChunk.points_frag }, dashed: { uniforms: /*@__PURE__*/ mergeUniforms( [ UniformsLib.common, { scale: { value: 1 }, dashSize: { value: 1 }, totalSize: { value: 2 } } ] ), vertexShader: ShaderChunk.linedashed_vert, fragmentShader: ShaderChunk.linedashed_frag } }',
  },
];

/**
 * Exact-contract desktop mouse + wheel + damping `OrbitControls` (Lever `1T-c` / `W12-R1`).
 * Preserves perspective & orthographic orbit/pan/zoom/damping, `MOUSE.*` button mapping,
 * `change`/`start`/`end` events, `update()` return boolean, and `dispose()` listener teardown.
 */
const LEAN_ORBIT_CONTROLS_SOURCE = `import { EventDispatcher, MOUSE, Quaternion, Spherical, Vector2, Vector3 } from 'three';
const _changeEvent = { type: 'change' }, _startEvent = { type: 'start' }, _endEvent = { type: 'end' };
const _v = new Vector3(), _twoPI = 2 * Math.PI, _EPS = 1e-6;
const _STATE = { NONE: -1, ROTATE: 0, DOLLY: 1, PAN: 2 };
class OrbitControls extends EventDispatcher {
\tconstructor( object, domElement = null ) {
\t\tsuper();
\t\tthis.object = object;
\t\tthis.domElement = domElement;
\t\tthis.enabled = true;
\t\tthis.state = _STATE.NONE;
\t\tthis.target = new Vector3();
\t\tthis.minDistance = 0; this.maxDistance = Infinity;
\t\tthis.minZoom = 0; this.maxZoom = Infinity;
\t\tthis.minPolarAngle = 0; this.maxPolarAngle = Math.PI;
\t\tthis.enableDamping = false; this.dampingFactor = 0.05;
\t\tthis.enableZoom = true; this.zoomSpeed = 1;
\t\tthis.enableRotate = true; this.rotateSpeed = 1;
\t\tthis.enablePan = true; this.panSpeed = 1;
\t\tthis.screenSpacePanning = true;
\t\tthis.mouseButtons = { LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN };
\t\tthis._lastPosition = new Vector3();
\t\tthis._lastQuaternion = new Quaternion();
\t\tthis._lastTargetPosition = new Vector3();
\t\tthis._quat = new Quaternion().setFromUnitVectors( object.up, new Vector3( 0, 1, 0 ) );
\t\tthis._quatInverse = this._quat.clone().invert();
\t\tthis._spherical = new Spherical();
\t\tthis._sphericalDelta = new Spherical();
\t\tthis._scale = 1;
\t\tthis._panOffset = new Vector3();
\t\tthis._start = new Vector2();
\t\tthis._end = new Vector2();
\t\tthis._delta = new Vector2();
\t\tthis._onPointerDown = ( e ) => {
\t\t\tif ( ! this.enabled ) return;
\t\t\tconst action = e.button === 0 ? this.mouseButtons.LEFT : e.button === 1 ? this.mouseButtons.MIDDLE : e.button === 2 ? this.mouseButtons.RIGHT : -1;
\t\t\tconst mod = e.ctrlKey || e.metaKey || e.shiftKey;
\t\t\tif ( action === MOUSE.DOLLY ) {
\t\t\t\tif ( ! this.enableZoom ) return;
\t\t\t\tthis.state = _STATE.DOLLY;
\t\t\t} else if ( action === MOUSE.ROTATE && ! mod || action === MOUSE.PAN && mod ) {
\t\t\t\tif ( ! this.enableRotate ) return;
\t\t\t\tthis.state = _STATE.ROTATE;
\t\t\t} else if ( action === MOUSE.PAN && ! mod || action === MOUSE.ROTATE && mod ) {
\t\t\t\tif ( ! this.enablePan ) return;
\t\t\t\tthis.state = _STATE.PAN;
\t\t\t} else {
\t\t\t\tthis.state = _STATE.NONE;
\t\t\t\treturn;
\t\t\t}
\t\t\tthis._start.set( e.clientX, e.clientY );
\t\t\tthis.domElement.setPointerCapture( e.pointerId );
\t\t\tthis.domElement.addEventListener( 'pointermove', this._onPointerMove );
\t\t\tthis.domElement.addEventListener( 'pointerup', this._onPointerUp );
\t\t\tthis.dispatchEvent( _startEvent );
\t\t};
\t\tthis._onPointerMove = ( e ) => {
\t\t\tif ( ! this.enabled || this.state === _STATE.NONE ) return;
\t\t\tthis._end.set( e.clientX, e.clientY );
\t\t\tthis._delta.subVectors( this._end, this._start );
\t\t\tconst el = this.domElement;
\t\t\tif ( this.state === _STATE.ROTATE && this.enableRotate ) {
\t\t\t\tthis._sphericalDelta.theta -= _twoPI * this._delta.x * this.rotateSpeed / el.clientHeight;
\t\t\t\tthis._sphericalDelta.phi -= _twoPI * this._delta.y * this.rotateSpeed / el.clientHeight;
\t\t\t} else if ( this.state === _STATE.DOLLY && this.enableZoom ) {
\t\t\t\tconst s = Math.pow( 0.95, this.zoomSpeed * Math.abs( this._delta.y * 0.01 ) );
\t\t\t\tif ( this._delta.y > 0 ) this._scale /= s; else if ( this._delta.y < 0 ) this._scale *= s;
\t\t\t} else if ( this.state === _STATE.PAN && this.enablePan ) {
\t\t\t\tthis._pan( this._delta.x * this.panSpeed, this._delta.y * this.panSpeed );
\t\t\t}
\t\t\tthis._start.copy( this._end );
\t\t\tthis.update();
\t\t};
\t\tthis._onPointerUp = ( e ) => {
\t\t\ttry { this.domElement.releasePointerCapture( e.pointerId ); } catch {}
\t\t\tthis.domElement.removeEventListener( 'pointermove', this._onPointerMove );
\t\t\tthis.domElement.removeEventListener( 'pointerup', this._onPointerUp );
\t\t\tthis.state = _STATE.NONE;
\t\t\tthis.dispatchEvent( _endEvent );
\t\t};
\t\tthis._onWheel = ( e ) => {
\t\t\tif ( ! this.enabled || ! this.enableZoom || this.state !== _STATE.NONE ) return;
\t\t\te.preventDefault();
\t\t\tthis.dispatchEvent( _startEvent );
\t\t\tlet dy = e.deltaY;
\t\t\tif ( e.deltaMode === 1 ) dy *= 16; else if ( e.deltaMode === 2 ) dy *= 100;
\t\t\tconst s = Math.pow( 0.95, this.zoomSpeed * Math.abs( dy * 0.01 ) );
\t\t\tif ( dy < 0 ) this._scale *= s; else if ( dy > 0 ) this._scale /= s;
\t\t\tthis.update();
\t\t\tthis.dispatchEvent( _endEvent );
\t\t};
\t\tthis._onContextMenu = ( e ) => { if ( this.enabled ) e.preventDefault(); };
\t\tif ( this.domElement !== null ) {
\t\t\tthis.domElement.addEventListener( 'pointerdown', this._onPointerDown );
\t\t\tthis.domElement.addEventListener( 'pointercancel', this._onPointerUp );
\t\t\tthis.domElement.addEventListener( 'contextmenu', this._onContextMenu );
\t\t\tthis.domElement.addEventListener( 'wheel', this._onWheel, { passive: false } );
\t\t\tthis.domElement.style.touchAction = 'none';
\t\t}
\t\tthis.update();
\t}
\tdispose() {
\t\tif ( this.domElement === null ) return;
\t\tthis.domElement.removeEventListener( 'pointerdown', this._onPointerDown );
\t\tthis.domElement.removeEventListener( 'pointermove', this._onPointerMove );
\t\tthis.domElement.removeEventListener( 'pointerup', this._onPointerUp );
\t\tthis.domElement.removeEventListener( 'pointercancel', this._onPointerUp );
\t\tthis.domElement.removeEventListener( 'wheel', this._onWheel );
\t\tthis.domElement.removeEventListener( 'contextmenu', this._onContextMenu );
\t\tthis.domElement.style.touchAction = 'auto';
\t}
\t_pan( dx, dy ) {
\t\tconst el = this.domElement, obj = this.object, m = obj.matrix;
\t\tlet px = 0, py = 0;
\t\tif ( obj.isPerspectiveCamera ) {
\t\t\t_v.copy( obj.position ).sub( this.target );
\t\t\tconst td = _v.length() * Math.tan( ( obj.fov / 2 ) * Math.PI / 180 );
\t\t\tpx = 2 * dx * td / el.clientHeight;
\t\t\tpy = 2 * dy * td / el.clientHeight;
\t\t} else if ( obj.isOrthographicCamera ) {
\t\t\tpx = dx * ( obj.right - obj.left ) / obj.zoom / el.clientWidth;
\t\t\tpy = dy * ( obj.top - obj.bottom ) / obj.zoom / el.clientHeight;
\t\t}
\t\t_v.setFromMatrixColumn( m, 0 ).multiplyScalar( - px );
\t\tthis._panOffset.add( _v );
\t\tif ( this.screenSpacePanning ) _v.setFromMatrixColumn( m, 1 );
\t\telse { _v.setFromMatrixColumn( m, 0 ); _v.crossVectors( obj.up, _v ); }
\t\tthis._panOffset.add( _v.multiplyScalar( py ) );
\t}
\tupdate() {
\t\tconst pos = this.object.position;
\t\t_v.copy( pos ).sub( this.target ).applyQuaternion( this._quat );
\t\tthis._spherical.setFromVector3( _v );
\t\tconst f = this.enableDamping ? this.dampingFactor : 1;
\t\tthis._spherical.theta += this._sphericalDelta.theta * f;
\t\tthis._spherical.phi = Math.max( this.minPolarAngle, Math.min( this.maxPolarAngle, this._spherical.phi + this._sphericalDelta.phi * f ) );
\t\tthis._spherical.makeSafe();
\t\tthis.target.addScaledVector( this._panOffset, f );
\t\tlet zoomChanged = false;
\t\tif ( this.object.isOrthographicCamera ) {
\t\t\tthis._spherical.radius = Math.max( this.minDistance, Math.min( this.maxDistance, this._spherical.radius ) );
\t\t\tconst prevZ = this.object.zoom;
\t\t\tthis.object.zoom = Math.max( this.minZoom, Math.min( this.maxZoom, this.object.zoom / this._scale ) );
\t\t\tif ( prevZ !== this.object.zoom ) { this.object.updateProjectionMatrix(); zoomChanged = true; }
\t\t} else {
\t\t\tconst prevR = this._spherical.radius;
\t\t\tthis._spherical.radius = Math.max( this.minDistance, Math.min( this.maxDistance, prevR * this._scale ) );
\t\t\tzoomChanged = prevR !== this._spherical.radius;
\t\t}
\t\t_v.setFromSpherical( this._spherical ).applyQuaternion( this._quatInverse );
\t\tpos.copy( this.target ).add( _v );
\t\tthis.object.lookAt( this.target );
\t\tif ( this.enableDamping ) {
\t\t\tthis._sphericalDelta.theta *= 1 - this.dampingFactor;
\t\t\tthis._sphericalDelta.phi *= 1 - this.dampingFactor;
\t\t\tthis._panOffset.multiplyScalar( 1 - this.dampingFactor );
\t\t} else {
\t\t\tthis._sphericalDelta.set( 0, 0, 0 );
\t\t\tthis._panOffset.set( 0, 0, 0 );
\t\t}
\t\tthis._scale = 1;
\t\tif ( zoomChanged || this._lastPosition.distanceToSquared( pos ) > _EPS || 8 * ( 1 - this._lastQuaternion.dot( this.object.quaternion ) ) > _EPS || this._lastTargetPosition.distanceToSquared( this.target ) > _EPS ) {
\t\t\tthis.dispatchEvent( _changeEvent );
\t\t\tthis._lastPosition.copy( pos );
\t\t\tthis._lastQuaternion.copy( this.object.quaternion );
\t\t\tthis._lastTargetPosition.copy( this.target );
\t\t\treturn true;
\t\t}
\t\treturn false;
\t}
}
export { OrbitControls };
`;

function stripIndentedMethods(
  source: string,
  methodRe: RegExp,
  expectedCount: number,
  label: string,
): string {
  const matches = [...source.matchAll(methodRe)];
  if (matches.length !== expectedCount) {
    throw new Error(
      `[sjcad-three-browser-optimize] ${label} count mismatch: expected ${String(expectedCount)}, found ${String(matches.length)} (check Three.js version upgrade)`,
    );
  }
  const parts: string[] = [];
  let cursor = 0;
  for (const match of matches) {
    const startIdx = match.index;
    if (startIdx < cursor) {
      throw new Error(`[sjcad-three-browser-optimize] ${label} overlapping method block detected`);
    }
    const endIdx = findMatchingBlockEnd(source, startIdx, `three.core.js ${match[0].trim()}`);
    parts.push(source.slice(cursor, startIdx));
    cursor = endIdx;
  }
  parts.push(source.slice(cursor));
  return parts.join('');
}

/**
 * Transform `three.core.js` source using Levers `1G` (toJSON/fromJSON strip), `1M`, `1R`
 * (7 unused classes: BatchedMesh, SkinnedMesh, Data3DTexture, DepthTexture, DataTexture,
 * VideoTexture, CubeTexture), and `1S` with strict build-time match & size assertions.
 */
export function transformThreeCoreSource(source: string): string {
  // Lever 1G: Strip 58 toJSON/fromJSON serialization methods.
  let coreCode = stripIndentedMethods(
    source,
    /^\t(?:toJSON|fromJSON)\([^)]*\)\s*\{/gm,
    EXPECTED_CORE_JSON_METHOD_COUNT,
    'Lever 1G three.core.js toJSON/fromJSON',
  );
  // Lever 1S-c: Strip 171 AST-verified unreachable methods across three.core.js classes.
  const deadMethodRe = new RegExp(
    `^\\t(?:${UNUSED_CORE_DEAD_METHOD_NAMES.join('|')})\\([^)]*\\)\\s*\\{`,
    'gm',
  );
  coreCode = stripIndentedMethods(
    coreCode,
    deadMethodRe,
    EXPECTED_CORE_DEAD_METHOD_COUNT,
    'Lever 1S three.core.js dead methods',
  );
  // Lever 1M: Stub Texture, RenderTarget, DataArrayTexture, and LightShadow with exact contracts.
  coreCode = replaceBlockSpecs(coreCode, UNUSED_CORE_CLASSES, 'Lever 1M');
  // Lever 1R: Stub 7 verified unused core classes (BatchedMesh, SkinnedMesh, 5 Texture subclasses).
  coreCode = replaceBlockSpecs(coreCode, UNUSED_CORE_CLASSES_1R, 'Lever 1R');
  // Lever 1S: Blank _colorKeywords table, tighten Color.setStyle to hex-only, stub DirectionalLightShadow.
  coreCode = replaceBlockSpecs(coreCode, UNUSED_CORE_BLOCKS_1S, 'Lever 1S');
  // Lever 1T-a (W12-R1): Lean exact-contract Material/Camera/Scene/Points + non-math copy/clone strip.
  coreCode = replaceBlockSpecs(coreCode, UNUSED_CORE_BLOCKS_1T, 'Lever 1T-a');
  coreCode = stripClassMethods(
    coreCode,
    NON_MATH_COPY_CLONE_CLASSES,
    ['copy', 'clone'],
    'Lever 1T-a non-math copy/clone',
  );
  coreCode = stripClassMethods(
    coreCode,
    ['BufferAttribute'],
    ['getComponent', 'setComponent', 'setXY'],
    'Lever 1T-e BufferAttribute dead methods',
  );
  return coreCode;
}

/**
 * Browser-bundle structural reclamation plugin for `three@0.175.0` (ADR 016 §1 / ADR 017 §2 /
 * ADR 018 §1 / ADR 019 §1 / ADR 022 §2 `W12-R1`).
 * Runs strictly at `enforce: 'pre'` in `load(id)` for Vite browser builds with exact-match
 * build-time assertions so future Three.js upgrades fail loudly instead of silently skipping
 * replacements or corrupting shaders.
 */
export interface ThreeBrowserVitePluginOptions {
  /** Preserve Three.js `WebGLInfo.update()` triangle/line/point accounting (used by `vite.perf.config.ts` GPU benches; `+0 B` in production `dist/`). */
  readonly trackRenderInfo?: boolean;
}

export function threeBrowserVitePlugin(options: ThreeBrowserVitePluginOptions = {}): Plugin {
  const trackRenderInfo = options.trackRenderInfo === true;
  return {
    name: 'sjcad-three-browser-optimize',
    enforce: 'pre',
    load(id) {
      const cleanId = id.split('?')[0]!.replaceAll('\\', '/');

      // Levers 1G + 1M + 1R + 1S + 1T-a: Strip dead methods and stub unused classes in three.core.js.
      if (cleanId.endsWith(THREE_CORE_SUFFIX)) {
        return transformThreeCoreSource(readFileSync(cleanId, 'utf8'));
      }

      // Lever 1T-c (W12-R1): Exact-contract desktop mouse+wheel+damping OrbitControls.
      if (cleanId.endsWith(THREE_ORBIT_CONTROLS_SUFFIX)) {
        const rawOrbit = readFileSync(cleanId, 'utf8');
        assertSingleMatch(rawOrbit, /^class OrbitControls extends Controls \{/m, 'Lever 1T-c OrbitControls');
        return LEAN_ORBIT_CONTROLS_SOURCE;
      }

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

      // Lever 1D-b + 1H-d + 1S: Blank unused ShaderChunk GLSL vars and prune dead #include lines + ShaderChunk keys.
      const deadChunkSet = new Set<string>(UNUSED_SHADER_CHUNK_VARS);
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

      // Lever 1S-b: Strip dead `#include <...>` lines from the 8 active ShaderLib templates and prune dead keys from ShaderChunk.
      for (const activeKey of ACTIVE_SHADER_LIB_KEYS) {
        const keyMatch = assertSingleMatch(
          chunkMapSource,
          new RegExp(`^\\t${escapeRegExp(activeKey)}:\\s*([a-zA-Z0-9_$]+),?\\s*$`, 'm'),
          `Lever 1S-b ShaderChunk.${activeKey}`,
        );
        const varName = keyMatch[1]!;
        const declRe = new RegExp(
          `^const ${escapeRegExp(varName)} = ("(?:[^"\\\\]|\\\\.)*");$`,
          'm',
        );
        const match = assertSingleMatch(code, declRe, `Lever 1S-b active template ${activeKey}`);
        const glsl = JSON.parse(match[1]!) as string;
        const filtered = glsl
          .split('\n')
          .filter((ln) => {
            const inc = /^\s*#include\s+<([^>]+)>/.exec(ln);
            return !(inc && deadChunkSet.has(inc[1]!));
          })
          .join('\n');
        code = `${code.slice(0, match.index)}const ${varName} = ${JSON.stringify(filtered)};${code.slice(match.index + match[0].length)}`;
      }
      const shaderChunkObjMatch = assertSingleMatch(
        code,
        /const ShaderChunk = \{[\s\S]*?\n\};/,
        'Lever 1S-b ShaderChunk map',
      );
      const deadShaderKeys = new Set<string>([
        ...UNUSED_SHADER_CHUNK_VARS,
        ...UNUSED_SHADER_LIB_KEYS,
      ]);
      const prunedShaderChunkObj = shaderChunkObjMatch[0]
        .split('\n')
        .filter((ln) => {
          const entry = /^\t([a-zA-Z0-9_]+):/.exec(ln);
          return !(entry && deadShaderKeys.has(entry[1]!));
        })
        .join('\n');
      code = `${code.slice(0, shaderChunkObjMatch.index)}${prunedShaderChunkObj}${code.slice(shaderChunkObjMatch.index + shaderChunkObjMatch[0].length)}`;

      // Lever 1H-d2 + 1S: Strip dead #ifdef/#if blocks inside active PBR light GLSL chunks + dead LTC/IBL functions.
      for (const spec of GLSL_DEAD_BLOCK_SPECS) {
        const declRe = new RegExp(
          `^var ${escapeRegExp(spec.chunkVar)} = ("(?:[^"\\\\]|\\\\.)*");$`,
          'm',
        );
        const match = assertSingleMatch(code, declRe, `Lever 1H-d ${spec.chunkVar}`);
        const originalGlsl = JSON.parse(match[1]!) as string;
        let strippedGlsl = stripDeadGlslBlocks(
          originalGlsl,
          spec.deadTokens,
          spec.expectedStrippedBlocks,
          spec.chunkVar,
        );
        if (spec.chunkVar === 'lights_physical_pars_fragment' || spec.chunkVar === 'lights_pars_begin') {
          const fnList =
            spec.chunkVar === 'lights_physical_pars_fragment'
              ? DEAD_PHYSICAL_GLSL_FUNCTIONS
              : DEAD_LIGHTS_PARS_GLSL_FUNCTIONS;
          for (const fnSig of fnList) {
            const fnIdx = strippedGlsl.indexOf(fnSig);
            if (fnIdx === -1) {
              throw new Error(
                `[sjcad-three-browser-optimize] Lever 1T-d missing GLSL function ${fnSig} in ${spec.chunkVar}`,
              );
            }
            const fnEnd = findMatchingBlockEnd(strippedGlsl, fnIdx, `GLSL ${fnSig}`);
            strippedGlsl = `${strippedGlsl.slice(0, fnIdx)}${strippedGlsl.slice(fnEnd)}`;
          }
        }
        code = `${code.slice(0, match.index)}var ${spec.chunkVar} = ${JSON.stringify(strippedGlsl)};${code.slice(match.index + match[0].length)}`;
      }
      {
        const commonMatch = assertSingleMatch(
          code,
          /^var common = ("(?:[^"\\]|\\.)*");$/m,
          'Lever 1T-d common GLSL',
        );
        let commonGlsl = JSON.parse(commonMatch[1]!) as string;
        for (const fnSig of DEAD_COMMON_GLSL_FUNCTIONS) {
          const fnIdx = commonGlsl.indexOf(fnSig);
          if (fnIdx === -1) {
            throw new Error(
              `[sjcad-three-browser-optimize] Lever 1T-d missing GLSL function ${fnSig} in common`,
            );
          }
          const fnEnd = findMatchingBlockEnd(commonGlsl, fnIdx, `GLSL ${fnSig}`);
          commonGlsl = `${commonGlsl.slice(0, fnIdx)}${commonGlsl.slice(fnEnd)}`;
        }
        code = `${code.slice(0, commonMatch.index)}var common = ${JSON.stringify(commonGlsl)};${code.slice(commonMatch.index + commonMatch[0].length)}`;
      }

      // Levers 1E + 1J + 1N + 1O + 1Q + 1S (WebGLPrograms, WebGLMaterials, WebGLState internals, dead WebGLProgram helpers).
      code = replaceBlockSpecs(code, UNUSED_WEBGL_SUBSYSTEMS, 'Lever 1E/1J/1N/1O/1Q/1S');

      // Lever 1I + 1S-b: Stub dead WebGLRenderer methods & tighten hot-path canvas methods.
      code = replaceBlockSpecs(code, UNUSED_RENDERER_METHODS, 'Lever 1I/1S-b');

      // Lever 1N-a + 1S-b: Remove the 13 dead ShaderLib entries completely.
      const shaderLibMatch = assertSingleMatch(code, /^const ShaderLib = \{/m, 'Lever 1N ShaderLib');
      const shaderLibStart = shaderLibMatch.index;
      const shaderLibEnd = findMatchingBlockEnd(code, shaderLibStart, 'ShaderLib');
      let shaderLibSrc = code.slice(shaderLibStart, shaderLibEnd);
      for (const key of UNUSED_SHADER_LIB_OBJECT_KEYS) {
        const keyMatch = assertSingleMatch(
          shaderLibSrc,
          new RegExp(`^\\t${escapeRegExp(key)}: \\{`, 'm'),
          `Lever 1N ShaderLib.${key}`,
        );
        const entryStart = keyMatch.index;
        let entryEnd = findMatchingBlockEnd(shaderLibSrc, entryStart, `ShaderLib.${key}`);
        if (shaderLibSrc[entryEnd] === ',') entryEnd++;
        shaderLibSrc = `${shaderLibSrc.slice(0, entryStart)}${shaderLibSrc.slice(entryEnd)}`;
      }
      code = `${code.slice(0, shaderLibStart)}${shaderLibSrc}${code.slice(shaderLibEnd)}`;

      // Lever 1N-b: Stub 12 dead WebGLState texImage*/compressedTexImage*/UBO helpers.
      for (const fnName of UNUSED_WEBGL_STATE_TEX_HELPERS) {
        const fnRe = new RegExp(`^\\tfunction ${escapeRegExp(fnName)}\\([^)]*\\) \\{`, 'm');
        const match = assertSingleMatch(code, fnRe, `Lever 1N WebGLState.${fnName}`);
        const startIdx = match.index;
        const endIdx = findMatchingBlockEnd(code, startIdx, `WebGLState.${fnName}`);
        code = `${code.slice(0, startIdx)}\tfunction ${fnName}() {}${code.slice(endIdx)}`;
      }

      // Lever 1Q-a + 1S-b: Remove 13 dead UniformsLib groups completely.
      const uniformsLibMatch = assertSingleMatch(
        code,
        /^const UniformsLib = \{/m,
        'Lever 1Q UniformsLib',
      );
      const uniformsLibStart = uniformsLibMatch.index;
      const uniformsLibEnd = findMatchingBlockEnd(code, uniformsLibStart, 'UniformsLib');
      let uniformsLibSrc = code.slice(uniformsLibStart, uniformsLibEnd);
      for (const key of UNUSED_UNIFORMS_LIB_KEYS) {
        const keyMatch = assertSingleMatch(
          uniformsLibSrc,
          new RegExp(`^\\t${escapeRegExp(key)}: \\{`, 'm'),
          `Lever 1Q UniformsLib.${key}`,
        );
        const entryStart = keyMatch.index;
        let entryEnd = findMatchingBlockEnd(uniformsLibSrc, entryStart, `UniformsLib.${key}`);
        if (uniformsLibSrc[entryEnd] === ',') entryEnd++;
        uniformsLibSrc = `${uniformsLibSrc.slice(0, entryStart)}${uniformsLibSrc.slice(entryEnd)}`;
      }
      code = `${code.slice(0, uniformsLibStart)}${uniformsLibSrc}${code.slice(uniformsLibEnd)}`;

      // Lever 1T-b (W12-R1): Exact-contract canvas-only WebGL2 WebGLRenderer, WebGLState, WebGLBindingStates.
      const subsystems1T = trackRenderInfo
        ? UNUSED_WEBGL_SUBSYSTEMS_1T.map((spec) =>
            spec.label === 'WebGLInfo'
              ? {
                  ...spec,
                  replacement:
                    'function WebGLInfo( gl ) { const render = { frame: 0, calls: 0, triangles: 0, points: 0, lines: 0 }; return { memory: { geometries: 0, textures: 0 }, render, programs: null, autoReset: true, reset() { render.calls = render.triangles = render.points = render.lines = 0; }, update( count, mode, instanceCount ) { render.calls ++; if ( mode === gl.TRIANGLES ) render.triangles += instanceCount * ( count / 3 ); else if ( mode === gl.LINES ) render.lines += instanceCount * ( count / 2 ); else if ( mode === gl.POINTS ) render.points += instanceCount * count; } }; }',
                }
              : spec,
          )
        : UNUSED_WEBGL_SUBSYSTEMS_1T;
      code = replaceBlockSpecs(code, subsystems1T, 'Lever 1T-b');

      // Lever 1T-b (W12-R1): Losslessly minify remaining active GLSL shader chunks & templates.
      const activeShaderVars = new Set<string>();
      for (const ln of prunedShaderChunkObj.split('\n')) {
        const m = /^\t[a-zA-Z0-9_]+:\s*([a-zA-Z0-9_$]+),?\s*$/.exec(ln);
        if (m) activeShaderVars.add(m[1]!);
      }
      for (const varName of activeShaderVars) {
        const declRe = new RegExp(
          `^(var|const) ${escapeRegExp(varName)} = ("(?:[^"\\\\]|\\\\.)*");$`,
          'm',
        );
        const m = declRe.exec(code);
        if (!m) continue;
        const orig = JSON.parse(m[2]!) as string;
        if (orig.length === 0) continue;
        const minified = minifyGlsl(orig);
        code = `${code.slice(0, m.index)}${m[1]!} ${varName} = ${JSON.stringify(minified)};${code.slice(m.index + m[0].length)}`;
      }

      return code;
    },
  };
}
