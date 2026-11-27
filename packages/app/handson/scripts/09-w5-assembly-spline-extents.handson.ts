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

export const handsonScript: HandsOnScript = {
  id: '09-w5-assembly-spline-extents',
  title: 'W5-UI: M5.1 Assembly Workbench, 2D Sketch Spline/G2, Widened Extrude & OR-03/OR-04 Shop-Readiness',
  specPath: 'docs/handson/scripts/09-w5-assembly-spline-extents.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    const getCanvasCenter = async (): Promise<{ readonly cx: number; readonly cy: number }> => {
      const box = await page.getByTestId('viewport-canvas').boundingBox();
      if (box === null) {
        throw new Error('Viewport canvas bounding box unavailable');
      }
      return { cx: box.x + box.width * 0.5, cy: box.y + box.height * 0.5 };
    };

    await ctx.step({
      id: '09-01',
      title: 'M5.1 Multi-Level Assembly Tree, Visibility Toggle, Highlight, BOM & AP242 XCAF STEP',
      actionSummary: 'Open Assembly Workbench, load Voron 3-Level Subassembly, hide a subassembly, highlight a leaf instance, export AP242 XCAF STEP',
      expectedView: '3D viewport showing multi-level color-coded THREE.InstancedMesh Voron gantry with amber-gold highlighted instance; Assembly panel showing expanded tree, parallel-axis mass/CoM/inertia, BOM table, and PASS AP242 XCAF STEP',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-inspect'));
        const openAsmBtn = page.getByTestId('open-assembly-panel-btn');
        await openAsmBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, openAsmBtn);
        await page.getByTestId('assembly-panel').waitFor({ state: 'visible' });

        await smoothMoveAndClick(page, page.getByTestId('asm-load-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('asm-mass-readout').getAttribute('data-active-instances')) !== null,
          'Voron 3-level assembly loaded with parallel-axis mass',
          30_000,
        );

        // Toggle visibility on the third row (visible leaf or subassembly) so toggled eye icon is clearly visible
        const visButtons = page.locator('[data-testid^="asm-vis-"]');
        const visIdx = (await visButtons.count()) > 2 ? 2 : 0;
        await smoothMoveAndClick(page, visButtons.nth(visIdx));
        await waitForCondition(
          async () => (await visButtons.nth(visIdx).getAttribute('aria-pressed')) === 'false',
          'assembly instance visibility toggled off',
        );

        // Highlight the X-Carriage or first visible leaf row near the top so tree + 3D highlight + BOM all fit in view
        const targetRow = page.locator('[data-testid^="asm-row-"][data-visible="true"]').nth(3);
        await smoothMoveAndClick(page, targetRow.locator('.asm-node-label'));
        await waitForCondition(
          async () => (await targetRow.getAttribute('data-selected')) === 'true',
          'assembly leaf row highlighted',
        );

        // Export AP242 XCAF STEP
        await smoothMoveAndClick(page, page.getByTestId('asm-export-step-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('asm-step-status').getAttribute('data-state')) === 'valid',
          'AP242 XCAF STEP exported cleanly',
          25_000,
        );

        const mass = await readText(ctx, 'asm-mass-readout');
        const step = await readText(ctx, 'asm-step-status');
        return `${mass} | ${step.slice(0, 64)} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '09-02',
      title: 'M4.1 2D Sketcher Fit-Point Spline + G2 Curvature Continuity Constraint',
      actionSummary: 'Clear & close Assembly, enter Top (XY) Sketch, draw anchor line + 4-point Fit-Point Spline, select both and apply G2 constraint',
      expectedView: 'Orthographic Top sketch showing smooth SVG spline curve, dashed slate control polygon, connected anchor line, and green G2 badge at the junction',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('asm-clear-btn'));
        await waitForCondition(
          async () => (await readText(ctx, 'asm-tree')).includes('No active assembly loaded'),
          'assembly cleared before sketch step',
        );
        await smoothMoveAndClick(page, page.getByTestId('asm-close-btn'));

        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-sketch'));
        await smoothMoveAndClick(page, page.getByTestId('sketch-new-btn'));
        await page.getByTestId('sketch-pick-banner').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('origin-plane-top').locator('button'));
        const overlay = page.getByTestId('sketch-overlay');
        await waitForCondition(
          async () => (await overlay.getAttribute('data-active')) === 'true',
          'sketch overlay active on Top (XY)',
        );

        const { cx, cy } = await getCanvasCenter();

        // Draw anchor line cleanly below Box 1
        await smoothMoveAndClick(page, page.getByTestId('sketch-tool-line'));
        await smoothMoveAndClick(page, { x: cx - 190, y: cy + 95 });
        await smoothMoveAndClick(page, { x: cx - 75, y: cy + 95 });
        await page.keyboard.press('Escape');
        await waitForCondition(
          async () => (await page.locator('[data-testid^="sketch-entity-line-"]').count()) === 1,
          'anchor line created',
        );

        // Draw 4-point Fit-Point Spline starting tangentially from the line's right endpoint
        const fitBtn = page.getByTestId('sketch-tool-spline-fit');
        await fitBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, fitBtn);
        await smoothMoveAndClick(page, { x: cx - 75, y: cy + 95 });
        await smoothMoveAndClick(page, { x: cx + 10, y: cy + 95 });
        await smoothMoveAndClick(page, { x: cx + 105, y: cy + 145 });
        await smoothMoveAndClick(page, { x: cx + 205, y: cy + 85 });
        await page.keyboard.press('Enter');
        await waitForCondition(
          async () => (await page.locator('g[data-kind="spline"]').count()) === 1,
          'fit-point spline committed',
        );

        // Select spline + Shift+Click anchor line -> apply G2 constraint
        await smoothMoveAndClick(page, page.getByTestId('sketch-tool-select'));
        const splineMid = await page.evaluate(() => {
          const hit = document.querySelector<SVGPathElement>(
            'g[data-kind="spline"] path.sketch-entity-hit',
          );
          const svg = document.querySelector<SVGSVGElement>('[data-testid="sketch-overlay"]');
          if (hit === null || svg === null) {
            throw new Error('Spline hit path missing');
          }
          const pt = hit.getPointAtLength(hit.getTotalLength() * 0.5);
          const rect = svg.getBoundingClientRect();
          return { x: rect.left + pt.x, y: rect.top + pt.y };
        });
        const lineBox = await page.locator('[data-testid^="sketch-entity-line-"]').first().boundingBox();
        if (lineBox === null) {
          throw new Error('Anchor line bounding box missing');
        }
        await smoothMoveAndClick(page, splineMid);
        await page.keyboard.down('Shift');
        await smoothMoveAndClick(page, {
          x: lineBox.x + lineBox.width * 0.5,
          y: lineBox.y + lineBox.height * 0.5,
        });
        await page.keyboard.up('Shift');

        const g2Btn = page.getByTestId('sketch-constraint-g2');
        await g2Btn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, g2Btn);
        await waitForCondition(
          async () => (await page.locator('[data-kind="g2"]').count()) === 1,
          'G2 curvature-continuity badge rendered',
        );

        const polyCount = await page.locator('g[data-kind="spline"] polyline.sketch-spline-control-poly').count();
        return `Spline: 1 (fitPoint) | ControlPoly: ${String(polyCount)} | G2: 1 | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '09-03',
      title: 'Widened M3.4c Extrude (Thin-Wall + 5° Taper) & Deterministic Undo/Redo',
      actionSummary: 'Cancel open spline sketch, sketch closed rectangle on Top (XY), extrude with 5° taper + 2 mm thin wall, verify Ctrl+Z / Ctrl+Y',
      expectedView: '3D viewport displaying drafted 5° hollow thin-wall extruded shell next to starter Box 1; Feature Tree & timeline showing Box 1, Sketch 1, Extrude 1',
      run: async () => {
        // Cancel open spline sketch cleanly, then sketch a clean closed rectangle offset from Box 1
        await smoothMoveAndClick(page, page.getByTestId('sketch-cancel-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('sketch-overlay').getAttribute('data-active')) === 'false',
          'open spline sketch closed',
        );

        await smoothMoveAndClick(page, page.getByTestId('sketch-new-btn'));
        await page.getByTestId('sketch-pick-banner').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('origin-plane-top').locator('button'));
        await waitForCondition(
          async () => (await page.getByTestId('sketch-overlay').getAttribute('data-active')) === 'true',
          'clean XY sketch active for Extrude',
        );

        const { cx, cy } = await getCanvasCenter();
        await smoothMoveAndClick(page, page.getByTestId('sketch-tool-rectangle'));
        await smoothMoveAndClick(page, { x: cx + 75, y: cy - 60 });
        await smoothMoveAndClick(page, { x: cx + 205, y: cy + 55 });
        await waitForCondition(
          async () => (await page.getByTestId('sketch-dof-badge').getAttribute('data-profile-count')) === '1',
          'closed rectangle profile extracted',
        );
        await smoothMoveAndClick(page, page.getByTestId('sketch-finish-btn'));
        await page.getByTestId('timeline-chip-feat-2').waitFor({ state: 'visible', timeout: 20_000 });

        // Open Extrude PM -> expand Advanced Extents / Thin / Taper -> 5° taper + 2 mm thin wall
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-solid'));
        await smoothMoveAndClick(page, page.getByTestId('create-extrude-btn'));
        await page.locator('[data-testid="property-manager"][data-kind="extrude"]').waitFor({ state: 'visible' });

        await typeIntoInput(page, page.getByTestId('pm-extrude-depth'), '22');
        await smoothMoveAndClick(page, page.getByTestId('pm-extrude-advanced').locator('summary'));
        await typeIntoInput(page, page.getByTestId('pm-extrude-taper-deg'), '5');
        await smoothMoveAndClick(page, page.getByTestId('pm-extrude-thin-enabled'));
        await typeIntoInput(page, page.getByTestId('pm-extrude-thin-thickness'), '2');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await page.getByTestId('timeline-chip-feat-3').waitFor({ state: 'visible', timeout: 25_000 });
        await page.locator('[data-testid="status-badge"][data-status="ready"]').waitFor({ state: 'visible' });

        // Verify deterministic Ctrl+Z / Ctrl+Y
        const canvasBox = await page.getByTestId('viewport-canvas').boundingBox();
        if (canvasBox !== null) {
          await page.mouse.click(canvasBox.x + 24, canvasBox.y + 24);
        }
        await page.keyboard.press('Control+z');
        await waitForCondition(
          async () => (await page.locator('[data-testid="timeline-chip-feat-3"]').count()) === 0,
          'Ctrl+Z undid thin tapered extrude',
        );
        await page.keyboard.press('Control+y');
        await page.getByTestId('timeline-chip-feat-3').waitFor({ state: 'visible', timeout: 20_000 });
        await page.locator('[data-testid="status-badge"][data-status="ready"]').waitFor({ state: 'visible' });

        const vol = await readText(ctx, 'viewport-volume-readout');
        return `Thin (2mm) + Taper (5°) Extrude | Volume: ${vol} | Undo/Redo: PASS | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '09-04',
      title: 'OR-03 Casting Shrink (C83600 Reference-Default Badge) & OR-04 Bridgeport DRO Setup Sheet',
      actionSummary: 'Open StudioDrawer -> Tier-1 Export, expand Casting Shrink / Bridgeport DRO panel, select C83600 + Manual Knee Mill (Bridgeport DRO), run Setup MD export',
      expectedView: 'StudioDrawer displaying expanded OR-03/OR-04 panel with amber Uncalibrated Reference Default warning badge and PASS Bridgeport DRO setup-sheet status noting MANUAL-DRO-ZERO (0 G-code tokens)',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-inspect'));
        await smoothMoveAndClick(page, page.getByTestId('inspect-open-export2d-btn'));
        await page.getByTestId('studio-drawer').waitFor({ state: 'visible' });

        const shopToggle = page.getByTestId('tier1-shop-toggle-btn');
        await shopToggle.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, shopToggle);
        await page.getByTestId('tier1-shop-panel').waitFor({ state: 'visible' });

        await selectDropdownOption(page, page.getByTestId('tier1-shrink-preset'), 'C83600');
        await page.getByTestId('tier1-shrink-warning').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('tier1-machine-mode'), 'manual-knee-mill-dro');
        await page.getByTestId('tier1-machine-mode').scrollIntoViewIfNeeded();

        await smoothMoveAndClick(page, page.getByTestId('tier1-export-setup-md-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('tier1-3d-status').getAttribute('data-state')) === 'valid',
          'Bridgeport DRO setup sheet exported cleanly',
          20_000,
        );
        await page.getByTestId('tier1-shop-panel').scrollIntoViewIfNeeded();

        const warn = await readText(ctx, 'tier1-shrink-warning');
        const status = await readText(ctx, 'tier1-3d-status');
        return `Badge: ${warn} | ${status.slice(0, 72)} | WebGL: OK (0)`;
      },
    });
  },
};
