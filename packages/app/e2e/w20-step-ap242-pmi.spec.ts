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

test.describe('Wave 20 Phase 20B (X-04): STEP AP242 Semantic PMI Export, Simultaneous D-02 Ph. 1+2 UX & E-01 Offline', () => {
  test('keeps D-02 Ph. 1 & Ph. 2 open simultaneously, verifies OR-14 + 0.000 um parity, downloads deterministic STEP AP242 + PMI + CAx-IF GVP v4.6, and passes E-01 offline COOP/COEP', async ({
    context,
    page,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    // 1. Open MachineryPanel -> HLR 2D Drawing and expand BOTH D-02 Ph. 1 and Ph. 2 simultaneously
    await page.getByTestId('ribbon-tab-machinery').click();
    await expect(page.getByTestId('machinery-panel')).toBeVisible();
    await page.getByTestId('mach-tab-hlr').click();
    await expect(page.getByTestId('mach-hlr-pane')).toBeVisible();

    const d02Details = page.getByTestId('mach-d02-details');
    const gdtDetails = page.getByTestId('mach-d02-gdt-details');
    const d02Summary = page.getByTestId('mach-d02-summary');
    const gdtSummary = page.getByTestId('mach-d02-gdt-summary');

    await d02Summary.scrollIntoViewIfNeeded();
    await d02Summary.click();
    await expect(d02Details).toHaveAttribute('open', '');

    // INBOX.md UX fix: collapsed Phase 2 summary MUST remain visible while Phase 1 is open!
    await expect(gdtSummary).toBeVisible();
    await gdtSummary.scrollIntoViewIfNeeded();
    await gdtSummary.click();

    await expect(d02Details).toHaveAttribute('open', '');
    await expect(gdtDetails).toHaveAttribute('open', '');

    // Edit controls in BOTH open sections simultaneously
    const partNumInput = page.getByTestId('mach-d02-part-number');
    await partNumInput.scrollIntoViewIfNeeded();
    await expect(partNumInput).toBeVisible();
    await partNumInput.fill('SJ-2042');

    const tolInput = page.getByTestId('mach-d02-gdt-tol');
    await tolInput.scrollIntoViewIfNeeded();
    await expect(tolInput).toBeVisible();
    await tolInput.fill('0.025');
    await tolInput.dispatchEvent('change');

    // 0.000 um mm -> in -> um -> mm round-trip parity
    const unitSel = page.getByTestId('display-unit-select');
    await unitSel.selectOption('in');
    expect(Math.abs(Number(await tolInput.inputValue()) - 0.025 / 25.4)).toBeLessThan(1e-5);
    await unitSel.selectOption('um');
    expect(Math.abs(Number(await tolInput.inputValue()) - 25)).toBeLessThan(1e-6);
    await unitSel.selectOption('mm');
    expect(Math.abs(Number(await tolInput.inputValue()) - 0.025)).toBeLessThan(1e-9);

    // Confirm Phase 1 remained open and retained edited part number
    await expect(d02Details).toHaveAttribute('open', '');
    await expect(partNumInput).toHaveValue('SJ-2042');

    // 2. Verify OR-14 Hover-Help on Export STEP AP242 + PMI button
    const toggleBtn = page.getByTestId('hover-help-toggle-btn');
    if ((await toggleBtn.getAttribute('aria-pressed')) !== 'true') {
      await toggleBtn.click();
    }
    const pmiBtn = page.getByTestId('mach-d02-export-step-pmi-btn');
    await pmiBtn.scrollIntoViewIfNeeded();
    await page.mouse.move(10, 10);
    await pmiBtn.hover();
    const card = page.getByTestId('hover-help-card');
    await expect(card).toBeVisible({ timeout: 5_000 });
    await expect(card).toContainText('Export STEP AP242 + Semantic PMI');

    // 3. Configure Position MMC & download STEP AP242 + PMI twice (proving K-08 byte determinism)
    await page.getByTestId('mach-d02-gdt-char').selectOption('position');
    await page.getByTestId('mach-d02-gdt-modifier').selectOption('MMC');

    const [dl1] = await Promise.all([page.waitForEvent('download'), pmiBtn.click()]);
    expect(dl1.suggestedFilename()).toMatch(/-ap242-pmi\.step$/);
    const stepText1 = await readDownloadText(dl1);

    await expect(page.getByTestId('mach-hlr-export-status')).toContainText('STEP AP242 + PMI');

    const [dl2] = await Promise.all([page.waitForEvent('download'), pmiBtn.click()]);
    const stepText2 = await readDownloadText(dl2);

    expect(stepText1).toContain('ISO-10303-21;');
    expect(stepText1).toContain('AP242_MANAGED_MODEL_BASED_3D_ENGINEERING');
    expect(stepText1).toContain('DATUM(');
    expect(stepText1).toContain('POSITION_TOLERANCE');
    expect(stepText1).toContain('FLATNESS_TOLERANCE');
    expect(stepText1).toContain('MAXIMUM_MATERIAL_REQUIREMENT');
    expect(stepText1).toContain('CAx-IF GVP v4.6');
    expect(stepText1).toBe(stepText2);

    // 4. E-01 Offline Service Worker verification under COOP/COEP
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
      expect(await page.evaluate(() => window.crossOriginIsolated)).toBe(true);

      await page.getByTestId('ribbon-tab-machinery').click();
      await page.getByTestId('mach-tab-hlr').click();
      const offlineD02Summary = page.getByTestId('mach-d02-summary');
      await offlineD02Summary.scrollIntoViewIfNeeded();
      await offlineD02Summary.click();
      const offlinePmiBtn = page.getByTestId('mach-d02-export-step-pmi-btn');
      await offlinePmiBtn.scrollIntoViewIfNeeded();

      const [offlineDl] = await Promise.all([page.waitForEvent('download'), offlinePmiBtn.click()]);
      const offlineStep = await readDownloadText(offlineDl);
      expect(offlineStep).toContain('AP242_MANAGED_MODEL_BASED_3D_ENGINEERING');
      expect(offlineStep).toContain('POSITION_TOLERANCE');
      expect(offlineStep).toContain('CAx-IF GVP v4.6');
    } finally {
      await context.setOffline(false);
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
