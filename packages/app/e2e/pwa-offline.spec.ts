import { readFile } from 'node:fs/promises';
import { expect, test, type Download } from '@playwright/test';

const DEFAULT_BOX_VOL = 20 * 30 * 40; // 24000.00 mm³
const DEFAULT_CYL_VOL = Math.PI * 10 * 10 * 30; // ~9424.77796 mm³

async function readDownloadText(download: Download): Promise<string> {
  const downloadPath = await download.path();
  if (downloadPath === null) {
    throw new Error(`Playwright download "${download.suggestedFilename()}" did not produce a path`);
  }
  return readFile(downloadPath, 'utf8');
}

test('E-01 PWA offline reload, zero external network requests, and offline CAD mutation + STEP export', async ({
  context,
  page,
}) => {
  test.setTimeout(90_000);

  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const externalRequests: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  page.on('request', (request) => {
    const url = request.url();
    if (url.startsWith('blob:') || url.startsWith('data:')) {
      return;
    }
    const parsed = new URL(url);
    if (parsed.origin !== 'http://127.0.0.1:4173') {
      externalRequests.push(url);
    }
  });

  // 1. Fresh online load: verify manifest, zero external requests, and ready workbench
  await page.goto('/');
  await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
    timeout: 30_000,
  });
  await expect(page.getByTestId('viewport-volume-readout')).toHaveText('24000.00 mm³');
  await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');

  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(manifestHref).toBe('/manifest.json');

  const manifestData = await page.evaluate(async () => {
    const res = await fetch('/manifest.json');
    if (!res.ok) {
      throw new Error(`Failed to fetch /manifest.json: HTTP ${String(res.status)}`);
    }
    return (await res.json()) as {
      name?: string;
      short_name?: string;
      start_url?: string;
      scope?: string;
      display?: string;
      icons?: Array<{ src?: string; type?: string }>;
    };
  });
  expect(manifestData.name).toBe('SJ Cad');
  expect(manifestData.short_name).toBe('SJ Cad');
  expect(manifestData.start_url).toBe('/');
  expect(manifestData.scope).toBe('/');
  expect(manifestData.display).toBe('standalone');
  expect(manifestData.icons?.some((icon) => icon.src === '/icon.svg')).toBe(true);

  // 2. Wait for Service Worker precache installation and active controller
  const hasControllerInitially = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) {
      return false;
    }
    await navigator.serviceWorker.ready;
    return navigator.serviceWorker.controller !== null;
  });

  if (!hasControllerInitially) {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
      timeout: 30_000,
    });
  }

  const swAudit = await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const controllerUrl = navigator.serviceWorker.controller?.scriptURL ?? null;
    const cacheNames = await caches.keys();
    const cachedPaths: string[] = [];
    for (const name of cacheNames) {
      if (!name.startsWith('sjcad-precache-')) {
        continue;
      }
      const cache = await caches.open(name);
      const keys = await cache.keys();
      for (const req of keys) {
        cachedPaths.push(new URL(req.url).pathname);
      }
    }
    return { controllerUrl, cacheNames, cachedPaths };
  });

  expect(swAudit.controllerUrl).toBe('http://127.0.0.1:4173/sw.js');
  expect(swAudit.cachedPaths).toContain('/index.html');
  expect(swAudit.cachedPaths).toContain('/manifest.json');
  expect(swAudit.cachedPaths).toContain('/icon.svg');
  expect(swAudit.cachedPaths).toContain('/knowledge/shop-catalogs-v1.json');
  expect(swAudit.cachedPaths.some((p) => p.includes('cad.worker-') && p.endsWith('.js'))).toBe(true);
  expect(swAudit.cachedPaths.some((p) => p.endsWith('.wasm'))).toBe(true);

  // 3. Go completely offline and reload the page from CacheStorage
  await context.setOffline(true);
  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
      timeout: 30_000,
    });
    await expect(page.getByTestId('viewport-volume-readout')).toHaveText('24000.00 mm³');
    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');

    // 3b. Verify /knowledge/shop-catalogs-v1.json loads cleanly from SW CacheStorage while offline
    const offlineCatalogCheck = await page.evaluate(async () => {
      const res = await fetch('/knowledge/shop-catalogs-v1.json');
      const coop = res.headers.get('Cross-Origin-Opener-Policy');
      const coep = res.headers.get('Cross-Origin-Embedder-Policy');
      const json = (await res.json()) as {
        schemaVersion?: number;
        camTools?: { starterShopToolLibrary?: unknown[] };
        sketchGlyphs?: Record<string, unknown>;
      };
      return {
        ok: res.ok,
        status: res.status,
        coop,
        coep,
        schemaVersion: json.schemaVersion,
        toolCount: json.camTools?.starterShopToolLibrary?.length ?? 0,
        glyphCount: Object.keys(json.sketchGlyphs ?? {}).length,
      };
    });
    expect(offlineCatalogCheck.ok).toBe(true);
    expect(offlineCatalogCheck.status).toBe(200);
    expect(offlineCatalogCheck.coop).toBe('same-origin');
    expect(offlineCatalogCheck.coep).toBe('require-corp');
    expect(offlineCatalogCheck.schemaVersion).toBe(1);
    expect(offlineCatalogCheck.toolCount).toBe(16);
    expect(offlineCatalogCheck.glyphCount).toBeGreaterThanOrEqual(70);

    // 4. Perform a real parametric CAD mutation offline (add Cylinder 1)
    await page.getByTestId('create-cylinder-btn').click();
    await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'cylinder');
    await page.getByTestId('pm-input-radius').fill('10');
    await page.getByTestId('pm-input-height').fill('30');
    await page.getByTestId('pm-ok-btn').click();

    await expect(page.getByTestId('tree-feature-feat-2')).toContainText('Cylinder 1');
    const expectedVol = (DEFAULT_BOX_VOL + DEFAULT_CYL_VOL).toFixed(2);
    await expect(page.getByTestId('viewport-volume-readout')).toHaveText(`${expectedVol} mm³`, {
      timeout: 15_000,
    });

    // 5. Export valid ISO-10303-21 STEP completely offline
    await page.getByTestId('ribbon-tab-export').click();
    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('export-step-btn').click();
    const download = await downloadPromise;

    const stepStatus = page.getByTestId('step-status');
    await expect(stepStatus).toHaveAttribute('data-step-valid', 'true', { timeout: 15_000 });
    await expect(stepStatus).toContainText('ISO-10303-21 valid');

    const stepText = await readDownloadText(download);
    expect(stepText.trimStart().startsWith('ISO-10303-21;')).toBe(true);
    expect(stepText.trimEnd().endsWith('END-ISO-10303-21;')).toBe(true);

    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
  } finally {
    await context.setOffline(false);
  }

  expect(externalRequests).toEqual([]);
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
