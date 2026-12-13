import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import {
  applyHeadedWindowBounds,
  buildHeadedChromiumEnv,
  buildHeadedChromiumLaunchArgs,
  resolveHeadedWindowPlacement,
  type HeadedWindowPlacement,
} from './window-placement.ts';

export const HANDSON_VIEWPORT = { width: 1280, height: 720 } as const;
export const HANDSON_DEVICE_SCALE_FACTOR = 1;
export const PIXEL_THRESHOLD = 0.15;
export const MAX_DIFF_PIXEL_RATIO = 0.005;
export const DEFAULT_SLOWMO_MS = 250;
export const SMOOTH_MOVE_STEPS = 12;
export const PREVIEW_HOST = '127.0.0.1';
export const PREVIEW_PORT = 4173;
export const PREVIEW_URL = `http://${PREVIEW_HOST}:${String(PREVIEW_PORT)}`;

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
export const APP_DIR = resolve(__dirname, '..');
export const REPO_ROOT = resolve(APP_DIR, '..', '..');
export const SCRIPTS_DIR = join(__dirname, 'scripts');
export const ARTIFACTS_DIR = join(APP_DIR, 'handson-artifacts');
export const GOLDENS_DIR = join(REPO_ROOT, 'docs', 'handson', 'goldens');

export type StepStatus = 'PASS' | 'FAIL' | 'NEW' | 'PROVED_FAIL' | 'BLOCKED';

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export interface StepDefinition {
  readonly id: string;
  readonly title: string;
  readonly actionSummary: string;
  readonly expectedView: string;
  readonly run: () => Promise<string | void>;
}

export interface StepResult {
  readonly scriptId: string;
  readonly stepId: string;
  readonly title: string;
  readonly actionSummary: string;
  readonly expectedView: string;
  readonly observedState: string;
  readonly status: StepStatus;
  readonly diffPixels: number;
  readonly totalPixels: number;
  readonly diffRatio: number;
  readonly consoleErrors: readonly string[];
  readonly pageErrors: readonly string[];
  readonly webglStatus: string;
  readonly artifactPath: string;
  readonly goldenPath: string;
  readonly diffPath: string | null;
  readonly durationMs: number;
  readonly note: string;
}

export interface ScriptRunResult {
  readonly scriptId: string;
  readonly title: string;
  readonly specPath: string;
  readonly steps: readonly StepResult[];
  readonly tracePath: string | null;
  readonly videoPath: string | null;
  readonly durationMs: number;
}

export interface HandsOnStepContext {
  readonly page: Page;
  readonly scriptId: string;
  readonly proveFailure: boolean;
  step(definition: StepDefinition): Promise<StepResult>;
}

export interface HandsOnScript {
  readonly id: string;
  readonly title: string;
  readonly specPath: string;
  run(ctx: HandsOnStepContext): Promise<void>;
}

export interface HandsOnProveFailureProof {
  readonly commit: string;
  readonly verifiedAtIso: string;
  readonly scriptIds: readonly string[];
  readonly provedFailCount: number;
  readonly totalSteps: number;
}

export interface HandsOnSummaryV1 {
  readonly schemaVersion: '1.0.0';
  readonly generatedAtIso: string;
  readonly commit: string;
  readonly hostClass: 'desktop' | 'ci';
  readonly status: 'PASS' | 'FAIL' | 'PROVED_FAIL' | 'BLOCKED';
  readonly reason?: string | undefined;
  readonly mode: 'normal' | 'prove-failure' | 'blocked';
  readonly threshold: number;
  readonly maxDiffPixelRatio: number;
  readonly slowMoMs: number;
  readonly scriptsDiscovered: number;
  readonly scriptsExecuted: number;
  readonly zeroHookGuardPassed: boolean;
  readonly zeroHookViolations: number;
  readonly totalSteps: number;
  readonly passCount: number;
  readonly provedFailCount: number;
  readonly newCount: number;
  readonly failCount: number;
  readonly consoleErrorCount: number;
  readonly pageErrorCount: number;
  readonly webglErrorCount: number;
  readonly maxObservedDiffRatio: number;
  readonly proveFailureProof?: HandsOnProveFailureProof | undefined;
  readonly runs: readonly ScriptRunResult[];
}

interface CliOptions {
  readonly proveFailure: boolean;
  readonly fast: boolean;
  readonly trace: boolean;
  readonly video: boolean;
  readonly scriptFilters: readonly string[];
  readonly reportOut: string | null;
  readonly jsonOut: string | null;
}

interface PixelComparison {
  readonly diffPixels: number;
  readonly totalPixels: number;
  readonly diffRatio: number;
  readonly passed: boolean;
  readonly diffPng: Buffer;
  readonly dimensionMismatch: boolean;
}

