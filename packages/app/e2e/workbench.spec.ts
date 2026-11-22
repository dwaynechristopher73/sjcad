import { expect, test } from '@playwright/test';

test('creates Box/Cylinder/Sphere via PropertyManager, edits params, toggles visibility, deletes, undoes/redoes (toolbar & keyboard), inspects, and exports STEP', async ({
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
  await expect(volumeReadout).toHaveText('24000.00 mm³');

  // 1. Create Cylinder via SOLID Ribbon -> PropertyManager -> OK
  await page.getByTestId('create-cylinder-btn').click();
  await expect(page.getByTestId('property-manager')).toBeVisible();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-mode', 'create');
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'cylinder');

  await page.getByTestId('pm-input-radius').fill('10');
  await page.getByTestId('pm-input-height').fill('30');
  await page.getByTestId('pm-ok-btn').click();

  await expect(page.getByTestId('feature-tree')).toBeVisible();
  await expect(page.getByTestId('tree-feature-feat-2')).toContainText('Cylinder 1');
  await expect(page.getByTestId('timeline-chip-feat-2')).toContainText('Cylinder 1');

  const expectedWithCyl = (24_000 + Math.PI * 100 * 30).toFixed(2);
  await expect(volumeReadout).toHaveText(`${expectedWithCyl} mm³`);

  // 2. Create Sphere via SOLID Ribbon -> PropertyManager -> OK
  await page.getByTestId('create-sphere-btn').click();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'sphere');
  await page.getByTestId('pm-input-radius').fill('10');
  await page.getByTestId('pm-ok-btn').click();

  await expect(page.getByTestId('tree-feature-feat-3')).toContainText('Sphere 1');
  await expect(page.getByTestId('timeline-chip-feat-3')).toContainText('Sphere 1');

  const expectedWithSphere = (24_000 + Math.PI * 100 * 30 + (4 / 3) * Math.PI * 1000).toFixed(2);
  await expect(volumeReadout).toHaveText(`${expectedWithSphere} mm³`);

  // 3. Edit Box 1 -> Cancel must NOT mutate document
  await page.getByTestId('tree-feature-edit-feat-1').click();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-mode', 'edit');
  await page.getByTestId('pm-input-width').fill('99');
  await page.getByTestId('pm-cancel-btn').click();
  await expect(page.getByTestId('feature-tree')).toBeVisible();
  await expect(volumeReadout).toHaveText(`${expectedWithSphere} mm³`);

  // 4. Edit Box 1 -> Resize to 10x10x10 and confirm OK
  await page.getByTestId('tree-feature-edit-feat-1').click();
  await page.getByTestId('pm-input-width').fill('10');
  await page.getByTestId('pm-input-depth').fill('10');
  await page.getByTestId('pm-input-height').fill('10');
  await page.getByTestId('pm-ok-btn').click();

  const expectedAfterBoxEdit = (1_000 + Math.PI * 100 * 30 + (4 / 3) * Math.PI * 1000).toFixed(2);
  await expect(volumeReadout).toHaveText(`${expectedAfterBoxEdit} mm³`);

  // 5. Toggle Cylinder visibility off via eye icon
  await page.getByTestId('tree-feature-toggle-feat-2').click();
  await expect(page.getByTestId('tree-feature-feat-2')).toHaveAttribute('data-visible', 'false');
  await expect(page.getByTestId('timeline-chip-feat-2')).toHaveAttribute('data-visible', 'false');

  const expectedCylHidden = (1_000 + (4 / 3) * Math.PI * 1000).toFixed(2);
  await expect(volumeReadout).toHaveText(`${expectedCylHidden} mm³`);

  // 6. Delete Sphere via tree delete button
  await page.getByTestId('tree-feature-delete-feat-3').click();
  await expect(page.getByTestId('tree-feature-feat-3')).toHaveCount(0);
  await expect(page.getByTestId('timeline-chip-feat-3')).toHaveCount(0);
  await expect(volumeReadout).toHaveText('1000.00 mm³');

  // 7. Undo via toolbar button -> restores Sphere
  await page.getByTestId('quick-undo-btn').click();
  await expect(page.getByTestId('tree-feature-feat-3')).toBeVisible();
  await expect(volumeReadout).toHaveText(`${expectedCylHidden} mm³`);

  // 8. Undo via Ctrl+Z keyboard shortcut -> restores Cylinder visibility
  await page.keyboard.press('Control+z');
  await expect(page.getByTestId('tree-feature-feat-2')).toHaveAttribute('data-visible', 'true');
  await expect(volumeReadout).toHaveText(`${expectedAfterBoxEdit} mm³`);

  // 9. Redo via Ctrl+Y keyboard shortcut -> hides Cylinder again
  await page.keyboard.press('Control+y');
  await expect(page.getByTestId('tree-feature-feat-2')).toHaveAttribute('data-visible', 'false');
  await expect(volumeReadout).toHaveText(`${expectedCylHidden} mm³`);

  // 10. Redo via toolbar button -> deletes Sphere again
  await page.getByTestId('quick-redo-btn').click();
  await expect(page.getByTestId('tree-feature-feat-3')).toHaveCount(0);
  await expect(volumeReadout).toHaveText('1000.00 mm³');

  // 11. Create a second Box via SOLID Ribbon -> PropertyManager -> OK (covers all 3 create flows)
  await page.getByTestId('create-box-btn').click();
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-mode', 'create');
  await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'box');
  await page.getByTestId('pm-input-width').fill('10');
  await page.getByTestId('pm-input-depth').fill('10');
  await page.getByTestId('pm-input-height').fill('5');
  await page.getByTestId('pm-ok-btn').click();

  await expect(page.getByTestId('tree-feature-feat-4')).toContainText('Box 2');
  await expect(volumeReadout).toHaveText('1500.00 mm³');

  // 12. Inspect tab displays live mass properties
  await page.getByTestId('ribbon-tab-inspect').click();
  await expect(page.getByTestId('inspect-total-volume')).toHaveText('1500.00 mm³');
  await expect(page.getByTestId('inspect-feature-count')).toHaveText('2 / 3 visible');

  // 13. Export tab exports valid ISO-10303-21 STEP from Worker (multi-body compound of Box 1 + Box 2)
  await page.getByTestId('ribbon-tab-export').click();
  await page.getByTestId('export-step-btn').click();
  const stepStatus = page.getByTestId('step-status');
  await expect(stepStatus).toHaveAttribute('data-step-valid', 'true', { timeout: 15_000 });
  await expect(stepStatus).toContainText('ISO-10303-21 valid');

  await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
