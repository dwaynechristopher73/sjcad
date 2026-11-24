import { readFile } from 'node:fs/promises';
import { expect, test, type Download, type Page } from '@playwright/test';

interface ScreenPoint {
  readonly clientX: number;
  readonly clientY: number;
}

declare global {
  interface Window {
    __sjcadProject3D?: (point: readonly [number, number, number]) => ScreenPoint | null;
    __sjcadSketchProject?: (u: number, v: number) => ScreenPoint | null;
  }
}

function attachErrorWatchers(
  page: Page,
  consoleErrors: string[],
  pageErrors: string[],
): void {
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
}

async function waitForReady(page: Page): Promise<void> {
  await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
    timeout: 30_000,
  });
}

async function readVolumeMm3(page: Page): Promise<number> {
  const raw = (await page.getByTestId('viewport-volume-readout').textContent()) ?? '';
  const match = raw.match(/([0-9]+(?:\.[0-9]+)?)/);
  if (match === null || match[1] === undefined) {
    throw new Error(`Unable to parse volume readout from "${raw}"`);
  }
  return Number(match[1]);
}

async function expectVolumeClose(
  page: Page,
  expectedMm3: number,
  toleranceMm3 = 0.25,
  timeout = 15_000,
): Promise<void> {
  await expect(async () => {
    const actual = await readVolumeMm3(page);
    expect(Math.abs(actual - expectedMm3)).toBeLessThanOrEqual(toleranceMm3);
  }).toPass({ timeout });
}

async function project3D(
  page: Page,
  worldPoint: readonly [number, number, number],
): Promise<ScreenPoint> {
  const projected = await page.evaluate((pt) => {
    if (typeof window.__sjcadProject3D !== 'function') {
      return null;
    }
    return window.__sjcadProject3D(pt);
  }, worldPoint);
  if (projected === null) {
    throw new Error(`window.__sjcadProject3D returned null for [${worldPoint.join(', ')}]`);
  }
  return projected;
}

async function projectSketchPoint(page: Page, uMm: number, vMm: number): Promise<ScreenPoint> {
  const projected = await page.evaluate(
    ([u, v]) => {
      if (typeof window.__sjcadSketchProject !== 'function') {
        return null;
      }
      return window.__sjcadSketchProject(u, v);
    },
    [uMm, vMm] as const,
  );
  if (projected === null) {
    throw new Error(`window.__sjcadSketchProject(${String(uMm)}, ${String(vMm)}) returned null`);
  }
  return projected;
}

async function readDownloadText(download: Download): Promise<string> {
  const downloadPath = await download.path();
  if (downloadPath === null) {
    throw new Error(`Playwright download "${download.suggestedFilename()}" produced no file path`);
  }
  return readFile(downloadPath, 'utf8');
}

async function startCleanCanvas(page: Page): Promise<void> {
  await page.goto('/');
  await waitForReady(page);
  await expect(page.getByTestId('viewport-volume-readout')).toHaveText('24000.00 mm³');
  await page.getByTestId('tree-feature-delete-feat-1').click();
  await expect(page.getByTestId('tree-feature-feat-1')).toHaveCount(0);
  await expect(page.getByTestId('viewport-volume-readout')).toHaveText('0.00 mm³');
}

