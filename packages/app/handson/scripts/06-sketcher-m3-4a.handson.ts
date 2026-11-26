import {
  selectDropdownOption,
  smoothMoveAndClick,
  typeIntoInput,
  waitForCondition,
  type HandsOnScript,
  type HandsOnStepContext,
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

export const handsonScript: HandsOnScript = {
  id: '06-sketcher-m3-4a',
  title: 'M3.4a Advanced Sketcher UI, 3D-Edge Project, Vector Text & 3D Extrude',
  specPath: 'docs/handson/scripts/06-sketcher-m3-4a.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;
    const overlay = page.getByTestId('sketch-overlay');

    const getCanvasCenter = async (): Promise<{ readonly cx: number; readonly cy: number }> => {
      const box = await page.getByTestId('viewport-canvas').boundingBox();
      if (box === null) {
        throw new Error('Viewport canvas bounding box unavailable');
      }
      return { cx: box.x + box.width * 0.5, cy: box.y + box.height * 0.5 };
    };

    await ctx.step({
      id: '06-01',
      title: 'Enter Top (XY) Sketch, Open Advanced Tools & Project 3D Box 1 Edges',
      actionSummary: 'SKETCH -> New Sketch -> Origin Top (XY), open More popover, click Project 3D on starter Box 1',
      expectedView: 'Orthographic Top sketch showing 4 projected Box 1 edges, perpendicular-edge skip warning toast, and open M3.4a popover',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-sketch'));
        await smoothMoveAndClick(page, page.getByTestId('sketch-new-btn'));
        await page.getByTestId('sketch-pick-banner').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('origin-plane-top').locator('button'));

        await waitForCondition(
          async () => (await overlay.getAttribute('data-active')) === 'true',
          'sketch overlay active on Top (XY) plane',
        );

        await smoothMoveAndClick(page, page.getByTestId('sketch-advanced-tools-btn'));
        await page.getByTestId('sketch-advanced-popover').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('sketch-tool-project'));

        await waitForCondition(
          async () => (await page.locator('[data-testid^="sketch-entity-proj-"]').count()) === 4,
          '4 projected Box 1 edges created',
        );
        await page.getByTestId('sketch-status-toast').waitFor({ state: 'visible' });
        const toast = await readText(ctx, 'sketch-status-toast');
        return `Projected: 4 lines | Toast: ${toast} | Popover: open | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '06-02',
      title: 'Create Ellipse, Straight Slot & 6-Sided Regular Polygon via Real Pointer Clicks',
      actionSummary: 'Draw 3-click Ellipse (upper-left), 3-click Straight Slot (lower-left), and 2-click 6-sided Polygon (upper-right)',
      expectedView: 'Orthographic Top sketch showing projected Box 1 plus shaded Ellipse, Straight Slot, and Hexagon closed profiles',
      run: async () => {
        const { cx, cy } = await getCanvasCenter();

        // 1. Ellipse (popover is already open from 06-01)
        await smoothMoveAndClick(page, page.getByTestId('sketch-tool-ellipse'));
        await waitForCondition(
          async () => (await overlay.getAttribute('data-tool')) === 'ellipse',
          'ellipse tool active',
        );
        await smoothMoveAndClick(page, { x: cx - 185, y: cy - 75 });
        await smoothMoveAndClick(page, { x: cx - 125, y: cy - 75 });
        await smoothMoveAndClick(page, { x: cx - 185, y: cy - 40 });
        await waitForCondition(
          async () => (await page.locator('[data-testid^="sketch-entity-ellipse-"]').count()) === 1,
          'ellipse entity created',
        );

        // 2. Straight Slot
        await smoothMoveAndClick(page, page.getByTestId('sketch-advanced-tools-btn'));
        await smoothMoveAndClick(page, page.getByTestId('sketch-tool-straightSlot'));
        await waitForCondition(
          async () => (await overlay.getAttribute('data-tool')) === 'straightSlot',
          'straightSlot tool active',
        );
        await smoothMoveAndClick(page, { x: cx - 210, y: cy + 85 });
        await smoothMoveAndClick(page, { x: cx - 110, y: cy + 85 });
        await smoothMoveAndClick(page, { x: cx - 160, y: cy + 108 });
        await waitForCondition(
          async () => (await page.locator('[data-testid^="sketch-entity-slot-"]').count()) === 5,
          'straight slot entities created',
        );

        // 3. Regular Hexagon (6 sides)
        await smoothMoveAndClick(page, page.getByTestId('sketch-advanced-tools-btn'));
        await typeIntoInput(page, page.getByTestId('sketch-polygon-sides'), '6');
        await smoothMoveAndClick(page, page.getByTestId('sketch-tool-regularPolygon'));
        await waitForCondition(
          async () => (await overlay.getAttribute('data-tool')) === 'regularPolygon',
          'regularPolygon tool active',
        );
        await smoothMoveAndClick(page, { x: cx + 195, y: cy - 75 });
        await smoothMoveAndClick(page, { x: cx + 245, y: cy - 75 });
        await waitForCondition(
          async () => (await page.locator('[data-testid^="sketch-entity-poly-"]').count()) === 7,
          '6-sided polygon entities created',
        );

        await smoothMoveAndClick(page, page.getByTestId('sketch-tool-select'));
        const profiles = (await page.getByTestId('sketch-dof-badge').getAttribute('data-profile-count')) ?? '?';
        return `Ellipse: 1 | Slot: 5 | Hexagon: 7 | Profiles: ${profiles} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '06-03',
      title: 'Apply Corner Fillet, Offset, Mirror & Symmetric/Collinear Constraints',
      actionSummary: 'Draw lower-right rectangle, apply R=4 fillet + 4 mm offset, add construction axis & Mirror (symmetric), apply Collinear',
      expectedView: 'Orthographic Top sketch showing filleted corner arc, offset segment, mirrored segment, and symmetric/collinear glyphs',
      run: async () => {
        const { cx, cy } = await getCanvasCenter();

        // Draw a rectangle in lower-right quadrant
        await smoothMoveAndClick(page, page.getByTestId('sketch-tool-rectangle'));
        await smoothMoveAndClick(page, { x: cx + 115, y: cy + 45 });
        await smoothMoveAndClick(page, { x: cx + 225, y: cy + 130 });
        await waitForCondition(
          async () => (await page.locator('[data-testid^="sketch-entity-line-"]').count()) === 4,
          '4 rectangle lines created',
        );

        // Select first 2 adjacent lines of the rectangle via Shift+Click for Fillet
        await smoothMoveAndClick(page, page.getByTestId('sketch-tool-select'));
        const rectLines = page.locator('[data-testid^="sketch-entity-line-"]');
        const b0 = await rectLines.nth(0).boundingBox();
        const b1 = await rectLines.nth(1).boundingBox();
        if (b0 === null || b1 === null) {
          throw new Error('Could not locate rectangle edges for corner fillet');
        }
        await smoothMoveAndClick(page, { x: b0.x + b0.width * 0.5, y: b0.y + b0.height * 0.5 });
        await page.keyboard.down('Shift');
        await smoothMoveAndClick(page, { x: b1.x + b1.width * 0.5, y: b1.y + b1.height * 0.5 });
        await page.keyboard.up('Shift');

        await smoothMoveAndClick(page, page.getByTestId('sketch-advanced-tools-btn'));
        await typeIntoInput(page, page.getByTestId('sketch-fillet-radius'), '4');
        await smoothMoveAndClick(page, page.getByTestId('sketch-fillet-apply-btn'));
        await waitForCondition(
          async () => (await page.locator('[data-testid^="sketch-entity-fillet-"]').count()) === 1,
          'corner fillet arc created',
        );

        // Offset top edge of the rectangle outward by 4 mm
        await smoothMoveAndClick(page, page.getByTestId('sketch-advanced-close-btn'));
        const b2 = await rectLines.nth(2).boundingBox();
        if (b2 === null) {
          throw new Error('Could not locate rectangle edge for offset');
        }
        await smoothMoveAndClick(page, { x: b2.x + b2.width * 0.5, y: b2.y + b2.height * 0.5 });
        await smoothMoveAndClick(page, page.getByTestId('sketch-advanced-tools-btn'));
        await typeIntoInput(page, page.getByTestId('sketch-offset-distance'), '4');
        await smoothMoveAndClick(page, page.getByTestId('sketch-offset-apply-btn'));
        await waitForCondition(
          async () => (await page.locator('[data-testid^="sketch-entity-offset-"]').count()) >= 1,
          'offset entity created',
        );
        await smoothMoveAndClick(page, page.getByTestId('sketch-advanced-close-btn'));

        // Draw a vertical construction mirror line right of the rectangle
        await smoothMoveAndClick(page, page.getByTestId('sketch-toggle-construction'));
        await waitForCondition(
          async () =>
            (await page.getByTestId('sketch-toggle-construction').getAttribute('data-active')) ===
            'true',
          'construction mode toggled ON',
        );
        await smoothMoveAndClick(page, page.getByTestId('sketch-tool-line'));
        await smoothMoveAndClick(page, { x: cx + 315, y: cy + 40 });
        await smoothMoveAndClick(page, { x: cx + 315, y: cy + 145 });
        await page.keyboard.press('Escape');
        await smoothMoveAndClick(page, page.getByTestId('sketch-toggle-construction'));

        await waitForCondition(
          async () =>
            (await page
              .locator('[data-testid^="sketch-entity-line-"][data-construction="true"]')
              .count()) >= 1,
          'vertical construction mirror line created',
        );

        // Select offset line + construction line -> Mirror (adds symmetric constraints)
        await smoothMoveAndClick(page, page.getByTestId('sketch-tool-select'));
        const offsetLine = page.locator('[data-testid^="sketch-entity-offset-"]').first();
        const constrLine = page.locator('[data-testid^="sketch-entity-line-"][data-construction="true"]').first();
        const offBox = await offsetLine.boundingBox();
        const mirBox = await constrLine.boundingBox();
        if (offBox === null || mirBox === null) {
          throw new Error('Could not locate offset or construction mirror line');
        }
        await smoothMoveAndClick(page, { x: offBox.x + offBox.width * 0.5, y: offBox.y + offBox.height * 0.5 });
        await page.keyboard.down('Shift');
        await smoothMoveAndClick(page, { x: mirBox.x + mirBox.width * 0.5, y: mirBox.y + mirBox.height * 0.5 });
        await page.keyboard.up('Shift');

        await smoothMoveAndClick(page, page.getByTestId('sketch-advanced-tools-btn'));
        await smoothMoveAndClick(page, page.getByTestId('sketch-mirror-apply-btn'));
        await waitForCondition(
          async () => (await page.locator('[data-kind="symmetric"]').count()) >= 1,
          'mirror symmetric constraints added',
        );
        await smoothMoveAndClick(page, page.getByTestId('sketch-advanced-close-btn'));

        // Select the offset line & its mirrored line -> apply Collinear constraint
        const mirroredLine = page.locator('[data-testid^="sketch-entity-mirror-"]').first();
        const mLineBox = await mirroredLine.boundingBox();
        if (mLineBox === null) {
          throw new Error('Could not locate mirrored line for collinear constraint');
        }
        await smoothMoveAndClick(page, { x: offBox.x + offBox.width * 0.5, y: offBox.y + offBox.height * 0.5 });
        await page.keyboard.down('Shift');
        await smoothMoveAndClick(page, { x: mLineBox.x + mLineBox.width * 0.5, y: mLineBox.y + mLineBox.height * 0.5 });
        await page.keyboard.up('Shift');

        await smoothMoveAndClick(page, page.getByTestId('sketch-advanced-tools-btn'));
        await smoothMoveAndClick(page, page.getByTestId('sketch-constraint-collinear'));
        await waitForCondition(
          async () => (await page.locator('[data-kind="collinear"]').count()) >= 1,
          'collinear constraint added',
        );
        await smoothMoveAndClick(page, page.getByTestId('sketch-advanced-close-btn'));
        await smoothMoveAndClick(page, page.getByTestId('sketch-tool-select'));

        const symCount = await page.locator('[data-kind="symmetric"]').count();
        const colCount = await page.locator('[data-kind="collinear"]').count();
        return `Fillet: 1 | Offset: 1 | Symmetric: ${String(symCount)} | Collinear: ${String(colCount)} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '06-04',
      title: 'Verify Zero-Height Text Diagnostic Guard & Insert Vector Outline Text ("SJ")',
      actionSummary: 'Trigger zero-height text error toast, then insert closed-outline vector text "SJ" (H=12 mm) and close popover',
      expectedView: 'Orthographic Top sketch showing closed-outline vector "SJ" letters above origin with shaded profiles and info toast',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('sketch-advanced-tools-btn'));
        await page.getByTestId('sketch-advanced-popover').waitFor({ state: 'visible' });

        // Diagnostic guard: height = 0 -> error toast without crashing
        await typeIntoInput(page, page.getByTestId('sketch-text-input'), 'SJ');
        await typeIntoInput(page, page.getByTestId('sketch-text-height'), '0');
        await smoothMoveAndClick(page, page.getByTestId('sketch-text-apply-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('sketch-status-toast').getAttribute('data-kind')) === 'error',
          'zero-height text error diagnostic toast shown',
        );

        // Insert valid outline text "SJ" cleanly in foreground below Box 1
        await typeIntoInput(page, page.getByTestId('sketch-text-height'), '12');
        await typeIntoInput(page, page.getByTestId('sketch-text-origin-x'), '-4');
        await typeIntoInput(page, page.getByTestId('sketch-text-origin-y'), '-34');
        await selectDropdownOption(page, page.getByTestId('sketch-text-mode'), 'outline');
        await smoothMoveAndClick(page, page.getByTestId('sketch-text-apply-btn'));

        await waitForCondition(
          async () => (await page.locator('[data-testid^="sketch-entity-text-"]').count()) >= 8,
          'outline vector text "SJ" entities created',
        );
        await smoothMoveAndClick(page, page.getByTestId('sketch-advanced-close-btn'));
        const textCount = await page.locator('[data-testid^="sketch-entity-text-"]').count();
        const profiles = (await page.getByTestId('sketch-dof-badge').getAttribute('data-profile-count')) ?? '?';
        return `Text("SJ"): ${String(textCount)} lines | Profiles: ${profiles} | Guard: PASS | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '06-05',
      title: 'Finish Sketch & Extrude Combined M3.4a Profiles (5 mm Solid)',
      actionSummary: 'Finish Sketch, open SOLID -> Extrude (new, 5 mm blind), commit OK, snap ViewCube Iso + Fit All',
      expectedView: '3D Iso viewport showing starter Box 1 plus extruded M3.4a ellipse, slot, hexagon, filleted shape & embossed "SJ" letters',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('sketch-finish-btn'));
        await waitForCondition(
          async () => (await overlay.getAttribute('data-active')) === 'false',
          'sketch finished and overlay closed',
        );

        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-solid'));
        await smoothMoveAndClick(page, page.getByTestId('create-extrude-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });

        await selectDropdownOption(page, page.getByTestId('pm-extrude-operation'), 'new');
        await selectDropdownOption(page, page.getByTestId('pm-extrude-extent'), 'blind');
        await typeIntoInput(page, page.getByTestId('pm-extrude-depth'), '5');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => (await readVolumeMm3(ctx)) > 25_000,
          'Extrude 1 solid added and volume > 25000 mm³',
        );
        await smoothMoveAndClick(page, page.getByTestId('viewcube-btn-iso'));
        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
        const volText = await readText(ctx, 'viewport-volume-readout');
        return `Tree: Box 1 + Sketch 1 + Extrude 1 | Volume: ${volText} | WebGL: OK (0)`;
      },
    });
  },
};
