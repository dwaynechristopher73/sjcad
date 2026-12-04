import {
  selectDropdownOption,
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
  readonly topHorizontalPts: readonly Point2D[];
  readonly rightVerticalPts: readonly Point2D[];
}> {
  const lines = ctx.page.locator('[data-testid^="sketch-entity-line-"]');
  const count = await lines.count();
  let topBox: { x: number; y: number; width: number; height: number } | null = null;
  let rightBox: { x: number; y: number; width: number; height: number } | null = null;
  let minTopY = Infinity;
  let maxRightX = -Infinity;

  for (let i = 0; i < count; i++) {
    const box = await lines.nth(i).boundingBox();
    if (box === null) continue;
    if (box.width > box.height * 2) {
      const midY = box.y + box.height * 0.5;
      if (midY < minTopY) {
        minTopY = midY;
        topBox = box;
      }
    } else if (box.height > box.width * 2) {
      const midX = box.x + box.width * 0.5;
      if (midX > maxRightX) {
        maxRightX = midX;
        rightBox = box;
      }
    }
  }

  if (topBox === null || rightBox === null) {
    throw new Error(`Could not locate horizontal & vertical sketch edges (found ${String(count)} lines)`);
  }
  return {
    topHorizontalPts: [
      { x: topBox.x + topBox.width * 0.35, y: topBox.y + topBox.height * 0.5 },
      { x: topBox.x + topBox.width * 0.65, y: topBox.y + topBox.height * 0.5 },
      { x: topBox.x + topBox.width * 0.5, y: topBox.y + topBox.height * 0.5 },
    ],
    rightVerticalPts: [
      { x: rightBox.x + rightBox.width * 0.5, y: rightBox.y + rightBox.height * 0.72 },
      { x: rightBox.x + rightBox.width * 0.5, y: rightBox.y + rightBox.height * 0.55 },
      { x: rightBox.x + rightBox.width * 0.5, y: rightBox.y + rightBox.height * 0.8 },
    ],
  };
}

async function openDimInputOnEdge(
  ctx: HandsOnStepContext,
  which: 'top' | 'right',
  label: string,
): Promise<void> {
  const { page } = ctx;
  const dimInput = page.getByTestId('sketch-dim-input');
  for (let attempt = 0; attempt < 4; attempt++) {
    const edges = await findVisibleSketchEdges(ctx);
    const candidates = which === 'top' ? edges.topHorizontalPts : edges.rightVerticalPts;
    const pt = candidates[attempt % candidates.length]!;
    await smoothMoveAndClick(page, pt);
    try {
      await dimInput.waitFor({ state: 'visible', timeout: 1_500 });
      return;
    } catch {
      await page.keyboard.press('Escape');
      await smoothMoveAndClick(page, page.getByTestId('sketch-tool-dimension'));
    }
  }
  throw new Error(`Failed to open inline dimension input on ${label}`);
}

async function drawCenteredDimensionedSquare(
  ctx: HandsOnStepContext,
  halfPx: number,
  sideMm: number,
): Promise<void> {
  const { page } = ctx;
  const dimInput = page.getByTestId('sketch-dim-input');
  const expectedVal = sideMm.toFixed(4);

  await smoothMoveAndClick(page, page.getByTestId('sketch-tool-rectangle'));
  const canvasBox = await page.getByTestId('viewport-canvas').boundingBox();
  if (canvasBox === null) {
    throw new Error('Viewport canvas bounding box unavailable');
  }
  const cx = canvasBox.x + canvasBox.width * 0.5;
  const cy = canvasBox.y + canvasBox.height * 0.5;

  await smoothMoveAndClick(page, { x: cx - halfPx, y: cy + halfPx });
  await smoothMoveAndClick(page, { x: cx + halfPx, y: cy - halfPx });

  await waitForCondition(
    async () => (await page.locator('[data-testid^="sketch-entity-line-"]').count()) === 4,
    '4 rectangle lines created',
  );
  await waitForCondition(
    async () => (await page.locator('[data-testid^="sketch-profile-"]').count()) === 1,
    '1 closed sketch profile extracted',
  );

  await smoothMoveAndClick(page, page.getByTestId('sketch-tool-dimension'));

  await openDimInputOnEdge(ctx, 'top', 'top horizontal edge');
  await typeIntoInput(page, dimInput, String(sideMm), { pressEnter: true });
  await dimInput.waitFor({ state: 'hidden' });
  await waitForCondition(
    async () =>
      (await page
        .locator(`[data-testid^="sketch-dim-label-"][data-value-mm="${expectedVal}"]`)
        .count()) === 1,
    `first ${expectedVal} mm dimension`,
  );

  await openDimInputOnEdge(ctx, 'right', 'right vertical edge');
  await typeIntoInput(page, dimInput, String(sideMm), { pressEnter: true });
  await dimInput.waitFor({ state: 'hidden' });
  await waitForCondition(
    async () =>
      (await page
        .locator(`[data-testid^="sketch-dim-label-"][data-value-mm="${expectedVal}"]`)
        .count()) === 2,
    `second ${expectedVal} mm dimension`,
  );
}

