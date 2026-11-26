import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  chromium,
  type Browser,
  type BrowserContext,
  type Download,
  type Page,
} from '@playwright/test';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.resolve(THIS_DIR, '..');
const REPO_ROOT = path.resolve(APP_DIR, '../..');
const APP_PORT = 4173;
const PERF_PORT = 4174;
const APP_URL = `http://127.0.0.1:${String(APP_PORT)}`;
const PERF_URL = `http://127.0.0.1:${String(PERF_PORT)}`;
const E02_FIXTURE_ID = 'default-box-20x30x40-machining-v1';
const SOFTWARE_GPU_RE = /swiftshader|llvmpipe|software|mesa offscreen|lavapipe/i;

// Allow native Node TS execution to resolve `.js` relative specifiers inside `packages/kernel/src/**`.
const TS_HOOK_KEY = Symbol.for('sjcad.tsJsResolveHookRegistered');
const globalRegistry = globalThis as Record<PropertyKey, unknown>;
if (typeof registerHooks === 'function' && !globalRegistry[TS_HOOK_KEY]) {
  globalRegistry[TS_HOOK_KEY] = true;
  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (
        (specifier.startsWith('./') || specifier.startsWith('../')) &&
        specifier.endsWith('.js') &&
        typeof context.parentURL === 'string' &&
        context.parentURL.startsWith('file://')
      ) {
        const parentDir = path.dirname(fileURLToPath(context.parentURL));
        const tsCandidate = path.resolve(parentDir, `${specifier.slice(0, -3)}.ts`);
        if (existsSync(tsCandidate)) {
          return {
            url: pathToFileURL(tsCandidate).href,
            shortCircuit: true,
          };
        }
      }
      return nextResolve(specifier, context);
    },
  });
}

type HostClass = 'desktop' | 'ci';
type DeterminismPlatform = 'linux' | 'darwin' | 'win32';

interface CliOptions {
  readonly json: boolean;
  readonly outPath: string | null;
  readonly hostClass: HostClass;
  readonly noWrite: boolean;
  readonly skipGpu: boolean;
  readonly skipE02: boolean;
}

interface MetricResultOutput {
  readonly id: string;
  readonly value: number;
  readonly pass: boolean;
  readonly unit: string;
  readonly samples?: readonly number[] | undefined;
  readonly notes?: string | undefined;
}

interface SkippedMetricOutput {
  readonly id: string;
  readonly reason: string;
}

interface CrossOsDeterminismArtifact {
  readonly schemaVersion: '1.0.0';
  readonly platform: DeterminismPlatform;
  readonly os: string;
  readonly browser: string;
  readonly nodeVersion: string;
  readonly commit: string;
  readonly fixtureId: string;
  readonly stepAp214Sha256: string;
  readonly stepAp242Sha256: string;
  readonly chromiumRunsIdentical: boolean;
  readonly matchesNodeKernel: boolean;
}

interface BrowserPerfPayload {
  readonly host: {
    readonly hostClass: HostClass;
    readonly gpuRenderer: string | null;
    readonly browser: string | null;
    readonly hardwareGpuVerified: boolean;
  };
  readonly results: readonly MetricResultOutput[];
  readonly skipped: readonly SkippedMetricOutput[];
  readonly e02Artifact: CrossOsDeterminismArtifact | null;
}

function parseArgs(argv: readonly string[]): CliOptions {
  let json = false;
  let outPath: string | null = null;
  let hostClass: HostClass = process.env['CI'] ? 'ci' : 'desktop';
  let noWrite = false;
  let skipGpu = false;
  let skipE02 = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] ?? '';
    if (arg === '--json') {
      json = true;
    } else if (arg === '--no-write') {
      noWrite = true;
    } else if (arg === '--skip-gpu') {
      skipGpu = true;
    } else if (arg === '--skip-e02') {
      skipE02 = true;
    } else if (arg.startsWith('--out=')) {
      outPath = arg.slice('--out='.length).trim() || null;
    } else if (arg === '--out' && i + 1 < argv.length) {
      i += 1;
      outPath = (argv[i] ?? '').trim() || null;
    } else if (arg.startsWith('--host-class=')) {
      const value = arg.slice('--host-class='.length).trim();
      if (value === 'desktop' || value === 'ci') {
        hostClass = value;
      } else {
        throw new RangeError(`Invalid --host-class value "${value}". Expected desktop or ci.`);
      }
    } else if (arg === '--help' || arg === '-h') {
      process.stdout.write(
        'Usage: node packages/app/perf/run-browser-perf.ts [--json] [--out=<path>] [--host-class=desktop|ci] [--no-write] [--skip-gpu] [--skip-e02]\n',
      );
      process.exit(0);
    }
  }

  return { json, outPath, hostClass, noWrite, skipGpu, skipE02 };
}

function logInfo(message: string, jsonMode: boolean): void {
  const line = `[sjcad browser-perf] ${message}\n`;
  if (jsonMode) {
    process.stderr.write(line);
  } else {
    process.stdout.write(line);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolvePromise) => {
    setTimeout(resolvePromise, ms);
  });
}

function computeMedian(values: readonly number[]): number {
  if (values.length === 0) {
    throw new RangeError('computeMedian requires at least one sample');
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid]!;
  }
  return (sorted[mid - 1]! + sorted[mid]!) / 2;
}

function computePercentile(values: readonly number[], p: number): number {
  if (values.length === 0) {
    throw new RangeError('computePercentile requires at least one sample');
  }
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 1) {
    return sorted[0]!;
  }
  const pos = p * (sorted.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) {
    return sorted[lo]!;
  }
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (pos - lo);
}

function round3(value: number): number {
  return Number(value.toFixed(3));
}

function round2(value: number): number {
  return Number(value.toFixed(2));
}

function sha256Hex(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function getShortCommitSha(): string {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return 'unknown';
  }
}

function hasDesktopDisplay(): boolean {
  const wayland = process.env['WAYLAND_DISPLAY'];
  const x11 = process.env['DISPLAY'];
  return (
    (wayland !== undefined && wayland.trim().length > 0) ||
    (x11 !== undefined && x11.trim().length > 0)
  );
}

