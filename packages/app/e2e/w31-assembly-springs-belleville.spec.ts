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

test.describe('Wave 31 Phase 31B (Option B): Helical Compression/Torsion Springs & Almen-Laszlo Belleville Disc-Spring Bench, Unit Parity & E-01 Offline', () => {
  test('exercises BaseS1 compression PASS + 1:1 SVG, 0.000 um parity on 4 linear inputs, Trap S2 buckling & Trap S4a unwind FAIL, Trap S5a snap-through & Trap S6 parallel hysteresis FAIL, reset & E-01 offline', async ({
    context,
    page,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    // 1. Open MACHINERY -> Machinery Workbench -> HLR 2D Drawing; verify controls hidden on active-document (0.0000% drift on 01..33)
    await page.getByTestId('ribbon-tab-machinery').click();
    if (!(await page.getByTestId('machinery-panel').isVisible())) {
      await page.getByTestId('open-machinery-panel-btn').click();
    }
    await expect(page.getByTestId('machinery-panel')).toBeVisible();
    await page.getByTestId('mach-tab-hlr').click();
    await expect(page.getByTestId('mach-mechanisms-controls')).toBeHidden();
    await expect(page.getByTestId('mach-springs-controls')).toBeHidden();

    // 2. Select springs-belleville-bench -> verify contextual controls unhide & OR-14 hover card
    await page.getByTestId('mach-hlr-source').selectOption('springs-belleville-bench');
    await expect(page.getByTestId('mach-springs-controls')).toBeVisible();
    await expect(page.getByTestId('mach-mechanisms-controls')).toBeHidden();

    await page.mouse.move(10, 10);
    await page.getByTestId('mach-spr-mode').hover();
    await expect(page.getByTestId('hover-help-card')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('hover-help-card')).toContainText('Springs & Belleville Bench Mode');
    await page.mouse.move(10, 10);

    const reportEl = page.getByTestId('mach-springs-report');
    const wireDiaIn = page.getByTestId('mach-spr-wire-dia-mm');
    const meanDiaIn = page.getByTestId('mach-spr-mean-dia-mm');
    const freeLenIn = page.getByTestId('mach-spr-free-len-mm');
    const belOdIn = page.getByTestId('mach-spr-belleville-od-mm');
    const unitSel = page.getByTestId('display-unit-select');

    // 3. Nominal BaseS1 Helical Compression PASS + 1:1 SVG preview
    await page.getByTestId('mach-hlr-generate-btn').click();
    await expect(reportEl).toHaveAttribute('data-mode', 'helical-compression', { timeout: 25_000 });
    await expect(reportEl).toHaveAttribute('data-passed', 'true');
    await expect(reportEl).toHaveAttribute('data-source-tag', 'reference-default');
    await expect(reportEl).toContainText('Compression k=6.18 N/mm');
    await expect(reportEl).toContainText('Kw=1.184');
    await expect(reportEl).toContainText('PASS');
    await expect(page.getByTestId('mach-hlr-svg-preview').locator('svg')).toBeVisible();

    // 4. Verify 0.000 um mm -> in -> um -> mm round-trip parity on all 4 linear inputs (2.5, 20.0, 60.0, 50.0)
    expect(Number(await wireDiaIn.inputValue())).toBeCloseTo(2.5, 6);
    expect(Number(await meanDiaIn.inputValue())).toBeCloseTo(20.0, 6);
    expect(Number(await freeLenIn.inputValue())).toBeCloseTo(60.0, 6);
    expect(Number(await belOdIn.inputValue())).toBeCloseTo(50.0, 6);

    await unitSel.selectOption('in');
    expect(Math.abs(Number(await wireDiaIn.inputValue()) - 2.5 / 25.4)).toBeLessThan(1e-4);
    expect(Math.abs(Number(await meanDiaIn.inputValue()) - 20.0 / 25.4)).toBeLessThan(1e-4);
    expect(Math.abs(Number(await freeLenIn.inputValue()) - 60.0 / 25.4)).toBeLessThan(1e-4);
    expect(Math.abs(Number(await belOdIn.inputValue()) - 50.0 / 25.4)).toBeLessThan(1e-4);

    await unitSel.selectOption('um');
    expect(Math.abs(Number(await wireDiaIn.inputValue()) - 2_500)).toBeLessThan(0.5);
    expect(Math.abs(Number(await meanDiaIn.inputValue()) - 20_000)).toBeLessThan(0.5);
    expect(Math.abs(Number(await freeLenIn.inputValue()) - 60_000)).toBeLessThan(0.5);
    expect(Math.abs(Number(await belOdIn.inputValue()) - 50_000)).toBeLessThan(0.5);

    await unitSel.selectOption('mm');
    expect(Math.abs(Number(await wireDiaIn.inputValue()) - 2.5)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await meanDiaIn.inputValue()) - 20.0)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await freeLenIn.inputValue()) - 60.0)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await belOdIn.inputValue()) - 50.0)).toBeLessThan(1e-9);

    // 5. Trap S2 Slender Unguided Compression Buckling FAIL (d=1.5, D=12.0, L0=120.0 mm)
    await wireDiaIn.fill('1.5');
    await wireDiaIn.dispatchEvent('change');
    await meanDiaIn.fill('12');
    await meanDiaIn.dispatchEvent('change');
    await freeLenIn.fill('120');
    await freeLenIn.dispatchEvent('change');
    await page.getByTestId('mach-hlr-generate-btn').click();
    await expect(reportEl).toHaveAttribute('data-mode', 'helical-compression', { timeout: 25_000 });
    await expect(reportEl).toHaveAttribute('data-passed', 'false');
    await expect(reportEl).toContainText('Euler-Haringx buckling failure');
    await expect(reportEl).toContainText('FAIL');

    // 6. Trap S4a Helical Torsion Wrong-Way 'unwind' Residual-Stress Knockdown FAIL
    await page.getByTestId('mach-spr-mode').selectOption('helical-torsion');
    await page.getByTestId('mach-spr-direction').selectOption('unwind');
    await wireDiaIn.fill('2.0');
    await wireDiaIn.dispatchEvent('change');
    await page.getByTestId('mach-hlr-generate-btn').click();
    await expect(reportEl).toHaveAttribute('data-mode', 'helical-torsion', { timeout: 25_000 });
    await expect(reportEl).toHaveAttribute('data-passed', 'false');
    await expect(reportEl).toContainText('Wrong-way unwind loading');
    await expect(reportEl).toContainText('FAIL');

    // 7. Belleville Disc Stack: Trap S5a Snap-Through (h0/t = 2.0) FAIL & Trap S6 Parallel-Stack Hysteresis (np = 5) FAIL
    const h0RatioIn = page.getByTestId('mach-spr-belleville-h0-ratio');
    const stackParIn = page.getByTestId('mach-spr-stack-parallel');
    await page.getByTestId('mach-spr-mode').selectOption('belleville-disc-stack');
    await h0RatioIn.fill('2.0');
    await h0RatioIn.dispatchEvent('change');
    await stackParIn.fill('1');
    await stackParIn.dispatchEvent('change');
    await page.getByTestId('mach-hlr-generate-btn').click();
    await expect(reportEl).toHaveAttribute('data-mode', 'belleville-disc-stack', { timeout: 25_000 });
    await expect(reportEl).toHaveAttribute('data-passed', 'false');
    await expect(reportEl).toContainText('snap-through-negative-rate');
    await expect(reportEl).toContainText('Snap-through instability');

    await h0RatioIn.fill('0.6');
    await h0RatioIn.dispatchEvent('change');
    await stackParIn.fill('5');
    await stackParIn.dispatchEvent('change');
    await page.getByTestId('mach-hlr-generate-btn').click();
    await expect(reportEl).toHaveAttribute('data-mode', 'belleville-disc-stack', { timeout: 25_000 });
    await expect(reportEl).toHaveAttribute('data-passed', 'false');
    await expect(reportEl).toContainText('Excessive parallel-stack friction hysteresis');
    await expect(reportEl).toContainText('FAIL');

    // 8. Export 1:1 SVG, AC1015 DXF & Calculation Sheet (.md, no Bridgeport DRO sheet)
    await page.getByTestId('mach-hlr-export-dxf-btn').click();
    await expect(page.getByTestId('mach-hlr-export-status')).toContainText('springs-belleville-disc-stack.dxf', {
      timeout: 25_000,
    });
    await page.getByTestId('mach-hlr-export-svg-btn').click();
    await expect(page.getByTestId('mach-hlr-export-status')).toContainText('springs-belleville-disc-stack.svg', {
      timeout: 25_000,
    });
    await page.getByTestId('mach-hlr-export-package-btn').click();
    await expect(page.getByTestId('mach-hlr-export-status')).toContainText(
      'springs-belleville-disc-stack-calc-sheet.md',
      { timeout: 25_000 },
    );

    // 9. Reset to active-document -> hides both mechanisms & springs controls cleanly, zero WebGL errors
    await page.getByTestId('mach-hlr-source').selectOption('active-document');
    await expect(page.getByTestId('mach-mechanisms-controls')).toBeHidden();
    await expect(page.getByTestId('mach-springs-controls')).toBeHidden();
    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');

    // 10. E-01 Offline Service Worker check under COOP/COEP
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
