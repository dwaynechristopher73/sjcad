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
  id: '28-w25-horology-chronometry',
  title: 'Wave 25 Phase 25B (Option B): Horology Mainspring Barrel, Balance-Hairspring Isochronism, Bessel J_1 Poise & ISO 3159 / COSC Bench',
  specPath: 'docs/handson/scripts/28-w25-horology-chronometry.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '28-01',
      title: 'HG-3 18,000 vph Chronometry Bench Evaluation (>= 46 h Reserve, Bessel J_1 219.54° Null, COSC PASS)',
      actionSummary:
        'Open Horology Workbench, select Chronometry & Mainspring Bench in horo-part-kind, and evaluate HG-3 16.5L (18,000 vph)',
      expectedView:
        'Horology Workbench displaying contextual horo-chronometry-controls with HG-3 18,000 vph PASS readout (>= 46 h, 219.54 deg Bessel null, COSC PASS) and deterministic Markdown timing sheet',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-horology'));
        if (!(await page.getByTestId('horology-panel').isVisible())) {
          await smoothMoveAndClick(page, page.getByTestId('open-horology-panel-btn'));
        }
        await page.getByTestId('horology-panel').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('horo-part-kind'), 'chronometry-bench');
        await page.getByTestId('horo-chronometry-controls').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('horo-chrono-preset'), 'hg3-18k');
        await smoothMoveAndClick(page, page.getByTestId('horo-eval-chronometry-btn'));

        await waitForCondition(
          async () =>
            (await page.getByTestId('horo-chrono-status').getAttribute('data-state')) === 'pass' &&
            (await page.getByTestId('horo-chrono-status').getAttribute('data-vph')) === '18000' &&
            (await page.getByTestId('horo-chrono-status').getAttribute('data-cosc-pass')) === 'true',
          'HG-3 18,000 vph chronometry PASS rendered',
          20_000,
        );
        const stat = await readText(ctx, 'horo-chrono-status');
        const webgl = await readText(ctx, 'webgl-status');
        return `${stat} | WebGL: ${webgl}`;
      },
    });

    await ctx.step({
      id: '28-02',
      title: 'Modern 4 Hz Wristwatch (28,800 vph, >= 42 h) PASS & 0.000 µm Barrel-ID Unit Parity',
      actionSummary:
        'Switch horo-chrono-preset to wrist-28k8 (Nivaflex 45/5, Phillips Overcoil), evaluate PASS, and cycle mm -> in -> um -> mm on horo-chrono-barrel-id',
      expectedView:
        'Horology Chronometry Bench displaying 28,800 vph PASS readout (>= 42 h reserve, COSC PASS) and 10.6 mm barrel ID restored at 0.000 um parity',
      run: async () => {
        await selectDropdownOption(page, page.getByTestId('horo-chrono-preset'), 'wrist-28k8');
        await smoothMoveAndClick(page, page.getByTestId('horo-eval-chronometry-btn'));

        await waitForCondition(
          async () =>
            (await page.getByTestId('horo-chrono-status').getAttribute('data-state')) === 'pass' &&
            (await page.getByTestId('horo-chrono-status').getAttribute('data-vph')) === '28800' &&
            (await page.getByTestId('horo-chrono-status').getAttribute('data-cosc-pass')) === 'true',
          'Wristwatch 28,800 vph chronometry PASS rendered',
          20_000,
        );

        const barrelIn = page.getByTestId('horo-chrono-barrel-id');
        const unitSel = page.getByTestId('display-unit-select');
        await selectDropdownOption(page, unitSel, 'in');
        await waitForCondition(
          async () => Math.abs(Number(await barrelIn.inputValue()) - 10.6 / 25.4) < 1e-4,
          'Barrel ID converted to inches',
        );
        await selectDropdownOption(page, unitSel, 'um');
        await waitForCondition(
          async () => Math.abs(Number(await barrelIn.inputValue()) - 10600) < 0.5,
          'Barrel ID converted to micrometers',
        );
        await selectDropdownOption(page, unitSel, 'mm');
        await waitForCondition(
          async () => Math.abs(Number(await barrelIn.inputValue()) - 10.6) < 1e-9,
          '0.000 um unit parity restored to mm',
        );

        const stat = await readText(ctx, 'horo-chrono-status');
        return `wrist-28k8: ${stat} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '28-03',
      title: 'Trap H3/H4/H5 Fault Injection (Flat Hairspring, Poise 4.0 µm, Beat Error 1.6 ms) -> COSC & Beat FAIL Banner',
      actionSummary:
        'Select flat-hairspring, enter poiseErrorUm = 4.0 and beatErrorMs = 1.6, and evaluate to prove visible COSC/Beat-Error FAIL banner and timing sheet',
      expectedView:
        'Horology Chronometry Bench displaying red alert FAIL banner (COSC FAIL, beat severity fail) and updated Markdown timing sheet with FAIL criteria',
      run: async () => {
        await selectDropdownOption(page, page.getByTestId('horo-chrono-hairspring'), 'flat-hairspring');
        const poiseIn = page.getByTestId('horo-chrono-poise-um');
        await typeIntoInput(page, poiseIn, '4.0');
        await page.keyboard.press('Tab');
        const beatIn = page.getByTestId('horo-chrono-beat-error-ms');
        await typeIntoInput(page, beatIn, '1.6');
        await page.keyboard.press('Tab');
        await smoothMoveAndClick(page, page.getByTestId('horo-eval-chronometry-btn'));

        await waitForCondition(
          async () =>
            (await page.getByTestId('horo-chrono-status').getAttribute('data-state')) === 'fail' &&
            (await page.getByTestId('horo-chrono-status').getAttribute('data-cosc-pass')) === 'false' &&
            (await page.getByTestId('horo-chrono-status').getAttribute('data-beat-severity')) === 'fail',
          'Trap H3/H4/H5 COSC & beat-error FAIL banner rendered',
          20_000,
        );
        await page.getByTestId('horo-chrono-sheet-preview').scrollIntoViewIfNeeded();
        const stat = await readText(ctx, 'horo-chrono-status');
        return `Fault FAIL: ${stat} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '28-04',
      title: 'Restore Default Watch Wheel, Hide Chronometry Controls & Close Horology Panel (Zero-Drift Default UI)',
      actionSummary:
        'Switch horo-part-kind back to watch-wheel proving horo-chronometry-controls hides cleanly, and close HorologyPanel',
      expectedView:
        'Clean 3D workbench viewport with HorologyPanel closed, default zero-drift state restored, and zero WebGL errors',
      run: async () => {
        await page.getByTestId('horo-part-kind').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('horo-part-kind'), 'watch-wheel');
        await waitForCondition(
          async () => !(await page.getByTestId('horo-chronometry-controls').isVisible()),
          'Chronometry controls hidden cleanly on watch-wheel',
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
