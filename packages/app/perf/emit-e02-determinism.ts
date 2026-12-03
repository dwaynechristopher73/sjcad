import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium, type Browser, type Download, type Page } from '@playwright/test';
import type {
  CrossOsDeterminismArtifact,
  DeterminismPlatform,
} from '../../kernel/src/bench/cross-os-determinism.ts';

const THIS_FILE = fileURLToPath(import.meta.url);
const THIS_DIR = path.dirname(THIS_FILE);
const APP_DIR = path.resolve(THIS_DIR, '..');
const REPO_ROOT = path.resolve(APP_DIR, '../..');
const DEFAULT_PORT = 4173;
const RUNS_PER_FORMAT = 3;
const E02_SVG_PALETTE = 'lightburn-default';
const E02_KERF_PRESET_ID = 'co2-laser-leather-1.4mm';
const E02_DXF_VERSION = 'AC1015';

export const E02_FIXTURE_ID = 'default-box-20x30x40-machining-v1';

// Allow native Node TS execution to resolve `.js` relative specifiers inside `packages/*/src/**`.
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

interface ExportDigest {
  readonly sha256: string;
  readonly bytes: number;
}

interface NodeE02ReferenceDigests {
  readonly stepAp214: ExportDigest;
  readonly stepAp242: ExportDigest;
  readonly svg: ExportDigest;
  readonly dxf: ExportDigest;
}

interface KernelExports {
  readonly createOcctWasmKernel: () => Promise<{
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
    exportStep(options?: { readonly schema?: 'AP214' | 'AP242' }): string;
    dispose(disposeKernel?: boolean): void;
  };
}

type Point2DLike = readonly [number, number];

interface LeatherPattern2DLike {
  readonly cutContour: readonly Point2DLike[];
  readonly netContour: readonly Point2DLike[];
  readonly cutHoles: readonly (readonly Point2DLike[])[];
  readonly stitchLines: readonly {
    readonly stitchLine: {
      readonly holes: readonly {
        readonly position: Point2DLike;
        readonly contour2D: readonly Point2DLike[];
      }[];
    };
  }[];
  readonly skivingZones: readonly {
    readonly zonePolygons?: readonly (readonly Point2DLike[])[] | undefined;
    readonly creaseSegments?: readonly {
      readonly start: Point2DLike;
      readonly end: Point2DLike;
    }[] | undefined;
  }[];
  readonly hardwareMarkers: readonly {
    readonly position: Point2DLike;
    readonly cutContours?: readonly (readonly Point2DLike[])[] | undefined;
    readonly clearanceContours?: readonly (readonly Point2DLike[])[] | undefined;
  }[];
  readonly alignmentNotches: readonly {
    readonly position: Point2DLike;
  }[];
  readonly foldCreases?: readonly {
    readonly start: Point2DLike;
    readonly end: Point2DLike;
  }[] | undefined;
}

interface LeatherExports {
  readonly buildWalletPatterns: (options: { readonly style: 'bifold-turned' }) => {
    readonly panels: readonly LeatherPattern2DLike[];
  };
  readonly leatherPatternToExport2DDocument: (
    patterns: readonly LeatherPattern2DLike[],
    options: { readonly name: string; readonly precisionProfile: 'leather' },
  ) => unknown;
}

interface InterchangeExports {
  readonly DEFAULT_KERF_PRESETS: readonly {
    readonly id: string;
    readonly kerfWidthMm: number;
  }[];
  readonly exportToSvg: (
    doc: unknown,
    options: {
      readonly palette: string;
      readonly kerf?: { readonly kerfWidthMm: number; readonly joinMode: 'round' } | undefined;
    },
  ) => { readonly content: string };
  readonly exportToDxf: (
    doc: unknown,
    options: {
      readonly version: 'AC1015';
      readonly kerf?: { readonly kerfWidthMm: number; readonly joinMode: 'round' } | undefined;
    },
  ) => { readonly content: string };
  readonly auditDxf: (content: string) => {
    readonly ok: boolean;
    readonly errors: readonly string[];
  };
}

interface CliOptions {
  readonly outPath: string | null;
  readonly port: number;
  readonly json: boolean;
  readonly noWrite: boolean;
}

interface ManagedServer {
  readonly stop: () => Promise<void>;
}

