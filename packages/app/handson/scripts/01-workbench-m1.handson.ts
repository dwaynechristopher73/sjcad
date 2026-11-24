import {
  selectDropdownOption,
  smoothDrag,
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
  id: '01-workbench-m1',
  title: 'M1 Workbench, Primitives, ViewCube, Undo/Redo, Units & STEP',
  specPath: 'docs/handson/scripts/01-workbench-m1.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;
    const expectedWithCyl = (60_000 + Math.PI * 12 * 12 * 45).toFixed(2); // 80357.52
    const expectedInches = ((60_000 + Math.PI * 12 * 12 * 45) / (25.4 ** 3)).toFixed(4); // 4.9037

    await ctx.step({
      id: '01-01',
      title: 'Workbench Ready State (Starter Box 1)',
      actionSummary: 'Load SJ Cad and await WASM Worker ready state',
      expectedView: 'Dark workbench with SOLID ribbon, Feature Tree (Origin + Box 1), Timeline, Iso ViewCube, and shaded starter Box 1',
      run: async () => {
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')) === '24000.00 mm³',
          'initial Box 1 volume 24000.00 mm³',
        );
        const treeText = await readText(ctx, 'tree-feature-feat-1');
        if (!treeText.includes('Box 1')) {
          throw new Error(`Expected Box 1 in feature tree, got "${treeText}"`);
        }
        return 'Status: ready | Tree: Box 1 | Volume: 24000.00 mm³ | WebGL: OK (0)';
      },
    });

    await ctx.step({
      id: '01-02',
      title: 'Create 50×40×30 mm Box via Ribbon + PropertyManager',
      actionSummary: 'Delete starter Box 1, open SOLID -> Box, type 50/40/30 via keyboard, commit OK, Fit All',
      expectedView: 'Single shaded 50×40×30 mm Box 2 framed in 3D Iso viewport with Feature Tree & Timeline showing Box 2',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('tree-feature-delete-feat-1'));
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')) === '0.00 mm³',
          'starter Box 1 deleted (0.00 mm³)',
        );

        await smoothMoveAndClick(page, page.getByTestId('create-box-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });
        await typeIntoInput(page, page.getByTestId('pm-input-width'), '50');
        await typeIntoInput(page, page.getByTestId('pm-input-depth'), '40');
        await typeIntoInput(page, page.getByTestId('pm-input-height'), '30');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')) === '60000.00 mm³',
          'Box 2 volume 60000.00 mm³',
        );
        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
        return 'Tree: Box 2 | Volume: 60000.00 mm³ | WebGL: OK (0)';
      },
    });

    await ctx.step({
      id: '01-03',
      title: 'Create Cylinder (R=12 mm, H=45 mm) via PropertyManager',
      actionSummary: 'Open SOLID -> Cylinder, type radius 12 & height 45 via keyboard, commit OK, Fit All',
      expectedView: 'Shaded Box 2 and taller Cylinder 1 framed in Iso view; Feature Tree & Timeline list 2 features',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('create-cylinder-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });
        await typeIntoInput(page, page.getByTestId('pm-input-radius'), '12');
        await typeIntoInput(page, page.getByTestId('pm-input-height'), '45');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')) === `${expectedWithCyl} mm³`,
          `Box 2 + Cylinder 1 volume ${expectedWithCyl} mm³`,
        );
        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
        return `Tree: Box 2 + Cylinder 1 | Volume: ${expectedWithCyl} mm³ | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '01-04',
      title: 'Pointer Orbit Drag & ViewCube Front Snap',
      actionSummary: 'Drag pointer across 3D viewport to orbit camera, then click ViewCube Front + Fit All',
      expectedView: 'Orthographic Front elevation showing Box 2 with Cylinder 1 rising above it; ViewCube set to Front',
      run: async () => {
        const orientation = page.getByTestId('viewcube-orientation');
        const startAzimuth = (await orientation.getAttribute('data-azimuth')) ?? '';
        const canvasBox = await page.getByTestId('viewport-canvas').boundingBox();
        if (canvasBox === null) {
          throw new Error('Viewport canvas bounding box unavailable');
        }
        const cx = canvasBox.x + canvasBox.width * 0.5;
        const cy = canvasBox.y + canvasBox.height * 0.5;
        await smoothDrag(page, { x: cx, y: cy }, { x: cx + 130, y: cy - 45 });

        await waitForCondition(
          async () => ((await orientation.getAttribute('data-azimuth')) ?? '') !== startAzimuth,
          'camera azimuth update after real pointer orbit drag',
        );

        await smoothMoveAndClick(page, page.getByTestId('viewcube-btn-front'));
        await waitForCondition(
          async () => (await orientation.getAttribute('data-preset')) === 'front',
          'ViewCube Front preset',
        );
        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
        return `Orbit verified | ViewCube: front | Volume: ${expectedWithCyl} mm³ | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '01-05',
      title: 'Undo/Redo (Ctrl+Z / Ctrl+Y) & Display Unit Toggle (mm -> in)',
      actionSummary: 'Press Ctrl+Z to remove Cylinder, Ctrl+Y to restore, ViewCube Iso, switch display units mm -> in',
      expectedView: 'Restored Box 2 + Cylinder 1 in Iso view with imperial cubic-inch volume readout (4.9037 in³)',
      run: async () => {
        await page.keyboard.press('Control+z');
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')) === '60000.00 mm³',
          'Undo removes Cylinder 1 -> 60000.00 mm³',
        );

        await page.keyboard.press('Control+y');
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')) === `${expectedWithCyl} mm³`,
          `Redo restores Cylinder 1 -> ${expectedWithCyl} mm³`,
        );

        await smoothMoveAndClick(page, page.getByTestId('viewcube-btn-iso'));
        await waitForCondition(
          async () => (await page.getByTestId('viewcube-orientation').getAttribute('data-preset')) === 'iso',
          'ViewCube Iso preset',
        );
        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));

        await selectDropdownOption(page, page.getByTestId('display-unit-select'), 'in');
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')) === `${expectedInches} in³`,
          `display unit switched to in (${expectedInches} in³)`,
        );
        return `Undo/Redo verified | Units: in | Volume: ${expectedInches} in³ | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '01-06',
      title: 'Restore mm Units & Trigger ISO-10303-21 STEP Export',
      actionSummary: 'Switch units back to mm, open EXPORT ribbon tab, click Export STEP',
      expectedView: 'EXPORT ribbon tab active displaying ISO-10303-21 valid STEP badge and metric volume 80357.52 mm³',
      run: async () => {
        await selectDropdownOption(page, page.getByTestId('display-unit-select'), 'mm');
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')) === `${expectedWithCyl} mm³`,
          `display unit restored to mm (${expectedWithCyl} mm³)`,
        );

        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-export'));
        await smoothMoveAndClick(page, page.getByTestId('export-step-btn'));

        const stepStatus = page.getByTestId('step-status');
        await waitForCondition(
          async () => (await stepStatus.getAttribute('data-step-valid')) === 'true',
          'STEP export data-step-valid="true"',
          20_000,
        );
        const statusText = await readText(ctx, 'step-status');
        if (!statusText.includes('ISO-10303-21 valid')) {
          throw new Error(`Expected ISO-10303-21 valid badge, got "${statusText}"`);
        }
        return `Units: mm | Volume: ${expectedWithCyl} mm³ | STEP: ${statusText} | WebGL: OK (0)`;
      },
    });
  },
};
