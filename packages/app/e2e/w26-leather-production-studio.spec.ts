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

test.describe('Wave 26 Phase 26B (Option A): Leathercraft Production Studio (Contoured Frustum, Graded Yield, Lacing/Spiral Disc, Fastener Stackup) & E-01 Offline', () => {
  test('exercises all 4 production modes, 41.0 mm stitch diff, 4.60x interlock, 2-yard splice, PASS/bottomed-out flip, 0.000 um parity, OR-14 & E-01 offline', async ({
    context,
    page,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    // 1. Open LEATHER -> Studio -> Leathercraft; verify production controls hidden by default (0.0000% drift on 01..28)
    await page.getByTestId('ribbon-tab-leather').click();
    await expect(page.getByTestId('studio-drawer')).toBeVisible();
    await page.getByTestId('studio-tab-leather').click();
    await expect(page.getByTestId('leather-production-controls')).toBeHidden();

    // 2. Select production-grading-lacing & verify OR-14 hover card on leather-prod-mode
    await page.getByTestId('leather-template-select').selectOption('production-grading-lacing');
    await expect(page.getByTestId('leather-production-controls')).toBeVisible();

    await page.mouse.move(10, 10);
    await page.getByTestId('leather-prod-mode').hover();
    await expect(page.getByTestId('hover-help-card')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('hover-help-card')).toContainText('Leather Production Mode');
    await page.mouse.move(10, 10);

    // 3. Mode 1: contoured-belt (US 36, 10 deg -> exact 41.0 mm stitch diff + SVG preview)
    await page.getByTestId('leather-build-btn').click();
    const metricsEl = page.getByTestId('leather-production-metrics');
    await expect(metricsEl).toBeVisible({ timeout: 25_000 });
    await expect(metricsEl).toHaveAttribute('data-mode', 'contoured-belt');
    await expect(metricsEl).toHaveAttribute('data-stitch-diff-mm', '41.001');
    await expect(metricsEl).toHaveAttribute('data-interlock-gain', '4.60');
    await expect(metricsEl).toContainText('ΔStitch 41.0 mm');
    await expect(page.getByTestId('leather-svg-preview').locator('svg')).toBeVisible();
    await expect(page.getByTestId('leather-production-sheet-pre')).toContainText(
      '# Leather Production Cut-Sheet & BOM',
    );

    // 4. Mode 2: graded-size-run (Double Bend 4.60x interlock + Zero-Fabrication BOM)
    await page.getByTestId('leather-prod-mode').selectOption('graded-size-run');
    await page.getByTestId('leather-build-btn').click();
    await expect(metricsEl).toHaveAttribute('data-mode', 'graded-size-run', { timeout: 25_000 });
    await expect(metricsEl).toHaveAttribute('data-hide-cut-region', 'double-bend');
    await expect(metricsEl).toHaveAttribute('data-hides-required', '1');
    await expect(metricsEl).toHaveAttribute('data-interlock-gain', '4.60');
    await expect(metricsEl).toHaveAttribute('data-cost-status', 'unpriced_todo_owner');
    await expect(metricsEl).toHaveAttribute('data-tonnage-status', 'unknown_factor');
    await expect(metricsEl).toContainText('Interlock 4.60×');
    await expect(page.getByTestId('leather-production-sheet-pre')).toContainText(
      'UNPRICED (TODO-OWNER',
    );

    // 5. Mode 3: lacing-spiral-disc (2-yard splice schedule + spiral disc SVG preview)
    await page.getByTestId('leather-prod-mode').selectOption('lacing-spiral-disc');
    await page.getByTestId('leather-build-btn').click();
    await expect(metricsEl).toHaveAttribute('data-mode', 'lacing-spiral-disc', { timeout: 25_000 });
    const strandCount = Number(await metricsEl.getAttribute('data-strand-count'));
    const spliceCount = Number(await metricsEl.getAttribute('data-splice-count'));
    const discOdMm = Number(await metricsEl.getAttribute('data-spiral-disc-od-mm'));
    expect(strandCount).toBeGreaterThanOrEqual(2);
    expect(spliceCount).toBeGreaterThanOrEqual(1);
    expect(discOdMm).toBeGreaterThan(80);
    await expect(page.getByTestId('leather-svg-preview').locator('svg')).toBeVisible();

    // 6. Mode 4: fastener-stackup PASS (6.4 mm Chicago screw -> 4.7625 mm post), 0.000 um unit parity & bottomed-out FAIL flip (3.2 mm)
    await page.getByTestId('leather-prod-mode').selectOption('fastener-stackup');
    await page.getByTestId('leather-build-btn').click();
    await expect(metricsEl).toHaveAttribute('data-mode', 'fastener-stackup', { timeout: 25_000 });
    await expect(metricsEl).toHaveAttribute('data-post-fit-status', 'ok');
    await expect(metricsEl).toHaveAttribute('data-recommended-post-mm', '4.7625');
    await expect(metricsEl).toContainText('Post PASS (ok)');

    const stackInput = page.getByTestId('leather-prod-stack-mm');
    const unitSel = page.getByTestId('display-unit-select');
    expect(Number(await stackInput.inputValue())).toBeCloseTo(6.4, 6);
    await unitSel.selectOption('in');
    expect(Math.abs(Number(await stackInput.inputValue()) - 6.4 / 25.4)).toBeLessThan(1e-5);
    await unitSel.selectOption('um');
    expect(Math.abs(Number(await stackInput.inputValue()) - 6400)).toBeLessThan(1e-3);
    await unitSel.selectOption('mm');
    expect(Math.abs(Number(await stackInput.inputValue()) - 6.4)).toBeLessThan(1e-9);

    await stackInput.fill('3.2');
    await page.getByTestId('leather-build-btn').click();
    await expect(metricsEl).toHaveAttribute('data-post-fit-status', 'bottomed-out', {
      timeout: 25_000,
    });
    await expect(metricsEl).toContainText('Post FAIL (bottomed-out)');

    // 7. Reset to wallet template -> production controls hidden cleanly
    await page.getByTestId('leather-template-select').selectOption('wallet');
    await expect(page.getByTestId('leather-production-controls')).toBeHidden();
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
