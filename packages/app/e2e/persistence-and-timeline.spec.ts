import { readFile } from 'node:fs/promises';
import { expect, test, type BrowserContext, type Download, type Page } from '@playwright/test';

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

const DEFAULT_BOX_VOL = 20 * 30 * 40; // 24000.00 mm³
const DEFAULT_CYL_VOL = Math.PI * 10 * 10 * 30; // ~9424.77796 mm³
const FILLET_R2_L40_VOL = DEFAULT_BOX_VOL - (4 - Math.PI) * 40; // ~23965.6637 mm³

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
  toleranceMm3 = 0.05,
  timeout = 15_000,
): Promise<void> {
  await expect(async () => {
    const actual = await readVolumeMm3(page);
    expect(Math.abs(actual - expectedMm3)).toBeLessThanOrEqual(toleranceMm3);
  }).toPass({ timeout });
}

async function expectFeatureCount(page: Page, expectedCount: number): Promise<void> {
  const unit = expectedCount === 1 ? 'feature' : 'features';
  await expect(page.getByTestId('timeline-count')).toHaveText(
    new RegExp(`^${String(expectedCount)} ${unit}\\b`),
    { timeout: 15_000 },
  );
  await expect(page.locator('li[data-testid^="tree-feature-"]')).toHaveCount(expectedCount);
  await expect(page.locator('button[data-testid^="timeline-chip-"]')).toHaveCount(expectedCount);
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

async function projectSketchPoint(page: Page, xMm: number, yMm: number): Promise<ScreenPoint> {
  const projected = await page.evaluate(
    ([x, y]) => {
      if (typeof window.__sjcadSketchProject !== 'function') {
        return null;
      }
      return window.__sjcadSketchProject(x, y);
    },
    [xMm, yMm] as const,
  );
  if (projected === null) {
    throw new Error(`window.__sjcadSketchProject(${String(xMm)}, ${String(yMm)}) returned null`);
  }
  return projected;
}

async function pickTopologyIn3D(
  page: Page,
  worldPoint: readonly [number, number, number],
  chipSelector: string,
  expectedCount: number,
): Promise<void> {
  await expect
    .poll(
      async () => {
        const count = await page.locator(chipSelector).count();
        if (count >= expectedCount) {
          return count;
        }
        const pt = await project3D(page, worldPoint);
        await page.mouse.move(pt.clientX, pt.clientY);
        await page.mouse.click(pt.clientX, pt.clientY);
        return page.locator(chipSelector).count();
      },
      { timeout: 15_000, intervals: [200, 300, 500] },
    )
    .toBe(expectedCount);
}

async function waitForReady(page: Page): Promise<void> {
  await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
    timeout: 30_000,
  });
}

async function waitForSaved(page: Page): Promise<void> {
  await waitForReady(page);
  await expect(page.getByTestId('autosave-status')).toHaveAttribute('data-autosave-state', 'saved', {
    timeout: 15_000,
  });
}

async function readDownloadText(download: Download): Promise<string> {
  const downloadPath = await download.path();
  if (downloadPath === null) {
    throw new Error(`Playwright download "${download.suggestedFilename()}" did not produce a file path`);
  }
  return readFile(downloadPath, 'utf8');
}

async function killAndReopenTab(
  context: BrowserContext,
  currentPage: Page,
  consoleErrors: string[],
  pageErrors: string[],
): Promise<Page> {
  await expect(currentPage.getByTestId('webgl-status')).toHaveText('OK (0)');
  await currentPage.close({ runBeforeUnload: false });

  const nextPage = await context.newPage();
  attachErrorWatchers(nextPage, consoleErrors, pageErrors);
  await nextPage.goto('/');
  await waitForReady(nextPage);
  await expect(nextPage.getByTestId('autosave-status')).toHaveAttribute(
    'data-autosave-state',
    'recovered',
    { timeout: 15_000 },
  );
  await expect(nextPage.getByTestId('webgl-status')).toHaveText('OK (0)');
  return nextPage;
}