function logInfo(message: string, jsonMode: boolean): void {
  const line = `[sjcad e02-determinism] ${message}\n`;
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

function digestBuffer(buf: Buffer): ExportDigest {
  return {
    sha256: createHash('sha256').update(buf).digest('hex'),
    bytes: buf.byteLength,
  };
}

function digestsEqual(a: ExportDigest, b: ExportDigest): boolean {
  return a.sha256 === b.sha256 && a.bytes === b.bytes && a.bytes > 0;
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

function resolveCurrentPlatform(): DeterminismPlatform {
  const rawPlatform = os.platform();
  if (rawPlatform === 'darwin' || rawPlatform === 'win32') {
    return rawPlatform;
  }
  return 'linux';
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
  if (os.platform() === 'linux' && existsSync('/usr/bin/chromium')) {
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
      // Server still starting.
    }
    await sleep(150);
  }
  throw new Error(`Timed out waiting for HTTP server at ${url}`);
}

async function startVitePreview(port: number, jsonMode: boolean): Promise<ManagedServer> {
  const viteBin = resolveViteBin();
  const readyUrl = `http://127.0.0.1:${String(port)}/`;
  const child: ChildProcess = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    {
      cwd: APP_DIR,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: process.env,
    },
  );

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

/**
 * Exact mirror of `cad.worker.ts:offsetPatternsForPreview` so the Node reference
 * builds the byte-identical default 2D wallet `Export2DDocument` used by Tier-1 Export.
 */
function offsetPatternsForPreview(
  patterns: readonly LeatherPattern2DLike[],
): readonly LeatherPattern2DLike[] {
  if (patterns.length <= 1) {
    return patterns;
  }
  const shifted: LeatherPattern2DLike[] = [];
  let cursorY = 0;
  for (const p of patterns) {
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const [x, y] of p.cutContour) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const dx = -minX;
    const dy = cursorY - minY;
    const shiftPt = (pt: Point2DLike): Point2DLike => [pt[0] + dx, pt[1] + dy];
    shifted.push({
      ...p,
      netContour: p.netContour.map(shiftPt),
      cutContour: p.cutContour.map(shiftPt),
      cutHoles: p.cutHoles.map((hole) => hole.map(shiftPt)),
      stitchLines: p.stitchLines.map((sl) => ({
        ...sl,
        stitchLine: {
          ...sl.stitchLine,
          holes: sl.stitchLine.holes.map((h) => ({
            ...h,
            position: shiftPt(h.position),
            contour2D: h.contour2D.map(shiftPt),
          })),
        },
      })),
      skivingZones: p.skivingZones.map((z) => ({
        ...z,
        zonePolygons: z.zonePolygons?.map((poly) => poly.map(shiftPt)),
        ...(z.creaseSegments !== undefined
          ? {
              creaseSegments: z.creaseSegments.map((seg) => ({
                ...seg,
                start: shiftPt(seg.start),
                end: shiftPt(seg.end),
              })),
            }
          : {}),
      })),
      hardwareMarkers: p.hardwareMarkers.map((hw) => ({
        ...hw,
        position: shiftPt(hw.position),
        cutContours: hw.cutContours?.map((c) => c.map(shiftPt)),
        clearanceContours: hw.clearanceContours?.map((c) => c.map(shiftPt)),
      })),
      alignmentNotches: p.alignmentNotches.map((n) => ({
        ...n,
        position: shiftPt(n.position),
      })),
      foldCreases: p.foldCreases?.map((fc) => ({
        ...fc,
        start: shiftPt(fc.start),
        end: shiftPt(fc.end),
      })),
    });
    cursorY += Math.max(10, maxY - minY) + 12;
  }
  return shifted;
}