const FORBIDDEN_SCRIPT_PATTERNS: readonly { readonly name: string; readonly regex: RegExp }[] = [
  { name: 'window.__ test hook', regex: /\bwindow\.__/ },
  { name: 'globalThis.__ test hook', regex: /\bglobalThis\.__/ },
  { name: '__sjcad test hook', regex: /\b__sjcad\w*/ },
  { name: 'synthetic Worker postMessage RPC bypass', regex: /\bpostMessage\s*\(/ },
  { name: 'synthetic DOM dispatchEvent bypass', regex: /\bdispatchEvent\s*\(/ },
  { name: 'OS-level input synthesis tool (ADR 009 §4 non-goal)', regex: /\b(ydotool|wtype)\b/ },
];

export function assertNoForbiddenHooks(scriptsDir: string = SCRIPTS_DIR): readonly string[] {
  if (!existsSync(scriptsDir)) {
    return [];
  }
  const files = readdirSync(scriptsDir)
    .filter((f) => f.endsWith('.handson.ts'))
    .sort();

  const violations: string[] = [];
  for (const file of files) {
    const fullPath = join(scriptsDir, file);
    const content = readFileSync(fullPath, 'utf8');
    const lines = content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i] ?? '';
      for (const pattern of FORBIDDEN_SCRIPT_PATTERNS) {
        if (pattern.regex.test(line)) {
          violations.push(
            `${relative(REPO_ROOT, fullPath)}:${String(i + 1)} — forbidden ${pattern.name}: ${line.trim()}`,
          );
        }
      }
    }
  }

  if (violations.length > 0) {
    throw new Error(
      `Hands-on static zero-hook guard FAILED (${String(violations.length)} violation(s)):\n${violations.map((v) => `  - ${v}`).join('\n')}`,
    );
  }

  return files;
}

function isLocator(target: Locator | Point2D): target is Locator {
  return typeof (target as Locator).boundingBox === 'function';
}

export async function resolvePoint(target: Locator | Point2D): Promise<Point2D> {
  if (!isLocator(target)) {
    return target;
  }
  await target.waitFor({ state: 'visible', timeout: 15_000 });
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (box === null) {
    throw new Error('smoothMove target has no visible bounding box');
  }
  return {
    x: box.x + box.width * 0.5,
    y: box.y + box.height * 0.5,
  };
}

export async function smoothMove(
  page: Page,
  target: Locator | Point2D,
  steps: number = SMOOTH_MOVE_STEPS,
): Promise<Point2D> {
  const pt = await resolvePoint(target);
  await page.mouse.move(pt.x, pt.y, { steps });
  return pt;
}

export async function smoothMoveAndClick(
  page: Page,
  target: Locator | Point2D,
  options?: {
    readonly steps?: number;
    readonly button?: 'left' | 'right' | 'middle';
    readonly delay?: number;
  },
): Promise<Point2D> {
  const pt = await smoothMove(page, target, options?.steps ?? SMOOTH_MOVE_STEPS);
  await page.mouse.click(pt.x, pt.y, {
    button: options?.button ?? 'left',
    delay: options?.delay ?? 35,
  });
  return pt;
}

export async function smoothDoubleClick(
  page: Page,
  target: Locator | Point2D,
  steps: number = SMOOTH_MOVE_STEPS,
): Promise<Point2D> {
  const pt = await smoothMove(page, target, steps);
  await page.mouse.dblclick(pt.x, pt.y, { delay: 35 });
  return pt;
}

export async function smoothDrag(
  page: Page,
  from: Locator | Point2D,
  to: Locator | Point2D,
  steps: number = SMOOTH_MOVE_STEPS,
): Promise<{ readonly start: Point2D; readonly end: Point2D }> {
  const start = await smoothMove(page, from, steps);
  await page.mouse.down();
  const end = await resolvePoint(to);
  await page.mouse.move(end.x, end.y, { steps });
  await page.mouse.up();
  return { start, end };
}

export async function typeIntoInput(
  page: Page,
  locator: Locator,
  text: string,
  options?: { readonly pressEnter?: boolean },
): Promise<void> {
  await smoothMoveAndClick(page, locator);
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Backspace');
  await page.keyboard.type(text, { delay: 25 });
  if (options?.pressEnter === true) {
    await page.keyboard.press('Enter');
  }
}

export async function selectDropdownOption(
  page: Page,
  locator: Locator,
  value: string,
): Promise<void> {
  await smoothMove(page, locator);
  await locator.selectOption(value);
}

export async function waitForAppReady(page: Page, timeoutMs: number = 30_000): Promise<void> {
  await page
    .locator('[data-testid="status-badge"][data-status="ready"]')
    .waitFor({ state: 'visible', timeout: timeoutMs });
}

export async function waitForCondition(
  check: () => Promise<boolean>,
  description: string,
  timeoutMs: number = 15_000,
  intervalMs: number = 100,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await check()) {
      return;
    }
    await sleep(intervalMs);
  }
  throw new Error(`Timed out after ${String(timeoutMs)} ms waiting for: ${description}`);
}

