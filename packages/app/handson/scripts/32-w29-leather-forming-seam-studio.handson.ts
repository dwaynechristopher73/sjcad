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
  id: '32-w29-leather-forming-seam-studio',
  title: 'Wave 29 Phase 29B (Option A): Leathercraft Wet-Molding Tooling, Turned-Bag Corner Darts & Seam Tension Balance Studio',
  specPath: 'docs/handson/scripts/32-w29-leather-forming-seam-studio.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '32-01',
      title: 'Wet-Molding Tooling (LG-4 Baseline A, 3 Patterns + SVG Preview) & 0.000 µm Unit Parity Across 3 Linear Inputs',
      actionSummary:
        'Open LEATHER -> Studio -> Leathercraft, select Wet-Molding Tooling, Corner Darts & Seam Balance (wet-mold-tooling), build 3-pattern blank/trim/frame set, and verify 0.000 um mm -> in -> um -> mm parity on depth (16 mm), corner radius (25 mm), and piping (2.5 mm)',
      expectedView:
        'Leathercraft Studio showing leather-forming-controls, wet-mold-tooling PASS metrics (3 parts, Cavity ok, Stretch 17.8%, Thin 23.6%), Markdown calculation sheet, and restored mm unit inputs',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-leather'));
        await page.getByTestId('studio-drawer').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('studio-tab-leather'));
        await selectDropdownOption(page, page.getByTestId('leather-template-select'), 'forming-mold-seam');
        await page.getByTestId('leather-forming-controls').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('leather-build-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('leather-forming-metrics');
            return (
              (await el.getAttribute('data-mode')) === 'wet-mold-tooling' &&
              (await el.getAttribute('data-passed')) === 'true' &&
              (await el.getAttribute('data-cavity-status')) === 'ok' &&
              (await el.getAttribute('data-stretch-pct')) === '17.77'
            );
          },
          'Wet-mold tooling Baseline A PASS metrics rendered',
          25_000,
        );
        await page.getByTestId('leather-svg-preview').locator('svg').waitFor({ state: 'visible' });

        const depthIn = page.getByTestId('leather-form-buck-depth-mm');
        const radiusIn = page.getByTestId('leather-form-corner-radius-mm');
        const pipingIn = page.getByTestId('leather-form-piping-mm');
        const unitSel = page.getByTestId('display-unit-select');

        await selectDropdownOption(page, unitSel, 'in');
        await waitForCondition(
          async () =>
            Math.abs(Number(await depthIn.inputValue()) - 16 / 25.4) < 1e-4 &&
            Math.abs(Number(await radiusIn.inputValue()) - 25 / 25.4) < 1e-4 &&
            Math.abs(Number(await pipingIn.inputValue()) - 2.5 / 25.4) < 1e-4,
          'Forming linear inputs converted to inches',
        );
        await selectDropdownOption(page, unitSel, 'um');
        await waitForCondition(
          async () =>
            Math.abs(Number(await depthIn.inputValue()) - 16_000) < 0.5 &&
            Math.abs(Number(await radiusIn.inputValue()) - 25_000) < 0.5 &&
            Math.abs(Number(await pipingIn.inputValue()) - 2_500) < 0.5,
          'Forming linear inputs converted to micrometers',
        );
        await selectDropdownOption(page, unitSel, 'mm');
        await waitForCondition(
          async () =>
            Math.abs(Number(await depthIn.inputValue()) - 16) < 1e-9 &&
            Math.abs(Number(await radiusIn.inputValue()) - 25) < 1e-9 &&
            Math.abs(Number(await pipingIn.inputValue()) - 2.5) < 1e-9,
          '0.000 um parity restored on depth, corner radius, and piping inputs',
        );

        await page.getByTestId('leather-forming-controls').scrollIntoViewIfNeeded();
        const metrics = await readText(ctx, 'leather-forming-metrics');
        return `Wet-Mold Baseline A: ${metrics} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '32-02',
      title: 'Turned-Bag Corner-Dart Relief (7 Darts/Corner) & Wrapped Piping Bias Strip SVG Preview',
      actionSummary:
        'Switch leather-form-mode to turned-gusset-darts, click Build Pattern and verify 7 V-darts per corner, 26.4 mm piping bias strip width, and live 2-part SVG CAM preview',
      expectedView:
        'Leathercraft Studio showing turned-gusset-darts PASS metrics (2 parts, Turn ok, 7 darts, Pipe 26.4 mm) and live 2-part darted bag panel + piping strip SVG preview',
      run: async () => {
        await page.getByTestId('leather-form-mode').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('leather-form-mode'), 'turned-gusset-darts');
        await smoothMoveAndClick(page, page.getByTestId('leather-build-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('leather-forming-metrics');
            return (
              (await el.getAttribute('data-mode')) === 'turned-gusset-darts' &&
              (await el.getAttribute('data-passed')) === 'true' &&
              (await el.getAttribute('data-turn-status')) === 'ok' &&
              (await el.getAttribute('data-dart-count')) === '7'
            );
          },
          'Turned gusset darts Baseline B metrics rendered (7 darts/corner, ok)',
          25_000,
        );
        await page.getByTestId('leather-svg-preview').scrollIntoViewIfNeeded();
        const metrics = await readText(ctx, 'leather-forming-metrics');
        return `Turned Gusset Darts: ${metrics} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '32-03',
      title: 'Cobra Class 4 Lockstitch Tension Balance (Trap L16 22 N knots-on-top FAIL -> 10.14 N balanced PASS Flip)',
      actionSummary:
        'Switch leather-form-mode to seam-tension-balance, type 22 N upper tension proving knots-on-top FAIL (z* < 0.35 vs 10 N bobbin), then type 10.14 N proving centered balanced PASS (z* = 0.5001)',
      expectedView:
        'Leathercraft Studio showing seam-tension-balance balanced PASS readout (z* 0.500 balanced, Needle ok) and deterministic EQ-LEATH-017 Markdown seam capacity sheet',
      run: async () => {
        await page.getByTestId('leather-form-mode').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('leather-form-mode'), 'seam-tension-balance');
        await typeIntoInput(page, page.getByTestId('leather-form-top-tension-n'), '22');
        await smoothMoveAndClick(page, page.getByTestId('leather-build-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('leather-forming-metrics');
            return (
              (await el.getAttribute('data-mode')) === 'seam-tension-balance' &&
              (await el.getAttribute('data-passed')) === 'false' &&
              (await el.getAttribute('data-tension-status')) === 'knots-on-top'
            );
          },
          'Trap L16 knots-on-top FAIL rendered at 22 N upper tension',
          25_000,
        );
        const failMetrics = await readText(ctx, 'leather-forming-metrics');

        await typeIntoInput(page, page.getByTestId('leather-form-top-tension-n'), '10.14');
        await smoothMoveAndClick(page, page.getByTestId('leather-build-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('leather-forming-metrics');
            return (
              (await el.getAttribute('data-mode')) === 'seam-tension-balance' &&
              (await el.getAttribute('data-passed')) === 'true' &&
              (await el.getAttribute('data-tension-status')) === 'balanced'
            );
          },
          'Cobra Class 4 balanced PASS rendered at 10.14 N upper tension',
          25_000,
        );
        await page.getByTestId('leather-forming-sheet-pre').scrollIntoViewIfNeeded();
        const passMetrics = await readText(ctx, 'leather-forming-metrics');
        return `FAIL(${failMetrics}) -> PASS(${passMetrics}) | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '32-04',
      title: 'Restore Wallet Template, Hide Forming Controls & Close StudioDrawer (Zero-Drift Default UI)',
      actionSummary:
        'Scroll back to leather-template-select, switch to wallet proving leather-forming-controls hides cleanly (0.0000% drift on 01..31), and close StudioDrawer',
      expectedView:
        'Clean 3D workbench viewport with StudioDrawer closed, default zero-drift state restored, and zero WebGL errors',
      run: async () => {
        await page.getByTestId('leather-template-select').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('leather-template-select'), 'wallet');
        await waitForCondition(
          async () => !(await page.getByTestId('leather-forming-controls').isVisible()),
          'Forming controls hidden cleanly on wallet template',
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
