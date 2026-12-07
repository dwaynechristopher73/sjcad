import { readFileSync } from 'node:fs';
import { expect, test, type Download, type Page } from '@playwright/test';

const PDF_PT_PER_MM = 72 / 25.4;
const FORBIDDEN_CNC_CODE_RE = /\bG0?[0-3]\b|\bM0?[356]\b|\bG5[4-9]\b/;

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

async function readDownloadBuffer(download: Download): Promise<Buffer> {
  const filePath = await download.path();
  expect(filePath).not.toBeNull();
  return readFileSync(filePath!);
}

test.describe('Wave 19 Phase 19B (D-02 Ph. 2): GD&T FCFs, Multi-Sheet PDF 1.4 & Bridgeport DRO Hole Table', () => {
  test('expands collapsed Phase 2 details, proves 0.000 um parity, previews Sheet 1 & Sheet 2, downloads live 2-sheet PDF 1.4 (SJ Cad 1.8.0, 0 G-code) & checks OR-14 Hover-Help', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    // 1. Open MachineryPanel -> HLR 2D Drawing and confirm Phase 2 <details> is collapsed by default
    await page.getByTestId('ribbon-tab-machinery').click();
    await expect(page.getByTestId('machinery-panel')).toBeVisible();
    await page.getByTestId('mach-tab-hlr').click();
    await expect(page.getByTestId('mach-hlr-pane')).toBeVisible();

    const gdtDetails = page.getByTestId('mach-d02-gdt-details');
    expect(await gdtDetails.getAttribute('open')).toBeNull();

    const gdtSummary = page.getByTestId('mach-d02-gdt-summary');
    await gdtSummary.scrollIntoViewIfNeeded();
    await gdtSummary.click();
    await expect(gdtDetails).toHaveAttribute('open', '');

    // 2. OR-14 Hover-Help on GD&T Geometric Tolerance Zone
    const toggleBtn = page.getByTestId('hover-help-toggle-btn');
    if ((await toggleBtn.getAttribute('aria-pressed')) !== 'true') {
      await toggleBtn.click();
    }
    const tolInput = page.getByTestId('mach-d02-gdt-tol');
    await tolInput.scrollIntoViewIfNeeded();
    await tolInput.hover();
    const card = page.getByTestId('hover-help-card');
    await expect(card).toBeVisible({ timeout: 5_000 });
    await expect(card).toContainText('GD&T Geometric Tolerance Zone');

    // 3. mm -> in -> um -> mm round-trip unit parity on mach-d02-gdt-tol (0.000 um drift)
    await tolInput.fill('0.025');
    await tolInput.dispatchEvent('change');

    const unitSel = page.getByTestId('display-unit-select');
    await unitSel.selectOption('in');
    const tolIn = Number(await tolInput.inputValue());
    expect(Math.abs(tolIn - 0.025 / 25.4)).toBeLessThan(1e-5);

    await unitSel.selectOption('um');
    const tolUm = Number(await tolInput.inputValue());
    expect(Math.abs(tolUm - 25)).toBeLessThan(1e-6);

    await unitSel.selectOption('mm');
    const tolMm = Number(await tolInput.inputValue());
    expect(Math.abs(tolMm - 0.025)).toBeLessThan(1e-9);

    // 4. Enable GD&T FCF + Datums [A][B][C] and Bridgeport DRO Hole Table in 2-Sheet mode
    const gdtCb = page.getByTestId('mach-d02-gdt-enabled');
    if (!(await gdtCb.isChecked())) await gdtCb.check();
    const droCb = page.getByTestId('mach-d02-dro-table-enabled');
    if (!(await droCb.isChecked())) await droCb.check();
    await page.getByTestId('mach-d02-gdt-char').selectOption('position');
    await page.getByTestId('mach-d02-gdt-modifier').selectOption('MMC');
    await page.getByTestId('mach-d02-sheet-mode').selectOption('multi-sheet');

    const genBtn = page.getByTestId('mach-d02-gdt-generate-btn');
    await genBtn.scrollIntoViewIfNeeded();
    await genBtn.click();

    const gdtStatus = page.getByTestId('mach-d02-gdt-status');
    await expect(gdtStatus).toHaveAttribute('data-sheet-count', '2', { timeout: 25_000 });
    await expect(gdtStatus).toHaveAttribute('data-preview-sheet', '1');
    await expect(gdtStatus).toContainText('Sheet 1/2');
    await expect(gdtStatus).toContainText('GD&T');
    await expect(page.getByTestId('mach-hlr-svg-preview').locator('svg')).toBeVisible();

    // 5. Switch Preview Sheet selector to Sheet 2 (Bridgeport DRO Hole Table + BOM)
    const sheetSel = page.getByTestId('mach-d02-preview-sheet');
    await sheetSel.scrollIntoViewIfNeeded();
    await sheetSel.selectOption('1');
    await expect(gdtStatus).toHaveAttribute('data-preview-sheet', '2', { timeout: 25_000 });
    await expect(gdtStatus).toContainText('Sheet 2/2');
    await expect(page.getByTestId('mach-hlr-svg-preview').locator('svg')).toBeVisible();

    // 6. Download & validate live Multi-Sheet PDF 1.4 (%PDF-1.4, /Count 2, SJ Cad 1.8.0, exact /MediaBox <= 1e-4 mm, xref, 0 G-codes)
    const pdfBtn = page.getByTestId('mach-d02-gdt-export-pdf-btn');
    await pdfBtn.scrollIntoViewIfNeeded();
    const [pdfDownload] = await Promise.all([page.waitForEvent('download'), pdfBtn.click()]);
    expect(pdfDownload.suggestedFilename()).toMatch(/-drawing-iso-a3-2sh\.pdf$/);

    const pdfBuf = await readDownloadBuffer(pdfDownload);
    const pdfAscii = pdfBuf.toString('latin1');
    expect(pdfAscii.startsWith('%PDF-1.4\n')).toBe(true);
    expect(pdfAscii).toMatch(/\/Count\s+2\b/);
    expect(pdfAscii).toContain('SJ Cad 1.8.0');
    expect(pdfAscii).not.toContain('SJ Cad 1.6.0');
    expect(pdfAscii).toContain('xref\n');
    expect(pdfAscii).toContain('startxref\n');
    expect(pdfAscii.trimEnd().endsWith('%%EOF')).toBe(true);

    const mediaBoxes = [...pdfAscii.matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([0-9.]+)\s+([0-9.]+)\s*\]/g)];
    expect(mediaBoxes.length).toBeGreaterThanOrEqual(2);
    for (const m of mediaBoxes) {
      const widthMm = Number(m[1]) / PDF_PT_PER_MM;
      const heightMm = Number(m[2]) / PDF_PT_PER_MM;
      expect(Math.abs(widthMm - 420)).toBeLessThanOrEqual(1e-4);
      expect(Math.abs(heightMm - 297)).toBeLessThanOrEqual(1e-4);
    }

    // Zero forbidden CNC G/M-code tokens in manual DRO / GD&T drawing PDF
    expect(FORBIDDEN_CNC_CODE_RE.test(pdfAscii)).toBe(false);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('E-01 offline Service Worker generates Multi-Sheet GD&T + DRO cleanly under context.setOffline(true) with COOP/COEP', async ({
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

      await page.getByTestId('ribbon-tab-machinery').click();
      await page.getByTestId('mach-tab-hlr').click();
      const gdtSummary = page.getByTestId('mach-d02-gdt-summary');
      await gdtSummary.scrollIntoViewIfNeeded();
      await gdtSummary.click();
      await page.getByTestId('mach-d02-gdt-enabled').check();
      await page.getByTestId('mach-d02-dro-table-enabled').check();

      const genBtn = page.getByTestId('mach-d02-gdt-generate-btn');
      await genBtn.scrollIntoViewIfNeeded();
      await genBtn.click();
      await expect(page.getByTestId('mach-d02-gdt-status')).toHaveAttribute('data-sheet-count', '2', {
        timeout: 25_000,
      });
    } finally {
      await context.setOffline(false);
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