function resolveChromiumExecutable(): string | undefined {
  const override = process.env['SJCAD_CHROMIUM_PATH'];
  if (override !== undefined && override.length > 0) {
    return override;
  }
  const bundled = chromium.executablePath();
  if (existsSync(bundled)) {
    return undefined;
  }
  if (existsSync('/usr/bin/chromium')) {
    return '/usr/bin/chromium';
  }
  return undefined;
}

function resolveViteBin(): string {
  const candidate = path.join(REPO_ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  if (!existsSync(candidate)) {
    throw new Error(`Vite CLI not found at ${candidate}`);
  }
  return candidate;
}

async function waitForHttpReady(url: string, timeoutMs = 30_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        return;
      }
    } catch {
      // Server still booting.
    }
    await sleep(150);
  }
  throw new Error(`Timed out waiting for HTTP server at ${url}`);
}

interface ManagedServer {
  readonly stop: () => Promise<void>;
}

async function startVitePreview(
  args: readonly string[],
  readyUrl: string,
  jsonMode: boolean,
): Promise<ManagedServer> {
  const viteBin = resolveViteBin();
  const child: ChildProcess = spawn(process.execPath, [viteBin, ...args], {
    cwd: APP_DIR,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: process.env,
  });

  let stderrBuf = '';
  child.stderr?.on('data', (chunk: Buffer) => {
    stderrBuf += chunk.toString('utf8');
  });

  const stop = async (): Promise<void> => {
    if (child.exitCode !== null || child.killed) {
      return;
    }
    child.kill('SIGTERM');
    await Promise.race([
      new Promise<void>((resolvePromise) => {
        child.once('exit', () => resolvePromise());
      }),
      sleep(3_000).then(() => {
        if (child.exitCode === null) {
          child.kill('SIGKILL');
        }
      }),
    ]);
  };

  try {
    await waitForHttpReady(readyUrl, 30_000);
    logInfo(`preview ready at ${readyUrl}`, jsonMode);
    return { stop };
  } catch (error: unknown) {
    await stop();
    const detail = stderrBuf.trim();
    throw new Error(
      `${error instanceof Error ? error.message : String(error)}${detail ? `\n${detail}` : ''}`,
    );
  }
}

function buildLaunchConfig(
  useHardwareGpu: boolean,
  uncapFrameRate = false,
): {
  readonly headless: boolean;
  readonly executablePath?: string | undefined;
  readonly args: string[];
  readonly env: Record<string, string>;
} {
  const executablePath = resolveChromiumExecutable();
  const args = useHardwareGpu
    ? [
        '--enable-webgl',
        '--ignore-gpu-blocklist',
        '--ozone-platform-hint=auto',
        ...(uncapFrameRate ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []),
      ]
    : [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-webgl',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
      ];

  const env: Record<string, string> = {};
  for (const [key, val] of Object.entries(process.env)) {
    if (val !== undefined) {
      env[key] = val;
    }
  }
  env['XDG_CONFIG_HOME'] = path.join(os.tmpdir(), 'sjcad-perf-playwright-config');
  env['XDG_CACHE_HOME'] = path.join(os.tmpdir(), 'sjcad-perf-playwright-cache');

  return {
    headless: !useHardwareGpu,
    ...(executablePath !== undefined ? { executablePath } : {}),
    args,
    env,
  };
}

async function waitForAppReady(page: Page, timeoutMs = 30_000): Promise<void> {
  await page
    .locator('[data-testid="status-badge"][data-status="ready"]')
    .waitFor({ state: 'visible', timeout: timeoutMs });
}

async function waitForCondition(
  predicate: () => Promise<boolean>,
  description: string,
  timeoutMs = 20_000,
  intervalMs = 50,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) {
      return;
    }
    await sleep(intervalMs);
  }
  throw new Error(`Timed out after ${String(timeoutMs)} ms waiting for: ${description}`);
}

async function detectBrowserAndGpu(
  page: Page,
  browser: Browser | null,
): Promise<{ readonly browserName: string; readonly gpuRenderer: string }> {
  const info = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    let renderer = 'unavailable';
    if (gl !== null) {
      renderer = String(gl.getParameter(gl.RENDERER) ?? 'unknown');
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      if (ext !== null) {
        const unmasked = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
        if (typeof unmasked === 'string' && unmasked.trim().length > 0) {
          renderer = unmasked.trim();
        }
      }
    }
    return {
      userAgent: navigator.userAgent,
      renderer,
    };
  });

  const version = browser?.version() ?? '';
  const chromeMatch = /Chrome\/([0-9.]+)/.exec(info.userAgent);
  const browserName =
    chromeMatch?.[1] !== undefined
      ? `Chromium ${chromeMatch[1]}`
      : version.length > 0
        ? `Chromium ${version}`
        : info.userAgent;

  return {
    browserName,
    gpuRenderer: info.renderer,
  };
}