async function computeNodeE02Reference(): Promise<NodeE02ReferenceDigests> {
  const kernelEntryUrl = pathToFileURL(path.join(REPO_ROOT, 'packages/kernel/src/index.ts')).href;
  const leatherEntryUrl = pathToFileURL(path.join(REPO_ROOT, 'packages/leather/src/index.ts')).href;
  const interchangeEntryUrl = pathToFileURL(
    path.join(REPO_ROOT, 'packages/interchange/src/index.ts'),
  ).href;

  const { createOcctWasmKernel, DocumentSession } = (await import(
    kernelEntryUrl
  )) as unknown as KernelExports;
  const { buildWalletPatterns, leatherPatternToExport2DDocument } = (await import(
    leatherEntryUrl
  )) as unknown as LeatherExports;
  const { DEFAULT_KERF_PRESETS, exportToSvg, exportToDxf, auditDxf } = (await import(
    interchangeEntryUrl
  )) as unknown as InterchangeExports;

  const kernel = await createOcctWasmKernel();
  let stepAp214Buf = Buffer.alloc(0);
  let stepAp242Buf = Buffer.alloc(0);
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
      stepAp214Buf = Buffer.from(session.exportStep({ schema: 'AP214' }), 'utf8');
      stepAp242Buf = Buffer.from(session.exportStep({ schema: 'AP242' }), 'utf8');
    } finally {
      session.dispose(false);
    }
  } finally {
    nodeLeaks = kernel.getActiveShapeCount() + kernel.getWasmShapeCount();
    kernel.dispose();
  }

  if (nodeLeaks !== 0) {
    throw new Error(`E-02 Node kernel reference leaked ${String(nodeLeaks)} shape handles (P-13 != 0)`);
  }

  const wallet = buildWalletPatterns({ style: 'bifold-turned' });
  const shifted = offsetPatternsForPreview(wallet.panels);
  const doc2d = leatherPatternToExport2DDocument(shifted, {
    name: 'default-wallet-bifold',
    precisionProfile: 'leather',
  });
  const kerfPreset = DEFAULT_KERF_PRESETS.find((k) => k.id === E02_KERF_PRESET_ID);
  const kerfWidthMm = kerfPreset?.kerfWidthMm ?? 0;

  const svgRes = exportToSvg(doc2d, {
    palette: E02_SVG_PALETTE,
    ...(kerfWidthMm > 0 ? { kerf: { kerfWidthMm, joinMode: 'round' as const } } : {}),
  });
  const dxfRes = exportToDxf(doc2d, {
    version: E02_DXF_VERSION,
    ...(kerfWidthMm > 0 ? { kerf: { kerfWidthMm, joinMode: 'round' as const } } : {}),
  });
  const dxfAudit = auditDxf(dxfRes.content);
  if (!dxfAudit.ok) {
    throw new Error(`E-02 Node DXF reference failed auditDxf: ${dxfAudit.errors.join('; ')}`);
  }

  return {
    stepAp214: digestBuffer(stepAp214Buf),
    stepAp242: digestBuffer(stepAp242Buf),
    svg: digestBuffer(Buffer.from(svgRes.content, 'utf8')),
    dxf: digestBuffer(Buffer.from(dxfRes.content, 'utf8')),
  };
}

/**
 * Read a Playwright download strictly as raw bytes (`Buffer`) with zero UTF-8 string
 * decoding or CRLF/LF normalization so cross-OS SHA-256 digests reflect true file bytes.
 */
async function readDownloadBuffer(download: Download): Promise<Buffer> {
  const filePath = await download.path();
  if (filePath === null) {
    throw new Error(`Download "${download.suggestedFilename()}" did not produce a file path`);
  }
  return readFileSync(filePath);
}

async function waitForAppReady(page: Page, timeoutMs = 30_000): Promise<void> {
  await page
    .locator('[data-testid="status-badge"][data-status="ready"]')
    .waitFor({ state: 'visible', timeout: timeoutMs });
}

async function detectBrowserName(page: Page, browser: Browser | null): Promise<string> {
  const userAgent = await page.evaluate(() => navigator.userAgent);
  const version = browser?.version() ?? '';
  const chromeMatch = /Chrome\/([0-9.]+)/.exec(userAgent);
  if (chromeMatch?.[1] !== undefined) {
    return `Chromium ${chromeMatch[1]}`;
  }
  if (version.length > 0) {
    return `Chromium ${version}`;
  }
  return userAgent;
}

export interface MeasureE02Options {
  readonly appUrl: string;
  readonly browserName: string;
  readonly outPath?: string | null | undefined;
  readonly noWrite?: boolean | undefined;
  readonly jsonMode?: boolean | undefined;
}

