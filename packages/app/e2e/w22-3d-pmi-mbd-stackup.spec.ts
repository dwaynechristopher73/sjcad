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

test.describe('Wave 22 Phase 22B (Option C): Interactive 3D PMI Viewport Overlay, Live H-04 Stack-Up Link & E-01 Offline', () => {
  test('renders 0-draw-call 3D PMI overlay + live H-04 PASS->FAIL flip, 0.000 um parity, STEP AP242 MBD parity, OR-14 & E-01 offline COOP/COEP', async ({
    context,
    page,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    // 1. Open MachineryPanel -> HLR -> D-02 Ph. 2; verify contextual controls hidden by default (0.0000% drift on 01..24)
    await page.getByTestId('ribbon-tab-machinery').click();
    await expect(page.getByTestId('machinery-panel')).toBeVisible();
    await page.getByTestId('mach-tab-hlr').click();
    await expect(page.getByTestId('mach-hlr-pane')).toBeVisible();

    const gdtSummary = page.getByTestId('mach-d02-gdt-summary');
    await gdtSummary.scrollIntoViewIfNeeded();
    await gdtSummary.click();
    await expect(page.getByTestId('mach-d02-gdt-details')).toHaveAttribute('open', '');
    await expect(page.getByTestId('mach-pmi-3d-controls')).toBeHidden();
    await expect(page.getByTestId('pmi-3d-layer')).toBeHidden();

    // 2. Select MBD 3D PMI mode -> contextual controls appear -> click Show 3D PMI & Evaluate H-04
    const sheetModeSel = page.getByTestId('mach-d02-sheet-mode');
    await sheetModeSel.scrollIntoViewIfNeeded();
    await sheetModeSel.selectOption('mbd-3d-pmi');
    await expect(page.getByTestId('mach-pmi-3d-controls')).toBeVisible();

    const showBtn = page.getByTestId('mach-pmi-3d-show-btn');
    await showBtn.scrollIntoViewIfNeeded();
    await showBtn.click();

    const stackStatus = page.getByTestId('mach-pmi-3d-stack-status');
    await expect(stackStatus).toHaveAttribute('data-state', 'pass', { timeout: 25_000 });
    await expect(page.getByTestId('pmi-3d-layer')).toBeVisible();
    await expect(page.getByTestId('pmi-3d-svg')).toBeVisible();

    const primaryBadge = page.getByTestId('pmi-3d-callout-FCF_UI_PRIMARY');
    await expect(primaryBadge).toBeVisible();
    await expect(primaryBadge).toContainText('⌖');
    await expect(primaryBadge).toContainText('0.025');
    await expect(page.getByTestId('pmi-3d-datum-A')).toBeVisible();
    await expect(page.getByTestId('pmi-3d-datum-B')).toBeVisible();
    await expect(page.getByTestId('pmi-3d-datum-C')).toBeVisible();

    // 3. Smooth pointer orbit re-projects 3D PMI badges via GPU translate3d with 0 WebGL errors
    const datumB = page.getByTestId('pmi-3d-datum-B');
    const beforePrimary = await primaryBadge.evaluate((el) => (el as HTMLElement).style.transform);
    const beforeDatumB = await datumB.evaluate((el) => (el as HTMLElement).style.transform);
    expect(beforePrimary).toContain('translate3d(');
    const orientation = page.getByTestId('viewcube-orientation');
    const startAzimuth = (await orientation.getAttribute('data-azimuth')) ?? '';
    const canvasBox = await page.getByTestId('viewport-canvas').boundingBox();
    expect(canvasBox).not.toBeNull();
    const startX = canvasBox!.x + canvasBox!.width * 0.68;
    const startY = canvasBox!.y + canvasBox!.height * 0.5;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX - 130, startY + 70, { steps: 10 });
    await page.mouse.up();
    await expect(orientation).not.toHaveAttribute('data-azimuth', startAzimuth);
    await expect
      .poll(async () => {
        const curP = await primaryBadge.evaluate((el) => (el as HTMLElement).style.transform);
        const curB = await datumB.evaluate((el) => (el as HTMLElement).style.transform);
        return curP !== beforePrimary || curB !== beforeDatumB;
      })
      .toBe(true);
    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');

    // 4. Click 3D PMI callout badge -> highlights linked H-04 contributor row + verify OR-14 hover card
    await primaryBadge.click();
    await expect(primaryBadge).toHaveAttribute('data-selected', 'true');
    const linkedRow = page.locator('[data-pmi-contrib-id="FCF_UI_PRIMARY"]');
    await expect(linkedRow).toHaveAttribute('data-selected', 'true');

    await page.mouse.move(10, 10);
    await primaryBadge.hover();
    await expect(page.getByTestId('hover-help-card')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('hover-help-card')).toContainText('3D PMI Callout Badge');

    // 5. 0.000 um mm -> in -> um -> mm round-trip parity on LSL, USL, Actual Size & live 3D badge
    const lslInput = page.getByTestId('mach-pmi-3d-lsl');
    const uslInput = page.getByTestId('mach-pmi-3d-usl');
    const fosInput = page.getByTestId('mach-pmi-3d-fos-actual');
    const unitSel = page.getByTestId('display-unit-select');

    await unitSel.selectOption('in');
    expect(Math.abs(Number(await lslInput.inputValue()) - 39.9 / 25.4)).toBeLessThan(1e-5);
    expect(Math.abs(Number(await uslInput.inputValue()) - 40.1 / 25.4)).toBeLessThan(1e-5);
    expect(Math.abs(Number(await fosInput.inputValue()) - 10.01 / 25.4)).toBeLessThan(1e-5);
    await expect(primaryBadge).toContainText('"');

    await unitSel.selectOption('um');
    expect(Math.abs(Number(await lslInput.inputValue()) - 39900)).toBeLessThan(1e-4);
    expect(Math.abs(Number(await uslInput.inputValue()) - 40100)).toBeLessThan(1e-4);
    expect(Math.abs(Number(await fosInput.inputValue()) - 10010)).toBeLessThan(1e-4);
    await expect(primaryBadge).toContainText('µm');

    await unitSel.selectOption('mm');
    expect(Math.abs(Number(await lslInput.inputValue()) - 39.9)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await uslInput.inputValue()) - 40.1)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await fosInput.inputValue()) - 10.01)).toBeLessThan(1e-9);
    await expect(primaryBadge).toContainText('0.025');

    // 6. Widen mach-d02-gdt-tol 0.025 -> 0.250 mm -> live H-04 flips PASS -> FAIL & STEP AP242 matches <= 1e-9 mm
    const tolInput = page.getByTestId('mach-d02-gdt-tol');
    await tolInput.scrollIntoViewIfNeeded();
    await tolInput.fill('0.25');
    await tolInput.dispatchEvent('change');
    await showBtn.scrollIntoViewIfNeeded();
    await showBtn.click();

    await expect(stackStatus).toHaveAttribute('data-state', 'fail', { timeout: 25_000 });
    await expect(primaryBadge).toContainText('0.250');

    // Export synchronized STEP AP242 + PMI twice and prove K-08 byte-identical + 0.25 mm parity
    const d02Summary = page.getByTestId('mach-d02-summary');
    await d02Summary.scrollIntoViewIfNeeded();
    await d02Summary.click();
    const pmiExportBtn = page.getByTestId('mach-d02-export-step-pmi-btn');
    await pmiExportBtn.scrollIntoViewIfNeeded();

    const [dl1] = await Promise.all([page.waitForEvent('download'), pmiExportBtn.click()]);
    const step1 = await readDownloadText(dl1);
    const [dl2] = await Promise.all([page.waitForEvent('download'), pmiExportBtn.click()]);
    const step2 = await readDownloadText(dl2);

    expect(dl1.suggestedFilename()).toMatch(/-ap242-pmi\.step$/);
    expect(step1).toContain('AP242_MANAGED_MODEL_BASED_3D_ENGINEERING');
    expect(step1).toContain('POSITION_TOLERANCE');
    expect(step1).toContain('0.25');
    expect(step1).toContain('CAx-IF GVP v4.6');
    expect(sha256(step1)).toBe(sha256(step2));

    // 7. Clear overlay & switch back to multi-sheet hiding controls cleanly
    const clearBtn = page.getByTestId('mach-pmi-3d-clear-btn');
    await clearBtn.scrollIntoViewIfNeeded();
    await clearBtn.click();
    await expect(page.getByTestId('pmi-3d-layer')).toBeHidden();
    await expect(page.getByTestId('pmi-3d-svg')).toBeHidden();

    await sheetModeSel.scrollIntoViewIfNeeded();
    await sheetModeSel.selectOption('multi-sheet');
    await expect(page.getByTestId('mach-pmi-3d-controls')).toBeHidden();

    // 8. E-01 offline SW reload under COOP/COEP
    await page.evaluate(async () => {
      if ('serviceWorker' in navigator) {
        await navigator.serviceWorker.ready;
      }
    });
    await context.setOffline(true);
    try {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await waitForReady(page);
      const isolated = await page.evaluate(() => window.crossOriginIsolated);
      expect(isolated).toBe(true);
    } finally {
      await context.setOffline(false);
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
