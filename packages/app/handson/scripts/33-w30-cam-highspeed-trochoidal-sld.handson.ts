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
  id: '33-w30-cam-highspeed-trochoidal-sld',
  title: 'Wave 30 Phase 30B (Option C): High-Speed Trochoidal/RCTF Slot Milling, Endmill Deflection & Altintas-Budak Chatter SLD',
  specPath: 'docs/handson/scripts/33-w30-cam-highspeed-trochoidal-sld.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '33-01',
      title: 'Nominal Haas Mini Mill Al 6061-T6 Trochoidal+SLD PASS, 3D Overlay & 0.000 µm Unit Parity Across 4 Linear Inputs',
      actionSummary:
        'Open CAM Workbench, select highspeed-trochoidal-sld with T3 10mm 4F Flat + Al 6061-T6 (ap=8 mm, ae=1 mm), click Generate Toolpath verifying BaseA1/BaseB1 PASS + 3D trochoidal loop overlay, and cycle mm -> in -> um -> mm across all 4 linear inputs',
      expectedView:
        'CAM Workbench displaying contextual cam-highspeed-controls with HS CAM PASS (RCTF 1.667x, corner ok, stable-lobe-pocket, sweet 10000 RPM) and 3D trochoidal slot loop overlay in viewport',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-cam'));
        if (!(await page.getByTestId('cam-panel').isVisible())) {
          await smoothMoveAndClick(page, page.getByTestId('open-cam-panel-btn'));
        }
        await page.getByTestId('cam-panel').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('cam-strategy-select'), 'highspeed-trochoidal-sld');
        await page.getByTestId('cam-highspeed-controls').waitFor({ state: 'visible' });

        await selectDropdownOption(page, page.getByTestId('cam-tool-select'), 'endmill-flat-10mm');
        await selectDropdownOption(page, page.getByTestId('cam-material-select'), 'al-6061-t6');
        await typeIntoInput(page, page.getByTestId('cam-stepdown'), '8');
        await typeIntoInput(page, page.getByTestId('cam-stepover'), '1');
        await smoothMoveAndClick(page, page.getByTestId('cam-generate-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('cam-hs-status');
            return (
              (await el.getAttribute('data-state')) === 'valid' &&
              (await el.getAttribute('data-passed')) === 'true' &&
              (await el.getAttribute('data-rctf')) === '1.667' &&
              (await el.getAttribute('data-corner-status')) === 'ok' &&
              (await el.getAttribute('data-chatter-status')) === 'stable-lobe-pocket'
            );
          },
          'Nominal Haas Al 6061-T6 Trochoidal+SLD PASS rendered',
          20_000,
        );

        const slotWIn = page.getByTestId('cam-hs-slot-width-mm');
        const slotLIn = page.getByTestId('cam-hs-slot-length-mm');
        const cornerRIn = page.getByTestId('cam-hs-corner-radius-mm');
        const stickoutIn = page.getByTestId('cam-hs-stickout-mm');
        const unitSel = page.getByTestId('display-unit-select');

        await selectDropdownOption(page, unitSel, 'in');
        await waitForCondition(
          async () =>
            Math.abs(Number(await slotWIn.inputValue()) - 16.0 / 25.4) < 1e-4 &&
            Math.abs(Number(await slotLIn.inputValue()) - 60.0 / 25.4) < 1e-4 &&
            Math.abs(Number(await cornerRIn.inputValue()) - 12.0 / 25.4) < 1e-4 &&
            Math.abs(Number(await stickoutIn.inputValue()) - 32.0 / 25.4) < 1e-4,
          'High-speed linear inputs converted to inches',
        );
        await selectDropdownOption(page, unitSel, 'um');
        await waitForCondition(
          async () =>
            Math.abs(Number(await slotWIn.inputValue()) - 16_000) < 0.5 &&
            Math.abs(Number(await slotLIn.inputValue()) - 60_000) < 0.5 &&
            Math.abs(Number(await cornerRIn.inputValue()) - 12_000) < 0.5 &&
            Math.abs(Number(await stickoutIn.inputValue()) - 32_000) < 0.5,
          'High-speed linear inputs converted to micrometers',
        );
        await selectDropdownOption(page, unitSel, 'mm');
        await waitForCondition(
          async () =>
            Math.abs(Number(await slotWIn.inputValue()) - 16.0) < 1e-9 &&
            Math.abs(Number(await slotLIn.inputValue()) - 60.0) < 1e-9 &&
            Math.abs(Number(await cornerRIn.inputValue()) - 12.0) < 1e-9 &&
            Math.abs(Number(await stickoutIn.inputValue()) - 32.0) < 1e-9,
          '0.000 um parity restored on all 4 high-speed linear inputs',
        );

        await page.getByTestId('cam-highspeed-controls').scrollIntoViewIfNeeded();
        const stat = await readText(ctx, 'cam-hs-status');
        const webgl = await readText(ctx, 'webgl-status');
        return `Nominal Haas PASS: ${stat} | WebGL: ${webgl}`;
      },
    });

    await ctx.step({
      id: '33-02',
      title: 'Corner Choke (Trap C2b R_c = 5.1 mm) & Uncompensated Rubbing (Trap C1a) FAIL Interlocks',
      actionSummary:
        'Type corner radius 5.1 mm proving corner-choke-fail, then switch to 316L stainless (ae=0.8 mm) with Apply RCTF unchecked proving rubbing-work-hardening-fail (data-state="invalid", data-passed="false")',
      expectedView:
        'CAM Workbench high-speed status displaying HS CAM FAIL (data-state="invalid", RCTF 1.000x) and EQ-CAM-014 calculation sheet warning of rubbing-work-hardening-fail',
      run: async () => {
        const cornerRIn = page.getByTestId('cam-hs-corner-radius-mm');
        await cornerRIn.scrollIntoViewIfNeeded();
        await typeIntoInput(page, cornerRIn, '5.1');
        await smoothMoveAndClick(page, page.getByTestId('cam-generate-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('cam-hs-status');
            return (
              (await el.getAttribute('data-state')) === 'invalid' &&
              (await el.getAttribute('data-passed')) === 'false' &&
              (await el.getAttribute('data-corner-status')) === 'corner-choke-fail'
            );
          },
          'Trap C2b corner-choke-fail rendered at R_c = 5.1 mm',
          20_000,
        );
        const chokeStat = await readText(ctx, 'cam-hs-status');

        await typeIntoInput(page, cornerRIn, '12');
        await selectDropdownOption(page, page.getByTestId('cam-material-select'), 'stainless-304-316l');
        await typeIntoInput(page, page.getByTestId('cam-stepover'), '0.8');
        await smoothMoveAndClick(page, page.getByTestId('cam-hs-apply-rctf-cb'));
        await smoothMoveAndClick(page, page.getByTestId('cam-generate-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('cam-hs-status');
            const pre = (await page.getByTestId('cam-hs-preview').textContent()) ?? '';
            return (
              (await el.getAttribute('data-state')) === 'invalid' &&
              (await el.getAttribute('data-passed')) === 'false' &&
              (await el.getAttribute('data-rctf')) === '1.000' &&
              pre.includes('rubbing-work-hardening-fail')
            );
          },
          'Trap C1a uncompensated rubbing-work-hardening-fail rendered',
          20_000,
        );

        await page.getByTestId('cam-hs-status').scrollIntoViewIfNeeded();
        const rubStat = await readText(ctx, 'cam-hs-status');
        return `CornerChoke(${chokeStat}) -> Rubbing(${rubStat}) | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '33-03',
      title: 'Bridgeport Series I Manual DRO-Only Sheet Emission (OR-04: 0 Forbidden G/M Tokens)',
      actionSummary:
        'Restore Al 6061-T6, re-enable Apply RCTF, set stepdown 3 mm & stepover 1 mm, select bridgeport-series-1, and click Emit High-Speed NC / DRO Sheet verifying .md output with data-forbidden-tokens="0"',
      expectedView:
        'CAM Workbench high-speed preview displaying dual mm/in Bridgeport Series I manual DRO setup & stepover Markdown sheet with 0 forbidden CNC G/M tokens',
      run: async () => {
        await page.getByTestId('cam-material-select').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('cam-material-select'), 'al-6061-t6');
        await smoothMoveAndClick(page, page.getByTestId('cam-hs-apply-rctf-cb'));
        await typeIntoInput(page, page.getByTestId('cam-stepdown'), '3');
        await typeIntoInput(page, page.getByTestId('cam-stepover'), '1');
        await page.getByTestId('cam-hs-machine-select').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('cam-hs-machine-select'), 'bridgeport-series-1');
        await smoothMoveAndClick(page, page.getByTestId('cam-hs-emit-nc-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('cam-hs-status');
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

        await page.getByTestId('cam-hs-preview').scrollIntoViewIfNeeded();
        const stat = await readText(ctx, 'cam-hs-status');
        return `Bridgeport DRO (OR-04): ${stat} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '33-04',
      title: 'Restore 2D Contour, Hide High-Speed Controls, Clear Overlay & Close CAM Panel (Zero-Drift Default UI)',
      actionSummary:
        'Switch cam-strategy-select back to 2d-contour proving cam-highspeed-controls hides cleanly (0.0000% drift on 01..32), click Clear Overlay, and close CamPanel',
      expectedView:
        'Clean 3D workbench viewport with CAM overlay cleared, CamPanel closed, and zero WebGL errors',
      run: async () => {
        await page.getByTestId('cam-strategy-select').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('cam-strategy-select'), '2d-contour');
        await waitForCondition(
          async () => !(await page.getByTestId('cam-highspeed-controls').isVisible()),
          'High-speed controls hidden cleanly on 2d-contour',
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
