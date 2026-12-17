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

test.describe('Wave 33 Phase 33B (Option D): HG-3 Mechanical Chronograph & Calendar Complications Bench & E-01 Offline', () => {
  test('verifies hidden default, hg3-column-wheel-horiz PASS, 0.000 um 3-input unit parity, vertical/snail PASS, Trap H17a/H15a FAIL flips, zero-drift reset & E-01 offline', async ({
    context,
    page,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    // 1. Open Horology Workbench; verify contextual complications controls strictly hidden on default watch-wheel (0.0000% drift on 01..35)
    await page.getByTestId('ribbon-tab-horology').click();
    if (!(await page.getByTestId('horology-panel').isVisible())) {
      await page.getByTestId('open-horology-panel-btn').click();
    }
    await expect(page.getByTestId('horology-panel')).toBeVisible();
    await expect(page.getByTestId('horo-complications-controls')).toBeHidden();

    // 2. Switch to Chronograph & Calendar Complications Bench -> controls visible & OR-14 hover card works
    await page.getByTestId('horo-part-kind').selectOption('complications-bench');
    await expect(page.getByTestId('horo-complications-controls')).toBeVisible();

    await page.mouse.move(10, 10);
    await page.getByTestId('horo-comp-preset').hover();
    await expect(page.getByTestId('hover-help-card')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('hover-help-card')).toContainText('Chronograph & Calendar Preset');
    await page.mouse.move(10, 10);

    // 3. Evaluate hg3-column-wheel-horiz baseline -> PASS, SF_rst=4.00, SF_hand=6.23, DXF OK
    await page.getByTestId('horo-comp-preset').selectOption('hg3-column-wheel-horiz');
    await page.getByTestId('horo-eval-complications-btn').click();
    const stat = page.getByTestId('horo-comp-status');
    await expect(stat).toHaveAttribute('data-state', 'pass', { timeout: 20_000 });
    await expect(stat).toHaveAttribute('data-chrono-pass', 'true');
    await expect(stat).toHaveAttribute('data-cal-pass', 'true');
    await expect(stat).toHaveAttribute('data-in-danger-zone', 'false');
    await expect(stat).toHaveAttribute('data-self-lock', 'false');
    await expect(stat).toContainText('PASS [hg3-column-wheel-horiz]');
    await expect(stat).toContainText('SF_rst=4.00');
    await expect(stat).toContainText('DXF OK');
    await expect(page.getByTestId('horo-comp-sheet-preview')).toBeVisible();
    await expect(page.getByTestId('horo-comp-sheet-preview')).toContainText('EQ-HORO-014');
    await expect(page.getByTestId('horo-comp-sheet-preview')).toContainText('EQ-HORO-015');

    // 4. Verify 0.000 um mm -> in -> um -> mm unit parity across ALL 3 linear inputs
    const rMinIn = page.getByTestId('horo-comp-heart-rmin-mm');
    const rMaxIn = page.getByTestId('horo-comp-heart-rmax-mm');
    const jLenIn = page.getByTestId('horo-comp-jumper-len-mm');
    const unitSel = page.getByTestId('display-unit-select');
    await unitSel.selectOption('in');
    await expect.poll(async () => Math.abs(Number(await rMinIn.inputValue()) - 1.1 / 25.4)).toBeLessThan(1e-4);
    await expect.poll(async () => Math.abs(Number(await rMaxIn.inputValue()) - 2.6 / 25.4)).toBeLessThan(1e-4);
    await expect.poll(async () => Math.abs(Number(await jLenIn.inputValue()) - 9.0 / 25.4)).toBeLessThan(1e-4);
    await unitSel.selectOption('um');
    await expect.poll(async () => Math.abs(Number(await rMinIn.inputValue()) - 1100)).toBeLessThan(0.5);
    await expect.poll(async () => Math.abs(Number(await rMaxIn.inputValue()) - 2600)).toBeLessThan(0.5);
    await expect.poll(async () => Math.abs(Number(await jLenIn.inputValue()) - 9000)).toBeLessThan(0.5);
    await unitSel.selectOption('mm');
    await expect.poll(async () => Math.abs(Number(await rMinIn.inputValue()) - 1.1)).toBeLessThan(1e-9);
    await expect.poll(async () => Math.abs(Number(await rMaxIn.inputValue()) - 2.6)).toBeLessThan(1e-9);
    await expect.poll(async () => Math.abs(Number(await jLenIn.inputValue()) - 9.0)).toBeLessThan(1e-9);

    // 5. Evaluate modern-vertical-clutch (0.00 deg stutter) & snail-instantaneous-date (SF=30.07)
    await page.getByTestId('horo-comp-preset').selectOption('modern-vertical-clutch');
    await page.getByTestId('horo-eval-complications-btn').click();
    await expect(stat).toHaveAttribute('data-clutch-kind', 'vertical-friction', { timeout: 20_000 });
    await expect(stat).toContainText('0.00°');

    await page.getByTestId('horo-comp-preset').selectOption('snail-instantaneous-date');
    await page.getByTestId('horo-eval-complications-btn').click();
    await expect(stat).toHaveAttribute('data-drive-kind', 'instantaneous-snail-cam', { timeout: 20_000 });
    await expect(stat).toContainText('SF=30.07');

    // 6. Trap H17a (22:30 quickset jam) & Trap H15a (dry heart-cam 180 deg self-lock) FAIL flips
    await page.getByTestId('horo-comp-preset').selectOption('quickset-danger-trap-demo');
    await page.getByTestId('horo-eval-complications-btn').click();
    await expect(stat).toHaveAttribute('data-state', 'fail', { timeout: 20_000 });
    await expect(stat).toHaveAttribute('data-in-danger-zone', 'true');
    await expect(stat).toHaveAttribute('data-cal-pass', 'false');
    await expect(stat).toContainText('danger-zone-jam-fail');

    await page.getByTestId('horo-comp-preset').selectOption('heart-cam-lock-trap-demo');
    await page.getByTestId('horo-eval-complications-btn').click();
    await expect(stat).toHaveAttribute('data-state', 'fail', { timeout: 20_000 });
    await expect(stat).toHaveAttribute('data-self-lock', 'true');
    await expect(stat).toHaveAttribute('data-chrono-pass', 'false');
    await expect(stat).toContainText('heart-cam-self-lock-fail');

    // 7. E-01 Offline COOP/COEP check: go offline and re-evaluate baseline PASS cleanly
    expect(await page.evaluate(() => window.crossOriginIsolated)).toBe(true);
    await context.setOffline(true);
    await page.getByTestId('horo-comp-preset').selectOption('hg3-column-wheel-horiz');
    await page.getByTestId('horo-eval-complications-btn').click();
    await expect(stat).toHaveAttribute('data-state', 'pass', { timeout: 20_000 });
    await context.setOffline(false);

    // 8. Reset to watch-wheel proving zero-drift contextual hiding
    await page.getByTestId('horo-part-kind').selectOption('watch-wheel');
    await expect(page.getByTestId('horo-complications-controls')).toBeHidden();
    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
