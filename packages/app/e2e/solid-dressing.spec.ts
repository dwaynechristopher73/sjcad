import { expect, test, type Page } from '@playwright/test';

interface ScreenPoint {
  readonly clientX: number;
  readonly clientY: number;
}

declare global {
  interface Window {
    __sjcadProject3D?: (point: readonly [number, number, number]) => ScreenPoint | null;
  }
}

async function readVolumeMm3(page: Page): Promise<number> {
  const raw = (await page.getByTestId('viewport-volume-readout').textContent()) ?? '';
  const match = raw.match(/([0-9]+(?:\.[0-9]+)?)/);
  if (match === null || match[1] === undefined) {
    throw new Error(`Unable to parse volume readout from "${raw}"`);
  }
  return Number(match[1]);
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

async function pickTopologyIn3D(
  page: Page,
  worldPoint: readonly [number, number, number],
  chipSelector: string,
  expectedCount: number,
): Promise<void> {
  // Worker INSPECT_EDGES / INSPECT_FACES completes asynchronously after PropertyManager opens;
  // retry projecting + hovering + clicking cleanly until the target chip appears.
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

test('3D edge/face picking, Fillet, FAULTY_EDGES recovery, Chamfer, Shell, Boolean, undo/redo, STEP AP242, and narrow ribbon scroll', async ({
  page,
}) => {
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

  await page.goto('/');
  await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
    timeout: 30_000,
  });

  // Initial Box 1 (20 x 30 x 40 mm = 24000.00 mm³)
  await expect(page.getByTestId('viewport-volume-readout')).toHaveText('24000.00 mm³');

  // 1. Fillet via 3D edge picking (front-right vertical edge midpoint [20, 0, 20], length 40 mm)
  await page.getByTestId('create-fillet-btn').click();
  await expect(page.getByTestId('property-manager')).toBeVisible();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'fillet');
  await expect(page.getByTestId('pm-fillet-target-select')).toHaveValue('feat-1');

  await pickTopologyIn3D(
    page,
    [20, 0, 20],
    '[data-testid^="pm-edge-chip-"]:not([data-testid^="pm-edge-chip-remove-"])',
    1,
  );
  await page.getByTestId('pm-fillet-radius').fill('2');
  await page.getByTestId('pm-ok-btn').click();

  await expect(page.getByTestId('feature-tree')).toBeVisible();
  await expect(page.getByTestId('tree-feature-feat-2')).toContainText('Fillet 1');
  await expect(page.getByTestId('timeline-chip-feat-2')).toContainText('Fillet 1');

  const expectedFilletVol = 24_000 - (4 - Math.PI) * 40;
  await expect
    .poll(() => readVolumeMm3(page), { timeout: 15_000 })
    .toBeCloseTo(expectedFilletVol, 1);

  // Deterministic Undo / Redo on Fillet 1
  await page.keyboard.press('Control+z');
  await expect(page.getByTestId('viewport-volume-readout')).toHaveText('24000.00 mm³');
  await page.keyboard.press('Control+y');
  await expect
    .poll(() => readVolumeMm3(page), { timeout: 15_000 })
    .toBeCloseTo(expectedFilletVol, 1);

  // 2. Structured FAULTY_EDGES / error recovery on impossible Fillet radius (50 mm)
  await page.getByTestId('tree-feature-edit-feat-2').click();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-mode', 'edit');
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'fillet');
  await page.getByTestId('pm-fillet-radius').fill('50');
  await page.getByTestId('pm-ok-btn').click();

  const pmError = page.getByTestId('pm-error');
  await expect(pmError).toBeVisible({ timeout: 15_000 });
  await expect(pmError).toHaveAttribute(
    'data-error-code',
    /^(FAULTY_EDGES|INVALID_SOLID_OPERATION)$/,
  );
  // PropertyManager stays open and cancelling preserves valid Fillet 1
  await expect(page.getByTestId('property-manager')).toBeVisible();
  await page.getByTestId('pm-cancel-btn').click();
  await expect(page.getByTestId('feature-tree')).toBeVisible();
  await expect
    .poll(() => readVolumeMm3(page), { timeout: 10_000 })
    .toBeCloseTo(expectedFilletVol, 1);

  // 3. Chamfer on back-right vertical edge ([20, 30, 20], length 40 mm) + live edit rebuild
  await page.getByTestId('create-chamfer-btn').click();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'chamfer');

  await pickTopologyIn3D(
    page,
    [20, 30, 20],
    '[data-testid^="pm-edge-chip-"]:not([data-testid^="pm-edge-chip-remove-"])',
    1,
  );
  await page.getByTestId('pm-chamfer-mode').selectOption('symmetric');
  await page.getByTestId('pm-chamfer-distance').fill('2');
  await page.getByTestId('pm-ok-btn').click();

  await expect(page.getByTestId('feature-tree')).toBeVisible();
  await expect(page.getByTestId('tree-feature-feat-3')).toContainText('Chamfer 1');

  const expectedChamfer2Vol = expectedFilletVol - 0.5 * 2 * 2 * 40;
  await expect
    .poll(() => readVolumeMm3(page), { timeout: 15_000 })
    .toBeCloseTo(expectedChamfer2Vol, 1);

  // Edit Chamfer 1 -> 1.5 mm
  await page.getByTestId('tree-feature-edit-feat-3').click();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-mode', 'edit');
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'chamfer');
  await page.getByTestId('pm-chamfer-distance').fill('1.5');
  await page.getByTestId('pm-ok-btn').click();
  await expect(page.getByTestId('feature-tree')).toBeVisible();

  const expectedChamfer15Vol = expectedFilletVol - 0.5 * 1.5 * 1.5 * 40;
  await expect
    .poll(() => readVolumeMm3(page), { timeout: 15_000 })
    .toBeCloseTo(expectedChamfer15Vol, 1);

  // 4. Shell via 3D top face picking ([10, 15, 40], 1.5 mm inward — strictly < R2 vertical fillet)
  await page.getByTestId('create-shell-btn').click();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'shell');

  await pickTopologyIn3D(
    page,
    [10, 15, 40],
    '[data-testid^="pm-face-chip-"]:not([data-testid^="pm-face-chip-remove-"])',
    1,
  );
  await page.getByTestId('pm-shell-thickness').fill('1.5');
  await page.getByTestId('pm-shell-direction').selectOption('inward');
  await page.getByTestId('pm-ok-btn').click();

  await expect(page.getByTestId('feature-tree')).toBeVisible();
  await expect(page.getByTestId('tree-feature-feat-4')).toContainText('Shell 1');

  await expect
    .poll(() => readVolumeMm3(page), { timeout: 15_000 })
    .toBeLessThan(7000);
  const shellVol = await readVolumeMm3(page);
  expect(shellVol).toBeGreaterThan(5500);

  // 5. Standalone Boolean Subtract using an overlapping Box 2 (10x10x50 at [5, 10, 0] -> cuts 10x10x1.5 = 150 mm³ floor hole)
  await page.getByTestId('create-box-btn').click();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'box');
  await page.getByTestId('pm-input-width').fill('10');
  await page.getByTestId('pm-input-depth').fill('10');
  await page.getByTestId('pm-input-height').fill('50');
  await page.getByTestId('pm-input-origin-x').fill('5');
  await page.getByTestId('pm-input-origin-y').fill('10');
  await page.getByTestId('pm-input-origin-z').fill('0');
  await page.getByTestId('pm-ok-btn').click();
  await expect(page.getByTestId('tree-feature-feat-5')).toContainText('Box 2');

  await page.getByTestId('create-boolean-btn').click();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'boolean');
  await page.getByTestId('pm-boolean-operation').selectOption('subtract');
  await page.getByTestId('pm-boolean-base-select').selectOption('feat-4');
  const toolBtn = page.getByTestId('pm-boolean-tool-feat-5');
  await expect(toolBtn).toBeVisible();
  if ((await toolBtn.getAttribute('aria-checked')) !== 'true') {
    await toolBtn.click();
  }
  await expect(toolBtn).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('pm-ok-btn').click();

  await expect(page.getByTestId('feature-tree')).toBeVisible();
  await expect(page.getByTestId('tree-feature-feat-6')).toContainText('Boolean 1');

  const expectedBoolVol = shellVol - 150;
  await expect
    .poll(() => readVolumeMm3(page), { timeout: 15_000 })
    .toBeCloseTo(expectedBoolVol, 0);

  // Undo / Redo on Boolean 1
  await page.keyboard.press('Control+z');
  await expect(page.getByTestId('tree-feature-feat-6')).toHaveCount(0);
  await expect
    .poll(() => readVolumeMm3(page), { timeout: 15_000 })
    .toBeCloseTo(shellVol + 5000, 0);

  await page.keyboard.press('Control+y');
  await expect(page.getByTestId('tree-feature-feat-6')).toBeVisible();
  await expect
    .poll(() => readVolumeMm3(page), { timeout: 15_000 })
    .toBeCloseTo(expectedBoolVol, 0);

  // Export valid ISO-10303-21 STEP AP242
  await page.getByTestId('ribbon-tab-export').click();
  await page.getByTestId('export-schema-select').selectOption('AP242');
  await page.getByTestId('export-step-btn').click();
  await expect(page.getByTestId('step-status')).toHaveAttribute('data-step-valid', 'true', {
    timeout: 20_000,
  });

  // 6. Narrow-width (1024px) .ribbon-panel horizontal scroll polish & zero document overflow
  await page.setViewportSize({ width: 1024, height: 720 });
  await page.getByTestId('ribbon-tab-solid').click();
  const ribbonMetrics = await page.evaluate(() => {
    const panel = document.querySelector<HTMLElement>('[data-testid="ribbon-panel-solid"]');
    const overflowX = panel !== null ? getComputedStyle(panel).overflowX : '';
    return {
      docScrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      overflowX,
    };
  });
  expect(ribbonMetrics.docScrollWidth).toBeLessThanOrEqual(ribbonMetrics.innerWidth);
  expect(ribbonMetrics.overflowX).toBe('auto');
  await expect(page.getByTestId('create-fillet-btn')).toBeAttached();
  await expect(page.getByTestId('create-boolean-btn')).toBeAttached();

  // Zero WebGL / Console / Page errors
  await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
