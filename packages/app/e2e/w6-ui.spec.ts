import { readFileSync } from 'node:fs';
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

async function openMachineryPanel(page: Page): Promise<void> {
  await page.getByTestId('ribbon-tab-inspect').click();
  const btn = page.getByTestId('open-machinery-panel-btn');
  await btn.scrollIntoViewIfNeeded();
  await btn.click();
  await expect(page.getByTestId('machinery-panel')).toBeVisible();
}

test.describe('Wave 6 Track C (W6-UI): M5.2 Mates/Clash & M5.3 Sheet Metal/HLR Workbench', () => {
  test('M5.2 Mates & Exact B-Rep Interference: solve, conflict IIS trap, clean + seeded clash highlight', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await attachErrorCollectors(page);
    await page.goto('/');
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
      timeout: 30_000,
    });

    // Hidden by default at boot
    await expect(page.getByTestId('machinery-panel')).toBeHidden();
    await openMachineryPanel(page);

    // Edge trap: running interference with no active assembly shows structured non-crashing error
    await page.getByTestId('mach-run-interference-btn').click();
    await expect(page.getByTestId('mach-error')).toBeVisible();

    // Load Gearbox Subassembly & solve default M5.2 mates
    await page.getByTestId('mach-asm-preset').selectOption('gearbox-subassembly');
    await page.getByTestId('mach-asm-load-btn').click();
    await expect(page.getByTestId('mach-asm-clear-btn')).toBeEnabled({ timeout: 30_000 });

    await page.getByTestId('mach-solve-mates-btn').click();
    await expect(page.getByTestId('mach-mate-status')).toHaveAttribute('data-status', 'solved', {
      timeout: 20_000,
    });
    const maxLin = Number(
      (await page.getByTestId('mach-mate-status').getAttribute('data-max-linear-residual-mm')) ?? '1',
    );
    const maxAng = Number(
      (await page.getByTestId('mach-mate-status').getAttribute('data-max-angular-residual-rad')) ?? '1',
    );
    expect(maxLin).toBeLessThanOrEqual(1e-6);
    expect(maxAng).toBeLessThanOrEqual(1e-6);

    // Edge trap: add conflicting distance mate (50 mm on pinned wheel-1) -> IIS conflicts reported
    await page.getByTestId('mach-quick-mate-kind').selectOption('distance');
    await page.getByTestId('mach-quick-mate-value').fill('50');
    await page.getByTestId('mach-add-mate-btn').click();
    await expect(page.getByTestId('mach-mate-status')).toHaveAttribute('data-status', 'conflicting', {
      timeout: 15_000,
    });
    expect(
      Number((await page.getByTestId('mach-mate-status').getAttribute('data-conflict-count')) ?? '0'),
    ).toBeGreaterThanOrEqual(1);

    // Suppress the conflicting custom mate -> returns to solved cleanly
    await page.getByTestId('mach-mate-sup-mate-custom-1').click();
    await expect(page.getByTestId('mach-mate-status')).toHaveAttribute('data-status', 'solved', {
      timeout: 15_000,
    });

    // Run clean exact B-Rep interference check -> 0 clashes
    await page.getByTestId('mach-run-interference-btn').click();
    await expect(page.getByTestId('mach-interference-status')).toHaveAttribute(
      'data-interference-count',
      '0',
      { timeout: 25_000 },
    );

    // Enable Seed Clash Demo -> detects exact B-Rep overlap volume > 0 mm^3 & highlights colliding pair
    await page.getByTestId('mach-seed-clash-checkbox').check();
    await page.getByTestId('mach-run-interference-btn').click();
    await expect(page.getByTestId('mach-interference-status')).toHaveAttribute(
      'data-interference-count',
      /[1-9]\d*/,
      { timeout: 25_000 },
    );
    const clashRow = page.locator('[data-testid^="mach-clash-row-"][data-status="interference"]').first();
    await expect(clashRow).toBeVisible();
    expect(Number((await clashRow.getAttribute('data-volume-mm3')) ?? '0')).toBeGreaterThan(0);
    await clashRow.click();
    await expect(clashRow).toHaveAttribute('data-selected', 'true');

    await page.getByTestId('mach-asm-clear-btn').click();
    await expect(page.getByTestId('mach-asm-clear-btn')).toBeDisabled({ timeout: 15_000 });
    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('M5.3 Sheet Metal (MG-1 Hopper, Test 5 badge, SVG/DXF export, invalid traps) & HLR 2D Drawing + Bridgeport DRO Package', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await attachErrorCollectors(page);
    await page.goto('/');
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
      timeout: 30_000,
    });

    await openMachineryPanel(page);
    await page.getByTestId('mach-tab-sheet-metal').click();
    await expect(page.getByTestId('mach-sheet-metal-pane')).toBeVisible();

    // Test 5 reference-default warning badge must be visible
    await expect(page.getByTestId('mach-sm-ref-badge')).toBeVisible();
    await expect(page.getByTestId('mach-sm-ref-badge')).toHaveText(
      'Uncalibrated Reference Default — run MEASUREMENT-KIT Test 5',
    );

    // Edge trap 1: thickness <= 0 -> non-crashing error
    await page.getByTestId('mach-sm-thickness').fill('0');
    await page.getByTestId('mach-sm-build-btn').click();
    await expect(page.getByTestId('mach-error')).toBeVisible();

    // Edge trap 2: flangeLength <= OSSB -> non-crashing error
    await page.getByTestId('mach-sm-thickness').fill('2');
    await page.getByTestId('mach-sm-flange-len').fill('2');
    await page.getByTestId('mach-sm-build-btn').click();
    await expect(page.getByTestId('mach-error')).toBeVisible();

    // Build MG-1 4-Wall Hopper with 6061-T6 Aluminum
    await page.getByTestId('mach-sm-preset').selectOption('mg1-hopper');
    await page.getByTestId('mach-sm-material').selectOption('aluminum_6061_t6');
    await page.getByTestId('mach-sm-build-btn').click();
    await expect(page.getByTestId('mach-sm-status')).toHaveAttribute('data-state', 'valid', {
      timeout: 30_000,
    });
    expect(
      Number((await page.getByTestId('mach-sm-status').getAttribute('data-bend-count')) ?? '0'),
    ).toBeGreaterThanOrEqual(4);
    await expect(page.getByTestId('mach-sm-svg-preview').locator('svg')).toBeVisible();
    await expect(page.getByTestId('mach-sm-dfm-list')).toContainText('TIGHT_INSIDE_RADIUS');

    // Export Flat SVG & DXF
    const smSvgPromise = page.waitForEvent('download');
    await page.getByTestId('mach-sm-export-svg-btn').click();
    const smSvgDl = await smSvgPromise;
    expect(smSvgDl.suggestedFilename()).toMatch(/\.svg$/);
    const smSvgText = readFileSync((await smSvgDl.path())!, 'utf8');
    expect(smSvgText).toContain('<svg');

    const smDxfPromise = page.waitForEvent('download');
    await page.getByTestId('mach-sm-export-dxf-btn').click();
    const smDxfDl = await smDxfPromise;
    expect(smDxfDl.suggestedFilename()).toMatch(/\.dxf$/);
    const smDxfText = readFileSync((await smDxfDl.path())!, 'utf8');
    expect(smDxfText).toContain('ENTITIES');
    expect(smDxfText).toContain('BEND_LINES');

    // Switch to HLR 2D Drawing tab
    await page.getByTestId('mach-tab-hlr').click();
    await expect(page.getByTestId('mach-hlr-pane')).toBeVisible();

    // Edge trap: 0 views selected -> structured non-crashing error
    await page.getByTestId('mach-hlr-view-front').uncheck();
    await page.getByTestId('mach-hlr-view-top').uncheck();
    await page.getByTestId('mach-hlr-view-right').uncheck();
    await page.getByTestId('mach-hlr-view-iso').uncheck();
    await page.getByTestId('mach-hlr-generate-btn').click();
    await expect(page.getByTestId('mach-error')).toBeVisible();

    // Re-check all 4 views, select Active Sheet Metal Part + Third-Angle ASME Y14.5
    await page.getByTestId('mach-hlr-view-front').check();
    await page.getByTestId('mach-hlr-view-top').check();
    await page.getByTestId('mach-hlr-view-right').check();
    await page.getByTestId('mach-hlr-view-iso').check();
    await page.getByTestId('mach-hlr-source').selectOption('active-sheet-metal');
    await page.getByTestId('mach-hlr-convention').selectOption('third-angle');
    await page.getByTestId('mach-hlr-generate-btn').click();

    await expect(page.getByTestId('mach-hlr-status')).toHaveAttribute('data-state', 'valid', {
      timeout: 35_000,
    });
    await expect(page.getByTestId('mach-hlr-status')).toHaveAttribute('data-view-count', '4');
    await expect(page.getByTestId('mach-hlr-svg-preview').locator('svg')).toBeVisible();

    // Export HLR DXF & Bridgeport DRO Setup Package (0 G-code tokens)
    const hlrDxfPromise = page.waitForEvent('download');
    await page.getByTestId('mach-hlr-export-dxf-btn').click();
    const hlrDxfDl = await hlrDxfPromise;
    expect(hlrDxfDl.suggestedFilename()).toMatch(/\.dxf$/);
    expect(readFileSync((await hlrDxfDl.path())!, 'utf8')).toContain('VISIBLE');

    const pkgPromise = page.waitForEvent('download');
    await page.getByTestId('mach-hlr-export-package-btn').click();
    const pkgDl = await pkgPromise;
    expect(pkgDl.suggestedFilename()).toMatch(/bridgeport-dro-package\.json$/);
    const pkgJson = JSON.parse(readFileSync((await pkgDl.path())!, 'utf8')) as {
      readonly wcsCode: string;
      readonly setupSheetMarkdown: string;
      readonly stepAp242: string;
      readonly hlrSvg: string;
      readonly hlrDxf: string;
    };
    expect(pkgJson.wcsCode).toBe('MANUAL-DRO-ZERO');
    expect(pkgJson.stepAp242).toContain('ISO-10303-21');
    expect(pkgJson.hlrSvg).toContain('<svg');
    expect(pkgJson.hlrDxf).toContain('ENTITIES');
    expect(pkgJson.setupSheetMarkdown).toContain('MANUAL-DRO-ZERO');
    expect(pkgJson.setupSheetMarkdown).not.toMatch(/\bG(?:54|55|81|82|83|00|01)\b/);

    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
