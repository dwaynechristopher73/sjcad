import { expect, test, type Page } from '@playwright/test';

async function attachErrorCollectors(page: Page): Promise<{
  readonly consoleErrors: string[];
  readonly pageErrors: string[];
}> {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  return { consoleErrors, pageErrors };
}

test.describe('Wave 4 Track C (M4-UI-2): M3.4c PMs, M4.1 Overlays, M4.4 HPGL/Batch & M5.1 Instanced', () => {
  test('exercises M3.4c Hole + Scale + validation traps + undo/redo cleanly', async ({ page }) => {
    const { consoleErrors, pageErrors } = await attachErrorCollectors(page);
    await page.goto('/');
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
      timeout: 30_000,
    });

    // 1. Open M3.4c Hole PM (scrolled off-right-edge in SOLID ribbon)
    const holeBtn = page.getByTestId('create-hole-btn');
    await holeBtn.scrollIntoViewIfNeeded();
    await holeBtn.click();
    await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'hole');

    await page.getByTestId('pm-hole-kind').selectOption('counterbore');
    await page.getByTestId('pm-hole-thread-enabled').check();
    await page.getByTestId('pm-hole-thread-size').selectOption('M6');

    // Verify OR-04 DRO readout contains M6x1 + CBore and zero G-code tokens
    const droText = (await page.getByTestId('pm-hole-dro-readout').textContent()) ?? '';
    expect(droText).toContain('M6x1');
    expect(droText).toContain('CBore');
    expect(droText).not.toMatch(/\bG[0-9]+\b/);

    await page.getByTestId('pm-ok-btn').click();
    await expect(page.getByTestId('feature-tree')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('timeline-chip-feat-2')).toBeVisible();

    // Volume must be strictly less than original 24,000 mm^3 box
    const volAfterHole = (await page.getByTestId('viewport-volume-readout').textContent()) ?? '';
    expect(volAfterHole).not.toContain('24000.00 mm³');

    // 2. ScaleBody invalid trap (factor = 0) -> error shown -> valid 1.05x
    const scaleBtn = page.getByTestId('create-scale-body-btn');
    await scaleBtn.scrollIntoViewIfNeeded();
    await scaleBtn.click();
    await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'scaleBody');
    await page.getByTestId('pm-scale-factor').fill('0');
    await page.getByTestId('pm-ok-btn').click();
    await expect(page.getByTestId('pm-error')).toBeVisible();
    await page.getByTestId('pm-scale-factor').fill('1.05');
    await page.getByTestId('pm-ok-btn').click();
    await expect(page.getByTestId('timeline-chip-feat-3')).toBeVisible({ timeout: 20_000 });

    // 3. Undo / Redo restores exact feature count
    await page.getByTestId('quick-undo-btn').click();
    await expect(page.getByTestId('timeline-chip-feat-3')).toHaveCount(0);
    await page.getByTestId('quick-redo-btn').click();
    await expect(page.getByTestId('timeline-chip-feat-3')).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('exercises M4.1 all 5 U-02 surface analysis overlays, NURBS preview & M5.1 500-part instanced viewport', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await attachErrorCollectors(page);
    await page.goto('/');
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
      timeout: 30_000,
    });

    await page.getByTestId('ribbon-tab-inspect').click();
    const openSaBtn = page.getByTestId('open-surface-analysis-btn');
    await openSaBtn.click();
    await expect(page.getByTestId('surface-analysis-panel')).toBeVisible();

    // 1. OR-03 Draft-Angle Map on closed Box 1: +Z pull detects true bottom-face (-Z) undercut
    await page.getByTestId('sa-mode-draft').click();
    await page.getByTestId('sa-run-btn').click();
    await expect(page.getByTestId('sa-undercut-badge')).toHaveAttribute('data-has-undercut', 'true', {
      timeout: 20_000,
    });

    // 2. NURBS Gordon NetworkSrf Preview (+Z-facing open surface): +Z pull is CLEAR, -Z pull detects UNDERCUT;
    //    then exercise Zebra + Curvature + Comb + Deviation overlays
    await page.getByTestId('sa-source-select').selectOption('network');
    await page.getByTestId('sa-preview-nurbs-btn').click();
    await expect(page.getByTestId('sa-nurbs-status')).toContainText('NetworkSrf', {
      timeout: 20_000,
    });

    await page.getByTestId('sa-mode-draft').click();
    await page.getByTestId('sa-draft-pull').selectOption('+Z');
    await page.getByTestId('sa-run-btn').click();
    await expect(page.getByTestId('sa-undercut-badge')).toHaveAttribute('data-has-undercut', 'false', {
      timeout: 20_000,
    });
    await page.getByTestId('sa-draft-pull').selectOption('-Z');
    await page.getByTestId('sa-run-btn').click();
    await expect(page.getByTestId('sa-undercut-badge')).toHaveAttribute('data-has-undercut', 'true', {
      timeout: 20_000,
    });

    for (const mode of ['zebra', 'curvature', 'comb', 'deviation'] as const) {
      await page.getByTestId(`sa-mode-${mode}`).click();
      await page.getByTestId('sa-run-btn').click();
      await expect(page.getByTestId('sa-summary-readout')).toHaveAttribute('data-mode', mode, {
        timeout: 20_000,
      });
    }

    // 3. M5.1 500-Part Instanced Preview toggle & clean clear
    await page.getByTestId('sa-instanced-preview-btn').click();
    await expect(page.getByTestId('sa-instanced-status')).toHaveAttribute('data-active', 'true', {
      timeout: 25_000,
    });
    await expect(page.getByTestId('sa-instanced-status')).toContainText('500 instances');

    await page.getByTestId('sa-instanced-preview-btn').click();
    await expect(page.getByTestId('sa-instanced-status')).toHaveAttribute('data-active', 'false');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('exercises M4.4 HPGL drag-knife export and Multi-Die Batch Zero-Fabrication guard', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await attachErrorCollectors(page);
    await page.goto('/');
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
      timeout: 30_000,
    });

    await page.getByTestId('ribbon-tab-export').click();
    await page.getByTestId('inspect-open-export2d-btn').click();
    await expect(page.getByTestId('studio-drawer')).toBeVisible();

    // Reveal M4.4 HPGL & Multi-Die Batch below the fold (keeps 07-05.png pixel-identical by default)
    await page.getByTestId('tier1-m44-toggle-btn').click();
    const hpglBtn = page.getByTestId('tier1-export-hpgl-btn');
    await hpglBtn.scrollIntoViewIfNeeded();
    const dlPromise = page.waitForEvent('download');
    await hpglBtn.click();
    const dl = await dlPromise;
    expect(dl.suggestedFilename()).toMatch(/\.plt$/);
    await expect(page.getByTestId('tier1-hpgl-status')).toHaveAttribute('data-state', 'valid', {
      timeout: 15_000,
    });
    await expect(page.getByTestId('tier1-hpgl-status')).toContainText('40 plu/mm');

    // Multi-Die Batch with blank tonnage factor -> honest unknown_factor (Zero-Fabrication!)
    const batchBtn = page.getByTestId('tier1-batch-validate-btn');
    await batchBtn.scrollIntoViewIfNeeded();
    await batchBtn.click();
    await expect(page.getByTestId('tier1-batch-status')).toHaveAttribute(
      'data-tonnage-status',
      'unknown_factor',
      { timeout: 15_000 },
    );

    // Supply explicit press bed & safe factor (0.10 ton/in -> ~15.9 tons <= 20T/40T) -> within_capacity
    await page.getByTestId('tier1-batch-bed-w').fill('400');
    await page.getByTestId('tier1-batch-bed-h').fill('300');
    await page.getByTestId('tier1-batch-tonnage-input').fill('0.10');
    await batchBtn.click();
    await expect(page.getByTestId('tier1-batch-status')).toHaveAttribute(
      'data-tonnage-status',
      'within_capacity',
      { timeout: 15_000 },
    );
    await expect(page.getByTestId('tier1-batch-status')).toHaveAttribute('data-bed-status', 'fits_bed');
    await expect(page.getByTestId('tier1-batch-presses')).toContainText('Herman Schwabe 40-Ton');

    // Supply heavy tonnage factor (0.35 ton/in -> ~55.7 tons > 40T) -> honest exceeds_capacity
    await page.getByTestId('tier1-batch-tonnage-input').fill('0.35');
    await batchBtn.click();
    await expect(page.getByTestId('tier1-batch-status')).toHaveAttribute(
      'data-tonnage-status',
      'exceeds_capacity',
      { timeout: 15_000 },
    );

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
