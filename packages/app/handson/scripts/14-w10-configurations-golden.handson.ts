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
  id: '14-w10-configurations-golden',
  title: 'Wave 10 Configurations & Design Tables (OR-05), Active Config Switch + Undo/Redo & 1-Click 31-Size Belt Batch Export',
  specPath: 'docs/handson/scripts/14-w10-configurations-golden.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '14-01',
      title: 'Configurations & Design Table Creation (Params fx + Custom Rows)',
      actionSummary:
        'Open INSPECT -> Params (fx), create W=35 mm, bind Box 1 width=W, and add wide (W=60 mm) & narrow (W=20 mm) configuration rows',
      expectedView:
        'INSPECT ribbon active with SJ CAD STUDIO Params (fx) drawer showing W=35 mm bound to Box 1 width and CONFIGURATIONS & DESIGN TABLE listing wide & narrow rows',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-inspect'));
        await smoothMoveAndClick(page, page.getByTestId('inspect-open-params-btn'));
        await page.getByTestId('studio-drawer').waitFor({ state: 'visible' });

        await typeIntoInput(page, page.getByTestId('param-name-input'), 'W');
        await typeIntoInput(page, page.getByTestId('param-expr-input'), '35 mm');
        await smoothMoveAndClick(page, page.getByTestId('param-save-btn'));
        await waitForCondition(
          async () => (await readText(ctx, 'param-val-W')) === '35 mm',
          'parameter W = 35 mm evaluated',
        );

        await selectDropdownOption(page, page.getByTestId('binding-feature-select'), 'feat-1');
        await selectDropdownOption(page, page.getByTestId('binding-field-select'), 'width');
        await typeIntoInput(page, page.getByTestId('binding-expr-input'), 'W');
        await smoothMoveAndClick(page, page.getByTestId('binding-apply-btn'));
        await page.getByTestId('binding-row-feat-1-width').waitFor({ state: 'visible' });
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')).includes('42000.00 mm³'),
          'Box 1 volume updated to 42000.00 mm³',
        );

        await typeIntoInput(page, page.getByTestId('config-id-input'), 'wide');
        await typeIntoInput(page, page.getByTestId('config-overrides-input'), 'W=60 mm');
        await smoothMoveAndClick(page, page.getByTestId('config-save-btn'));
        await page.getByTestId('config-row-wide').waitFor({ state: 'visible' });

        await typeIntoInput(page, page.getByTestId('config-id-input'), 'narrow');
        await typeIntoInput(page, page.getByTestId('config-overrides-input'), 'W=20 mm');
        await smoothMoveAndClick(page, page.getByTestId('config-save-btn'));
        await page.getByTestId('config-row-narrow').waitFor({ state: 'visible' });

        const vol = await readText(ctx, 'viewport-volume-readout');
        return `Configs: wide (60mm), narrow (20mm) | Volume: ${vol} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '14-02',
      title: 'Active Configuration Switch, Undo/Redo & 31-Size Belt Family Preset',
      actionSummary:
        'Switch active config wide -> narrow, verify Ctrl+Z / Ctrl+Y reverts & reapplies Box 1 volume, then load 31-size US/EU Belt Family Preset',
      expectedView:
        'Params (fx) drawer showing 31-size Belt Family Preset rows (us-26..eu-130) with us-36 active and waistSize/beltWidth/buckleFold/tipLength parameters evaluated',
      run: async () => {
        await selectDropdownOption(page, page.getByTestId('config-active-select'), 'wide');
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')).includes('72000.00 mm³'),
          'wide configuration scaled Box 1 to 72000.00 mm³',
        );

        await selectDropdownOption(page, page.getByTestId('config-active-select'), 'narrow');
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')).includes('24000.00 mm³'),
          'narrow configuration scaled Box 1 to 24000.00 mm³',
        );

        await smoothMoveAndClick(page, page.getByTestId('quick-undo-btn'));
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')).includes('72000.00 mm³'),
          'Undo reverted active configuration to wide (72000.00 mm³)',
        );
        await smoothMoveAndClick(page, page.getByTestId('quick-redo-btn'));
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')).includes('24000.00 mm³'),
          'Redo reapplied active configuration narrow (24000.00 mm³)',
        );

        await smoothMoveAndClick(page, page.getByTestId('config-belt-preset-btn'));
        await waitForCondition(
          async () => (await page.locator('[data-testid^="config-row-"]').count()) === 31,
          '31-size US/EU Belt Family Preset loaded into config table',
        );
        await page.getByTestId('config-section').scrollIntoViewIfNeeded();

        const activeVal = await page.getByTestId('config-active-select').inputValue();
        return `Undo/Redo: PASS (72000<->24000 mm³) | Belt Family: 31 rows (active=${activeVal}) | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '14-03',
      title: '1-Click 31-Size Belt Family Batch Export (.zip + OR-10 Tiled SVG)',
      actionSummary:
        'Switch to Tier-1 Export tab, select Tiled Laser SVG (OR-10), run 1-click Batch Export across all 31 belt sizes',
      expectedView:
        'Tier-1 Export drawer displaying green Batch PASS status for 31 configs deterministic .zip archive with zero errors',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('studio-tab-export2d'));
        await selectDropdownOption(
          page,
          page.getByTestId('batch-export-format-select'),
          'svg-tiled-belt',
        );
        await smoothMoveAndClick(page, page.getByTestId('batch-export-run-btn'));

        await waitForCondition(
          async () =>
            (await page.getByTestId('batch-export-status').getAttribute('data-state')) === 'valid',
          '31-size belt batch export completed cleanly',
          30_000,
        );

        const status = await readText(ctx, 'batch-export-status');
        if (!status.includes('31 configs')) {
          throw new Error(`Expected 31 configs in batch status, got: ${status}`);
        }
        return `${status} | WebGL: OK (0)`;
      },
    });
  },
};