export function comparePngBuffers(expectedBuf: Buffer, actualBuf: Buffer): PixelComparison {
  const expected = PNG.sync.read(expectedBuf);
  const actual = PNG.sync.read(actualBuf);
  const totalPixels = expected.width * expected.height;

  if (expected.width !== actual.width || expected.height !== actual.height) {
    const diff = new PNG({ width: actual.width, height: actual.height });
    return {
      diffPixels: Math.max(totalPixels, actual.width * actual.height),
      totalPixels: Math.max(totalPixels, actual.width * actual.height),
      diffRatio: 1,
      passed: false,
      diffPng: PNG.sync.write(diff),
      dimensionMismatch: true,
    };
  }

  const diff = new PNG({ width: expected.width, height: expected.height });
  const diffPixels = pixelmatch(
    expected.data,
    actual.data,
    diff.data,
    expected.width,
    expected.height,
    {
      threshold: PIXEL_THRESHOLD,
      includeAA: false,
    },
  );
  const diffRatio = totalPixels > 0 ? diffPixels / totalPixels : 0;

  return {
    diffPixels,
    totalPixels,
    diffRatio,
    passed: diffRatio <= MAX_DIFF_PIXEL_RATIO,
    diffPng: PNG.sync.write(diff),
    dimensionMismatch: false,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolvePromise) => {
    setTimeout(resolvePromise, ms);
  });
}

function parseNonNegativeInt(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim().length === 0) {
    return fallback;
  }
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return fallback;
  }
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : fallback;
}

function parseCliArgs(argv: readonly string[]): CliOptions {
  let proveFailure = false;
  let fast = false;
  let trace = false;
  let video = false;
  let reportOut: string | null = null;
  let jsonOut: string | null = null;
  const scriptFilters: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] ?? '';
    if (arg === '--prove-failure') {
      proveFailure = true;
    } else if (arg === '--fast') {
      fast = true;
    } else if (arg === '--trace') {
      trace = true;
    } else if (arg === '--video') {
      video = true;
    } else if (arg.startsWith('--script=')) {
      const raw = arg.slice('--script='.length);
      for (const item of raw.split(',')) {
        const trimmed = item.trim();
        if (trimmed.length > 0) {
          scriptFilters.push(trimmed);
        }
      }
    } else if (arg === '--script' && i + 1 < argv.length) {
      i++;
      const raw = argv[i] ?? '';
      for (const item of raw.split(',')) {
        const trimmed = item.trim();
        if (trimmed.length > 0) {
          scriptFilters.push(trimmed);
        }
      }
    } else if (arg.startsWith('--report-out=')) {
      reportOut = arg.slice('--report-out='.length).trim() || null;
    } else if (arg === '--report-out' && i + 1 < argv.length) {
      i++;
      reportOut = (argv[i] ?? '').trim() || null;
    } else if (arg.startsWith('--json-out=')) {
      jsonOut = arg.slice('--json-out='.length).trim() || null;
    } else if (arg === '--json-out' && i + 1 < argv.length) {
      i++;
      jsonOut = (argv[i] ?? '').trim() || null;
    }
  }

  return { proveFailure, fast, trace, video, scriptFilters, reportOut, jsonOut };
}

function hasDesktopDisplay(): boolean {
  const wayland = process.env['WAYLAND_DISPLAY'];
  const x11 = process.env['DISPLAY'];
  return (wayland !== undefined && wayland.trim().length > 0) || (x11 !== undefined && x11.trim().length > 0);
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

function hasPlaywrightFfmpeg(): boolean {
  const cacheRoots: string[] = [];
  const customPath = process.env['PLAYWRIGHT_BROWSERS_PATH'];
  if (customPath !== undefined && customPath.trim().length > 0 && customPath !== '0') {
    cacheRoots.push(customPath.trim());
  }
  cacheRoots.push(join(homedir(), '.cache', 'ms-playwright'));

  for (const root of cacheRoots) {
    if (!existsSync(root)) {
      continue;
    }
    try {
      const entries = readdirSync(root);
      for (const entry of entries) {
        if (!entry.startsWith('ffmpeg-')) {
          continue;
        }
        const dir = join(root, entry);
        for (const binName of ['ffmpeg-linux', 'ffmpeg-linux64', 'ffmpeg-mac', 'ffmpeg.exe', 'ffmpeg']) {
          if (existsSync(join(dir, binName))) {
            return true;
          }
        }
      }
    } catch {
      // Ignore unreadable cache dirs.
    }
  }
  return false;
}

function resolveViteBin(): string {
  const candidate = join(REPO_ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  if (!existsSync(candidate)) {
    throw new Error(`Vite CLI not found at ${candidate}`);
  }
  return candidate;
}

async function runNodeCommand(args: readonly string[], cwd: string): Promise<void> {
  await new Promise<void>((resolvePromise, rejectPromise) => {
    const child = spawn(process.execPath, [...args], {
      cwd,
      stdio: 'inherit',
      env: process.env,
    });
    child.on('error', rejectPromise);
    child.on('exit', (code) => {
      if (code === 0) {
        resolvePromise();
      } else {
        rejectPromise(new Error(`Command failed (exit ${String(code)}): node ${args.join(' ')}`));
      }
    });
  });
}

async function waitForHttpReady(url: string, timeoutMs: number = 30_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        return;
      }
    } catch {
      // Server not listening yet.
    }
    await sleep(200);
  }
  throw new Error(`Timed out waiting for preview server at ${url}`);
}

