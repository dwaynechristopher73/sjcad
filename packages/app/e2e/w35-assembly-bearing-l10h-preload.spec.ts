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

test.describe('Wave 35 Phase 35B (Option B): Rolling-Element Bearing ISO 281 L10h & Duplex Preload/Thermal Bench, Unit Parity & E-01 Offline', () => {
  test('exercises BaseB1/BaseB2 Full Workbench PASS + 1:1 SVG, 0.000 um parity on 3 linear inputs, DF + 2400 N preload-liftoff-fail, 1:1 SVG/DXF/MD export, reset & E-01 offline', async ({
    context,
    page,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    // 1. Open MACHINERY -> Machinery Workbench -> HLR 2D Drawing; verify bearings controls hidden on active-document
    await page.getByTestId('ribbon-tab-machinery').click();
    if (!(await page.getByTestId('machinery-panel').isVisible())) {
      await page.getByTestId('open-machinery-panel-btn').click();
    }
    await expect(page.getByTestId('machinery-panel')).toBeVisible();
    await page.getByTestId('mach-tab-hlr').click();
    await expect(page.getByTestId('mach-mechanisms-controls')).toBeHidden();
    await expect(page.getByTestId('mach-springs-controls')).toBeHidden();
    await expect(page.getByTestId('mach-bearings-controls')).toBeHidden();

    // 2. Select bearing-life-preload-bench -> verify contextual controls unhide & OR-14 hover card
    await page.getByTestId('mach-hlr-source').selectOption('bearing-life-preload-bench');
    await expect(page.getByTestId('mach-bearings-controls')).toBeVisible();
    await expect(page.getByTestId('mach-mechanisms-controls')).toBeHidden();
    await expect(page.getByTestId('mach-springs-controls')).toBeHidden();

    await page.mouse.move(10, 10);
    await page.getByTestId('mach-brg-mode').hover();
    await expect(page.getByTestId('hover-help-card')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('hover-help-card')).toContainText('Bearing ISO 281 & Preload Bench Mode');
    await page.mouse.move(10, 10);

    const reportEl = page.getByTestId('mach-bearings-report');
    const spanIn = page.getByTestId('mach-brg-span-mm');
    const shaftFitIn = page.getByTestId('mach-brg-shaft-fit-mm');
    const housingFitIn = page.getByTestId('mach-brg-housing-fit-mm');
    const axialLoadIn = page.getByTestId('mach-brg-axial-load-n');
    const unitSel = page.getByTestId('display-unit-select');

    // 3. Nominal BaseB1/BaseB2 Full Workbench PASS + 1:1 SVG preview
    await page.getByTestId('mach-hlr-generate-btn').click();
    await expect(reportEl).toHaveAttribute('data-mode', 'full-bearing-workbench', { timeout: 25_000 });
    await expect(reportEl).toHaveAttribute('data-passed', 'true');
    await expect(reportEl).toHaveAttribute('data-source-tag', 'reference-default');
    await expect(reportEl).toContainText('Bearings Lnmh=22559.0 h');
    await expect(reportEl).toContainText('PASS');
    await expect(page.getByTestId('mach-hlr-svg-preview').locator('svg')).toBeVisible();

    // 4. Verify 0.000 um mm -> in -> um -> mm round-trip parity on all 3 linear inputs (100, 0.010, 0.000)
    expect(Number(await spanIn.inputValue())).toBeCloseTo(100.0, 6);
    expect(Number(await shaftFitIn.inputValue())).toBeCloseTo(0.01, 6);
    expect(Number(await housingFitIn.inputValue())).toBeCloseTo(0.0, 6);

    await unitSel.selectOption('in');
    expect(Math.abs(Number(await spanIn.inputValue()) - 100.0 / 25.4)).toBeLessThan(1e-4);
    expect(Math.abs(Number(await shaftFitIn.inputValue()) - 0.01 / 25.4)).toBeLessThan(1e-5);
    expect(Math.abs(Number(await housingFitIn.inputValue()))).toBeLessThan(1e-9);

    await unitSel.selectOption('um');
    expect(Math.abs(Number(await spanIn.inputValue()) - 100_000)).toBeLessThan(0.5);
    expect(Math.abs(Number(await shaftFitIn.inputValue()) - 10)).toBeLessThan(0.05);
    expect(Math.abs(Number(await housingFitIn.inputValue()))).toBeLessThan(1e-9);

    await unitSel.selectOption('mm');
    expect(Math.abs(Number(await spanIn.inputValue()) - 100.0)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await shaftFitIn.inputValue()) - 0.01)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await housingFitIn.inputValue()))).toBeLessThan(1e-9);

    // 5. Switch to duplex-preload-thermal + DF + 2400 N heavy thrust -> preload-liftoff-fail FAIL
    await page.getByTestId('mach-brg-mode').selectOption('duplex-preload-thermal');
    await page.getByTestId('mach-brg-arrangement').selectOption('DF');
    await axialLoadIn.fill('2400');
    await axialLoadIn.dispatchEvent('change');
    await page.getByTestId('mach-hlr-generate-btn').click();
    await expect(reportEl).toHaveAttribute('data-mode', 'duplex-preload-thermal', { timeout: 25_000 });
    await expect(reportEl).toHaveAttribute('data-passed', 'false');
    await expect(reportEl).toContainText('Bearing B preload lift-off');
    await expect(reportEl).toContainText('FAIL');

    // 6. Export 1:1 AC1015 DXF, 1:1 SVG & Markdown calc sheet
    await page.getByTestId('mach-hlr-export-dxf-btn').click();
    await expect(page.getByTestId('mach-hlr-export-status')).toContainText('bearings-duplex-preload-thermal.dxf', {
      timeout: 25_000,
    });
    await page.getByTestId('mach-hlr-export-svg-btn').click();
    await expect(page.getByTestId('mach-hlr-export-status')).toContainText('bearings-duplex-preload-thermal.svg', {
      timeout: 25_000,
    });
    await page.getByTestId('mach-hlr-export-package-btn').click();
    await expect(page.getByTestId('mach-hlr-export-status')).toContainText(
      'bearings-duplex-preload-thermal-calc-sheet.md',
      { timeout: 25_000 },
    );

    // 7. Reset to active-document -> hides all 3 bench control groups cleanly, zero WebGL errors
    await page.getByTestId('mach-hlr-source').selectOption('active-document');
    await expect(page.getByTestId('mach-mechanisms-controls')).toBeHidden();
    await expect(page.getByTestId('mach-springs-controls')).toBeHidden();
    await expect(page.getByTestId('mach-bearings-controls')).toBeHidden();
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