test('E-03 50 killed-tab crash recovery gate (0 data loss)', async ({ context }) => {
  test.setTimeout(240_000);

  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  // Keep a lightweight blank anchor page open so Chromium retains origin storage
  // across all 50 abrupt app-tab kills (page.close({ runBeforeUnload: false })).
  const anchorPage = await context.newPage();
  let appPage = await context.newPage();
  attachErrorWatchers(appPage, consoleErrors, pageErrors);

  let completedKillCycles = 0;

  try {
    await appPage.goto('/');
    await waitForReady(appPage);
    await expect(appPage.getByTestId('autosave-status')).toHaveAttribute(
      'data-autosave-state',
      'idle',
    );
    await expectFeatureCount(appPage, 1);
    await expectVolumeClose(appPage, DEFAULT_BOX_VOL, 0.05);

    // Cycle 1: Create Fillet 1 (feat-2) on Box 1 front-right vertical edge [20, 0, 20], R = 2 mm
    await appPage.getByTestId('create-fillet-btn').click();
    await expect(appPage.getByTestId('property-manager')).toHaveAttribute('data-kind', 'fillet');
    await pickTopologyIn3D(
      appPage,
      [20, 0, 20],
      '[data-testid^="pm-edge-chip-"]:not([data-testid^="pm-edge-chip-remove-"])',
      1,
    );
    await appPage.getByTestId('pm-fillet-radius').fill('2');
    await appPage.getByTestId('pm-ok-btn').click();
    await expect(appPage.getByTestId('tree-feature-feat-2')).toContainText('Fillet 1');
    await expectVolumeClose(appPage, FILLET_R2_L40_VOL, 0.05);
    await waitForSaved(appPage);

    appPage = await killAndReopenTab(context, appPage, consoleErrors, pageErrors);
    completedKillCycles += 1;
    await expectFeatureCount(appPage, 2);
    await expect(appPage.getByTestId('tree-feature-feat-2')).toContainText('Fillet 1');
    await expectVolumeClose(appPage, FILLET_R2_L40_VOL, 0.05);

    // Cycle 2: Suppress Fillet 1 (feat-2) -> restores Box 1 volume (24000.00 mm³)
    await appPage.getByTestId('tree-suppress-feat-2').click();
    await expect(appPage.getByTestId('tree-feature-feat-2')).toHaveAttribute(
      'data-suppressed',
      'true',
    );
    await expectVolumeClose(appPage, DEFAULT_BOX_VOL, 0.05);
    await waitForSaved(appPage);

    appPage = await killAndReopenTab(context, appPage, consoleErrors, pageErrors);
    completedKillCycles += 1;
    await expectFeatureCount(appPage, 2);
    await expect(appPage.getByTestId('tree-feature-feat-2')).toHaveAttribute(
      'data-suppressed',
      'true',
    );
    await expect(appPage.getByTestId('timeline-chip-feat-2')).toHaveAttribute(
      'data-suppressed',
      'true',
    );
    await expect(appPage.getByTestId('tree-suppress-feat-2')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expectVolumeClose(appPage, DEFAULT_BOX_VOL, 0.05);

    // Cycle 3: Unsuppress Fillet 1 (feat-2) -> restores filleted volume
    await appPage.getByTestId('tree-suppress-feat-2').click();
    await expect(appPage.getByTestId('tree-feature-feat-2')).toHaveAttribute(
      'data-suppressed',
      'false',
    );
    await expectVolumeClose(appPage, FILLET_R2_L40_VOL, 0.05);
    await waitForSaved(appPage);

    appPage = await killAndReopenTab(context, appPage, consoleErrors, pageErrors);
    completedKillCycles += 1;
    await expectFeatureCount(appPage, 2);
    await expect(appPage.getByTestId('tree-feature-feat-2')).toHaveAttribute(
      'data-suppressed',
      'false',
    );
    await expect(appPage.getByTestId('timeline-chip-feat-2')).toHaveAttribute(
      'data-suppressed',
      'false',
    );
    await expectVolumeClose(appPage, FILLET_R2_L40_VOL, 0.05);

    // Cycle 4: Create Sketch 1 (feat-3) on Origin Top (XY) plane with a closed rectangle
    await appPage.getByTestId('ribbon-tab-sketch').click();
    await appPage.getByTestId('sketch-new-btn').click();
    await appPage.getByTestId('origin-plane-top').locator('button').click();
    await expect(appPage.getByTestId('sketch-overlay')).toHaveAttribute('data-active', 'true');
    await appPage.getByTestId('sketch-tool-rectangle').click();
    const rectP0 = await projectSketchPoint(appPage, 0, 0);
    const rectP2 = await projectSketchPoint(appPage, 10, 10);
    await appPage.mouse.move(rectP0.clientX, rectP0.clientY);
    await appPage.mouse.click(rectP0.clientX, rectP0.clientY);
    await appPage.mouse.move(rectP2.clientX, rectP2.clientY, { steps: 4 });
    await appPage.mouse.click(rectP2.clientX, rectP2.clientY);
    await expect(appPage.locator('[data-testid^="sketch-profile-"]')).toHaveCount(1);
    await appPage.getByTestId('sketch-finish-btn').click();
    await expect(appPage.getByTestId('sketch-overlay')).toHaveAttribute('data-active', 'false');
    await expect(appPage.getByTestId('tree-feature-feat-3')).toContainText('Sketch 1');
    await waitForSaved(appPage);

    appPage = await killAndReopenTab(context, appPage, consoleErrors, pageErrors);
    completedKillCycles += 1;
    await expectFeatureCount(appPage, 3);
    await expect(appPage.getByTestId('tree-feature-feat-3')).toContainText('Sketch 1');
    await expectVolumeClose(appPage, FILLET_R2_L40_VOL, 0.05);

    // Cycle 5: Create Extrude 1 (feat-4) as a new solid from Sketch 1 (blind depth 10 mm)
    await appPage.getByTestId('ribbon-tab-solid').click();
    await appPage.getByTestId('create-extrude-btn').click();
    await expect(appPage.getByTestId('property-manager')).toHaveAttribute('data-kind', 'extrude');
    await expect(appPage.getByTestId('pm-extrude-sketch-select')).toHaveValue('feat-3');
    await appPage.getByTestId('pm-extrude-operation').selectOption('new');
    await appPage.getByTestId('pm-extrude-extent').selectOption('blind');
    await appPage.getByTestId('pm-extrude-depth').fill('10');
    await appPage.getByTestId('pm-ok-btn').click();
    await expect(appPage.getByTestId('tree-feature-feat-4')).toContainText('Extrude 1');
    await waitForSaved(appPage);
    await expect
      .poll(() => readVolumeMm3(appPage), { timeout: 15_000 })
      .toBeGreaterThan(FILLET_R2_L40_VOL + 500);
    const extrudeTotalVol = await readVolumeMm3(appPage);

    appPage = await killAndReopenTab(context, appPage, consoleErrors, pageErrors);
    completedKillCycles += 1;
    await expectFeatureCount(appPage, 4);
    await expect(appPage.getByTestId('tree-feature-feat-4')).toContainText('Extrude 1');
    await expectVolumeClose(appPage, extrudeTotalVol, 0.05);

    // Cycle 6: Roll back timeline to immediately after Box 1 (feat-1)
    await appPage.getByTestId('timeline-rollback-target-feat-1').click();
    await expect(appPage.getByTestId('timeline-rollback-bar')).toHaveAttribute(
      'data-rollback-feature-id',
      'feat-1',
    );
    await expect(appPage.getByTestId('timeline-chip-feat-4')).toHaveAttribute(
      'data-rolled-back',
      'true',
    );
    await expectVolumeClose(appPage, DEFAULT_BOX_VOL, 0.05);
    await waitForSaved(appPage);

    appPage = await killAndReopenTab(context, appPage, consoleErrors, pageErrors);
    completedKillCycles += 1;
    await expectFeatureCount(appPage, 4);
    await expect(appPage.getByTestId('timeline-rollback-bar')).toHaveAttribute(
      'data-rollback-feature-id',
      'feat-1',
    );
    for (const rolledId of ['feat-2', 'feat-3', 'feat-4'] as const) {
      await expect(appPage.getByTestId(`tree-feature-${rolledId}`)).toHaveAttribute(
        'data-rolled-back',
        'true',
      );
      await expect(appPage.getByTestId(`timeline-chip-${rolledId}`)).toHaveAttribute(
        'data-rolled-back',
        'true',
      );
    }
    await expectVolumeClose(appPage, DEFAULT_BOX_VOL, 0.05);

    // Cycle 7: Restore End of Part via timeline-rollback-end
    await appPage.getByTestId('timeline-rollback-end').click();
    await expect(appPage.getByTestId('timeline-rollback-bar')).toHaveAttribute(
      'data-rollback-feature-id',
      'end',
    );
    await expectVolumeClose(appPage, extrudeTotalVol, 0.05);
    await waitForSaved(appPage);

    appPage = await killAndReopenTab(context, appPage, consoleErrors, pageErrors);
    completedKillCycles += 1;
    await expectFeatureCount(appPage, 4);
    await expect(appPage.getByTestId('timeline-rollback-bar')).toHaveAttribute(
      'data-rollback-feature-id',
      'end',
    );
    await expect(appPage.getByTestId('timeline-chip-feat-4')).toHaveAttribute(
      'data-rolled-back',
      'false',
    );
    await expectVolumeClose(appPage, extrudeTotalVol, 0.05);

    // Cycle 8: Add Cylinder 1 (feat-5, r = 10 mm, h = 30 mm)
    await appPage.getByTestId('create-cylinder-btn').click();
    await expect(appPage.getByTestId('property-manager')).toHaveAttribute('data-kind', 'cylinder');
    await appPage.getByTestId('pm-input-radius').fill('10');
    await appPage.getByTestId('pm-input-height').fill('30');
    await appPage.getByTestId('pm-ok-btn').click();
    await expect(appPage.getByTestId('tree-feature-feat-5')).toContainText('Cylinder 1');
    await expectVolumeClose(appPage, extrudeTotalVol + DEFAULT_CYL_VOL, 0.05);
    await waitForSaved(appPage);

    appPage = await killAndReopenTab(context, appPage, consoleErrors, pageErrors);
    completedKillCycles += 1;
    await expectFeatureCount(appPage, 5);
    await expect(appPage.getByTestId('tree-feature-feat-5')).toContainText('Cylinder 1');
    await expectVolumeClose(appPage, extrudeTotalVol + DEFAULT_CYL_VOL, 0.05);

    // Cycle 9: Delete Extrude 1 (feat-4)
    await appPage.getByTestId('tree-feature-delete-feat-4').click();
    await expect(appPage.getByTestId('tree-feature-feat-4')).toHaveCount(0);
    await expectVolumeClose(appPage, FILLET_R2_L40_VOL + DEFAULT_CYL_VOL, 0.05);
    await waitForSaved(appPage);

    appPage = await killAndReopenTab(context, appPage, consoleErrors, pageErrors);
    completedKillCycles += 1;
    await expectFeatureCount(appPage, 4);
    await expect(appPage.getByTestId('tree-feature-feat-4')).toHaveCount(0);
    await expectVolumeClose(appPage, FILLET_R2_L40_VOL + DEFAULT_CYL_VOL, 0.05);

    // Cycle 10: Delete Fillet 1 (feat-2) -> Box 1 returns to unfilleted 24000.00 mm³
    await appPage.getByTestId('tree-feature-delete-feat-2').click();
    await expect(appPage.getByTestId('tree-feature-feat-2')).toHaveCount(0);
    await expectVolumeClose(appPage, DEFAULT_BOX_VOL + DEFAULT_CYL_VOL, 0.05);
    await waitForSaved(appPage);

    appPage = await killAndReopenTab(context, appPage, consoleErrors, pageErrors);
    completedKillCycles += 1;
    await expectFeatureCount(appPage, 3);
    await expect(appPage.getByTestId('tree-feature-feat-2')).toHaveCount(0);
    await expectVolumeClose(appPage, DEFAULT_BOX_VOL + DEFAULT_CYL_VOL, 0.05);

    // Cycle 11: Delete Sketch 1 (feat-3) -> clean 2-primitive model (feat-1 Box 1 + feat-5 Cylinder 1)
    await appPage.getByTestId('tree-feature-delete-feat-3').click();
    await expect(appPage.getByTestId('tree-feature-feat-3')).toHaveCount(0);
    await expectVolumeClose(appPage, DEFAULT_BOX_VOL + DEFAULT_CYL_VOL, 0.05);
    await waitForSaved(appPage);

    appPage = await killAndReopenTab(context, appPage, consoleErrors, pageErrors);
    completedKillCycles += 1;
    await expectFeatureCount(appPage, 2);
    await expect(appPage.getByTestId('tree-feature-feat-3')).toHaveCount(0);
    await expectVolumeClose(appPage, DEFAULT_BOX_VOL + DEFAULT_CYL_VOL, 0.05);

    // Cycles 12..50: 39 deterministic mixed rollback, dimension edit, and suppress/unsuppress kills
    let currentBoxWidth = 20;
    let cylSuppressed = false;
    let rolledBackToBox = false;

    for (let cycle = 12; cycle <= 50; cycle += 1) {
      const phase = cycle % 5;

      if (phase === 2) {
        // Roll back before Cylinder 1 (feat-5)
        await appPage.getByTestId('timeline-rollback-target-feat-1').click();
        rolledBackToBox = true;
      } else if (phase === 3) {
        // Restore End of Part
        await appPage.getByTestId('timeline-rollback-end').click();
        rolledBackToBox = false;
      } else if (phase === 4) {
        // Parametric dimension edit on Box 1 width -> unique volume per cycle
        currentBoxWidth = 20 + cycle;
        await appPage.getByTestId('tree-feature-edit-feat-1').click();
        await expect(appPage.getByTestId('property-manager')).toHaveAttribute('data-mode', 'edit');
        await expect(appPage.getByTestId('property-manager')).toHaveAttribute('data-kind', 'box');
        await appPage.getByTestId('pm-input-width').fill(String(currentBoxWidth));
        await appPage.getByTestId('pm-ok-btn').click();
        await expect(appPage.getByTestId('feature-tree')).toBeVisible();
      } else if (phase === 0) {
        // Suppress Cylinder 1 (feat-5)
        await appPage.getByTestId('tree-suppress-feat-5').click();
        cylSuppressed = true;
      } else {
        // phase === 1: Unsuppress Cylinder 1 (feat-5)
        await appPage.getByTestId('tree-suppress-feat-5').click();
        cylSuppressed = false;
      }

      const expectedVol =
        currentBoxWidth * 30 * 40 + (cylSuppressed || rolledBackToBox ? 0 : DEFAULT_CYL_VOL);
      await expectVolumeClose(appPage, expectedVol, 0.05);
      await waitForSaved(appPage);

      appPage = await killAndReopenTab(context, appPage, consoleErrors, pageErrors);
      completedKillCycles += 1;

      await expectFeatureCount(appPage, 2);
      await expectVolumeClose(appPage, expectedVol, 0.05);
      await expect(appPage.getByTestId('timeline-rollback-bar')).toHaveAttribute(
        'data-rollback-feature-id',
        rolledBackToBox ? 'feat-1' : 'end',
      );
      await expect(appPage.getByTestId('tree-feature-feat-5')).toHaveAttribute(
        'data-suppressed',
        String(cylSuppressed),
      );
      await expect(appPage.getByTestId('timeline-chip-feat-5')).toHaveAttribute(
        'data-suppressed',
        String(cylSuppressed),
      );
      await expect(appPage.getByTestId('tree-feature-feat-5')).toHaveAttribute(
        'data-rolled-back',
        String(rolledBackToBox),
      );
      await expect(appPage.getByTestId('timeline-chip-feat-5')).toHaveAttribute(
        'data-rolled-back',
        String(rolledBackToBox),
      );
    }

    expect(completedKillCycles).toBe(50);
    await expect(appPage.getByTestId('webgl-status')).toHaveText('OK (0)');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  } finally {
    if (!appPage.isClosed()) {
      await appPage.close();
    }
    if (!anchorPage.isClosed()) {
      await anchorPage.close();
    }
  }
});

test('Save/Open .sjcad.json round-trip, New document reset, and corrupt/future-version error resilience', async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  attachErrorWatchers(page, consoleErrors, pageErrors);

  await page.goto('/');
  await waitForReady(page);
  await expect(page.getByTestId('viewport-volume-readout')).toHaveText('24000.00 mm³');

  // 1. Mutate default document: resize Box 1 width 20 -> 35 mm (42000.00 mm³) and add Cylinder 1
  await page.getByTestId('tree-feature-edit-feat-1').click();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-mode', 'edit');
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'box');
  await page.getByTestId('pm-input-width').fill('35');
  await page.getByTestId('pm-ok-btn').click();
  await expect(page.getByTestId('viewport-volume-readout')).toHaveText('42000.00 mm³');

  await page.getByTestId('create-cylinder-btn').click();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'cylinder');
  await page.getByTestId('pm-input-radius').fill('10');
  await page.getByTestId('pm-input-height').fill('30');
  await page.getByTestId('pm-ok-btn').click();

  const expectedMutatedVol = 35 * 30 * 40 + DEFAULT_CYL_VOL;
  await expectFeatureCount(page, 2);
  await expect(page.getByTestId('tree-feature-feat-2')).toContainText('Cylinder 1');
  await expectVolumeClose(page, expectedMutatedVol, 0.05);
  await waitForSaved(page);

  // 2. Save .sjcad.json and verify envelope format, schemaVersion, and feature count
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('file-save-btn').click(),
  ]);
  const suggestedFilename = download.suggestedFilename();
  expect(suggestedFilename.endsWith('.sjcad.json')).toBe(true);

  const savedJson = await readDownloadText(download);
  const parsed: unknown = JSON.parse(savedJson);
  expect(typeof parsed).toBe('object');
  expect(parsed).not.toBeNull();
  const envelope = parsed as {
    readonly format?: unknown;
    readonly schemaVersion?: unknown;
    readonly document?: { readonly features?: unknown };
  };
  expect(envelope.format).toBe('sjcad-document');
  expect(envelope.schemaVersion).toBe(1);
  expect(Array.isArray(envelope.document?.features)).toBe(true);
  expect((envelope.document?.features as readonly unknown[]).length).toBe(2);

  // 3. New document resets cleanly to Box 1 (24000.00 mm³)
  await page.getByTestId('file-new-btn').click();
  await waitForSaved(page);
  await expectFeatureCount(page, 1);
  await expect(page.getByTestId('tree-feature-feat-1')).toContainText('Box 1');
  await expect(page.getByTestId('tree-feature-feat-2')).toHaveCount(0);
  await expect(page.getByTestId('viewport-volume-readout')).toHaveText('24000.00 mm³');

  // 4. Open saved .sjcad.json via hidden file input and verify exact 2-feature restoration
  await page.getByTestId('file-open-input').setInputFiles({
    name: suggestedFilename,
    mimeType: 'application/json',
    buffer: Buffer.from(savedJson, 'utf8'),
  });
  await waitForReady(page);
  await expectFeatureCount(page, 2);
  await expect(page.getByTestId('tree-feature-feat-1')).toContainText('Box 1');
  await expect(page.getByTestId('tree-feature-feat-2')).toContainText('Cylinder 1');
  await expectVolumeClose(page, expectedMutatedVol, 0.05);
  await expect(page.getByTestId('document-alert-banner')).toBeHidden();

  // 5. Upload malformed/corrupt JSON -> non-crashing INVALID_JSON banner, active document preserved
  await page.getByTestId('file-open-input').setInputFiles({
    name: 'corrupt.sjcad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{ not valid json', 'utf8'),
  });
  const alertBanner = page.getByTestId('document-alert-banner');
  await expect(alertBanner).toBeVisible({ timeout: 10_000 });
  await expect(alertBanner).toHaveAttribute('data-error-code', 'INVALID_JSON');
  await waitForReady(page);
  await expectFeatureCount(page, 2);
  await expectVolumeClose(page, expectedMutatedVol, 0.05);
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);

  await page.getByTestId('document-alert-dismiss').click();
  await expect(alertBanner).toBeHidden();

  // 6. Upload future-version JSON (schemaVersion: 999) -> UNSUPPORTED_FUTURE_VERSION banner, document preserved
  await page.getByTestId('file-open-input').setInputFiles({
    name: 'future-v999.sjcad.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({ format: 'sjcad-document', schemaVersion: 999, document: {} }),
      'utf8',
    ),
  });
  await expect(alertBanner).toBeVisible({ timeout: 10_000 });
  await expect(alertBanner).toHaveAttribute('data-error-code', 'UNSUPPORTED_FUTURE_VERSION');
  await waitForReady(page);
  await expectFeatureCount(page, 2);
  await expectVolumeClose(page, expectedMutatedVol, 0.05);

  await page.getByTestId('document-alert-dismiss').click();
  await expect(alertBanner).toBeHidden();

  await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('Feature Suppress, Timeline Rollback Bar, mid-rollback undo/redo, and Ctrl+S shortcut', async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  attachErrorWatchers(page, consoleErrors, pageErrors);

  await page.goto('/');
  await waitForReady(page);
  await expect(page.getByTestId('viewport-volume-readout')).toHaveText('24000.00 mm³');

  // 1. Add Cylinder 1 (feat-2, r = 10, h = 30 -> ~9424.78 mm³; total ~33424.78 mm³)
  await page.getByTestId('create-cylinder-btn').click();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'cylinder');
  await page.getByTestId('pm-input-radius').fill('10');
  await page.getByTestId('pm-input-height').fill('30');
  await page.getByTestId('pm-ok-btn').click();

  const expectedCombinedVol = DEFAULT_BOX_VOL + DEFAULT_CYL_VOL;
  await expectFeatureCount(page, 2);
  await expect(page.getByTestId('tree-feature-feat-2')).toContainText('Cylinder 1');
  await expect(page.getByTestId('timeline-chip-feat-2')).toContainText('Cylinder 1');
  await expectVolumeClose(page, expectedCombinedVol, 0.05);

  // 2. Toggle suppress ON for feat-2 via FeatureManager button
  const suppressBtn = page.getByTestId('tree-suppress-feat-2');
  const treeFeat2 = page.getByTestId('tree-feature-feat-2');
  const chipFeat2 = page.getByTestId('timeline-chip-feat-2');

  await suppressBtn.click();
  await expect(suppressBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(treeFeat2).toHaveAttribute('data-suppressed', 'true');
  await expect(treeFeat2).toHaveClass(/\btree-item-suppressed\b/);
  await expect(chipFeat2).toHaveAttribute('data-suppressed', 'true');
  await expect(chipFeat2).toHaveClass(/\btimeline-chip-suppressed\b/);
  await expect(page.getByTestId('viewport-volume-readout')).toHaveText('24000.00 mm³');

  // 3. Unsuppress feat-2 -> restores combined volume
  await suppressBtn.click();
  await expect(suppressBtn).toHaveAttribute('aria-pressed', 'false');
  await expect(treeFeat2).toHaveAttribute('data-suppressed', 'false');
  await expect(treeFeat2).not.toHaveClass(/\btree-item-suppressed\b/);
  await expect(chipFeat2).toHaveAttribute('data-suppressed', 'false');
  await expect(chipFeat2).not.toHaveClass(/\btimeline-chip-suppressed\b/);
  await expectVolumeClose(page, expectedCombinedVol, 0.05);

  // 4. Roll back timeline before feat-2 via timeline-rollback-target-feat-1
  const rollbackBar = page.getByTestId('timeline-rollback-bar');
  await page.getByTestId('timeline-rollback-target-feat-1').click();
  await expect(rollbackBar).toHaveAttribute('data-rollback-feature-id', 'feat-1');
  await expect(treeFeat2).toHaveAttribute('data-rolled-back', 'true');
  await expect(treeFeat2).toHaveClass(/\btree-item-rolled-back\b/);
  await expect(chipFeat2).toHaveAttribute('data-rolled-back', 'true');
  await expect(chipFeat2).toHaveClass(/\btimeline-chip-rolled-back\b/);
  await expect(page.getByTestId('viewport-volume-readout')).toHaveText('24000.00 mm³');

  // 5. Restore End of Part via timeline-rollback-end
  await page.getByTestId('timeline-rollback-end').click();
  await expect(rollbackBar).toHaveAttribute('data-rollback-feature-id', 'end');
  await expect(treeFeat2).toHaveAttribute('data-rolled-back', 'false');
  await expect(chipFeat2).toHaveAttribute('data-rolled-back', 'false');
  await expect(chipFeat2).not.toHaveClass(/\btimeline-chip-rolled-back\b/);
  await expectVolumeClose(page, expectedCombinedVol, 0.05);

  // 6. Deterministic Undo / Redo across rollback position
  await page.getByTestId('quick-undo-btn').click();
  await expect(rollbackBar).toHaveAttribute('data-rollback-feature-id', 'feat-1');
  await expect(chipFeat2).toHaveAttribute('data-rolled-back', 'true');
  await expect(page.getByTestId('viewport-volume-readout')).toHaveText('24000.00 mm³');

  await page.getByTestId('quick-redo-btn').click();
  await expect(rollbackBar).toHaveAttribute('data-rollback-feature-id', 'end');
  await expect(chipFeat2).toHaveAttribute('data-rolled-back', 'false');
  await expectVolumeClose(page, expectedCombinedVol, 0.05);

  // 7. Ctrl+S keyboard shortcut triggers a valid .sjcad.json download without error
  const [ctrlSDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.keyboard.press('Control+s'),
  ]);
  expect(ctrlSDownload.suggestedFilename().endsWith('.sjcad.json')).toBe(true);
  const ctrlSJson = await readDownloadText(ctrlSDownload);
  const ctrlSParsed = JSON.parse(ctrlSJson) as {
    readonly format?: unknown;
    readonly schemaVersion?: unknown;
  };
  expect(ctrlSParsed.format).toBe('sjcad-document');
  expect(ctrlSParsed.schemaVersion).toBe(1);

  await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