/**
 * Execute the full Wave 11 schema `1.1.0` `E-02` Chromium Worker + headless Node
 * determinism check (`3` independent runs per format across `STEP AP214`, `STEP AP242`,
 * `SVG` 1:1 mm LightBurn, and `DXF` `AC1015`) on an already-open Playwright `Page`.
 */
export async function measureE02DeterminismOnPage(
  page: Page,
  options: MeasureE02Options,
): Promise<CrossOsDeterminismArtifact> {
  const jsonMode = options.jsonMode === true;
  const noWrite = options.noWrite === true;

  await page.goto(`${options.appUrl}/`, { waitUntil: 'load' });
  await waitForAppReady(page);
  await page.getByTestId('ribbon-tab-export').click();

  const exportStepThree = async (schema: 'AP214' | 'AP242'): Promise<readonly ExportDigest[]> => {
    await page.getByTestId('export-schema-select').selectOption(schema);
    const digests: ExportDigest[] = [];
    for (let i = 0; i < RUNS_PER_FORMAT; i += 1) {
      const dlPromise = page.waitForEvent('download');
      await page.getByTestId('export-step-btn').click();
      const dl = await dlPromise;
      await page
        .locator('[data-testid="step-status"][data-step-valid="true"]')
        .waitFor({ state: 'visible', timeout: 15_000 });
      const buf = await readDownloadBuffer(dl);
      const header = buf.subarray(0, 64).toString('ascii').trimStart();
      if (!header.startsWith('ISO-10303-21;')) {
        throw new Error(`E-02 Chromium STEP ${schema} run ${String(i)} returned invalid STEP header`);
      }
      digests.push(digestBuffer(buf));
    }
    return digests;
  };

  const browserAp214 = await exportStepThree('AP214');
  const browserAp242 = await exportStepThree('AP242');

  // Open Tier-1 Production Export drawer for 1:1 mm SVG and AC1015 DXF determinism exports.
  await page.getByTestId('inspect-open-export2d-btn').click();
  await page.getByTestId('studio-drawer').waitFor({ state: 'visible', timeout: 15_000 });

  // Wait for worker-populated kerf preset options before selecting deterministic options.
  await page
    .locator(`[data-testid="tier1-kerf-preset"] option[value="${E02_KERF_PRESET_ID}"]`)
    .waitFor({ state: 'attached', timeout: 15_000 });
  await page.getByTestId('tier1-svg-palette').selectOption(E02_SVG_PALETTE);
  await page.getByTestId('tier1-kerf-preset').selectOption(E02_KERF_PRESET_ID);
  await page.getByTestId('tier1-dxf-version').selectOption(E02_DXF_VERSION);

  const browserSvg: ExportDigest[] = [];
  for (let i = 0; i < RUNS_PER_FORMAT; i += 1) {
    const dlPromise = page.waitForEvent('download');
    await page.getByTestId('tier1-export-svg-btn').click();
    const dl = await dlPromise;
    await page
      .locator('[data-testid="tier1-svg-status"][data-state="valid"]')
      .waitFor({ state: 'visible', timeout: 15_000 });
    const buf = await readDownloadBuffer(dl);
    const preview = buf.subarray(0, 512).toString('utf8');
    if (!preview.includes('<svg') || !preview.includes('mm')) {
      throw new Error(`E-02 Chromium SVG run ${String(i)} returned invalid 1:1 mm SVG payload`);
    }
    browserSvg.push(digestBuffer(buf));
  }

  const browserDxf: ExportDigest[] = [];
  for (let i = 0; i < RUNS_PER_FORMAT; i += 1) {
    const dlPromise = page.waitForEvent('download');
    await page.getByTestId('tier1-export-dxf-btn').click();
    const dl = await dlPromise;
    await page
      .locator('[data-testid="tier1-dxf-status"][data-state="valid"]')
      .waitFor({ state: 'visible', timeout: 15_000 });
    const statusText = (await page.getByTestId('tier1-dxf-status').textContent()) ?? '';
    if (!statusText.includes('auditDxf PASS')) {
      throw new Error(`E-02 Chromium DXF run ${String(i)} failed auditDxf (${statusText})`);
    }
    const buf = await readDownloadBuffer(dl);
    const preview = buf.subarray(0, 256).toString('ascii');
    if (!preview.includes('AC1015')) {
      throw new Error(`E-02 Chromium DXF run ${String(i)} missing AC1015 version header`);
    }
    browserDxf.push(digestBuffer(buf));
  }

  const allRunsIdentical = (runs: readonly ExportDigest[]): boolean =>
    runs.length === RUNS_PER_FORMAT && runs.every((r) => digestsEqual(r, runs[0]!));

  const chromiumRunsIdentical =
    allRunsIdentical(browserAp214) &&
    allRunsIdentical(browserAp242) &&
    allRunsIdentical(browserSvg) &&
    allRunsIdentical(browserDxf);

  const nodeRef = await computeNodeE02Reference();
  const matchesNodeKernel =
    digestsEqual(browserAp214[0]!, nodeRef.stepAp214) &&
    digestsEqual(browserAp242[0]!, nodeRef.stepAp242) &&
    digestsEqual(browserSvg[0]!, nodeRef.svg) &&
    digestsEqual(browserDxf[0]!, nodeRef.dxf);

  const platform = resolveCurrentPlatform();
  const commit = getShortCommitSha();
  const artifact: CrossOsDeterminismArtifact = {
    schemaVersion: '1.1.0',
    platform,
    os: `${os.type()} ${os.release()} (${os.platform()} ${os.arch()})`,
    browser: options.browserName,
    nodeVersion: process.version,
    commit,
    generatedAtIso: new Date().toISOString(),
    fixtureId: E02_FIXTURE_ID,
    stepAp214Sha256: browserAp214[0]!.sha256,
    stepAp242Sha256: browserAp242[0]!.sha256,
    stepAp214Bytes: browserAp214[0]!.bytes,
    stepAp242Bytes: browserAp242[0]!.bytes,
    svgSha256: browserSvg[0]!.sha256,
    svgBytes: browserSvg[0]!.bytes,
    dxfSha256: browserDxf[0]!.sha256,
    dxfBytes: browserDxf[0]!.bytes,
    chromiumRunsIdentical,
    matchesNodeKernel,
  };

  if (!noWrite) {
    const outFile =
      options.outPath !== undefined && options.outPath !== null && options.outPath.length > 0
        ? path.resolve(process.cwd(), options.outPath)
        : path.join(REPO_ROOT, 'docs', 'benchmarks', 'cross-os', `e02-determinism-${platform}-${commit}.json`);
    mkdirSync(path.dirname(outFile), { recursive: true });
    writeFileSync(outFile, `${JSON.stringify(artifact, null, 2)}\n`, 'utf8');
    logInfo(
      `E-02 schema 1.1.0 artifact written: ${outFile} (3x identical=${String(chromiumRunsIdentical)}, matchesNode=${String(matchesNodeKernel)}, AP214=${artifact.stepAp214Sha256.slice(0, 12)}/${String(artifact.stepAp214Bytes)}B, AP242=${artifact.stepAp242Sha256.slice(0, 12)}/${String(artifact.stepAp242Bytes)}B, SVG=${String(artifact.svgSha256).slice(0, 12)}/${String(artifact.svgBytes)}B, DXF=${String(artifact.dxfSha256).slice(0, 12)}/${String(artifact.dxfBytes)}B)`,
      jsonMode,
    );
  } else {
    logInfo(
      `E-02 (--no-write): 3x identical=${String(chromiumRunsIdentical)}, matchesNode=${String(matchesNodeKernel)}, AP214=${artifact.stepAp214Sha256.slice(0, 12)}, SVG=${String(artifact.svgSha256).slice(0, 12)}, DXF=${String(artifact.dxfSha256).slice(0, 12)}`,
      jsonMode,
    );
  }

  return artifact;
}

