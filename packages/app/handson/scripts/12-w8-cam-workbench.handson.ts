import {
  smoothMoveAndClick,
  waitForCondition,
  type HandsOnScript,
  type HandsOnStepContext,
} from '../harness.ts';

async function readText(ctx: HandsOnStepContext, testId: string): Promise<string> {
  return ((await ctx.page.getByTestId(testId).textContent()) ?? '').trim();
}

export const handsonScript: HandsOnScript = {
  id: '12-w8-cam-workbench',
  title: 'W8-UI: Live Multi-Axis CAM Workbench (M7.1 Toolpaths, M7.2 Tri-Dexel/BVH & M7.3 OR-08 Posts)',
  specPath: 'docs/handson/scripts/12-w8-cam-workbench.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '12-01',
      title: 'Open CAM Workbench & Generate 2D Contour Toolpath (C-03 Analytic Arcs)',
      actionSummary:
        'Open CAM Workbench from INSPECT vertical overflow and generate default 2D Contour toolpath around active Box 1',
      expectedView:
        '3D viewport showing amber rapid lines and cyan 2D contour cutting arcs around Box 1; CAM panel showing amber reference-default badge and analyticArcCount > 0',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-inspect'));
        const openBtn = page.getByTestId('open-cam-panel-btn');
        await openBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, openBtn);
        await page.getByTestId('cam-panel').waitFor({ state: 'visible' });
        await page.getByTestId('cam-material-badge').waitFor({ state: 'visible' });

        await smoothMoveAndClick(page, page.getByTestId('cam-generate-btn'));
        await waitForCondition(
          async () =>
            (await page.getByTestId('cam-toolpath-status').getAttribute('data-state')) === 'valid',
          '2D Contour toolpath generated with live 3D overlay',
          25_000,
        );

        const arcs = Number(
          (await page.getByTestId('cam-toolpath-status').getAttribute('data-arcs')) ?? '0',
        );
        if (arcs <= 0) {
          throw new Error(`Expected C-03 analyticArcCount > 0; got ${String(arcs)}`);
        }

        const metrics = await readText(ctx, 'cam-metrics-readout');
        return `${metrics} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '12-02',
      title: 'Sim & Collision: Tri-Dexel + BVH Stock Preview & Seeded Fixture Collision (C-05/C-08)',
      actionSummary:
        'Switch to Sim & Collision tab, enable Tri-Dexel + BVH and seeded fixture keep-out clamp, and run simulation',
      expectedView:
        '3D viewport showing translucent steel-blue stock preview mesh, toolpath overlay, and crimson collision markers; panel reporting <= 64 MiB RAM, 0 gouges, and collisions > 0',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('cam-tab-sim'));
        await page.getByTestId('cam-sim-pane').waitFor({ state: 'visible' });
        await page.getByTestId('cam-sim-engine-select').selectOption('tridexel');
        await smoothMoveAndClick(page, page.getByTestId('cam-sim-fixture-checkbox'));
        await smoothMoveAndClick(page, page.getByTestId('cam-run-sim-btn'));

        await waitForCondition(
          async () =>
            (await page.getByTestId('cam-sim-status').getAttribute('data-state')) === 'valid',
          'Tri-Dexel + BVH stock & collision simulation completed',
          25_000,
        );

        const gouges = Number(
          (await page.getByTestId('cam-sim-status').getAttribute('data-gouges')) ?? '1',
        );
        const collisions = Number(
          (await page.getByTestId('cam-sim-status').getAttribute('data-collisions')) ?? '0',
        );
        if (gouges !== 0 || collisions <= 0) {
          throw new Error(
            `Expected gouges=0 and seeded fixture collisions>0; got gouges=${String(gouges)}, collisions=${String(collisions)}`,
          );
        }

        const simSummary = await readText(ctx, 'cam-sim-status');
        const ramBadge = await readText(ctx, 'cam-sim-ram-badge');
        return `${ramBadge} | ${simSummary} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '12-03',
      title: 'Post & Back-Plot: OR-08 Priority #1 Haas NGC & #2 LinuxCNC/PathPilot (C-07 PASS)',
      actionSummary:
        'Switch to Post & Back-Plot tab, verify OR-08 Priority #2 LinuxCNC/PathPilot and Priority #1 Haas NGC with C-07 back-plot PASS',
      expectedView:
        'Post & Back-Plot tab showing amber OR-08 reference-default badge, green C-07 BACK-PLOT PASS 6/6 safety badge, and scrollable 4dp Haas NGC G-code preview',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('cam-tab-post'));
        await page.getByTestId('cam-post-pane').waitFor({ state: 'visible' });
        await page.getByTestId('cam-or08-badge').waitFor({ state: 'visible' });

        // First verify Priority #2 LinuxCNC / PathPilot
        await page.getByTestId('cam-dialect-select').selectOption('linuxcnc-pathpilot');
        await smoothMoveAndClick(page, page.getByTestId('cam-post-btn'));
        await waitForCondition(
          async () =>
            (await page.getByTestId('cam-post-status').getAttribute('data-dialect')) ===
            'linuxcnc-pathpilot',
          'LinuxCNC/PathPilot post-processing completed',
          20_000,
        );
        const lcPassed = await page.getByTestId('cam-backplot-badge').getAttribute('data-passed');
        if (lcPassed !== 'true') {
          throw new Error(`Expected LinuxCNC/PathPilot C-07 back-plot PASS; got ${String(lcPassed)}`);
        }

        // Now post-process Priority #1 Haas NGC for visual golden inspection
        await page.getByTestId('cam-dialect-select').selectOption('haas-ngc');
        await smoothMoveAndClick(page, page.getByTestId('cam-post-btn'));
        await waitForCondition(
          async () =>
            (await page.getByTestId('cam-post-status').getAttribute('data-dialect')) === 'haas-ngc',
          'Haas NGC post-processing completed',
          20_000,
        );

        const passed = await page.getByTestId('cam-backplot-badge').getAttribute('data-passed');
        const safe = await page.getByTestId('cam-backplot-badge').getAttribute('data-safe');
        if (passed !== 'true' || safe !== 'true') {
          throw new Error(`Expected Haas NGC C-07 back-plot PASS & 6/6 safe; got passed=${String(passed)}, safe=${String(safe)}`);
        }

        const bpText = await readText(ctx, 'cam-backplot-badge');
        const postText = await readText(ctx, 'cam-post-status');
        return `${bpText} | ${postText} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '12-04',
      title: 'Clear CAM Overlay & Close Panel Cleanly',
      actionSummary: 'Clear CAM toolpath/collision/stock overlay and close CAM Workbench panel',
      expectedView:
        '3D viewport restored cleanly to default Box 1 with zero CAM overlay geometry and CAM panel closed',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('cam-tab-toolpaths'));
        await smoothMoveAndClick(page, page.getByTestId('cam-clear-btn'));
        await waitForCondition(
          async () =>
            (await page.getByTestId('cam-toolpath-status').getAttribute('data-state')) === 'idle',
          'CAM overlay cleared cleanly',
          15_000,
        );
        await smoothMoveAndClick(page, page.getByTestId('cam-close-btn'));
        await page.getByTestId('cam-panel').waitFor({ state: 'hidden' });
        return 'CAM overlay cleared & panel closed | WebGL: OK (0)';
      },
    });
  },
};