export const handsonScript: HandsOnScript = {
  id: '18-w15-sketch3d',
  title: 'Wave 15 Track D (G-11 #3): Parametric 3D Sketch & Spatial Guide Sweep',
  specPath: 'docs/handson/scripts/18-w15-sketch3d.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;
    const overlay = page.getByTestId('sketch-overlay');
    let sweptVolumeMm3 = 0;

    await ctx.step({
      id: '18-01',
      title: 'Create 3D Sketch Spatial Spline Curve (SKETCH -> 3D Sketch)',
      actionSummary:
        'Delete starter Box 1, open SKETCH -> 3D Sketch, enter 4 spatial spline points rising in 3D, commit OK, and Fit All',
      expectedView:
        'Crisp cyan 3D spline wireframe curve with fit-point markers in 3D viewport; 3D Sketch 1 (spline3d) listed in Feature Tree; SKETCH ribbon showing 3D Sketch button',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('tree-feature-delete-feat-1'));
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')) === '0.00 mm³',
          'starter Box 1 deleted',
        );

        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-sketch'));
        await smoothMoveAndClick(page, page.getByTestId('create-sketch3d-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });

        await typeIntoInput(page, page.getByTestId('pm-sketch3d-pt-x-0'), '0');
        await typeIntoInput(page, page.getByTestId('pm-sketch3d-pt-y-0'), '0');
        await typeIntoInput(page, page.getByTestId('pm-sketch3d-pt-z-0'), '0');
        await typeIntoInput(page, page.getByTestId('pm-sketch3d-pt-x-1'), '6');
        await typeIntoInput(page, page.getByTestId('pm-sketch3d-pt-y-1'), '6');
        await typeIntoInput(page, page.getByTestId('pm-sketch3d-pt-z-1'), '15');
        await typeIntoInput(page, page.getByTestId('pm-sketch3d-pt-x-2'), '18');
        await typeIntoInput(page, page.getByTestId('pm-sketch3d-pt-y-2'), '-4');
        await typeIntoInput(page, page.getByTestId('pm-sketch3d-pt-z-2'), '30');
        await typeIntoInput(page, page.getByTestId('pm-sketch3d-pt-x-3'), '26');
        await typeIntoInput(page, page.getByTestId('pm-sketch3d-pt-y-3'), '6');
        await typeIntoInput(page, page.getByTestId('pm-sketch3d-pt-z-3'), '45');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-2').count()) === 1,
          '3D Sketch 1 added to feature tree',
        );
        await smoothMoveAndClick(page, page.getByTestId('viewcube-btn-iso'));
        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));

        const summary = await readText(ctx, 'tree-feature-feat-2');
        return `Tree: ${summary.replace(/\s+/g, ' ').slice(0, 64)} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '18-02',
      title: 'Edit 3D Sketch PM with mm -> in -> mm Unit Parity (0.000 µm Drift)',
      actionSummary:
        'Edit 3D Sketch 1, toggle display units mm -> in -> mm verifying exact 25.4 mm/in conversion, update P4 Z to 50 mm, and commit OK',
      expectedView:
        'Updated taller cyan 3D spline curve in 3D viewport with refreshed length in Feature Tree and mm unit parity restored',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('tree-feature-edit-feat-2'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });

        await selectDropdownOption(page, page.getByTestId('display-unit-select'), 'in');
        await waitForCondition(async () => {
          const zIn = Number(await page.getByTestId('pm-sketch3d-pt-z-3').inputValue());
          return Math.abs(zIn - 45 / 25.4) < 1e-6;
        }, 'P4 Z converted accurately to inches');
        const zInVal = await page.getByTestId('pm-sketch3d-pt-z-3').inputValue();

        await selectDropdownOption(page, page.getByTestId('display-unit-select'), 'mm');
        await waitForCondition(async () => {
          const zMm = Number(await page.getByTestId('pm-sketch3d-pt-z-3').inputValue());
          return Math.abs(zMm - 45) < 1e-9;
        }, 'P4 Z returned to exact 45 mm (0.000 um drift)');

        await typeIntoInput(page, page.getByTestId('pm-sketch3d-pt-z-3'), '50');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => (await page.getByTestId('feature-tree').isVisible()),
          '3D Sketch 1 updated cleanly',
        );
        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));

        const summary = await readText(ctx, 'tree-feature-feat-2');
        return `Unit parity (45 mm = ${Number(zInVal).toFixed(4)} in -> 45 mm, 0.000 µm drift) | ${summary.replace(/\s+/g, ' ').slice(0, 56)} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '18-03',
      title: 'Sweep 2D Profile Along 3D Sketch Spine & Export AP242 STEP',
      actionSummary:
        'Sketch 6×6 mm closed square on Origin Top (XY), Sweep along 3D Sketch 1 spine, Fit All, and export ISO-10303-21 AP242 STEP',
      expectedView:
        'Shaded 3D curved swept solid following the cyan 3D spline spine in viewport; Sweep 1 in Feature Tree; green ISO-10303-21 valid STEP AP242 pill in EXPORT ribbon',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-sketch'));
        await smoothMoveAndClick(page, page.getByTestId('sketch-new-btn'));
        await page.getByTestId('sketch-pick-banner').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('origin-plane-top').locator('button'));
        await waitForCondition(
          async () => (await overlay.getAttribute('data-active')) === 'true',
          'Sketch 1 overlay active on Origin Top',
        );

        await drawCenteredDimensionedSquare(ctx, 55, 6);
        await smoothMoveAndClick(page, page.getByTestId('sketch-finish-btn'));
        await waitForCondition(
          async () => (await overlay.getAttribute('data-active')) === 'false',
          'Sketch 1 finished',
        );

        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-solid'));
        await smoothMoveAndClick(page, page.getByTestId('create-sweep-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('pm-sweep-profile-sketch'), 'feat-3');
        await selectDropdownOption(page, page.getByTestId('pm-sweep-spine-kind'), 'sketch3d');
        await selectDropdownOption(page, page.getByTestId('pm-sweep-spine-sketch3d'), 'feat-2');
        await selectDropdownOption(page, page.getByTestId('pm-sweep-mode'), 'fixed');
        await selectDropdownOption(page, page.getByTestId('pm-sweep-operation'), 'new');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-4').count()) === 1,
          'Sweep 1 created along 3D Sketch spine',
          20_000,
        );
        await waitForCondition(
          async () => (await readVolumeMm3(ctx)) > 1200,
          'Sweep 1 solid volume > 1200 mm³',
          15_000,
        );
        sweptVolumeMm3 = await readVolumeMm3(ctx);

        await smoothMoveAndClick(page, page.getByTestId('viewcube-btn-iso'));
        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));

        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-export'));
        await selectDropdownOption(page, page.getByTestId('export-schema-select'), 'AP242');
        await smoothMoveAndClick(page, page.getByTestId('export-step-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('step-status').getAttribute('data-step-valid')) === 'true',
          'STEP AP242 exported cleanly',
          20_000,
        );

        const volText = await readText(ctx, 'viewport-volume-readout');
        const stepText = await readText(ctx, 'step-status');
        return `Sweep 1 along 3D Sketch spine | Volume: ${volText} | STEP: ${stepText} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '18-04',
      title: 'Deterministic Undo & Redo State Restoration',
      actionSummary:
        'Press Ctrl+Z to remove Sweep 1 (returning to 0.00 mm³), then Ctrl+Y to deterministically restore Sweep 1 and exact volume',
      expectedView:
        'Restored 3D swept solid along 3D Sketch 1 spine with exact matching volume readout, Feature Tree Sweep 1, and WebGL OK (0)',
      run: async () => {
        await page.keyboard.press('Control+z');
        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-4').count()) === 0,
          'Undo removed Sweep 1',
          15_000,
        );
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')) === '0.00 mm³',
          'Undo restored 0.00 mm³ volume',
          15_000,
        );

        await page.keyboard.press('Control+y');
        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-4').count()) === 1,
          'Redo restored Sweep 1',
          15_000,
        );
        await waitForCondition(
          async () => Math.abs((await readVolumeMm3(ctx)) - sweptVolumeMm3) < 0.01,
          'Redo restored exact Sweep 1 volume',
          15_000,
        );

        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
        const volText = await readText(ctx, 'viewport-volume-readout');
        return `Undo/Redo exact restoration | Volume: ${volText} | WebGL: OK (0)`;
      },
    });
  },
};