export interface StandaloneE02RunOptions {
  readonly outPath?: string | null | undefined;
  readonly port?: number | undefined;
  readonly noWrite?: boolean | undefined;
  readonly jsonMode?: boolean | undefined;
}

/**
 * Launch a standalone `vite preview` server + headless SwiftShader Chromium instance,
 * execute `measureE02DeterminismOnPage`, and tear down all resources cleanly.
 */
export async function runStandaloneE02Emitter(
  options: StandaloneE02RunOptions = {},
): Promise<CrossOsDeterminismArtifact> {
  const distIndex = path.join(APP_DIR, 'dist', 'index.html');
  if (!existsSync(distIndex)) {
    throw new Error(
      `Production bundle missing at ${distIndex}. Run "npm run build" before emit-e02-determinism.`,
    );
  }

  const port = options.port ?? DEFAULT_PORT;
  const appUrl = `http://127.0.0.1:${String(port)}`;
  const jsonMode = options.jsonMode === true;

  let server: ManagedServer | null = null;
  let browser: Browser | null = null;

  try {
    server = await startVitePreview(port, jsonMode);

    const executablePath = resolveChromiumExecutable();
    const env: Record<string, string> = {};
    for (const [key, val] of Object.entries(process.env)) {
      if (val !== undefined) {
        env[key] = val;
      }
    }
    if (os.platform() === 'linux') {
      env['XDG_CONFIG_HOME'] = path.join(os.tmpdir(), 'sjcad-e02-playwright-config');
      env['XDG_CACHE_HOME'] = path.join(os.tmpdir(), 'sjcad-e02-playwright-cache');
    }

    browser = await chromium.launch({
      headless: true,
      ...(executablePath !== undefined ? { executablePath } : {}),
      args: [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-webgl',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
      ],
      env,
    });

    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      acceptDownloads: true,
    });
    try {
      const page = await context.newPage();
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

      await page.goto(`${appUrl}/`, { waitUntil: 'load' });
      await waitForAppReady(page);
      const browserName = await detectBrowserName(page, browser);

      const artifact = await measureE02DeterminismOnPage(page, {
        appUrl,
        browserName,
        outPath: options.outPath,
        noWrite: options.noWrite,
        jsonMode,
      });

      if (consoleErrors.length > 0 || pageErrors.length > 0) {
        throw new Error(
          `E-02 Chromium emitted runtime errors (console=${String(consoleErrors.length)}, page=${String(pageErrors.length)}): ${[...consoleErrors, ...pageErrors].join(' | ')}`,
        );
      }

      return artifact;
    } finally {
      await context.close();
    }
  } finally {
    if (browser !== null) {
      await browser.close();
    }
    if (server !== null) {
      await server.stop();
    }
  }
}