async function startPreviewServer(): Promise<{ readonly child: ChildProcess | null; readonly stop: () => Promise<void> }> {
  const viteBin = resolveViteBin();
  const distIndex = join(APP_DIR, 'dist', 'index.html');
  if (!existsSync(distIndex)) {
    console.log('[handson] packages/app/dist/index.html missing — building production bundle first...');
    await runNodeCommand([viteBin, 'build'], APP_DIR);
  }

  const child = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', PREVIEW_HOST, '--port', String(PREVIEW_PORT), '--strictPort'],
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

  const earlyExit = new Promise<never>((_resolvePromise, rejectPromise) => {
    child.on('exit', (code, signal) => {
      rejectPromise(
        new Error(
          `vite preview exited prematurely (code=${String(code)}, signal=${String(signal)}): ${stderrBuf.trim()}`,
        ),
      );
    });
    child.on('error', rejectPromise);
  });

  await Promise.race([waitForHttpReady(PREVIEW_URL), earlyExit]);

  return {
    child,
    stop: async () => {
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
    },
  };
}

async function settleFrame(page: Page): Promise<void> {
  await waitForAppReady(page);
  await page.evaluate(
    () =>
      new Promise<void>((resolvePromise) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolvePromise());
        });
      }),
  );
  await sleep(150);
}

async function captureBlankDrawScreenshot(page: Page): Promise<Buffer> {
  await page.evaluate(() => {
    const selectors = ['[data-testid="viewport-canvas"]', '[data-testid="sketch-overlay"]'];
    for (const sel of selectors) {
      const node = document.querySelector(sel);
      if (node instanceof HTMLElement || node instanceof SVGElement) {
        node.dataset['handsonPrevVisibility'] = node.style.visibility;
        node.dataset['handsonPrevOpacity'] = node.style.opacity;
        node.style.visibility = 'hidden';
        node.style.opacity = '0';
      }
    }
    const viewportEl = document.querySelector('.viewport-stage, .viewport-container, main');
    if (viewportEl instanceof HTMLElement) {
      viewportEl.dataset['handsonPrevBg'] = viewportEl.style.backgroundColor;
      viewportEl.style.backgroundColor = '#000000';
    }
  });

  try {
    await page.evaluate(
      () =>
        new Promise<void>((resolvePromise) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => resolvePromise());
          });
        }),
    );
    return await page.screenshot({ type: 'png', animations: 'disabled' });
  } finally {
    await page.evaluate(() => {
      const selectors = ['[data-testid="viewport-canvas"]', '[data-testid="sketch-overlay"]'];
      for (const sel of selectors) {
        const node = document.querySelector(sel);
        if (node instanceof HTMLElement || node instanceof SVGElement) {
          node.style.visibility = node.dataset['handsonPrevVisibility'] ?? '';
          node.style.opacity = node.dataset['handsonPrevOpacity'] ?? '';
          delete node.dataset['handsonPrevVisibility'];
          delete node.dataset['handsonPrevOpacity'];
        }
      }
      const viewportEl = document.querySelector('.viewport-stage, .viewport-container, main');
      if (viewportEl instanceof HTMLElement) {
        viewportEl.style.backgroundColor = viewportEl.dataset['handsonPrevBg'] ?? '';
        delete viewportEl.dataset['handsonPrevBg'];
      }
    });
    await page.evaluate(
      () =>
        new Promise<void>((resolvePromise) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => resolvePromise());
          });
        }),
    );
  }
}

async function discoverScripts(filters: readonly string[]): Promise<readonly HandsOnScript[]> {
  const files = assertNoForbiddenHooks(SCRIPTS_DIR);
  const loaded: HandsOnScript[] = [];

  for (const file of files) {
    const fullPath = join(SCRIPTS_DIR, file);
    const mod = (await import(pathToFileURL(fullPath).href)) as {
      readonly handsonScript?: HandsOnScript;
    };
    if (mod.handsonScript === undefined) {
      throw new Error(`Script ${file} must export \`handsonScript: HandsOnScript\``);
    }
    if (
      filters.length === 0 ||
      filters.some((f) => mod.handsonScript!.id === f || mod.handsonScript!.id.startsWith(f))
    ) {
      loaded.push(mod.handsonScript);
    }
  }

  return loaded;
}

function formatRatioPercent(ratio: number): string {
  return `${(ratio * 100).toFixed(4)}%`;
}

