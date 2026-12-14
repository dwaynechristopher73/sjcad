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

test.describe('Wave 29 Phase 29B (Option A): Leathercraft Wet-Molding Tooling, Turned-Bag Corner Darts & Seam Tension Balance Studio & E-01 Offline', () => {
  test('exercises wet-mold Baseline A, 0.000 um parity on 3 linear controls, turned gusset 7 darts + piping, Cobra Class 4 FAIL->PASS flip, reset wallet & E-01 offline', async ({
    context,
    page,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    // 1. Open LEATHER -> Studio -> Leathercraft; verify forming controls hidden on default wallet (0.0000% drift on 01..31)
    await page.getByTestId('ribbon-tab-leather').click();
    await expect(page.getByTestId('studio-drawer')).toBeVisible();
    await page.getByTestId('studio-tab-leather').click();
    await expect(page.getByTestId('leather-forming-controls')).toBeHidden();

    // 2. Select forming-mold-seam & verify OR-14 hover card on leather-form-mode
    await page.getByTestId('leather-template-select').selectOption('forming-mold-seam');
    await expect(page.getByTestId('leather-forming-controls')).toBeVisible();

    await page.mouse.move(10, 10);
    await page.getByTestId('leather-form-mode').hover();
    await expect(page.getByTestId('hover-help-card')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('hover-help-card')).toContainText('Leather Forming & Seam Mode');
    await page.mouse.move(10, 10);

    // 3. Mode 1: wet-mold-tooling Baseline A (3 patterns + SVG preview + passed: true)
    await page.getByTestId('leather-build-btn').click();
    const metricsEl = page.getByTestId('leather-forming-metrics');
    await expect(metricsEl).toBeVisible({ timeout: 25_000 });
    await expect(metricsEl).toHaveAttribute('data-mode', 'wet-mold-tooling');
    await expect(metricsEl).toHaveAttribute('data-passed', 'true');
    await expect(metricsEl).toHaveAttribute('data-cavity-status', 'ok');
    await expect(metricsEl).toHaveAttribute('data-stretch-pct', '17.77');
    await expect(metricsEl).toHaveAttribute('data-thinning-pct', '23.58');
    await expect(metricsEl).toContainText('3 parts · PASS');
    await expect(page.getByTestId('leather-svg-preview').locator('svg')).toBeVisible();
    await expect(page.getByTestId('leather-forming-sheet-pre')).toContainText(
      '# Wet-Molding Positive/Negative Tooling Calculation Sheet (EQ-LEATH-016)',
    );

    // 4. Verify 0.000 um mm -> in -> um -> mm unit parity on all 3 linear forming controls
    const depthInput = page.getByTestId('leather-form-buck-depth-mm');
    const radiusInput = page.getByTestId('leather-form-corner-radius-mm');
    const pipingInput = page.getByTestId('leather-form-piping-mm');
    const unitSel = page.getByTestId('display-unit-select');

    expect(Number(await depthInput.inputValue())).toBeCloseTo(16, 6);
    expect(Number(await radiusInput.inputValue())).toBeCloseTo(25, 6);
    expect(Number(await pipingInput.inputValue())).toBeCloseTo(2.5, 6);

    await unitSel.selectOption('in');
    expect(Math.abs(Number(await depthInput.inputValue()) - 16 / 25.4)).toBeLessThan(1e-4);
    expect(Math.abs(Number(await radiusInput.inputValue()) - 25 / 25.4)).toBeLessThan(1e-4);
    expect(Math.abs(Number(await pipingInput.inputValue()) - 2.5 / 25.4)).toBeLessThan(1e-4);

    await unitSel.selectOption('um');
    expect(Math.abs(Number(await depthInput.inputValue()) - 16_000)).toBeLessThan(1e-2);
    expect(Math.abs(Number(await radiusInput.inputValue()) - 25_000)).toBeLessThan(1e-2);
    expect(Math.abs(Number(await pipingInput.inputValue()) - 2_500)).toBeLessThan(1e-2);

    await unitSel.selectOption('mm');
    expect(Math.abs(Number(await depthInput.inputValue()) - 16)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await radiusInput.inputValue()) - 25)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await pipingInput.inputValue()) - 2.5)).toBeLessThan(1e-9);

    // 5. Mode 2: turned-gusset-darts Baseline B (7 darts/corner + wrapped piping strip)
    await page.getByTestId('leather-form-mode').selectOption('turned-gusset-darts');
    await page.getByTestId('leather-build-btn').click();
    await expect(metricsEl).toHaveAttribute('data-mode', 'turned-gusset-darts', { timeout: 25_000 });
    await expect(metricsEl).toHaveAttribute('data-passed', 'true');
    await expect(metricsEl).toHaveAttribute('data-turn-status', 'ok');
    await expect(metricsEl).toHaveAttribute('data-dart-count', '7');
    await expect(metricsEl).toContainText('2 parts · PASS');
    await expect(metricsEl).toContainText('7 darts');
    await expect(metricsEl).toContainText('Pipe 26.4 mm');
    await expect(page.getByTestId('leather-svg-preview').locator('svg')).toBeVisible();
    await expect(page.getByTestId('leather-forming-sheet-pre')).toContainText(
      '# Turned-Bag Corner-Dart & Piping Mechanics Sheet (EQ-LEATH-017)',
    );

    // 6. Mode 3: seam-tension-balance Cobra Class 4 FAIL (22 N -> knots-on-top vs 10 N bobbin) -> PASS (10.14 N -> balanced)
    await page.getByTestId('leather-form-mode').selectOption('seam-tension-balance');
    const topTensionInput = page.getByTestId('leather-form-top-tension-n');
    await topTensionInput.fill('22');
    await page.getByTestId('leather-build-btn').click();
    await expect(metricsEl).toHaveAttribute('data-mode', 'seam-tension-balance', { timeout: 25_000 });
    await expect(metricsEl).toHaveAttribute('data-passed', 'false');
    await expect(metricsEl).toHaveAttribute('data-tension-status', 'knots-on-top');
    expect(Number(await metricsEl.getAttribute('data-knot-depth'))).toBeLessThan(0.35);
    await expect(metricsEl).toContainText('FAIL');
    await expect(metricsEl).toContainText('knots-on-top');

    await topTensionInput.fill('10.14');
    await page.getByTestId('leather-build-btn').click();
    await expect(metricsEl).toHaveAttribute('data-passed', 'true', { timeout: 25_000 });
    await expect(metricsEl).toHaveAttribute('data-tension-status', 'balanced');
    expect(Math.abs(Number(await metricsEl.getAttribute('data-knot-depth')) - 0.5)).toBeLessThan(0.001);
    await expect(metricsEl).toContainText('PASS');
    await expect(metricsEl).toContainText('balanced');
    await expect(page.getByTestId('leather-forming-sheet-pre')).toContainText(
      '# Seam Tension Balance & Capacity Sheet (EQ-LEATH-017)',
    );

    // 7. Reset to wallet template -> forming controls hidden cleanly
    await page.getByTestId('leather-template-select').selectOption('wallet');
    await expect(page.getByTestId('leather-forming-controls')).toBeHidden();
    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');

    // 8. E-01 Offline Service Worker check under COOP/COEP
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
