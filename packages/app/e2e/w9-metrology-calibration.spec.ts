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

test.describe('Wave 9 Phase 9A Track A (W9-METROLOGY-CALIBRATION): Live Metrology, Active B-Rep CAM & Test 5 K-Factor', () => {
  test('verifies 3F Ball label, verbatim 0.50 mm 3d-parallel active B-Rep, 5-axis demo vs active Cylinder, Test 5 K-factor override, and zero M* tags', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await attachErrorCollectors(page);
    await page.goto('/');
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
      timeout: 30_000,
    });

    // 1. MachineryPanel Tab 2: zero M* tags + Test 5 kFactorOverride flips amber -> green badge & changes flat pattern
    await page.getByTestId('ribbon-tab-inspect').click();
    const machOpenBtn = page.getByTestId('open-machinery-panel-btn');
    await machOpenBtn.scrollIntoViewIfNeeded();
    await machOpenBtn.click();
    await expect(page.getByTestId('machinery-panel')).toBeVisible();
    await expect(page.getByTestId('machinery-panel')).not.toContainText('M5.2');
    await expect(page.getByTestId('machinery-panel')).not.toContainText('M5.3');

    await page.getByTestId('mach-tab-sheet-metal').click();
    await expect(page.getByTestId('mach-sm-ref-badge')).toHaveAttribute('data-calibrated', 'false');
    await expect(page.getByTestId('mach-sm-ref-badge')).toHaveText(
      'Uncalibrated Reference Default — run MEASUREMENT-KIT Test 5',
    );

    await page.getByTestId('mach-sm-kfactor-override').fill('0.36');
    await expect(page.getByTestId('mach-sm-ref-badge')).toHaveAttribute('data-calibrated', 'true');
    await expect(page.getByTestId('mach-sm-ref-badge')).toHaveText('Owner-Calibrated K-Factor (Test 5)');

    await page.getByTestId('mach-sm-build-btn').click();
    await expect(page.getByTestId('mach-sm-status')).toHaveAttribute('data-state', 'valid', {
      timeout: 25_000,
    });
    await expect(page.getByTestId('mach-sm-status')).toHaveAttribute('data-k-factor', '0.36');
    await expect(page.getByTestId('mach-sm-status')).toHaveAttribute('data-material-source', 'shop-measured');

    // Clear override -> badge reverts to amber reference default
    await page.getByTestId('mach-sm-kfactor-override').fill('');
    await expect(page.getByTestId('mach-sm-ref-badge')).toHaveAttribute('data-calibrated', 'false');
    await page.getByTestId('mach-sm-clear-btn').click();
    await page.getByTestId('mach-close-btn').click();

    // 2. HorologyPanel: zero M6.1 / M6.2 tags
    const horoOpenBtn = page.getByTestId('open-horology-panel-btn');
    await horoOpenBtn.scrollIntoViewIfNeeded();
    await horoOpenBtn.click();
    await expect(page.getByTestId('horology-panel')).toBeVisible();
    await expect(page.getByTestId('horology-panel')).not.toContainText('M6.1');
    await expect(page.getByTestId('horology-panel')).not.toContainText('M6.2');
    await page.getByTestId('horo-close-btn').click();

    // 3. CamPanel: Defect #1 ('T6: 6mm 3F Ball'), zero M7.* tags, verbatim 0.50 mm 3d-parallel on active Box 1, 5-axis demo fallback on Box 1
    const camOpenBtn = page.getByTestId('open-cam-panel-btn');
    await camOpenBtn.scrollIntoViewIfNeeded();
    await camOpenBtn.click();
    await expect(page.getByTestId('cam-panel')).toBeVisible();
    await expect(page.getByTestId('cam-panel')).not.toContainText('M7.1');
    await expect(page.getByTestId('cam-panel')).not.toContainText('M7.2');
    await expect(page.getByTestId('cam-panel')).not.toContainText('M7.3');

    const ball6Label = await page
      .getByTestId('cam-tool-select')
      .locator('option[value="endmill-ball-6mm"]')
      .textContent();
    expect(ball6Label).toBe('T6: 6mm 3F Ball');

    await page.getByTestId('cam-tool-select').selectOption('endmill-ball-6mm');
    await page.getByTestId('cam-strategy-select').selectOption('3d-parallel');
    await page.getByTestId('cam-stepover').fill('0.5');
    await page.getByTestId('cam-generate-btn').click();
    await expect(page.getByTestId('cam-toolpath-status')).toHaveAttribute('data-strategy', '3d-parallel', {
      timeout: 25_000,
    });
    await expect(page.getByTestId('cam-toolpath-status')).toHaveAttribute('data-geometry-source', 'active-document');
    await expect(page.getByTestId('cam-toolpath-status')).toHaveAttribute('data-effective-stepover-mm', '0.5');
    await expect(page.getByTestId('cam-geometry-source-badge')).toBeHidden();
    await expect(page.getByTestId('cam-warnings')).toBeHidden();

    // 5-axis-swarf on undrafted Box 1 -> explicit demo-fallback badge & warning
    await page.getByTestId('cam-strategy-select').selectOption('5-axis-swarf');
    await page.getByTestId('cam-generate-btn').click();
    await expect(page.getByTestId('cam-toolpath-status')).toHaveAttribute('data-strategy', '5-axis-swarf', {
      timeout: 25_000,
    });
    await expect(page.getByTestId('cam-toolpath-status')).toHaveAttribute('data-geometry-source', 'demo-fallback');
    await expect(page.getByTestId('cam-geometry-source-badge')).toBeVisible();
    await expect(page.getByTestId('cam-warnings')).toBeVisible();

    // Add a Cylinder primitive to active document -> 5-axis-swarf now machines active-document!
    await page.getByTestId('ribbon-tab-solid').click();
    await page.getByTestId('create-cylinder-btn').click();
    await page.getByTestId('pm-ok-btn').click();
    await expect(page.getByTestId('tree-feature-feat-2')).toContainText('Cylinder 1', {
      timeout: 20_000,
    });

    await page.getByTestId('cam-generate-btn').click();
    await expect(page.getByTestId('cam-toolpath-status')).toHaveAttribute(
      'data-geometry-source',
      'active-document',
      { timeout: 25_000 },
    );
    await expect(page.getByTestId('cam-geometry-source-badge')).toBeHidden();
    await expect(page.getByTestId('cam-warnings')).toBeHidden();

    await page.getByTestId('cam-clear-btn').click();
    await page.getByTestId('cam-close-btn').click();
    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
