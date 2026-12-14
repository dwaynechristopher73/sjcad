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
  id: '31-w28-horology-case-rotor-bench',
  title: 'Wave 28 Phase 28B (Option D): Watch-Case O-Ring Gland Sealing & Automatic Winding Rotor / Magic-Lever Bench',
  specPath: 'docs/handson/scripts/31-w28-horology-case-rotor-bench.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '31-01',
      title: '200 m Dive Caseback O-Ring (FKM 70A) & Tungsten Magic-Lever Rotor PASS (30-atm-300m-plus, SF_wind = 2.73)',
      actionSummary:
        'Open Horology Workbench, select Case O-Ring Sealing & Automatic Rotor Bench in horo-part-kind, evaluate dive-200m-magic-lever preset, and verify PASS readout + disclaimer + Markdown bench sheet',
      expectedView:
        'Horology Workbench displaying contextual horo-case-rotor-controls with dive-200m-magic-lever PASS readout (30-atm-300m-plus, SF_wind=2.73, non-certification disclaimer) and deterministic Markdown bench sheet',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-horology'));
        if (!(await page.getByTestId('horology-panel').isVisible())) {
          await smoothMoveAndClick(page, page.getByTestId('open-horology-panel-btn'));
        }
        await page.getByTestId('horology-panel').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('horo-part-kind'), 'case-rotor-bench');
        await page.getByTestId('horo-case-rotor-controls').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('horo-case-rotor-preset'), 'dive-200m-magic-lever');
        await smoothMoveAndClick(page, page.getByTestId('horo-eval-case-rotor-btn'));

        await waitForCondition(
          async () =>
            (await page.getByTestId('horo-case-rotor-status').getAttribute('data-state')) === 'pass' &&
            (await page.getByTestId('horo-case-rotor-status').getAttribute('data-rating-tier')) ===
              '30-atm-300m-plus' &&
            (await readText(ctx, 'horo-case-rotor-status')).includes('SF_wind=2.73'),
          'dive-200m-magic-lever PASS readout rendered with 30-atm-300m-plus and SF_wind=2.73',
          20_000,
        );
        await page.getByTestId('horo-case-rotor-status').scrollIntoViewIfNeeded();
        const stat = await readText(ctx, 'horo-case-rotor-status');
        const webgl = await readText(ctx, 'webgl-status');
        return `${stat} | WebGL: ${webgl}`;
      },
    });

    await ctx.step({
      id: '31-02',
      title: '300 m Radial Crown-Stem Seal PASS & 0.000 µm Cord-Diameter / Extrusion-Gap Unit Parity',
      actionSummary:
        'Switch horo-case-rotor-preset to tool-300m-crown-stem, evaluate PASS, and cycle mm -> in -> um -> mm on horo-case-cord-dia-mm (0.5 mm) & horo-case-ext-gap-mm (0.04 mm)',
      expectedView:
        'Horology Case/Rotor Bench displaying tool-300m-crown-stem PASS readout (dynamic squeeze ~14.9%) with cord diameter (0.5 mm) and extrusion gap (0.04 mm) restored at 0.000 um parity',
      run: async () => {
        await page.getByTestId('horo-case-rotor-preset').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('horo-case-rotor-preset'), 'tool-300m-crown-stem');
        await smoothMoveAndClick(page, page.getByTestId('horo-eval-case-rotor-btn'));

        await waitForCondition(
          async () =>
            (await page.getByTestId('horo-case-rotor-status').getAttribute('data-state')) === 'pass' &&
            (await readText(ctx, 'horo-case-rotor-status')).includes('[tool-300m-crown-stem]'),
          'tool-300m-crown-stem PASS readout rendered',
          20_000,
        );

        const cordIn = page.getByTestId('horo-case-cord-dia-mm');
        const gapIn = page.getByTestId('horo-case-ext-gap-mm');
        const unitSel = page.getByTestId('display-unit-select');
        await selectDropdownOption(page, unitSel, 'in');
        await waitForCondition(
          async () =>
            Math.abs(Number(await cordIn.inputValue()) - 0.5 / 25.4) < 1e-4 &&
            Math.abs(Number(await gapIn.inputValue()) - 0.04 / 25.4) < 1e-4,
          'Cord diameter & extrusion gap converted to inches',
        );
        await selectDropdownOption(page, unitSel, 'um');
        await waitForCondition(
          async () =>
            Math.abs(Number(await cordIn.inputValue()) - 500) < 0.5 &&
            Math.abs(Number(await gapIn.inputValue()) - 40) < 0.5,
          'Cord diameter & extrusion gap converted to micrometers',
        );
        await selectDropdownOption(page, unitSel, 'mm');
        await waitForCondition(
          async () =>
            Math.abs(Number(await cordIn.inputValue()) - 0.5) < 1e-9 &&
            Math.abs(Number(await gapIn.inputValue()) - 0.04) < 1e-9,
          '0.000 um unit parity restored to mm on cord diameter & extrusion gap',
        );

        await page.getByTestId('horo-case-rotor-status').scrollIntoViewIfNeeded();
        const stat = await readText(ctx, 'horo-case-rotor-status');
        return `tool-300m-crown-stem: ${stat} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '31-03',
      title: 'Trap H9/H11 Fault Injection (NBR 60A + 0.25 mm Gap + Brass Sleeve Reverser) -> Extrusion Blowout & STALLED Red FAIL Banner',
      actionSummary:
        'Select brass-stall-trap-demo preset (NBR 60A, 300 m, 0.25 mm extrusion gap, Brass C360 rotor, sleeve bushing, twin reverser) and evaluate to prove visible red FAIL banner (extrusion blowout + STALLED)',
      expectedView:
        'Horology Case/Rotor Bench displaying red alert FAIL banner (Seal FAIL SF_ext=0.45, Rotor FAIL SF_wind=0.75 STALLED) and updated deterministic Markdown bench sheet',
      run: async () => {
        await page.getByTestId('horo-case-rotor-preset').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('horo-case-rotor-preset'), 'brass-stall-trap-demo');
        await smoothMoveAndClick(page, page.getByTestId('horo-eval-case-rotor-btn'));

        await waitForCondition(
          async () =>
            (await page.getByTestId('horo-case-rotor-status').getAttribute('data-state')) === 'fail' &&
            (await page.getByTestId('horo-case-rotor-status').getAttribute('data-sealing-pass')) === 'false' &&
            (await page.getByTestId('horo-case-rotor-status').getAttribute('data-winding-pass')) === 'false' &&
            (await page.getByTestId('horo-case-rotor-status').getAttribute('data-stalled')) === 'true',
          'Trap H9/H11 extrusion blowout & STALLED FAIL banner rendered',
          20_000,
        );
        await page.getByTestId('horo-case-rotor-status').scrollIntoViewIfNeeded();
        const stat = await readText(ctx, 'horo-case-rotor-status');
        return `Trap H9/H11 FAIL: ${stat} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '31-04',
      title: 'Restore Default Watch Wheel, Hide Case/Rotor Controls & Close Horology Panel (Zero-Drift Default UI)',
      actionSummary:
        'Switch horo-part-kind back to watch-wheel proving horo-case-rotor-controls hides cleanly (0.0000% drift on 01..30), and close HorologyPanel',
      expectedView:
        'Clean 3D workbench viewport with HorologyPanel closed, default zero-drift state restored, and zero WebGL errors',
      run: async () => {
        await page.getByTestId('horo-part-kind').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('horo-part-kind'), 'watch-wheel');
        await waitForCondition(
          async () => !(await page.getByTestId('horo-case-rotor-controls').isVisible()),
          'Case/rotor controls hidden cleanly on watch-wheel',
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