async function measureP01AndP02(
  useHardwareGpu: boolean,
  jsonMode: boolean,
): Promise<{
  readonly p01: MetricResultOutput;
  readonly p02: MetricResultOutput;
  readonly browserName: string;
  readonly gpuRenderer: string;
}> {
  const userDataDir = mkdtempSync(path.join(os.tmpdir(), 'sjcad-perf-pwa-profile-'));
  const launch = buildLaunchConfig(useHardwareGpu);
  let context: BrowserContext | null = null;

  try {
    context = await chromium.launchPersistentContext(userDataDir, {
      headless: launch.headless,
      ...(launch.executablePath !== undefined ? { executablePath: launch.executablePath } : {}),
      args: launch.args,
      env: launch.env,
      viewport: { width: 1280, height: 720 },
    });

    const page = context.pages()[0] ?? (await context.newPage());
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    // Initial online load + SW precache install
    await page.goto(`${APP_URL}/?sjcad_perf=1`, { waitUntil: 'load' });
    await waitForAppReady(page);
    const detected = await detectBrowserAndGpu(page, context.browser());

    const swControlled = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) {
        return false;
      }
      await navigator.serviceWorker.ready;
      return navigator.serviceWorker.controller !== null;
    });
    if (!swControlled) {
      await page.reload({ waitUntil: 'load' });
      await waitForAppReady(page);
    }

    const warmupRuns = 1;
    const measuredRuns = 5;
    const p01Samples: number[] = [];
    const p02Samples: number[] = [];

    for (let run = 0; run < warmupRuns + measuredRuns; run += 1) {
      await page.reload({ waitUntil: 'load' });
      await waitForAppReady(page);

      let timing: { readonly readyFrameMs: number | null; readonly wasmInitMs: number | null } = {
        readyFrameMs: null,
        wasmInitMs: null,
      };
      await waitForCondition(async () => {
        timing = await page.evaluate(() => {
          const marks = performance.getEntriesByName('sjcad:ready-frame', 'mark');
          const measures = performance.getEntriesByName('sjcad:worker-wasm-init', 'measure');
          const readyMark = marks.at(-1);
          const wasmMeasure = measures.at(-1);
          return {
            readyFrameMs: readyMark !== undefined ? readyMark.startTime : null,
            wasmInitMs: wasmMeasure !== undefined ? wasmMeasure.duration : null,
          };
        });
        return timing.readyFrameMs !== null && timing.wasmInitMs !== null;
      }, `P-01/P-02 performance entries on run ${String(run)}`);

      if (run >= warmupRuns) {
        p01Samples.push(round3(timing.readyFrameMs!));
        p02Samples.push(round3(timing.wasmInitMs!));
      }
    }

    if (consoleErrors.length > 0 || pageErrors.length > 0) {
      throw new Error(
        `Browser errors during P-01/P-02: console=[${consoleErrors.join('; ')}], page=[${pageErrors.join('; ')}]`,
      );
    }

    const p01Med = round3(computeMedian(p01Samples));
    const p01P95 = round3(computePercentile(p01Samples, 0.95));

    const p02Med = round3(computeMedian(p02Samples));
    const p02P95 = round3(computePercentile(p02Samples, 0.95));

    logInfo(
      `P-01 cached load med=${String(p01Med)} ms (p95=${String(p01P95)} ms); P-02 worker init med=${String(p02Med)} ms (p95=${String(p02P95)} ms)`,
      jsonMode,
    );

    return {
      p01: {
        id: 'P-01',
        value: p01Med,
        pass: p01Med <= 1000,
        unit: 'ms',
        samples: p01Samples,
        notes: `p95=${String(p01P95)} ms; ADR 011 §3 desktop ratchet <=1000 ms`,
      },
      p02: {
        id: 'P-02',
        value: p02Med,
        pass: p02Med <= 800,
        unit: 'ms',
        samples: p02Samples,
        notes: `Browser Worker med=${String(p02Med)} ms (p95=${String(p02P95)} ms)`,
      },
      browserName: detected.browserName,
      gpuRenderer: detected.gpuRenderer,
    };
  } finally {
    if (context !== null) {
      await context.close();
    }
    rmSync(userDataDir, { recursive: true, force: true });
  }
}

async function measureGpuOrbitFps(
  page: Page,
  mode: 'p09' | 'p10',
  minTriangles: number,
  expectedInstances: number,
  jsonMode: boolean,
): Promise<{
  readonly medianFps: number;
  readonly samples: readonly number[];
  readonly triangles: number;
  readonly gpuRenderer: string;
}> {
  await page.goto(`${PERF_URL}/viewport-bench.html?mode=${mode}`, { waitUntil: 'load' });
  await page.locator('#bench-hud[data-ready="true"]').waitFor({ state: 'attached', timeout: 30_000 });

  const meta = await page.evaluate(() => {
    const hud = document.getElementById('bench-hud');
    return {
      triangles: Number(hud?.dataset['triangles'] ?? '0'),
      instances: Number(hud?.dataset['instances'] ?? '0'),
      webglError: Number(hud?.dataset['webglError'] ?? '-1'),
      gpuRenderer: hud?.dataset['gpuRenderer'] ?? 'unknown',
    };
  });

  if (meta.webglError !== 0) {
    throw new Error(`GPU bench (${mode}) reported WebGL error ${String(meta.webglError)}`);
  }
  if (meta.triangles < minTriangles) {
    throw new Error(
      `GPU bench (${mode}) rendered ${String(meta.triangles)} triangles (< ${String(minTriangles)})`,
    );
  }
  if (meta.instances !== expectedInstances) {
    throw new Error(
      `GPU bench (${mode}) expected ${String(expectedInstances)} instances, got ${String(meta.instances)}`,
    );
  }

  const measureWindowMs = 1_000;
  const warmupWindowMs = 2_000;
  const warmupRuns = 1;
  const measuredRuns = 5;
  const samples: number[] = [];

  for (let run = 0; run < warmupRuns + measuredRuns; run += 1) {
    const windowDurationMs = run < warmupRuns ? warmupWindowMs : measureWindowMs;
    const fps = await page.evaluate(async (windowMs: number) => {
      const hud = document.getElementById('bench-hud');
      const readFrames = (): number => Number(hud?.dataset['frames'] ?? '0');

      // Align start on an animation frame boundary using exact rAF timestamps
      const startTime = await new Promise<number>((resolvePromise) => {
        window.requestAnimationFrame((ts) => resolvePromise(ts));
      });
      const startFrames = readFrames();

      const endTime = await new Promise<number>((resolvePromise) => {
        const check = (ts: number): void => {
          if (ts - startTime >= windowMs) {
            resolvePromise(ts);
          } else {
            window.requestAnimationFrame(check);
          }
        };
        window.requestAnimationFrame(check);
      });

      const elapsedMs = endTime - startTime;
      const deltaFrames = readFrames() - startFrames;
      return elapsedMs > 0 ? (deltaFrames * 1000) / elapsedMs : 0;
    }, windowDurationMs);

    if (run >= warmupRuns) {
      samples.push(round2(fps));
    }
  }

  const medianFps = round2(computeMedian(samples));
  logInfo(
    `GPU bench ${mode} (${meta.triangles.toLocaleString()} tris, ${String(meta.instances)} inst): med=${String(medianFps)} FPS [${samples.join(', ')}] on ${meta.gpuRenderer}`,
    jsonMode,
  );

  return {
    medianFps,
    samples,
    triangles: meta.triangles,
    gpuRenderer: meta.gpuRenderer,
  };
}