function buildMarkdownReport(
  runs: readonly ScriptRunResult[],
  options: { readonly mode: 'normal' | 'prove-failure' | 'blocked'; readonly slowMoMs: number },
): string {
  const lines: string[] = [];
  const timestamp = new Date().toISOString();
  lines.push('# SJ Cad — Hands-On Visual Verification Run Summary');
  lines.push('');
  lines.push(`- **Timestamp (UTC):** \`${timestamp}\``);
  lines.push(`- **Mode:** \`${options.mode}\``);
  lines.push(`- **Viewport:** \`${String(HANDSON_VIEWPORT.width)}x${String(HANDSON_VIEWPORT.height)}\` (\`deviceScaleFactor: ${String(HANDSON_DEVICE_SCALE_FACTOR)}\`)`);
  lines.push(`- **Comparator Tolerance:** \`threshold: ${String(PIXEL_THRESHOLD)}\`, \`maxDiffPixelRatio: ${String(MAX_DIFF_PIXEL_RATIO)}\` (\`0.5%\`)`);
  lines.push(`- **SlowMo:** \`${String(options.slowMoMs)} ms\``);
  lines.push(`- **Static Zero-Hook Guard:** \`PASS\` (\`0\` \`window.__*\` hooks, \`0\` synthetic RPC bypasses)`);
  lines.push('');

  if (options.mode === 'blocked') {
    lines.push('## Status: `BLOCKED (ci host: no desktop display)`');
    lines.push('');
    lines.push('Neither `WAYLAND_DISPLAY` nor `DISPLAY` is set on this host. Per ADR `013` §6.7, headed desktop Chromium hands-on verification cannot run on a headless CI runner and exits honestly as `BLOCKED` without fabricating a pass.');
    lines.push('');
    return lines.join('\n');
  }

  for (const run of runs) {
    lines.push(`## Script \`${run.scriptId}\` — ${run.title}`);
    lines.push('');
    lines.push(`- **Spec:** \`${run.specPath}\``);
    lines.push(`- **Duration:** \`${(run.durationMs / 1000).toFixed(2)} s\``);
    if (run.tracePath !== null) {
      lines.push(`- **Trace:** \`${relative(REPO_ROOT, run.tracePath)}\``);
    }
    if (run.videoPath !== null) {
      lines.push(`- **Video:** \`${relative(REPO_ROOT, run.videoPath)}\``);
    }
    lines.push('');
    lines.push('| Step | Title | Status | Diff Ratio | Console/Page Errors | WebGL | Observed State |');
    lines.push('| :--- | :--- | :---: | :---: | :---: | :---: | :--- |');
    for (const s of run.steps) {
      const errCount = s.consoleErrors.length + s.pageErrors.length;
      lines.push(
        `| \`${s.stepId}\` | ${s.title} | \`${s.status}\` | \`${formatRatioPercent(s.diffRatio)}\` (${String(s.diffPixels)} px) | \`${String(errCount)}\` | \`${s.webglStatus}\` | ${s.observedState.replace(/\|/g, '\\|')} |`,
      );
    }
    lines.push('');
  }

  return lines.join('\n');
}

