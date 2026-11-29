import { expect, test } from '@playwright/test';

test.describe('Wave 10 Track C (W10-GOLDEN-PROJECTS): Configurations, 31-Size Belt Batch Export & LG-1/3/4/5 + MG-4 Workflows (E-05)', () => {
  test('creates/switches/undoes configurations, imports/exports CSV, batch-exports 31-size LG-1 belt ZIP, and verifies LG-3/4/5 & MG-4 casting workflows', async ({
    page,
  }) => {
    test.setTimeout(90_000);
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

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
      timeout: 30_000,
    });

    // 1. Open INSPECT -> Params (fx), create W = 35 mm and bind Box 1 width = W
    await page.getByTestId('ribbon-tab-inspect').click();
    await page.getByTestId('inspect-open-params-btn').click();
    await expect(page.getByTestId('studio-drawer')).toBeVisible();

    await page.getByTestId('param-name-input').fill('W');
    await page.getByTestId('param-expr-input').fill('35 mm');
    await page.getByTestId('param-save-btn').click();
    await expect(page.getByTestId('param-val-W')).toHaveText('35 mm');

    await page.getByTestId('binding-feature-select').selectOption('feat-1');
    await page.getByTestId('binding-field-select').selectOption('width');
    await page.getByTestId('binding-expr-input').fill('W');
    await page.getByTestId('binding-apply-btn').click();
    await expect(page.getByTestId('binding-row-feat-1-width')).toBeVisible();
    await expect(page.getByTestId('viewport-volume-readout')).toContainText('42000.00 mm³');

    // 2. Create two configurations (wide = 50 mm, narrow = 20 mm), switch active & verify Undo/Redo
    await page.getByTestId('config-id-input').fill('wide');
    await page.getByTestId('config-overrides-input').fill('W=50 mm');
    await page.getByTestId('config-save-btn').click();
    await expect(page.getByTestId('config-row-wide')).toBeVisible();

    await page.getByTestId('config-id-input').fill('narrow');
    await page.getByTestId('config-overrides-input').fill('W=20 mm');
    await page.getByTestId('config-save-btn').click();
    await expect(page.getByTestId('config-row-narrow')).toBeVisible();

    await page.getByTestId('config-active-select').selectOption('wide');
    await expect(page.getByTestId('param-val-W')).toHaveText('50 mm');
    await expect(page.getByTestId('viewport-volume-readout')).toContainText('60000.00 mm³');

    await page.getByTestId('config-active-select').selectOption('narrow');
    await expect(page.getByTestId('param-val-W')).toHaveText('20 mm');
    await expect(page.getByTestId('viewport-volume-readout')).toContainText('24000.00 mm³');

    // Deterministic Undo / Redo across configuration switches
    await page.getByTestId('quick-undo-btn').click();
    await expect(page.getByTestId('viewport-volume-readout')).toContainText('60000.00 mm³');
    await expect(page.getByTestId('config-active-select')).toHaveValue('wide');

    await page.getByTestId('quick-redo-btn').click();
    await expect(page.getByTestId('viewport-volume-readout')).toContainText('24000.00 mm³');
    await expect(page.getByTestId('config-active-select')).toHaveValue('narrow');

    // CSV Export & CSV Import round-trip
    const csvDownloadPromise = page.waitForEvent('download');
    await page.getByTestId('config-export-csv-btn').click();
    const csvDownload = await csvDownloadPromise;
    expect(csvDownload.suggestedFilename()).toContain('-configurations.csv');

    const csvPayload = 'id,name,W,@suppress,description\ncsv-med,Medium CSV,40 mm,,Imported via CSV\n';
    await page.getByTestId('config-csv-file-input').setInputFiles({
      name: 'configs.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(csvPayload, 'utf8'),
    });
    await expect(page.getByTestId('config-row-csv-med')).toBeVisible();

    // 3. Belt Family Preset (31 US/EU sizes) -> 1-Click Batch Export (.zip)
    await page.getByTestId('config-belt-preset-btn').click();
    await expect(page.getByTestId('config-row-us-26')).toBeVisible();
    await expect(page.getByTestId('config-row-eu-130')).toBeAttached();
    await expect(page.locator('[data-testid^="config-row-"]')).toHaveCount(31);
    await expect(page.getByTestId('config-active-select')).toHaveValue('us-36');

    await page.getByTestId('studio-tab-export2d').click();
    await page.getByTestId('batch-export-format-select').selectOption('svg-tiled-belt');
    const zipDownloadPromise = page.waitForEvent('download');
    await page.getByTestId('batch-export-run-btn').click();
    const zipDownload = await zipDownloadPromise;
    expect(zipDownload.suggestedFilename()).toMatch(/-batch\.zip$/);
    await expect(page.getByTestId('batch-export-status')).toHaveAttribute('data-state', 'valid', {
      timeout: 30_000,
    });
    await expect(page.getByTestId('batch-export-status')).toContainText('31 configs');

    // 4. MG-4 Foundry Casting Shrink STL (C83600 1.0156x) in Tier-1 Export
    await page.getByTestId('tier1-shop-toggle-btn').click();
    await page.getByTestId('tier1-shrink-preset').selectOption('C83600');
    await page.getByTestId('tier1-export-stl-btn').click();
    await expect(page.getByTestId('tier1-3d-status')).toHaveAttribute('data-state', 'valid', {
      timeout: 15_000,
    });
    await expect(page.getByTestId('tier1-3d-status')).toContainText('1.0156');
    await expect(page.getByTestId('tier1-3d-status')).toContainText('watertight');

    // 5. LG-4 Molded Holster Unroll / Squish + SquishBack
    await page.getByTestId('studio-tab-unroll').click();
    await page.getByTestId('unroll-surface-select').selectOption('dome');
    await page.getByTestId('unroll-preset-select').selectOption('leather-vegtan');
    await page.getByTestId('unroll-run-btn').click();
    await expect(page.getByTestId('unroll-squishback-val')).toContainText('Inside: true', {
      timeout: 15_000,
    });

    // 6. LG-1 Belt, LG-3 Gusset & LG-5 Watch Strap workflows in Leather Studio
    await page.getByTestId('studio-tab-leather').click();
    for (const tpl of [
      { value: 'belt', expectedText: 'Belt' },
      { value: 'gusset', expectedText: 'Gusset' },
      { value: 'watch-strap', expectedText: 'Watch Strap' },
    ] as const) {
      await page.getByTestId('leather-template-select').selectOption(tpl.value);
      await page.getByTestId('leather-build-btn').click();
      await expect(page.getByTestId('leather-pattern-summary')).toContainText(tpl.expectedText, {
        timeout: 15_000,
      });
      await expect(page.getByTestId('leather-svg-preview').locator('svg')).toBeVisible();
    }

    // E-05 Zero console/page/WebGL errors
    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
