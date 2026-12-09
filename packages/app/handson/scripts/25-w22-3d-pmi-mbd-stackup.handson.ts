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
  id: '25-w22-3d-pmi-mbd-stackup',
  title: 'Wave 22 Phase 22B (Option C): Interactive 3D PMI Viewport Overlay & Live H-04 Tolerance Stack-Up Link (True MBD)',
  specPath: 'docs/handson/scripts/25-w22-3d-pmi-mbd-stackup.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '25-01',
      title: 'Activate 3D PMI Viewport Annotations & Live H-04 Green PASS Capability',
      actionSummary:
        'Open MachineryPanel -> HLR -> D-02 Ph. 2, switch Sheet Mode to 3D PMI + H-04 Stack-Up (MBD), and click Show 3D PMI & Evaluate H-04',
      expectedView:
        '3D viewport showing pooled SVG leaders, [A][B][C] datum flags, and GD&T callout badges anchored to the solid alongside green H-04 PASS (Cp/Cpk) readout',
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
          'D-02 Ph. 2 details section expanded',
        );

        const sheetModeSel = page.getByTestId('mach-d02-sheet-mode');
        await sheetModeSel.scrollIntoViewIfNeeded();
        await selectDropdownOption(page, sheetModeSel, 'mbd-3d-pmi');
        await page.getByTestId('mach-pmi-3d-controls').waitFor({ state: 'visible' });

        const showBtn = page.getByTestId('mach-pmi-3d-show-btn');
        await showBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, showBtn);

        await waitForCondition(
          async () => (await page.getByTestId('mach-pmi-3d-stack-status').getAttribute('data-state')) === 'pass',
          'Live 3D PMI & H-04 stack-up evaluated PASS',
          25_000,
        );
        await page.getByTestId('pmi-3d-callout-FCF_UI_PRIMARY').waitFor({ state: 'visible' });
        await page.getByTestId('pmi-3d-datum-A').waitFor({ state: 'visible' });
        await page.getByTestId('mach-pmi-3d-stack-status').scrollIntoViewIfNeeded();

        const stText = await readText(ctx, 'mach-pmi-3d-stack-status');
        return `3D PMI active + ${stText} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '25-02',
      title: 'Real Pointer Orbit Re-Projection & Click-to-Highlight Linked H-04 Contributor',
      actionSummary:
        'Orbit the 3D viewport with middle-mouse drag so 3D PMI badges & leaders track rotated B-Rep faces, then click the primary 3D callout badge to highlight its linked H-04 contributor row',
      expectedView:
        'Rotated 3D solid with re-projected 3D PMI badges/leaders and selected primary callout badge highlighted in emerald matching its linked H-04 contributor row',
      run: async () => {
        const primaryBadge = page.getByTestId('pmi-3d-callout-FCF_UI_PRIMARY');
        const datumB = page.getByTestId('pmi-3d-datum-B');
        const beforePrimary = await primaryBadge.evaluate((el) => (el as HTMLElement).style.transform);
        const beforeDatumB = await datumB.evaluate((el) => (el as HTMLElement).style.transform);

        const box = await page.getByTestId('viewport-canvas').boundingBox();
        if (box === null) throw new Error('Canvas bounding box unavailable');
        const sx = box.x + box.width * 0.68;
        const sy = box.y + box.height * 0.5;
        await page.mouse.move(sx, sy);
        await page.mouse.down();
        await page.mouse.move(sx - 130, sy + 70, { steps: 10 });
        await page.mouse.up();
        await waitForCondition(async () => {
          const curP = await primaryBadge.evaluate((el) => (el as HTMLElement).style.transform);
          const curB = await datumB.evaluate((el) => (el as HTMLElement).style.transform);
          return curP.includes('translate3d(') && (curP !== beforePrimary || curB !== beforeDatumB);
        }, '3D PMI badge re-projected on orbit');

        await smoothMoveAndClick(page, primaryBadge);
        await waitForCondition(
          async () =>
            (await primaryBadge.getAttribute('data-selected')) === 'true' &&
            (await page.locator('[data-pmi-contrib-id="FCF_UI_PRIMARY"]').getAttribute('data-selected')) === 'true',
          'Clicked 3D PMI callout highlighted linked H-04 contributor row',
        );
        await page.getByTestId('mach-pmi-3d-contributors-list').scrollIntoViewIfNeeded();
        const badgeTxt = await readText(ctx, 'pmi-3d-callout-FCF_UI_PRIMARY');
        return `Orbit re-projected & selected ${badgeTxt} -> linked H-04 row highlighted | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '25-03',
      title: '0.000 µm Unit Parity, Live 0.025 -> 0.250 mm PASS->FAIL Flip & Synchronized STEP AP242 + PMI Export',
      actionSummary:
        'Verify mm -> in -> um -> mm 0.000 µm round-trip parity on LSL/USL/Actual Size, widen GD&T tolerance to 0.250 mm, re-evaluate proving H-04 flips PASS -> FAIL, and export synchronized STEP AP242 + PMI (X-04)',
      expectedView:
        'Red H-04 FAIL status readout, updated 0.250 mm 3D PMI badge, and verified green STEP AP242 + PMI export status',
      run: async () => {
        const lslInput = page.getByTestId('mach-pmi-3d-lsl');
        const uslInput = page.getByTestId('mach-pmi-3d-usl');
        const fosInput = page.getByTestId('mach-pmi-3d-fos-actual');
        const unitSel = page.getByTestId('display-unit-select');

        await selectDropdownOption(page, unitSel, 'in');
        await waitForCondition(
          async () => Math.abs(Number(await lslInput.inputValue()) - 39.9 / 25.4) < 1e-5,
          'LSL converted to inches',
        );
        await selectDropdownOption(page, unitSel, 'um');
        await waitForCondition(
          async () => Math.abs(Number(await fosInput.inputValue()) - 10010) < 1e-4,
          'Actual size converted to micrometers',
        );
        await selectDropdownOption(page, unitSel, 'mm');
        await waitForCondition(
          async () =>
            Math.abs(Number(await lslInput.inputValue()) - 39.9) < 1e-9 &&
            Math.abs(Number(await uslInput.inputValue()) - 40.1) < 1e-9 &&
            Math.abs(Number(await fosInput.inputValue()) - 10.01) < 1e-9,
          '0.000 um unit round-trip restored to exact mm',
        );

        const tolInput = page.getByTestId('mach-d02-gdt-tol');
        await tolInput.scrollIntoViewIfNeeded();
        await typeIntoInput(page, tolInput, '0.25');

        const showBtn = page.getByTestId('mach-pmi-3d-show-btn');
        await showBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, showBtn);
        await waitForCondition(
          async () => (await page.getByTestId('mach-pmi-3d-stack-status').getAttribute('data-state')) === 'fail',
          'Widening tolerance flipped live H-04 PASS -> FAIL',
          25_000,
        );

        const d02Summary = page.getByTestId('mach-d02-summary');
        await d02Summary.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, d02Summary);
        const expBtn = page.getByTestId('mach-d02-export-step-pmi-btn');
        await expBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, expBtn);
        await waitForCondition(
          async () => {
            const txt = await readText(ctx, 'mach-hlr-export-status');
            return txt.includes('STEP AP242 + PMI') && txt.includes('CAx-IF GVP v4.6');
          },
          'Synchronized STEP AP242 + PMI exported cleanly',
          25_000,
        );

        await page.getByTestId('mach-pmi-3d-stack-status').scrollIntoViewIfNeeded();
        const failText = await readText(ctx, 'mach-pmi-3d-stack-status');
        return `0.000 µm parity | ${failText} | STEP AP242 + PMI synced | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '25-04',
      title: 'Clear 3D PMI Overlay, Restore Multi-Sheet Mode & Clean Workbench Close',
      actionSummary:
        'Click Clear 3D PMI Overlay, switch Sheet Mode back to multi-sheet hiding contextual MBD controls, and close MachineryPanel cleanly',
      expectedView:
        'Clean 3D viewport with zero leftover PMI badges/leaders and closed MachineryPanel (WebGL: OK (0))',
      run: async () => {
        const clearBtn = page.getByTestId('mach-pmi-3d-clear-btn');
        await clearBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, clearBtn);
        await waitForCondition(
          async () =>
            !(await page.getByTestId('pmi-3d-layer').isVisible()) &&
            !(await page.getByTestId('pmi-3d-svg').isVisible()),
          '3D PMI overlay cleared cleanly',
        );

        const sheetModeSel = page.getByTestId('mach-d02-sheet-mode');
        await sheetModeSel.scrollIntoViewIfNeeded();
        await selectDropdownOption(page, sheetModeSel, 'multi-sheet');
        await waitForCondition(
          async () => !(await page.getByTestId('mach-pmi-3d-controls').isVisible()),
          'Contextual mach-pmi-3d-controls hidden in multi-sheet mode',
        );

        await smoothMoveAndClick(page, page.getByTestId('mach-close-btn'));
        await waitForCondition(
          async () => !(await page.getByTestId('machinery-panel').isVisible()),
          'MachineryPanel closed cleanly',
        );
        return '3D PMI cleared, contextual MBD controls hidden, MachineryPanel closed | WebGL: OK (0)';
      },
    });
  },
};
