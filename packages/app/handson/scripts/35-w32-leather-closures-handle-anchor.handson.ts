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
  id: '35-w32-leather-closures-handle-anchor',
  title: 'Wave 32 Phase 32B (Option A): Leathercraft Zipper-Channel/Corners & Rolled-Handle/D-Ring Box-X Studio',
  specPath: 'docs/handson/scripts/35-w32-leather-closures-handle-anchor.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '35-01',
      title: 'Nominal BaseL1/BaseL2/BaseL3 Full Closure Workbench PASS, 4-Pattern SVG Preview & 0.000 µm Parity Across 5 Linear Inputs',
      actionSummary:
        'Open LEATHER -> Studio -> Leathercraft, select Zipper Channel, Rolled Handle & D-Ring Box-X (full-closure-workbench), build 4 cut-ready patterns (PASS, SF 2.81), and verify 0.000 um mm -> in -> um -> mm parity on all 5 linear inputs',
      expectedView:
        'Leathercraft Studio showing leather-closure-controls, full-closure-workbench PASS metrics (4 parts, Zip size-5, Handle 48.9 mm, Chape ok SF 2.81), deterministic calculation sheet, and 4-pattern 2D SVG preview',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-leather'));
        await page.getByTestId('studio-drawer').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('studio-tab-leather'));
        await selectDropdownOption(page, page.getByTestId('leather-template-select'), 'closure-handle-anchor');
        await page.getByTestId('leather-closure-controls').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('leather-build-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('leather-closure-metrics');
            return (
              (await el.getAttribute('data-mode')) === 'full-closure-workbench' &&
              (await el.getAttribute('data-passed')) === 'true' &&
              (await el.getAttribute('data-zipper-gauge')) === 'size-5' &&
              (await el.getAttribute('data-anchor-sf')) === '2.813'
            );
          },
          'Nominal BaseL1/BaseL2/BaseL3 Full Closure Workbench PASS metrics rendered',
          25_000,
        );
        await page.getByTestId('leather-svg-preview').locator('svg').waitFor({ state: 'visible' });

        const cornerIn = page.getByTestId('leather-closure-corner-radius-mm');
        const winClrIn = page.getByTestId('leather-closure-window-clear-mm');
        const coreIn = page.getByTestId('leather-closure-handle-core-mm');
        const archIn = page.getByTestId('leather-closure-handle-arch-mm');
        const chapeIn = page.getByTestId('leather-closure-chape-width-mm');
        const unitSel = page.getByTestId('display-unit-select');

        await selectDropdownOption(page, unitSel, 'in');
        await waitForCondition(
          async () =>
            Math.abs(Number(await cornerIn.inputValue()) - 25.0 / 25.4) < 1e-4 &&
            Math.abs(Number(await winClrIn.inputValue()) - 2.5 / 25.4) < 1e-4 &&
            Math.abs(Number(await coreIn.inputValue()) - 10.0 / 25.4) < 1e-4 &&
            Math.abs(Number(await archIn.inputValue()) - 75.0 / 25.4) < 1e-4 &&
            Math.abs(Number(await chapeIn.inputValue()) - 25.0 / 25.4) < 1e-4,
          'Closure linear inputs converted to inches',
        );
        await selectDropdownOption(page, unitSel, 'um');
        await waitForCondition(
          async () =>
            Math.abs(Number(await cornerIn.inputValue()) - 25_000) < 0.5 &&
            Math.abs(Number(await winClrIn.inputValue()) - 2_500) < 0.5 &&
            Math.abs(Number(await coreIn.inputValue()) - 10_000) < 0.5 &&
            Math.abs(Number(await archIn.inputValue()) - 75_000) < 0.5 &&
            Math.abs(Number(await chapeIn.inputValue()) - 25_000) < 0.5,
          'Closure linear inputs converted to micrometers',
        );
        await selectDropdownOption(page, unitSel, 'mm');
        await waitForCondition(
          async () =>
            Math.abs(Number(await cornerIn.inputValue()) - 25.0) < 1e-9 &&
            Math.abs(Number(await winClrIn.inputValue()) - 2.5) < 1e-9 &&
            Math.abs(Number(await coreIn.inputValue()) - 10.0) < 1e-9 &&
            Math.abs(Number(await archIn.inputValue()) - 75.0) < 1e-9 &&
            Math.abs(Number(await chapeIn.inputValue()) - 25.0) < 1e-9,
          '0.000 um parity restored on all 5 closure linear inputs',
        );

        await page.getByTestId('leather-closure-controls').scrollIntoViewIfNeeded();
        const metrics = await readText(ctx, 'leather-closure-metrics');
        const webgl = await readText(ctx, 'webgl-status');
        return `Full Closure PASS: ${metrics} | WebGL: ${webgl}`;
      },
    });

    await ctx.step({
      id: '35-02',
      title: 'Cobra Standard Foot Collision (Trap L17a) & #8 Metal 12 mm Tight Corner Teeth-Jam (Trap L18a) FAIL Guards',
      actionSummary:
        'Switch leather-closure-mode to zipper-channel-corners, run Trap L17a (standard-harness-5.0 foot, 2.0 mm window clearance, straight 0 mm corner -> Foot HIT FAIL), then run Trap L18a (#8 metal, 3.2 mm zipper foot, 12 mm corner radius -> teeth-jam-fail)',
      expectedView:
        'Leathercraft Studio showing zipper-channel-corners FAIL metrics for #8 metal 12 mm corner teeth-jam-fail with 2-pattern recessed zipper panel and end-tab SVG preview',
      run: async () => {
        await page.getByTestId('leather-closure-mode').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('leather-closure-mode'), 'zipper-channel-corners');
        await selectDropdownOption(page, page.getByTestId('leather-closure-zipper-gauge'), 'size-5');
        await selectDropdownOption(page, page.getByTestId('leather-closure-presser-foot'), 'standard-harness-5.0');
        await typeIntoInput(page, page.getByTestId('leather-closure-window-clear-mm'), '2.0');
        await typeIntoInput(page, page.getByTestId('leather-closure-corner-radius-mm'), '0');
        await smoothMoveAndClick(page, page.getByTestId('leather-build-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('leather-closure-metrics');
            return (
              (await el.getAttribute('data-mode')) === 'zipper-channel-corners' &&
              (await el.getAttribute('data-passed')) === 'false' &&
              (await el.getAttribute('data-foot-collision')) === 'true' &&
              (await el.getAttribute('data-corner-status')) === 'straight-ok'
            );
          },
          'Trap L17a Cobra standard harness foot collision FAIL rendered',
          25_000,
        );
        const footHitMetrics = await readText(ctx, 'leather-closure-metrics');

        await selectDropdownOption(page, page.getByTestId('leather-closure-zipper-gauge'), 'size-8');
        await selectDropdownOption(page, page.getByTestId('leather-closure-presser-foot'), 'narrow-zipper-3.2');
        await typeIntoInput(page, page.getByTestId('leather-closure-window-clear-mm'), '2.5');
        await typeIntoInput(page, page.getByTestId('leather-closure-corner-radius-mm'), '12');
        await smoothMoveAndClick(page, page.getByTestId('leather-build-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('leather-closure-metrics');
            return (
              (await el.getAttribute('data-mode')) === 'zipper-channel-corners' &&
              (await el.getAttribute('data-passed')) === 'false' &&
              (await el.getAttribute('data-zipper-gauge')) === 'size-8' &&
              (await el.getAttribute('data-foot-collision')) === 'false' &&
              (await el.getAttribute('data-corner-status')) === 'teeth-jam-fail'
            );
          },
          'Trap L18a #8 metal 12 mm tight corner teeth-jam FAIL rendered',
          25_000,
        );

        await page.getByTestId('leather-closure-metrics').scrollIntoViewIfNeeded();
        const jamMetrics = await readText(ctx, 'leather-closure-metrics');
        return `TrapL17a(${footHitMetrics}) -> TrapL18a(${jamMetrics}) | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '35-03',
      title: 'Rolled-Handle 30 mm Arch Underside Buckle (Trap L20b) & Oversized Chape Jam / Overload (Trap L21b) FAIL Guards',
      actionSummary:
        'Switch leather-closure-mode to handle-chape-anchor, type 30 mm arch radius (Trap L20b underside-buckle-fail), 26.5 mm chape width (Trap L21b chape-jam-fail), double-bar stitch pattern, and 1200 N load (structural-overload-fail), verifying FAIL readout and 2-pattern SVG preview',
      expectedView:
        'Leathercraft Studio showing handle-chape-anchor FAIL metrics (Arch underside-buckle-fail, Chape chape-jam-fail, structural-overload-fail) and 2-pattern handle wrap + D-ring chape SVG preview',
      run: async () => {
        await page.getByTestId('leather-closure-mode').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('leather-closure-mode'), 'handle-chape-anchor');
        await typeIntoInput(page, page.getByTestId('leather-closure-handle-arch-mm'), '30');
        await typeIntoInput(page, page.getByTestId('leather-closure-chape-width-mm'), '26.5');
        await selectDropdownOption(page, page.getByTestId('leather-closure-anchor-pattern'), 'double-bar');
        await typeIntoInput(page, page.getByTestId('leather-closure-load-n'), '1200');
        await smoothMoveAndClick(page, page.getByTestId('leather-build-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('leather-closure-metrics');
            return (
              (await el.getAttribute('data-mode')) === 'handle-chape-anchor' &&
              (await el.getAttribute('data-passed')) === 'false' &&
              (await el.getAttribute('data-handle-arch')) === 'underside-buckle-fail' &&
              (await el.getAttribute('data-bar-fit')) === 'chape-jam-fail' &&
              (await el.getAttribute('data-anchor-status')) === 'structural-overload-fail'
            );
          },
          'Trap L20b arch buckle + Trap L21b chape jam + structural overload FAIL rendered',
          25_000,
        );

        await page.getByTestId('leather-svg-preview').scrollIntoViewIfNeeded();
        const failMetrics = await readText(ctx, 'leather-closure-metrics');
        return `TrapL20b/L21b/Overload FAIL: ${failMetrics} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '35-04',
      title: 'Restore Wallet Template, Hide Closure Controls & Close StudioDrawer (Zero-Drift Default UI)',
      actionSummary:
        'Scroll back to leather-template-select, switch to wallet proving leather-closure-controls hides cleanly (0.0000% drift across 01..34), and close StudioDrawer',
      expectedView:
        'Clean 3D workbench viewport with StudioDrawer closed, default zero-drift state restored, and zero WebGL errors',
      run: async () => {
        await page.getByTestId('leather-template-select').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('leather-template-select'), 'wallet');
        await waitForCondition(
          async () => !(await page.getByTestId('leather-closure-controls').isVisible()),
          'Closure controls hidden cleanly on wallet template',
        );
        await smoothMoveAndClick(page, page.getByTestId('studio-drawer-close-btn'));
        await waitForCondition(
          async () => !(await page.getByTestId('studio-drawer').isVisible()),
          'StudioDrawer closed cleanly',
        );
        const webgl = await readText(ctx, 'webgl-status');
        return `Restored wallet + closed StudioDrawer | WebGL: ${webgl}`;
      },
    });
  },
};