async function drawDimensionedRectangle(
  page: Page,
  u0: number,
  v0: number,
  u1: number,
  v1: number,
): Promise<void> {
  const width = Math.abs(u1 - u0);
  const height = Math.abs(v1 - v0);

  await page.getByTestId('sketch-tool-rectangle').click();
  await expect(page.getByTestId('sketch-tool-rectangle')).toHaveAttribute('data-active', 'true');

  const p0 = await projectSketchPoint(page, u0, v0);
  const p1 = await projectSketchPoint(page, u1, v1);
  await page.mouse.move(p0.clientX, p0.clientY);
  await page.mouse.click(p0.clientX, p0.clientY);
  await page.mouse.move(p1.clientX, p1.clientY, { steps: 4 });
  await page.mouse.click(p1.clientX, p1.clientY);

  await expect(page.locator('[data-testid^="sketch-entity-line-"]')).toHaveCount(4);
  await expect(page.locator('[data-testid^="sketch-profile-"]')).toHaveCount(1);

  // Apply exact driving width & height dimensions so analytical volumes match to < 0.01 mm³
  await page.getByTestId('sketch-tool-dimension').click();
  await expect(page.getByTestId('sketch-tool-dimension')).toHaveAttribute('data-active', 'true');

  const dimInput = page.getByTestId('sketch-dim-input');
  const midU = (u0 + u1) * 0.5;
  const maxV = Math.max(v0, v1);

  // Dimension the TOP horizontal edge first so its label offsets upward (outside the rectangle).
  const topMid = await projectSketchPoint(page, midU, maxV);
  await page.mouse.click(topMid.clientX, topMid.clientY);
  await expect(dimInput).toBeVisible();
  await dimInput.fill(String(width));
  await dimInput.press('Enter');
  await expect(dimInput).toBeHidden();
  await expect(page.locator('[data-testid^="sketch-dim-label-"]')).toHaveCount(1);

  // Read solved right-edge coordinates after width solve so small non-grid rectangles hit the exact right edge.
  const solvedPoints = await page
    .locator('[data-testid^="sketch-point-"]')
    .evaluateAll((els) =>
      els.map((el) => ({
        x: Number(el.getAttribute('data-x-mm')),
        y: Number(el.getAttribute('data-y-mm')),
      })),
    );
  const solvedMaxU = Math.max(...solvedPoints.map((p) => p.x));
  const solvedMidV =
    (Math.min(...solvedPoints.map((p) => p.y)) + Math.max(...solvedPoints.map((p) => p.y))) * 0.5;

  const rightMid = await projectSketchPoint(page, solvedMaxU, solvedMidV);
  await page.mouse.click(rightMid.clientX, rightMid.clientY);
  await expect(dimInput).toBeVisible();
  await dimInput.fill(String(height));
  await dimInput.press('Enter');
  await expect(dimInput).toBeHidden();

  await expect(page.locator('[data-testid^="sketch-dim-label-"]')).toHaveCount(2);
}

