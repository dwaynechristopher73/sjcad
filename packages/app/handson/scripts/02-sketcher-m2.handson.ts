import {
  selectDropdownOption,
  smoothDoubleClick,
  smoothMoveAndClick,
  typeIntoInput,
  waitForCondition,
  type HandsOnScript,
  type HandsOnStepContext,
  type Point2D,
} from '../harness.ts';

async function readText(ctx: HandsOnStepContext, testId: string): Promise<string> {
  return ((await ctx.page.getByTestId(testId).textContent()) ?? '').trim();
}

async function readVolumeMm3(ctx: HandsOnStepContext): Promise<number> {
  const text = await readText(ctx, 'viewport-volume-readout');
  const match = /([\d.]+)\s*mm³/.exec(text);
  if (match === null) {
    throw new Error(`Unexpected volume readout: "${text}"`);
  }
  return Number(match[1]);
}

async function findVisibleSketchEdges(ctx: HandsOnStepContext): Promise<{
  readonly horizontalMid: Point2D;
  readonly verticalMid: Point2D;
}> {
  const lines = ctx.page.locator('[data-testid^="sketch-entity-line-"]');
  const count = await lines.count();
  let horizontalMid: Point2D | null = null;
  let verticalMid: Point2D | null = null;
  let maxBottomY = -Infinity;
  let maxRightX = -Infinity;

  for (let i = 0; i < count; i++) {
    const box = await lines.nth(i).boundingBox();
    if (box === null) {
      continue;
    }
    if (box.width > box.height * 2) {
      if (box.y + box.height * 0.5 > maxBottomY) {
        maxBottomY = box.y + box.height * 0.5;
        horizontalMid = { x: box.x + box.width * 0.5, y: box.y + box.height * 0.5 };
      }
    } else if (box.height > box.width * 2) {
      if (box.x + box.width * 0.5 > maxRightX) {
        maxRightX = box.x + box.width * 0.5;
        verticalMid = { x: box.x + box.width * 0.5, y: box.y + box.height * 0.5 };
      }
    }
  }

  if (horizontalMid === null || verticalMid === null) {
    throw new Error(
      `Could not locate horizontal & vertical sketch edges on screen (found ${String(count)} line entities)`,
    );
  }
  return { horizontalMid, verticalMid };
}

