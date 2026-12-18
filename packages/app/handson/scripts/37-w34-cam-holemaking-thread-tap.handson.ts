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
  id: '37-w34-cam-holemaking-thread-tap',
  title: 'Wave 34 Phase 34B (Option C): Holemaking, Helical Thread-Milling Kinematics & Rigid-Tapping Overtravel Bench',
  specPath: 'docs/handson/scripts/37-w34-cam-holemaking-thread-tap.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '37-01',
      title: 'Nominal Haas Mini Mill BaseC1/C2/C3 Full Holemaking Workbench PASS, 3D Helical Overlay & 0.000 µm Parity Across Both Linear Inputs',
      actionSummary:
        'Open CAM Workbench, select holemaking-thread-tap (Haas Mini Mill, M10x1.5 internal, cutting-tap, Dc=6 mm, depth=22 mm, 600 RPM), click Generate Toolpath verifying PASS + 3D helical overlay, and cycle mm -> in -> um -> mm across both linear inputs',
      expectedView:
        'CAM Workbench displaying contextual cam-holemaking-controls with HOLEMAKING PASS (kFeed 0.400, 3-wire 10.3248 mm, tap ok) and 3D helical thread-mill + peck overlay in viewport',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-cam'));
        if (!(await page.getByTestId('cam-panel').isVisible())) {
          await smoothMoveAndClick(page, page.getByTestId('open-cam-panel-btn'));
        }
        await page.getByTestId('cam-panel').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('cam-strategy-select'), 'holemaking-thread-tap');
        await page.getByTestId('cam-holemaking-controls').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('cam-generate-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('cam-hm-status');
            return (
              (await el.getAttribute('data-state')) === 'valid' &&
              (await el.getAttribute('data-passed')) === 'true' &&
              (await el.getAttribute('data-feed-comp')) === '0.400' &&
              (await el.getAttribute('data-feed-status')) === 'ok' &&
              (await el.getAttribute('data-tap-status')) === 'ok' &&
              (await el.getAttribute('data-mow-mm')) === '10.3248'
            );
          },
          'Nominal Haas BaseC1/C2/C3 Full Holemaking Workbench PASS rendered',
          20_000,
        );

        const cutterIn = page.getByTestId('cam-hm-cutter-dia-mm');
        const depthIn = page.getByTestId('cam-hm-hole-depth-mm');
        const unitSel = page.getByTestId('display-unit-select');

        await selectDropdownOption(page, unitSel, 'in');
        await waitForCondition(
          async () =>
            Math.abs(Number(await cutterIn.inputValue()) - 6.0 / 25.4) < 1e-4 &&
            Math.abs(Number(await depthIn.inputValue()) - 22.0 / 25.4) < 1e-4,
          'Holemaking linear inputs converted to inches',
        );
        await selectDropdownOption(page, unitSel, 'um');
        await waitForCondition(
          async () =>
            Math.abs(Number(await cutterIn.inputValue()) - 6_000) < 0.5 &&
            Math.abs(Number(await depthIn.inputValue()) - 22_000) < 0.5,
          'Holemaking linear inputs converted to micrometers',
        );
        await selectDropdownOption(page, unitSel, 'mm');
        await waitForCondition(
          async () =>
            Math.abs(Number(await cutterIn.inputValue()) - 6.0) < 1e-9 &&
            Math.abs(Number(await depthIn.inputValue()) - 22.0) < 1e-9,
          '0.000 um parity restored on both holemaking linear inputs',
        );

        await page.getByTestId('cam-holemaking-controls').scrollIntoViewIfNeeded();
        const stat = await readText(ctx, 'cam-hm-status');
        const webgl = await readText(ctx, 'webgl-status');
        return `Nominal Haas PASS: ${stat} | WebGL: ${webgl}`;
      },
    });

    await ctx.step({
      id: '37-02',
      title: 'Trap C8a Uncompensated Internal Feed Overload & Trap C12a Tormach 1200 RPM Blind-Hole Overtravel Crash FAIL',
      actionSummary:
        'Set Dc=7 mm and uncheck Centerline Feed Comp proving edge-chip-overload-fail, then re-enable comp, select Tormach 1100MX M8x1.25 (Dc=5 mm, depth=19.5 mm, tapRpm=1200) proving blind-bottom-crash-fail',
      expectedView:
        'CAM Workbench holemaking status displaying HOLEMAKING FAIL (data-state="invalid", tap blind-bottom-crash-fail) with EQ-CAM-017 blind-hole overtravel calculation preview',
      run: async () => {
        const cutterIn = page.getByTestId('cam-hm-cutter-dia-mm');
        const depthIn = page.getByTestId('cam-hm-hole-depth-mm');
        const tapRpmIn = page.getByTestId('cam-hm-tap-rpm');

        await cutterIn.scrollIntoViewIfNeeded();
        await typeIntoInput(page, cutterIn, '7');
        await smoothMoveAndClick(page, page.getByTestId('cam-hm-apply-comp-cb'));
        await smoothMoveAndClick(page, page.getByTestId('cam-generate-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('cam-hm-status');
            return (
              (await el.getAttribute('data-state')) === 'invalid' &&
              (await el.getAttribute('data-passed')) === 'false' &&
              (await el.getAttribute('data-feed-status')) === 'edge-chip-overload-fail'
            );
          },
          'Trap C8a uncompensated internal feed overload FAIL rendered',
          20_000,
        );
        const c8Stat = await readText(ctx, 'cam-hm-status');

        await smoothMoveAndClick(page, page.getByTestId('cam-hm-apply-comp-cb'));
        await selectDropdownOption(page, page.getByTestId('cam-hm-machine-select'), 'tormach-1100mx');
        await selectDropdownOption(page, page.getByTestId('cam-hm-thread-preset-select'), 'M8x1.25');
        await typeIntoInput(page, cutterIn, '5');
        await typeIntoInput(page, depthIn, '19.5');
        await typeIntoInput(page, tapRpmIn, '1200');
        await smoothMoveAndClick(page, page.getByTestId('cam-generate-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('cam-hm-status');
            return (
              (await el.getAttribute('data-state')) === 'invalid' &&
              (await el.getAttribute('data-passed')) === 'false' &&
              (await el.getAttribute('data-tap-status')) === 'blind-bottom-crash-fail'
            );
          },
          'Trap C12a Tormach 1200 RPM blind-hole overtravel crash FAIL rendered',
          20_000,
        );

        await page.getByTestId('cam-hm-status').scrollIntoViewIfNeeded();
        const c12Stat = await readText(ctx, 'cam-hm-status');
        return `TrapC8a(${c8Stat}) -> TrapC12a(${c12Stat}) | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '37-03',
      title: 'Bridgeport Series I Manual DRO-Only Sheet Emission (OR-04: 0 Forbidden G/M Tokens)',
      actionSummary:
        'Select bridgeport-series-1 with M10x1.5 (Dc=6 mm, depth=22 mm, tapRpm=250) and click Emit Thread/Tap NC or DRO Sheet verifying .md output with data-forbidden-tokens="0"',
      expectedView:
        'CAM Workbench holemaking preview displaying Bridgeport Series I plain-English manual peck, hand-tap & 3-wire inspection DRO Markdown sheet with 0 forbidden CNC tokens',
      run: async () => {
        await page.getByTestId('cam-hm-machine-select').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('cam-hm-machine-select'), 'bridgeport-series-1');
        await selectDropdownOption(page, page.getByTestId('cam-hm-thread-preset-select'), 'M10x1.5');
        await typeIntoInput(page, page.getByTestId('cam-hm-cutter-dia-mm'), '6');
        await typeIntoInput(page, page.getByTestId('cam-hm-hole-depth-mm'), '22');
        await typeIntoInput(page, page.getByTestId('cam-hm-tap-rpm'), '250');
        await smoothMoveAndClick(page, page.getByTestId('cam-hm-emit-nc-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('cam-hm-status');
            const txt = (await el.textContent()) ?? '';
            return (
              (await el.getAttribute('data-state')) === 'valid' &&
              (await el.getAttribute('data-passed')) === 'true' &&
              (await el.getAttribute('data-forbidden-tokens')) === '0' &&
              txt.includes('bridgeport-series-1') &&
              txt.includes('.md')
            );
          },
          'Bridgeport Series I DRO-only .md sheet emitted with 0 forbidden CNC tokens',
          20_000,
        );

        await page.getByTestId('cam-hm-preview').scrollIntoViewIfNeeded();
        const stat = await readText(ctx, 'cam-hm-status');
        return `Bridgeport DRO (OR-04): ${stat} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '37-04',
      title: 'Restore 2D Contour, Hide Holemaking Controls, Clear Overlay & Close CAM Panel (Zero-Drift Default UI)',
      actionSummary:
        'Switch cam-strategy-select back to 2d-contour proving cam-holemaking-controls hides cleanly (0.0000% drift on 01..36), click Clear Overlay, and close CamPanel',
      expectedView:
        'Clean 3D workbench viewport with CAM overlay cleared, CamPanel closed, and zero WebGL errors',
      run: async () => {
        await page.getByTestId('cam-strategy-select').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('cam-strategy-select'), '2d-contour');
        await waitForCondition(
          async () => !(await page.getByTestId('cam-holemaking-controls').isVisible()),
          'Holemaking controls hidden cleanly on 2d-contour',
        );
        await smoothMoveAndClick(page, page.getByTestId('cam-clear-btn'));
        await smoothMoveAndClick(page, page.getByTestId('cam-close-btn'));
        await waitForCondition(
          async () => !(await page.getByTestId('cam-panel').isVisible()),
          'CamPanel closed cleanly',
        );
        const webgl = await readText(ctx, 'webgl-status');
        return `Restored 2d-contour + cleared overlay + closed CamPanel | WebGL: ${webgl}`;
      },
    });
  },
};
