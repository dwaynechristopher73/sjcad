import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

const THREE_MODULE_SUFFIX = '/three/build/three.module.js';
const THREE_CORE_SUFFIX = '/three/build/three.core.js';

/**
 * Exact count of browser-unused `toJSON` / `fromJSON` serialization methods in `three@0.175.0`
 * `three.core.js` (ADR 017 / Analysis A3 Lever `1G`: 43 `toJSON` + 15 `fromJSON` = 58).
 */
const EXPECTED_CORE_JSON_METHOD_COUNT = 58;

/**
 * Exact count of dead conditional `#define` lines pruned from `WebGLProgram` in `three@0.175.0`
 * (ADR 018 / Analysis A4 Lever `1Q`: 149 conditional `#define` lines minus 17 live viewport lines).
 */
const EXPECTED_WEBGL_PROGRAM_DEAD_DEFINE_COUNT = 132;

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
  'tonemapping_pars_fragment',
  'transmission_fragment',
  'transmission_pars_fragment',
  'uv_pars_fragment',
  'uv_pars_vertex',
  'uv_vertex',
] as const;

/**
 * 7 browser-unused `WebGLMaterials` refresh helpers (ADR 018 / Analysis A4 Lever `1H-d`).
 */
const UNUSED_MATERIAL_REFRESHERS = [
  { name: 'refreshUniformsPhysical', minOriginalChars: 4000 },
  { name: 'refreshUniformsSprites', minOriginalChars: 400 },
  { name: 'refreshUniformsPhong', minOriginalChars: 150 },
  { name: 'refreshUniformsToon', minOriginalChars: 100 },
  { name: 'refreshUniformsMatcap', minOriginalChars: 100 },
  { name: 'refreshUniformsDistance', minOriginalChars: 200 },
  { name: 'refreshFogUniforms', minOriginalChars: 250 },
] as const;

/**
 * Dead GLSL `#ifdef` / `#if` blocks stripped inside active PBR light chunks (Lever `1H-d`).
 * Preserves `#else` branches (e.g., `USE_ANISOTROPY` and `USE_IRIDESCENCE` fallbacks).
 */
