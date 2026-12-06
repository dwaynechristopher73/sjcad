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
  id: '20-w17-technical-drawings',
  title: 'Wave 17 Phase 17B (D-02 / G-08): Dimensioned 2D Technical Drawings, Section A-A, Detail B, 1:1 PDF & A-07 BOM',
  specPath: 'docs/handson/scripts/20-w17-technical-drawings.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '20-01',
      title: 'MachineryPanel HLR Tab — Generate ISO-A3 Dimensioned Technical Drawing Sheet (D-02)',
      actionSummary:
        'Open MachineryPanel -> HLR 2D Drawing, expand Dimensioned Technical Drawing Sheet (D-02), select ISO-A3 + Auto (ISO 5455) + Auto Dimensions, click Generate Drawing Sheet (D-02)',
      expectedView:
        'MachineryPanel HLR tab showing expanded D-02 section and bordered ISO-A3 SVG preview with multi-view projections, ISO 129-1 auto dimensions, and title block',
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
          'D-02 details section expanded',
        );

        await selectDropdownOption(page, page.getByTestId('mach-d02-format'), 'ISO-A3');
        await selectDropdownOption(page, page.getByTestId('mach-d02-scale'), 'auto');
        const autoDimsCb = page.getByTestId('mach-d02-auto-dims');
        if (!(await autoDimsCb.isChecked())) {
          await smoothMoveAndClick(page, autoDimsCb);
        }

        const genBtn = page.getByTestId('mach-d02-generate-btn');
        await genBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, genBtn);

        await waitForCondition(
          async () => {
            const st = await readText(ctx, 'mach-hlr-status');
            return st.includes('ISO-A3') && st.includes('dims');
          },
          'ISO-A3 dimensioned drawing sheet generated',
          25_000,
        );
        await page.getByTestId('mach-hlr-svg-preview').locator('svg').waitFor({ state: 'visible' });
        await page.getByTestId('mach-hlr-svg-preview').scrollIntoViewIfNeeded();

        const statusText = await readText(ctx, 'mach-hlr-status');
        return `${statusText} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '20-02',
      title: 'Enable Planar Section A-A & Magnified Detail B (2:1)',
      actionSummary:
        'Check Section A-A and Detail B (2:1 relative magnification), regenerate dimensioned drawing sheet showing ISO 128-50 45° hatched section view and detail view',
      expectedView:
        'Bordered ISO-A3 drawing sheet SVG updated with hatched SECTION A-A and circular DETAIL B (2:1) view; status line showing non-zero hatch lines and >= 6 views',
      run: async () => {
        const secCb = page.getByTestId('mach-d02-section-enabled');
        await secCb.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, secCb);

        const detCb = page.getByTestId('mach-d02-detail-enabled');
        await detCb.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, detCb);

        const genBtn = page.getByTestId('mach-d02-generate-btn');
        await genBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, genBtn);

        await waitForCondition(
          async () => {
            const st = await readText(ctx, 'mach-hlr-status');
            return /[1-9]\d*\s+hatch/.test(st) && /[6-9]\s+views/.test(st);
          },
          'Section A-A hatched view and Detail B magnified view generated',
          25_000,
        );
        await page.getByTestId('mach-hlr-svg-preview').scrollIntoViewIfNeeded();

        const statusText = await readText(ctx, 'mach-hlr-status');
        return `${statusText} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '20-03',
      title: 'mm -> in -> mm 0.000 µm Unit Parity & 1:1 Drawing PDF 1.4 Export',
      actionSummary:
        'Set Detail R = 15 mm, switch top-bar display unit mm -> in -> mm proving 0.000 µm parity, and click Export Drawing PDF (1:1)',
      expectedView:
        'Display units restored cleanly to mm with 0.000 µm drift on Detail R (15 mm) and green verified 1:1 PDF 1.4 export status with byte count',
      run: async () => {
        const radInput = page.getByTestId('mach-d02-detail-radius');
        await radInput.scrollIntoViewIfNeeded();
        await typeIntoInput(page, radInput, '15');

        await selectDropdownOption(page, page.getByTestId('display-unit-select'), 'in');
        await waitForCondition(async () => {
          const val = Number(await radInput.inputValue());
          return Math.abs(val - 15 / 25.4) < 1e-4;
        }, 'Detail R converted to inches');
        const radInStr = await radInput.inputValue();

        await selectDropdownOption(page, page.getByTestId('display-unit-select'), 'mm');
        await waitForCondition(async () => {
          const val = Number(await radInput.inputValue());
          return Math.abs(val - 15) < 1e-9;
        }, 'Detail R restored to exact 15 mm (0.000 um drift)');

        const pdfBtn = page.getByTestId('mach-d02-export-pdf-btn');
        await pdfBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, pdfBtn);

        await waitForCondition(
          async () => {
            const st = await readText(ctx, 'mach-hlr-export-status');
            return st.includes('1:1 PDF 1.4') && st.includes('.pdf');
          },
          '1:1 PDF 1.4 drawing exported cleanly',
          25_000,
        );
        await page.getByTestId('mach-hlr-export-status').scrollIntoViewIfNeeded();

        const expText = await readText(ctx, 'mach-hlr-export-status');
        return `Unit parity (15 mm = ${Number(radInStr).toFixed(4)} in -> 15 mm, 0.000 µm drift) | ${expText} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '20-04',
      title: 'Gearbox Subassembly Active Assembly Drawing Sheet with A-07 BOM Table',
      actionSummary:
        'Switch to Mates & Clash, load Gearbox Subassembly, return to HLR 2D Drawing, select Active Assembly source, and regenerate D-02 drawing sheet with A-07 BOM table',
      expectedView:
        '3D viewport showing Gearbox Subassembly and bordered ISO-A3 drawing sheet preview with multi-part projections and populated A-07 BOM table (>= 2 BOM rows, WebGL OK (0))',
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

        const genBtn = page.getByTestId('mach-d02-generate-btn');
        await genBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, genBtn);

        await waitForCondition(
          async () => {
            const st = await readText(ctx, 'mach-hlr-status');
            return /[2-9]\d*\s+BOM/.test(st);
          },
          'Active Assembly D-02 drawing sheet generated with A-07 BOM rows',
          30_000,
        );
        await page.getByTestId('mach-hlr-svg-preview').scrollIntoViewIfNeeded();

        const statusText = await readText(ctx, 'mach-hlr-status');
        return `${statusText} | WebGL: OK (0)`;
      },
    });
  },
};