async function runSingleScript(
  browser: Browser,
  script: HandsOnScript,
  options: {
    readonly proveFailure: boolean;
    readonly trace: boolean;
    readonly enableVideo: boolean;
    readonly pauseMs: number;
    readonly windowPlacement: HeadedWindowPlacement | null;
  },
): Promise<ScriptRunResult> {
  const scriptStart = Date.now();
  const scriptArtifactDir = join(ARTIFACTS_DIR, script.id);
  mkdirSync(scriptArtifactDir, { recursive: true });

  const context: BrowserContext = await browser.newContext({
    viewport: { ...HANDSON_VIEWPORT },
    deviceScaleFactor: HANDSON_DEVICE_SCALE_FACTOR,
    ...(options.enableVideo
      ? {
          recordVideo: {
            dir: scriptArtifactDir,
            size: { ...HANDSON_VIEWPORT },
          },
        }
      : {}),
  });

  if (options.trace) {
    await context.tracing.start({ screenshots: true, snapshots: true });
  }

  const page = await context.newPage();
  await applyHeadedWindowBounds(page, options.windowPlacement);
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

  const stepResults: StepResult[] = [];
  let tracePath: string | null = null;
  let videoPath: string | null = null;

  try {
    await page.goto(PREVIEW_URL, { waitUntil: 'domcontentloaded' });
    await waitForAppReady(page);

    const ctx: HandsOnStepContext = {
      page,
      scriptId: script.id,
      proveFailure: options.proveFailure,
      step: async (definition: StepDefinition): Promise<StepResult> => {
        const stepStart = Date.now();
        const errStartConsole = consoleErrors.length;
        const errStartPage = pageErrors.length;

        console.log(`[${script.id}] ▶ ${definition.id}: ${definition.title}`);
        await page.evaluate(
          ([scriptId, stepId, title]) => {
            document.title = `SJ Cad Hands-On | ${scriptId} | ${stepId} — ${title}`;
          },
          [script.id, definition.id, definition.title] as const,
        );

        const observed = await definition.run();
        await settleFrame(page);

        if (options.pauseMs > 0) {
          await sleep(options.pauseMs);
        }

        const stepConsoleErrors = consoleErrors.slice(errStartConsole);
        const stepPageErrors = pageErrors.slice(errStartPage);
        const webglStatus =
          ((await page.getByTestId('webgl-status').textContent().catch(() => null)) ?? 'UNKNOWN').trim();
        const webglOk = webglStatus === 'OK (0)';

        const actualBuf = await page.screenshot({ type: 'png', animations: 'disabled' });
        const artifactPath = join(scriptArtifactDir, `${definition.id}.png`);
        writeFileSync(artifactPath, actualBuf);

        const goldenPath = join(GOLDENS_DIR, script.id, `${definition.id}.png`);
        const hasGolden = existsSync(goldenPath);

        let status: StepStatus;
        let diffPixels = 0;
        let totalPixels = HANDSON_VIEWPORT.width * HANDSON_VIEWPORT.height;
        let diffRatio = 0;
        let diffPath: string | null = null;
        let note = '';

        if (options.proveFailure) {
          const referenceBuf = hasGolden ? readFileSync(goldenPath) : actualBuf;
          const blankBuf = await captureBlankDrawScreenshot(page);
          writeFileSync(join(scriptArtifactDir, `${definition.id}.prove-failure-blank.png`), blankBuf);
          const cmp = comparePngBuffers(referenceBuf, blankBuf);
          diffPixels = cmp.diffPixels;
          totalPixels = cmp.totalPixels;
          diffRatio = cmp.diffRatio;
          diffPath = join(scriptArtifactDir, `${definition.id}.prove-failure-diff.png`);
          writeFileSync(diffPath, cmp.diffPng);

          if (!cmp.passed && cmp.diffRatio > MAX_DIFF_PIXEL_RATIO && stepConsoleErrors.length === 0 && stepPageErrors.length === 0 && webglOk) {
            status = 'PROVED_FAIL';
            note = `Blank-draw negative control caught (${formatRatioPercent(diffRatio)} > ${formatRatioPercent(MAX_DIFF_PIXEL_RATIO)})`;
          } else {
            status = 'FAIL';
            note = `Negative control FAILED to reject blank draw (diffRatio=${formatRatioPercent(diffRatio)}, webgl=${webglStatus})`;
          }
        } else if (!hasGolden) {
          status = 'NEW';
          note = 'Missing committed golden — requires full-size primary-model visual inspection & approval';
        } else {
          const goldenBuf = readFileSync(goldenPath);
          const cmp = comparePngBuffers(goldenBuf, actualBuf);
          diffPixels = cmp.diffPixels;
          totalPixels = cmp.totalPixels;
          diffRatio = cmp.diffRatio;
          if (cmp.passed && stepConsoleErrors.length === 0 && stepPageErrors.length === 0 && webglOk) {
            status = 'PASS';
            note = `Matched golden within tolerance (${formatRatioPercent(diffRatio)} <= ${formatRatioPercent(MAX_DIFF_PIXEL_RATIO)})`;
          } else {
            status = 'FAIL';
            diffPath = join(scriptArtifactDir, `${definition.id}.diff.png`);
            writeFileSync(diffPath, cmp.diffPng);
            const reasons: string[] = [];
            if (!cmp.passed) {
              reasons.push(`pixel diff ${formatRatioPercent(diffRatio)} > ${formatRatioPercent(MAX_DIFF_PIXEL_RATIO)}`);
            }
            if (stepConsoleErrors.length > 0) {
              reasons.push(`${String(stepConsoleErrors.length)} console error(s)`);
            }
            if (stepPageErrors.length > 0) {
              reasons.push(`${String(stepPageErrors.length)} page error(s)`);
            }
            if (!webglOk) {
              reasons.push(`webgl=${webglStatus}`);
            }
            note = reasons.join('; ');
          }
        }

        const durationMs = Date.now() - stepStart;
        const result: StepResult = {
          scriptId: script.id,
          stepId: definition.id,
          title: definition.title,
          actionSummary: definition.actionSummary,
          expectedView: definition.expectedView,
          observedState: observed ?? `WebGL: ${webglStatus}`,
          status,
          diffPixels,
          totalPixels,
          diffRatio,
          consoleErrors: stepConsoleErrors,
          pageErrors: stepPageErrors,
          webglStatus,
          artifactPath,
          goldenPath,
          diffPath,
          durationMs,
          note,
        };
        stepResults.push(result);

        console.log(
          `[${script.id}]   ${status.padEnd(11)} ${definition.id} | diff=${formatRatioPercent(diffRatio)} (${String(diffPixels)} px) | webgl=${webglStatus} | ${String(durationMs)} ms`,
        );
        return result;
      },
    };

    await script.run(ctx);
  } finally {
    if (options.trace) {
      tracePath = join(scriptArtifactDir, 'trace.zip');
      await context.tracing.stop({ path: tracePath });
    }
    const videoHandle = page.video();
    await context.close();
    if (videoHandle !== null) {
      try {
        videoPath = await videoHandle.path();
      } catch {
        videoPath = null;
      }
    }
  }

  return {
    scriptId: script.id,
    title: script.title,
    specPath: script.specPath,
    steps: stepResults,
    tracePath,
    videoPath,
    durationMs: Date.now() - scriptStart,
  };
}

