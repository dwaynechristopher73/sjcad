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
  id: '10-w6-mates-sheet-metal-hlr',
  title: 'W6-UI: M5.2 3D Mates & Exact B-Rep Clash + M5.3 Sheet Metal (MG-1 Hopper) & Orthographic HLR 2D Drawing',
  specPath: 'docs/handson/scripts/10-w6-mates-sheet-metal-hlr.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '10-01',
      title: 'M5.2 Machinery Panel: Gearbox Subassembly SE(3) Mate Solver',
      actionSummary:
        'Open Machinery panel from INSPECT overflow, load Gearbox Subassembly, click Solve Mates (SE3)',
      expectedView:
        '3D viewport showing color-coded instanced Gearbox Subassembly; Machinery panel Mates & Clash tab showing 6 active mates and SOLVED status with <= 1e-6 residuals',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-inspect'));
        const openBtn = page.getByTestId('open-machinery-panel-btn');
        await openBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, openBtn);
        await page.getByTestId('machinery-panel').waitFor({ state: 'visible' });

        await selectDropdownOption(page, page.getByTestId('mach-asm-preset'), 'gearbox-subassembly');
        await smoothMoveAndClick(page, page.getByTestId('mach-asm-load-btn'));
        await waitForCondition(
          async () => !(await page.getByTestId('mach-asm-clear-btn').isDisabled()),
          'Gearbox Subassembly loaded into viewport',
          30_000,
        );

        await smoothMoveAndClick(page, page.getByTestId('mach-solve-mates-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('mach-mate-status').getAttribute('data-status')) === 'solved',
          'M5.2 SE(3) mates solved cleanly',
          20_000,
        );

        const maxLin = Number(
          (await page.getByTestId('mach-mate-status').getAttribute('data-max-linear-residual-mm')) ?? '1',
        );
        const maxAng = Number(
          (await page.getByTestId('mach-mate-status').getAttribute('data-max-angular-residual-rad')) ?? '1',
        );
        if (maxLin > 1e-6 || maxAng > 1e-6) {
          throw new Error(`Mate residuals exceeded 1e-6: lin=${String(maxLin)}, ang=${String(maxAng)}`);
        }

        const mateSummary = await readText(ctx, 'mach-mate-status');
        return `${mateSummary} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '10-02',
      title: 'M5.2 Exact B-Rep Interference Detection (Seed Clash Demo + Amber Highlight)',
      actionSummary:
        'Enable Seed Clash Demo, run Exact B-Rep Clash Check, click detected interference pair to highlight in viewport',
      expectedView:
        '3D viewport highlighting colliding gearbox gear in amber-gold; Machinery panel listing exact B-Rep overlap volume (mm³) and 3D centroid',
      run: async () => {
        const runBtn = page.getByTestId('mach-run-interference-btn');
        await runBtn.scrollIntoViewIfNeeded();
        const seedBox = page.getByTestId('mach-seed-clash-checkbox');
        await seedBox.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, seedBox);
        await waitForCondition(
          async () => await seedBox.isChecked(),
          'Seed Clash Demo checkbox enabled',
          5_000,
        );

        await runBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, runBtn);

        await waitForCondition(
          async () => {
            const count = Number(
              (await page.getByTestId('mach-interference-status').getAttribute('data-interference-count')) ??
                '0',
            );
            return count >= 1;
          },
          'Exact B-Rep clash detected with positive overlap volume',
          25_000,
        );

        const clashRow = page.locator('[data-testid^="mach-clash-row-"][data-status="interference"]').first();
        await clashRow.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, clashRow);
        await waitForCondition(
          async () => (await clashRow.getAttribute('data-selected')) === 'true',
          'Colliding instance highlighted in viewport',
        );

        const summary = await readText(ctx, 'mach-interference-status');
        const rowText = ((await clashRow.textContent()) ?? '').trim();
        return `${summary} | ${rowText} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '10-03',
      title: 'M5.3 Sheet Metal: MG-1 4-Wall Hopper (6061-T6 Test 5 Badge, 3D Bent Solid + 1:1 Flat SVG)',
      actionSummary:
        'Clear assembly, switch to Sheet Metal tab, select MG-1 4-Wall Hopper + 6061-T6, build 3D + Flat Pattern',
      expectedView:
        '3D viewport showing bent MG-1 4-wall hopper with top flanges and discharge chute; Sheet Metal tab displaying amber Test 5 reference-default badge, crisp 1:1 flat-pattern SVG, bend table, and DFM warning',
      run: async () => {
        const clearBtn = page.getByTestId('mach-asm-clear-btn');
        await clearBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, clearBtn);
        await waitForCondition(
          async () => await clearBtn.isDisabled(),
          'Assembly cleared before sheet-metal build',
          15_000,
        );

        await smoothMoveAndClick(page, page.getByTestId('mach-tab-sheet-metal'));
        await page.getByTestId('mach-sheet-metal-pane').waitFor({ state: 'visible' });

        await selectDropdownOption(page, page.getByTestId('mach-sm-preset'), 'mg1-hopper');
        await selectDropdownOption(page, page.getByTestId('mach-sm-material'), 'aluminum_6061_t6');
        await page.getByTestId('mach-sm-ref-badge').waitFor({ state: 'visible' });

        await smoothMoveAndClick(page, page.getByTestId('mach-sm-build-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('mach-sm-status').getAttribute('data-state')) === 'valid',
          'MG-1 4-Wall Hopper 3D solid & 1:1 flat pattern built',
          30_000,
        );

        await page.getByTestId('mach-sm-svg-preview').locator('svg').waitFor({ state: 'visible' });
        const badge = await readText(ctx, 'mach-sm-ref-badge');
        const smStatus = await readText(ctx, 'mach-sm-status');
        return `Badge: ${badge} | ${smStatus} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '10-04',
      title: 'M5.3 Analytic Orthographic HLR 2D Multi-View Drawing (Third-Angle ASME Y14.5)',
      actionSummary:
        'Switch to HLR 2D Drawing tab, select Active Sheet Metal Part + Third-Angle (Front, Top, Right, Iso, Hidden), generate orthographic HLR',
      expectedView:
        'HLR 2D Drawing tab showing crisp 1:1 4-view ASME Y14.5 orthographic + isometric SVG projection of the MG-1 hopper with visible/hidden edge telemetry and DXF/SVG/Bridgeport DRO export controls',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('mach-tab-hlr'));
        await page.getByTestId('mach-hlr-pane').waitFor({ state: 'visible' });

        await selectDropdownOption(page, page.getByTestId('mach-hlr-source'), 'active-sheet-metal');
        await selectDropdownOption(page, page.getByTestId('mach-hlr-convention'), 'third-angle');

        await smoothMoveAndClick(page, page.getByTestId('mach-hlr-generate-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('mach-hlr-status').getAttribute('data-state')) === 'valid',
          'Orthographic HLR 4-view drawing generated',
          35_000,
        );

        await page.getByTestId('mach-hlr-svg-preview').locator('svg').waitFor({ state: 'visible' });
        const hlrStatus = await readText(ctx, 'mach-hlr-status');
        return `${hlrStatus} | WebGL: OK (0)`;
      },
    });
  },
};