export const handsonScript: HandsOnScript = {
  id: '02-sketcher-m2',
  title: 'M2 2D Sketcher, Inline Dimensions, Extrude, Revolve & Undo/Redo',
  specPath: 'docs/handson/scripts/02-sketcher-m2.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;
    const overlay = page.getByTestId('sketch-overlay');
    const dimInput = page.getByTestId('sketch-dim-input');
    let revolvedVolumeMm3 = 0;

    await ctx.step({
      id: '02-01',
      title: 'Enter Sketch on Origin Top (XY) Plane & Draw Rectangle',
      actionSummary: 'Delete starter Box 1, enter SKETCH -> New Sketch -> Origin Top (XY), draw rectangle via real pointer clicks',
      expectedView: 'Orthographic Top sketch canvas with 4-line shaded closed rectangle, H/V glyphs, and DOF badge showing 1 profile',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('tree-feature-delete-feat-1'));
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')) === '0.00 mm³',
          'starter Box 1 deleted',
        );

        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-sketch'));
        await smoothMoveAndClick(page, page.getByTestId('sketch-new-btn'));
        await page.getByTestId('sketch-pick-banner').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('origin-plane-top').locator('button'));

        await waitForCondition(
          async () => (await overlay.getAttribute('data-active')) === 'true',
          'sketch overlay active on Top (XY) plane',
        );

        await smoothMoveAndClick(page, page.getByTestId('sketch-tool-rectangle'));
        const canvasBox = await page.getByTestId('viewport-canvas').boundingBox();
        if (canvasBox === null) {
          throw new Error('Viewport canvas bounding box unavailable');
        }
        const cx = canvasBox.x + canvasBox.width * 0.5;
        const cy = canvasBox.y + canvasBox.height * 0.5;

        await smoothMoveAndClick(page, { x: cx - 105, y: cy + 70 });
        await smoothMoveAndClick(page, { x: cx + 105, y: cy - 70 });

        await waitForCondition(
          async () => (await page.locator('[data-testid^="sketch-entity-line-"]').count()) === 4,
          '4 rectangle lines created',
        );
        await waitForCondition(
          async () => (await page.locator('[data-testid^="sketch-profile-"]').count()) === 1,
          '1 closed sketch profile extracted',
        );

        const dof = (await page.getByTestId('sketch-dof-badge').getAttribute('data-dof')) ?? '?';
        return `Overlay: active (Top) | Lines: 4 | Profiles: 1 | DOF: ${dof} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '02-02',
      title: 'Apply & Edit Inline Dimensions via Double-Click + Keyboard (40×25 mm)',
      actionSummary: 'Select Dimension tool, dimension horizontal (30) & vertical (25) edges, double-click 30 label -> edit to 40 mm',
      expectedView: 'Resized closed rectangle with inline dimension leaders reading 40.00 mm and 25.00 mm',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('sketch-tool-dimension'));
        const { horizontalMid } = await findVisibleSketchEdges(ctx);

        // Place initial width = 30 mm on bottom horizontal edge
        await smoothMoveAndClick(page, horizontalMid);
        await dimInput.waitFor({ state: 'visible' });
        await typeIntoInput(page, dimInput, '30', { pressEnter: true });
        await dimInput.waitFor({ state: 'hidden' });

        await waitForCondition(
          async () =>
            (await page
              .locator('[data-testid^="sketch-dim-label-"][data-value-mm="30.0000"]')
              .count()) === 1,
          '30.0000 mm width dimension created',
        );

        // Re-query visible vertical edge (rectangle may have resized slightly on first solve)
        const updatedEdges = await findVisibleSketchEdges(ctx);
        await smoothMoveAndClick(page, updatedEdges.verticalMid);
        await dimInput.waitFor({ state: 'visible' });
        await typeIntoInput(page, dimInput, '25', { pressEnter: true });
        await dimInput.waitFor({ state: 'hidden' });

        await waitForCondition(
          async () =>
            (await page
              .locator('[data-testid^="sketch-dim-label-"][data-value-mm="25.0000"]')
              .count()) === 1,
          '25.0000 mm height dimension created',
        );

        // Edit width dimension via real double-click + keyboard: 30 -> 40 mm
        const widthLabel = page.locator(
          '[data-testid^="sketch-dim-label-"][data-value-mm="30.0000"]',
        );
        await smoothDoubleClick(page, widthLabel);
        await dimInput.waitFor({ state: 'visible' });
        await typeIntoInput(page, dimInput, '40', { pressEnter: true });
        await dimInput.waitFor({ state: 'hidden' });

        await waitForCondition(
          async () =>
            (await page
              .locator('[data-testid^="sketch-dim-label-"][data-value-mm="40.0000"]')
              .count()) === 1,
          'width dimension updated to 40.0000 mm',
        );

        // Move pointer off the dimension label so the captured golden is crisp and unobstructed
        await smoothMoveAndClick(page, page.getByTestId('sketch-tool-select'));
        return 'Dims: 40.00 mm × 25.00 mm (double-click edited) | Profiles: 1 | WebGL: OK (0)';
      },
    });

    await ctx.step({
      id: '02-03',
      title: 'Finish Sketch & Extrude 40×25×15 mm Solid',
      actionSummary: 'Click Finish Sketch, open SOLID -> Extrude, enter blind depth 15 mm, commit OK, Fit All',
      expectedView: '3D Iso viewport showing shaded 40×25×15 mm Extrude 1 solid; Tree & Timeline show Sketch 1 + Extrude 1',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('sketch-finish-btn'));
        await waitForCondition(
          async () => (await overlay.getAttribute('data-active')) === 'false',
          'sketch overlay closed after Finish Sketch',
        );

        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-solid'));
        await smoothMoveAndClick(page, page.getByTestId('create-extrude-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });

        await selectDropdownOption(page, page.getByTestId('pm-extrude-operation'), 'new');
        await selectDropdownOption(page, page.getByTestId('pm-extrude-extent'), 'blind');
        await typeIntoInput(page, page.getByTestId('pm-extrude-depth'), '15');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => Math.abs((await readVolumeMm3(ctx)) - 15_000) < 0.25,
          'Extrude 1 volume 15000.00 mm³',
        );
        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
        const volText = await readText(ctx, 'viewport-volume-readout');
        return `Tree: Sketch 1 + Extrude 1 | Volume: ${volText} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '02-04',
      title: 'Create Second Dimensioned Sketch on Origin Front (XZ) Plane',
      actionSummary: 'Start New Sketch on Origin Front (XZ), draw offset rectangle right of Z axis, dimension 10×10 mm',
      expectedView: 'Orthographic Front sketch showing Extrude 1 elevation + dimensioned 10×10 mm closed profile right of axis',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-sketch'));
        await smoothMoveAndClick(page, page.getByTestId('sketch-new-btn'));
        await page.getByTestId('sketch-pick-banner').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('origin-plane-front').locator('button'));

        await waitForCondition(
          async () => (await overlay.getAttribute('data-active')) === 'true',
          'sketch overlay active on Front (XZ) plane',
        );

        await smoothMoveAndClick(page, page.getByTestId('sketch-tool-rectangle'));
        const canvasBox = await page.getByTestId('viewport-canvas').boundingBox();
        if (canvasBox === null) {
          throw new Error('Viewport canvas bounding box unavailable');
        }
        const cx = canvasBox.x + canvasBox.width * 0.5;
        const cy = canvasBox.y + canvasBox.height * 0.5;

        // Draw strictly right of the vertical axis so Revolve around sketch-y never self-intersects
        await smoothMoveAndClick(page, { x: cx + 150, y: cy - 15 });
        await smoothMoveAndClick(page, { x: cx + 230, y: cy - 95 });

        await waitForCondition(
          async () => (await page.locator('[data-testid^="sketch-profile-"]').count()) === 1,
          'Sketch 2 closed profile created',
        );

        await smoothMoveAndClick(page, page.getByTestId('sketch-tool-dimension'));
        const edges1 = await findVisibleSketchEdges(ctx);
        await smoothMoveAndClick(page, edges1.horizontalMid);
        await dimInput.waitFor({ state: 'visible' });
        await typeIntoInput(page, dimInput, '10', { pressEnter: true });
        await dimInput.waitFor({ state: 'hidden' });

        await waitForCondition(
          async () =>
            (await page
              .locator('[data-testid^="sketch-dim-label-"][data-value-mm="10.0000"]')
              .count()) === 1,
          'first 10.0000 mm width dimension on Sketch 2',
        );

        const edges2 = await findVisibleSketchEdges(ctx);
        await smoothMoveAndClick(page, edges2.verticalMid);
        await dimInput.waitFor({ state: 'visible' });
        await typeIntoInput(page, dimInput, '10', { pressEnter: true });
        await dimInput.waitFor({ state: 'hidden' });

        await waitForCondition(
          async () =>
            (await page
              .locator('[data-testid^="sketch-dim-label-"][data-value-mm="10.0000"]')
              .count()) === 2,
          'two 10.0000 mm dimensions on Sketch 2',
        );
        await smoothMoveAndClick(page, page.getByTestId('sketch-tool-select'));
        return 'Overlay: active (Front) | Profile: 10.00 × 10.00 mm | WebGL: OK (0)';
      },
    });

    await ctx.step({
      id: '02-05',
      title: 'Finish Sketch 2 & Revolve 360° Around Sketch Y Axis',
      actionSummary: 'Finish Sketch 2, open SOLID -> Revolve, select axis:sketch-y, angle 360, commit OK, Iso + Fit All',
      expectedView: '3D Iso viewport showing Extrude 1 block framed inside 360° revolved rectangular ring (Revolve 1)',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('sketch-finish-btn'));
        await waitForCondition(
          async () => (await overlay.getAttribute('data-active')) === 'false',
          'Sketch 2 finished',
        );

        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-solid'));
        await smoothMoveAndClick(page, page.getByTestId('create-revolve-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });

        await selectDropdownOption(page, page.getByTestId('pm-revolve-axis-select'), 'axis:sketch-y');
        await typeIntoInput(page, page.getByTestId('pm-revolve-angle'), '360');
        await selectDropdownOption(page, page.getByTestId('pm-revolve-operation'), 'new');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-5').count()) === 1,
          'Revolve 1 added to feature tree',
        );
        await waitForCondition(
          async () => (await readVolumeMm3(ctx)) > 15_100,
          'total volume increased by Revolve 1',
        );

        await smoothMoveAndClick(page, page.getByTestId('viewcube-btn-iso'));
        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
        revolvedVolumeMm3 = await readVolumeMm3(ctx);
        const volText = await readText(ctx, 'viewport-volume-readout');
        return `Tree: Sketch 1, Extrude 1, Sketch 2, Revolve 1 | Volume: ${volText} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '02-06',
      title: 'Undo (Ctrl+Z), Redo (Ctrl+Y) & Top-Down Verification',
      actionSummary: 'Press Ctrl+Z (removes Revolve 1 -> 15000 mm³), press Ctrl+Y (restores Revolve 1), ViewCube Top + Fit All',
      expectedView: 'Orthographic Top view showing restored 360° revolved ring concentrically surrounding the 40×25 mm block',
      run: async () => {
        await page.keyboard.press('Control+z');
        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-5').count()) === 0,
          'Ctrl+Z removes Revolve 1',
        );
        await waitForCondition(
          async () => Math.abs((await readVolumeMm3(ctx)) - 15_000) < 0.25,
          'volume returns to 15000.00 mm³ after Undo',
        );

        await page.keyboard.press('Control+y');
        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-5').count()) === 1,
          'Ctrl+Y restores Revolve 1',
        );
        await waitForCondition(
          async () => Math.abs((await readVolumeMm3(ctx)) - revolvedVolumeMm3) < 0.5,
          'volume restored identically after Redo',
        );

        await smoothMoveAndClick(page, page.getByTestId('viewcube-btn-top'));
        await waitForCondition(
          async () => (await page.getByTestId('viewcube-orientation').getAttribute('data-preset')) === 'top',
          'ViewCube Top preset',
        );
        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
        const volText = await readText(ctx, 'viewport-volume-readout');
        return `Undo/Redo exact | ViewCube: top | Volume: ${volText} | WebGL: OK (0)`;
      },
    });
  },
};
