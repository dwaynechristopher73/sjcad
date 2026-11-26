import { expect, test } from '@playwright/test';

test('M4-UI Studio: Parameters (fx) + Timeline Reorder + Unroll/Squish Heatmap + Leathercraft/Nesting + Tier-1 Export (E-05)', async ({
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

  // 1. Open INSPECT -> Parameters (fx) drawer
  await page.getByTestId('ribbon-tab-inspect').click();
  await page.getByTestId('inspect-open-params-btn').click();
  await expect(page.getByTestId('studio-drawer')).toBeVisible();

  // Create W = 35 mm and H = W * 1.2
  await page.getByTestId('param-name-input').fill('W');
  await page.getByTestId('param-expr-input').fill('35 mm');
  await page.getByTestId('param-save-btn').click();
  await expect(page.getByTestId('param-val-W')).toHaveText('35 mm');

  await page.getByTestId('param-name-input').fill('H');
  await page.getByTestId('param-expr-input').fill('W * 1.2');
  await page.getByTestId('param-save-btn').click();
  await expect(page.getByTestId('param-val-H')).toHaveText('42 mm');

  // Diagnostic guard: cyclic expression W = H + 1 surfaces ParameterError without corrupting state
  await page.getByTestId('param-name-input').fill('W');
  await page.getByTestId('param-expr-input').fill('H + 1');
  await page.getByTestId('param-save-btn').click();
  await expect(page.getByTestId('studio-params-alert')).toBeVisible();
  await expect(page.getByTestId('studio-params-alert')).toHaveAttribute('data-error-code', 'CYCLIC_REFERENCE');
  await expect(page.getByTestId('param-val-W')).toHaveText('35 mm');

  // Bind Box 1 width = W and height = H -> volume becomes 35 * 30 * 42 = 44100.00 mm³
  await page.getByTestId('binding-feature-select').selectOption('feat-1');
  await page.getByTestId('binding-field-select').selectOption('width');
  await page.getByTestId('binding-expr-input').fill('W');
  await page.getByTestId('binding-apply-btn').click();
  await expect(page.getByTestId('binding-row-feat-1-width')).toBeVisible();

  await page.getByTestId('binding-field-select').selectOption('height');
  await page.getByTestId('binding-expr-input').fill('H');
  await page.getByTestId('binding-apply-btn').click();
  await expect(page.getByTestId('viewport-volume-readout')).toContainText('44100.00 mm³');

  // Undo & Redo verify deterministic binding revert/reapply
  await page.getByTestId('quick-undo-btn').click();
  await expect(page.getByTestId('viewport-volume-readout')).toContainText('42000.00 mm³');
  await page.getByTestId('quick-redo-btn').click();
  await expect(page.getByTestId('viewport-volume-readout')).toContainText('44100.00 mm³');

  // 2. Timeline Reorder: add Cylinder 1, move before Box 1, then add dependent Mirror 1 and test dependency violation guard
  await page.getByTestId('studio-drawer-close-btn').click();
  await page.getByTestId('ribbon-tab-solid').click();
  await page.getByTestId('create-cylinder-btn').click();
  await page.getByTestId('pm-ok-btn').click();
  await expect(page.getByTestId('timeline-chip-feat-2')).toBeVisible();

  await page.getByTestId('ribbon-tab-inspect').click();
  await page.getByTestId('inspect-open-params-btn').click();
  await page.getByTestId('reorder-feature-select').selectOption('feat-2');
  await page.getByTestId('reorder-move-earlier-btn').click();
  await expect(page.locator('[data-testid^="timeline-chip-"]').first()).toHaveAttribute(
    'data-testid',
    'timeline-chip-feat-2',
  );

  // Add Mirror 1 targeting Box 1, then attempt illegal move to index 0 (before Box 1)
  await page.getByTestId('studio-drawer-close-btn').click();
  await page.getByTestId('ribbon-tab-solid').click();
  await page.getByTestId('create-mirror-btn').click();
  await page.getByTestId('pm-mirror-target').selectOption('feat-1');
  await page.getByTestId('pm-ok-btn').click();
  await expect(page.getByTestId('timeline-chip-feat-3')).toBeVisible();

  await page.getByTestId('ribbon-tab-inspect').click();
  await page.getByTestId('inspect-open-params-btn').click();
  await page.getByTestId('reorder-feature-select').selectOption('feat-3');
  await page.getByTestId('reorder-target-index-input').fill('0');
  await page.getByTestId('reorder-move-to-btn').click();
  await expect(page.getByTestId('studio-params-alert')).toBeVisible();
  await expect(page.getByTestId('studio-params-alert')).toHaveAttribute(
    'data-error-code',
    'DEPENDENCY_ORDER_VIOLATION',
  );
  await expect(page.getByTestId('document-alert-banner')).toBeVisible();
  await page.getByTestId('document-alert-dismiss').click();

  // 3. M4.2 Unroll / Squish 3D Strain Heatmap + SquishBack
  await page.getByTestId('studio-tab-unroll').click();
  await page.getByTestId('unroll-surface-select').selectOption('dome');
  await page.getByTestId('unroll-preset-select').selectOption('leather-vegtan');
  await page.getByTestId('unroll-run-btn').click();

  await expect(page.getByTestId('unroll-algo-badge')).toContainText('lscm-arap', { timeout: 15_000 });
  await expect(page.getByTestId('unroll-hide-badge')).toHaveAttribute('data-within-limits', 'unmeasured');
  await expect(page.getByTestId('unroll-squishback-val')).toContainText('Inside: true');
  await expect(page.getByTestId('unroll-svg-preview').locator('svg')).toBeVisible();

  await page.getByTestId('unroll-channel-select').selectOption('maxStretch');
  await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');

  // 4. M4.3 Leathercraft Studio + L-04 Hide Nesting
  await page.getByTestId('studio-tab-leather').click();
  await page.getByTestId('leather-template-select').selectOption('wallet');
  await page.getByTestId('leather-build-btn').click();
  await expect(page.getByTestId('leather-pattern-summary')).toContainText('LG-2 Wallet');
  await expect(page.getByTestId('leather-svg-preview').locator('svg')).toBeVisible();

  await page.getByTestId('nesting-run-btn').click();
  await expect(page.getByTestId('nesting-verify-badge')).toHaveAttribute('data-valid', 'true', {
    timeout: 15_000,
  });
  await expect(page.getByTestId('nesting-placed-val')).toContainText('2 scars');

  // 5. Tier-1 Production Export (SVG, DXF, Clicker-Die Zero-Fabrication, Tiled Belt, 3D)
  await page.getByTestId('studio-tab-export2d').click();
  await page.getByTestId('tier1-export-svg-btn').click();
  await expect(page.getByTestId('tier1-svg-status')).toHaveAttribute('data-state', 'valid');

  await page.getByTestId('tier1-export-dxf-btn').click();
  await expect(page.getByTestId('tier1-dxf-status')).toContainText('auditDxf PASS');

  // Blank tonnage factor -> strict unknown_factor Zero-Fabrication
  await page.getByTestId('tier1-clicker-tonnage-input').fill('');
  await page.getByTestId('tier1-export-clicker-btn').click();
  await expect(page.getByTestId('tier1-clicker-status')).toHaveAttribute(
    'data-tonnage-status',
    'unknown_factor',
  );
  await expect(page.getByTestId('tier1-clicker-status')).toContainText('Kerf: 0.00 mm');
  await expect(page.getByTestId('tier1-clicker-presses')).toContainText('Herman Schwabe 40-Ton');

  // Explicit user-supplied tonnage factor -> computes press checks honestly
  await page.getByTestId('tier1-clicker-tonnage-input').fill('0.25');
  await page.getByTestId('tier1-export-clicker-btn').click();
  await expect(page.getByTestId('tier1-clicker-status')).toHaveAttribute(
    'data-tonnage-status',
    'within_capacity',
  );
  await expect(page.getByTestId('tier1-clicker-presses')).toContainText('FITS');

  // Tiled belt & 3D interchange
  await page.getByTestId('tier1-export-tiled-btn').click();
  await expect(page.getByTestId('tier1-tiled-status')).toContainText('1016×610 mm');

  await page.getByTestId('tier1-export-stl-btn').click();
  await expect(page.getByTestId('tier1-3d-status')).toContainText('.stl');

  await page.getByTestId('tier1-export-setup-md-btn').click();
  await expect(page.getByTestId('tier1-3d-status')).toContainText('-setup-sheet.md');

  // Verify E-05 zero errors
  await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