interface KernelEdgeDescriptorLike {
  readonly edgeIndex: number;
  readonly topoTag: string;
  readonly midPoint: readonly [number, number, number];
  readonly tangent: readonly [number, number, number];
  readonly length: number;
}

interface KernelTessellatedMeshLike {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
  readonly vertexCount: number;
  readonly triangleCount: number;
}

interface KernelExports {
  readonly createOcctWasmKernel: () => Promise<{
    createSphere(params: { readonly radius: number; readonly origin?: readonly [number, number, number] }): string;
    createTorus(params: {
      readonly majorRadius: number;
      readonly minorRadius: number;
      readonly origin?: readonly [number, number, number];
    }): string;
    createCone(params: {
      readonly bottomRadius: number;
      readonly topRadius: number;
      readonly height: number;
      readonly origin?: readonly [number, number, number];
    }): string;
    tessellate(
      shapeId: string,
      options?: { readonly linearDeflection?: number; readonly angularDeflection?: number },
    ): KernelTessellatedMeshLike;
    releaseShape(shapeId: string): void;
    getActiveShapeCount(): number;
    getWasmShapeCount(): number;
    dispose(): void;
  }>;
  readonly DocumentSession: new (
    kernel: unknown,
    initialFeatures?: readonly unknown[],
    options?: { readonly documentName?: string; readonly precisionProfile?: string },
  ) => {
    evaluate(): unknown;
    execute(command: unknown): unknown;
    getFeatureEdges(featureId: string): readonly KernelEdgeDescriptorLike[];
    toJSON(): string;
    exportStep(options?: { readonly schema?: 'AP214' | 'AP242' }): string;
    dispose(disposeKernel?: boolean): void;
  };
}

async function loadKernelModule(): Promise<KernelExports> {
  const kernelEntryUrl = pathToFileURL(path.join(REPO_ROOT, 'packages/kernel/src/index.ts')).href;
  return (await import(kernelEntryUrl)) as unknown as KernelExports;
}

/**
 * Generate 5 real OCCT-tessellated parametric prototypes (`>= 10,000` triangles each ->
 * `>= 5,000,000` triangles across 500 `SE(3)` instances) with strict `P-13 = 0` handle cleanup.
 */
async function buildP10RealOcctPrototypesBinary(jsonMode: boolean): Promise<{
  readonly buffer: Buffer;
  readonly prototypeCount: number;
  readonly totalTrianglesAt500: number;
}> {
  const { createOcctWasmKernel } = await loadKernelModule();
  const kernel = await createOcctWasmKernel();
  const meshes: KernelTessellatedMeshLike[] = [];
  let leaks = 0;

  try {
    const builders: readonly (() => string)[] = [
      () => kernel.createTorus({ majorRadius: 4.2, minorRadius: 1.4, origin: [0, 0, 0] }),
      () => kernel.createSphere({ radius: 4.5, origin: [0, 0, 0] }),
      () => kernel.createTorus({ majorRadius: 3.6, minorRadius: 1.1, origin: [0, 0, 0] }),
      () => kernel.createSphere({ radius: 3.8, origin: [0, 0, 0] }),
      () => kernel.createTorus({ majorRadius: 4.6, minorRadius: 1.0, origin: [0, 0, 0] }),
    ];

    for (const build of builders) {
      const shapeId = build();
      try {
        // Choose fine deflection yielding >= 10,000 triangles per prototype
        let mesh = kernel.tessellate(shapeId, {
          linearDeflection: 0.0025,
          angularDeflection: 0.055,
        });
        if (mesh.triangleCount < 10_000) {
          mesh = kernel.tessellate(shapeId, {
            linearDeflection: 0.001,
            angularDeflection: 0.032,
          });
        }
        meshes.push(mesh);
      } finally {
        kernel.releaseShape(shapeId);
      }
    }
  } finally {
    leaks = kernel.getActiveShapeCount() + kernel.getWasmShapeCount();
    kernel.dispose();
  }

  if (leaks !== 0) {
    throw new Error(`P-10 OCCT prototype generator leaked ${String(leaks)} kernel shape handles`);
  }

  let totalBytes = 4;
  for (const m of meshes) {
    totalBytes += 8 + m.vertexCount * 3 * 4 * 2 + m.indices.length * 4;
  }
  const ab = new ArrayBuffer(totalBytes);
  const view = new DataView(ab);
  let offset = 0;
  view.setUint32(offset, meshes.length, true);
  offset += 4;
  for (const m of meshes) {
    view.setUint32(offset, m.vertexCount, true);
    offset += 4;
    view.setUint32(offset, m.indices.length, true);
    offset += 4;
    const posBytes = m.vertexCount * 3 * 4;
    new Float32Array(ab, offset, m.vertexCount * 3).set(m.positions.subarray(0, m.vertexCount * 3));
    offset += posBytes;
    new Float32Array(ab, offset, m.vertexCount * 3).set(m.normals.subarray(0, m.vertexCount * 3));
    offset += posBytes;
    new Uint32Array(ab, offset, m.indices.length).set(m.indices);
    offset += m.indices.length * 4;
  }

  const totalTrianglesAt500 = meshes.reduce((sum, m) => sum + m.triangleCount * 100, 0);
  logInfo(
    `Built ${String(meshes.length)} real OCCT prototypes (${meshes.map((m) => m.triangleCount).join('/')} tris -> ${totalTrianglesAt500.toLocaleString()} tris @ 500 inst, P-13 leaks=0)`,
    jsonMode,
  );

  return {
    buffer: Buffer.from(ab),
    prototypeCount: meshes.length,
    totalTrianglesAt500,
  };
}

