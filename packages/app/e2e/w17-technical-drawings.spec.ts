import { readFileSync } from 'node:fs';
import { expect, test, type Download, type Page } from '@playwright/test';

const PDF_PT_PER_MM = 72 / 25.4;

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

test.describe('Wave 17 Phase 17B (D-02 / G-08): Dimensioned 2D Technical Drawings & 1:1 PDF 1.4', () => {
  test('generates D-02 sheet w/ Section A-A + Detail B + 0.000 um parity, downloads & validates live PDF/SVG/DXF, checks Active Assembly BOM & OR-14 Hover-Help', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    // 1. Open MachineryPanel -> HLR 2D Drawing and expand D-02 <details>
    await page.getByTestId('ribbon-tab-machinery').click();
    await expect(page.getByTestId('machinery-panel')).toBeVisible();
    await page.getByTestId('mach-tab-hlr').click();
    await expect(page.getByTestId('mach-hlr-pane')).toBeVisible();
    const d02Summary = page.getByTestId('mach-d02-summary');
    await d02Summary.scrollIntoViewIfNeeded();
    await d02Summary.click();
    await expect(page.getByTestId('mach-d02-details')).toHaveAttribute('open', '');

    // 2. OR-14 Hover-Help on Detail Magnification (x Base Scale)
    const toggleBtn = page.getByTestId('hover-help-toggle-btn');
    if ((await toggleBtn.getAttribute('aria-pressed')) !== 'true') {
      await toggleBtn.click();
    }
    const detailScaleSel = page.getByTestId('mach-d02-detail-scale');
    await detailScaleSel.scrollIntoViewIfNeeded();
    await detailScaleSel.hover();
    const card = page.getByTestId('hover-help-card');
    await expect(card).toBeVisible({ timeout: 5_000 });
    await expect(card).toContainText('Detail Magnification (× Base Scale)');

    // 3. Configure ISO-A3, Auto Scale, Auto Dims, Section A-A, Detail B (2:1) + mm -> in -> um -> mm 0.000 um parity
    await page.getByTestId('mach-d02-format').selectOption('ISO-A3');
    await page.getByTestId('mach-d02-scale').selectOption('auto');
    const secCb = page.getByTestId('mach-d02-section-enabled');
    if (!(await secCb.isChecked())) await secCb.check();
    const detCb = page.getByTestId('mach-d02-detail-enabled');
    if (!(await detCb.isChecked())) await detCb.check();

    const radiusInput = page.getByTestId('mach-d02-detail-radius');
    await radiusInput.fill('15');
    await radiusInput.dispatchEvent('change');

    const unitSel = page.getByTestId('display-unit-select');
    await unitSel.selectOption('in');
    const radiusIn = Number(await radiusInput.inputValue());
    expect(Math.abs(radiusIn - 15 / 25.4)).toBeLessThan(1e-4);

    await unitSel.selectOption('um');
    const radiusUm = Number(await radiusInput.inputValue());
    expect(Math.abs(radiusUm - 15_000)).toBeLessThan(1e-6);

    await unitSel.selectOption('mm');
    const radiusMm = Number(await radiusInput.inputValue());
    expect(Math.abs(radiusMm - 15)).toBeLessThan(1e-9);

    // 4. Generate Dimensioned Drawing Sheet off-thread in Web Worker
    const genBtn = page.getByTestId('mach-d02-generate-btn');
    await genBtn.scrollIntoViewIfNeeded();
    await genBtn.click();
    const statusEl = page.getByTestId('mach-hlr-status');
    await expect(statusEl).toHaveAttribute('data-state', 'valid', { timeout: 25_000 });
    await expect(statusEl).toContainText('ISO-A3');
    await expect(statusEl).toContainText('dims');
    await expect(statusEl).toContainText('hatch');
    await expect(page.getByTestId('mach-hlr-svg-preview').locator('svg')).toBeVisible();

    // 5. Download & validate live 1:1 PDF 1.4 (%PDF-1.4, exact 72/25.4 /MediaBox <= 1e-4 mm, xref)
    const pdfBtn = page.getByTestId('mach-d02-export-pdf-btn');
    await pdfBtn.scrollIntoViewIfNeeded();
    const [pdfDownload] = await Promise.all([page.waitForEvent('download'), pdfBtn.click()]);
    expect(pdfDownload.suggestedFilename()).toMatch(/-drawing-iso-a3\.pdf$/);
    const pdfBuf = await readDownloadBuffer(pdfDownload);
    const pdfAscii = pdfBuf.toString('latin1');
    expect(pdfAscii.startsWith('%PDF-1.4\n')).toBe(true);
    expect(pdfAscii).toContain('xref\n');
    expect(pdfAscii).toContain('startxref\n');
    expect(pdfAscii.trimEnd().endsWith('%%EOF')).toBe(true);
    const mediaMatch = /\/MediaBox\s*\[\s*0\s+0\s+([0-9.]+)\s+([0-9.]+)\s*\]/.exec(pdfAscii);
    expect(mediaMatch).not.toBeNull();
    const widthMm = Number(mediaMatch![1]) / PDF_PT_PER_MM;
    const heightMm = Number(mediaMatch![2]) / PDF_PT_PER_MM;
    expect(Math.abs(widthMm - 420)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(heightMm - 297)).toBeLessThanOrEqual(1e-4);

    // 6. Download & validate live 1:1 Drawing SVG (mm viewBox)
    const svgBtn = page.getByTestId('mach-d02-export-svg-btn');
    await svgBtn.scrollIntoViewIfNeeded();
    const [svgDownload] = await Promise.all([page.waitForEvent('download'), svgBtn.click()]);
    expect(svgDownload.suggestedFilename()).toMatch(/-drawing-iso-a3\.svg$/);
    const svgText = (await readDownloadBuffer(svgDownload)).toString('utf8');
    expect(svgText).toContain('viewBox="0 0 420');
    expect(svgText).toContain('mm"');
    expect(svgText).toContain('SJ-1001');

    // 7. Download & validate live 1:1 Drawing DXF ($INSUNITS = 4 + non-cut layers)
    const dxfBtn = page.getByTestId('mach-d02-export-dxf-btn');
    await dxfBtn.scrollIntoViewIfNeeded();
    const [dxfDownload] = await Promise.all([page.waitForEvent('download'), dxfBtn.click()]);
    expect(dxfDownload.suggestedFilename()).toMatch(/-drawing-iso-a3\.dxf$/);
    const dxfText = (await readDownloadBuffer(dxfDownload)).toString('utf8');
    expect(dxfText).toContain('$INSUNITS');
    expect(dxfText).toContain('\n4\n');
    expect(dxfText).toContain('DIMENSION');
    expect(dxfText).toContain('TITLEBLOCK');

    // 8. Active Assembly drawing sheet populates A-07 BOM rows off-thread
    await page.getByTestId('mach-tab-mates-clash').click();
    await page.getByTestId('mach-asm-preset').selectOption('gearbox-subassembly');
    await page.getByTestId('mach-asm-load-btn').click();
    await expect(page.getByTestId('mach-asm-clear-btn')).toBeEnabled({ timeout: 30_000 });

    await page.getByTestId('mach-tab-hlr').click();
    await page.getByTestId('mach-hlr-source').selectOption('active-assembly');
    await genBtn.scrollIntoViewIfNeeded();
    await genBtn.click();
    await expect(statusEl).toContainText(/\b[2-9]\d*\s+BOM\b/, { timeout: 25_000 });
    await expect(page.getByTestId('mach-hlr-svg-preview').locator('svg')).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('E-01 offline Service Worker generates D-02 drawing cleanly under context.setOffline(true) with COOP/COEP', async ({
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
      const d02Summary = page.getByTestId('mach-d02-summary');
      await d02Summary.scrollIntoViewIfNeeded();
      await d02Summary.click();
      const genBtn = page.getByTestId('mach-d02-generate-btn');
      await genBtn.scrollIntoViewIfNeeded();
      await genBtn.click();
      await expect(page.getByTestId('mach-hlr-status')).toContainText('ISO-A3', { timeout: 25_000 });
    } finally {
      await context.setOffline(false);
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
