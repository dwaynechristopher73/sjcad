import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test.describe('Wave 12 Leather Knowledge, 19-Rule DFM, 3D Stitch/Lace & Multi-Machine CAM', () => {
  test('enforces DFM-L04 CO2 laser zero-byte refusal, distinct DFM-L01/DFM-ST-04 labels, Tajima .DST/Clicker export, Undo/Redo & offline hydration', async ({
    context,
    page,
  }) => {
    test.setTimeout(120_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
      timeout: 30_000,
    });

    // Wait for SW controller so offline /knowledge/leather-knowledge-v1.json check is deterministic
    const hasController = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      await navigator.serviceWorker.ready;
      return navigator.serviceWorker.controller !== null;
    });
    if (!hasController) {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
        timeout: 30_000,
      });
    }

    // 1. Open Leather DFM & Stitch Studio from Leather tab
    await page.getByTestId('ribbon-tab-leather').click();
    await page.getByTestId('studio-tab-leather').click();
    await page.getByTestId('open-leather-dfm-btn').click();
    await expect(page.getByTestId('leather-dfm-panel')).toBeVisible();
    await expect(page.getByTestId('leather-knowledge-status')).toHaveAttribute('data-hydrated', 'true', {
      timeout: 15_000,
    });

    // 1b. H8-T5 Direct CO2 laser export on chrome-tan hide with lastResult === null must show HEPA advisory
    await page.getByTestId('leather-dfm-face').selectOption('box-calf-chrome-fg');
    await page.getByTestId('leather-dfm-core').selectOption('none');
    await page.getByTestId('leather-dfm-liner').selectOption('none');
    await page.getByTestId('leather-dfm-cut-process').selectOption('co2-laser');
    const directSvgDlPromise = page.waitForEvent('download');
    await page.getByTestId('leather-cam-export-svg-btn').click();
    const directSvgDl = await directSvgDlPromise;
    expect(directSvgDl.suggestedFilename()).toContain('lightburn.svg');
    await expect(page.getByTestId('leather-cam-export-status')).toContainText('SVG 1:1 ready');
    await expect(page.getByTestId('leather-dfm-advisory')).toBeVisible();
    await expect(page.getByTestId('leather-dfm-advisory')).toContainText('HEPA');

    // 1c. H8-T6 Zero-drift unit switch: 1000.00 mm -> in -> Evaluate -> um/mm (exact 1000.000000 mm, 0 um drift)
    await page.getByTestId('leather-dfm-face').selectOption('wickett-and-craig-veg-tan-bridle');
    await page.getByTestId('leather-dfm-core').selectOption('steel-301-spring');
    await page.getByTestId('leather-dfm-liner').selectOption('zermatt-haas-calf');
    await page.getByTestId('leather-dfm-cut-process').selectOption('clicker-die');
    await page.getByTestId('leather-dfm-datum').selectOption('D3_end_to_end_overall');
    await page.getByTestId('leather-dfm-datum-val').fill('1000');
    await page.getByTestId('display-unit-select').selectOption('in');
    await page.getByTestId('leather-dfm-eval-btn').click();
    await expect(page.getByTestId('leather-dfm-datum-readout')).toContainText('39.3701 in', { timeout: 15_000 });
    await page.getByTestId('display-unit-select').selectOption('um');
    await expect(page.getByTestId('leather-dfm-datum-readout')).toContainText('D3/Cut 1000000.0 µm');
    await page.getByTestId('display-unit-select').selectOption('mm');
    await expect(page.getByTestId('leather-dfm-datum-val')).toHaveValue('1000');
    await expect(page.getByTestId('leather-dfm-datum-readout')).toContainText('D3/Cut 1000.00 mm');
    // Restore default US 38 D1 datum before subsequent checks
    await page.getByTestId('leather-dfm-datum').selectOption('D1_buckle_fold_to_center');
    await page.getByTestId('leather-dfm-datum-val').fill('965.2');

    // 2. Hard DFM-L04 CO2 laser block on Kydex/PVC stack (0 bytes emitted!)
    await page.getByTestId('leather-dfm-core').selectOption('kydex-thermoplastic');
    await page.getByTestId('leather-dfm-cut-process').selectOption('co2-laser');
    await page.getByTestId('leather-dfm-eval-btn').click();

    await expect(page.getByTestId('leather-dfm-l04-banner')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('leather-dfm-l04-banner')).toContainText('DFM-L04');
    await expect(page.getByTestId('leather-cam-export-svg-btn')).toBeDisabled();

    // 3. Distinct DFM-L01 (>= 2.0 mm) vs DFM-ST-04 (>= 3.0 mm) labels + 3D Darboux stitch & 316L stainless braid
    await page.getByTestId('leather-dfm-core').selectOption('steel-301-spring');
    await page.getByTestId('leather-dfm-cut-process').selectOption('clicker-die');
    await page.getByTestId('leather-dfm-core-edge-mm').fill('1.5');
    await page.getByTestId('leather-dfm-core-hole-mm').fill('2.5');
    await page.getByTestId('leather-dfm-lace').selectOption('weaver-ss316l-3-16-cantle');
    await page.getByTestId('leather-dfm-eval-btn').click();

    await expect(page.getByTestId('dfm-issue-DFM-L01')).toContainText(
      'Steel-Core Nominal Centerline Clearance (>= 2.0 mm)',
      { timeout: 15_000 },
    );
    await expect(page.getByTestId('dfm-issue-DFM-ST-04')).toContainText(
      'Steel-Core 2D Hole-Edge Envelope (>= 3.0 mm)',
    );
    await expect(page.getByTestId('leather-dfm-bom')).toContainText('Cobra Class 4');

    // 4. Deterministic Undo / Redo restores Kydex CO2 laser DFM-L04 state and back to steel core
    await page.getByTestId('quick-undo-btn').click();
    await expect(page.getByTestId('leather-dfm-l04-banner')).toBeVisible({ timeout: 15_000 });
    await page.getByTestId('quick-redo-btn').click();
    await expect(page.getByTestId('dfm-issue-DFM-ST-04')).toBeVisible({ timeout: 15_000 });

    // 5. Export 1:1 Clicker Die DXF and Tajima .DST binary (valid 512-byte header + EOF 00 00 F3)
    const clickerDlPromise = page.waitForEvent('download');
    await page.getByTestId('leather-cam-export-clicker-btn').click();
    const clickerDl = await clickerDlPromise;
    expect(clickerDl.suggestedFilename()).toContain('clicker-die.dxf');
    await expect(page.getByTestId('leather-cam-export-status')).toContainText('CLICKER-DIE');

    const dstDlPromise = page.waitForEvent('download');
    await page.getByTestId('leather-cam-export-dst-btn').click();
    const dstDl = await dstDlPromise;
    expect(dstDl.suggestedFilename()).toContain('.dst');
    const dstPath = await dstDl.path();
    expect(dstPath).not.toBeNull();
    const dstBuf = await readFile(dstPath!);
    expect(dstBuf.byteLength).toBeGreaterThan(1300);
    expect(dstBuf.subarray(0, 3).toString('ascii')).toBe('LA:');
    expect(dstBuf[dstBuf.byteLength - 1]).toBe(0xf3);

    // 6. Offline check: /knowledge/leather-knowledge-v1.json loads cleanly with offline: true
    await context.setOffline(true);
    try {
      const offlineCheck = await page.evaluate(async () => {
        const res = await fetch('/knowledge/leather-knowledge-v1.json');
        const json = (await res.json()) as {
          schemaVersion?: string;
          materialPhysics?: { leatherPhysicsCatalog?: unknown[] };
          stitching?: { threadCatalog?: Record<string, unknown> };
        };
        return {
          ok: res.ok,
          status: res.status,
          schemaVersion: json.schemaVersion,
          leatherCount: json.materialPhysics?.leatherPhysicsCatalog?.length ?? 0,
          threadCount: Object.keys(json.stitching?.threadCatalog ?? {}).length,
        };
      });
      expect(offlineCheck.ok).toBe(true);
      expect(offlineCheck.status).toBe(200);
      expect(offlineCheck.schemaVersion).toBe('1.0.0');
      expect(offlineCheck.leatherCount).toBeGreaterThanOrEqual(10);
      expect(offlineCheck.threadCount).toBeGreaterThanOrEqual(20);
    } finally {
      await context.setOffline(false);
    }

    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