async function buildP11FixtureDocumentJson(): Promise<string> {
  const { createOcctWasmKernel, DocumentSession } = await loadKernelModule();
  const kernel = await createOcctWasmKernel();
  let json = '';
  let leaks = 0;
  try {
    const session = new DocumentSession(
      kernel,
      [
        {
          kind: 'box',
          name: 'Box 1',
          params: { width: 20, depth: 30, height: 40, origin: [0, 0, 0] },
        },
      ],
      { documentName: 'HoverPerfFixture', precisionProfile: 'machining' },
    );
    try {
      session.evaluate();
      const boxEdges = session.getFeatureEdges('feat-1');
      const selectedEdges = boxEdges.slice(0, 4).map((edge) => ({
        edgeIndex: edge.edgeIndex,
        ...(edge.topoTag.length > 0 ? { topoTag: edge.topoTag } : {}),
        midPointHint: edge.midPoint,
        tangentHint: edge.tangent,
        lengthHint: edge.length,
      }));
      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'fillet',
          name: 'Fillet 1',
          params: {
            targetFeatureId: 'feat-1',
            edges: selectedEdges,
            radius: 2,
          },
        },
      });
      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'linearPattern',
          name: 'LinearPattern 1',
          params: {
            targetFeatureId: 'feat-2',
            direction1: [1, 0, 0],
            count1: 3,
            spacing1: 28,
            mode: 'bodies',
          },
        },
      });
      json = session.toJSON();
    } finally {
      session.dispose(false);
    }
  } finally {
    leaks = kernel.getActiveShapeCount() + kernel.getWasmShapeCount();
    kernel.dispose();
  }
  if (leaks !== 0) {
    throw new Error(`P-11 fixture builder leaked ${String(leaks)} kernel shape handles`);
  }
  return json;
}

async function measureP11HoverPick(
  page: Page,
  jsonMode: boolean,
): Promise<MetricResultOutput> {
  const fixtureJson = await buildP11FixtureDocumentJson();
  await page.goto(`${APP_URL}/?sjcad_perf=1`, { waitUntil: 'load' });
  await waitForAppReady(page);

  // Load multi-face filleted & linearly patterned fixture via the real Open file input
  await page.getByTestId('file-open-input').setInputFiles({
    name: 'p11-hover-fixture.sjcad.json',
    mimeType: 'application/json',
    buffer: Buffer.from(fixtureJson, 'utf8'),
  });
  await page
    .locator('[data-testid="tree-feature-feat-3"]')
    .waitFor({ state: 'visible', timeout: 30_000 });
  await waitForAppReady(page);

  const canvasBox = await page.getByTestId('viewport-canvas').boundingBox();
  if (canvasBox === null) {
    throw new Error('Missing viewport-canvas bounding box for P-11');
  }

  // Generate 15 real pointer coordinates sweeping across the central 3D model area
  const sweepPoints: Array<{ readonly x: number; readonly y: number }> = [];
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      sweepPoints.push({
        x: canvasBox.x + canvasBox.width * (0.34 + col * 0.08),
        y: canvasBox.y + canvasBox.height * (0.34 + row * 0.16),
      });
    }
  }

  const warmupSweeps = 1;
  const measuredSweeps = 5;

  // 1. Face hover picking (Shell mode)
  await page.getByTestId('create-shell-btn').click();
  await page
    .locator('[data-testid="property-manager"][data-kind="shell"]')
    .waitFor({ state: 'visible', timeout: 15_000 });

  // Prime faces cache with a single move and short settle
  await page.mouse.move(sweepPoints[7]!.x, sweepPoints[7]!.y);
  await sleep(150);

  const faceSweepMedians: number[] = [];
  const allFaceDurations: number[] = [];

  for (let sweep = 0; sweep < warmupSweeps + measuredSweeps; sweep += 1) {
    await page.evaluate(() => {
      performance.clearMeasures('sjcad:hover-face-pick');
    });
    for (const pt of sweepPoints) {
      await page.mouse.move(pt.x, pt.y);
    }
    const durations = await page.evaluate(() =>
      performance
        .getEntriesByName('sjcad:hover-face-pick', 'measure')
        .map((entry) => entry.duration),
    );
    if (durations.length === 0) {
      throw new Error(`P-11 face hover sweep ${String(sweep)} produced 0 performance measures`);
    }
    if (sweep >= warmupSweeps) {
      faceSweepMedians.push(round3(computeMedian(durations)));
      allFaceDurations.push(...durations);
    }
  }

  await page.getByTestId('pm-cancel-btn').click();

  // 2. Edge hover picking (Fillet mode)
  await page.getByTestId('create-fillet-btn').click();
  await page
    .locator('[data-testid="property-manager"][data-kind="fillet"]')
    .waitFor({ state: 'visible', timeout: 15_000 });

  // Wait for async INSPECT_EDGES cache to arrive so edge hit-testing actually runs
  await waitForCondition(async () => {
    await page.mouse.move(sweepPoints[7]!.x, sweepPoints[7]!.y);
    const count = await page.evaluate(
      () => performance.getEntriesByName('sjcad:hover-edge-pick', 'measure').length,
    );
    return count > 0;
  }, 'P-11 edge picker cache warmup');

  const edgeSweepMedians: number[] = [];
  const allEdgeDurations: number[] = [];

  for (let sweep = 0; sweep < warmupSweeps + measuredSweeps; sweep += 1) {
    await page.evaluate(() => {
      performance.clearMeasures('sjcad:hover-edge-pick');
    });
    for (const pt of sweepPoints) {
      await page.mouse.move(pt.x, pt.y);
    }
    const durations = await page.evaluate(() =>
      performance
        .getEntriesByName('sjcad:hover-edge-pick', 'measure')
        .map((entry) => entry.duration),
    );
    if (durations.length === 0) {
      throw new Error(`P-11 edge hover sweep ${String(sweep)} produced 0 performance measures`);
    }
    if (sweep >= warmupSweeps) {
      edgeSweepMedians.push(round3(computeMedian(durations)));
      allEdgeDurations.push(...durations);
    }
  }

  await page.getByTestId('pm-cancel-btn').click();

  const faceMed = round3(computeMedian(faceSweepMedians));
  const faceP95 = round3(computePercentile(allFaceDurations, 0.95));
  const edgeMed = round3(computeMedian(edgeSweepMedians));
  const edgeP95 = round3(computePercentile(allEdgeDurations, 0.95));
  const worstCaseSamples = faceSweepMedians.map((f, idx) =>
    round3(Math.max(f, edgeSweepMedians[idx] ?? 0)),
  );
  const worstMed = round3(Math.max(faceMed, edgeMed));

  logInfo(
    `P-11 hover pick worst-med=${String(worstMed)} ms (face med=${String(faceMed)} p95=${String(faceP95)} ms; edge med=${String(edgeMed)} p95=${String(edgeP95)} ms)`,
    jsonMode,
  );

  return {
    id: 'P-11',
    value: worstMed,
    pass: worstMed <= 16,
    unit: 'ms',
    samples: worstCaseSamples,
    notes: `face med=${String(faceMed)} ms (p95=${String(faceP95)} ms); edge med=${String(edgeMed)} ms (p95=${String(edgeP95)} ms)`,
  };
}

