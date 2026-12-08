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

test.describe('Wave 21 Phase 21B (H-07 Ph. 2): Live-Tooling C/Y-Axis Mill-Turn & Swiss Sub-Spindle CAM', () => {
  test('generates C-polar hex, Y-axis slot & Swiss sub-spindle transfer with 0.000 um parity, downloads & verifies 3-dialect NC (8/8 PASS + K-08), OR-14 & contextual hide', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    // 1. Open CAM Workbench -> expand H-07 Turning -> verify contextual controls stay hidden on turn-swiss-complete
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
    await expect(page.getByTestId('cam-millturn-controls')).toBeHidden();

    // 2. Select millturn-c-polar-hex -> verify cam-millturn-controls unhides & OR-14 hover-help
    const opSel = page.getByTestId('cam-turning-op-select');
    await opSel.selectOption('millturn-c-polar-hex');
    await expect(page.getByTestId('cam-millturn-controls')).toBeVisible();
    await expect(page.getByTestId('cam-turning-reference-badge')).toContainText('reference-default');

    const toggleBtn = page.getByTestId('hover-help-toggle-btn');
    if ((await toggleBtn.getAttribute('aria-pressed')) !== 'true') {
      await toggleBtn.click();
    }
    const machineSel = page.getByTestId('cam-millturn-machine-select');
    await machineSel.scrollIntoViewIfNeeded();
    await machineSel.hover();
    const card = page.getByTestId('hover-help-card');
    await expect(card).toBeVisible({ timeout: 5_000 });
    await expect(card).toContainText('Mill-Turn Machine Preset');

    // 3. Verify 0.000 um round-trip drift across mm -> in -> um -> mm on all 3 mill-turn length inputs
    const featIn = page.getByTestId('cam-millturn-feature-size');
    const diaIn = page.getByTestId('cam-millturn-tool-dia');
    const depthIn = page.getByTestId('cam-millturn-cut-depth');
    await featIn.fill('8');
    await featIn.dispatchEvent('change');
    await diaIn.fill('2');
    await diaIn.dispatchEvent('change');
    await depthIn.fill('5');
    await depthIn.dispatchEvent('change');

    const unitSel = page.getByTestId('display-unit-select');
    await unitSel.selectOption('in');
    expect(Math.abs(Number(await featIn.inputValue()) - 8 / 25.4)).toBeLessThan(1e-4);
    expect(Math.abs(Number(await diaIn.inputValue()) - 2 / 25.4)).toBeLessThan(1e-4);
    expect(Math.abs(Number(await depthIn.inputValue()) - 5 / 25.4)).toBeLessThan(1e-4);

    await unitSel.selectOption('um');
    expect(Math.abs(Number(await featIn.inputValue()) - 8_000)).toBeLessThan(1e-6);
    expect(Math.abs(Number(await diaIn.inputValue()) - 2_000)).toBeLessThan(1e-6);
    expect(Math.abs(Number(await depthIn.inputValue()) - 5_000)).toBeLessThan(1e-6);

    await unitSel.selectOption('mm');
    expect(Math.abs(Number(await featIn.inputValue()) - 8)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await diaIn.inputValue()) - 2)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await depthIn.inputValue()) - 5)).toBeLessThan(1e-9);

    // 4. Generate C-polar hex, then Y-axis slot + sub-spindle, then Swiss complete (C-polar + Y-slot + sub-spindle)
    const genBtn = page.getByTestId('cam-turning-generate-btn');
    const turnStatus = page.getByTestId('cam-turning-status');

    await genBtn.scrollIntoViewIfNeeded();
    await genBtn.click();
    await expect(turnStatus).toHaveAttribute('data-state', 'generated', { timeout: 25_000 });
    await expect(turnStatus).toHaveAttribute('data-mill-turn', 'true');
    await expect(turnStatus).toContainText('H-07 Mill-Turn ready');

    await opSel.selectOption('millturn-y-axis-slot');
    await page.getByTestId('cam-millturn-subspindle-cb').check();
    await genBtn.scrollIntoViewIfNeeded();
    await genBtn.click();
    await expect(turnStatus).toHaveAttribute('data-state', 'generated', { timeout: 25_000 });
    await expect(turnStatus).toContainText('Sub-Spindle G55');

    await opSel.selectOption('millturn-swiss-subspindle-complete');
    await genBtn.scrollIntoViewIfNeeded();
    await genBtn.click();
    await expect(turnStatus).toHaveAttribute('data-state', 'generated', { timeout: 25_000 });
    await expect(turnStatus).toContainText('3 live op(s)');

    // 5. Post & download live Haas, Fanuc, and LinuxCNC mill-turn NC verifying 8/8 back-plot & K-08 determinism
    const dialectChecks = [
      { id: 'haas-lathe', ext: '.nc', tokens: ['G112', 'G113', 'M154', 'M133', 'G199', 'G55', 'M30', 'reference-default'] },
      { id: 'fanuc-lathe', ext: '.nc', tokens: ['G12.1', 'G13.1', 'M28', 'M13', 'M213', 'G55', 'M30', 'reference-default'] },
      { id: 'linuxcnc-lathe', ext: '.ngc', tokens: ['G7', 'G94', 'M19', 'M3 $1', 'G55', 'M30', 'reference-default'] },
    ] as const;

    const dialectSel = page.getByTestId('cam-turning-dialect-select');
    const postBtn = page.getByTestId('cam-turning-post-btn');
    const dlBtn = page.getByTestId('cam-turning-download-btn');

    let firstHaasText = '';
    for (const d of dialectChecks) {
      await dialectSel.selectOption(d.id);
      await postBtn.scrollIntoViewIfNeeded();
      await postBtn.click();
      await expect(turnStatus).toHaveAttribute('data-state', 'valid', { timeout: 20_000 });
      await expect(turnStatus).toHaveAttribute('data-dialect', d.id);
      await expect(turnStatus).toHaveAttribute('data-passed', 'true');
      await expect(turnStatus).toHaveAttribute('data-gouges', '0');
      await expect(turnStatus).toHaveAttribute('data-mill-turn', 'true');
      await expect(turnStatus).toContainText('H-07 MILL-TURN PASS · safety 8/8 · gouges 0');

      await dlBtn.scrollIntoViewIfNeeded();
      const [download] = await Promise.all([page.waitForEvent('download'), dlBtn.click()]);
      expect(download.suggestedFilename().endsWith(`${d.id}${d.ext}`)).toBe(true);
      const ncText = await readDownloadText(download);
      expect(ncText).not.toContain('\r');
      for (const tok of d.tokens) {
        expect(ncText, `${d.id} missing token ${tok}`).toContain(tok);
      }
      if (d.id === 'haas-lathe') firstHaasText = ncText;
    }

    // K-08 byte-identical repeat post on Haas
    await dialectSel.selectOption('haas-lathe');
    await postBtn.scrollIntoViewIfNeeded();
    await postBtn.click();
    await expect(turnStatus).toHaveAttribute('data-dialect', 'haas-lathe', { timeout: 20_000 });
    await dlBtn.scrollIntoViewIfNeeded();
    const [repeatDownload] = await Promise.all([page.waitForEvent('download'), dlBtn.click()]);
    expect(await readDownloadText(repeatDownload)).toBe(firstHaasText);

    // 6. Switch back to turn-swiss-complete verifying contextual controls hide cleanly
    await opSel.selectOption('turn-swiss-complete');
    await expect(page.getByTestId('cam-millturn-controls')).toBeHidden();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('E-01 offline Service Worker generates & posts H-07 mill-turn NC cleanly under context.setOffline(true) with COOP/COEP', async ({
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
      await page.getByTestId('cam-turning-op-select').selectOption('millturn-c-polar-hex');
      await expect(page.getByTestId('cam-millturn-controls')).toBeVisible();

      const genBtn = page.getByTestId('cam-turning-generate-btn');
      await genBtn.scrollIntoViewIfNeeded();
      await genBtn.click();
      await expect(page.getByTestId('cam-turning-status')).toHaveAttribute('data-state', 'generated', {
        timeout: 25_000,
      });
      const postBtn = page.getByTestId('cam-turning-post-btn');
      await postBtn.scrollIntoViewIfNeeded();
      await postBtn.click();
      await expect(page.getByTestId('cam-turning-status')).toContainText(
        'H-07 MILL-TURN PASS · safety 8/8 · gouges 0',
        { timeout: 20_000 },
      );
    } finally {
      await context.setOffline(false);
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
