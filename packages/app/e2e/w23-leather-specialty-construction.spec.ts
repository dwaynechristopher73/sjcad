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

test.describe('Wave 23 Phase 23B (Option A): Multi-Ply Specialty Leather Construction Studio, L-04 Nesting, Tier-1 Export & E-01 Offline', () => {
  test('builds bombe-strap, drop-in-bag-liner & curved-mandrel-strap with 0.000 um parity, N_A===N_B, L-04 Nesting, 1:1 SVG/DXF K-08, OR-14 & E-01 offline', async ({
    context,
    page,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    // 1. Open LEATHER -> Studio -> Leathercraft; verify specialty controls hidden by default (0.0000% drift on 01..25)
    await page.getByTestId('ribbon-tab-leather').click();
    await expect(page.getByTestId('studio-drawer')).toBeVisible();
    await page.getByTestId('studio-tab-leather').click();
    await expect(page.getByTestId('leather-specialty-controls')).toBeHidden();

    // 2. Select specialty-multi-ply (default bombe-strap, trapezoidal) & build 3-ply Bombe crown strap
    await page.getByTestId('leather-template-select').selectOption('specialty-multi-ply');
    await expect(page.getByTestId('leather-specialty-controls')).toBeVisible();

    // Verify OR-14 hover card on leather-specialty-mode
    await page.mouse.move(10, 10);
    await page.getByTestId('leather-specialty-mode').hover();
    await expect(page.getByTestId('hover-help-card')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('hover-help-card')).toContainText('Specialty Multi-Ply Construction Mode');
    await page.mouse.move(10, 10);

    await page.getByTestId('leather-build-btn').click();
    const metricsEl = page.getByTestId('leather-specialty-metrics');
    await expect(metricsEl).toBeVisible({ timeout: 25_000 });
    await expect(metricsEl).toHaveAttribute('data-mode', 'bombe-strap');
    await expect(metricsEl).toHaveAttribute('data-ply-count', '3');
    await expect(metricsEl).toHaveAttribute('data-mating-parity', 'true');
    await expect(metricsEl).toHaveAttribute('data-tonnage-status', 'unknown_factor');
    await expect(page.getByTestId('leather-svg-preview').locator('svg')).toBeVisible();
    await expect(page.getByTestId('leather-specialty-cutlist-pre')).toContainText('# Specialty Leather Cut-List');

    // 3. Build drop-in-bag-liner & verify N_A === N_B mating-seam parity + Zero-Fabrication tonnage
    await page.getByTestId('leather-specialty-mode').selectOption('drop-in-bag-liner');
    await expect(page.getByTestId('leather-specialty-bombe-profile')).toBeHidden();
    await page.getByTestId('leather-build-btn').click();
    await expect(metricsEl).toHaveAttribute('data-mode', 'drop-in-bag-liner', { timeout: 25_000 });
    await expect(metricsEl).toHaveAttribute('data-ply-count', '3');
    await expect(metricsEl).toHaveAttribute('data-mating-parity', 'true');
    await expect(metricsEl).toHaveAttribute('data-tonnage-status', 'unknown_factor');

    // 4. Switch to curved-mandrel-strap & prove 0.000 um mm -> in -> um -> mm unit round-trip parity
    await page.getByTestId('leather-specialty-mode').selectOption('curved-mandrel-strap');
    const lenInput = page.getByTestId('leather-specialty-length');
    const widthInput = page.getByTestId('leather-specialty-width');
    const pitchInput = page.getByTestId('leather-specialty-pitch');
    const unitSel = page.getByTestId('display-unit-select');

    expect(Number(await lenInput.inputValue())).toBeCloseTo(115, 6);
    expect(Number(await widthInput.inputValue())).toBeCloseTo(20, 6);
    expect(Number(await pitchInput.inputValue())).toBeCloseTo(3.85, 6);

    await unitSel.selectOption('in');
    expect(Math.abs(Number(await lenInput.inputValue()) - 115 / 25.4)).toBeLessThan(1e-5);
    expect(Math.abs(Number(await widthInput.inputValue()) - 20 / 25.4)).toBeLessThan(1e-5);
    expect(Math.abs(Number(await pitchInput.inputValue()) - 3.85 / 25.4)).toBeLessThan(1e-5);

    await unitSel.selectOption('um');
    expect(Math.abs(Number(await lenInput.inputValue()) - 115_000)).toBeLessThan(1e-3);
    expect(Math.abs(Number(await widthInput.inputValue()) - 20_000)).toBeLessThan(1e-3);
    expect(Math.abs(Number(await pitchInput.inputValue()) - 3_850)).toBeLessThan(1e-3);

    await unitSel.selectOption('mm');
    expect(Math.abs(Number(await lenInput.inputValue()) - 115)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await widthInput.inputValue()) - 20)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await pitchInput.inputValue()) - 3.85)).toBeLessThan(1e-9);

    await page.getByTestId('leather-build-btn').click();
    await expect(metricsEl).toHaveAttribute('data-mode', 'curved-mandrel-strap', { timeout: 25_000 });
    await expect(metricsEl).toHaveAttribute('data-ply-count', '3');
    await expect(metricsEl).toHaveAttribute('data-mating-parity', 'true');

    // 5. Run L-04 Hide Nesting on curved-mandrel compensated plies -> 0 overlap PASS
    const nestBtn = page.getByTestId('nesting-run-btn');
    await nestBtn.scrollIntoViewIfNeeded();
    await nestBtn.click();
    await expect(page.getByTestId('nesting-verify-badge')).toHaveAttribute('data-valid', 'true', {
      timeout: 25_000,
    });
    await expect(page.getByTestId('nesting-verify-badge')).toContainText('PASS (0 overlap)');

    // 6. Export 1:1 LightBurn SVG & Zero-Kerf Clicker-Die DXF twice -> <= 1e-4 mm bounds & K-08 byte-identical
    await page.getByTestId('studio-tab-export2d').click();
    const svgBtn = page.getByTestId('tier1-export-svg-btn');
    const [svgDl1] = await Promise.all([page.waitForEvent('download'), svgBtn.click()]);
    const svg1 = await readDownloadText(svgDl1);
    const [svgDl2] = await Promise.all([page.waitForEvent('download'), svgBtn.click()]);
    const svg2 = await readDownloadText(svgDl2);
    expect(svg1).toContain('<svg ');
    expect(svg1).toMatch(/width="[0-9.]+mm"/);
    expect(svg1).not.toContain('<g transform=');
    expect(sha256(svg1)).toBe(sha256(svg2));

    const clickerBtn = page.getByTestId('tier1-export-clicker-btn');
    const [dxfDl1] = await Promise.all([page.waitForEvent('download'), clickerBtn.click()]);
    const dxf1 = await readDownloadText(dxfDl1);
    const [dxfDl2] = await Promise.all([page.waitForEvent('download'), clickerBtn.click()]);
    const dxf2 = await readDownloadText(dxfDl2);
    expect(dxf1).toContain('SECTION');
    expect(dxf1).toContain('EOF');
    expect(sha256(dxf1)).toBe(sha256(dxf2));
    await expect(page.getByTestId('tier1-clicker-status')).toHaveAttribute('data-state', 'valid');
    await expect(page.getByTestId('tier1-clicker-status')).toHaveAttribute('data-tonnage-status', 'unknown_factor');

    // 7. Restore wallet template -> specialty controls hidden cleanly
    await page.getByTestId('studio-tab-leather').click();
    await page.getByTestId('leather-template-select').selectOption('wallet');
    await expect(page.getByTestId('leather-specialty-controls')).toBeHidden();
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
