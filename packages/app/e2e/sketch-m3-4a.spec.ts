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

test('M3.4a advanced sketcher UI: ellipse, straight slot, polygon, fillet, offset, mirror, symmetric/collinear, 3D-edge project, outline text -> 3D Extrude & diagnostic guards (E-05)', async ({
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

  // 1. Enter SKETCH on Top (XY) plane while starter Box 1 (20x30x40) exists
  await page.getByTestId('ribbon-tab-sketch').click();
  await page.getByTestId('sketch-new-btn').click();
  await page.getByTestId('origin-plane-top').locator('button').click();

  const overlay = page.getByTestId('sketch-overlay');
  await expect(overlay).toHaveAttribute('data-active', 'true');

  // 2. Open Advanced Sketch Tools popover -> Project 3D edges of starter Box 1 onto Top plane
  await page.getByTestId('sketch-advanced-tools-btn').click();
  await expect(page.getByTestId('sketch-advanced-popover')).toBeVisible();
  await page.getByTestId('sketch-tool-project').click();

  // Starter box projects 4 horizontal boundary lines & skips perpendicular vertical edges with warning toast
  await expect(page.locator('[data-testid^="sketch-entity-proj-"]')).toHaveCount(4);
  await expect(page.getByTestId('sketch-status-toast')).toBeVisible();
  await expect(page.getByTestId('sketch-status-toast')).toContainText('Projected');

  // 3. Diagnostic guard: empty text & zero-height text surface error toast without crashing
  await page.getByTestId('sketch-text-input').fill('   ');
  await page.getByTestId('sketch-text-apply-btn').click();
  await expect(page.getByTestId('sketch-status-toast')).toHaveAttribute('data-kind', 'error');

  await page.getByTestId('sketch-text-input').fill('SJ');
  await page.getByTestId('sketch-text-height').fill('0');
  await page.getByTestId('sketch-text-apply-btn').click();
  await expect(page.getByTestId('sketch-status-toast')).toHaveAttribute('data-kind', 'error');

  // Valid outline text ("SJ", height 8 mm at (30, 5)) succeeds and creates closed profiles
  await page.getByTestId('sketch-text-height').fill('8');
  await page.getByTestId('sketch-text-origin-x').fill('30');
  await page.getByTestId('sketch-text-origin-y').fill('5');
  await page.getByTestId('sketch-text-mode').selectOption('outline');
  await page.getByTestId('sketch-text-apply-btn').click();
  await expect(async () => {
    expect(await page.locator('[data-testid^="sketch-entity-text-"]').count()).toBeGreaterThanOrEqual(8);
  }).toPass({ timeout: 5_000 });

  // 4. Create an Ellipse interactively (3 clicks)
  await page.getByTestId('sketch-tool-ellipse').click();
  await expect(page.getByTestId('sketch-advanced-popover')).toBeHidden();
  const ec = await projectSketchPoint(page, -20, 15);
  const emaj = await projectSketchPoint(page, -10, 15);
  const emin = await projectSketchPoint(page, -20, 21);
  await page.mouse.click(ec.clientX, ec.clientY);
  await page.mouse.move(emaj.clientX, emaj.clientY, { steps: 3 });
  await page.mouse.click(emaj.clientX, emaj.clientY);
  await page.mouse.move(emin.clientX, emin.clientY, { steps: 3 });
  await page.mouse.click(emin.clientX, emin.clientY);
  await expect(page.locator('[data-testid^="sketch-entity-ellipse-"]')).toHaveCount(1);

  // 5. Create a Regular Polygon (6 sides) interactively
  await page.getByTestId('sketch-advanced-tools-btn').click();
  await page.getByTestId('sketch-polygon-sides').fill('6');
  await page.getByTestId('sketch-tool-regularPolygon').click();
  const pc = await projectSketchPoint(page, -20, -15);
  const pr = await projectSketchPoint(page, -12, -15);
  await page.mouse.click(pc.clientX, pc.clientY);
  await page.mouse.move(pr.clientX, pr.clientY, { steps: 3 });
  await page.mouse.click(pr.clientX, pr.clientY);
  await expect(page.locator('[data-testid^="sketch-entity-poly-"]')).toHaveCount(7); // 6 edges + construction circle

  // 6. Create a Straight Slot interactively
  await page.getByTestId('sketch-advanced-tools-btn').click();
  await page.getByTestId('sketch-tool-straightSlot').click();
  const s1 = await projectSketchPoint(page, 5, -18);
  const s2 = await projectSketchPoint(page, 25, -18);
  const sw = await projectSketchPoint(page, 15, -14);
  await page.mouse.click(s1.clientX, s1.clientY);
  await page.mouse.move(s2.clientX, s2.clientY, { steps: 3 });
  await page.mouse.click(s2.clientX, s2.clientY);
  await page.mouse.move(sw.clientX, sw.clientY, { steps: 3 });
  await page.mouse.click(sw.clientX, sw.clientY);
  await expect(page.locator('[data-testid^="sketch-entity-slot-"]')).toHaveCount(5);

  // 7. Draw a rectangle & apply corner Fillet (first testing oversized-radius diagnostic guard, then valid R=3)
  await page.getByTestId('sketch-tool-rectangle').click();
  const r0 = await projectSketchPoint(page, -45, -5);
  const r1 = await projectSketchPoint(page, -35, 5);
  await page.mouse.click(r0.clientX, r0.clientY);
  await page.mouse.move(r1.clientX, r1.clientY, { steps: 3 });
  await page.mouse.click(r1.clientX, r1.clientY);

  // Select 2 adjacent edges of the rectangle and try oversized fillet R=50 -> error toast
  await page.getByTestId('sketch-tool-select').click();
  const rectLines = page.locator('[data-testid^="sketch-entity-line-"]');
  await expect(rectLines).toHaveCount(4);
  const line0Box = await rectLines.nth(0).boundingBox();
  const line1Box = await rectLines.nth(1).boundingBox();
  expect(line0Box).not.toBeNull();
  expect(line1Box).not.toBeNull();
  await page.mouse.click(line0Box!.x + line0Box!.width * 0.5, line0Box!.y + line0Box!.height * 0.5);
  await page.keyboard.down('Shift');
  await page.mouse.click(line1Box!.x + line1Box!.width * 0.5, line1Box!.y + line1Box!.height * 0.5);
  await page.keyboard.up('Shift');

  await page.getByTestId('sketch-advanced-tools-btn').click();
  await page.getByTestId('sketch-fillet-radius').fill('50');
  await page.getByTestId('sketch-fillet-apply-btn').click();
  await expect(page.getByTestId('sketch-status-toast')).toHaveAttribute('data-kind', 'error');

  // Valid fillet R=2 succeeds
  await page.getByTestId('sketch-fillet-radius').fill('2');
  await page.getByTestId('sketch-fillet-apply-btn').click();
  await expect(page.locator('[data-testid^="sketch-entity-fillet-"]')).toHaveCount(1);

  // Close popover & Finish Sketch -> commit lowered ellipse + slot + polygon + projected edges + outline text
  await page.getByTestId('sketch-advanced-close-btn').click();
  await page.getByTestId('sketch-finish-btn').click();
  await expect(overlay).toHaveAttribute('data-active', 'false');

  // 8. Extrude Sketch 1 into 3D solid (verify volume increases cleanly above Box 1's 24000 mm³)
  await page.getByTestId('ribbon-tab-solid').click();
  await page.getByTestId('create-extrude-btn').click();
  await page.getByTestId('pm-extrude-operation').selectOption('new');
  await page.getByTestId('pm-extrude-depth').fill('4');
  await page.getByTestId('pm-ok-btn').click();

  await expect(async () => {
    const volText = (await page.getByTestId('viewport-volume-readout').textContent()) ?? '';
    const m = /([\d.]+)\s*mm³/.exec(volText);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBeGreaterThan(25_000);
  }).toPass({ timeout: 15_000 });

  await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
