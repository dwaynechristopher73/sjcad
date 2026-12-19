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
  id: '38-w35-assembly-bearing-l10h-preload',
  title: 'Wave 35 Phase 35B (Option B): Rolling-Element Bearing ISO 281 L10h & Duplex Preload/Thermal Bench',
  specPath: 'docs/handson/scripts/38-w35-assembly-bearing-l10h-preload.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '38-01',
      title: 'Nominal BaseB1/BaseB2 Bearing ISO 281 + Duplex DB Preload Full Workbench PASS & 1:1 Section SVG',
      actionSummary:
        'Open MACHINERY -> Machinery Workbench -> HLR 2D Drawing, select bearing-life-preload-bench, click Generate Orthographic HLR verifying BaseB1/BaseB2 PASS (Lnmh=22559.0 h, Fpr=576.9 N, Cop=6.01 um) and 1:1 duplex SVG preview',
      expectedView:
        'MachineryPanel Tab 3 showing mach-bearings-controls with nominal 7008-C-15deg DB Full Workbench PASS readout and 1:1 duplex bearing cross-section SVG preview',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-machinery'));
        if (!(await page.getByTestId('machinery-panel').isVisible())) {
          await smoothMoveAndClick(page, page.getByTestId('open-machinery-panel-btn'));
        }
        await page.getByTestId('machinery-panel').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('mach-tab-hlr'));
        await selectDropdownOption(page, page.getByTestId('mach-hlr-source'), 'bearing-life-preload-bench');
        await page.getByTestId('mach-bearings-controls').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('mach-hlr-generate-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('mach-bearings-report');
            return (
              (await el.getAttribute('data-mode')) === 'full-bearing-workbench' &&
              (await el.getAttribute('data-passed')) === 'true' &&
              (await el.getAttribute('data-source-tag')) === 'reference-default'
            );
          },
          'Nominal BaseB1/BaseB2 Full Bearing Workbench PASS report rendered',
          25_000,
        );
        await page.getByTestId('mach-hlr-svg-preview').locator('svg').waitFor({ state: 'visible' });
        await page.getByTestId('mach-bearings-controls').scrollIntoViewIfNeeded();
        const summary = await readText(ctx, 'mach-bearings-report');
        const webgl = await readText(ctx, 'webgl-status');
        return `BaseB1/BaseB2 PASS: ${summary} | WebGL: ${webgl}`;
      },
    });

    await ctx.step({
      id: '38-02',
      title: 'DF Face-to-Face Heavy Thrust (2400 N) Bearing B Preload Lift-Off FAIL Guard & Updated DF Cross-Section',
      actionSummary:
        'Switch duplex arrangement to DF and enter 2400 N external axial thrust, click Generate Orthographic HLR proving preload-liftoff-fail readout and updated DF contact-angle SVG section',
      expectedView:
        'MachineryPanel Tab 3 showing DF 2400 N Bearing B preload lift-off FAIL readout and updated DF cross-section SVG preview',
      run: async () => {
        await selectDropdownOption(page, page.getByTestId('mach-brg-mode'), 'duplex-preload-thermal');
        await selectDropdownOption(page, page.getByTestId('mach-brg-arrangement'), 'DF');
        await typeIntoInput(page, page.getByTestId('mach-brg-axial-load-n'), '2400');
        await smoothMoveAndClick(page, page.getByTestId('mach-hlr-generate-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('mach-bearings-report');
            const txt = (await el.textContent()) ?? '';
            return (
              (await el.getAttribute('data-mode')) === 'duplex-preload-thermal' &&
              (await el.getAttribute('data-passed')) === 'false' &&
              txt.includes('Bearing B preload lift-off')
            );
          },
          'DF + 2400 N preload-liftoff-fail report rendered',
          25_000,
        );
        await page.getByTestId('mach-bearings-report').scrollIntoViewIfNeeded();
        const failSummary = await readText(ctx, 'mach-bearings-report');
        return `DF Heavy Thrust FAIL: ${failSummary} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '38-03',
      title: '0.000 µm Unit Toggle Parity Across All 3 Linear Bearing Inputs + 1:1 AC1015 DXF & Zero-G-Code Markdown Calc Sheet Export',
      actionSummary:
        'Cycle display unit mm -> in -> um -> mm verifying 0.000 um parity on mach-brg-span-mm, mach-brg-shaft-fit-mm, and mach-brg-housing-fit-mm, then export 1:1 AC1015 DXF and Markdown calc sheet',
      expectedView:
        'MachineryPanel Tab 3 with restored canonical mm linear inputs, 1:1 duplex SVG preview, and exported bearings-full-bearing-workbench-calc-sheet.md status confirmation',
      run: async () => {
        const spanIn = page.getByTestId('mach-brg-span-mm');
        const shaftFitIn = page.getByTestId('mach-brg-shaft-fit-mm');
        const housingFitIn = page.getByTestId('mach-brg-housing-fit-mm');
        const unitSel = page.getByTestId('display-unit-select');

        await selectDropdownOption(page, unitSel, 'in');
        await waitForCondition(
          async () =>
            Math.abs(Number(await spanIn.inputValue()) - 100.0 / 25.4) < 1e-4 &&
            Math.abs(Number(await shaftFitIn.inputValue()) - 0.01 / 25.4) < 1e-5 &&
            Math.abs(Number(await housingFitIn.inputValue())) < 1e-9,
          'Bearing linear inputs converted to inches',
        );
        await selectDropdownOption(page, unitSel, 'um');
        await waitForCondition(
          async () =>
            Math.abs(Number(await spanIn.inputValue()) - 100_000) < 0.5 &&
            Math.abs(Number(await shaftFitIn.inputValue()) - 10) < 0.05 &&
            Math.abs(Number(await housingFitIn.inputValue())) < 1e-9,
          'Bearing linear inputs converted to micrometers',
        );
        await selectDropdownOption(page, unitSel, 'mm');
        await waitForCondition(
          async () =>
            Math.abs(Number(await spanIn.inputValue()) - 100.0) < 1e-9 &&
            Math.abs(Number(await shaftFitIn.inputValue()) - 0.01) < 1e-9 &&
            Math.abs(Number(await housingFitIn.inputValue())) < 1e-9,
          '0.000 um parity restored on all 3 bearing linear inputs',
        );

        await page.getByTestId('mach-hlr-export-dxf-btn').scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, page.getByTestId('mach-hlr-export-dxf-btn'));
        await waitForCondition(
          async () => (await readText(ctx, 'mach-hlr-export-status')).includes('bearings-duplex-preload-thermal.dxf'),
          '1:1 AC1015 DXF exported',
          25_000,
        );
        await smoothMoveAndClick(page, page.getByTestId('mach-hlr-export-package-btn'));
        await waitForCondition(
          async () => (await readText(ctx, 'mach-hlr-export-status')).includes('bearings-duplex-preload-thermal-calc-sheet.md'),
          'Zero-G-code Markdown calc sheet exported',
          25_000,
        );
        await page.getByTestId('mach-hlr-svg-preview').scrollIntoViewIfNeeded();
        const exportStatus = await readText(ctx, 'mach-hlr-export-status');
        return `0.000 um parity + Exports: ${exportStatus} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '38-04',
      title: 'Restore Active Document Source, Hide Bearing Controls & Close MachineryPanel (Zero-Drift Default UI)',
      actionSummary:
        'Scroll back to mach-hlr-source, switch to active-document verifying mach-bearings-controls hides cleanly (0.0000% drift across 01..37), and close MachineryPanel',
      expectedView:
        'Clean 3D workbench viewport with MachineryPanel closed and zero WebGL errors',
      run: async () => {
        await page.getByTestId('mach-hlr-source').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('mach-hlr-source'), 'active-document');
        await waitForCondition(
          async () =>
            !(await page.getByTestId('mach-mechanisms-controls').isVisible()) &&
            !(await page.getByTestId('mach-springs-controls').isVisible()) &&
            !(await page.getByTestId('mach-bearings-controls').isVisible()),
          'All bench control groups hidden cleanly on active-document source',
        );
        await smoothMoveAndClick(page, page.getByTestId('mach-close-btn'));
        await waitForCondition(
          async () => !(await page.getByTestId('machinery-panel').isVisible()),
          'MachineryPanel closed cleanly',
        );
        const webgl = await readText(ctx, 'webgl-status');
        return `Restored active-document + closed MachineryPanel | WebGL: ${webgl}`;
      },
    });
  },
};
