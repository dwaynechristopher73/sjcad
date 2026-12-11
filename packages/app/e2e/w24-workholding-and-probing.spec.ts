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

test.describe('Wave 24 Phase 24B (Option C): Multi-Setup Workholding & CNC Probing / Bridgeport DRO, Unit Parity, OR-14 & E-01 Offline', () => {
  test('plans Soft Jaws Op10->Op20 G54/G55, emits Haas Renishaw 7/7, PathPilot G38.2 & Bridgeport 0-G-code DRO, proves 0.000 um parity, OR-14 & E-01 offline', async ({
    context,
    page,
  }) => {
    test.setTimeout(60_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    // 1. Open CAM Workbench; verify workholding controls strictly hidden on default 2d-contour
    await page.getByTestId('ribbon-tab-cam').click();
    if (!(await page.getByTestId('cam-panel').isVisible())) {
      await page.getByTestId('open-cam-panel-btn').click();
    }
    await expect(page.getByTestId('cam-panel')).toBeVisible();
    await expect(page.getByTestId('cam-workholding-controls')).toBeHidden();

    // 2. Select Multi-Setup Workholding & Probing -> verify contextual controls unhide & OR-14 hover card
    await page.getByTestId('cam-strategy-select').selectOption('workholding-and-probing');
    await expect(page.getByTestId('cam-workholding-controls')).toBeVisible();

    await page.mouse.move(10, 10);
    await page.getByTestId('cam-wh-fixture-kind').hover();
    await expect(page.getByTestId('hover-help-card')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('hover-help-card')).toContainText('Workholding Fixture Type');
    await page.mouse.move(10, 10);

    // 3. Configure Soft Jaws + Haas Mini Mill + Op10 -> Op20 X-Flip 180° (G54/G55) & Generate
    await page.getByTestId('cam-wh-fixture-kind').selectOption('soft-jaws');
    await page.getByTestId('cam-wh-machine-select').selectOption('haas-mini-mill');
    await page.getByTestId('cam-wh-flip-mode').selectOption('flip-x-180-g55');
    await page.getByTestId('cam-generate-btn').click();

    const whStat = page.getByTestId('cam-wh-status');
    await expect(whStat).toHaveAttribute('data-state', 'valid', { timeout: 20_000 });
    await expect(whStat).toHaveAttribute('data-setups', '2');
    await expect(whStat).toHaveAttribute('data-wcs', 'G54/G55');
    await expect(whStat).toHaveAttribute('data-collisions', '0');
    await expect(whStat).toHaveAttribute('data-envelope', 'true');

    // 4. Verify mm -> in -> um -> mm 0.000 um parity on cam-wh-jaw-step-mm & cam-wh-probe-tip-mm
    const jawIn = page.getByTestId('cam-wh-jaw-step-mm');
    const tipIn = page.getByTestId('cam-wh-probe-tip-mm');
    const unitSel = page.getByTestId('display-unit-select');
    expect(Number(await jawIn.inputValue())).toBeCloseTo(6.35, 6);
    expect(Number(await tipIn.inputValue())).toBeCloseTo(6.0, 6);

    await unitSel.selectOption('in');
    expect(Math.abs(Number(await jawIn.inputValue()) - 6.35 / 25.4)).toBeLessThan(1e-4);
    expect(Math.abs(Number(await tipIn.inputValue()) - 6.0 / 25.4)).toBeLessThan(1e-4);

    await unitSel.selectOption('um');
    expect(Math.abs(Number(await jawIn.inputValue()) - 6350)).toBeLessThan(0.5);
    expect(Math.abs(Number(await tipIn.inputValue()) - 6000)).toBeLessThan(0.5);

    await unitSel.selectOption('mm');
    expect(Math.abs(Number(await jawIn.inputValue()) - 6.35)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await tipIn.inputValue()) - 6.0)).toBeLessThan(1e-9);

    // 5. Emit Haas NGC Renishaw WIPS bore-boss-center -> 7/7 PASS, M05, 0 M03
    await page.getByTestId('cam-wh-probe-dialect').selectOption('haas-renishaw');
    await page.getByTestId('cam-wh-probe-cycle').selectOption('bore-boss-center');
    await page.getByTestId('cam-wh-emit-probe-btn').click();
    await expect(whStat).toHaveAttribute('data-dialect', 'haas-renishaw', { timeout: 20_000 });
    await expect(whStat).toHaveAttribute('data-passed', 'true');
    await expect(whStat).toContainText('safety 7/7');
    const preview = page.getByTestId('cam-wh-preview');
    await expect(preview).toBeVisible();
    const haasPreview = (await preview.textContent()) ?? '';
    expect(haasPreview).toContain('G65 P9832');
    expect(haasPreview).toContain('G65 P9814');
    expect(haasPreview).toContain('G65 P9833');
    expect(haasPreview).toContain('M05');
    expect(haasPreview).not.toMatch(/\bM0?[34]\b/);

    // 6. Emit PathPilot / LinuxCNC G38.2 + G10 L20
    await page.getByTestId('cam-wh-probe-dialect').selectOption('linuxcnc-g38');
    await page.getByTestId('cam-wh-probe-cycle').selectOption('corner-xy-pickup');
    await page.getByTestId('cam-wh-emit-probe-btn').click();
    await expect(whStat).toHaveAttribute('data-dialect', 'linuxcnc-g38', { timeout: 20_000 });
    await expect(whStat).toHaveAttribute('data-passed', 'true');
    const lcPreview = (await preview.textContent()) ?? '';
    expect(lcPreview).toContain('G38.2');
    expect(lcPreview).toContain('G10 L20');

    // 7. Emit Bridgeport Series I 0.200 in (5.08 mm) edge-finder DRO sheet -> 0 G/M tokens + K-08 deterministic download
    await page.getByTestId('cam-wh-machine-select').selectOption('bridgeport-series-1');
    await page.getByTestId('cam-wh-probe-dialect').selectOption('bridgeport-edge-finder-dro');
    await page.getByTestId('cam-wh-probe-cycle').selectOption('corner-xy-pickup');
    await tipIn.fill('5.08');
    await tipIn.dispatchEvent('change');
    await page.getByTestId('cam-wh-emit-probe-btn').click();
    await expect(whStat).toHaveAttribute('data-dialect', 'bridgeport-edge-finder-dro', { timeout: 20_000 });
    await expect(whStat).toHaveAttribute('data-passed', 'true');
    await expect(whStat).toHaveAttribute('data-forbidden-tokens', '0');

    // Download twice via Post tab Download button to prove K-08 byte-identical .md & 0 G/M tokens
    await page.getByTestId('cam-tab-post').click();
    const dlBtn = page.getByTestId('cam-download-btn');
    const [dl1] = await Promise.all([page.waitForEvent('download'), dlBtn.click()]);
    const md1 = await readDownloadText(dl1);
    const [dl2] = await Promise.all([page.waitForEvent('download'), dlBtn.click()]);
    const md2 = await readDownloadText(dl2);
    expect(dl1.suggestedFilename()).toMatch(/\.md$/);
    expect(md1).toContain('2.5400 mm');
    expect(md1).toContain('0.10000 in');
    expect(md1).toContain('Op10 to Op20 Flip-Datum Coordinate Transfer');
    expect(md1).not.toMatch(/\b(?:G0?[0-3]|G38|G5[3-9]|G65|M0?[0-6]|M30)\b/);
    expect(sha256(md1)).toBe(sha256(md2));

    // 8. Restore 2d-contour -> hides cam-workholding-controls cleanly
    await page.getByTestId('cam-tab-toolpaths').click();
    await page.getByTestId('cam-strategy-select').selectOption('2d-contour');
    await expect(page.getByTestId('cam-workholding-controls')).toBeHidden();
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
