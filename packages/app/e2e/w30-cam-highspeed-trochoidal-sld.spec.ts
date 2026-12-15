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

test.describe('Wave 30 Phase 30B (Option C): High-Speed Trochoidal/RCTF, Endmill Deflection & Altintas-Budak Chatter SLD, Unit Parity, Bridgeport DRO & E-01 Offline', () => {
  test('exercises BaseA1/BaseB1 Haas PASS, 0.000 um parity on 4 linear inputs, Corner Choke & Rubbing FAIL flips, Bridgeport DRO 0-G-code, reset 2d-contour & E-01 offline', async ({
    context,
    page,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    // 1. Open CAM Workbench; verify high-speed controls strictly hidden on default 2d-contour (0.0000% drift on 01..32)
    await page.getByTestId('ribbon-tab-cam').click();
    if (!(await page.getByTestId('cam-panel').isVisible())) {
      await page.getByTestId('open-cam-panel-btn').click();
    }
    await expect(page.getByTestId('cam-panel')).toBeVisible();
    await expect(page.getByTestId('cam-highspeed-controls')).toBeHidden();

    // 2. Select highspeed-trochoidal-sld -> verify contextual controls unhide & OR-14 hover card
    await page.getByTestId('cam-strategy-select').selectOption('highspeed-trochoidal-sld');
    await expect(page.getByTestId('cam-highspeed-controls')).toBeVisible();
    await expect(page.getByTestId('cam-workholding-controls')).toBeHidden();

    await page.mouse.move(10, 10);
    await page.getByTestId('cam-hs-mode-select').hover();
    await expect(page.getByTestId('hover-help-card')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('hover-help-card')).toContainText('High-Speed CAM Analysis Mode');
    await page.mouse.move(10, 10);

    // 3. Verify 0.000 um mm -> in -> um -> mm round-trip parity on all 4 linear inputs
    const slotWIn = page.getByTestId('cam-hs-slot-width-mm');
    const slotLIn = page.getByTestId('cam-hs-slot-length-mm');
    const cornerRIn = page.getByTestId('cam-hs-corner-radius-mm');
    const stickoutIn = page.getByTestId('cam-hs-stickout-mm');
    const unitSel = page.getByTestId('display-unit-select');

    expect(Number(await slotWIn.inputValue())).toBeCloseTo(16.0, 6);
    expect(Number(await slotLIn.inputValue())).toBeCloseTo(60.0, 6);
    expect(Number(await cornerRIn.inputValue())).toBeCloseTo(12.0, 6);
    expect(Number(await stickoutIn.inputValue())).toBeCloseTo(32.0, 6);

    await unitSel.selectOption('in');
    expect(Math.abs(Number(await slotWIn.inputValue()) - 16.0 / 25.4)).toBeLessThan(1e-4);
    expect(Math.abs(Number(await slotLIn.inputValue()) - 60.0 / 25.4)).toBeLessThan(1e-4);
    expect(Math.abs(Number(await cornerRIn.inputValue()) - 12.0 / 25.4)).toBeLessThan(1e-4);
    expect(Math.abs(Number(await stickoutIn.inputValue()) - 32.0 / 25.4)).toBeLessThan(1e-4);

    await unitSel.selectOption('um');
    expect(Math.abs(Number(await slotWIn.inputValue()) - 16_000)).toBeLessThan(0.5);
    expect(Math.abs(Number(await slotLIn.inputValue()) - 60_000)).toBeLessThan(0.5);
    expect(Math.abs(Number(await cornerRIn.inputValue()) - 12_000)).toBeLessThan(0.5);
    expect(Math.abs(Number(await stickoutIn.inputValue()) - 32_000)).toBeLessThan(0.5);

    await unitSel.selectOption('mm');
    expect(Math.abs(Number(await slotWIn.inputValue()) - 16.0)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await slotLIn.inputValue()) - 60.0)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await cornerRIn.inputValue()) - 12.0)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await stickoutIn.inputValue()) - 32.0)).toBeLessThan(1e-9);

    // 4. Configure BaseA1/BaseB1 Haas Mini Mill Al 6061-T6 healthy PASS (endmill-flat-10mm, stepdown=8.0, stepover=1.0)
    await page.getByTestId('cam-tool-select').selectOption('endmill-flat-10mm');
    await page.getByTestId('cam-material-select').selectOption('al-6061-t6');
    const stepdownIn = page.getByTestId('cam-stepdown');
    const stepoverIn = page.getByTestId('cam-stepover');
    await stepdownIn.fill('8');
    await stepdownIn.dispatchEvent('change');
    await stepoverIn.fill('1');
    await stepoverIn.dispatchEvent('change');
    await page.getByTestId('cam-hs-mode-select').selectOption('full-highspeed-workbench');
    await page.getByTestId('cam-hs-machine-select').selectOption('haas-mini-mill');
    await page.getByTestId('cam-hs-substrate-select').selectOption('carbide');
    await page.getByTestId('cam-generate-btn').click();

    const hsStat = page.getByTestId('cam-hs-status');
    const hsPre = page.getByTestId('cam-hs-preview');
    await expect(hsStat).toHaveAttribute('data-state', 'valid', { timeout: 20_000 });
    await expect(hsStat).toHaveAttribute('data-passed', 'true');
    await expect(hsStat).toHaveAttribute('data-rctf', '1.667');
    await expect(hsStat).toHaveAttribute('data-corner-status', 'ok');
    await expect(hsStat).toHaveAttribute('data-chatter-status', 'stable-lobe-pocket');
    await expect(hsStat).toHaveAttribute('data-sweet-rpm', '10000');
    await expect(hsStat).toHaveAttribute('data-frf-calibrated', 'false');
    await expect(hsStat).toContainText('HS CAM PASS');
    await expect(hsPre).toBeVisible();
    await expect(hsPre).toContainText('EQ-CAM-014');
    await expect(hsPre).toContainText('REFERENCE-DEFAULT FRF');
    await expect(page.getByTestId('cam-toolpath-status')).toHaveAttribute('data-strategy', 'highspeed-trochoidal-sld');
    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');

    // 5. Trap C2b Corner Choke FAIL flip (R_c = 5.1 mm <= 1.05 * R_t = 5.25 mm)
    await cornerRIn.fill('5.1');
    await cornerRIn.dispatchEvent('change');
    await page.getByTestId('cam-generate-btn').click();
    await expect(hsStat).toHaveAttribute('data-state', 'invalid', { timeout: 20_000 });
    await expect(hsStat).toHaveAttribute('data-passed', 'false');
    await expect(hsStat).toHaveAttribute('data-corner-status', 'corner-choke-fail');
    await expect(hsStat).toContainText('HS CAM FAIL');

    // 6. Trap C1a Uncompensated Rubbing FAIL flip (316L stainless, stepover=0.8 mm, applyRctf=false)
    await cornerRIn.fill('12');
    await cornerRIn.dispatchEvent('change');
    await page.getByTestId('cam-material-select').selectOption('stainless-304-316l');
    await stepoverIn.fill('0.8');
    await stepoverIn.dispatchEvent('change');
    const rctfCb = page.getByTestId('cam-hs-apply-rctf-cb');
    await rctfCb.uncheck();
    await page.getByTestId('cam-generate-btn').click();
    await expect(hsStat).toHaveAttribute('data-state', 'invalid', { timeout: 20_000 });
    await expect(hsStat).toHaveAttribute('data-passed', 'false');
    await expect(hsStat).toHaveAttribute('data-rctf', '1.000');
    await expect(hsPre).toContainText('rubbing-work-hardening-fail');

    // 7. Bridgeport Series I Manual DRO-Only emission (OR-04: data-forbidden-tokens="0", .md, dual mm/in, K-08 deterministic)
    await page.getByTestId('cam-material-select').selectOption('al-6061-t6');
    await rctfCb.check();
    await stepdownIn.fill('3');
    await stepdownIn.dispatchEvent('change');
    await stepoverIn.fill('1');
    await stepoverIn.dispatchEvent('change');
    await page.getByTestId('cam-hs-machine-select').selectOption('bridgeport-series-1');
    await page.getByTestId('cam-hs-emit-nc-btn').click();
    await expect(hsStat).toHaveAttribute('data-state', 'valid', { timeout: 20_000 });
    await expect(hsStat).toHaveAttribute('data-passed', 'true');
    await expect(hsStat).toHaveAttribute('data-forbidden-tokens', '0');
    await expect(hsStat).toContainText('bridgeport-series-1');
    await expect(hsStat).toContainText('.md');

    await page.getByTestId('cam-tab-post').click();
    const dlBtn = page.getByTestId('cam-download-btn');
    const [dl1] = await Promise.all([page.waitForEvent('download'), dlBtn.click()]);
    const md1 = await readDownloadText(dl1);
    const [dl2] = await Promise.all([page.waitForEvent('download'), dlBtn.click()]);
    const md2 = await readDownloadText(dl2);
    expect(dl1.suggestedFilename()).toMatch(/\.md$/);
    expect(md1).toContain('60.000 x 16.000');
    expect(md1).toContain('2.3622 x 0.6299');
    expect(md1).not.toMatch(/\b(?:G0?[0-3]|G1[789]|G2[01]|G4[039]|G5[3-9]|G6[45]|G80|G9[014]|M0?[0-9]|M30)\b/);
    expect(sha256(md1)).toBe(sha256(md2));

    // 8. Reset to 2d-contour -> hides cam-highspeed-controls cleanly
    await page.getByTestId('cam-tab-toolpaths').click();
    await page.getByTestId('cam-strategy-select').selectOption('2d-contour');
    await expect(page.getByTestId('cam-highspeed-controls')).toBeHidden();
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
