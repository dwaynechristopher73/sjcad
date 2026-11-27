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

async function getSplineMidpointScreen(page: Page): Promise<{ readonly x: number; readonly y: number }> {
  return page.evaluate(() => {
    const hit = document.querySelector<SVGPathElement>(
      'g[data-kind="spline"] path.sketch-entity-hit',
    );
    const svg = document.querySelector<SVGSVGElement>('[data-testid="sketch-overlay"]');
    if (hit === null || svg === null) {
      throw new Error('Spline hit path or sketch overlay missing');
    }
    const total = hit.getTotalLength();
    const pt = hit.getPointAtLength(total * 0.5);
    const rect = svg.getBoundingClientRect();
    return { x: rect.left + pt.x, y: rect.top + pt.y };
  });
}

test.describe('Wave 5 Track C (W5-UI): M5.1 Assembly, 2D Sketch Spline/G2, Widened Extrude/Sweep & OR-03/OR-04', () => {
  test('M5.1 Assembly Workbench: load 3-level preset, visibility/suppress, highlight, AP242 XCAF STEP & clear', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await attachErrorCollectors(page);
    await page.goto('/');
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
      timeout: 30_000,
    });

    await page.getByTestId('ribbon-tab-inspect').click();
    const openAsmBtn = page.getByTestId('open-assembly-panel-btn');
    await openAsmBtn.scrollIntoViewIfNeeded();
    await openAsmBtn.click();
    await expect(page.getByTestId('assembly-panel')).toBeVisible();

    await page.getByTestId('asm-load-btn').click();
    await expect(page.getByTestId('asm-mass-readout')).toHaveAttribute('data-active-instances', /\d+/, {
      timeout: 30_000,
    });

    const initialMass = Number(
      (await page.getByTestId('asm-mass-readout').getAttribute('data-total-mass-grams')) ?? '0',
    );
    expect(initialMass).toBeGreaterThan(0);
    expect(await page.locator('[data-testid^="asm-bom-row-"]').count()).toBeGreaterThanOrEqual(4);
    expect(await page.locator('[data-testid^="asm-row-"]').count()).toBeGreaterThanOrEqual(6);

    // Toggle visibility of first subassembly row
    const firstVisBtn = page.locator('[data-testid^="asm-vis-"]').first();
    await firstVisBtn.click();
    await expect(firstVisBtn).toHaveAttribute('aria-pressed', 'false', { timeout: 15_000 });

    // Suppress first subassembly row -> total mass must decrease deterministically
    const firstSupBtn = page.locator('[data-testid^="asm-sup-"]').first();
    await firstSupBtn.click();
    await expect(firstSupBtn).toHaveAttribute('aria-pressed', 'true', { timeout: 15_000 });
    const suppressedMass = Number(
      (await page.getByTestId('asm-mass-readout').getAttribute('data-total-mass-grams')) ?? '0',
    );
    expect(suppressedMass).toBeLessThan(initialMass);

    // Unsuppress and select a leaf row to highlight
    await firstSupBtn.click();
    await expect(firstSupBtn).toHaveAttribute('aria-pressed', 'false', { timeout: 15_000 });
    const leafRow = page.locator('[data-testid^="asm-row-"]').last();
    await leafRow.locator('.asm-node-label').click();
    await expect(leafRow).toHaveAttribute('data-selected', 'true');

    // Export AP242 XCAF STEP and verify valid ISO-10303-21 STEP payload
    const dlPromise = page.waitForEvent('download');
    await page.getByTestId('asm-export-step-btn').click();
    const dl = await dlPromise;
    expect(dl.suggestedFilename()).toMatch(/\.step$/);
    await expect(page.getByTestId('asm-step-status')).toHaveAttribute('data-state', 'valid', {
      timeout: 25_000,
    });
    const stepPath = await dl.path();
    expect(stepPath).not.toBeNull();
    const stepText = readFileSync(stepPath!, 'utf8');
    expect(stepText).toContain('ISO-10303-21');
    expect(stepText).toContain('AP242');

    // Clear assembly cleanly
    await page.getByTestId('asm-clear-btn').click();
    await expect(page.getByTestId('asm-tree')).toContainText('No active assembly loaded', {
      timeout: 15_000,
    });
    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('M4.1 2D Sketch Spline (fitPoint) + G2 constraint + incompatible G2 warning + commit & undo/redo', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await attachErrorCollectors(page);
    await page.goto('/');
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
      timeout: 30_000,
    });

    await page.getByTestId('ribbon-tab-sketch').click();
    await page.getByTestId('sketch-new-btn').click();
    await page.getByTestId('origin-plane-top').locator('button').click();
    await expect(page.getByTestId('sketch-overlay')).toHaveAttribute('data-active', 'true');

    const box = await page.getByTestId('viewport-canvas').boundingBox();
    expect(box).not.toBeNull();
    const cx = box!.x + box!.width * 0.5;
    const cy = box!.y + box!.height * 0.5;

    // Draw an anchor line on the left
    await page.getByTestId('sketch-tool-line').click();
    await page.mouse.click(cx - 180, cy + 30);
    await page.mouse.click(cx - 60, cy + 30);
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-testid^="sketch-entity-line-"]')).toHaveCount(1);

    // Draw a 4-point Fit-Point Spline starting at the line's right endpoint
    const fitSplineBtn = page.getByTestId('sketch-tool-spline-fit');
    await fitSplineBtn.scrollIntoViewIfNeeded();
    await fitSplineBtn.click();
    await page.mouse.click(cx - 60, cy + 30);
    await page.mouse.click(cx + 15, cy - 55);
    await page.mouse.click(cx + 110, cy - 40);
    await page.mouse.click(cx + 185, cy + 35);
    await page.keyboard.press('Enter');

    await expect(page.locator('g[data-kind="spline"]')).toHaveCount(1);
    await expect(page.locator('g[data-kind="spline"] polyline.sketch-spline-control-poly')).toHaveCount(1);

    // Incompatible G2 trap (only 1 entity selected -> non-crashing status notice)
    await page.getByTestId('sketch-tool-select').click();
    const lineBox = await page.locator('[data-testid^="sketch-entity-line-"]').first().boundingBox();
    expect(lineBox).not.toBeNull();
    await page.mouse.click(lineBox!.x + lineBox!.width * 0.5, lineBox!.y + lineBox!.height * 0.5);
    const g2Btn = page.getByTestId('sketch-constraint-g2');
    await g2Btn.scrollIntoViewIfNeeded();
    await g2Btn.click();
    await expect(page.getByTestId('sketch-status-toast')).toContainText('G2');

    // Valid G2: select spline + Shift+Click anchor line -> click G2
    const splineMid = await getSplineMidpointScreen(page);
    await page.mouse.click(splineMid.x, splineMid.y);
    await page.keyboard.down('Shift');
    await page.mouse.click(lineBox!.x + lineBox!.width * 0.5, lineBox!.y + lineBox!.height * 0.5);
    await page.keyboard.up('Shift');
    await g2Btn.scrollIntoViewIfNeeded();
    await g2Btn.click();
    await expect(page.locator('[data-kind="g2"]')).toHaveCount(1);

    // Commit sketch (lowers spline via discretizeSketchSpline2D & filters 'g2') + Undo/Redo
    await page.getByTestId('sketch-finish-btn').click();
    await expect(page.getByTestId('timeline-chip-feat-2')).toBeVisible({ timeout: 20_000 });
    await page.getByTestId('quick-undo-btn').click();
    await expect(page.getByTestId('timeline-chip-feat-2')).toHaveCount(0);
    await page.getByTestId('quick-redo-btn').click();
    await expect(page.getByTestId('timeline-chip-feat-2')).toBeVisible();

    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Widened M3.4c Extrude (thin + 5° taper + invalid traps) & Sweep advanced controls', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await attachErrorCollectors(page);
    await page.goto('/');
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
      timeout: 30_000,
    });

    // Create a closed rectangle sketch on XY offset from starter Box 1
    await page.getByTestId('ribbon-tab-sketch').click();
    await page.getByTestId('sketch-new-btn').click();
    await page.getByTestId('origin-plane-top').locator('button').click();
    await expect(page.getByTestId('sketch-overlay')).toHaveAttribute('data-active', 'true');

    const box = await page.getByTestId('viewport-canvas').boundingBox();
    expect(box).not.toBeNull();
    const cx = box!.x + box!.width * 0.5;
    const cy = box!.y + box!.height * 0.5;

    await page.getByTestId('sketch-tool-rectangle').click();
    await page.mouse.click(cx + 80, cy - 60);
    await page.mouse.click(cx + 210, cy + 50);
    await expect(page.getByTestId('sketch-dof-badge')).toHaveAttribute('data-profile-count', '1', {
      timeout: 15_000,
    });
    await page.getByTestId('sketch-finish-btn').click();
    await expect(page.getByTestId('timeline-chip-feat-2')).toBeVisible({ timeout: 20_000 });

    // Open Extrude PM -> expand Advanced Extents / Thin / Taper
    await page.getByTestId('ribbon-tab-solid').click();
    await page.getByTestId('create-extrude-btn').click();
    await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'extrude');

    const advDetails = page.getByTestId('pm-extrude-advanced');
    await advDetails.locator('summary').click();

    // Invalid taper trap (>= 85 deg) -> pm-error shown
    await page.getByTestId('pm-extrude-taper-deg').fill('90');
    await page.getByTestId('pm-ok-btn').click();
    await expect(page.getByTestId('pm-error')).toBeVisible();

    // Invalid thin-wall trap (0 mm) -> pm-error shown
    await page.getByTestId('pm-extrude-taper-deg').fill('5');
    await page.getByTestId('pm-extrude-thin-enabled').check();
    await page.getByTestId('pm-extrude-thin-thickness').fill('0');
    await page.getByTestId('pm-ok-btn').click();
    await expect(page.getByTestId('pm-error')).toBeVisible();

    // Valid thin-wall (2 mm) + 5 deg taper -> commits cleanly
    await page.getByTestId('pm-extrude-thin-thickness').fill('2');
    await page.getByTestId('pm-ok-btn').click();
    await expect(page.getByTestId('timeline-chip-feat-3')).toBeVisible({ timeout: 25_000 });

    // Verify Sweep PM opens & exposes collapsible Guide Curve & Twist controls
    const sweepBtn = page.getByTestId('create-sweep-btn');
    await sweepBtn.scrollIntoViewIfNeeded();
    await sweepBtn.click();
    await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'sweep');
    await page.getByTestId('pm-sweep-advanced').locator('summary').click();
    await expect(page.getByTestId('pm-sweep-twist-deg')).toBeVisible();
    await expect(page.getByTestId('pm-sweep-curvilinear')).not.toBeChecked();
    await page.getByTestId('pm-cancel-btn').click();

    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('OR-03 Casting Shrink / Resin Chord & OR-04 Bridgeport DRO Export (0 holes + with Hole, 0 G-code tokens)', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await attachErrorCollectors(page);
    await page.goto('/');
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
      timeout: 30_000,
    });

    await page.getByTestId('ribbon-tab-inspect').click();
    await page.getByTestId('inspect-open-export2d-btn').click();
    await expect(page.getByTestId('studio-drawer')).toBeVisible();

    // Shop-readiness panel must be hidden by default (preserves 07-05 & 08-04 goldens)
    await expect(page.getByTestId('tier1-shop-panel')).toBeHidden();
    const toggleBtn = page.getByTestId('tier1-shop-toggle-btn');
    await toggleBtn.scrollIntoViewIfNeeded();
    await toggleBtn.click();
    await expect(page.getByTestId('tier1-shop-panel')).toBeVisible();

    // Selecting C83600 shows explicit Uncalibrated Reference Default warning badge
    await page.getByTestId('tier1-shrink-preset').selectOption('C83600');
    await expect(page.getByTestId('tier1-shrink-warning')).toBeVisible();
    await expect(page.getByTestId('tier1-shrink-warning')).toHaveText(
      'Uncalibrated Reference Default — run MEASUREMENT-KIT Test 2',
    );

    // Invalid custom L_cad <= 0 shows clean non-crashing diagnostic
    await page.getByTestId('tier1-shrink-preset').selectOption('custom');
    await page.getByTestId('tier1-shrink-lcad').fill('0');
    await page.getByTestId('tier1-export-stl-btn').click();
    await expect(page.getByTestId('tier1-error')).toBeVisible();

    // Switch back to C83600 and export scaled STL
    await page.getByTestId('tier1-shrink-preset').selectOption('C83600');
    const stlDlPromise = page.waitForEvent('download');
    await page.getByTestId('tier1-export-stl-btn').click();
    const stlDl = await stlDlPromise;
    expect(stlDl.suggestedFilename()).toMatch(/\.stl$/);
    await expect(page.getByTestId('tier1-3d-status')).toHaveAttribute('data-state', 'valid', {
      timeout: 20_000,
    });

    // OR-04 Bridgeport DRO mode with 0 holes -> non-crashing 0-hole warning + 0 CNC G-code tokens
    await page.getByTestId('tier1-machine-mode').selectOption('manual-knee-mill-dro');
    const droEmptyPromise = page.waitForEvent('download');
    await page.getByTestId('tier1-export-setup-md-btn').click();
    const droEmptyDl = await droEmptyPromise;
    await expect(page.getByTestId('tier1-3d-status')).toContainText('Bridgeport DRO', {
      timeout: 20_000,
    });
    await expect(page.getByTestId('tier1-3d-status')).toHaveAttribute('data-dro-hole-count', '0');
    const emptyMd = readFileSync((await droEmptyDl.path())!, 'utf8');
    expect(emptyMd).toContain('MANUAL-DRO-ZERO');
    expect(emptyMd).not.toMatch(/\bG(?:54|55|81|82|83|00|01)\b/);

    // Add an ISO M6 Hole feature -> re-export Bridgeport DRO Setup MD -> harvests hole coordinates, 0 G-code
    await page.getByTestId('studio-drawer-close-btn').click();
    await page.getByTestId('ribbon-tab-solid').click();
    const holeBtn = page.getByTestId('create-hole-btn');
    await holeBtn.scrollIntoViewIfNeeded();
    await holeBtn.click();
    await page.getByTestId('pm-ok-btn').click();
    await expect(page.getByTestId('timeline-chip-feat-2')).toBeVisible({ timeout: 20_000 });

    await page.getByTestId('ribbon-tab-inspect').click();
    await page.getByTestId('inspect-open-export2d-btn').click();
    const droWithHolePromise = page.waitForEvent('download');
    await page.getByTestId('tier1-export-setup-md-btn').click();
    const droWithHoleDl = await droWithHolePromise;
    const holeMd = readFileSync((await droWithHoleDl.path())!, 'utf8');
    expect(holeMd).toContain('MANUAL-DRO-ZERO');
    expect(holeMd).toContain('Hole 1');
    expect(holeMd).not.toMatch(/\bG(?:54|55|81|82|83|00|01)\b/);

    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
