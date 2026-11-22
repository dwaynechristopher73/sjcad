import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, defineConfig } from '@playwright/test';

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

const chromiumExecutablePath = resolveChromiumExecutable();

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: Boolean(process.env['CI']),
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
    viewport: { width: 1280, height: 720 },
  },
  projects: [
    {
      name: 'chromium',
      use: {
        browserName: 'chromium',
        launchOptions: {
          ...(chromiumExecutablePath !== undefined ? { executablePath: chromiumExecutablePath } : {}),
          env: {
            ...process.env,
            XDG_CONFIG_HOME: join(tmpdir(), 'sjcad-playwright-config'),
            XDG_CACHE_HOME: join(tmpdir(), 'sjcad-playwright-cache'),
          },
          args: [
            '--use-gl=angle',
            '--use-angle=swiftshader',
            '--enable-webgl',
            '--enable-unsafe-swiftshader',
            '--ignore-gpu-blocklist',
          ],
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
