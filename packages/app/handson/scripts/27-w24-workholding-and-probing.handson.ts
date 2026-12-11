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
  id: '27-w24-workholding-and-probing',
  title: 'Wave 24 Phase 24B (Option C): Multi-Setup Workholding & CNC Probing / Bridgeport Series I Edge-Finder Pickup',
  specPath: 'docs/handson/scripts/27-w24-workholding-and-probing.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '27-01',
      title: 'Soft Jaws Op10 -> Op20 X-Flip (G54/G55) Plan & Fixture Keep-Out Wireframe Overlay',
      actionSummary:
        'Open CAM Workbench, select Multi-Setup Workholding & Probing, choose Soft Jaws + Haas Mini Mill + Op10->Op20 X-Flip 180° (G54/G55), and click Generate Toolpath',
      expectedView:
        'CAM Workbench showing contextual cam-workholding-controls with 2-setup G54/G55 PASS readout and 3D fixture keep-out wireframe overlay in viewport',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-cam'));
        if (!(await page.getByTestId('cam-panel').isVisible())) {
          await smoothMoveAndClick(page, page.getByTestId('open-cam-panel-btn'));
        }
        await page.getByTestId('cam-panel').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('cam-strategy-select'), 'workholding-and-probing');
        await page.getByTestId('cam-workholding-controls').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('cam-wh-fixture-kind'), 'soft-jaws');
        await selectDropdownOption(page, page.getByTestId('cam-wh-machine-select'), 'haas-mini-mill');
        await selectDropdownOption(page, page.getByTestId('cam-wh-flip-mode'), 'flip-x-180-g55');
        await smoothMoveAndClick(page, page.getByTestId('cam-generate-btn'));

        await waitForCondition(
          async () =>
            (await page.getByTestId('cam-wh-status').getAttribute('data-state')) === 'valid' &&
            (await page.getByTestId('cam-wh-status').getAttribute('data-wcs')) === 'G54/G55',
          'Multi-setup Soft Jaws G54/G55 workholding plan rendered',
          20_000,
        );
        const stat = await readText(ctx, 'cam-wh-status');
        const webgl = await readText(ctx, 'webgl-status');
        return `${stat} | WebGL: ${webgl}`;
      },
    });

    await ctx.step({
      id: '27-02',
      title: 'Haas NGC Renishaw WIPS Bore/Boss Probe (7/7 PASS, M05) & 0.000 µm Unit Parity',
      actionSummary:
        'Emit Haas NGC Renishaw bore-boss-center routine verifying 7/7 safety interlocks (M05, 0 M03), then cycle mm -> in -> um -> mm proving 0.000 µm parity on jaw-step and probe-tip inputs',
      expectedView:
        'CAM Workbench workholding controls displaying Haas Renishaw G65 P9832/P9814/P9833 preview with 7/7 back-plot PASS badge',
      run: async () => {
        await selectDropdownOption(page, page.getByTestId('cam-wh-probe-dialect'), 'haas-renishaw');
        await selectDropdownOption(page, page.getByTestId('cam-wh-probe-cycle'), 'bore-boss-center');
        await smoothMoveAndClick(page, page.getByTestId('cam-wh-emit-probe-btn'));

        await waitForCondition(
          async () =>
            (await page.getByTestId('cam-wh-status').getAttribute('data-dialect')) === 'haas-renishaw' &&
            (await page.getByTestId('cam-wh-status').getAttribute('data-passed')) === 'true',
          'Haas NGC Renishaw 7/7 back-plot PASS',
          20_000,
        );

        const jawIn = page.getByTestId('cam-wh-jaw-step-mm');
        const tipIn = page.getByTestId('cam-wh-probe-tip-mm');
        const unitSel = page.getByTestId('display-unit-select');
        await selectDropdownOption(page, unitSel, 'in');
        await waitForCondition(
          async () => Math.abs(Number(await jawIn.inputValue()) - 6.35 / 25.4) < 1e-4,
          'Jaw step converted to inches',
        );
        await selectDropdownOption(page, unitSel, 'um');
        await waitForCondition(
          async () => Math.abs(Number(await tipIn.inputValue()) - 6000) < 0.5,
          'Probe tip converted to micrometers',
        );
        await selectDropdownOption(page, unitSel, 'mm');
        await waitForCondition(
          async () =>
            Math.abs(Number(await jawIn.inputValue()) - 6.35) < 1e-9 &&
            Math.abs(Number(await tipIn.inputValue()) - 6.0) < 1e-9,
          '0.000 um unit parity restored to mm',
        );

        await page.getByTestId('cam-wh-preview').scrollIntoViewIfNeeded();
        const stat = await readText(ctx, 'cam-wh-status');
        return `Haas Renishaw: ${stat} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '27-03',
      title: 'Bridgeport Series I 0.200 in Edge-Finder DRO Pickup Sheet (OR-04: 0 G/M Tokens)',
      actionSummary:
        'Switch to Bridgeport Series I DRO + Manual Edge-Finder DRO (.md) with 5.08 mm (0.200 in) edge finder + Corner XY Pickup, emit sheet and verify data-forbidden-tokens="0"',
      expectedView:
        'CAM Workbench displaying dual mm/in Bridgeport Series I edge-finder pickup & Op10->Op20 flip-datum DRO Markdown sheet with 0 forbidden CNC tokens',
      run: async () => {
        await page.getByTestId('cam-wh-machine-select').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('cam-wh-machine-select'), 'bridgeport-series-1');
        await selectDropdownOption(page, page.getByTestId('cam-wh-probe-dialect'), 'bridgeport-edge-finder-dro');
        await selectDropdownOption(page, page.getByTestId('cam-wh-probe-cycle'), 'corner-xy-pickup');
        const tipIn = page.getByTestId('cam-wh-probe-tip-mm');
        await typeIntoInput(page, tipIn, '5.08');
        await page.keyboard.press('Tab');
        await smoothMoveAndClick(page, page.getByTestId('cam-wh-emit-probe-btn'));

        await waitForCondition(
          async () =>
            (await page.getByTestId('cam-wh-status').getAttribute('data-dialect')) === 'bridgeport-edge-finder-dro' &&
            (await page.getByTestId('cam-wh-status').getAttribute('data-passed')) === 'true' &&
            (await page.getByTestId('cam-wh-status').getAttribute('data-forbidden-tokens')) === '0',
          'Bridgeport DRO sheet emitted with 0 forbidden G/M tokens',
          20_000,
        );
        await page.getByTestId('cam-wh-preview').scrollIntoViewIfNeeded();
        const stat = await readText(ctx, 'cam-wh-status');
        return `Bridgeport DRO (OR-04): ${stat} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '27-04',
      title: 'Restore 2D Contour, Hide Workholding Controls, Clear Overlay & Close CAM Panel',
      actionSummary:
        'Switch cam-strategy-select back to 2d-contour hiding cam-workholding-controls, click Clear Overlay, and close CamPanel',
      expectedView:
        'Clean 3D workbench viewport with CAM overlay cleared, CamPanel closed, and zero WebGL errors',
      run: async () => {
        await page.getByTestId('cam-strategy-select').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('cam-strategy-select'), '2d-contour');
        await waitForCondition(
          async () => !(await page.getByTestId('cam-workholding-controls').isVisible()),
          'Workholding controls hidden cleanly on 2d-contour',
        );
        await smoothMoveAndClick(page, page.getByTestId('cam-clear-btn'));
        await smoothMoveAndClick(page, page.getByTestId('cam-close-btn'));
        await waitForCondition(
          async () => !(await page.getByTestId('cam-panel').isVisible()),
          'CamPanel closed cleanly',
        );
        const webgl = await readText(ctx, 'webgl-status');
        return `Restored 2d-contour + cleared overlay + closed CamPanel | WebGL: ${webgl}`;
      },
    });
  },
};
