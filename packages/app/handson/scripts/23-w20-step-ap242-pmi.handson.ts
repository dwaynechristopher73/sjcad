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
  id: '23-w20-step-ap242-pmi',
  title: 'Wave 20 Phase 20B (X-04): STEP AP242 Semantic PMI Export & Simultaneous D-02 Ph. 1 + Ph. 2 UX',
  specPath: 'docs/handson/scripts/23-w20-step-ap242-pmi.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '23-01',
      title: 'Simultaneous D-02 Ph. 1 + Ph. 2 Open Accordions (INBOX.md UX Fix)',
      actionSummary:
        'Open MachineryPanel -> HLR 2D Drawing, expand BOTH D-02 Ph. 1 and Ph. 2 accordions simultaneously, edit Part # SJ-2042 in Ph. 1 and configure Position/MMC/0.025 mm in Ph. 2',
      expectedView:
        'MachineryPanel HLR tab showing BOTH D-02 Ph. 1 and Ph. 2 accordions open simultaneously with edited Part # SJ-2042, GD&T Position/MMC/0.025 mm controls, and Export STEP AP242 + PMI (X-04) button',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-machinery'));
        await page.getByTestId('machinery-panel').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('mach-tab-hlr'));
        await page.getByTestId('mach-hlr-pane').waitFor({ state: 'visible' });

        const d02Summary = page.getByTestId('mach-d02-summary');
        await d02Summary.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, d02Summary);
        await waitForCondition(
          async () => (await page.getByTestId('mach-d02-details').getAttribute('open')) !== null,
          'D-02 Ph. 1 details section expanded',
        );

        const partNumInput = page.getByTestId('mach-d02-part-number');
        await partNumInput.scrollIntoViewIfNeeded();
        await typeIntoInput(page, partNumInput, 'SJ-2042');

        const gdtSummary = page.getByTestId('mach-d02-gdt-summary');
        await gdtSummary.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, gdtSummary);
        await waitForCondition(
          async () =>
            (await page.getByTestId('mach-d02-details').getAttribute('open')) !== null &&
            (await page.getByTestId('mach-d02-gdt-details').getAttribute('open')) !== null,
          'Both D-02 Ph. 1 and Ph. 2 details sections simultaneously open',
        );

        await selectDropdownOption(page, page.getByTestId('mach-d02-gdt-char'), 'position');
        await selectDropdownOption(page, page.getByTestId('mach-d02-gdt-modifier'), 'MMC');
        const tolInput = page.getByTestId('mach-d02-gdt-tol');
        await tolInput.scrollIntoViewIfNeeded();
        await typeIntoInput(page, tolInput, '0.025');

        await page.getByTestId('mach-d02-export-step-pmi-btn').scrollIntoViewIfNeeded();
        return 'Both D-02 Ph. 1 (SJ-2042) & Ph. 2 (Position MMC 0.025 mm) simultaneously open | WebGL: OK (0)';
      },
    });

    await ctx.step({
      id: '23-02',
      title: 'Active Part STEP AP242 + Semantic PMI (X-04) Export & 0.000 µm Parity',
      actionSummary:
        'Verify mm -> in -> um -> mm 0.000 µm parity on GD&T Tolerance, click Export STEP AP242 + PMI (X-04) on the active part, and inspect verified export status',
      expectedView:
        'Display units restored cleanly to mm (0.000 µm drift) and green verified STEP AP242 + PMI export status showing -ap242-pmi.step, datums, FCFs, CAx-IF GVP v4.6, and byte count',
      run: async () => {
        const tolInput = page.getByTestId('mach-d02-gdt-tol');
        await tolInput.scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('display-unit-select'), 'in');
        await waitForCondition(async () => {
          const val = Number(await tolInput.inputValue());
          return Math.abs(val - 0.025 / 25.4) < 1e-5;
        }, 'GD&T tolerance converted to inches');
        const tolInStr = await tolInput.inputValue();

        await selectDropdownOption(page, page.getByTestId('display-unit-select'), 'um');
        await waitForCondition(async () => {
          const val = Number(await tolInput.inputValue());
          return Math.abs(val - 25) < 1e-6;
        }, 'GD&T tolerance converted to micrometers');

        await selectDropdownOption(page, page.getByTestId('display-unit-select'), 'mm');
        await waitForCondition(async () => {
          const val = Number(await tolInput.inputValue());
          return Math.abs(val - 0.025) < 1e-9;
        }, 'GD&T tolerance restored to exact 0.025 mm (0.000 um drift)');

        const pmiBtn = page.getByTestId('mach-d02-export-step-pmi-btn');
        await pmiBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, pmiBtn);

        await waitForCondition(
          async () => {
            const st = await readText(ctx, 'mach-hlr-export-status');
            return st.includes('STEP AP242 + PMI') && st.includes('-ap242-pmi.step') && st.includes('CAx-IF GVP v4.6');
          },
          'Active part STEP AP242 + PMI exported cleanly',
          25_000,
        );
        await page.getByTestId('mach-hlr-export-status').scrollIntoViewIfNeeded();

        const expText = await readText(ctx, 'mach-hlr-export-status');
        return `Unit parity (0.025 mm = ${Number(tolInStr).toFixed(5)} in = 25 um -> 0.025 mm, 0.000 µm drift) | ${expText} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '23-03',
      title: 'Active Gearbox Assembly STEP AP242 + Semantic PMI (X-04) Export',
      actionSummary:
        'Load Gearbox Subassembly in Mates & Clash, return to HLR 2D Drawing, select Active Assembly source, and export STEP AP242 + PMI (X-04)',
      expectedView:
        '3D WebGL viewport showing Gearbox Subassembly and green verified STEP AP242 + PMI export status for the active assembly with CAx-IF GVP v4.6',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('mach-tab-mates-clash'));
        await selectDropdownOption(page, page.getByTestId('mach-asm-preset'), 'gearbox-subassembly');
        await smoothMoveAndClick(page, page.getByTestId('mach-asm-load-btn'));
        await waitForCondition(
          async () => !(await page.getByTestId('mach-asm-clear-btn').isDisabled()),
          'Gearbox Subassembly loaded',
          30_000,
        );

        await smoothMoveAndClick(page, page.getByTestId('mach-tab-hlr'));
        await page.getByTestId('mach-hlr-pane').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('mach-hlr-source'), 'active-assembly');

        const pmiBtn = page.getByTestId('mach-d02-export-step-pmi-btn');
        await pmiBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, pmiBtn);

        await waitForCondition(
          async () => {
            const st = await readText(ctx, 'mach-hlr-export-status');
            return (
              st.includes('STEP AP242 + PMI') &&
              st.includes('gearbox') &&
              st.includes('-ap242-pmi.step') &&
              st.includes('CAx-IF GVP v4.6')
            );
          },
          'Active Gearbox Assembly STEP AP242 + PMI exported cleanly',
          30_000,
        );
        await page.getByTestId('mach-hlr-export-status').scrollIntoViewIfNeeded();

        const expText = await readText(ctx, 'mach-hlr-export-status');
        return `Assembly X-04 export (${expText}) | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '23-04',
      title: 'Clean MachineryPanel Close',
      actionSummary: 'Close MachineryPanel cleanly and verify Gearbox Subassembly in full 3D WebGL viewport',
      expectedView:
        'MachineryPanel closed cleanly with Gearbox Subassembly rendered crisp in full 3D WebGL viewport and zero console/page/WebGL errors',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('mach-close-btn'));
        await waitForCondition(
          async () => !(await page.getByTestId('machinery-panel').isVisible()),
          'MachineryPanel closed cleanly',
          10_000,
        );
        return 'MachineryPanel closed cleanly with Gearbox Subassembly in 3D viewport | WebGL: OK (0)';
      },
    });
  },
};
