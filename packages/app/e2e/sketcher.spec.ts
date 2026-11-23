import { expect, test, type Page } from '@playwright/test';

async function projectSketchPoint(
  page: Page,
  xMm: number,
  yMm: number,
): Promise<{ readonly clientX: number; readonly clientY: number }> {
  const pt = await page.evaluate(
    ([x, y]) => {
      const fn = (
        window as unknown as {
          __sjcadSketchProject?: (
            u: number,
            v: number,
          ) => { readonly clientX: number; readonly clientY: number } | null;
        }
      ).__sjcadSketchProject;
      if (typeof fn !== 'function') {
        return null;
      }
      return fn(x!, y!);
    },
    [xMm, yMm] as const,
  );
  if (pt === null) {
    throw new Error(`__sjcadSketchProject(${String(xMm)}, ${String(yMm)}) returned null`);
  }
  return pt;
}

test('switches precision profiles & display units, sketches on Origin plane with rectangle/circle/construction/constraints/drag-to-solve + sketch & doc undo/redo, and picks a Box planar face via faceGroups', async ({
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

  const volumeReadout = page.getByTestId('viewport-volume-readout');
  const profileSelect = page.getByTestId('precision-profile-select');
  const unitSelect = page.getByTestId('display-unit-select');

  // 1. Precision Profile switching (machining -> horology -> leather -> undo -> undo -> machining)
  await expect(profileSelect).toHaveValue('machining');
  await expect(unitSelect).toHaveValue('mm');
  await expect(volumeReadout).toHaveText('24000.00 mm³');

  await profileSelect.selectOption('horology');
  await expect(profileSelect).toHaveValue('horology');
  await expect(volumeReadout).toHaveText('24000.00 mm³');

  await profileSelect.selectOption('leather');
  await expect(profileSelect).toHaveValue('leather');
  await expect(volumeReadout).toHaveText('24000.00 mm³');

  // Document undo back to horology, then back to machining
  await page.getByTestId('quick-undo-btn').click();
  await expect(profileSelect).toHaveValue('horology');
  await page.getByTestId('quick-undo-btn').click();
  await expect(profileSelect).toHaveValue('machining');

  // 2. Display Unit switching (mm -> um -> in -> mm) — presentational only, canonical volume preserved
  await unitSelect.selectOption('um');
  await expect(volumeReadout).toContainText('µm³');
  await unitSelect.selectOption('in');
  await expect(volumeReadout).toHaveText('1.4646 in³');
  await unitSelect.selectOption('mm');
  await expect(volumeReadout).toHaveText('24000.00 mm³');

  // 3. Enter SKETCH tab -> New Sketch -> pick Origin Top (XY) plane -> verify orthographic normal-to-sketch alignment
  await page.getByTestId('ribbon-tab-sketch').click();
  await expect(page.getByTestId('ribbon-panel-sketch')).toBeVisible();
  await page.getByTestId('sketch-new-btn').click();
  await expect(page.getByTestId('sketch-pick-banner')).toBeVisible();

  await page.getByTestId('origin-plane-top').locator('button').click();
  await expect(page.getByTestId('sketch-pick-banner')).toBeHidden();

  const overlay = page.getByTestId('sketch-overlay');
  await expect(overlay).toHaveAttribute('data-active', 'true');
  await expect(page.getByTestId('viewcube-orientation')).toHaveAttribute('data-preset', 'top');
  await expect(page.getByTestId('sketch-dof-badge')).toBeVisible();

  // 4. Draw a closed Rectangle from (0, 0) to (20, 15) using real mouse clicks via __sjcadSketchProject
  await page.getByTestId('sketch-tool-rectangle').click();
  await expect(page.getByTestId('sketch-tool-rectangle')).toHaveAttribute('data-active', 'true');

  const rectP0 = await projectSketchPoint(page, 0, 0);
  const rectP2 = await projectSketchPoint(page, 20, 15);
  await page.mouse.move(rectP0.clientX, rectP0.clientY);
  await page.mouse.click(rectP0.clientX, rectP0.clientY);
  await page.mouse.move(rectP2.clientX, rectP2.clientY, { steps: 4 });
  await page.mouse.click(rectP2.clientX, rectP2.clientY);

  // Verify 4 lines, H/V constraints (+ origin fix), closed profile highlight, and DOF badge update
  await expect(page.locator('[data-testid^="sketch-entity-line-"]')).toHaveCount(4);
  await expect(page.locator('[data-testid^="sketch-constraint-c-h-"]')).toHaveCount(2);
  await expect(page.locator('[data-testid^="sketch-constraint-c-v-"]')).toHaveCount(2);
  await expect(page.locator('[data-testid^="sketch-profile-"]')).toHaveCount(1);
  const dofBadge = page.getByTestId('sketch-dof-badge');
  await expect(dofBadge).toHaveAttribute('data-profile-count', '1');
  await expect(dofBadge).toHaveAttribute('data-dof', '2');

  // 5. Toggle Construction mode and draw a construction Circle at (-15, 10), radius 5
  await page.getByTestId('sketch-toggle-construction').click();
  await expect(page.getByTestId('sketch-toggle-construction')).toHaveAttribute(
    'data-active',
    'true',
  );
  await page.getByTestId('sketch-tool-circle').click();
  const circCenter = await projectSketchPoint(page, -15, 10);
  const circEdge = await projectSketchPoint(page, -10, 10);
  await page.mouse.click(circCenter.clientX, circCenter.clientY);
  await page.mouse.move(circEdge.clientX, circEdge.clientY, { steps: 3 });
  await page.mouse.click(circEdge.clientX, circEdge.clientY);

  const circleEntity = page.locator('[data-testid^="sketch-entity-circle-"]');
  await expect(circleEntity).toHaveCount(1);
  await expect(circleEntity).toHaveAttribute('data-construction', 'true');
  // Construction circle does not add a solid closed profile
  await expect(page.locator('[data-testid^="sketch-profile-"]')).toHaveCount(1);

  // Turn Construction mode back off
  await page.getByTestId('sketch-toggle-construction').click();
  await expect(page.getByTestId('sketch-toggle-construction')).toHaveAttribute(
    'data-active',
    'false',
  );

  // 6. Select tool -> apply geometric constraint (Fix on circle center) -> verify constraint glyph added
  await page.getByTestId('sketch-tool-select').click();
  const circleCenterPt = await projectSketchPoint(page, -15, 10);
  await page.mouse.click(circleCenterPt.clientX, circleCenterPt.clientY);
  await expect(page.getByTestId('sketch-constraint-fix')).toBeEnabled();
  await page.getByTestId('sketch-constraint-fix').click();
  await expect(page.locator('[data-testid^="sketch-constraint-c-fix-"]')).toHaveCount(2);

  // 7. Drag rectangle top-right corner (20, 15) -> (30, 25) via real mouse down/move/up
  const cornerLocator = page.getByTestId('sketch-point-pt-3');
  const beforeX = Number(await cornerLocator.getAttribute('data-x-mm'));
  const beforeY = Number(await cornerLocator.getAttribute('data-y-mm'));
  expect(Math.abs(beforeX - 20)).toBeLessThan(1.5);
  expect(Math.abs(beforeY - 15)).toBeLessThan(1.5);

  const dragStart = await projectSketchPoint(page, beforeX, beforeY);
  const dragEnd = await projectSketchPoint(page, 30, 25);
  await page.mouse.move(dragStart.clientX, dragStart.clientY);
  await page.mouse.down();
  await page.mouse.move(dragEnd.clientX, dragEnd.clientY, { steps: 6 });
  await page.mouse.up();

  await expect(async () => {
    const x = Number(await cornerLocator.getAttribute('data-x-mm'));
    const y = Number(await cornerLocator.getAttribute('data-y-mm'));
    expect(Math.abs(x - 30)).toBeLessThan(1.5);
    expect(Math.abs(y - 25)).toBeLessThan(1.5);
  }).toPass({ timeout: 5_000 });

  // Sketch-local Ctrl+Z undoes the ENTIRE drag gesture in ONE step!
  await page.keyboard.press('Control+z');
  await expect(async () => {
    const x = Number(await cornerLocator.getAttribute('data-x-mm'));
    const y = Number(await cornerLocator.getAttribute('data-y-mm'));
    expect(Math.abs(x - beforeX)).toBeLessThan(0.5);
    expect(Math.abs(y - beforeY)).toBeLessThan(0.5);
  }).toPass({ timeout: 5_000 });

  // Sketch-local Ctrl+Y redoes the drag gesture back to ~(30, 25)
  await page.keyboard.press('Control+y');
  await expect(async () => {
    const x = Number(await cornerLocator.getAttribute('data-x-mm'));
    const y = Number(await cornerLocator.getAttribute('data-y-mm'));
    expect(Math.abs(x - 30)).toBeLessThan(1.5);
    expect(Math.abs(y - 25)).toBeLessThan(1.5);
  }).toPass({ timeout: 5_000 });

  // 8. Finish Sketch -> restores 3D Iso camera, adds Sketch 1 to Feature Tree & Timeline
  await page.getByTestId('sketch-finish-btn').click();
  await expect(overlay).toHaveAttribute('data-active', 'false');
  await expect(page.getByTestId('viewcube-orientation')).toHaveAttribute('data-preset', 'iso');
  await expect(page.getByTestId('tree-feature-feat-2')).toContainText('Sketch 1');
  await expect(page.getByTestId('timeline-chip-feat-2')).toContainText('Sketch 1');

  // Document-level Ctrl+Z removes Sketch 1, Ctrl+Y restores Sketch 1
  await page.keyboard.press('Control+z');
  await expect(page.getByTestId('tree-feature-feat-2')).toHaveCount(0);
  await page.keyboard.press('Control+y');
  await expect(page.getByTestId('tree-feature-feat-2')).toContainText('Sketch 1');

  // 9. Start Sketch 2 by picking a planar face on Box 1 via faceGroups raycasting!
  await page.getByTestId('sketch-new-btn').click();
  await expect(page.getByTestId('sketch-pick-banner')).toBeVisible();

  const canvasBox = await page.getByTestId('viewport-canvas').boundingBox();
  expect(canvasBox).not.toBeNull();
  const cx = (canvasBox?.x ?? 0) + (canvasBox?.width ?? 400) * 0.5;
  const cy = (canvasBox?.y ?? 0) + (canvasBox?.height ?? 400) * 0.5;

  // Hover center of Box 1 -> faceGroups resolves a planar face
  await page.mouse.move(cx, cy, { steps: 3 });
  await expect(page.getByTestId('sketch-pick-banner')).toHaveAttribute(
    'data-hover-kind',
    'planarFace',
    { timeout: 5_000 },
  );
  await expect(page.getByTestId('sketch-pick-banner')).toContainText('Box 1 · Planar Face');

  // Click Box 1 planar face -> enters orthographic normal-to-sketch view on that face
  await page.mouse.click(cx, cy);
  await expect(overlay).toHaveAttribute('data-active', 'true');

  // Draw a small circle on Box 1's planar face and commit Sketch 2
  await page.getByTestId('sketch-tool-circle').click();
  const facePt0 = await projectSketchPoint(page, 0, 0);
  const facePt1 = await projectSketchPoint(page, 5, 0);
  await page.mouse.click(facePt0.clientX, facePt0.clientY);
  await page.mouse.click(facePt1.clientX, facePt1.clientY);
  await expect(page.locator('[data-testid^="sketch-profile-"]')).toHaveCount(1);

  await page.getByTestId('sketch-finish-btn').click();
  await expect(overlay).toHaveAttribute('data-active', 'false');
  await expect(page.getByTestId('tree-feature-feat-3')).toContainText('Sketch 2');
  await expect(page.getByTestId('tree-feature-feat-3')).toContainText('Face');

  // Final Zero-Error Gate
  await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
