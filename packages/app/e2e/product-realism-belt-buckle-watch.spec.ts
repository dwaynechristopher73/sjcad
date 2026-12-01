import { expect, test } from '@playwright/test';

test.describe('Wave 12 Product Realism: Live 3D Leather Belt + Cast Buckle & Complete Mechanical Watch', () => {
  test('renders sculpted 3D belts, cast buckles, watch case, and 17-jewel movement with deterministic Undo/Redo and 0 WebGL errors', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
      timeout: 30_000,
    });

    // 1. LEATHER STUDIO -> Build sculpted 3D Horween English Tan Dublin Belt + Solid Brass Roller Buckle
    await page.getByTestId('ribbon-tab-leather').click();
    await page.getByTestId('studio-tab-leather').click();
    await page.getByTestId('leather-template-select').selectOption('belt');
    await page.getByTestId('leather-belt-style').selectOption('heavy-gun');
    await page.getByTestId('leather-belt-color').selectOption('horween-english-tan-dublin');
    await page.getByTestId('leather-belt-buckle').selectOption('roller:natural-brass');
    await page.getByTestId('leather-build-btn').click();

    await expect(page.getByTestId('leather-pattern-summary')).toContainText('Horween English Tan Dublin', {
      timeout: 25_000,
    });
    await expect(page.getByTestId('leather-pattern-summary')).toContainText('roller');
    await expect(page.getByTestId('leather-svg-preview').locator('svg')).toBeVisible();

    // 2. Switch to Horween Color #8 Shell Cordovan + Heel-Bar Polished Nickel Buckle
    await page.getByTestId('leather-belt-style').selectOption('dress');
    await page.getByTestId('leather-belt-color').selectOption('horween-color8-cordovan');
    await page.getByTestId('leather-belt-buckle').selectOption('heel-bar:polished-nickel');
    await page.getByTestId('leather-build-btn').click();
    await expect(page.getByTestId('leather-pattern-summary')).toContainText('Color #8 Shell Cordovan', {
      timeout: 25_000,
    });

    // 2b. Deterministic Undo / Redo via DocumentSession restores prior swatch & buckle + 3D mesh
    await page.getByTestId('quick-undo-btn').click();
    await expect(page.getByTestId('leather-pattern-summary')).toContainText('Horween English Tan Dublin', {
      timeout: 25_000,
    });
    await page.getByTestId('quick-redo-btn').click();
    await expect(page.getByTestId('leather-pattern-summary')).toContainText('Color #8 Shell Cordovan', {
      timeout: 25_000,
    });

    // 3. HOROLOGY WORKBENCH -> Verify clean shop-language watch options (zero M* milestone jargon)
    await page.getByTestId('ribbon-tab-horology').click();
    await expect(page.getByTestId('horology-panel')).toBeVisible();
    const partOptionsText = await page.getByTestId('horo-part-kind').locator('option').allTextContents();
    expect(partOptionsText).toContain('Watch Case (Ø40mm)');
    expect(partOptionsText).toContain('Full 17-Jewel Movement');
    expect(partOptionsText).toContain('Complete Mechanical Watch');
    for (const label of partOptionsText) {
      expect(label).not.toMatch(/\bM\d+/);
    }

    // Build Watch Case (Ø40mm)
    await page.getByTestId('horo-part-kind').selectOption('watch-case');
    await page.getByTestId('horo-build-part-btn').click();
    await expect(page.getByTestId('horo-part-status')).toContainText('Watch Case (Ø40mm)', {
      timeout: 45_000,
    });
    await expect(page.getByTestId('horo-part-status')).toHaveAttribute('data-state', 'valid');

    // Build Full 17-Jewel Movement
    await page.getByTestId('horo-part-kind').selectOption('hg3-movement');
    await page.getByTestId('horo-build-part-btn').click();
    await expect(page.getByTestId('horo-part-status')).toContainText('17 jewels', {
      timeout: 45_000,
    });
    await expect(page.getByTestId('horo-part-status')).toHaveAttribute('data-state', 'valid');

    // Build Complete Mechanical Watch
    await page.getByTestId('horo-part-kind').selectOption('watch-complete');
    await page.getByTestId('horo-build-part-btn').click();
    await expect(page.getByTestId('horo-part-status')).toContainText('Complete Mechanical Watch', {
      timeout: 45_000,
    });
    await expect(page.getByTestId('horo-part-status')).toHaveAttribute('data-state', 'valid');

    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
