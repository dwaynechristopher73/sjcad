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

test.describe('Wave 32 Phase 32B (Option A): Leathercraft Zipper-Channel/Corners & Rolled-Handle/D-Ring Box-X Studio & E-01 Offline', () => {
  test('exercises contextual visibility, BaseL1-L3 Full Closure Workbench PASS, 0.000 um parity on 5 linear inputs, Traps L17a/L18a/L20b/L21b/overload & recovery, reset wallet & E-01 offline', async ({
    context,
    page,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    // 1. Open LEATHER -> Studio -> Leathercraft; verify closure controls hidden on default wallet and non-closure templates (0 regression on isProd/isForm)
    await page.getByTestId('ribbon-tab-leather').click();
    await expect(page.getByTestId('studio-drawer')).toBeVisible();
    await page.getByTestId('studio-tab-leather').click();
    await expect(page.getByTestId('leather-closure-controls')).toBeHidden();
    await expect(page.getByTestId('leather-production-controls')).toBeHidden();
    await expect(page.getByTestId('leather-forming-controls')).toBeHidden();

    const templateSel = page.getByTestId('leather-template-select');
    await templateSel.selectOption('production-grading-lacing');
    await expect(page.getByTestId('leather-production-controls')).toBeVisible();
    await expect(page.getByTestId('leather-closure-controls')).toBeHidden();

    await templateSel.selectOption('forming-mold-seam');
    await expect(page.getByTestId('leather-forming-controls')).toBeVisible();
    await expect(page.getByTestId('leather-closure-controls')).toBeHidden();

    // 2. Select closure-handle-anchor & verify OR-14 hover card on leather-closure-mode
    await templateSel.selectOption('closure-handle-anchor');
    await expect(page.getByTestId('leather-closure-controls')).toBeVisible();
    await expect(page.getByTestId('leather-production-controls')).toBeHidden();
    await expect(page.getByTestId('leather-forming-controls')).toBeHidden();

    await page.mouse.move(10, 10);
    await page.getByTestId('leather-closure-mode').hover();
    await expect(page.getByTestId('hover-help-card')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('hover-help-card')).toContainText('Leather Closure & Handle Workbench Mode');
    await page.mouse.move(10, 10);

    // 3. Mode 1: full-closure-workbench nominal BaseL1/BaseL2/BaseL3 PASS + 4-pattern 2D SVG preview
    await page.getByTestId('leather-build-btn').click();
    const metricsEl = page.getByTestId('leather-closure-metrics');
    await expect(metricsEl).toBeVisible({ timeout: 25_000 });
    await expect(metricsEl).toHaveAttribute('data-mode', 'full-closure-workbench');
    await expect(metricsEl).toHaveAttribute('data-passed', 'true');
    await expect(metricsEl).toHaveAttribute('data-co2-blocked', 'false');
    await expect(metricsEl).toHaveAttribute('data-zipper-gauge', 'size-5');
    await expect(metricsEl).toHaveAttribute('data-foot-collision', 'false');
    await expect(metricsEl).toHaveAttribute('data-corner-status', 'ok');
    await expect(metricsEl).toHaveAttribute('data-handle-grain', 'ok');
    await expect(metricsEl).toHaveAttribute('data-handle-arch', 'ok');
    await expect(metricsEl).toHaveAttribute('data-bar-fit', 'ok');
    await expect(metricsEl).toHaveAttribute('data-anchor-status', 'ok');
    await expect(metricsEl).toHaveAttribute('data-anchor-sf', '2.813');
    await expect(metricsEl).toContainText('4 parts · PASS');
    await expect(page.getByTestId('leather-svg-preview').locator('svg')).toBeVisible();
    await expect(page.getByTestId('leather-closure-sheet-pre')).toContainText(
      '# Rolled-Handle & D-Ring Chape Closure Workbench Sheet (EQ-LEATH-018 / EQ-LEATH-019)',
    );

    // 4. Verify 0.000 um mm -> in -> um -> mm round-trip parity across all 5 linear closure controls
    const cornerRadiusInput = page.getByTestId('leather-closure-corner-radius-mm');
    const winClearInput = page.getByTestId('leather-closure-window-clear-mm');
    const handleCoreInput = page.getByTestId('leather-closure-handle-core-mm');
    const handleArchInput = page.getByTestId('leather-closure-handle-arch-mm');
    const chapeWidthInput = page.getByTestId('leather-closure-chape-width-mm');
    const unitSel = page.getByTestId('display-unit-select');

    expect(Number(await cornerRadiusInput.inputValue())).toBeCloseTo(25.0, 6);
    expect(Number(await winClearInput.inputValue())).toBeCloseTo(2.5, 6);
    expect(Number(await handleCoreInput.inputValue())).toBeCloseTo(10.0, 6);
    expect(Number(await handleArchInput.inputValue())).toBeCloseTo(75.0, 6);
    expect(Number(await chapeWidthInput.inputValue())).toBeCloseTo(25.0, 6);

    await unitSel.selectOption('in');
    expect(Math.abs(Number(await cornerRadiusInput.inputValue()) - 25.0 / 25.4)).toBeLessThan(1e-4);
    expect(Math.abs(Number(await winClearInput.inputValue()) - 2.5 / 25.4)).toBeLessThan(1e-4);
    expect(Math.abs(Number(await handleCoreInput.inputValue()) - 10.0 / 25.4)).toBeLessThan(1e-4);
    expect(Math.abs(Number(await handleArchInput.inputValue()) - 75.0 / 25.4)).toBeLessThan(1e-4);
    expect(Math.abs(Number(await chapeWidthInput.inputValue()) - 25.0 / 25.4)).toBeLessThan(1e-4);

    await unitSel.selectOption('um');
    expect(Math.abs(Number(await cornerRadiusInput.inputValue()) - 25_000)).toBeLessThan(1e-2);
    expect(Math.abs(Number(await winClearInput.inputValue()) - 2_500)).toBeLessThan(1e-2);
    expect(Math.abs(Number(await handleCoreInput.inputValue()) - 10_000)).toBeLessThan(1e-2);
    expect(Math.abs(Number(await handleArchInput.inputValue()) - 75_000)).toBeLessThan(1e-2);
    expect(Math.abs(Number(await chapeWidthInput.inputValue()) - 25_000)).toBeLessThan(1e-2);

    await unitSel.selectOption('mm');
    expect(Math.abs(Number(await cornerRadiusInput.inputValue()) - 25.0)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await winClearInput.inputValue()) - 2.5)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await handleCoreInput.inputValue()) - 10.0)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await handleArchInput.inputValue()) - 75.0)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await chapeWidthInput.inputValue()) - 25.0)).toBeLessThan(1e-9);

    // 5. Mode 2: zipper-channel-corners — Trap L17a (Cobra 5.0 mm standard foot hit) & Trap L18a (#8 12 mm corner teeth jam) + recovery
    const modeSel = page.getByTestId('leather-closure-mode');
    const gaugeSel = page.getByTestId('leather-closure-zipper-gauge');
    const footSel = page.getByTestId('leather-closure-presser-foot');

    await modeSel.selectOption('zipper-channel-corners');
    await gaugeSel.selectOption('size-5');
    await footSel.selectOption('standard-harness-5.0');
    await winClearInput.fill('2.0');
    await cornerRadiusInput.fill('0');
    await page.getByTestId('leather-build-btn').click();
    await expect(metricsEl).toHaveAttribute('data-mode', 'zipper-channel-corners', { timeout: 25_000 });
    await expect(metricsEl).toHaveAttribute('data-passed', 'false');
    await expect(metricsEl).toHaveAttribute('data-foot-collision', 'true');
    await expect(metricsEl).toHaveAttribute('data-corner-status', 'straight-ok');
    await expect(metricsEl).toContainText('2 parts · FAIL');
    await expect(metricsEl).toContainText('Foot HIT');

    await gaugeSel.selectOption('size-8');
    await footSel.selectOption('narrow-zipper-3.2');
    await winClearInput.fill('2.5');
    await cornerRadiusInput.fill('12');
    await page.getByTestId('leather-build-btn').click();
    await expect(metricsEl).toHaveAttribute('data-passed', 'false', { timeout: 25_000 });
    await expect(metricsEl).toHaveAttribute('data-zipper-gauge', 'size-8');
    await expect(metricsEl).toHaveAttribute('data-foot-collision', 'false');
    await expect(metricsEl).toHaveAttribute('data-corner-status', 'teeth-jam-fail');
    await expect(metricsEl).toContainText('teeth-jam-fail');

    await gaugeSel.selectOption('size-5');
    await cornerRadiusInput.fill('25');
    await page.getByTestId('leather-build-btn').click();
    await expect(metricsEl).toHaveAttribute('data-passed', 'true', { timeout: 25_000 });
    await expect(metricsEl).toHaveAttribute('data-corner-status', 'ok');
    await expect(metricsEl).toContainText('2 parts · PASS');

    // 6. Mode 3: handle-chape-anchor — Trap L20b (30 mm arch buckle) + Trap L21b (26.5 mm chape jam) + structural overload FAIL -> nominal PASS recovery
    const anchorSel = page.getByTestId('leather-closure-anchor-pattern');
    const loadInput = page.getByTestId('leather-closure-load-n');

    await modeSel.selectOption('handle-chape-anchor');
    await handleArchInput.fill('30');
    await chapeWidthInput.fill('26.5');
    await anchorSel.selectOption('double-bar');
    await loadInput.fill('1200');
    await page.getByTestId('leather-build-btn').click();
    await expect(metricsEl).toHaveAttribute('data-mode', 'handle-chape-anchor', { timeout: 25_000 });
    await expect(metricsEl).toHaveAttribute('data-passed', 'false');
    await expect(metricsEl).toHaveAttribute('data-handle-arch', 'underside-buckle-fail');
    await expect(metricsEl).toHaveAttribute('data-bar-fit', 'chape-jam-fail');
    await expect(metricsEl).toHaveAttribute('data-anchor-status', 'structural-overload-fail');
    await expect(metricsEl).toContainText('2 parts · FAIL');

    await handleArchInput.fill('75');
    await chapeWidthInput.fill('25');
    await anchorSel.selectOption('box-x');
    await loadInput.fill('400');
    await page.getByTestId('leather-build-btn').click();
    await expect(metricsEl).toHaveAttribute('data-passed', 'true', { timeout: 25_000 });
    await expect(metricsEl).toHaveAttribute('data-handle-arch', 'ok');
    await expect(metricsEl).toHaveAttribute('data-bar-fit', 'ok');
    await expect(metricsEl).toHaveAttribute('data-anchor-status', 'ok');
    await expect(metricsEl).toHaveAttribute('data-anchor-sf', '2.813');
    await expect(metricsEl).toContainText('2 parts · PASS');
    await expect(page.getByTestId('leather-svg-preview').locator('svg')).toBeVisible();

    // 7. Reset to wallet template -> closure controls hidden cleanly
    await templateSel.selectOption('wallet');
    await expect(page.getByTestId('leather-closure-controls')).toBeHidden();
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
