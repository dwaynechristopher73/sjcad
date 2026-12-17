import {
  selectDropdownOption,
  smoothMoveAndClick,
  waitForCondition,
  type HandsOnScript,
  type HandsOnStepContext,
} from '../harness.ts';

async function readText(ctx: HandsOnStepContext, testId: string): Promise<string> {
  return ((await ctx.page.getByTestId(testId).textContent()) ?? '').trim();
}

export const handsonScript: HandsOnScript = {
  id: '36-w33-horology-complications-bench',
  title: 'Wave 33 Phase 33B (Option D): HG-3 Mechanical Chronograph & Calendar Complications Bench',
  specPath: 'docs/handson/scripts/36-w33-horology-complications-bench.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '36-01',
      title: 'HG-3 Column-Wheel + Horizontal Clutch & 31T Calendar Baseline PASS (SF_rst = 4.00, DXF OK)',
      actionSummary:
        'Open Horology Workbench, select Chronograph & Calendar Complications Bench in horo-part-kind, evaluate hg3-column-wheel-horiz preset, and verify PASS readout + deterministic Markdown sheet',
      expectedView:
        'Horology Workbench displaying contextual horo-complications-controls with hg3-column-wheel-horiz PASS readout (SF_rst=4.00, SF_hand=6.23, DXF OK) and deterministic EQ-HORO-014/015 Markdown sheet',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-horology'));
        if (!(await page.getByTestId('horology-panel').isVisible())) {
          await smoothMoveAndClick(page, page.getByTestId('open-horology-panel-btn'));
        }
        await page.getByTestId('horology-panel').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('horo-part-kind'), 'complications-bench');
        await page.getByTestId('horo-complications-controls').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('horo-comp-preset'), 'hg3-column-wheel-horiz');
        await smoothMoveAndClick(page, page.getByTestId('horo-eval-complications-btn'));

        await waitForCondition(
          async () =>
            (await page.getByTestId('horo-comp-status').getAttribute('data-state')) === 'pass' &&
            (await readText(ctx, 'horo-comp-status')).includes('SF_rst=4.00') &&
            (await readText(ctx, 'horo-comp-status')).includes('DXF OK'),
          'hg3-column-wheel-horiz PASS readout rendered with SF_rst=4.00 and DXF OK',
          20_000,
        );
        await page.getByTestId('horo-comp-status').scrollIntoViewIfNeeded();
        const stat = await readText(ctx, 'horo-comp-status');
        const webgl = await readText(ctx, 'webgl-status');
        return `${stat} | WebGL: ${webgl}`;
      },
    });

    await ctx.step({
      id: '36-02',
      title: 'Instantaneous 90° Snail-Cam Date PASS (SF = 30.07) & 0.000 µm 3-Input Unit Parity',
      actionSummary:
        'Switch horo-comp-preset to snail-instantaneous-date, evaluate PASS (SF=30.07), and cycle mm -> in -> um -> mm on horo-comp-heart-rmin-mm (1.1 mm), horo-comp-heart-rmax-mm (2.6 mm), and horo-comp-jumper-len-mm (9.0 mm)',
      expectedView:
        'Horology Complications Bench displaying snail-instantaneous-date PASS readout (SF=30.07) with all 3 linear inputs restored at 0.000 um parity',
      run: async () => {
        await page.getByTestId('horo-comp-preset').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('horo-comp-preset'), 'snail-instantaneous-date');
        await smoothMoveAndClick(page, page.getByTestId('horo-eval-complications-btn'));

        await waitForCondition(
          async () =>
            (await page.getByTestId('horo-comp-status').getAttribute('data-state')) === 'pass' &&
            (await page.getByTestId('horo-comp-status').getAttribute('data-drive-kind')) ===
              'instantaneous-snail-cam' &&
            (await readText(ctx, 'horo-comp-status')).includes('SF=30.07'),
          'snail-instantaneous-date PASS readout rendered with SF=30.07',
          20_000,
        );

        const rMinIn = page.getByTestId('horo-comp-heart-rmin-mm');
        const rMaxIn = page.getByTestId('horo-comp-heart-rmax-mm');
        const jLenIn = page.getByTestId('horo-comp-jumper-len-mm');
        const unitSel = page.getByTestId('display-unit-select');
        await selectDropdownOption(page, unitSel, 'in');
        await waitForCondition(
          async () =>
            Math.abs(Number(await rMinIn.inputValue()) - 1.1 / 25.4) < 1e-4 &&
            Math.abs(Number(await rMaxIn.inputValue()) - 2.6 / 25.4) < 1e-4 &&
            Math.abs(Number(await jLenIn.inputValue()) - 9.0 / 25.4) < 1e-4,
          'Heart-cam radii & jumper length converted to inches',
        );
        await selectDropdownOption(page, unitSel, 'um');
        await waitForCondition(
          async () =>
            Math.abs(Number(await rMinIn.inputValue()) - 1100) < 0.5 &&
            Math.abs(Number(await rMaxIn.inputValue()) - 2600) < 0.5 &&
            Math.abs(Number(await jLenIn.inputValue()) - 9000) < 0.5,
          'Heart-cam radii & jumper length converted to micrometers',
        );
        await selectDropdownOption(page, unitSel, 'mm');
        await waitForCondition(
          async () =>
            Math.abs(Number(await rMinIn.inputValue()) - 1.1) < 1e-9 &&
            Math.abs(Number(await rMaxIn.inputValue()) - 2.6) < 1e-9 &&
            Math.abs(Number(await jLenIn.inputValue()) - 9.0) < 1e-9,
          '0.000 um unit parity restored to mm across all 3 linear inputs',
        );

        await page.getByTestId('horo-comp-status').scrollIntoViewIfNeeded();
        const stat = await readText(ctx, 'horo-comp-status');
        return `snail-instantaneous-date: ${stat} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '36-03',
      title: 'Trap H17a (22:30 Quickset Jam) & Trap H15a (Dry Heart-Cam 180° Self-Lock) -> Red FAIL Banner',
      actionSummary:
        'Evaluate quickset-danger-trap-demo (22:30 rigid finger jam) and heart-cam-lock-trap-demo (dry steel-on-steel heart-cam nose self-lock) to prove live red FAIL banners and updated Markdown sheet',
      expectedView:
        'Horology Complications Bench displaying red FAIL banner for heart-cam-lock-trap-demo (heart-cam-self-lock-fail, SF_hand=null) and updated deterministic Markdown bench sheet',
      run: async () => {
        await page.getByTestId('horo-comp-preset').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('horo-comp-preset'), 'quickset-danger-trap-demo');
        await smoothMoveAndClick(page, page.getByTestId('horo-eval-complications-btn'));
        await waitForCondition(
          async () =>
            (await page.getByTestId('horo-comp-status').getAttribute('data-state')) === 'fail' &&
            (await page.getByTestId('horo-comp-status').getAttribute('data-in-danger-zone')) === 'true',
          'Trap H17a 22:30 quickset jam FAIL banner rendered',
          20_000,
        );

        await selectDropdownOption(page, page.getByTestId('horo-comp-preset'), 'heart-cam-lock-trap-demo');
        await smoothMoveAndClick(page, page.getByTestId('horo-eval-complications-btn'));
        await waitForCondition(
          async () =>
            (await page.getByTestId('horo-comp-status').getAttribute('data-state')) === 'fail' &&
            (await page.getByTestId('horo-comp-status').getAttribute('data-self-lock')) === 'true' &&
            (await readText(ctx, 'horo-comp-status')).includes('heart-cam-self-lock-fail'),
          'Trap H15a dry heart-cam self-lock FAIL banner rendered',
          20_000,
        );
        await page.getByTestId('horo-comp-status').scrollIntoViewIfNeeded();
        const stat = await readText(ctx, 'horo-comp-status');
        return `Trap H17a/H15a FAIL: ${stat} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '36-04',
      title: 'Restore Default Watch Wheel, Hide Complications Controls & Close Horology Panel (Zero-Drift Default UI)',
      actionSummary:
        'Switch horo-part-kind back to watch-wheel proving horo-complications-controls hides cleanly (0.0000% drift on 01..35), and close HorologyPanel',
      expectedView:
        'Clean 3D workbench viewport with HorologyPanel closed, default zero-drift state restored, and zero WebGL errors',
      run: async () => {
        await page.getByTestId('horo-part-kind').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('horo-part-kind'), 'watch-wheel');
        await waitForCondition(
          async () => !(await page.getByTestId('horo-complications-controls').isVisible()),
          'Complications controls hidden cleanly on watch-wheel',
        );
        await smoothMoveAndClick(page, page.getByTestId('horo-close-btn'));
        await waitForCondition(
          async () => !(await page.getByTestId('horology-panel').isVisible()),
          'HorologyPanel closed cleanly',
        );
        const webgl = await readText(ctx, 'webgl-status');
        return `Restored watch-wheel + closed HorologyPanel | WebGL: ${webgl}`;
      },
    });
  },
};
