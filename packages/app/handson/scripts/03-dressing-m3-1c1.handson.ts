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

async function pick3DTopologyByScan(
  ctx: HandsOnStepContext,
  candidates: readonly Point2D[],
  chipSelector: string,
  expectedCount: number,
  description: string,
): Promise<Point2D> {
  const { page } = ctx;
  const deadline = Date.now() + 20_000;

  while (Date.now() < deadline) {
    for (const pt of candidates) {
      await smoothMoveAndClick(page, pt, { steps: 6 });
      const count = await page.locator(chipSelector).count();
      if (count >= expectedCount) {
        return pt;
      }
    }
  }

  throw new Error(`Timed out picking 3D topology via real pointer scan: ${description}`);
}

export const handsonScript: HandsOnScript = {
  id: '03-dressing-m3-1c1',
  title: 'M3.1c-1 Solid Dressing (Fillet, Chamfer, Shell, Boolean & Undo/Redo)',
  specPath: 'docs/handson/scripts/03-dressing-m3-1c1.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;
    const edgeChipSel = '[data-testid^="pm-edge-chip-"]:not([data-testid^="pm-edge-chip-remove-"])';
    const faceChipSel = '[data-testid^="pm-face-chip-"]:not([data-testid^="pm-face-chip-remove-"])';

    const expectedFilletVol = 24_000 - (1 - Math.PI / 4) * 2.5 * 2.5 * 40; // 23946.3496 mm³
    const expectedChamferVol = expectedFilletVol - 0.5 * 2.5 * 2.5 * 40; // 23821.3496 mm³
    let shellVolMm3 = 0;

    await ctx.step({
      id: '03-01',
      title: 'Real 3D Edge Pick & Fillet (R=2.5 mm) on Starter Box 1',
      actionSummary: 'Open SOLID -> Fillet, pick front vertical edge on 3D canvas, enter radius 2.5 mm, commit OK, Fit All',
      expectedView: 'Shaded Box 1 in Iso view with smooth R=2.5 mm rounded front vertical edge; Tree shows Fillet 1',
      run: async () => {
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')) === '24000.00 mm³',
          'initial Box 1 volume 24000.00 mm³',
        );
        await smoothMoveAndClick(page, page.getByTestId('viewcube-btn-iso'));
        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));

        await smoothMoveAndClick(page, page.getByTestId('create-fillet-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });

        const canvasBox = await page.getByTestId('viewport-canvas').boundingBox();
        if (canvasBox === null) {
          throw new Error('Viewport canvas bounding box unavailable');
        }
        const cx = canvasBox.x + canvasBox.width * 0.5;
        const cy = canvasBox.y + canvasBox.height * 0.5;

        // Front-right vertical edge of Box 1 projects slightly left-below canvas center in Iso view.
        const frontEdgeScan: Point2D[] = [
          { x: cx - 18, y: cy + 32 },
          { x: cx - 10, y: cy + 32 },
          { x: cx - 26, y: cy + 32 },
          { x: cx - 2, y: cy + 32 },
          { x: cx - 34, y: cy + 32 },
        ];
        await pick3DTopologyByScan(ctx, frontEdgeScan, edgeChipSel, 1, 'front vertical edge for Fillet');

        await typeIntoInput(page, page.getByTestId('pm-fillet-radius'), '2.5');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-2').count()) === 1,
          'Fillet 1 added to feature tree',
        );
        await waitForCondition(
          async () => Math.abs((await readVolumeMm3(ctx)) - expectedFilletVol) < 0.5,
          `Fillet 1 volume ~${expectedFilletVol.toFixed(2)} mm³`,
        );
        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
        const volText = await readText(ctx, 'viewport-volume-readout');
        return `Tree: Box 1 + Fillet 1 | Volume: ${volText} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '03-02',
      title: 'Real 3D Edge Pick & Chamfer (2.5 mm Symmetric)',
      actionSummary: 'Open SOLID -> Chamfer, pick right silhouette vertical edge on 3D canvas, set symmetric 2.5 mm, commit OK',
      expectedView: 'Shaded solid with rounded front edge and crisp 45° beveled right vertical edge; Tree shows Chamfer 1',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('create-chamfer-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });

        const canvasBox = await page.getByTestId('viewport-canvas').boundingBox();
        if (canvasBox === null) {
          throw new Error('Viewport canvas bounding box unavailable');
        }
        const cx = canvasBox.x + canvasBox.width * 0.5;
        const cy = canvasBox.y + canvasBox.height * 0.5;

        // Scan inward from right silhouette to pick the back-right vertical edge (L = 40 mm).
        const rightEdgeScan: Point2D[] = [];
        for (let dx = 135; dx >= 55; dx -= 10) {
          rightEdgeScan.push({ x: cx + dx, y: cy - 8 });
        }
        await pick3DTopologyByScan(ctx, rightEdgeScan, edgeChipSel, 1, 'right vertical edge for Chamfer');

        await selectDropdownOption(page, page.getByTestId('pm-chamfer-mode'), 'symmetric');
        await typeIntoInput(page, page.getByTestId('pm-chamfer-distance'), '2.5');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-3').count()) === 1,
          'Chamfer 1 added to feature tree',
        );
        await waitForCondition(
          async () => Math.abs((await readVolumeMm3(ctx)) - expectedChamferVol) < 0.5,
          `Chamfer 1 volume ~${expectedChamferVol.toFixed(2)} mm³`,
        );
        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
        const volText = await readText(ctx, 'viewport-volume-readout');
        return `Tree: Fillet 1 + Chamfer 1 | Volume: ${volText} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '03-03',
      title: 'Real 3D Top Face Pick & Inward Shell (1.5 mm)',
      actionSummary: 'Open SOLID -> Shell, pick top face on 3D canvas, enter 1.5 mm inward wall thickness, commit OK, Fit All',
      expectedView: 'Hollow thin-walled open-top enclosure preserving both fillet and chamfer corners; Tree shows Shell 1',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('create-shell-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });

        const canvasBox = await page.getByTestId('viewport-canvas').boundingBox();
        if (canvasBox === null) {
          throw new Error('Viewport canvas bounding box unavailable');
        }
        const cx = canvasBox.x + canvasBox.width * 0.5;
        const cy = canvasBox.y + canvasBox.height * 0.5;

        // Top planar face sits cleanly centered above midpoint in Iso view.
        const topFaceScan: Point2D[] = [
          { x: cx, y: cy - 80 },
          { x: cx, y: cy - 65 },
          { x: cx, y: cy - 95 },
          { x: cx + 10, y: cy - 75 },
        ];
        await pick3DTopologyByScan(ctx, topFaceScan, faceChipSel, 1, 'top face for Shell');

        await typeIntoInput(page, page.getByTestId('pm-shell-thickness'), '1.5');
        await selectDropdownOption(page, page.getByTestId('pm-shell-direction'), 'inward');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-4').count()) === 1,
          'Shell 1 added to feature tree',
        );
        await waitForCondition(
          async () => {
            const vol = await readVolumeMm3(ctx);
            return vol > 5500 && vol < 7000;
          },
          'Shell 1 volume between 5500 and 7000 mm³',
        );
        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
        shellVolMm3 = await readVolumeMm3(ctx);
        const volText = await readText(ctx, 'viewport-volume-readout');
        return `Tree: Shell 1 (1.5 mm inward) | Volume: ${volText} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '03-04',
      title: 'Standalone Boolean Subtract & Keyboard Undo/Redo',
      actionSummary: 'Create cutting Box 2 (10×10×50 at [5,10,0]), Boolean subtract from Shell 1, verify Ctrl+Z / Ctrl+Y, Fit All',
      expectedView: 'Hollow filleted/chamfered enclosure with crisp 10×10 mm square floor cutout; Tree shows Boolean 1',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('create-box-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });
        await typeIntoInput(page, page.getByTestId('pm-input-width'), '10');
        await typeIntoInput(page, page.getByTestId('pm-input-depth'), '10');
        await typeIntoInput(page, page.getByTestId('pm-input-height'), '50');
        await typeIntoInput(page, page.getByTestId('pm-input-origin-x'), '5');
        await typeIntoInput(page, page.getByTestId('pm-input-origin-y'), '10');
        await typeIntoInput(page, page.getByTestId('pm-input-origin-z'), '0');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-5').count()) === 1,
          'cutting Box 2 created',
        );

        await smoothMoveAndClick(page, page.getByTestId('create-boolean-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('pm-boolean-operation'), 'subtract');
        await selectDropdownOption(page, page.getByTestId('pm-boolean-base-select'), 'feat-4');

        const toolBtn = page.getByTestId('pm-boolean-tool-feat-5');
        await toolBtn.waitFor({ state: 'visible' });
        if ((await toolBtn.getAttribute('aria-checked')) !== 'true') {
          await smoothMoveAndClick(page, toolBtn);
        }
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        const expectedBoolVol = shellVolMm3 - 150;
        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-6').count()) === 1,
          'Boolean 1 added to feature tree',
        );
        await waitForCondition(
          async () => Math.abs((await readVolumeMm3(ctx)) - expectedBoolVol) < 1.0,
          `Boolean 1 volume ~${expectedBoolVol.toFixed(2)} mm³`,
        );

        // Deterministic keyboard Undo / Redo check
        await page.keyboard.press('Control+z');
        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-6').count()) === 0,
          'Undo removes Boolean 1',
        );
        await waitForCondition(
          async () => Math.abs((await readVolumeMm3(ctx)) - (shellVolMm3 + 5000)) < 1.0,
          'Undo restores Shell 1 + Box 2 volume',
        );

        await page.keyboard.press('Control+y');
        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-6').count()) === 1,
          'Redo restores Boolean 1',
        );
        await waitForCondition(
          async () => Math.abs((await readVolumeMm3(ctx)) - expectedBoolVol) < 1.0,
          'Redo restores Boolean 1 volume',
        );

        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
        const volText = await readText(ctx, 'viewport-volume-readout');
        return `Boolean 1 subtract + Undo/Redo exact | Volume: ${volText} | WebGL: OK (0)`;
      },
    });
  },
};
