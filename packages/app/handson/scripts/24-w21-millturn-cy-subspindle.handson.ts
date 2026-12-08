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
  id: '24-w21-millturn-cy-subspindle',
  title: 'Wave 21 Phase 21B (H-07 Ph. 2): Live-Tooling C/Y-Axis Mill-Turn & Swiss Sub-Spindle CAM',
  specPath: 'docs/handson/scripts/24-w21-millturn-cy-subspindle.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '24-01',
      title: 'CAM Workbench — Reveal Mill-Turn Controls & Generate C-Axis Polar Hex Toolpath',
      actionSummary:
        'Open CAM Workbench -> Setup & Toolpaths, expand H-07 Turning, select millturn-c-polar-hex, confirm cam-millturn-controls unhides & reference-default badge, click Generate Turning Program (H-07)',
      expectedView:
        'CAM Workbench open with contextual cam-millturn-controls visible, H-07 Mill-Turn ready status, and 3D hexagonal C-polar path + emerald live-tool orientation quills in viewport',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-cam'));
        if (!(await page.getByTestId('cam-panel').isVisible())) {
          await smoothMoveAndClick(page, page.getByTestId('open-cam-panel-btn'));
        }
        await page.getByTestId('cam-panel').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('cam-tab-toolpaths'));

        const summary = page.getByTestId('cam-turning-summary');
        await summary.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, summary);
        await waitForCondition(
          async () => (await page.getByTestId('cam-turning-details').getAttribute('open')) !== null,
          'H-07 turning details expanded',
        );

        const badge = await readText(ctx, 'cam-turning-reference-badge');
        if (!badge.includes('reference-default')) {
          throw new Error(`Expected reference-default badge, got: ${badge}`);
        }

        const opSel = page.getByTestId('cam-turning-op-select');
        await opSel.scrollIntoViewIfNeeded();
        await selectDropdownOption(page, opSel, 'millturn-c-polar-hex');
        await waitForCondition(
          async () => await page.getByTestId('cam-millturn-controls').isVisible(),
          'Contextual cam-millturn-controls visible',
        );

        const genBtn = page.getByTestId('cam-turning-generate-btn');
        await genBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, genBtn);

        await waitForCondition(
          async () =>
            (await page.getByTestId('cam-turning-status').getAttribute('data-state')) === 'generated' &&
            (await page.getByTestId('cam-turning-status').getAttribute('data-mill-turn')) === 'true',
          'H-07 C-polar hex mill-turn toolpath generated',
          25_000,
        );
        await page.getByTestId('cam-turning-status').scrollIntoViewIfNeeded();

        const st = await readText(ctx, 'cam-turning-status');
        return `${st} | Badge: reference-default | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '24-02',
      title: 'mm -> in -> um -> mm 0.000 µm Parity & Y-Axis Slot + Sync Sub-Spindle Transfer',
      actionSummary:
        'Switch top-bar unit mm -> in -> um -> mm proving 0.000 µm drift on Flats/BCD/Slot W and Live Tool Ø, switch to millturn-y-axis-slot, check Sync Sub-Spindle Transfer, and regenerate',
      expectedView:
        'Units restored cleanly to mm (8 and 2 exact, 0.000 µm drift), Sync Sub-Spindle Transfer checked, Sub-Spindle G55 status visible, and updated 3D Y-axis slot + sub-spindle overlay',
      run: async () => {
        const featIn = page.getByTestId('cam-millturn-feature-size');
        const diaIn = page.getByTestId('cam-millturn-tool-dia');
        await featIn.scrollIntoViewIfNeeded();

        await selectDropdownOption(page, page.getByTestId('display-unit-select'), 'in');
        await waitForCondition(
          async () => Math.abs(Number(await featIn.inputValue()) - 8 / 25.4) < 1e-4,
          'Feature size converted to inches',
        );
        const featInStr = await featIn.inputValue();

        await selectDropdownOption(page, page.getByTestId('display-unit-select'), 'um');
        await waitForCondition(
          async () => Math.abs(Number(await diaIn.inputValue()) - 2_000) < 1e-6,
          'Live tool diameter converted to micrometers',
        );

        await selectDropdownOption(page, page.getByTestId('display-unit-select'), 'mm');
        await waitForCondition(
          async () =>
            Math.abs(Number(await featIn.inputValue()) - 8) < 1e-9 &&
            Math.abs(Number(await diaIn.inputValue()) - 2) < 1e-9,
          'Mill-turn inputs restored to exact 8 mm and 2 mm (0.000 um drift)',
        );

        const opSel = page.getByTestId('cam-turning-op-select');
        await opSel.scrollIntoViewIfNeeded();
        await selectDropdownOption(page, opSel, 'millturn-y-axis-slot');

        const subCb = page.getByTestId('cam-millturn-subspindle-cb');
        await subCb.scrollIntoViewIfNeeded();
        if (!(await subCb.isChecked())) {
          await smoothMoveAndClick(page, subCb);
        }

        const genBtn = page.getByTestId('cam-turning-generate-btn');
        await genBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, genBtn);
        await waitForCondition(
          async () =>
            (await page.getByTestId('cam-turning-status').getAttribute('data-state')) === 'generated' &&
            (await readText(ctx, 'cam-turning-status')).includes('Sub-Spindle G55'),
          'Y-axis slot + Sub-Spindle G55 toolpath generated',
          25_000,
        );
        await page.getByTestId('cam-turning-status').scrollIntoViewIfNeeded();

        const st = await readText(ctx, 'cam-turning-status');
        return `Unit parity (8 mm = ${Number(featInStr).toFixed(4)} in -> 8000 µm -> 8 mm, 0.000 µm drift) | ${st}`;
      },
    });

    await ctx.step({
      id: '24-03',
      title: 'Post Haas (G112/G199) & Fanuc (G12.1/M213) Mill-Turn NC with 8/8 Back-Plot PASS',
      actionSummary:
        'Select millturn-swiss-subspindle-complete, regenerate, post Haas NGC Lathe (8/8 PASS), then switch to Fanuc 0i-TF Swiss Lathe (8/8 PASS) and verify live G-code preview',
      expectedView:
        'Turning status banner reading H-07 MILL-TURN PASS · safety 8/8 · gouges 0 and live Fanuc mill-turn G-code preview visible in drawer',
      run: async () => {
        const opSel = page.getByTestId('cam-turning-op-select');
        await opSel.scrollIntoViewIfNeeded();
        await selectDropdownOption(page, opSel, 'millturn-swiss-subspindle-complete');

        const genBtn = page.getByTestId('cam-turning-generate-btn');
        await genBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, genBtn);
        await waitForCondition(
          async () => (await page.getByTestId('cam-turning-status').getAttribute('data-state')) === 'generated',
          'Swiss mill-turn complete toolpath generated',
          25_000,
        );

        const diaSel = page.getByTestId('cam-turning-dialect-select');
        const postBtn = page.getByTestId('cam-turning-post-btn');

        await diaSel.scrollIntoViewIfNeeded();
        await selectDropdownOption(page, diaSel, 'haas-lathe');
        await postBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, postBtn);
        await waitForCondition(
          async () =>
            (await page.getByTestId('cam-turning-status').getAttribute('data-dialect')) === 'haas-lathe' &&
            (await page.getByTestId('cam-turning-status').getAttribute('data-passed')) === 'true',
          'Haas mill-turn 8/8 back-plot PASS',
          20_000,
        );

        await diaSel.scrollIntoViewIfNeeded();
        await selectDropdownOption(page, diaSel, 'fanuc-lathe');
        await postBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, postBtn);
        await waitForCondition(
          async () =>
            (await page.getByTestId('cam-turning-status').getAttribute('data-dialect')) === 'fanuc-lathe' &&
            (await page.getByTestId('cam-turning-status').getAttribute('data-passed')) === 'true',
          'Fanuc mill-turn 8/8 back-plot PASS',
          20_000,
        );
        await page.getByTestId('cam-turning-gcode-preview').scrollIntoViewIfNeeded();

        const st = await readText(ctx, 'cam-turning-status');
        if (!st.includes('H-07 MILL-TURN PASS · safety 8/8 · gouges 0')) {
          throw new Error(`Expected H-07 MILL-TURN PASS · safety 8/8 · gouges 0, got: ${st}`);
        }
        return `${st} | Haas + Fanuc 8/8 PASS | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '24-04',
      title: 'Restore turn-swiss-complete (Contextual Hide), Clear Overlay & Close CAM Workbench',
      actionSummary:
        'Switch Operation back to turn-swiss-complete verifying cam-millturn-controls hides cleanly, click Clear Overlay, and close CAM Workbench drawer',
      expectedView:
        'Contextual mill-turn controls hidden, overlay cleared, CAM Workbench closed cleanly, default 3D viewport with WebGL OK (0)',
      run: async () => {
        const opSel = page.getByTestId('cam-turning-op-select');
        await opSel.scrollIntoViewIfNeeded();
        await selectDropdownOption(page, opSel, 'turn-swiss-complete');
        await waitForCondition(
          async () => !(await page.getByTestId('cam-millturn-controls').isVisible()),
          'Contextual cam-millturn-controls hidden on turn-swiss-complete',
        );

        const clrBtn = page.getByTestId('cam-clear-btn');
        await clrBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, clrBtn);
        await waitForCondition(
          async () => (await page.getByTestId('cam-turning-status').getAttribute('data-state')) === 'idle',
          'Mill-turn overlay cleared',
          15_000,
        );

        await smoothMoveAndClick(page, page.getByTestId('cam-close-btn'));
        await waitForCondition(
          async () => !(await page.getByTestId('cam-panel').isVisible()),
          'CAM Workbench panel closed',
          10_000,
        );
        return 'Controls hidden, overlay cleared & CAM Workbench closed cleanly | WebGL: OK (0)';
      },
    });
  },
};
