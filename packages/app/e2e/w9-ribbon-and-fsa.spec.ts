import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

async function attachErrorCollectors(page: Page): Promise<{
  readonly consoleErrors: string[];
  readonly pageErrors: string[];
}> {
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
  return { consoleErrors, pageErrors };
}

test.describe('Wave 9 Phase 9B Track C (W9-RIBBON-UX-AND-V1-WIRE): 9-Tab Ribbon, Shop Calibration, Unit Sync & Drag-Drop', () => {
  test('verifies all 9 first-class tabs, unique testIds, 1-click vertical auto-open, CalibrationPanel persistence, live mm/in/µm sync & drag-and-drop', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await attachErrorCollectors(page);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
      timeout: 30_000,
    });

    // 1. All 9 tabs fit on-screen at 1280x720 with zero clipping & zero internal M* labels
    const expectedTabs = [
      'solid',
      'sketch',
      'leather',
      'assembly',
      'machinery',
      'horology',
      'cam',
      'inspect',
      'export',
    ] as const;
    for (const tab of expectedTabs) {
      const btn = page.getByTestId(`ribbon-tab-${tab}`);
      await expect(btn).toBeVisible();
      const box = await btn.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x + box!.width).toBeLessThanOrEqual(1280);
    }

    // Exact 1x data-testid uniqueness for all panel launchers
    for (const id of [
      'inspect-open-params-btn',
      'inspect-open-calibration-btn',
      'open-surface-analysis-btn',
      'inspect-open-leather-btn',
      'inspect-open-unroll-btn',
      'open-assembly-panel-btn',
      'open-machinery-panel-btn',
      'open-horology-panel-btn',
      'open-cam-panel-btn',
      'inspect-open-export2d-btn',
      'file-shop-folder-btn',
    ]) {
      await expect(page.getByTestId(id)).toHaveCount(1);
    }

    // 2. 1-click vertical tab auto-open + mutual exclusivity + strip button toggle
    await page.getByTestId('ribbon-tab-leather').click();
    await expect(page.getByTestId('studio-drawer')).toBeVisible();
    await expect(page.getByTestId('studio-pane-leather')).toBeVisible();
    await expect(page.getByTestId('studio-drawer')).not.toContainText('M4');

    await page.getByTestId('ribbon-tab-assembly').click();
    await expect(page.getByTestId('assembly-panel')).toBeVisible();
    await expect(page.getByTestId('studio-drawer')).toBeHidden();
    await expect(page.getByTestId('assembly-panel')).not.toContainText('M5.1');

    // Strip button toggles panel closed and back open
    await page.getByTestId('open-assembly-panel-btn').click();
    await expect(page.getByTestId('assembly-panel')).toBeHidden();
    await page.getByTestId('open-assembly-panel-btn').click();
    await expect(page.getByTestId('assembly-panel')).toBeVisible();

    await page.getByTestId('ribbon-tab-cam').click();
    await expect(page.getByTestId('cam-panel')).toBeVisible();
    await expect(page.getByTestId('assembly-panel')).toBeHidden();

    // 3. Global mm -> in -> µm -> mm unit sync across CAM, Horology, Machinery without drift
    await page.getByTestId('display-unit-select').selectOption('in');
    await expect(page.getByTestId('cam-panel')).toContainText('(in)');
    const camStepoverIn = Number(await page.getByTestId('cam-stepover').inputValue());
    expect(camStepoverIn).toBeCloseTo(2.0 / 25.4, 3);

    await page.getByTestId('display-unit-select').selectOption('um');
    await expect(page.getByTestId('cam-panel')).toContainText('(µm)');
    const camStepoverUm = Number(await page.getByTestId('cam-stepover').inputValue());
    expect(camStepoverUm).toBeCloseTo(2000, 1);

    await page.getByTestId('ribbon-tab-horology').click();
    await expect(page.getByTestId('horology-panel')).toBeVisible();
    await expect(page.getByTestId('horology-panel')).toContainText('(µm)');
    expect(Number(await page.getByTestId('horo-module').inputValue())).toBeCloseTo(50, 1);

    await page.getByTestId('display-unit-select').selectOption('mm');
    expect(Number(await page.getByTestId('horo-module').inputValue())).toBeCloseTo(0.05, 4);

    // 4. INSPECT -> Shop Calibration persistence & propagation to MachineryPanel Tab 2
    await page.getByTestId('ribbon-tab-inspect').click();
    await page.getByTestId('inspect-open-calibration-btn').click();
    await expect(page.getByTestId('calibration-panel')).toBeVisible();
    await expect(page.getByTestId('horology-panel')).toBeHidden();
    await expect(page.getByTestId('cal-badge-sheet-metal')).toHaveAttribute(
      'data-source-tag',
      'reference-default',
    );

    await page.getByTestId('cal-sm-alloy').selectOption('mild_steel_crs');
    await page.getByTestId('cal-sm-kfactor').fill('0.36');
    await page.getByTestId('cal-sm-calibrated').check();
    await page.getByTestId('cal-save-btn').click();
    await expect(page.getByTestId('cal-badge-sheet-metal')).toHaveAttribute(
      'data-source-tag',
      'owner-calibrated',
    );
    // Strict per-domain provenance: CNC must remain reference-default!
    await expect(page.getByTestId('cal-badge-cnc')).toHaveAttribute(
      'data-source-tag',
      'reference-default',
    );

    // Reload page -> ShopCalibrationProfileV1 persists and propagates to MachineryPanel Sheet Metal badge!
    await page.reload();
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
      timeout: 30_000,
    });
    await page.getByTestId('ribbon-tab-machinery').click();
    await expect(page.getByTestId('machinery-panel')).toBeVisible();
    await page.getByTestId('mach-tab-sheet-metal').click();
    await expect(page.getByTestId('mach-sm-ref-badge')).toHaveAttribute('data-calibrated', 'true');
    await expect(page.getByTestId('mach-sm-ref-badge')).toHaveText(
      'Owner-Calibrated K-Factor (Test 5)',
    );

    // Reset calibration back to defaults cleanly
    await page.getByTestId('ribbon-tab-inspect').click();
    await page.getByTestId('inspect-open-calibration-btn').click();
    await page.getByTestId('cal-reset-btn').click();
    await expect(page.getByTestId('cal-badge-sheet-metal')).toHaveAttribute(
      'data-source-tag',
      'reference-default',
    );
    await page.getByTestId('cal-close-btn').click();

    // 5. Viewport drag-and-drop: non-JSON file -> clean non-crashing documentAlert banner
    await page.evaluate(() => {
      const stage = document.querySelector('.viewport-stage');
      if (stage === null) throw new Error('Missing .viewport-stage');
      const dt = new DataTransfer();
      dt.items.add(new File(['not json'], 'shop-notes.txt', { type: 'text/plain' }));
      stage.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
    });
    await expect(page.getByTestId('document-alert-banner')).toBeVisible();
    await expect(page.getByTestId('document-alert-banner')).toHaveAttribute(
      'data-error-code',
      'UNSUPPORTED_DROP_FILE',
    );
    await page.getByTestId('document-alert-dismiss').click();
    await expect(page.getByTestId('document-alert-banner')).toBeHidden();

    // 6. Save .sjcad.json -> modify doc -> drag-and-drop saved .sjcad.json onto viewport -> restores cleanly
    const dlPromise = page.waitForEvent('download');
    await page.getByTestId('file-save-btn').click();
    const dl = await dlPromise;
    expect(dl.suggestedFilename()).toMatch(/\.sjcad\.json$/);
    const savedJson = readFileSync((await dl.path())!, 'utf8');

    await page.getByTestId('ribbon-tab-solid').click();
    await page.getByTestId('create-cylinder-btn').click();
    await page.getByTestId('pm-ok-btn').click();
    await expect(page.getByTestId('timeline-chip-feat-2')).toBeVisible({ timeout: 20_000 });

    await page.evaluate((jsonText) => {
      const stage = document.querySelector('.viewport-stage');
      if (stage === null) throw new Error('Missing .viewport-stage');
      const dt = new DataTransfer();
      dt.items.add(new File([jsonText], 'Part1.sjcad.json', { type: 'application/json' }));
      stage.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
    }, savedJson);

    await expect(page.getByTestId('timeline-chip-feat-2')).toHaveCount(0, { timeout: 20_000 });
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready');
    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