function parseCliArgs(argv: readonly string[]): CliOptions {
  let outPath: string | null = null;
  let port = DEFAULT_PORT;
  let json = false;
  let noWrite = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] ?? '';
    if (arg === '--json') {
      json = true;
    } else if (arg === '--no-write') {
      noWrite = true;
    } else if (arg.startsWith('--out=')) {
      outPath = arg.slice('--out='.length).trim() || null;
    } else if (arg === '--out' && i + 1 < argv.length) {
      i += 1;
      outPath = (argv[i] ?? '').trim() || null;
    } else if (arg.startsWith('--port=')) {
      const parsed = Number.parseInt(arg.slice('--port='.length), 10);
      if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 65535) {
        throw new RangeError(`Invalid --port value: ${arg}`);
      }
      port = parsed;
    } else if (arg === '--help' || arg === '-h') {
      process.stdout.write(
        'Usage: node packages/app/perf/emit-e02-determinism.ts [--out=<path>] [--port=<num>] [--json] [--no-write]\n',
      );
      process.exit(0);
    }
  }

  return { outPath, port, json, noWrite };
}

async function main(): Promise<void> {
  const cli = parseCliArgs(process.argv.slice(2));
  const artifact = await runStandaloneE02Emitter({
    outPath: cli.outPath,
    port: cli.port,
    noWrite: cli.noWrite,
    jsonMode: cli.json,
  });

  if (cli.json) {
    process.stdout.write(`${JSON.stringify(artifact, null, 2)}\n`);
  }

  if (!artifact.chromiumRunsIdentical || !artifact.matchesNodeKernel) {
    const reason = [
      !artifact.chromiumRunsIdentical ? 'chromiumRunsIdentical=false' : null,
      !artifact.matchesNodeKernel ? 'matchesNodeKernel=false' : null,
    ]
      .filter((x): x is string => x !== null)
      .join(', ');
    process.stderr.write(`[sjcad e02-determinism] FAIL: ${reason}\n`);
    process.exitCode = 1;
  }
}

const invokedPath = process.argv[1] !== undefined ? path.resolve(process.argv[1]) : '';
if (invokedPath === path.resolve(THIS_FILE)) {
  await main();
}
