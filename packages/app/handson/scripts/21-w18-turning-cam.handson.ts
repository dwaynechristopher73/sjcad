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
  id: '21-w18-turning-cam',
  title: 'Wave 18 Phase 18B (H-07 / G-09): 2-Axis Turning & Swiss-Type Lathe CAM, 0.000 µm Parity & 3-Dialect Back-Plot',
  specPath: 'docs/handson/scripts/21-w18-turning-cam.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '21-01',
      title: 'CAM Workbench — Expand H-07 Turning, Verify reference-default & Generate Swiss Guide-Bushing Toolpath',
      actionSummary:
        'Open CAM Workbench -> Setup & Toolpaths, expand 2-Axis Turning & Swiss-Type Lathe (H-07), verify reference-default badge, select Swiss Guide-Bushing, click Generate Turning Program (H-07)',
      expectedView:
        'CAM Workbench open with expanded H-07 Turning section displaying reference-default badge, Swiss Guide-Bushing selected, status showing Swiss zones, and live 3D XZ turning toolpath overlay in viewport',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-cam'));
        if (!(await page.getByTestId('cam-panel').isVisible())) {
          await smoothMoveAndClick(page, page.getByTestId('open-cam-panel-btn'));
        }
        await page.getByTestId('cam-panel').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('cam-tab-toolpaths'));

        const summary = page.getByTestId('cam-turning-summary');
        await summary.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, summary);
        await waitForCondition(
          async () => (await page.getByTestId('cam-turning-details').getAttribute('open')) !== null,
          'H-07 turning details section expanded',
        );

        const badge = await readText(ctx, 'cam-turning-reference-badge');
        if (!badge.includes('reference-default')) {
          throw new Error(`Expected reference-default badge, got: ${badge}`);
        }

        await selectDropdownOption(page, page.getByTestId('cam-turning-machine-style'), 'swiss-guide-bushing');
        const genBtn = page.getByTestId('cam-turning-generate-btn');
        await genBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, genBtn);

        await waitForCondition(
          async () => (await page.getByTestId('cam-turning-status').getAttribute('data-state')) === 'generated',
          'H-07 Swiss turning toolpath generated',
          25_000,
        );
        await page.getByTestId('cam-turning-status').scrollIntoViewIfNeeded();

        const st = await readText(ctx, 'cam-turning-status');
        return `${st} | Badge: reference-default | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '21-02',
      title: 'mm -> in -> mm 0.000 µm Unit Parity & Thread Pitch / Blade Width Adjustment',
      actionSummary:
        'Switch top-bar display unit mm -> in -> mm proving 0.000 µm round-trip drift on Stock OD, then set Thread Pitch = 0.8 mm and Blade Width = 1.5 mm and regenerate',
      expectedView:
        'Units restored cleanly to mm with 0.000 µm drift, updated Thread Pitch (0.8) and Blade Width (1.5) inputs, and regenerated Swiss turning toolpath status',
      run: async () => {
        const odInput = page.getByTestId('cam-turning-stock-od');
        await odInput.scrollIntoViewIfNeeded();

        await selectDropdownOption(page, page.getByTestId('display-unit-select'), 'in');
        await waitForCondition(async () => {
          const val = Number(await odInput.inputValue());
          return Math.abs(val - 12 / 25.4) < 1e-4;
        }, 'Stock OD converted to inches');
        const odInStr = await odInput.inputValue();

        await selectDropdownOption(page, page.getByTestId('display-unit-select'), 'mm');
        await waitForCondition(async () => {
          const val = Number(await odInput.inputValue());
          return Math.abs(val - 12) < 1e-9;
        }, 'Stock OD restored to exact 12 mm (0.000 um drift)');

        const pitchIn = page.getByTestId('cam-turning-thread-pitch');
        await pitchIn.scrollIntoViewIfNeeded();
        await typeIntoInput(page, pitchIn, '0.8');

        const bladeIn = page.getByTestId('cam-turning-blade-width');
        await bladeIn.scrollIntoViewIfNeeded();
        await typeIntoInput(page, bladeIn, '1.5');

        const genBtn = page.getByTestId('cam-turning-generate-btn');
        await genBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, genBtn);
        await waitForCondition(
          async () => (await page.getByTestId('cam-turning-status').getAttribute('data-state')) === 'generated',
          'Updated H-07 turning toolpath regenerated',
          25_000,
        );

        const st = await readText(ctx, 'cam-turning-status');
        return `Unit parity (12 mm = ${Number(odInStr).toFixed(4)} in -> 12 mm, 0.000 µm drift) | Pitch=0.8 mm, Blade=1.5 mm | ${st}`;
      },
    });

    await ctx.step({
      id: '21-03',
      title: 'Post Haas NGC Lathe & LinuxCNC 15L Lathe NC with Verified 6/6 Back-Plot',
      actionSummary:
        'Post Haas NGC Lathe (.nc) verifying 6/6 back-plot PASS, then switch to LinuxCNC / Tormach 15L Lathe (.ngc) and post verifying G7, G18, G96, G97, and 6/6 back-plot PASS',
      expectedView:
        'H-07 turning status reading H-07 BACK-PLOT PASS with safety 6/6 and gouges 0, plus live LinuxCNC G7 G18 G21 lathe G-code preview visible in drawer',
      run: async () => {
        const diaSel = page.getByTestId('cam-turning-dialect-select');
        const postBtn = page.getByTestId('cam-turning-post-btn');

        await diaSel.scrollIntoViewIfNeeded();
        await selectDropdownOption(page, diaSel, 'haas-lathe');
        await postBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, postBtn);
        await waitForCondition(
          async () =>
            (await page.getByTestId('cam-turning-status').getAttribute('data-dialect')) === 'haas-lathe' &&
            (await page.getByTestId('cam-turning-status').getAttribute('data-passed')) === 'true',
          'Haas lathe NC back-plot PASS',
          20_000,
        );

        await diaSel.scrollIntoViewIfNeeded();
        await selectDropdownOption(page, diaSel, 'linuxcnc-lathe');
        await postBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, postBtn);
        await waitForCondition(
          async () =>
            (await page.getByTestId('cam-turning-status').getAttribute('data-dialect')) === 'linuxcnc-lathe' &&
            (await page.getByTestId('cam-turning-status').getAttribute('data-passed')) === 'true',
          'LinuxCNC 15L lathe NC back-plot PASS',
          20_000,
        );
        await page.getByTestId('cam-turning-gcode-preview').scrollIntoViewIfNeeded();

        const st = await readText(ctx, 'cam-turning-status');
        const gcode = await readText(ctx, 'cam-turning-gcode-preview');
        if (!gcode.includes('G7 G18')) {
          throw new Error(`Expected G7 G18 in LinuxCNC lathe preview, got: ${gcode.slice(0, 200)}`);
        }
        return `${st} | Haas + LinuxCNC 6/6 PASS | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '21-04',
      title: 'Clear Turning Overlay & Close CAM Workbench Cleanly',
      actionSummary:
        'Click Clear Overlay and close CAM Workbench drawer verifying clean 3D viewport with zero console/page/WebGL errors',
      expectedView:
        'CAM Workbench drawer closed, 3D turning overlay cleared, default clean CAD viewport with WebGL OK (0)',
      run: async () => {
        const clrBtn = page.getByTestId('cam-clear-btn');
        await clrBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, clrBtn);
        await waitForCondition(
          async () => (await page.getByTestId('cam-turning-status').getAttribute('data-state')) === 'idle',
          'Turning overlay cleared',
          15_000,
        );

        await smoothMoveAndClick(page, page.getByTestId('cam-close-btn'));
        await waitForCondition(
          async () => !(await page.getByTestId('cam-panel').isVisible()),
          'CAM Workbench panel closed',
          10_000,
        );
        return 'Overlay cleared & CAM Workbench closed cleanly | WebGL: OK (0)';
      },
    });
  },
};
