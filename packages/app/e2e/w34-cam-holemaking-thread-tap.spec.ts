import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, type Download, type Page } from '@playwright/test';

function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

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

async function readDownloadText(download: Download): Promise<string> {
  const filePath = await download.path();
  expect(filePath).not.toBeNull();
  return readFileSync(filePath!, 'utf8');
}

test.describe('Wave 34 Phase 34B (Option C): Holemaking, Helical Thread-Milling & Rigid-Tapping Bench, Unit Parity, Trap C8a/C12a, Bridgeport DRO & E-01 Offline', () => {
  test('exercises BaseC1/C2/C3 Haas PASS, 0.000 um parity on 2 linear inputs, Trap C8a & Trap C12a FAIL flips, Bridgeport DRO 0-G-code, reset 2d-contour & E-01 offline', async ({
    context,
    page,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    // 1. Open CAM Workbench; verify holemaking controls strictly hidden on default 2d-contour
    await page.getByTestId('ribbon-tab-cam').click();
    if (!(await page.getByTestId('cam-panel').isVisible())) {
      await page.getByTestId('open-cam-panel-btn').click();
    }
    await expect(page.getByTestId('cam-panel')).toBeVisible();
    await expect(page.getByTestId('cam-holemaking-controls')).toBeHidden();

    // 2. Select holemaking-thread-tap -> verify contextual controls unhide & OR-14 hover card
    await page.getByTestId('cam-strategy-select').selectOption('holemaking-thread-tap');
    await expect(page.getByTestId('cam-holemaking-controls')).toBeVisible();
    await expect(page.getByTestId('cam-workholding-controls')).toBeHidden();
    await expect(page.getByTestId('cam-highspeed-controls')).toBeHidden();

    await page.mouse.move(10, 10);
    await page.getByTestId('cam-hm-mode-select').hover();
    await expect(page.getByTestId('hover-help-card')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('hover-help-card')).toContainText('Holemaking Analysis Mode');
    await page.mouse.move(10, 10);

    // 3. Verify 0.000 um mm -> in -> um -> mm round-trip parity on both linear inputs (6.0, 22.0)
    const cutterIn = page.getByTestId('cam-hm-cutter-dia-mm');
    const depthIn = page.getByTestId('cam-hm-hole-depth-mm');
    const unitSel = page.getByTestId('display-unit-select');

    expect(Number(await cutterIn.inputValue())).toBeCloseTo(6.0, 6);
    expect(Number(await depthIn.inputValue())).toBeCloseTo(22.0, 6);

    await unitSel.selectOption('in');
    expect(Math.abs(Number(await cutterIn.inputValue()) - 6.0 / 25.4)).toBeLessThan(1e-4);
    expect(Math.abs(Number(await depthIn.inputValue()) - 22.0 / 25.4)).toBeLessThan(1e-4);

    await unitSel.selectOption('um');
    expect(Math.abs(Number(await cutterIn.inputValue()) - 6_000)).toBeLessThan(0.5);
    expect(Math.abs(Number(await depthIn.inputValue()) - 22_000)).toBeLessThan(0.5);

    await unitSel.selectOption('mm');
    expect(Math.abs(Number(await cutterIn.inputValue()) - 6.0)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await depthIn.inputValue()) - 22.0)).toBeLessThan(1e-9);

    // 4. Nominal Haas BaseC1/BaseC2/BaseC3 Full Holemaking Workbench PASS
    await page.getByTestId('cam-hm-mode-select').selectOption('full-holemaking-workbench');
    await page.getByTestId('cam-hm-machine-select').selectOption('haas-mini-mill');
    await page.getByTestId('cam-hm-thread-preset-select').selectOption('M10x1.5');
    await page.getByTestId('cam-hm-thread-side-select').selectOption('internal');
    await page.getByTestId('cam-hm-tap-style-select').selectOption('cutting-tap');
    await page.getByTestId('cam-generate-btn').click();

    const hmStat = page.getByTestId('cam-hm-status');
    const hmPre = page.getByTestId('cam-hm-preview');
    await expect(hmStat).toHaveAttribute('data-state', 'valid', { timeout: 20_000 });
    await expect(hmStat).toHaveAttribute('data-passed', 'true');
    await expect(hmStat).toHaveAttribute('data-feed-comp', '0.400');
    await expect(hmStat).toHaveAttribute('data-feed-status', 'ok');
    await expect(hmStat).toHaveAttribute('data-tap-status', 'ok');
    await expect(hmStat).toHaveAttribute('data-mow-mm', '10.3248');
    await expect(hmStat).toContainText('HOLEMAKING PASS');
    await expect(hmPre).toBeVisible();
    await expect(hmPre).toContainText('EQ-CAM-016');
    await expect(hmPre).toContainText('EQ-CAM-017');
    await expect(page.getByTestId('cam-toolpath-status')).toHaveAttribute('data-strategy', 'holemaking-thread-tap');
    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');

    // 5. Trap C8a Uncompensated Internal Feed Overload FAIL (Dc = 7.0, applyComp = false)
    await cutterIn.fill('7');
    await cutterIn.dispatchEvent('change');
    const compCb = page.getByTestId('cam-hm-apply-comp-cb');
    await compCb.uncheck();
    await page.getByTestId('cam-generate-btn').click();
    await expect(hmStat).toHaveAttribute('data-state', 'invalid', { timeout: 20_000 });
    await expect(hmStat).toHaveAttribute('data-passed', 'false');
    await expect(hmStat).toHaveAttribute('data-feed-status', 'edge-chip-overload-fail');
    await expect(hmStat).toContainText('HOLEMAKING FAIL');

    // 6. Trap C12a Tormach 1200 RPM Blind-Hole Overtravel Crash FAIL
    await compCb.check();
    await page.getByTestId('cam-hm-machine-select').selectOption('tormach-1100mx');
    await page.getByTestId('cam-hm-thread-preset-select').selectOption('M8x1.25');
    await cutterIn.fill('5');
    await cutterIn.dispatchEvent('change');
    await depthIn.fill('19.5');
    await depthIn.dispatchEvent('change');
    const tapRpmIn = page.getByTestId('cam-hm-tap-rpm');
    await tapRpmIn.fill('1200');
    await tapRpmIn.dispatchEvent('change');
    await page.getByTestId('cam-generate-btn').click();
    await expect(hmStat).toHaveAttribute('data-state', 'invalid', { timeout: 20_000 });
    await expect(hmStat).toHaveAttribute('data-passed', 'false');
    await expect(hmStat).toHaveAttribute('data-tap-status', 'blind-bottom-crash-fail');

    // 7. Bridgeport Series I Manual DRO-Only emission (OR-04: data-forbidden-tokens="0", .md, K-08 deterministic)
    await page.getByTestId('cam-hm-machine-select').selectOption('bridgeport-series-1');
    await page.getByTestId('cam-hm-thread-preset-select').selectOption('M10x1.5');
    await cutterIn.fill('6');
    await cutterIn.dispatchEvent('change');
    await depthIn.fill('22');
    await depthIn.dispatchEvent('change');
    await tapRpmIn.fill('250');
    await tapRpmIn.dispatchEvent('change');
    await page.getByTestId('cam-hm-emit-nc-btn').click();
    await expect(hmStat).toHaveAttribute('data-state', 'valid', { timeout: 20_000 });
    await expect(hmStat).toHaveAttribute('data-passed', 'true');
    await expect(hmStat).toHaveAttribute('data-forbidden-tokens', '0');
    await expect(hmStat).toContainText('bridgeport-series-1');
    await expect(hmStat).toContainText('.md');

    await page.getByTestId('cam-tab-post').click();
    const dlBtn = page.getByTestId('cam-download-btn');
    const [dl1] = await Promise.all([page.waitForEvent('download'), dlBtn.click()]);
    const md1 = await readDownloadText(dl1);
    const [dl2] = await Promise.all([page.waitForEvent('download'), dlBtn.click()]);
    const md2 = await readDownloadText(dl2);
    expect(dl1.suggestedFilename()).toMatch(/\.md$/);
    expect(md1).toContain('Bridgeport Series I');
    expect(md1).not.toMatch(/\b(?:G0?[0-3]|G1[789]|G2[01]|G4[039]|G5[3-9]|G6[45]|G73|G8[0134]|G9[014]|M0?[0-9]|M29|M30)\b/);
    expect(sha256(md1)).toBe(sha256(md2));

    // 8. Reset to 2d-contour -> hides cam-holemaking-controls cleanly
    await page.getByTestId('cam-tab-toolpaths').click();
    await page.getByTestId('cam-strategy-select').selectOption('2d-contour');
    await expect(page.getByTestId('cam-holemaking-controls')).toBeHidden();
    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');

    // 9. E-01 Offline Service Worker check under COOP/COEP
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
