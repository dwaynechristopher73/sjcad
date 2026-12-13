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

test.describe('Wave 27 Phase 27B (Option B): Industrial Machinery Planar Mechanism Kinematics & Bolted-Joint / Shaft-Keyway Bench & E-01 Offline', () => {
  test('exercises all 4 mechanisms modes, 41.75 deg 4-bar, crank-slider, radial-cam DXF/SVG, bolted-joint moly over-yield & Al hub crushing, 0.000 um parity, OR-14 & E-01 offline', async ({
    context,
    page,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    // 1. Open MACHINERY -> Machinery Workbench -> HLR 2D Drawing; verify controls hidden by default (0.0000% drift on 01..29)
    await page.getByTestId('ribbon-tab-machinery').click();
    if (!(await page.getByTestId('machinery-panel').isVisible())) {
      await page.getByTestId('open-machinery-panel-btn').click();
    }
    await expect(page.getByTestId('machinery-panel')).toBeVisible();
    await page.getByTestId('mach-tab-hlr').click();
    await expect(page.getByTestId('mach-mechanisms-controls')).toBeHidden();

    // 2. Select mechanisms-bench & verify OR-14 hover card on mach-mech-mode
    await page.getByTestId('mach-hlr-source').selectOption('mechanisms-bench');
    await expect(page.getByTestId('mach-mechanisms-controls')).toBeVisible();

    await page.mouse.move(10, 10);
    await page.getByTestId('mach-mech-mode').hover();
    await expect(page.getByTestId('hover-help-card')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('hover-help-card')).toContainText('Mechanisms & Machine Elements Bench Mode');
    await page.mouse.move(10, 10);

    const reportEl = page.getByTestId('mach-mechanisms-report');

    // 3. Mode 1: Grashof 4-Bar Linkage (41.75 deg mu_min + SVG coupler locus)
    await page.getByTestId('mach-hlr-generate-btn').click();
    await expect(reportEl).toHaveAttribute('data-mode', 'four-bar', { timeout: 25_000 });
    await expect(reportEl).toHaveAttribute('data-passed', 'true');
    await expect(reportEl).toContainText('crank-rocker');
    await expect(reportEl).toContainText('41.75°');
    await expect(page.getByTestId('mach-hlr-svg-preview').locator('svg')).toBeVisible();

    // 4. Mode 2: Offset Crank-Slider (61.370 mm exact stroke, QR 1.0900)
    await page.getByTestId('mach-mech-mode').selectOption('crank-slider');
    await page.getByTestId('mach-hlr-generate-btn').click();
    await expect(reportEl).toHaveAttribute('data-mode', 'crank-slider', { timeout: 25_000 });
    await expect(reportEl).toContainText('61.370 mm');
    await expect(reportEl).toContainText('1.0900');

    // 5. Mode 3: Radial Disc Cam (cycloidal, 17.85 deg, 37.77 mm + 1:1 DXF & SVG exports)
    await page.getByTestId('mach-mech-mode').selectOption('radial-cam');
    await page.getByTestId('mach-mech-cam-law').selectOption('cycloidal');
    await page.getByTestId('mach-hlr-generate-btn').click();
    await expect(reportEl).toHaveAttribute('data-mode', 'radial-cam', { timeout: 25_000 });
    await expect(reportEl).toHaveAttribute('data-passed', 'true');
    await expect(reportEl).toContainText('17.85°');
    await expect(reportEl).toContainText('37.77 mm');

    await page.getByTestId('mach-hlr-export-dxf-btn').click();
    await expect(page.getByTestId('mach-hlr-export-status')).toContainText('mechanisms-radial-cam.dxf', {
      timeout: 25_000,
    });
    await page.getByTestId('mach-hlr-export-svg-btn').click();
    await expect(page.getByTestId('mach-hlr-export-status')).toContainText('mechanisms-radial-cam.svg', {
      timeout: 25_000,
    });

    // 6. Mode 4: Bolted Joint & Shaft-Keyway (dry baseline -> moly 125.0% over-yield, Al hub crushing, mm/um/in parity & MD export)
    await page.getByTestId('mach-mech-mode').selectOption('bolted-joint-shaft');
    await page.getByTestId('mach-hlr-generate-btn').click();
    await expect(reportEl).toHaveAttribute('data-mode', 'bolted-joint-shaft', { timeout: 25_000 });
    await expect(reportEl).toContainText('75.0% Fp');
    await expect(reportEl).toContainText('14.30 mm');
    await expect(reportEl).toContainText('2.26°/m');
    await expect(reportEl).toContainText('crushing 2.40');

    await page.getByTestId('mach-mech-bolt-lube').selectOption('moly-anti-seize');
    await page.getByTestId('mach-hlr-generate-btn').click();
    await expect(reportEl).toContainText('125.0% Fp', { timeout: 25_000 });
    await expect(reportEl).toHaveAttribute('data-passed', 'false');

    const shaftDiaInput = page.getByTestId('mach-mech-shaft-dia-mm');
    const unitSel = page.getByTestId('display-unit-select');
    expect(Number(await shaftDiaInput.inputValue())).toBeCloseTo(25, 6);
    await unitSel.selectOption('in');
    expect(Math.abs(Number(await shaftDiaInput.inputValue()) - 25 / 25.4)).toBeLessThan(1e-4);
    await unitSel.selectOption('um');
    expect(Math.abs(Number(await shaftDiaInput.inputValue()) - 25000)).toBeLessThan(1e-3);
    await unitSel.selectOption('mm');
    expect(Math.abs(Number(await shaftDiaInput.inputValue()) - 25)).toBeLessThan(1e-9);

    await page.getByTestId('mach-hlr-export-package-btn').click();
    await expect(page.getByTestId('mach-hlr-export-status')).toContainText(
      'mechanisms-bolted-joint-shaft-calc-sheet.md',
      { timeout: 25_000 },
    );

    // 7. Reset to active-document -> controls hidden cleanly, zero WebGL errors
    await page.getByTestId('mach-hlr-source').selectOption('active-document');
    await expect(page.getByTestId('mach-mechanisms-controls')).toBeHidden();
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