const GLSL_DEAD_BLOCK_SPECS = [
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
 * 6 dead `WebGLState` texture upload wrappers (Lever `1N`).
 */
const UNUSED_WEBGL_STATE_TEX_HELPERS = [
  'compressedTexImage2D',
  'compressedTexImage3D',
  'texSubImage2D',
  'texSubImage3D',
  'texImage2D',
  'texImage3D',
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

/**
 * Live conditional `#define` lines retained inside `WebGLProgram` (Lever `1Q`).
 * Every other conditional `#define ... : ''` line is dead in SJ Cad's viewport.
 */
const LIVE_WEBGL_PROGRAM_DEFINE_LINES = new Set<string>([
  "parameters.instancing ? '#define USE_INSTANCING' : '',",
  "parameters.instancingColor ? '#define USE_INSTANCING_COLOR' : '',",
  "parameters.vertexColors ? '#define USE_COLOR' : '',",
  "parameters.vertexColors || parameters.instancingColor || parameters.batchingColor ? '#define USE_COLOR' : '',",
  "parameters.vertexAlphas ? '#define USE_COLOR_ALPHA' : '',",
  "parameters.flatShading ? '#define FLAT_SHADED' : '',",
  "parameters.doubleSided ? '#define DOUBLE_SIDED' : '',",
  "parameters.flipSided ? '#define FLIP_SIDED' : '',",
  "parameters.sizeAttenuation ? '#define USE_SIZEATTENUATION' : '',",
  "parameters.alphaToCoverage ? '#define ALPHA_TO_COVERAGE' : '',",
  "parameters.alphaTest ? '#define USE_ALPHATEST' : '',",
  "parameters.premultipliedAlpha ? '#define PREMULTIPLIED_ALPHA' : '',",
  "parameters.opaque ? '#define OPAQUE' : '',",
]);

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
];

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
 * Browser-bundle structural reclamation plugin for `three@0.175.0` (ADR 016 §1 / ADR 017 §2 /
 * ADR 018 §1, Analysis A2 Levers 1D & 1E + Analysis A3 Lever 1G + Analysis A4 `TIER-C-MAX`
 * Levers `1H-d`, `1I`, `1J`, `1M`, `1O`, `1N`, `1Q`). Runs strictly at `enforce: 'pre'` in
 * `load(id)` for Vite browser builds with exact-match build-time assertions so future Three.js
 * upgrades fail loudly instead of silently skipping replacements or corrupting shaders.
 */
export function threeBrowserVitePlugin(): Plugin {
  return {
    name: 'sjcad-three-browser-optimize',
    enforce: 'pre',
    load(id) {
      const cleanId = id.split('?')[0]!.replaceAll('\\', '/');

      // Levers 1G + 1M: Strip 58 toJSON/fromJSON methods and stub 4 unused classes in three.core.js.
      if (cleanId.endsWith(THREE_CORE_SUFFIX)) {
        const source = readFileSync(cleanId, 'utf8');
        const methodRe = /^\t(?:toJSON|fromJSON)\([^)]*\)\s*\{/gm;
        const matches = [...source.matchAll(methodRe)];
        if (matches.length !== EXPECTED_CORE_JSON_METHOD_COUNT) {
          throw new Error(
            `[sjcad-three-browser-optimize] Lever 1G three.core.js toJSON/fromJSON count mismatch: expected ${String(EXPECTED_CORE_JSON_METHOD_COUNT)}, found ${String(matches.length)} (check Three.js version upgrade)`,
          );
        }

        const parts: string[] = [];
        let cursor = 0;
        for (const match of matches) {
          const startIdx = match.index;
          if (startIdx < cursor) {
            throw new Error(
              '[sjcad-three-browser-optimize] Lever 1G overlapping toJSON/fromJSON method block detected',
            );
          }
          const endIdx = findMatchingBlockEnd(source, startIdx, `three.core.js ${match[0].trim()}`);
          parts.push(source.slice(cursor, startIdx));
          cursor = endIdx;
        }
        parts.push(source.slice(cursor));
        let coreCode = parts.join('');

        // Lever 1M: Stub Texture, RenderTarget, DataArrayTexture, and LightShadow with exact contracts.
        coreCode = replaceBlockSpecs(coreCode, UNUSED_CORE_CLASSES, 'Lever 1M');
        return coreCode;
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

      // Lever 1D-b + 1H-d: Blank unused ShaderChunk GLSL string declarations (incl. tonemapping_pars_fragment).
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

      // Lever 1H-d1: Stub 7 dead WebGLMaterials refreshers.
      let stubbedRefreshers = 0;
      for (const spec of UNUSED_MATERIAL_REFRESHERS) {
        const fnRe = new RegExp(`^\\tfunction ${escapeRegExp(spec.name)}\\([^)]*\\) \\{`, 'm');
        const match = assertSingleMatch(code, fnRe, `Lever 1H-d ${spec.name}`);
        const startIdx = match.index;
        const endIdx = findMatchingBlockEnd(code, startIdx, spec.name);
        const originalLen = endIdx - startIdx;
        if (originalLen < spec.minOriginalChars) {
          throw new Error(
            `[sjcad-three-browser-optimize] Lever 1H-d ${spec.name} block unexpectedly small (${String(originalLen)} < ${String(spec.minOriginalChars)})`,
          );
        }
        code = `${code.slice(0, startIdx)}\tfunction ${spec.name}() {}${code.slice(endIdx)}`;
        stubbedRefreshers++;
      }
      if (stubbedRefreshers !== UNUSED_MATERIAL_REFRESHERS.length) {
        throw new Error(
          `[sjcad-three-browser-optimize] Lever 1H-d refresher count mismatch: ${String(stubbedRefreshers)} !== ${String(UNUSED_MATERIAL_REFRESHERS.length)}`,
        );
      }

      // Lever 1H-d2: Strip dead #ifdef/#if blocks inside active PBR light GLSL chunks.
      for (const spec of GLSL_DEAD_BLOCK_SPECS) {
        const declRe = new RegExp(
          `^var ${escapeRegExp(spec.chunkVar)} = ("(?:[^"\\\\]|\\\\.)*");$`,
          'm',
        );
        const match = assertSingleMatch(code, declRe, `Lever 1H-d ${spec.chunkVar}`);
        const originalGlsl = JSON.parse(match[1]!) as string;
        const strippedGlsl = stripDeadGlslBlocks(
          originalGlsl,
          spec.deadTokens,
          spec.expectedStrippedBlocks,
          spec.chunkVar,
        );
        code = `${code.slice(0, match.index)}var ${spec.chunkVar} = ${JSON.stringify(strippedGlsl)};${code.slice(match.index + match[0].length)}`;
      }

      // Levers 1E + 1J + 1N (ShadowUniformsCache) + 1O (WebGLLights) + 1Q (toneMapping/shaderErrors).
      code = replaceBlockSpecs(code, UNUSED_WEBGL_SUBSYSTEMS, 'Lever 1E/1J/1N/1O/1Q');

      // Lever 1I: Stub 8 dead WebGLRenderer methods with canvas-only setRenderTarget(null).
      code = replaceBlockSpecs(code, UNUSED_RENDERER_METHODS, 'Lever 1I');

      // Lever 1N-a: Blank dead uniform merges on the 13 already-blanked ShaderLib entries.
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
        const entryEnd = findMatchingBlockEnd(shaderLibSrc, entryStart, `ShaderLib.${key}`);
        shaderLibSrc = `${shaderLibSrc.slice(0, entryStart)}\t${key}: { uniforms: {}, vertexShader: "", fragmentShader: "" }${shaderLibSrc.slice(entryEnd)}`;
      }
      code = `${code.slice(0, shaderLibStart)}${shaderLibSrc}${code.slice(shaderLibEnd)}`;

      // Lever 1N-b: Stub 6 dead WebGLState texImage*/compressedTexImage* helpers.
      for (const fnName of UNUSED_WEBGL_STATE_TEX_HELPERS) {
        const fnRe = new RegExp(`^\\tfunction ${escapeRegExp(fnName)}\\([^)]*\\) \\{`, 'm');
        const match = assertSingleMatch(code, fnRe, `Lever 1N WebGLState.${fnName}`);
        const startIdx = match.index;
        const endIdx = findMatchingBlockEnd(code, startIdx, `WebGLState.${fnName}`);
        code = `${code.slice(0, startIdx)}\tfunction ${fnName}() {}${code.slice(endIdx)}`;
      }

      // Lever 1Q-a: Blank dead UniformsLib groups (fog, sprite, gradientmap, guarded texture maps).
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
        const entryEnd = findMatchingBlockEnd(uniformsLibSrc, entryStart, `UniformsLib.${key}`);
        uniformsLibSrc = `${uniformsLibSrc.slice(0, entryStart)}\t${key}: {}${uniformsLibSrc.slice(entryEnd)}`;
      }
      code = `${code.slice(0, uniformsLibStart)}${uniformsLibSrc}${code.slice(uniformsLibEnd)}`;

      // Lever 1Q-b: Strip dead conditional `#define` lines inside WebGLProgram.
      const programMatch = assertSingleMatch(
        code,
        /^function WebGLProgram\([^)]*\) \{/m,
        'Lever 1Q WebGLProgram',
      );
      const programStart = programMatch.index;
      const programEnd = findMatchingBlockEnd(code, programStart, 'WebGLProgram');
      const programSrc = code.slice(programStart, programEnd);
      let strippedDefines = 0;
      const condDefineRe = /^\s+.*(?:#define.*\?|\?.*#define).*:\s*'',?\s*$/;
      const prunedProgramLines: string[] = [];
      for (const line of programSrc.split('\n')) {
        if (condDefineRe.test(line)) {
          const trimmed = line.trim();
          if (!LIVE_WEBGL_PROGRAM_DEFINE_LINES.has(trimmed)) {
            strippedDefines++;
            continue;
          }
        }
        prunedProgramLines.push(line);
      }
      if (strippedDefines !== EXPECTED_WEBGL_PROGRAM_DEAD_DEFINE_COUNT) {
        throw new Error(
          `[sjcad-three-browser-optimize] Lever 1Q WebGLProgram dead #define count mismatch: expected ${String(EXPECTED_WEBGL_PROGRAM_DEAD_DEFINE_COUNT)}, found ${String(strippedDefines)} (check Three.js version upgrade)`,
        );
      }
      code = `${code.slice(0, programStart)}${prunedProgramLines.join('\n')}${code.slice(programEnd)}`;

      return code;
    },
  };
}
