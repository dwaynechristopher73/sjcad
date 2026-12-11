import { expect, test, type Page } from '@playwright/test';

function attachErrorCollectors(page: Page): {
  readonly consoleErrors: string[];
  readonly pageErrors: string[];
} {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));
  return { consoleErrors, pageErrors };
}

async function waitForReady(page: Page): Promise<void> {
  await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
    timeout: 30_000,
  });
  await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
}

test.describe('Wave 25 Phase 25B (Option B): Horology Chronometry & Mainspring Bench, Bessel J_1 Null, COSC Flip, Unit Parity, OR-14 & E-01 Offline', () => {
  test('evaluates HG-3 18k & wrist-28k8 chronometry, verifies Bessel J_1 poise null & COSC fail flip, mm/um/in unit parity, reset zero-drift & E-01 offline', async ({
    context,
    page,
  }) => {
    test.setTimeout(60_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    // 1. Open Horology Workbench; verify contextual chronometry controls strictly hidden on default watch-wheel
    await page.getByTestId('ribbon-tab-horology').click();
    if (!(await page.getByTestId('horology-panel').isVisible())) {
      await page.getByTestId('open-horology-panel-btn').click();
    }
    await expect(page.getByTestId('horology-panel')).toBeVisible();
    await expect(page.getByTestId('horo-chronometry-controls')).toBeHidden();

    // 2. Select Chronometry & Mainspring Bench -> verify contextual controls unhide & OR-14 hover card
    await page.getByTestId('horo-part-kind').selectOption('chronometry-bench');
    await expect(page.getByTestId('horo-chronometry-controls')).toBeVisible();

    await page.mouse.move(10, 10);
    await page.getByTestId('horo-chrono-preset').hover();
    await expect(page.getByTestId('hover-help-card')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('hover-help-card')).toContainText('Caliber Chronometry Preset');
    await page.mouse.move(10, 10);

    // 3. Evaluate HG-3 18,000 vph preset -> PASS, >= 46 h, Bessel J_1 poise null ~219.54 deg, COSC PASS
    await page.getByTestId('horo-chrono-preset').selectOption('hg3-18k');
    await page.getByTestId('horo-eval-chronometry-btn').click();
    const stat = page.getByTestId('horo-chrono-status');
    await expect(stat).toHaveAttribute('data-state', 'pass', { timeout: 20_000 });
    await expect(stat).toHaveAttribute('data-vph', '18000');
    await expect(stat).toHaveAttribute('data-cosc-pass', 'true');
    await expect(stat).toHaveAttribute('data-poise-null-deg', '219.54');
    expect(Number(await stat.getAttribute('data-reserve-hours'))).toBeGreaterThanOrEqual(46.0);
    const sheet = page.getByTestId('horo-chrono-sheet-preview');
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText('SJ Cad Horology Chronometry Timing Sheet');
    await expect(sheet).toContainText('219.540580 deg');

    // 4. Switch to wrist-28k8 (28,800 vph) -> PASS, >= 42 h & verify mm -> in -> um -> mm 0.000 um parity
    await page.getByTestId('horo-chrono-preset').selectOption('wrist-28k8');
    const barrelIn = page.getByTestId('horo-chrono-barrel-id');
    expect(Number(await barrelIn.inputValue())).toBeCloseTo(10.6, 6);

    const unitSel = page.getByTestId('display-unit-select');
    await unitSel.selectOption('in');
    expect(Math.abs(Number(await barrelIn.inputValue()) - 10.6 / 25.4)).toBeLessThan(1e-4);
    await unitSel.selectOption('um');
    expect(Math.abs(Number(await barrelIn.inputValue()) - 10600)).toBeLessThan(0.5);
    await unitSel.selectOption('mm');
    expect(Math.abs(Number(await barrelIn.inputValue()) - 10.6)).toBeLessThan(1e-9);

    await page.getByTestId('horo-eval-chronometry-btn').click();
    await expect(stat).toHaveAttribute('data-vph', '28800', { timeout: 20_000 });
    await expect(stat).toHaveAttribute('data-state', 'pass');
    await expect(stat).toHaveAttribute('data-cosc-pass', 'true');
    expect(Number(await stat.getAttribute('data-reserve-hours'))).toBeGreaterThanOrEqual(42.0);

    // 5. Inject Trap H3/H4/H5 fault (flat hairspring + poise 5 um + beatError 1.8 ms) -> COSC & Beat FAIL flip
    await page.getByTestId('horo-chrono-hairspring').selectOption('flat-hairspring');
    const poiseIn = page.getByTestId('horo-chrono-poise-um');
    await poiseIn.fill('5');
    await poiseIn.dispatchEvent('change');
    const beatIn = page.getByTestId('horo-chrono-beat-error-ms');
    await beatIn.fill('1.8');
    await beatIn.dispatchEvent('change');
    await page.getByTestId('horo-eval-chronometry-btn').click();
    await expect(stat).toHaveAttribute('data-state', 'fail', { timeout: 20_000 });
    await expect(stat).toHaveAttribute('data-cosc-pass', 'false');
    await expect(stat).toHaveAttribute('data-beat-severity', 'fail');
    await expect(stat).toContainText('COSC FAIL');
    await expect(sheet).toContainText('Overall Status:** FAIL');

    // 6. Reset to default watch-wheel -> hides horo-chronometry-controls cleanly
    await page.getByTestId('horo-part-kind').selectOption('watch-wheel');
    await expect(page.getByTestId('horo-chronometry-controls')).toBeHidden();
    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');

    // 7. E-01 Offline Service Worker check under COOP/COEP
    await page.evaluate(async () => {
      if ('serviceWorker' in navigator) {
        await navigator.serviceWorker.ready;
      }
    });
    await context.setOffline(true);
    try {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await waitForReady(page);
      const isolated = await page.evaluate(() => self.crossOriginIsolated);
      expect(isolated).toBe(true);
    } finally {
      await context.setOffline(false);
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
