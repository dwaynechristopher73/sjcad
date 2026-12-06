import { readFileSync } from 'node:fs';
import { expect, test, type Download, type Page } from '@playwright/test';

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

test.describe('Wave 18 Phase 18B (H-07 / G-09): 2-Axis Turning & Swiss-Type Lathe CAM', () => {
  test('generates Swiss H-07 turning program with 0.000 um parity, downloads & validates live Haas/Fanuc/LinuxCNC lathe NC + 6/6 back-plot & OR-14 Hover-Help', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    // 1. Open CAM Workbench -> Setup & Toolpaths and expand H-07 turning <details>
    await page.getByTestId('ribbon-tab-cam').click();
    if (!(await page.getByTestId('cam-panel').isVisible())) {
      await page.getByTestId('open-cam-panel-btn').click();
    }
    await expect(page.getByTestId('cam-panel')).toBeVisible();
    await page.getByTestId('cam-tab-toolpaths').click();
    const summary = page.getByTestId('cam-turning-summary');
    await summary.scrollIntoViewIfNeeded();
    await summary.click();
    await expect(page.getByTestId('cam-turning-details')).toHaveAttribute('open', '');

    // Verify OR-08 honest reference-default provenance badge
    const refBadge = page.getByTestId('cam-turning-reference-badge');
    await expect(refBadge).toBeVisible();
    await expect(refBadge).toContainText('reference-default');
    await expect(refBadge).toContainText('TODO-OWNER');

    // 2. OR-14 Hover-Help on turning controls
    const toggleBtn = page.getByTestId('hover-help-toggle-btn');
    if ((await toggleBtn.getAttribute('aria-pressed')) !== 'true') {
      await toggleBtn.click();
    }
    const genBtn = page.getByTestId('cam-turning-generate-btn');
    await genBtn.scrollIntoViewIfNeeded();
    await genBtn.hover();
    const card = page.getByTestId('hover-help-card');
    await expect(card).toBeVisible({ timeout: 5_000 });
    await expect(card).toContainText('Generate Turning Program');

    // 3. Verify mm -> in -> um -> mm 0.000 um round-trip drift on turning length inputs
    const odInput = page.getByTestId('cam-turning-stock-od');
    const pitchInput = page.getByTestId('cam-turning-thread-pitch');
    await odInput.fill('12');
    await odInput.dispatchEvent('change');
    await pitchInput.fill('1');
    await pitchInput.dispatchEvent('change');

    const unitSel = page.getByTestId('display-unit-select');
    await unitSel.selectOption('in');
    expect(Math.abs(Number(await odInput.inputValue()) - 12 / 25.4)).toBeLessThan(1e-4);
    expect(Math.abs(Number(await pitchInput.inputValue()) - 1 / 25.4)).toBeLessThan(1e-4);

    await unitSel.selectOption('um');
    expect(Math.abs(Number(await odInput.inputValue()) - 12_000)).toBeLessThan(1e-6);
    expect(Math.abs(Number(await pitchInput.inputValue()) - 1_000)).toBeLessThan(1e-6);

    await unitSel.selectOption('mm');
    expect(Math.abs(Number(await odInput.inputValue()) - 12)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await pitchInput.inputValue()) - 1)).toBeLessThan(1e-9);

    // 4. Select Swiss Guide-Bushing and generate H-07 turning program off-thread in Worker
    await page.getByTestId('cam-turning-machine-style').selectOption('swiss-guide-bushing');
    await genBtn.scrollIntoViewIfNeeded();
    await genBtn.click();
    const turnStatus = page.getByTestId('cam-turning-status');
    await expect(turnStatus).toHaveAttribute('data-state', 'generated', { timeout: 25_000 });
    await expect(turnStatus).toContainText('swiss-guide-bushing');
    await expect(turnStatus).toContainText('Swiss zone(s)');

    // 5. Post & download live haas-lathe, fanuc-lathe, and linuxcnc-lathe NC programs & verify 6/6 back-plot
    const dialectChecks = [
      { id: 'haas-lathe', ext: '.nc', tokens: ['G18', 'G50', 'G96', 'G97', 'M30', 'reference-default'] },
      { id: 'fanuc-lathe', ext: '.nc', tokens: ['G18', 'G50', 'G96', 'G97', 'G28', 'M30', 'reference-default'] },
      { id: 'linuxcnc-lathe', ext: '.ngc', tokens: ['G7', 'G18', 'G96', 'G97', 'G33', 'M30', 'reference-default'] },
    ] as const;

    const dialectSel = page.getByTestId('cam-turning-dialect-select');
    const postBtn = page.getByTestId('cam-turning-post-btn');
    const dlBtn = page.getByTestId('cam-turning-download-btn');

    for (const d of dialectChecks) {
      await dialectSel.selectOption(d.id);
      await postBtn.scrollIntoViewIfNeeded();
      await postBtn.click();
      await expect(turnStatus).toHaveAttribute('data-state', 'valid', { timeout: 20_000 });
      await expect(turnStatus).toHaveAttribute('data-dialect', d.id);
      await expect(turnStatus).toHaveAttribute('data-passed', 'true');
      await expect(turnStatus).toHaveAttribute('data-gouges', '0');
      await expect(turnStatus).toContainText('H-07 BACK-PLOT PASS');
      await expect(turnStatus).toContainText('safety 6/6');

      await dlBtn.scrollIntoViewIfNeeded();
      const [download] = await Promise.all([page.waitForEvent('download'), dlBtn.click()]);
      expect(download.suggestedFilename().endsWith(`${d.id}${d.ext}`)).toBe(true);
      const ncText = await readDownloadText(download);
      for (const tok of d.tokens) {
        expect(ncText, `${d.id} missing token ${tok}`).toContain(tok);
      }
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('E-01 offline Service Worker generates & posts H-07 turning NC cleanly under context.setOffline(true) with COOP/COEP', async ({
    context,
    page,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    const hasController = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      await navigator.serviceWorker.ready;
      return navigator.serviceWorker.controller !== null;
    });
    if (!hasController) {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await waitForReady(page);
    }

    await context.setOffline(true);
    try {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await waitForReady(page);

      const isolated = await page.evaluate(() => window.crossOriginIsolated);
      expect(isolated).toBe(true);

      await page.getByTestId('ribbon-tab-cam').click();
      if (!(await page.getByTestId('cam-panel').isVisible())) {
        await page.getByTestId('open-cam-panel-btn').click();
      }
      await page.getByTestId('cam-tab-toolpaths').click();
      const summary = page.getByTestId('cam-turning-summary');
      await summary.scrollIntoViewIfNeeded();
      await summary.click();
      const genBtn = page.getByTestId('cam-turning-generate-btn');
      await genBtn.scrollIntoViewIfNeeded();
      await genBtn.click();
      await expect(page.getByTestId('cam-turning-status')).toHaveAttribute('data-state', 'generated', {
        timeout: 25_000,
      });
      const postBtn = page.getByTestId('cam-turning-post-btn');
      await postBtn.scrollIntoViewIfNeeded();
      await postBtn.click();
      await expect(page.getByTestId('cam-turning-status')).toContainText('H-07 BACK-PLOT PASS', {
        timeout: 20_000,
      });
      await expect(page.getByTestId('cam-turning-status')).toContainText('safety 6/6');
    } finally {
      await context.setOffline(false);
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