function resolveShortCommitSha(): string {
  const res = spawnSync('git', ['rev-parse', '--short', 'HEAD'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  if (res.status === 0 && typeof res.stdout === 'string' && res.stdout.trim().length > 0) {
    return res.stdout.trim();
  }
  return 'unknown';
}

export function buildHandsOnSummaryV1(params: {
  readonly mode: 'normal' | 'prove-failure' | 'blocked';
  readonly commit: string;
  readonly hostClass: 'desktop' | 'ci';
  readonly slowMoMs: number;
  readonly scriptsDiscovered: number;
  readonly zeroHookGuardPassed: boolean;
  readonly zeroHookViolations: number;
  readonly runs: readonly ScriptRunResult[];
  readonly reason?: string | undefined;
  readonly proveFailureProof?: HandsOnProveFailureProof | undefined;
  readonly generatedAtIso?: string | undefined;
}): HandsOnSummaryV1 {
  const generatedAtIso = params.generatedAtIso ?? new Date().toISOString();
  const allSteps = params.runs.flatMap((r) => r.steps);
  const passCount = allSteps.filter((s) => s.status === 'PASS').length;
  const provedFailCount = allSteps.filter((s) => s.status === 'PROVED_FAIL').length;
  const newCount = allSteps.filter((s) => s.status === 'NEW').length;
  const failCount = allSteps.filter((s) => s.status === 'FAIL').length;
  const consoleErrorCount = allSteps.reduce((acc, s) => acc + s.consoleErrors.length, 0);
  const pageErrorCount = allSteps.reduce((acc, s) => acc + s.pageErrors.length, 0);
  const webglErrorCount = allSteps.filter((s) => s.webglStatus !== 'OK (0)').length;
  const maxObservedDiffRatio = allSteps.reduce(
    (max, s) => (Number.isFinite(s.diffRatio) && s.diffRatio > max ? s.diffRatio : max),
    0,
  );

  let status: HandsOnSummaryV1['status'];
  if (params.mode === 'blocked') {
    status = 'BLOCKED';
  } else if (params.mode === 'prove-failure') {
    status =
      allSteps.length > 0 && failCount === 0 && provedFailCount === allSteps.length
        ? 'PROVED_FAIL'
        : 'FAIL';
  } else {
    status =
      allSteps.length > 0 && failCount === 0 && newCount === 0 && passCount === allSteps.length
        ? 'PASS'
        : 'FAIL';
  }

  let proveFailureProof = params.proveFailureProof;
  if (params.mode === 'prove-failure' && status === 'PROVED_FAIL' && proveFailureProof === undefined) {
    proveFailureProof = {
      commit: params.commit,
      verifiedAtIso: generatedAtIso,
      scriptIds: params.runs.map((r) => r.scriptId),
      provedFailCount,
      totalSteps: allSteps.length,
    };
  }

  return {
    schemaVersion: '1.0.0',
    generatedAtIso,
    commit: params.commit,
    hostClass: params.hostClass,
    status,
    ...(params.reason !== undefined ? { reason: params.reason } : {}),
    mode: params.mode,
    threshold: PIXEL_THRESHOLD,
    maxDiffPixelRatio: MAX_DIFF_PIXEL_RATIO,
    slowMoMs: params.slowMoMs,
    scriptsDiscovered: params.scriptsDiscovered,
    scriptsExecuted: params.runs.length,
    zeroHookGuardPassed: params.zeroHookGuardPassed,
    zeroHookViolations: params.zeroHookViolations,
    totalSteps: allSteps.length,
    passCount,
    provedFailCount,
    newCount,
    failCount,
    consoleErrorCount,
    pageErrorCount,
    webglErrorCount,
    maxObservedDiffRatio,
    ...(proveFailureProof !== undefined ? { proveFailureProof } : {}),
    runs: params.runs,
  };
}

function readMatchingProveFailureProof(commit: string): HandsOnProveFailureProof | undefined {
  const pfPath = join(ARTIFACTS_DIR, 'latest-prove-failure.json');
  if (!existsSync(pfPath)) {
    return undefined;
  }
  try {
    const parsed = JSON.parse(readFileSync(pfPath, 'utf8')) as Partial<HandsOnSummaryV1>;
    if (
      parsed.schemaVersion === '1.0.0' &&
      parsed.status === 'PROVED_FAIL' &&
      parsed.commit === commit &&
      parsed.proveFailureProof !== undefined
    ) {
      return parsed.proveFailureProof;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function writeJsonFile(filePath: string, data: unknown): void {
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

async function main(): Promise<void> {
  const cli = parseCliArgs(process.argv.slice(2));
  const slowMoMs = cli.fast
    ? 0
    : parseNonNegativeInt(process.env['SJCAD_HANDSON_SLOWMO'], DEFAULT_SLOWMO_MS);
  const pauseMs = parseNonNegativeInt(process.env['SJCAD_HANDSON_PAUSE_MS'], 0);
  const commit = resolveShortCommitSha();

  mkdirSync(ARTIFACTS_DIR, { recursive: true });

  // 1. Always enforce static zero-hook guard before anything else.
  const discoveredFiles = assertNoForbiddenHooks(SCRIPTS_DIR);
  console.log(
    `[handson] Static zero-hook guard PASS (${String(discoveredFiles.length)} script file(s) audited, 0 window.__ hooks).`,
  );

  // 2. Honest headless / CI host display guard (ADR 013 §6.7).
  if (!hasDesktopDisplay()) {
    console.log('[handson] BLOCKED (ci host: no desktop display) — neither WAYLAND_DISPLAY nor DISPLAY is set.');
    const blockedMd = buildMarkdownReport([], { mode: 'blocked', slowMoMs });
    const outPath = cli.reportOut ?? join(ARTIFACTS_DIR, 'latest-report.md');
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, blockedMd, 'utf8');
    const blockedSummary = buildHandsOnSummaryV1({
      mode: 'blocked',
      commit,
      hostClass: 'ci',
      slowMoMs,
      scriptsDiscovered: discoveredFiles.length,
      zeroHookGuardPassed: true,
      zeroHookViolations: 0,
      runs: [],
      reason: 'ci host: no desktop display',
    });
    writeJsonFile(join(ARTIFACTS_DIR, 'latest-results.json'), blockedSummary);
    if (cli.jsonOut !== null) {
      writeJsonFile(resolve(cli.jsonOut), blockedSummary);
    }
    process.exit(0);
  }

  const scripts = await discoverScripts(cli.scriptFilters);
  if (scripts.length === 0) {
    throw new Error(
      cli.scriptFilters.length > 0
        ? `No hands-on scripts matched filter(s): ${cli.scriptFilters.join(', ')}`
        : `No hands-on scripts found in ${SCRIPTS_DIR}`,
    );
  }

  let enableVideo = false;
  if (cli.video) {
    if (hasPlaywrightFfmpeg()) {
      enableVideo = true;
    } else {
      console.log(
        '[handson] --video requested, but Playwright ffmpeg is not installed. Install once via `npx playwright install ffmpeg`. Continuing without video.',
      );
    }
  }

  console.log(
    `[handson] Starting headed Chromium (${cli.proveFailure ? 'PROVE-FAILURE negative control' : 'visual verify'}) | slowMo=${String(slowMoMs)} ms | pause=${String(pauseMs)} ms | scripts=${scripts.map((s) => s.id).join(', ')}`,
  );

  const server = await startPreviewServer();
  const chromiumExecutablePath = resolveChromiumExecutable();
  const windowPlacement = resolveHeadedWindowPlacement({ viewport: HANDSON_VIEWPORT });
  if (windowPlacement !== null) {
    console.log(`[handson] Window placement: ${windowPlacement.summary}`);
  }
  const launchArgs = buildHeadedChromiumLaunchArgs(
    [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-webgl',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
    ],
    windowPlacement,
  );
  const launchEnv = buildHeadedChromiumEnv(
    {
      ...process.env,
      XDG_CONFIG_HOME: join(tmpdir(), 'sjcad-handson-config'),
      XDG_CACHE_HOME: join(tmpdir(), 'sjcad-handson-cache'),
    },
    windowPlacement,
  );

  let browser: Browser | null = null;
  const runs: ScriptRunResult[] = [];
  try {
    browser = await chromium.launch({
      headless: false,
      ...(chromiumExecutablePath !== undefined ? { executablePath: chromiumExecutablePath } : {}),
      ...(slowMoMs > 0 ? { slowMo: slowMoMs } : {}),
      env: launchEnv,
      args: launchArgs,
    });

    for (const script of scripts) {
      const result = await runSingleScript(browser, script, {
        proveFailure: cli.proveFailure,
        trace: cli.trace,
        enableVideo,
        pauseMs,
        windowPlacement,
      });
      runs.push(result);
    }
  } finally {
    if (browser !== null) {
      await browser.close();
    }
    await server.stop();
  }

  const runMode = cli.proveFailure ? 'prove-failure' : 'normal';
  const md = buildMarkdownReport(runs, {
    mode: runMode,
    slowMoMs,
  });
  const reportPath = cli.reportOut ?? join(ARTIFACTS_DIR, 'latest-report.md');
  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, md, 'utf8');

  const summary = buildHandsOnSummaryV1({
    mode: runMode,
    commit,
    hostClass: process.env['GITHUB_ACTIONS'] === 'true' ? 'ci' : 'desktop',
    slowMoMs,
    scriptsDiscovered: discoveredFiles.length,
    zeroHookGuardPassed: true,
    zeroHookViolations: 0,
    runs,
    ...(runMode === 'normal' ? { proveFailureProof: readMatchingProveFailureProof(commit) } : {}),
  });

  writeJsonFile(join(ARTIFACTS_DIR, 'latest-results.json'), summary);
  if (runMode === 'prove-failure' && summary.status === 'PROVED_FAIL') {
    writeJsonFile(join(ARTIFACTS_DIR, 'latest-prove-failure.json'), summary);
  }
  if (cli.jsonOut !== null) {
    writeJsonFile(resolve(cli.jsonOut), summary);
  }

  const allSteps = runs.flatMap((r) => r.steps);
  const passCount = summary.passCount;
  const provedFailCount = summary.provedFailCount;
  const newCount = summary.newCount;
  const failCount = summary.failCount;

  console.log('');
  console.log(
    `[handson] Summary: total=${String(allSteps.length)} | PASS=${String(passCount)} | PROVED_FAIL=${String(provedFailCount)} | NEW=${String(newCount)} | FAIL=${String(failCount)}`,
  );
  console.log(`[handson] Report skeleton written to ${relative(REPO_ROOT, reportPath)}`);

  if (allSteps.length === 0) {
    console.error('[handson] ERROR: zero steps executed across selected scripts.');
    process.exit(1);
  }

  if (cli.proveFailure) {
    if (failCount > 0 || provedFailCount !== allSteps.length) {
      process.exit(1);
    }
  } else {
    if (failCount > 0 || newCount > 0) {
      process.exit(1);
    }
  }
}

const isEntrypoint =
  process.argv[1] !== undefined && resolve(process.argv[1]) === __filename;

if (isEntrypoint) {
  main().catch((err: unknown) => {
    console.error('[handson] FATAL:', err);
    process.exit(1);
  });
}
