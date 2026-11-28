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

async function openHorologyPanel(page: Page): Promise<void> {
  await page.getByTestId('ribbon-tab-inspect').click();
  const btn = page.getByTestId('open-horology-panel-btn');
  await btn.scrollIntoViewIfNeeded();
  await btn.click();
  await expect(page.getByTestId('horology-panel')).toBeVisible();
}

test.describe('Wave 7 Track C (W7-UI-HOROLOGY): Horology Workbench Panel (M6.1 / M6.2)', () => {
  test('M6.1 Gears & Blanks (m=0.05 mm 60T wheel, Classical Reference badge, H-06 > 0, STEP export, invalid traps) & M6.2 Jewels/Fits/Steady Pins', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await attachErrorCollectors(page);
    await page.goto('/');
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
      timeout: 30_000,
    });

    // Hidden by default at boot
    await expect(page.getByTestId('horology-panel')).toBeHidden();
    await openHorologyPanel(page);

    // Classical Reference amber badge visible on watch wheel
    await expect(page.getByTestId('horo-classical-badge')).toBeVisible();
    await expect(page.getByTestId('horo-classical-badge')).toContainText(
      'Classical Reference — normativelyVerified: false',
    );

    // Invalid input trap: module < 0.05 mm -> structured non-crashing error
    await page.getByTestId('horo-module').fill('0.01');
    await page.getByTestId('horo-build-part-btn').click();
    await expect(page.getByTestId('horo-error')).toBeVisible();

    // Build valid m = 0.05 mm 60T spoked watch wheel (epicycloid)
    await page.getByTestId('horo-module').fill('0.05');
    await page.getByTestId('horo-teeth').fill('60');
    await page.getByTestId('horo-mating-teeth').fill('10');
    await page.getByTestId('horo-build-part-btn').click();
    await expect(page.getByTestId('horo-part-status')).toHaveAttribute('data-state', 'valid', {
      timeout: 30_000,
    });
    expect(
      Number((await page.getByTestId('horo-part-status').getAttribute('data-deflection-mm')) ?? '1'),
    ).toBeCloseTo(5e-4, 7);
    expect(
      Number((await page.getByTestId('horo-vda-readout').getAttribute('data-sub-edges')) ?? '0'),
    ).toBeGreaterThan(0);

    // Export AP242 STEP
    const stepDlPromise = page.waitForEvent('download');
    await page.getByTestId('horo-export-step-btn').click();
    const stepDl = await stepDlPromise;
    expect(stepDl.suggestedFilename()).toMatch(/\.step$/);
    const stepText = readFileSync((await stepDl.path())!, 'utf8');
    expect(stepText).toContain('ISO-10303-21');

    // Switch to Tab 2: Jewels & Fits (M6.2)
    await page.getByTestId('horo-tab-jewels').click();
    await expect(page.getByTestId('horo-jewels-pane')).toBeVisible();
    await expect(page.getByTestId('horo-ref-default-badge')).toContainText('reference-default');

    // Invalid pivot trap: pivot >= bore -> non-crashing error
    await page.getByTestId('horo-jewel-pivot').fill('0.20');
    await page.getByTestId('horo-eval-fits-btn').click();
    await expect(page.getByTestId('horo-error')).toBeVisible();

    // Restore valid pivot = 0.15 mm and evaluate
    await page.getByTestId('horo-jewel-pivot').fill('0.15');
    await page.getByTestId('horo-eval-fits-btn').click();
    await expect(page.getByTestId('horo-jewel-fit-status')).toHaveAttribute('data-state', 'pass', {
      timeout: 15_000,
    });
    await expect(page.getByTestId('horo-jewel-fit-status')).toHaveAttribute(
      'data-source-tag',
      'reference-default',
    );
    await expect(page.getByTestId('horo-iso-status')).toHaveAttribute('data-fit', 'H7/g6');
    await expect(page.getByTestId('horo-iso-status')).toHaveAttribute('data-housing-zone', 'JS7');
    await expect(page.getByTestId('horo-screw-status')).toHaveAttribute('data-designation', 'S0.8');
    await expect(page.getByTestId('horo-screw-status')).toHaveAttribute(
      'data-source-tag',
      'reference-default',
    );
    await expect(page.getByTestId('horo-pin-status')).toHaveAttribute('data-valid', 'true');

    // Symmetric steady-pin fault toggle -> foolproofing failure diagnostic
    await page.getByTestId('horo-pin-fault-checkbox').check();
    await page.getByTestId('horo-eval-fits-btn').click();
    await expect(page.getByTestId('horo-pin-status')).toHaveAttribute('data-valid', 'false', {
      timeout: 10_000,
    });
    await expect(page.getByTestId('horo-pin-status')).toHaveAttribute('data-symmetric', 'true');

    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('Tab 3 HG-2 Pair (m=0.05 mm 60T×10T), 12-step Common(fuzzy=0) 0 overlap & AP242 + H-07 0-G-code Handoff', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await attachErrorCollectors(page);
    await page.goto('/');
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
      timeout: 30_000,
    });

    await openHorologyPanel(page);
    await page.getByTestId('horo-tab-hg2').click();
    await expect(page.getByTestId('horo-hg2-pane')).toBeVisible();

    await page.getByTestId('horo-hg2-build-btn').click();
    await expect(page.getByTestId('horo-hg2-status')).toHaveAttribute('data-state', 'valid', {
      timeout: 35_000,
    });
    expect(
      Number((await page.getByTestId('horo-hg2-vda-status').getAttribute('data-sub-edges')) ?? '0'),
    ).toBeGreaterThan(0);

    // Run 12-step mesh check -> 0 overlap
    await page.getByTestId('horo-hg2-mesh-btn').click();
    await expect(page.getByTestId('horo-hg2-mesh-status')).toHaveAttribute('data-passed', 'true', {
      timeout: 30_000,
    });
    await expect(page.getByTestId('horo-hg2-mesh-status')).toHaveAttribute(
      'data-interference-steps',
      '0',
    );
    await expect(page.getByTestId('horo-hg2-mesh-status')).toHaveAttribute('data-overlap-mm3', '0');

    // Export HG-2 AP242 + H-07 Handoff -> 0 forbidden G-code tokens
    const dlPromise = page.waitForEvent('download');
    await page.getByTestId('horo-hg2-export-btn').click();
    const dl = await dlPromise;
    expect(dl.suggestedFilename()).toBe('hg2-ap242-h07-handoff-package.json');
    await expect(page.getByTestId('horo-hg2-h07-badge')).toHaveAttribute(
      'data-forbidden-tokens',
      '0',
    );

    const pkg = JSON.parse(readFileSync((await dl.path())!, 'utf8')) as {
      readonly packageKind: string;
      readonly h07DeclaredGap: boolean;
      readonly forbiddenTokenCount: number;
      readonly stepAp242: string;
      readonly setupSheetMarkdown: string;
    };
    expect(pkg.packageKind).toBe('hg2-horology-handoff-package');
    expect(pkg.h07DeclaredGap).toBe(true);
    expect(pkg.forbiddenTokenCount).toBe(0);
    expect(pkg.stepAp242).toContain('ISO-10303-21');
    expect(pkg.setupSheetMarkdown).toContain('H-07 DECLARED-GAP');
    expect(pkg.setupSheetMarkdown).not.toMatch(/\bG(?:00|01|02|03|54|55|81|82|83)\b/);

    // Clear horology preview cleanly
    await page.getByTestId('horo-hg2-clear-btn').click();
    await expect(page.getByTestId('horo-hg2-status')).toHaveAttribute('data-state', 'idle', {
      timeout: 15_000,
    });

    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