async function measureP17LongTasks(
  page: Page,
  jsonMode: boolean,
): Promise<MetricResultOutput> {
  await page.goto(`${APP_URL}/?sjcad_perf=1`, { waitUntil: 'load' });
  await waitForAppReady(page);

  // Let initial boot & rendering settle before observing Worker ops
  await sleep(300);
  await page.evaluate(
    () =>
      new Promise<void>((resolvePromise) => {
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => resolvePromise());
        });
      }),
  );

  // Install standard PerformanceObserver('longtask') recording into a DOM data attribute (zero window.__ globals)
  await page.evaluate(() => {
    const el = document.documentElement;
    el.dataset['sjcadPerfLongtasks'] = '[]';
    const observer = new PerformanceObserver((list) => {
      const current = JSON.parse(el.dataset['sjcadPerfLongtasks'] ?? '[]') as number[];
      for (const entry of list.getEntries()) {
        if (entry.duration > 50) {
          current.push(Number(entry.duration.toFixed(2)));
        }
      }
      el.dataset['sjcadPerfLongtasks'] = JSON.stringify(current);
    });
    observer.observe({ type: 'longtask', buffered: false });
  });

  const warmupCycles = 1;
  const measuredCycles = 5;
  const cycleCounts: number[] = [];
  const observedDurations: number[] = [];

  for (let cycle = 0; cycle < warmupCycles + measuredCycles; cycle += 1) {
    await page.evaluate(() => {
      document.documentElement.dataset['sjcadPerfLongtasks'] = '[]';
    });

    // 1. Add Cylinder
    await page.getByTestId('create-cylinder-btn').click();
    await page
      .locator('[data-testid="property-manager"][data-kind="cylinder"]')
      .waitFor({ state: 'visible', timeout: 15_000 });
    await page.getByTestId('pm-ok-btn').click();
    await page.getByTestId('feature-tree').waitFor({ state: 'visible', timeout: 15_000 });
    await waitForAppReady(page);

    // 2. Edit Box 1 width
    await page.getByTestId('tree-feature-edit-feat-1').click();
    await page
      .locator('[data-testid="property-manager"][data-mode="edit"]')
      .waitFor({ state: 'visible', timeout: 15_000 });
    await page.getByTestId('pm-input-width').fill(cycle % 2 === 0 ? '24' : '20');
    await page.getByTestId('pm-ok-btn').click();
    await page.getByTestId('feature-tree').waitFor({ state: 'visible', timeout: 15_000 });
    await waitForAppReady(page);

    // 3. Sketch drag solve preview (enter sketch on Top plane, draw rectangle, drag corner, cancel)
    await page.getByTestId('ribbon-tab-sketch').click();
    await page.getByTestId('sketch-new-btn').click();
    await page.getByTestId('origin-plane-top').locator('button').click();
    await page
      .locator('[data-testid="sketch-pick-banner"]')
      .waitFor({ state: 'hidden', timeout: 15_000 });
    await page.getByTestId('sketch-tool-rectangle').click();
    const canvasBox = await page.getByTestId('viewport-canvas').boundingBox();
    if (canvasBox !== null) {
      const cx = canvasBox.x + canvasBox.width * 0.5;
      const cy = canvasBox.y + canvasBox.height * 0.5;
      await page.mouse.click(cx - 50, cy - 35);
      await page.mouse.move(cx + 50, cy + 35, { steps: 4 });
      await page.mouse.click(cx + 50, cy + 35);
      await page.getByTestId('sketch-tool-select').click();
      await page.mouse.move(cx + 50, cy + 35);
      await page.mouse.down();
      await page.mouse.move(cx + 75, cy + 45, { steps: 5 });
      await page.mouse.up();
    }
    await page.getByTestId('sketch-cancel-btn').click();
    await page.getByTestId('ribbon-tab-solid').click();
    await waitForAppReady(page);

    // 4. Undo & Redo
    await page.getByTestId('quick-undo-btn').click();
    await waitForAppReady(page);
    await page.getByTestId('quick-redo-btn').click();
    await waitForAppReady(page);

    // 5. Export STEP
    await page.getByTestId('ribbon-tab-export').click();
    const stepDownloadPromise = page.waitForEvent('download');
    await page.getByTestId('export-step-btn').click();
    await stepDownloadPromise;
    await page
      .locator('[data-testid="step-status"][data-step-valid="true"]')
      .waitFor({ state: 'visible', timeout: 15_000 });

    // 6. Save / Serialize document
    const saveDownloadPromise = page.waitForEvent('download');
    await page.getByTestId('file-save-btn').click();
    await saveDownloadPromise;
    await waitForAppReady(page);

    // Clean up added Cylinder before next cycle
    await page.getByTestId('ribbon-tab-solid').click();
    const lastDeleteBtn = page.locator('[data-testid^="tree-feature-delete-"]').last();
    if ((await lastDeleteBtn.count()) > 0) {
      await lastDeleteBtn.click();
      await waitForAppReady(page);
    }

    // Flush pending longtask observer entries
    await sleep(100);
    const durations = await page.evaluate(() => {
      return JSON.parse(document.documentElement.dataset['sjcadPerfLongtasks'] ?? '[]') as number[];
    });

    if (cycle >= warmupCycles) {
      cycleCounts.push(durations.length);
      observedDurations.push(...durations);
    }
  }

  const medianCount = round3(computeMedian(cycleCounts));
  const totalLongTasks = cycleCounts.reduce((acc, n) => acc + n, 0);
  const maxDurationMs = observedDurations.length > 0 ? Math.max(...observedDurations) : 0;

  logInfo(
    `P-17 long tasks (>50 ms): med=${String(medianCount)}, total=${String(totalLongTasks)} across ${String(measuredCycles)} cycles (max=${String(maxDurationMs)} ms)`,
    jsonMode,
  );

  return {
    id: 'P-17',
    value: totalLongTasks === 0 ? 0 : Math.max(medianCount, 1),
    pass: totalLongTasks === 0,
    unit: 'count',
    samples: cycleCounts,
    notes:
      totalLongTasks === 0
        ? `0 long tasks (>50 ms) across ${String(measuredCycles)} Worker-op cycles`
        : `${String(totalLongTasks)} long tasks (>50 ms) observed (max=${String(maxDurationMs)} ms)`,
  };
}

