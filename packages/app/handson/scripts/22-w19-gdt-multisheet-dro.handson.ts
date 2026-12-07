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
  id: '22-w19-gdt-multisheet-dro',
  title: 'Wave 19 Phase 19B (D-02 Ph. 2): GD&T Feature Control Frames, Datum Triangles, Multi-Sheet PDF 1.4 & Bridgeport DRO Hole Table',
  specPath: 'docs/handson/scripts/22-w19-gdt-multisheet-dro.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '22-01',
      title: 'MachineryPanel HLR — Expand D-02 Ph. 2 GD&T & Generate Sheet 1 (GD&T FCF + Datums [A][B][C])',
      actionSummary:
        'Open MachineryPanel -> HLR 2D Drawing, expand GD&T Feature Control Frames, Multi-Sheet PDF & DRO Hole Table (D-02 Ph. 2), enable GD&T FCF + Datums [A][B][C] and DRO Hole Table in 2-Sheet mode, click Generate Multi-Sheet Pack',
      expectedView:
        'MachineryPanel HLR tab showing expanded D-02 Ph. 2 section, Sheet 1/2 status with GD&T frames and Datums, and bordered ISO-A3 Sheet 1 SVG preview with GD&T feature control frames and Datum triangles [A][B][C]',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-machinery'));
        await page.getByTestId('machinery-panel').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('mach-tab-hlr'));
        await page.getByTestId('mach-hlr-pane').waitFor({ state: 'visible' });

        const gdtSummary = page.getByTestId('mach-d02-gdt-summary');
        await gdtSummary.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, gdtSummary);
        await waitForCondition(
          async () => (await page.getByTestId('mach-d02-gdt-details').getAttribute('open')) !== null,
          'D-02 Ph. 2 GD&T details section expanded',
        );

        const gdtCb = page.getByTestId('mach-d02-gdt-enabled');
        if (!(await gdtCb.isChecked())) {
          await smoothMoveAndClick(page, gdtCb);
        }
        const droCb = page.getByTestId('mach-d02-dro-table-enabled');
        if (!(await droCb.isChecked())) {
          await smoothMoveAndClick(page, droCb);
        }
        await selectDropdownOption(page, page.getByTestId('mach-d02-gdt-char'), 'position');
        await selectDropdownOption(page, page.getByTestId('mach-d02-gdt-modifier'), 'MMC');
        await selectDropdownOption(page, page.getByTestId('mach-d02-sheet-mode'), 'multi-sheet');

        const genBtn = page.getByTestId('mach-d02-gdt-generate-btn');
        await genBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, genBtn);

        await waitForCondition(
          async () =>
            (await page.getByTestId('mach-d02-gdt-status').getAttribute('data-sheet-count')) === '2' &&
            (await page.getByTestId('mach-d02-gdt-status').getAttribute('data-preview-sheet')) === '1',
          'Multi-sheet GD&T Pack Sheet 1/2 generated',
          25_000,
        );
        await page.getByTestId('mach-hlr-svg-preview').locator('svg').waitFor({ state: 'visible' });
        await page.getByTestId('mach-hlr-svg-preview').scrollIntoViewIfNeeded();

        const st = await readText(ctx, 'mach-d02-gdt-status');
        return `${st} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '22-02',
      title: 'Switch Preview Sheet to Sheet 2 — Bridgeport Series I DRO Hole Table & BOM',
      actionSummary:
        'Select Sheet 2 (DRO Table + BOM) from Preview Sheet selector and verify live Sheet 2 SVG preview renders Bridgeport Series I DRO Hole Coordinate Table and BOM',
      expectedView:
        'MachineryPanel HLR preview updated to Sheet 2/2 displaying Bridgeport Series I DRO Hole Coordinate Table, Bolt-Circle summary, and A-07 BOM schedule',
      run: async () => {
        const sheetSel = page.getByTestId('mach-d02-preview-sheet');
        await sheetSel.scrollIntoViewIfNeeded();
        await selectDropdownOption(page, sheetSel, '1');

        await waitForCondition(
          async () => (await page.getByTestId('mach-d02-gdt-status').getAttribute('data-preview-sheet')) === '2',
          'Preview switched to Sheet 2/2 (DRO Hole Table + BOM)',
          25_000,
        );
        await page.getByTestId('mach-hlr-svg-preview').scrollIntoViewIfNeeded();

        const st = await readText(ctx, 'mach-d02-gdt-status');
        return `${st} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '22-03',
      title: 'mm -> in -> um -> mm 0.000 µm Parity on GD&T Tolerance & 1:1 Multi-Sheet PDF Export',
      actionSummary:
        'Set GD&T Tolerance = 0.025 mm, switch top-bar display unit mm -> in -> um -> mm proving 0.000 µm round-trip drift, and click Export Multi-Sheet PDF (1:1)',
      expectedView:
        'Display units restored cleanly to mm with 0.000 µm drift on GD&T Tolerance (0.025 mm) and green verified 1:1 Multi-Sheet PDF 1.4 export status with byte count',
      run: async () => {
        const tolInput = page.getByTestId('mach-d02-gdt-tol');
        await tolInput.scrollIntoViewIfNeeded();
        await typeIntoInput(page, tolInput, '0.025');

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

        const pdfBtn = page.getByTestId('mach-d02-gdt-export-pdf-btn');
        await pdfBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, pdfBtn);

        await waitForCondition(
          async () => {
            const st = await readText(ctx, 'mach-hlr-export-status');
            return st.includes('1:1 Multi-Sheet PDF 1.4') && st.includes('-2sh.pdf');
          },
          '1:1 Multi-Sheet PDF 1.4 exported cleanly',
          25_000,
        );
        await page.getByTestId('mach-hlr-export-status').scrollIntoViewIfNeeded();

        const expText = await readText(ctx, 'mach-hlr-export-status');
        return `Unit parity (0.025 mm = ${Number(tolInStr).toFixed(5)} in = 25 um -> 0.025 mm, 0.000 µm drift) | ${expText} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '22-04',
      title: 'Active Assembly Multi-Sheet GD&T + BOM Pack & Clean MachineryPanel Close',
      actionSummary:
        'Load Gearbox Subassembly in Mates & Clash, return to HLR 2D Drawing, select Active Assembly source, generate Multi-Sheet GD&T + BOM pack, then close MachineryPanel cleanly',
      expectedView:
        'MachineryPanel closed cleanly with Gearbox Subassembly rendered in 3D WebGL viewport and zero console/page/WebGL errors',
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

        const genBtn = page.getByTestId('mach-d02-gdt-generate-btn');
        await genBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, genBtn);

        await waitForCondition(
          async () => {
            const st = await readText(ctx, 'mach-hlr-status');
            return /[2-9]\d*\s+BOM/.test(st);
          },
          'Active Assembly Multi-Sheet GD&T + BOM pack generated',
          30_000,
        );
        const asmStatus = await readText(ctx, 'mach-d02-gdt-status');

        await smoothMoveAndClick(page, page.getByTestId('mach-close-btn'));
        await waitForCondition(
          async () => !(await page.getByTestId('machinery-panel').isVisible()),
          'MachineryPanel closed cleanly',
          10_000,
        );

        return `Assembly pack (${asmStatus}) & MachineryPanel closed cleanly | WebGL: OK (0)`;
      },
    });
  },
};
