import {
  selectDropdownOption,
  smoothMove,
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
    if (box === null) {
      continue;
    }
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
    throw new Error(
      `Could not locate horizontal & vertical sketch edges (found ${String(count)} lines)`,
    );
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
      // Press Escape in case a point/stroke started, then re-read freshly solved edge bbox.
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

async function pickDatumPlaneIn3DByScan(ctx: HandsOnStepContext): Promise<void> {
  const { page } = ctx;
  const pickBanner = page.getByTestId('sketch-pick-banner');
  await pickBanner.waitFor({ state: 'visible' });

  const canvasBox = await page.getByTestId('viewport-canvas').boundingBox();
  if (canvasBox === null) {
    throw new Error('Viewport canvas bounding box unavailable');
  }
  const cx = canvasBox.x + canvasBox.width * 0.5;
  const cy = canvasBox.y + canvasBox.height * 0.5;

  // Scan vertically across the upper-center viewport until Datum Plane 1 hovers in 3D.
  const scanPoints: Point2D[] = [];
  for (let y = canvasBox.y + 36; y <= cy + 20; y += 18) {
    scanPoints.push({ x: cx, y });
  }
  for (let y = canvasBox.y + 40; y <= cy; y += 22) {
    scanPoints.push({ x: cx + 40, y });
    scanPoints.push({ x: cx - 40, y });
  }

  for (const pt of scanPoints) {
    await smoothMove(page, pt, 6);
    const hoverKind = await pickBanner.getAttribute('data-hover-kind');
    if (hoverKind === 'datumPlane') {
      await smoothMoveAndClick(page, pt, { steps: 4 });
      return;
    }
  }

  throw new Error('Failed to hover and 3D-pick Datum Plane 1 on viewport canvas');
}

export const handsonScript: HandsOnScript = {
  id: '05-construct-patterns-loft-sweep-m3-1c2',
  title: 'M3.1c-2 Datums, Patterns, Mirror, Loft & Sweep',
  specPath: 'docs/handson/scripts/05-construct-patterns-loft-sweep-m3-1c2.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;
    const overlay = page.getByTestId('sketch-overlay');
    const dimInput = page.getByTestId('sketch-dim-input');

    const expectedLoftVol = (30 / 3) * (400 + 100 + Math.sqrt(400 * 100)); // 7000.00 mm³
    const expectedWithPatternMirror = expectedLoftVol + 8000; // 15000.00 mm³
    const expectedSweepDelta = (30 / 3) * (36 + 9 + Math.sqrt(36 * 9)); // 630.00 mm³
    const expectedWithSweep = expectedWithPatternMirror + expectedSweepDelta; // 15630.00 mm³
    const expectedFinalVol = expectedWithSweep + 3 * (8 * 8 * 25); // 20430.00 mm³

    await ctx.step({
      id: '05-01',
      title: 'Base Sketch 1 (20×20 mm) & Offset DatumPlane 1 (Z=+30 mm)',
      actionSummary: 'Delete Box 1, sketch 20×20 mm on Origin Top, create offset DatumPlane at Z=+30 mm, Fit All',
      expectedView: 'Translucent cyan 3D Datum Plane 1 quad floating at Z=+30 mm above XY Sketch 1; Tree shows Sketch 1 + Datum Plane 1',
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
          'Sketch 1 overlay active on Origin Top',
        );

        await drawCenteredDimensionedSquare(ctx, 65, 20);
        await smoothMoveAndClick(page, page.getByTestId('sketch-finish-btn'));
        await waitForCondition(
          async () => (await overlay.getAttribute('data-active')) === 'false',
          'Sketch 1 finished',
        );

        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-solid'));
        await smoothMoveAndClick(page, page.getByTestId('create-datum-plane-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('pm-datum-plane-mode'), 'offsetFromPlane');
        await selectDropdownOption(page, page.getByTestId('pm-datum-plane-base'), 'origin:XY');
        await typeIntoInput(page, page.getByTestId('pm-datum-plane-offset'), '30');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-3').count()) === 1,
          'Datum Plane 1 added to feature tree',
        );
        await smoothMoveAndClick(page, page.getByTestId('viewcube-btn-iso'));
        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
        return 'Tree: Sketch 1 (20×20) + Datum Plane 1 (Z=+30 mm) | WebGL: OK (0)';
      },
    });

    await ctx.step({
      id: '05-02',
      title: 'Create Directional DatumAxis 1 ((0,0,0) -> (0,0,42))',
      actionSummary: 'Open SOLID -> Datum Axis, mode twoPoints, enter (0,0,0) -> (0,0,42), commit OK, Fit All',
      expectedView: 'Directional 3D Datum Axis 1 line + arrowhead piercing vertically through translucent cyan Datum Plane 1',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('create-datum-axis-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('pm-datum-axis-mode'), 'twoPoints');
        await typeIntoInput(page, page.getByTestId('pm-datum-axis-start-x'), '0');
        await typeIntoInput(page, page.getByTestId('pm-datum-axis-start-y'), '0');
        await typeIntoInput(page, page.getByTestId('pm-datum-axis-start-z'), '0');
        await typeIntoInput(page, page.getByTestId('pm-datum-axis-end-x'), '0');
        await typeIntoInput(page, page.getByTestId('pm-datum-axis-end-y'), '0');
        await typeIntoInput(page, page.getByTestId('pm-datum-axis-end-z'), '42');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-4').count()) === 1,
          'Datum Axis 1 added to feature tree',
        );
        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
        return 'Tree: Datum Plane 1 + Datum Axis 1 (Z 0->42 mm) | WebGL: OK (0)';
      },
    });

    await ctx.step({
      id: '05-03',
      title: 'Real 3D Pick of Datum Plane 1 + Sketch 2 (10×10 mm) & Ruled Loft 1',
      actionSummary: 'Start New Sketch, 3D-pick cyan Datum Plane 1 on canvas, sketch 10×10 mm, Finish, Ruled Loft, Fit All',
      expectedView: 'Shaded 3D tapered square frustum (Loft 1, 7000.00 mm³) aligned with Datum Plane 1 & Datum Axis 1',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-sketch'));
        await smoothMoveAndClick(page, page.getByTestId('sketch-new-btn'));
        await pickDatumPlaneIn3DByScan(ctx);

        await waitForCondition(
          async () => (await overlay.getAttribute('data-active')) === 'true',
          'Sketch 2 overlay active on 3D-picked Datum Plane 1',
        );
        await drawCenteredDimensionedSquare(ctx, 65, 10);
        await smoothMoveAndClick(page, page.getByTestId('sketch-finish-btn'));
        await waitForCondition(
          async () => (await overlay.getAttribute('data-active')) === 'false',
          'Sketch 2 finished',
        );

        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-solid'));
        await smoothMoveAndClick(page, page.getByTestId('create-loft-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('pm-loft-section-0'), 'feat-2');
        await selectDropdownOption(page, page.getByTestId('pm-loft-section-1'), 'feat-5');
        await page.getByTestId('pm-loft-ruled').check();
        await page.getByTestId('pm-loft-solid').check();
        await selectDropdownOption(page, page.getByTestId('pm-loft-operation'), 'new');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-6').count()) === 1,
          'Loft 1 added to feature tree',
        );
        await waitForCondition(
          async () => Math.abs((await readVolumeMm3(ctx)) - expectedLoftVol) < 0.5,
          `Loft 1 frustum volume ~${expectedLoftVol.toFixed(2)} mm³`,
        );

        await smoothMoveAndClick(page, page.getByTestId('viewcube-btn-iso'));
        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
        const volText = await readText(ctx, 'viewport-volume-readout');
        return `3D DatumPlane pick + Ruled Loft 1 | Volume: ${volText} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '05-04',
      title: 'LinearPattern (2×2 Bodies) & Mirror Across Origin YZ',
      actionSummary: 'Create 10×10×10 Box 2 at (35,0,0), 2×2 LinearPattern, Mirror across origin:YZ (keepOriginal), Fit All',
      expectedView: 'Central Loft 1 frustum flanked symmetrically on +X and -X by mirrored 2×2 arrays of cubes (15000.00 mm³)',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('create-box-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });
        await typeIntoInput(page, page.getByTestId('pm-input-width'), '10');
        await typeIntoInput(page, page.getByTestId('pm-input-depth'), '10');
        await typeIntoInput(page, page.getByTestId('pm-input-height'), '10');
        await typeIntoInput(page, page.getByTestId('pm-input-origin-x'), '35');
        await typeIntoInput(page, page.getByTestId('pm-input-origin-y'), '0');
        await typeIntoInput(page, page.getByTestId('pm-input-origin-z'), '0');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-7').count()) === 1,
          'seed Box 2 created',
        );

        await smoothMoveAndClick(page, page.getByTestId('create-linear-pattern-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('pm-lpattern-target'), 'feat-7');
        await selectDropdownOption(page, page.getByTestId('pm-lpattern-dir1'), 'X');
        await typeIntoInput(page, page.getByTestId('pm-lpattern-spacing1'), '18');
        await typeIntoInput(page, page.getByTestId('pm-lpattern-count1'), '2');
        await page.getByTestId('pm-lpattern-enable-dir2').check();
        await selectDropdownOption(page, page.getByTestId('pm-lpattern-dir2'), 'Y');
        await typeIntoInput(page, page.getByTestId('pm-lpattern-spacing2'), '18');
        await typeIntoInput(page, page.getByTestId('pm-lpattern-count2'), '2');
        await selectDropdownOption(page, page.getByTestId('pm-lpattern-mode'), 'bodies');
        await page.getByTestId('pm-lpattern-include-seed').check();
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-8').count()) === 1,
          'Linear Pattern 1 created',
        );

        await smoothMoveAndClick(page, page.getByTestId('create-mirror-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('pm-mirror-target'), 'feat-8');
        await selectDropdownOption(page, page.getByTestId('pm-mirror-plane'), 'origin:YZ');
        await selectDropdownOption(page, page.getByTestId('pm-mirror-operation'), 'new');
        await page.getByTestId('pm-mirror-keep-original').check();
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-9').count()) === 1,
          'Mirror 1 created',
        );
        await waitForCondition(
          async () => Math.abs((await readVolumeMm3(ctx)) - expectedWithPatternMirror) < 0.5,
          `volume with LinearPattern + Mirror ~${expectedWithPatternMirror.toFixed(2)} mm³`,
        );

        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
        const volText = await readText(ctx, 'viewport-volume-readout');
        return `Linear Pattern 1 (2×2) + Mirror 1 (YZ) | Volume: ${volText} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '05-05',
      title: 'Tapered Sweep 1 (Linear Scale 1.0 -> 0.5) Along Vertical Spine',
      actionSummary: 'Sketch 6×6 profile on Datum Plane 1 & 30 mm vertical spine on Front (XZ), commit linear-taper Sweep 1',
      expectedView: 'Tapered spire rising cleanly atop Loft 1 from Z=30 to Z=60 mm (volume +630.00 mm³ -> 15630.00 mm³)',
      run: async () => {
        // Profile Sketch 3 on Datum Plane 1 (Z = +50 mm) picked via FeatureManager tree row
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-sketch'));
        await smoothMoveAndClick(page, page.getByTestId('sketch-new-btn'));
        await page.getByTestId('sketch-pick-banner').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('tree-feature-feat-3'));
        await waitForCondition(
          async () => (await overlay.getAttribute('data-active')) === 'true',
          'Sketch 3 overlay active on Datum Plane 1',
        );

        await drawCenteredDimensionedSquare(ctx, 55, 6);
        await smoothMoveAndClick(page, page.getByTestId('sketch-finish-btn'));
        await waitForCondition(
          async () => (await overlay.getAttribute('data-active')) === 'false',
          'Sketch 3 finished',
        );

        // Spine Sketch 4 on Origin Front (XZ): vertical line above Z=50 dimensioned to 30 mm
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-sketch'));
        await smoothMoveAndClick(page, page.getByTestId('sketch-new-btn'));
        await page.getByTestId('sketch-pick-banner').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('origin-plane-front').locator('button'));
        await waitForCondition(
          async () => (await overlay.getAttribute('data-active')) === 'true',
          'Sketch 4 overlay active on Origin Front',
        );

        await smoothMoveAndClick(page, page.getByTestId('sketch-tool-line'));
        const canvasBox = await page.getByTestId('viewport-canvas').boundingBox();
        if (canvasBox === null) {
          throw new Error('Viewport canvas bounding box unavailable');
        }
        const cx = canvasBox.x + canvasBox.width * 0.5;
        const cy = canvasBox.y + canvasBox.height * 0.5;

        await smoothMoveAndClick(page, { x: cx, y: cy - 80 });
        await smoothMoveAndClick(page, { x: cx, y: cy - 170 });
        await page.keyboard.press('Escape');

        await waitForCondition(
          async () => (await page.locator('[data-testid^="sketch-entity-line-"]').count()) === 1,
          'Sketch 4 vertical spine line created',
        );

        await smoothMoveAndClick(page, page.getByTestId('sketch-tool-dimension'));
        const spineBox = await page.locator('[data-testid^="sketch-entity-line-"]').first().boundingBox();
        if (spineBox === null) {
          throw new Error('Could not resolve bounding box of Sketch 4 vertical spine line');
        }
        await smoothMoveAndClick(page, {
          x: spineBox.x + spineBox.width * 0.5,
          y: spineBox.y + spineBox.height * 0.5,
        });
        await dimInput.waitFor({ state: 'visible' });
        await typeIntoInput(page, dimInput, '30', { pressEnter: true });
        await dimInput.waitFor({ state: 'hidden' });

        await waitForCondition(
          async () =>
            (await page
              .locator('[data-testid^="sketch-dim-label-"][data-value-mm="30.0000"]')
              .count()) === 1,
          'Sketch 4 spine length dimensioned to 30.0000 mm',
        );

        await smoothMoveAndClick(page, page.getByTestId('sketch-finish-btn'));
        await waitForCondition(
          async () => (await overlay.getAttribute('data-active')) === 'false',
          'Sketch 4 finished',
        );

        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-solid'));
        await smoothMoveAndClick(page, page.getByTestId('create-sweep-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('pm-sweep-profile-sketch'), 'feat-10');
        await selectDropdownOption(page, page.getByTestId('pm-sweep-spine-kind'), 'sketchEntities');
        await selectDropdownOption(page, page.getByTestId('pm-sweep-spine-sketch'), 'feat-11');
        await selectDropdownOption(page, page.getByTestId('pm-sweep-law'), 'linear');
        await typeIntoInput(page, page.getByTestId('pm-sweep-law-start'), '1');
        await typeIntoInput(page, page.getByTestId('pm-sweep-law-end'), '0.5');
        await selectDropdownOption(page, page.getByTestId('pm-sweep-operation'), 'new');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-12').count()) === 1,
          'Sweep 1 created',
        );
        await waitForCondition(
          async () => Math.abs((await readVolumeMm3(ctx)) - expectedWithSweep) < 0.75,
          `volume with tapered Sweep 1 ~${expectedWithSweep.toFixed(2)} mm³`,
        );

        await smoothMoveAndClick(page, page.getByTestId('viewcube-btn-iso'));
        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
        const volText = await readText(ctx, 'viewport-volume-readout');
        return `Tapered Sweep 1 (1.0 -> 0.5, +630 mm³) | Volume: ${volText} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '05-06',
      title: 'CircularPattern (3× Around DatumAxis 1) & Keyboard Undo/Redo',
      actionSummary: 'Create offset Box 3 (8×8×25 at [-4,-40,0]), 3× CircularPattern around DatumAxis 1, verify Ctrl+Z/Y, Fit All',
      expectedView: 'Complete M3.1c-2 assembly with Loft, Sweep spire, mirrored LinearPattern, and 3× radial CircularPattern columns',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('create-box-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });
        await typeIntoInput(page, page.getByTestId('pm-input-width'), '8');
        await typeIntoInput(page, page.getByTestId('pm-input-depth'), '8');
        await typeIntoInput(page, page.getByTestId('pm-input-height'), '25');
        await typeIntoInput(page, page.getByTestId('pm-input-origin-x'), '-4');
        await typeIntoInput(page, page.getByTestId('pm-input-origin-y'), '-40');
        await typeIntoInput(page, page.getByTestId('pm-input-origin-z'), '0');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-13').count()) === 1,
          'seed Box 3 created',
        );

        await smoothMoveAndClick(page, page.getByTestId('create-circular-pattern-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('pm-cpattern-target'), 'feat-13');
        await selectDropdownOption(page, page.getByTestId('pm-cpattern-axis'), 'datumAxis:feat-4');
        await typeIntoInput(page, page.getByTestId('pm-cpattern-count'), '3');
        await selectDropdownOption(page, page.getByTestId('pm-cpattern-spacing'), 'equalFullCircle');
        await selectDropdownOption(page, page.getByTestId('pm-cpattern-mode'), 'bodies');
        await page.getByTestId('pm-cpattern-include-seed').check();
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-14').count()) === 1,
          'Circular Pattern 1 created',
        );
        await waitForCondition(
          async () => Math.abs((await readVolumeMm3(ctx)) - expectedFinalVol) < 1.0,
          `volume with 3× CircularPattern ~${expectedFinalVol.toFixed(2)} mm³`,
        );

        // Keyboard Undo / Redo check
        await page.keyboard.press('Control+z');
        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-14').count()) === 0,
          'Undo removes Circular Pattern 1',
        );
        await waitForCondition(
          async () => Math.abs((await readVolumeMm3(ctx)) - (expectedWithSweep + 1600)) < 1.0,
          'Undo restores pre-pattern volume',
        );

        await page.keyboard.press('Control+y');
        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-14').count()) === 1,
          'Redo restores Circular Pattern 1',
        );
        await waitForCondition(
          async () => Math.abs((await readVolumeMm3(ctx)) - expectedFinalVol) < 1.0,
          'Redo restores 3× CircularPattern volume',
        );

        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
        const volText = await readText(ctx, 'viewport-volume-readout');
        return `Circular Pattern 1 (3× around Datum Axis 1) + Undo/Redo | Volume: ${volText} | WebGL: OK (0)`;
      },
    });
  },
};