async function readDownloadText(download: Download): Promise<string> {
  const filePath = await download.path();
  if (filePath === null) {
    throw new Error(`Download "${download.suggestedFilename()}" did not produce a file path`);
  }
  return readFileSync(filePath, 'utf8');
}

async function measureE02Determinism(
  page: Page,
  browserName: string,
  noWrite: boolean,
  jsonMode: boolean,
): Promise<CrossOsDeterminismArtifact> {
  await page.goto(`${APP_URL}/`, { waitUntil: 'load' });
  await waitForAppReady(page);
  await page.getByTestId('ribbon-tab-export').click();

  const exportThree = async (schema: 'AP214' | 'AP242'): Promise<readonly string[]> => {
    await page.getByTestId('export-schema-select').selectOption(schema);
    const hashes: string[] = [];
    for (let i = 0; i < 3; i += 1) {
      const dlPromise = page.waitForEvent('download');
      await page.getByTestId('export-step-btn').click();
      const dl = await dlPromise;
      await page
        .locator('[data-testid="step-status"][data-step-valid="true"]')
        .waitFor({ state: 'visible', timeout: 15_000 });
      const text = await readDownloadText(dl);
      if (!text.trimStart().startsWith('ISO-10303-21;')) {
        throw new Error(`E-02 Chromium ${schema} run ${String(i)} returned invalid STEP`);
      }
      hashes.push(sha256Hex(text));
    }
    return hashes;
  };

  const browserAp214Hashes = await exportThree('AP214');
  const browserAp242Hashes = await exportThree('AP242');

  const chromiumRunsIdentical =
    browserAp214Hashes.every((h) => h === browserAp214Hashes[0]) &&
    browserAp242Hashes.every((h) => h === browserAp242Hashes[0]);

  // Compare against headless Node @sjcad/kernel exportStep on the exact same fixture
  const { createOcctWasmKernel, DocumentSession } = await loadKernelModule();
  const kernel = await createOcctWasmKernel();
  let nodeAp214Sha256 = '';
  let nodeAp242Sha256 = '';
  let nodeLeaks = 0;
  try {
    const session = new DocumentSession(
      kernel,
      [
        {
          kind: 'box',
          name: 'Box 1',
          params: { width: 20, depth: 30, height: 40, origin: [0, 0, 0] },
        },
      ],
      { documentName: 'Part1', precisionProfile: 'machining' },
    );
    try {
      session.evaluate();
      nodeAp214Sha256 = sha256Hex(session.exportStep({ schema: 'AP214' }));
      nodeAp242Sha256 = sha256Hex(session.exportStep({ schema: 'AP242' }));
    } finally {
      session.dispose(false);
    }
  } finally {
    nodeLeaks = kernel.getActiveShapeCount() + kernel.getWasmShapeCount();
    kernel.dispose();
  }
  if (nodeLeaks !== 0) {
    throw new Error(`E-02 Node kernel reference leaked ${String(nodeLeaks)} shape handles`);
  }

  const matchesNodeKernel =
    browserAp214Hashes[0] === nodeAp214Sha256 && browserAp242Hashes[0] === nodeAp242Sha256;

  const rawPlatform = os.platform();
  const platform: DeterminismPlatform =
    rawPlatform === 'darwin' || rawPlatform === 'win32' ? rawPlatform : 'linux';
  const commit = getShortCommitSha();

  const artifact: CrossOsDeterminismArtifact = {
    schemaVersion: '1.0.0',
    platform,
    os: `${os.type()} ${os.release()} (${os.platform()} ${os.arch()})`,
    browser: browserName,
    nodeVersion: process.version,
    commit,
    fixtureId: E02_FIXTURE_ID,
    stepAp214Sha256: browserAp214Hashes[0]!,
    stepAp242Sha256: browserAp242Hashes[0]!,
    chromiumRunsIdentical,
    matchesNodeKernel,
  };

  if (!noWrite) {
    const crossOsDir = path.join(REPO_ROOT, 'docs', 'benchmarks', 'cross-os');
    mkdirSync(crossOsDir, { recursive: true });
    const outFile = path.join(crossOsDir, `e02-determinism-${platform}-${commit}.json`);
    writeFileSync(outFile, `${JSON.stringify(artifact, null, 2)}\n`, 'utf8');
    logInfo(
      `E-02 artifact written: ${path.relative(REPO_ROOT, outFile)} (3/3 identical=${String(chromiumRunsIdentical)}, matchesNode=${String(matchesNodeKernel)})`,
      jsonMode,
    );
  } else {
    logInfo(
      `E-02 (--no-write): 3/3 identical=${String(chromiumRunsIdentical)}, matchesNode=${String(matchesNodeKernel)}, AP214=${artifact.stepAp214Sha256.slice(0, 12)}`,
      jsonMode,
    );
  }

  return artifact;
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const distIndex = path.join(APP_DIR, 'dist', 'index.html');
  if (!existsSync(distIndex)) {
    throw new Error(
      `Production bundle missing at ${distIndex}. Run "npm run build" before bench:browser.`,
    );
  }

  const useHardwareGpu = options.hostClass === 'desktop' && hasDesktopDisplay() && !options.skipGpu;
  const results: MetricResultOutput[] = [];
  const skipped: SkippedMetricOutput[] = [];
  let e02Artifact: CrossOsDeterminismArtifact | null = null;

  let appServer: ManagedServer | null = null;
  let perfServer: ManagedServer | null = null;
  let browser: Browser | null = null;

  try {
    // 1. Start production preview server on 4173
    appServer = await startVitePreview(
      ['preview', '--host', '127.0.0.1', '--port', String(APP_PORT), '--strictPort'],
      `${APP_URL}/`,
      options.json,
    );

    // 2. Measure P-01 (cached load) and P-02 (Browser Web Worker cold WASM init)
    const p01p02 = await measureP01AndP02(useHardwareGpu, options.json);
    results.push(p01p02.p01, p01p02.p02);

    const detectedGpu = p01p02.gpuRenderer;
    const detectedBrowser = p01p02.browserName;
    const hardwareGpuVerified =
      useHardwareGpu &&
      detectedGpu.length > 0 &&
      detectedGpu !== 'unavailable' &&
      !SOFTWARE_GPU_RE.test(detectedGpu);

    // 3. Launch clean browser for GPU stress (if hardware GPU verified), P-11, P-17, and E-02
    const launch = buildLaunchConfig(useHardwareGpu, hardwareGpuVerified);
    browser = await chromium.launch({
      headless: launch.headless,
      ...(launch.executablePath !== undefined ? { executablePath: launch.executablePath } : {}),
      args: launch.args,
      env: launch.env,
    });

    // 4. GPU Viewport Stress Suite (P-09, P-10, A-03) — strictly desktop hardware GPU only
    if (hardwareGpuVerified) {
      const viteBin = resolveViteBin();
      execFileSync(process.execPath, [viteBin, 'build', '--config', 'vite.perf.config.ts'], {
        cwd: APP_DIR,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      perfServer = await startVitePreview(
        [
          'preview',
          '--config',
          'vite.perf.config.ts',
          '--host',
          '127.0.0.1',
          '--port',
          String(PERF_PORT),
          '--strictPort',
        ],
        `${PERF_URL}/viewport-bench.html`,
        options.json,
      );

      const occtPrototypes = await buildP10RealOcctPrototypesBinary(options.json);
      const gpuContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      try {
        const gpuPage = await gpuContext.newPage();
        await gpuPage.route('**/p10-occt-prototypes.bin', async (route) => {
          await route.fulfill({
            status: 200,
            contentType: 'application/octet-stream',
            body: occtPrototypes.buffer,
          });
        });

        const p09 = await measureGpuOrbitFps(gpuPage, 'p09', 1_000_000, 1, options.json);
        results.push({
          id: 'P-09',
          value: p09.medianFps,
          pass: p09.medianFps >= 60,
          unit: 'fps',
          samples: p09.samples,
          notes: `${p09.triangles.toLocaleString()} tris on ${p09.gpuRenderer}`,
        });

        const p10 = await measureGpuOrbitFps(gpuPage, 'p10', 5_000_000, 500, options.json);
        const realNotes = `real 500-part OCCT instanced assembly (M5.1; ${String(occtPrototypes.prototypeCount)} OCCT prototypes, ${p10.triangles.toLocaleString()} tris on ${p10.gpuRenderer})`;
        results.push(
          {
            id: 'P-10',
            value: p10.medianFps,
            pass: p10.medianFps >= 30,
            unit: 'fps',
            samples: p10.samples,
            notes: realNotes,
          },
          {
            id: 'A-03',
            value: p10.medianFps,
            pass: p10.medianFps >= 30,
            unit: 'fps',
            samples: p10.samples,
            notes: realNotes,
          },
        );
      } finally {
        await gpuContext.close();
      }
    } else {
      const skipReason =
        options.hostClass === 'ci'
          ? 'N/A (no hardware GPU: ci host)'
          : options.skipGpu
            ? 'N/A (--skip-gpu)'
            : `N/A (no hardware GPU: ${detectedGpu})`;
      skipped.push(
        { id: 'P-09', reason: skipReason },
        { id: 'P-10', reason: skipReason },
        { id: 'A-03', reason: skipReason },
      );
      logInfo(`skipping P-09, P-10, A-03: ${skipReason}`, options.json);
    }

    // 5. P-11 Viewport Hover Pick Latency (Face & Edge)
    const p11Context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    try {
      const p11Page = await p11Context.newPage();
      const p11 = await measureP11HoverPick(p11Page, options.json);
      results.push(p11);
    } finally {
      await p11Context.close();
    }

    // 6. P-17 Main-Thread Long Tasks (> 50 ms) During Worker Ops
    const p17Context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      acceptDownloads: true,
    });
    try {
      const p17Page = await p17Context.newPage();
      const p17 = await measureP17LongTasks(p17Page, options.json);
      results.push(p17);
    } finally {
      await p17Context.close();
    }

    // 7. E-02 Cross-OS Chromium Determinism Report Artifact
    if (!options.skipE02) {
      const e02Context = await browser.newContext({
        viewport: { width: 1280, height: 720 },
        acceptDownloads: true,
      });
      try {
        const e02Page = await e02Context.newPage();
        e02Artifact = await measureE02Determinism(
          e02Page,
          detectedBrowser,
          options.noWrite,
          options.json,
        );
      } finally {
        await e02Context.close();
      }
    }

    const payload: BrowserPerfPayload = {
      host: {
        hostClass: options.hostClass,
        gpuRenderer: detectedGpu,
        browser: detectedBrowser,
        hardwareGpuVerified,
      },
      results,
      skipped,
      e02Artifact,
    };

    const serialized = `${JSON.stringify(payload, null, 2)}\n`;
    if (options.outPath !== null) {
      const resolvedOut = path.resolve(REPO_ROOT, options.outPath);
      mkdirSync(path.dirname(resolvedOut), { recursive: true });
      writeFileSync(resolvedOut, serialized, 'utf8');
    }

    if (options.json) {
      process.stdout.write(serialized);
    } else {
      process.stdout.write(
        `\n[sjcad browser-perf] Summary (${options.hostClass}, ${detectedBrowser}, GPU=${detectedGpu}):\n`,
      );
      for (const r of results) {
        process.stdout.write(
          `  ${r.id}: ${String(r.value)} ${r.unit} [${r.pass ? 'PASS' : 'FAIL'}]${r.notes ? ` (${r.notes})` : ''}\n`,
        );
      }
      for (const s of skipped) {
        process.stdout.write(`  ${s.id}: skipped (${s.reason})\n`);
      }
    }
  } finally {
    if (browser !== null) {
      await browser.close();
    }
    if (perfServer !== null) {
      await perfServer.stop();
    }
    if (appServer !== null) {
      await appServer.stop();
    }
  }
}

await main();
