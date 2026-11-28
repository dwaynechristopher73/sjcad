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

async function openCamPanel(page: Page): Promise<void> {
  await page.getByTestId('ribbon-tab-inspect').click();
  const btn = page.getByTestId('open-cam-panel-btn');
  await btn.scrollIntoViewIfNeeded();
  await btn.click();
  await expect(page.getByTestId('cam-panel')).toBeVisible();
}

test.describe('Wave 8 Phase 8B Track C (W8-UI-CAM): Multi-Axis CAM Workbench (M7.1+M7.2+M7.3)', () => {
  test('2.5D Contour/Adaptive, Z-Map/Tri-Dexel Sim & Fixture Collision, OR-08 Haas/LinuxCNC Post & Diagnostic Traps', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await attachErrorCollectors(page);
    await page.goto('/');
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
      timeout: 30_000,
    });

    // Hidden by default at boot
    await expect(page.getByTestId('cam-panel')).toBeHidden();
    await openCamPanel(page);

    // Amber reference-default material badge visible
    await expect(page.getByTestId('cam-material-badge')).toBeVisible();
    await expect(page.getByTestId('cam-material-badge')).toContainText('reference-default');

    // Invalid numeric input trap -> structured non-crashing error
    await page.getByTestId('cam-stepdown').fill('-2');
    await page.getByTestId('cam-generate-btn').click();
    await expect(page.getByTestId('cam-error')).toBeVisible();

    // Restore valid stepdown and generate 2D Contour (C-03 analytic arcs > 0)
    await page.getByTestId('cam-stepdown').fill('2.5');
    await page.getByTestId('cam-strategy-select').selectOption('2d-contour');
    await page.getByTestId('cam-generate-btn').click();
    await expect(page.getByTestId('cam-toolpath-status')).toHaveAttribute('data-state', 'valid', {
      timeout: 25_000,
    });
    expect(
      Number((await page.getByTestId('cam-toolpath-status').getAttribute('data-arcs')) ?? '0'),
    ).toBeGreaterThan(0);

    // Tab 2: Z-Map sim (0 gouges) + seeded fixture collision catch (C-08)
    await page.getByTestId('cam-tab-sim').click();
    await expect(page.getByTestId('cam-sim-pane')).toBeVisible();
    await page.getByTestId('cam-sim-engine-select').selectOption('zmap');
    await page.getByTestId('cam-sim-pitch').fill('0.5');
    await page.getByTestId('cam-sim-fixture-checkbox').uncheck();
    await page.getByTestId('cam-run-sim-btn').click();
    await expect(page.getByTestId('cam-sim-status')).toHaveAttribute('data-state', 'valid', {
      timeout: 25_000,
    });
    await expect(page.getByTestId('cam-sim-status')).toHaveAttribute('data-gouges', '0');
    await expect(page.getByTestId('cam-sim-status')).toHaveAttribute('data-collisions', '0');

    // Enable seeded fixture keep-out clamp + Tri-Dexel + BVH
    await page.getByTestId('cam-sim-engine-select').selectOption('tridexel');
    await page.getByTestId('cam-sim-fixture-checkbox').check();
    await page.getByTestId('cam-run-sim-btn').click();
    await expect(page.getByTestId('cam-sim-status')).toHaveAttribute('data-engine', 'tridexel', {
      timeout: 25_000,
    });
    expect(
      Number((await page.getByTestId('cam-sim-status').getAttribute('data-collisions')) ?? '0'),
    ).toBeGreaterThan(0);

    // Tab 3: OR-08 Priority #1 Haas NGC + Priority #2 LinuxCNC/PathPilot + C-07 Back-Plot PASS
    await page.getByTestId('cam-tab-post').click();
    await expect(page.getByTestId('cam-post-pane')).toBeVisible();
    await expect(page.getByTestId('cam-or08-badge')).toContainText('OR-08 reference-default');
    await expect(page.getByTestId('cam-or08-badge')).toContainText('TODO-OWNER');

    // Verify OR-08 dialect dropdown order
    const optionValues = await page
      .getByTestId('cam-dialect-select')
      .locator('option')
      .evaluateAll((els) => els.map((e) => (e as HTMLOptionElement).value));
    expect(optionValues).toEqual([
      'haas-ngc',
      'linuxcnc-pathpilot',
      'grbl',
      'mach3-4',
      'fanuc',
      'siemens-sinumerik',
      'heidenhain-tnc',
      'hpgl-plt',
    ]);

    // Post-process Haas NGC (#1)
    await page.getByTestId('cam-post-btn').click();
    await expect(page.getByTestId('cam-post-status')).toHaveAttribute('data-state', 'valid', {
      timeout: 20_000,
    });
    await expect(page.getByTestId('cam-post-status')).toHaveAttribute('data-dialect', 'haas-ngc');
    await expect(page.getByTestId('cam-backplot-badge')).toHaveAttribute('data-passed', 'true');
    await expect(page.getByTestId('cam-backplot-badge')).toHaveAttribute('data-safe', 'true');
    await expect(page.getByTestId('cam-gcode-preview')).toContainText('G90 G94 G17');

    // Download .nc file and verify 1:1 content
    const dlPromise = page.waitForEvent('download');
    await page.getByTestId('cam-download-btn').click();
    const dl = await dlPromise;
    expect(dl.suggestedFilename()).toMatch(/\.nc$/);
    const ncCode = readFileSync((await dl.path())!, 'utf8');
    expect(ncCode).toContain('G90 G94 G17');
    expect(ncCode).toContain('M30');

    // Switch to Priority #2 LinuxCNC / PathPilot
    await page.getByTestId('cam-dialect-select').selectOption('linuxcnc-pathpilot');
    await page.getByTestId('cam-post-btn').click();
    await expect(page.getByTestId('cam-post-status')).toHaveAttribute(
      'data-dialect',
      'linuxcnc-pathpilot',
      { timeout: 20_000 },
    );
    await expect(page.getByTestId('cam-backplot-badge')).toHaveAttribute('data-passed', 'true');

    // Generate 5-axis swarf and verify GRBL + HPGL surface structured UNSUPPORTED_DIALECT_FEATURE cleanly
    await page.getByTestId('cam-tab-toolpaths').click();
    await page.getByTestId('cam-strategy-select').selectOption('5-axis-swarf');
    await page.getByTestId('cam-generate-btn').click();
    await expect(page.getByTestId('cam-toolpath-status')).toHaveAttribute(
      'data-strategy',
      '5-axis-swarf',
      { timeout: 25_000 },
    );

    await page.getByTestId('cam-tab-post').click();
    await page.getByTestId('cam-dialect-select').selectOption('grbl');
    await page.getByTestId('cam-post-btn').click();
    await expect(page.getByTestId('cam-error')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('cam-error')).toContainText('UNSUPPORTED_DIALECT_FEATURE');

    await page.getByTestId('cam-dialect-select').selectOption('hpgl-plt');
    await page.getByTestId('cam-post-btn').click();
    await expect(page.getByTestId('cam-error')).toContainText('UNSUPPORTED_DIALECT_FEATURE');

    // Clear overlay and close panel cleanly
    await page.getByTestId('cam-tab-toolpaths').click();
    await page.getByTestId('cam-clear-btn').click();
    await expect(page.getByTestId('cam-toolpath-status')).toHaveAttribute('data-state', 'idle', {
      timeout: 15_000,
    });
    await page.getByTestId('cam-close-btn').click();
    await expect(page.getByTestId('cam-panel')).toBeHidden();

    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
