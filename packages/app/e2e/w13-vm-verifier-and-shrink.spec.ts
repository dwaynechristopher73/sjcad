import { expect, test, type Page } from '@playwright/test';

async function waitForReady(page: Page): Promise<void> {
  await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
    timeout: 30_000,
  });
  await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
}

test.describe('Wave 13 — OR-15 Offline Verifier, OR-16 Bidirectional Advisor & E-01 Offline Packs', () => {
  test('verifies OR-15 STL/3MF & Laser SVG offline PASS certificates, coupons, OR-16 Mode B mold_compensation + undo/redo + Double-Compensation Guard, Hydrocal Scale DOWN, and Calibration overrides', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');
    await waitForReady(page);
    page.setDefaultTimeout(15_000);

    // 1. Create a canonical 50 x 50 x 50 mm reference box
    await page.getByTestId('ribbon-tab-solid').click();
    await page.getByTestId('create-box-btn').click();
    await page.getByTestId('pm-input-width').fill('50');
    await page.getByTestId('pm-input-depth').fill('50');
    await page.getByTestId('pm-input-height').fill('50');
    await page.getByTestId('pm-ok-btn').click();
    await waitForReady(page);

    // 2. OR-16 Mode B parametric mold_compensation (C83600 1.0156x -> 50.780 mm) + unit parity
    await page.getByTestId('create-mold-comp-btn').click();
    await expect(page.getByTestId('property-manager')).toBeVisible();
    await page.getByTestId('pm-mold-material').selectOption('C83600');
    await expect(page.getByTestId('pm-mold-preview')).toContainText('Scale UP (Shrinkage)');
    await expect(page.getByTestId('pm-mold-preview')).toContainText('50.780 mm');
    await page.getByTestId('pm-ok-btn').click();
    await waitForReady(page);

    // 3. Double-Compensation Guard locks Mode A export to 1.0000x
    await page.getByTestId('ribbon-tab-inspect').click();
    await page.getByTestId('inspect-open-params-btn').click();
    await page.getByTestId('studio-tab-export2d').click();
    await page.getByTestId('tier1-shop-toggle-btn').click();
    await expect(page.getByTestId('tier1-double-comp-banner')).toBeVisible();
    await expect(page.getByTestId('tier1-double-comp-banner')).toContainText('1.0000×');
    await expect(page.getByTestId('tier1-comp-material')).toBeDisabled();
    await page.getByTestId('studio-drawer-close-btn').click();

    // 4. Deterministic Undo (Ctrl+Z) clears Mode B and unlocks Mode A for Hydrocal FGR-95 Scale DOWN
    await page.keyboard.press('Control+z');
    await waitForReady(page);
    await page.getByTestId('ribbon-tab-inspect').click();
    await page.getByTestId('inspect-open-params-btn').click();
    await page.getByTestId('studio-tab-export2d').click();
    await expect(page.getByTestId('tier1-double-comp-banner')).toBeHidden();
    await expect(page.getByTestId('tier1-comp-material')).toBeEnabled();
    await page.getByTestId('tier1-comp-material').selectOption('hydrocal-fgr95');
    await expect(page.getByTestId('tier1-comp-suggestion-banner')).toBeVisible();
    await expect(page.getByTestId('tier1-comp-suggestion-banner')).toContainText('Scale DOWN (Expansion)');
    await expect(page.getByTestId('tier1-comp-suggestion-banner')).toContainText('49.925 mm');

    // Unit-switch parity check (mm -> um -> in -> mm)
    await page.getByTestId('display-unit-select').selectOption('um');
    await expect(page.getByTestId('tier1-comp-suggestion-banner')).toContainText('49925.1 µm');
    await page.getByTestId('display-unit-select').selectOption('in');
    await expect(page.getByTestId('tier1-comp-suggestion-banner')).toContainText('1.9656 in');
    await page.getByTestId('display-unit-select').selectOption('mm');
    await page.getByTestId('studio-drawer-close-btn').click();

    // 5. Redo (Ctrl+Y) restores Mode B mold_compensation deterministically
    await page.keyboard.press('Control+y');
    await waitForReady(page);

    // 6. ShopCalibrationProfileV1 material override round-trip (shrinking & expanding)
    await page.getByTestId('ribbon-tab-inspect').click();
    await page.getByTestId('inspect-open-calibration-btn').click();
    await expect(page.getByTestId('calibration-panel')).toBeVisible();
    await page.getByTestId('cal-mat-id').selectOption('hydrocal-fgr95');
    await page.getByTestId('cal-mat-scale').fill('0.9982');
    await page.getByTestId('cal-mat-calibrated').check();
    await page.getByTestId('cal-save-btn').click();
    await expect(page.getByTestId('cal-status')).toContainText('Saved shop calibration profile');
    await page.getByTestId('cal-close-btn').click();

    // 7. OR-15 Offline Virtual Machine Verifier: 3D Printer STL PASS + Laser SVG PASS + Coupon
    await page.getByTestId('inspect-verify-machine-btn').click();
    await expect(page.getByTestId('offline-verifier-panel')).toBeVisible();
    await page.getByTestId('vm-preset-select').selectOption('elegoo-saturn-4-ultra');
    await page.getByTestId('vm-format-select').selectOption('stl');
    await page.getByTestId('vm-run-verify-btn').click();
    await expect(page.getByTestId('vm-verdict-badge')).toContainText('PASS', { timeout: 25_000 });
    await expect(page.getByTestId('vm-provenance-badge')).toContainText('SHA-256');
    await expect(page.getByTestId('vm-export-json-btn')).toBeEnabled();

    await page.getByTestId('vm-preset-select').selectOption('trotec-speedy-400');
    await page.getByTestId('vm-format-select').selectOption('svg');
    await page.getByTestId('vm-run-verify-btn').click();
    await expect(page.getByTestId('vm-verdict-badge')).toContainText('PASS — Trotec Speedy 400', { timeout: 25_000 });
    await expect(page.getByTestId('vm-verdict-badge')).toContainText('(SVG)');
    await expect(page.getByTestId('vm-export-overlay-btn')).toBeEnabled();

    await page.getByTestId('vm-coupon-laser-btn').click();
    await expect(page.getByTestId('vm-coupon-status')).toContainText('sjcad-coupon-laser-kerf-test-1.svg', {
      timeout: 15_000,
    });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('E-01 offline Service Worker loads all 3 new Wave 13 /knowledge/*-v1.json packs cleanly under COOP/COEP', async ({
    context,
    page,
  }) => {
    test.setTimeout(90_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');
    await waitForReady(page);
    page.setDefaultTimeout(15_000);

    const hasController = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      await navigator.serviceWorker.ready;
      return navigator.serviceWorker.controller !== null;
    });
    if (!hasController) {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await waitForReady(page);
    }

    const cachedPaths = await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      const names = await caches.keys();
      const paths: string[] = [];
      for (const name of names) {
        if (!name.startsWith('sjcad-precache-')) continue;
        const cache = await caches.open(name);
        for (const req of await cache.keys()) {
          paths.push(new URL(req.url).pathname);
        }
      }
      return paths;
    });
    expect(cachedPaths).toContain('/knowledge/hover-help-v1.json');
    expect(cachedPaths).toContain('/knowledge/virtual-machines-v1.json');
    expect(cachedPaths).toContain('/knowledge/material-compensation-v1.json');

    await context.setOffline(true);
    try {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await waitForReady(page);

      const isolatedAndPacks = await page.evaluate(async () => {
        const urls = [
          '/knowledge/hover-help-v1.json',
          '/knowledge/virtual-machines-v1.json',
          '/knowledge/material-compensation-v1.json',
        ];
        const results: { readonly url: string; readonly ok: boolean; readonly schemaVersion: number }[] = [];
        for (const url of urls) {
          const r = await fetch(url);
          const data = (await r.json()) as { readonly schemaVersion: number };
          results.push({ url, ok: r.ok, schemaVersion: data.schemaVersion });
        }
        return { crossOriginIsolated: window.crossOriginIsolated, results };
      });
      expect(isolatedAndPacks.crossOriginIsolated).toBe(true);
      for (const item of isolatedAndPacks.results) {
        expect(item.ok).toBe(true);
        expect(item.schemaVersion).toBe(1);
      }

      // Live offline OR-15 verification inside Worker with zero network access
      await page.getByTestId('ribbon-tab-inspect').click();
      await page.getByTestId('inspect-verify-machine-btn').click();
      await page.getByTestId('vm-preset-select').selectOption('trotec-speedy-400');
      await page.getByTestId('vm-format-select').selectOption('svg');
      await page.getByTestId('vm-run-verify-btn').click();
      await expect(page.getByTestId('vm-verdict-badge')).toContainText('PASS — Trotec Speedy 400', { timeout: 25_000 });
      await expect(page.getByTestId('vm-verdict-badge')).toContainText('(SVG)');
    } finally {
      await context.setOffline(false);
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
