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

async function readVolumeMm3(page: Page): Promise<number> {
  const text = (await page.getByTestId('viewport-volume-readout').textContent()) ?? '';
  const match = /([\d.]+)\s*mm³/.exec(text);
  if (match === null) {
    throw new Error(`Unexpected volume readout: "${text}"`);
  }
  return Number(match[1]);
}

test('golden parametric workflow: inline dimensions -> Watch-Plate Extrude -> upstream dim edit rebuild -> planar-face Cut pocket -> Revolve -> undo/redo -> STEP export', async ({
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

  // 1. Switch to horology profile and delete starter Box 1 so volume reflects our watch plate cleanly
  await page.getByTestId('precision-profile-select').selectOption('horology');
  await expect(page.getByTestId('precision-profile-select')).toHaveValue('horology');
  await page.getByTestId('tree-feature-delete-feat-1').click();
  await expect(page.getByTestId('viewport-volume-readout')).toHaveText('0.00 mm³');

  // 2. Start Sketch 1 on Top (XY) Origin plane and draw concentric Watch Plate + jewel hole
  await page.getByTestId('ribbon-tab-sketch').click();
  await page.getByTestId('sketch-new-btn').click();
  await page.getByTestId('origin-plane-top').locator('button').click();
  const overlay = page.getByTestId('sketch-overlay');
  await expect(overlay).toHaveAttribute('data-active', 'true');

  await page.getByTestId('sketch-tool-circle').click();
  const originPt = await projectSketchPoint(page, 0, 0);
  const outerRimInit = await projectSketchPoint(page, 8, 0);
  await page.mouse.click(originPt.clientX, originPt.clientY);
  await page.mouse.move(outerRimInit.clientX, outerRimInit.clientY, { steps: 3 });
  await page.mouse.click(outerRimInit.clientX, outerRimInit.clientY);

  const innerRimInit = await projectSketchPoint(page, 2.5, 0);
  await page.mouse.click(originPt.clientX, originPt.clientY);
  await page.mouse.move(innerRimInit.clientX, innerRimInit.clientY, { steps: 3 });
  await page.mouse.click(innerRimInit.clientX, innerRimInit.clientY);

  await expect(page.locator('[data-testid^="sketch-entity-circle-"]')).toHaveCount(2);

  // 3. Place driving radius dimensions via inline dimension tool & popover input
  await page.getByTestId('sketch-tool-dimension').click();
  await expect(page.getByTestId('sketch-tool-dimension')).toHaveAttribute('data-active', 'true');

  // Dimension outer circle -> R = 15 mm
  const outerClick = await projectSketchPoint(page, 8, 0);
  await page.mouse.click(outerClick.clientX, outerClick.clientY);
  const dimInput = page.getByTestId('sketch-dim-input');
  await expect(dimInput).toBeVisible();
  await dimInput.fill('15');
  await dimInput.press('Enter');
  await expect(dimInput).toBeHidden();
  await expect(
    page.locator('[data-testid^="sketch-dim-label-"][data-value-mm="15.0000"]'),
  ).toHaveCount(1);

  // Dimension inner circle -> R = 2 mm
  const innerClick = await projectSketchPoint(page, 2.5, 0);
  await page.mouse.click(innerClick.clientX, innerClick.clientY);
  await expect(dimInput).toBeVisible();
  await dimInput.fill('2');
  await dimInput.press('Enter');
  await expect(dimInput).toBeHidden();

  // Verify both dimension labels exist and sketch is fully constrained with 1 holed profile
  await expect(page.locator('[data-testid^="sketch-dim-label-"]')).toHaveCount(2);
  const dofBadge = page.getByTestId('sketch-dof-badge');
  await expect(dofBadge).toHaveAttribute('data-status', 'fully_constrained');
  await expect(dofBadge).toHaveAttribute('data-dof', '0');
  await expect(dofBadge).toHaveAttribute('data-profile-count', '1');

  // 4. Finish Sketch 1 -> 3D committed sketch wireframe renders, Sketch 1 appears in tree
  await page.getByTestId('sketch-finish-btn').click();
  await expect(overlay).toHaveAttribute('data-active', 'false');
  await expect(page.getByTestId('tree-feature-feat-2')).toContainText('Sketch 1');

  // 5. SOLID -> Extrude PropertyManager -> blind 1.2 mm Watch Plate
  await page.getByTestId('ribbon-tab-solid').click();
  await page.getByTestId('create-extrude-btn').click();
  await expect(page.getByTestId('property-manager')).toBeVisible();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'extrude');
  await expect(page.getByTestId('pm-extrude-sketch-select')).toHaveValue('feat-2');
  await expect(
    page.getByTestId('pm-extrude-profile-list').locator('[data-testid^="pm-profile-item-"]'),
  ).toHaveCount(1);

  await page.getByTestId('pm-extrude-operation').selectOption('new');
  await page.getByTestId('pm-extrude-extent').selectOption('blind');
  await page.getByTestId('pm-extrude-depth').fill('1.2');
  await page.getByTestId('pm-ok-btn').click();

  await expect(page.getByTestId('tree-feature-feat-3')).toContainText('Extrude 1');
  await expect(page.getByTestId('timeline-chip-feat-3')).toContainText('Extrude 1');

  const expectedPlateV1 = 1.2 * Math.PI * (15 * 15 - 2 * 2); // 833.150...
  await expect(async () => {
    const vol = await readVolumeMm3(page);
    expect(Math.abs(vol - expectedPlateV1)).toBeLessThan(0.15);
  }).toPass({ timeout: 10_000 });

  // 6. Upstream Dimension Edit -> Live Downstream Rebuild (edit R: 15 -> 12 mm)
  await page.getByTestId('tree-feature-edit-feat-2').click();
  await expect(overlay).toHaveAttribute('data-active', 'true');

  const outerDimLabel = page.locator('[data-testid^="sketch-dim-label-"][data-value-mm="15.0000"]');
  await expect(outerDimLabel).toBeVisible();
  await outerDimLabel.click();
  await expect(dimInput).toBeVisible();
  await dimInput.fill('12');
  await dimInput.press('Enter');
  await expect(dimInput).toBeHidden();
  await expect(
    page.locator('[data-testid^="sketch-dim-label-"][data-value-mm="12.0000"]'),
  ).toBeVisible();

  await page.getByTestId('sketch-finish-btn').click();
  await expect(overlay).toHaveAttribute('data-active', 'false');

  const expectedPlateV2 = 1.2 * Math.PI * (12 * 12 - 2 * 2); // 527.787...
  await expect(async () => {
    const vol = await readVolumeMm3(page);
    expect(Math.abs(vol - expectedPlateV2)).toBeLessThan(0.15);
  }).toPass({ timeout: 10_000 });

  // 7. Pick top planar face of Extrude 1 via faceGroups -> sketch dimensioned 4x2 pocket -> Cut Through
  await page.getByTestId('viewcube-btn-top').click();
  await expect(page.getByTestId('viewcube-orientation')).toHaveAttribute('data-preset', 'top');

  await page.getByTestId('ribbon-tab-sketch').click();
  await page.getByTestId('sketch-new-btn').click();
  await expect(page.getByTestId('sketch-pick-banner')).toBeVisible();

  const canvasBox = await page.getByTestId('viewport-canvas').boundingBox();
  expect(canvasBox).not.toBeNull();
  // Offset right of center so ray hits the solid watch plate (r in [2, 12]) instead of the center hole
  const faceX = (canvasBox?.x ?? 0) + (canvasBox?.width ?? 400) * 0.5 + 80;
  const faceY = (canvasBox?.y ?? 0) + (canvasBox?.height ?? 400) * 0.5;
  await page.mouse.move(faceX, faceY, { steps: 3 });
  await expect(page.getByTestId('sketch-pick-banner')).toHaveAttribute(
    'data-hover-kind',
    'planarFace',
    { timeout: 5_000 },
  );
  await expect(page.getByTestId('sketch-pick-banner')).toContainText('Extrude 1 · Planar Face');
  await page.mouse.click(faceX, faceY);
  await expect(overlay).toHaveAttribute('data-active', 'true');

  // Draw rectangle (4, -1) -> (8, 1) and dimension exact 4 mm x 2 mm
  await page.getByTestId('sketch-tool-rectangle').click();
  const slotP0 = await projectSketchPoint(page, 4, -1);
  const slotP2 = await projectSketchPoint(page, 8, 1);
  await page.mouse.click(slotP0.clientX, slotP0.clientY);
  await page.mouse.move(slotP2.clientX, slotP2.clientY, { steps: 3 });
  await page.mouse.click(slotP2.clientX, slotP2.clientY);

  await page.getByTestId('sketch-tool-dimension').click();
  const bottomMid = await projectSketchPoint(page, 6, -1);
  await page.mouse.click(bottomMid.clientX, bottomMid.clientY);
  await expect(dimInput).toBeVisible();
  await dimInput.fill('4');
  await dimInput.press('Enter');
  await expect(dimInput).toBeHidden();

  const rightMid = await projectSketchPoint(page, 8, 0);
  await page.mouse.click(rightMid.clientX, rightMid.clientY);
  await expect(dimInput).toBeVisible();
  await dimInput.fill('2');
  await dimInput.press('Enter');
  await expect(dimInput).toBeHidden();

  await page.getByTestId('sketch-finish-btn').click();
  await expect(overlay).toHaveAttribute('data-active', 'false');
  await expect(page.getByTestId('tree-feature-feat-4')).toContainText('Sketch 2');

  // Extrude Cut Through on Extrude 1
  await page.getByTestId('ribbon-tab-solid').click();
  await page.getByTestId('create-extrude-btn').click();
  await expect(page.getByTestId('pm-extrude-sketch-select')).toHaveValue('feat-4');
  await page.getByTestId('pm-extrude-operation').selectOption('cut');
  await page.getByTestId('pm-extrude-extent').selectOption('through');
  await page.getByTestId('pm-ok-btn').click();

  await expect(page.getByTestId('tree-feature-feat-5')).toContainText('Extrude 2');

  const expectedAfterCut = expectedPlateV2 - 4 * 2 * 1.2; // 518.187...
  await expect(async () => {
    const vol = await readVolumeMm3(page);
    expect(Math.abs(vol - expectedAfterCut)).toBeLessThan(0.2);
  }).toPass({ timeout: 10_000 });

  // 8. Revolve PropertyManager Flow: Sketch 3 on Front (XZ) -> 2x2 ring section at R_c = 7 mm -> Revolve 360°
  await page.getByTestId('ribbon-tab-sketch').click();
  await page.getByTestId('sketch-new-btn').click();
  await page.getByTestId('origin-plane-front').locator('button').click();
  await expect(overlay).toHaveAttribute('data-active', 'true');

  await page.getByTestId('sketch-tool-rectangle').click();
  const revP0 = await projectSketchPoint(page, 6, 4);
  const revP2 = await projectSketchPoint(page, 8, 6);
  await page.mouse.click(revP0.clientX, revP0.clientY);
  await page.mouse.move(revP2.clientX, revP2.clientY, { steps: 3 });
  await page.mouse.click(revP2.clientX, revP2.clientY);
  await expect(page.locator('[data-testid^="sketch-profile-"]')).toHaveCount(1);

  await page.getByTestId('sketch-finish-btn').click();
  await expect(overlay).toHaveAttribute('data-active', 'false');
  await expect(page.getByTestId('tree-feature-feat-6')).toContainText('Sketch 3');

  await page.getByTestId('ribbon-tab-solid').click();
  await page.getByTestId('create-revolve-btn').click();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'revolve');
  await expect(page.getByTestId('pm-revolve-sketch-select')).toHaveValue('feat-6');
  await page.getByTestId('pm-revolve-axis-select').selectOption('axis:sketch-y');
  await page.getByTestId('pm-revolve-angle').fill('360');
  await page.getByTestId('pm-revolve-operation').selectOption('new');
  await page.getByTestId('pm-ok-btn').click();

  await expect(page.getByTestId('tree-feature-feat-7')).toContainText('Revolve 1');
  await expect(page.getByTestId('timeline-chip-feat-7')).toContainText('Revolve 1');

  const expectedRevolveVol = 2 * Math.PI * 7 * (2 * 2); // 175.929...
  const expectedTotalWithRevolve = expectedAfterCut + expectedRevolveVol;
  await expect(async () => {
    const vol = await readVolumeMm3(page);
    expect(Math.abs(vol - expectedTotalWithRevolve)).toBeLessThan(0.5);
  }).toPass({ timeout: 10_000 });

  // 9. Document Undo / Redo across Revolve 1
  await page.keyboard.press('Control+z');
  await expect(page.getByTestId('tree-feature-feat-7')).toHaveCount(0);
  await expect(async () => {
    const vol = await readVolumeMm3(page);
    expect(Math.abs(vol - expectedAfterCut)).toBeLessThan(0.2);
  }).toPass({ timeout: 10_000 });

  await page.keyboard.press('Control+y');
  await expect(page.getByTestId('tree-feature-feat-7')).toContainText('Revolve 1');
  await expect(async () => {
    const vol = await readVolumeMm3(page);
    expect(Math.abs(vol - expectedTotalWithRevolve)).toBeLessThan(0.5);
  }).toPass({ timeout: 10_000 });

  // 10. Export valid ISO-10303-21 STEP containing Watch Plate + Cut Pocket + Revolve Ring
  await page.getByTestId('ribbon-tab-export').click();
  await page.getByTestId('export-step-btn').click();
  const stepStatus = page.getByTestId('step-status');
  await expect(stepStatus).toHaveAttribute('data-step-valid', 'true', { timeout: 15_000 });
  await expect(stepStatus).toContainText('ISO-10303-21 valid');

  // Final Zero-Error Gate
  await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