test('DatumPlane + 3D Sketch-on-DatumPlane picking + ruled Loft frustum + Undo/Redo', async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  attachErrorWatchers(page, consoleErrors, pageErrors);

  await startCleanCanvas(page);

  // 1. Create Sketch 1 on Top Plane (XY): 20 × 20 mm square centered at origin (A1 = 400 mm²)
  await page.getByTestId('ribbon-tab-sketch').click();
  await page.getByTestId('sketch-new-btn').click();
  await page.getByTestId('origin-plane-top').locator('button').click();

  const overlay = page.getByTestId('sketch-overlay');
  await expect(overlay).toHaveAttribute('data-active', 'true');
  await drawDimensionedRectangle(page, -10, -10, 10, 10);

  await page.getByTestId('sketch-finish-btn').click();
  await expect(overlay).toHaveAttribute('data-active', 'false');
  await expect(page.getByTestId('tree-feature-feat-2')).toContainText('Sketch 1');

  // 2. Create offset DatumPlane at Z = +50 mm from origin XY
  await page.getByTestId('ribbon-tab-solid').click();
  await page.getByTestId('create-datum-plane-btn').click();
  await expect(page.getByTestId('property-manager')).toBeVisible();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'datumPlane');
  await page.getByTestId('pm-datum-plane-mode').selectOption('offsetFromPlane');
  await page.getByTestId('pm-datum-plane-base').selectOption('origin:XY');
  await page.getByTestId('pm-datum-plane-offset').fill('50');
  await page.getByTestId('pm-ok-btn').click();

  await expect(page.getByTestId('feature-tree')).toBeVisible();
  await expect(page.getByTestId('tree-feature-feat-3')).toContainText('Datum Plane 1');

  // 3. Start Sketch 2 by 3D-picking Datum Plane 1 in the viewport (verifying datumPlane hover & tree pickable state)
  await page.getByTestId('ribbon-tab-sketch').click();
  await page.getByTestId('sketch-new-btn').click();
  const pickBanner = page.getByTestId('sketch-pick-banner');
  await expect(pickBanner).toBeVisible();
  await expect(page.getByTestId('tree-feature-feat-3')).toHaveClass(/\btree-datum-pickable\b/);

  const datumPt = await project3D(page, [0, 0, 50]);
  await page.mouse.move(datumPt.clientX, datumPt.clientY, { steps: 3 });
  await expect(pickBanner).toHaveAttribute('data-hover-kind', 'datumPlane', { timeout: 5_000 });
  await expect(pickBanner).toContainText('Datum Plane 1 (Datum Plane)');
  await page.mouse.click(datumPt.clientX, datumPt.clientY);
  await expect(overlay).toHaveAttribute('data-active', 'true');

  // Draw 10 × 10 mm square centered at origin on Datum Plane 1 (A2 = 100 mm²)
  await drawDimensionedRectangle(page, -5, -5, 5, 5);
  await page.getByTestId('sketch-finish-btn').click();
  await expect(overlay).toHaveAttribute('data-active', 'false');
  await expect(page.getByTestId('tree-feature-feat-4')).toContainText('Sketch 2');

  // 4. Ruled Loft between Sketch 1 (z = 0, A1 = 400) and Sketch 2 (z = 50, A2 = 100)
  await page.getByTestId('ribbon-tab-solid').click();
  await page.getByTestId('create-loft-btn').click();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'loft');
  await page.getByTestId('pm-loft-section-0').selectOption('feat-2');
  await page.getByTestId('pm-loft-section-1').selectOption('feat-4');
  await page.getByTestId('pm-loft-ruled').check();
  await page.getByTestId('pm-loft-solid').check();
  await page.getByTestId('pm-loft-operation').selectOption('new');
  await page.getByTestId('pm-ok-btn').click();

  await expect(page.getByTestId('feature-tree')).toBeVisible();
  await expect(page.getByTestId('tree-feature-feat-5')).toContainText('Loft 1');
  await expect(page.getByTestId('timeline-chip-feat-5')).toContainText('Loft 1');

  // Exact analytical frustum volume: V = (50 / 3) * (400 + 100 + sqrt(400 * 100)) = 11666.6667 mm³
  const expectedFrustumVol = (50 / 3) * (400 + 100 + Math.sqrt(400 * 100));
  await expectVolumeClose(page, expectedFrustumVol, 0.2);

  // Deterministic Undo / Redo on Loft 1
  await page.keyboard.press('Control+z');
  await expect(page.getByTestId('tree-feature-feat-5')).toHaveCount(0);
  await expect(page.getByTestId('viewport-volume-readout')).toHaveText('0.00 mm³');

  await page.keyboard.press('Control+y');
  await expect(page.getByTestId('tree-feature-feat-5')).toContainText('Loft 1');
  await expectVolumeClose(page, expectedFrustumVol, 0.2);

  await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('DatumAxis + Revolve-on-DatumAxis (90°) + CircularPattern (3×) + Undo/Redo', async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  attachErrorWatchers(page, consoleErrors, pageErrors);

  await startCleanCanvas(page);

  // 1. Create DatumAxis along Z: (0, 0, 0) -> (0, 0, 50)
  await page.getByTestId('create-datum-axis-btn').click();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'datumAxis');
  await page.getByTestId('pm-datum-axis-mode').selectOption('twoPoints');
  await page.getByTestId('pm-datum-axis-start-x').fill('0');
  await page.getByTestId('pm-datum-axis-start-y').fill('0');
  await page.getByTestId('pm-datum-axis-start-z').fill('0');
  await page.getByTestId('pm-datum-axis-end-x').fill('0');
  await page.getByTestId('pm-datum-axis-end-y').fill('0');
  await page.getByTestId('pm-datum-axis-end-z').fill('50');
  await page.getByTestId('pm-ok-btn').click();

  await expect(page.getByTestId('feature-tree')).toBeVisible();
  await expect(page.getByTestId('tree-feature-feat-2')).toContainText('Datum Axis 1');

  // 2. Sketch 1 on Front Plane (XZ): rectangle u in [10, 20], v in [0, 10] (A = 100 mm², centroid x = 15 mm)
  await page.getByTestId('ribbon-tab-sketch').click();
  await page.getByTestId('sketch-new-btn').click();
  await page.getByTestId('origin-plane-front').locator('button').click();

  const overlay = page.getByTestId('sketch-overlay');
  await expect(overlay).toHaveAttribute('data-active', 'true');
  await page.getByTestId('sketch-tool-rectangle').click();

  const r0 = await projectSketchPoint(page, 10, 0);
  const r1 = await projectSketchPoint(page, 20, 10);
  await page.mouse.move(r0.clientX, r0.clientY);
  await page.mouse.click(r0.clientX, r0.clientY);
  await page.mouse.move(r1.clientX, r1.clientY, { steps: 4 });
  await page.mouse.click(r1.clientX, r1.clientY);
  await expect(page.locator('[data-testid^="sketch-profile-"]')).toHaveCount(1);

  // Verify grid-snapped corner coordinates match exact u in [10, 20], v in [0, 10]
  const pts = page.locator('[data-testid^="sketch-point-"]');
  await expect(pts).toHaveCount(4);
  const xCoords = await pts.evaluateAll((els) =>
    els.map((el) => Number(el.getAttribute('data-x-mm'))).sort((a, b) => a - b),
  );
  const yCoords = await pts.evaluateAll((els) =>
    els.map((el) => Number(el.getAttribute('data-y-mm'))).sort((a, b) => a - b),
  );
  expect(xCoords[0]).toBeCloseTo(10, 3);
  expect(xCoords[3]).toBeCloseTo(20, 3);
  expect(yCoords[0]).toBeCloseTo(0, 3);
  expect(yCoords[3]).toBeCloseTo(10, 3);

  await page.getByTestId('sketch-finish-btn').click();
  await expect(overlay).toHaveAttribute('data-active', 'false');
  await expect(page.getByTestId('tree-feature-feat-3')).toContainText('Sketch 1');

  // 3. Revolve 90° around Datum Axis 1 -> exact Pappus quarter-torus V = (1/4) * 2π * 15 * 100 = 750π
  await page.getByTestId('ribbon-tab-solid').click();
  await page.getByTestId('create-revolve-btn').click();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'revolve');
  await expect(page.getByTestId('pm-revolve-sketch-select')).toHaveValue('feat-3');
  await page.getByTestId('pm-revolve-axis-select').selectOption('datumAxis:feat-2');
  await page.getByTestId('pm-revolve-angle').fill('90');
  await page.getByTestId('pm-revolve-operation').selectOption('new');
  await page.getByTestId('pm-ok-btn').click();

  await expect(page.getByTestId('feature-tree')).toBeVisible();
  await expect(page.getByTestId('tree-feature-feat-4')).toContainText('Revolve 1');

  const expectedQuarterTorusVol = 750 * Math.PI; // ~2356.1945 mm³
  await expectVolumeClose(page, expectedQuarterTorusVol, 0.25);

  // 4. Circular Pattern (count = 3, equalFullCircle, bodies) around Datum Axis 1 -> 3 × 750π
  await page.getByTestId('create-circular-pattern-btn').click();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'circularPattern');
  await page.getByTestId('pm-cpattern-target').selectOption('feat-4');
  await page.getByTestId('pm-cpattern-axis').selectOption('datumAxis:feat-2');
  await page.getByTestId('pm-cpattern-count').fill('3');
  await page.getByTestId('pm-cpattern-spacing').selectOption('equalFullCircle');
  await page.getByTestId('pm-cpattern-mode').selectOption('bodies');
  await page.getByTestId('pm-cpattern-include-seed').check();
  await page.getByTestId('pm-ok-btn').click();

  await expect(page.getByTestId('feature-tree')).toBeVisible();
  await expect(page.getByTestId('tree-feature-feat-5')).toContainText('Circular Pattern 1');
  await expect(page.getByTestId('timeline-chip-feat-5')).toContainText('Circular Pattern 1');

  const expectedPatternVol = 3 * expectedQuarterTorusVol; // ~7068.5835 mm³
  await expectVolumeClose(page, expectedPatternVol, 0.5);

  // Deterministic Undo / Redo on Circular Pattern 1
  await page.keyboard.press('Control+z');
  await expect(page.getByTestId('tree-feature-feat-5')).toHaveCount(0);
  await expectVolumeClose(page, expectedQuarterTorusVol, 0.25);

  await page.keyboard.press('Control+y');
  await expect(page.getByTestId('tree-feature-feat-5')).toContainText('Circular Pattern 1');
  await expectVolumeClose(page, expectedPatternVol, 0.5);

  await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('2D LinearPattern (3×2) + Mirror across YZ + Undo/Redo', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  attachErrorWatchers(page, consoleErrors, pageErrors);

  await startCleanCanvas(page);

  // 1. Fresh 10 × 10 × 10 mm Box at (50, 0, 0) -> exact 1000.00 mm³
  await page.getByTestId('create-box-btn').click();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'box');
  await page.getByTestId('pm-input-width').fill('10');
  await page.getByTestId('pm-input-depth').fill('10');
  await page.getByTestId('pm-input-height').fill('10');
  await page.getByTestId('pm-input-origin-x').fill('50');
  await page.getByTestId('pm-input-origin-y').fill('0');
  await page.getByTestId('pm-input-origin-z').fill('0');
  await page.getByTestId('pm-ok-btn').click();

  await expect(page.getByTestId('feature-tree')).toBeVisible();
  await expect(page.getByTestId('tree-feature-feat-2')).toContainText('Box 2');
  await expect(page.getByTestId('viewport-volume-readout')).toHaveText('1000.00 mm³');

  // 2. 2D LinearPattern: 3 along +X (spacing 20) × 2 along +Y (spacing 20) -> exact 6000.00 mm³
  await page.getByTestId('create-linear-pattern-btn').click();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'linearPattern');
  await page.getByTestId('pm-lpattern-target').selectOption('feat-2');
  await page.getByTestId('pm-lpattern-dir1').selectOption('X');
  await page.getByTestId('pm-lpattern-spacing1').fill('20');
  await page.getByTestId('pm-lpattern-count1').fill('3');
  await page.getByTestId('pm-lpattern-enable-dir2').check();
  await page.getByTestId('pm-lpattern-dir2').selectOption('Y');
  await page.getByTestId('pm-lpattern-spacing2').fill('20');
  await page.getByTestId('pm-lpattern-count2').fill('2');
  await page.getByTestId('pm-lpattern-mode').selectOption('bodies');
  await page.getByTestId('pm-lpattern-include-seed').check();
  await page.getByTestId('pm-ok-btn').click();

  await expect(page.getByTestId('feature-tree')).toBeVisible();
  await expect(page.getByTestId('tree-feature-feat-3')).toContainText('Linear Pattern 1');
  await expectVolumeClose(page, 6000, 0.05);

  // Undo / Redo on Linear Pattern 1
  await page.keyboard.press('Control+z');
  await expect(page.getByTestId('tree-feature-feat-3')).toHaveCount(0);
  await expect(page.getByTestId('viewport-volume-readout')).toHaveText('1000.00 mm³');

  await page.keyboard.press('Control+y');
  await expect(page.getByTestId('tree-feature-feat-3')).toContainText('Linear Pattern 1');
  await expectVolumeClose(page, 6000, 0.05);

  // 3. Mirror across Origin YZ plane (keepOriginal = true, operation = new) -> exact 2× = 12000.00 mm³
  await page.getByTestId('create-mirror-btn').click();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'mirror');
  await page.getByTestId('pm-mirror-target').selectOption('feat-3');
  await page.getByTestId('pm-mirror-plane').selectOption('origin:YZ');
  await page.getByTestId('pm-mirror-operation').selectOption('new');
  await page.getByTestId('pm-mirror-keep-original').check();
  await page.getByTestId('pm-ok-btn').click();

  await expect(page.getByTestId('feature-tree')).toBeVisible();
  await expect(page.getByTestId('tree-feature-feat-4')).toContainText('Mirror 1');
  await expectVolumeClose(page, 12_000, 0.05);

  // Undo / Redo on Mirror 1
  await page.keyboard.press('Control+z');
  await expect(page.getByTestId('tree-feature-feat-4')).toHaveCount(0);
  await expectVolumeClose(page, 6000, 0.05);

  await page.keyboard.press('Control+y');
  await expect(page.getByTestId('tree-feature-feat-4')).toContainText('Mirror 1');
  await expectVolumeClose(page, 12_000, 0.05);

  await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('Sweep + linear taper edit rebuild + Save/Open .sjcad.json round-trip + STEP AP242 + 1024×720 ribbon scroll', async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  attachErrorWatchers(page, consoleErrors, pageErrors);

  await startCleanCanvas(page);

  // 1. Profile Sketch 1 on Top Plane (XY): 6 × 6 mm square centered near origin (A = 36 mm²)
  await page.getByTestId('ribbon-tab-sketch').click();
  await page.getByTestId('sketch-new-btn').click();
  await page.getByTestId('origin-plane-top').locator('button').click();

  const overlay = page.getByTestId('sketch-overlay');
  await expect(overlay).toHaveAttribute('data-active', 'true');
  await drawDimensionedRectangle(page, -3, -3, 3, 3);

  await page.getByTestId('sketch-finish-btn').click();
  await expect(overlay).toHaveAttribute('data-active', 'false');
  await expect(page.getByTestId('tree-feature-feat-2')).toContainText('Sketch 1');

  // 2. Spine Sketch 2 on Front Plane (XZ): straight vertical line (0, 0) -> (0, 40) along +Z
  await page.getByTestId('ribbon-tab-sketch').click();
  await page.getByTestId('sketch-new-btn').click();
  await page.getByTestId('origin-plane-front').locator('button').click();
  await expect(overlay).toHaveAttribute('data-active', 'true');

  await page.getByTestId('sketch-tool-line').click();
  const spineStart = await projectSketchPoint(page, 0, 0);
  const spineEnd = await projectSketchPoint(page, 0, 40);
  await page.mouse.move(spineStart.clientX, spineStart.clientY);
  await page.mouse.click(spineStart.clientX, spineStart.clientY);
  await page.mouse.move(spineEnd.clientX, spineEnd.clientY, { steps: 4 });
  await page.mouse.click(spineEnd.clientX, spineEnd.clientY);
  await page.keyboard.press('Escape');

  await expect(page.locator('[data-testid^="sketch-entity-line-"]')).toHaveCount(1);

  // Dimension spine length to exact 40.0000 mm
  await page.getByTestId('sketch-tool-dimension').click();
  const spineMid = await projectSketchPoint(page, 0, 20);
  await page.mouse.click(spineMid.clientX, spineMid.clientY);
  const dimInput = page.getByTestId('sketch-dim-input');
  await expect(dimInput).toBeVisible();
  await dimInput.fill('40');
  await dimInput.press('Enter');
  await expect(dimInput).toBeHidden();
  await expect(
    page.locator('[data-testid^="sketch-dim-label-"][data-value-mm="40.0000"]'),
  ).toHaveCount(1);

  await page.getByTestId('sketch-finish-btn').click();
  await expect(overlay).toHaveAttribute('data-active', 'false');
  await expect(page.getByTestId('tree-feature-feat-3')).toContainText('Sketch 2');

  // 3. Uniform Sweep (law = none) -> exact volume 36 × 40 = 1440.00 mm³
  await page.getByTestId('ribbon-tab-solid').click();
  await page.getByTestId('create-sweep-btn').click();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'sweep');
  await page.getByTestId('pm-sweep-profile-sketch').selectOption('feat-2');
  await page.getByTestId('pm-sweep-spine-kind').selectOption('sketchEntities');
  await page.getByTestId('pm-sweep-spine-sketch').selectOption('feat-3');
  await page.getByTestId('pm-sweep-law').selectOption('none');
  await page.getByTestId('pm-sweep-operation').selectOption('new');
  await page.getByTestId('pm-ok-btn').click();

  await expect(page.getByTestId('feature-tree')).toBeVisible();
  await expect(page.getByTestId('tree-feature-feat-4')).toContainText('Sweep 1');
  await expectVolumeClose(page, 1440, 0.25);

  // 4. Edit Sweep 1 -> Linear scaling law (1 -> 0.5) -> exact frustum (40/3)*(36 + 9 + 18) = 840.00 mm³
  await page.getByTestId('tree-feature-edit-feat-4').click();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-mode', 'edit');
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'sweep');
  await page.getByTestId('pm-sweep-law').selectOption('linear');
  await page.getByTestId('pm-sweep-law-start').fill('1');
  await page.getByTestId('pm-sweep-law-end').fill('0.5');
  await page.getByTestId('pm-ok-btn').click();

  await expect(page.getByTestId('feature-tree')).toBeVisible();
  await expectVolumeClose(page, 840, 0.25);
  await expect(page.getByTestId('autosave-status')).toHaveAttribute('data-autosave-state', 'saved', {
    timeout: 15_000,
  });

  // 5. Save .sjcad.json -> New -> Open round-trip preserves exact 840.00 mm³ & Sweep 1
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('file-save-btn').click(),
  ]);
  const filename = download.suggestedFilename();
  expect(filename.endsWith('.sjcad.json')).toBe(true);
  const savedJson = await readDownloadText(download);
  const envelope = JSON.parse(savedJson) as {
    readonly format?: unknown;
    readonly schemaVersion?: unknown;
    readonly document?: { readonly features?: unknown };
  };
  expect(envelope.format).toBe('sjcad-document');
  expect(envelope.schemaVersion).toBe(1);
  expect(Array.isArray(envelope.document?.features)).toBe(true);

  await page.getByTestId('file-new-btn').click();
  await waitForReady(page);
  await expect(page.getByTestId('tree-feature-feat-1')).toContainText('Box 1');
  await expect(page.getByTestId('viewport-volume-readout')).toHaveText('24000.00 mm³');

  await page.getByTestId('file-open-input').setInputFiles({
    name: filename,
    mimeType: 'application/json',
    buffer: Buffer.from(savedJson, 'utf8'),
  });
  await waitForReady(page);
  await expect(page.getByTestId('document-alert-banner')).toBeHidden();
  await expect(page.getByTestId('tree-feature-feat-4')).toContainText('Sweep 1');
  await expectVolumeClose(page, 840, 0.25);

  // 6. Export STEP AP242 and verify ISO-10303-21 validity
  await page.getByTestId('ribbon-tab-export').click();
  await page.getByTestId('export-schema-select').selectOption('AP242');
  const [stepDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('export-step-btn').click(),
  ]);
  const stepStatus = page.getByTestId('step-status');
  await expect(stepStatus).toHaveAttribute('data-step-valid', 'true', { timeout: 20_000 });
  await expect(stepStatus).toContainText('ISO-10303-21 valid');

  const stepText = await readDownloadText(stepDownload);
  expect(stepText.trimStart().startsWith('ISO-10303-21;')).toBe(true);
  expect(stepText.trimEnd().endsWith('END-ISO-10303-21;')).toBe(true);

  // 7. Narrow viewport (1024×720) ribbon horizontal scroll without vertical clipping
  await page.setViewportSize({ width: 1024, height: 720 });
  await page.getByTestId('ribbon-tab-solid').click();

  const ribbonMetrics = await page.evaluate(() => {
    const panel = document.querySelector<HTMLElement>('[data-testid="ribbon-panel-solid"]');
    const style = panel !== null ? getComputedStyle(panel) : null;
    return {
      docScrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      overflowX: style?.overflowX ?? '',
      panelScrollHeight: panel?.scrollHeight ?? 0,
      panelClientHeight: panel?.clientHeight ?? 0,
    };
  });
  expect(ribbonMetrics.docScrollWidth).toBeLessThanOrEqual(ribbonMetrics.innerWidth);
  expect(ribbonMetrics.overflowX).toBe('auto');
  expect(ribbonMetrics.panelScrollHeight).toBeLessThanOrEqual(ribbonMetrics.panelClientHeight + 1);

  const constructButtons = [
    'create-datum-plane-btn',
    'create-datum-axis-btn',
    'create-mirror-btn',
    'create-linear-pattern-btn',
    'create-circular-pattern-btn',
    'create-loft-btn',
    'create-sweep-btn',
  ] as const;

  for (const testId of constructButtons) {
    const btn = page.getByTestId(testId);
    await btn.scrollIntoViewIfNeeded();
    await expect(btn).toBeVisible();
    const box = await btn.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(20);
    expect(box!.height).toBeGreaterThan(20);
  }

  await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
