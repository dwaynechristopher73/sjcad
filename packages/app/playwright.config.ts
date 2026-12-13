import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, defineConfig } from '@playwright/test';
import {
  buildHeadedChromiumEnv,
  buildHeadedChromiumLaunchArgs,
  resolveHeadedWindowPlacement,
} from './handson/window-placement';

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

function parseHeadedFlag(raw: string | undefined): boolean {
  if (raw === undefined) {
    return false;
  }
  const normalized = raw.trim().toLowerCase();
  return normalized === '1' || normalized === 'true';
}

function parseSlowMoMs(raw: string | undefined, headed: boolean): number | undefined {
  if (!headed) {
    return undefined;
  }
  if (raw === undefined || raw.trim().length === 0) {
    return 250;
  }
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    return 250;
  }
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : 250;
}

const chromiumExecutablePath = resolveChromiumExecutable();
const isHeaded = parseHeadedFlag(process.env['SJCAD_PW_HEADED']);
const slowMoMs = parseSlowMoMs(process.env['SJCAD_PW_SLOWMO'], isHeaded);

const baseLaunchArgs = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-webgl',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
];

const headedWindowPlacement = isHeaded
  ? resolveHeadedWindowPlacement({ viewport: { width: 1280, height: 720 } })
  : null;

const launchArgs = isHeaded
  ? buildHeadedChromiumLaunchArgs(baseLaunchArgs, headedWindowPlacement)
  : baseLaunchArgs;

const launchEnv = buildHeadedChromiumEnv(
  {
    ...process.env,
    XDG_CONFIG_HOME: join(tmpdir(), 'sjcad-playwright-config'),
    XDG_CACHE_HOME: join(tmpdir(), 'sjcad-playwright-cache'),
  },
  headedWindowPlacement,
);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: Boolean(process.env['CI']),
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: !isHeaded,
    viewport: { width: 1280, height: 720 },
  },
  projects: [
    {
      name: 'chromium',
      use: {
        browserName: 'chromium',
        launchOptions: {
          ...(chromiumExecutablePath !== undefined ? { executablePath: chromiumExecutablePath } : {}),
          ...(slowMoMs !== undefined ? { slowMo: slowMoMs } : {}),
          env: launchEnv,
          args: launchArgs,
        },
      },
    },
  ],
  webServer: {
    command: 'npm run build && npm run preview',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
