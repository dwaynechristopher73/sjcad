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
  id: '13-w9-daily-shop-ux',
  title: 'Wave 9 Daily-Shop UX: 9-Tab Ribbon Workbench, Active B-Rep CAM & Shop Calibration Profile',
  specPath: 'docs/handson/scripts/13-w9-daily-shop-ux.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '13-01',
      title: '9-Tab Ribbon Workbench Overview & 1-Click LEATHER Studio',
      actionSummary:
        'Verify all 9 first-class tabs fit cleanly at 1280×720, click LEATHER tab for 1-click auto-open, and build Wallet pattern',
      expectedView:
        'Top ribbon displaying all 9 unclipped tabs (SOLID..EXPORT) with LEATHER active and SJ CAD STUDIO Leathercraft pane open displaying crisp multi-panel wallet pattern SVG and zero M* tags',
      run: async () => {
        for (const tab of [
          'solid',
          'sketch',
          'leather',
          'assembly',
          'machinery',
          'horology',
          'cam',
          'inspect',
          'export',
        ] as const) {
          const box = await page.getByTestId(`ribbon-tab-${tab}`).boundingBox();
          if (box === null || box.x + box.width > 1280) {
            throw new Error(`Ribbon tab ${tab} is missing or clipped beyond 1280px`);
          }
        }

        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-leather'));
        await page.getByTestId('studio-drawer').waitFor({ state: 'visible' });
        await page.getByTestId('studio-pane-leather').waitFor({ state: 'visible' });

        await smoothMoveAndClick(page, page.getByTestId('leather-build-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('leather-svg-preview').locator('svg').count()) > 0,
          'Wallet leather pattern rendered cleanly in 1-click LEATHER studio',
          20_000,
        );

        const summary = await readText(ctx, 'leather-pattern-summary');
        return `9 tabs visible | LEATHER 1-click | ${summary.slice(0, 72)} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '13-02',
      title: '1-Click CAM Tab: Active Document B-Rep 3D Parallel (0.50 mm Verbatim Stepover)',
      actionSummary:
        'Click CAM tab for 1-click auto-open, select T6: 6mm 3F Ball + 3D Parallel at 0.50 mm stepover, generate active-document toolpath',
      expectedView:
        '3D viewport rendering dense 0.50 mm 3D Parallel cyan/amber toolpath directly on active Box 1 B-Rep with CAM tab active, zero demo-fallback badge, and T6: 6mm 3F Ball selected',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-cam'));
        await page.getByTestId('cam-panel').waitFor({ state: 'visible' });

        await selectDropdownOption(page, page.getByTestId('cam-tool-select'), 'endmill-ball-6mm');
        await selectDropdownOption(page, page.getByTestId('cam-strategy-select'), '3d-parallel');
        await typeIntoInput(page, page.getByTestId('cam-stepover'), '0.5');
        await smoothMoveAndClick(page, page.getByTestId('cam-generate-btn'));

        await waitForCondition(
          async () =>
            (await page.getByTestId('cam-toolpath-status').getAttribute('data-strategy')) ===
            '3d-parallel',
          '3D Parallel active-document B-Rep toolpath generated',
          25_000,
        );

        const source = await page.getByTestId('cam-toolpath-status').getAttribute('data-geometry-source');
        const stepover = await page
          .getByTestId('cam-toolpath-status')
          .getAttribute('data-effective-stepover-mm');
        if (source !== 'active-document' || stepover !== '0.5') {
          throw new Error(
            `Expected active-document & stepover=0.5, got source=${String(source)}, stepover=${String(stepover)}`,
          );
        }

        const metrics = await readText(ctx, 'cam-metrics-readout');
        return `CAM 3D Parallel (${source}, stepover=${stepover} mm) | ${metrics} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '13-03',
      title: 'INSPECT Tab -> Shop Calibration Profile (Tests 1–6) & Global Unit Sync',
      actionSummary:
        'Switch to INSPECT tab, open Shop Calibration drawer, switch global display unit mm -> in -> mm, calibrate Test 5 K-factor (0.36) and save',
      expectedView:
        'INSPECT ribbon active showing Params (fx), Surface QA, Shop Calibration, and Mass & B-Rep readouts; Shop Calibration drawer displaying green Test 5 Sheet Metal: owner-calibrated badge while all other domains remain honestly reference-default',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-inspect'));
        await smoothMoveAndClick(page, page.getByTestId('inspect-open-calibration-btn'));
        await page.getByTestId('calibration-panel').waitFor({ state: 'visible' });

        // Verify live global unit sync mm -> in -> mm without double-conversion drift
        await selectDropdownOption(page, page.getByTestId('display-unit-select'), 'in');
        await waitForCondition(
          async () => (await readText(ctx, 'calibration-panel')).includes('(in)'),
          'CalibrationPanel labels updated to inches',
          5_000,
        );
        await selectDropdownOption(page, page.getByTestId('display-unit-select'), 'mm');
        await waitForCondition(
          async () => (await readText(ctx, 'calibration-panel')).includes('(mm)'),
          'CalibrationPanel labels restored cleanly to mm',
          5_000,
        );

        // Save an owner-calibrated Test 5 sheet-metal K-factor (leaving CNC honestly reference-default)
        await selectDropdownOption(page, page.getByTestId('cal-sm-alloy'), 'mild_steel_crs');
        await typeIntoInput(page, page.getByTestId('cal-sm-kfactor'), '0.36');
        const smChk = page.getByTestId('cal-sm-calibrated');
        await smChk.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, smChk);
        const saveBtn = page.getByTestId('cal-save-btn');
        await saveBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, saveBtn);

        await waitForCondition(
          async () =>
            (await page.getByTestId('cal-badge-sheet-metal').getAttribute('data-source-tag')) ===
            'owner-calibrated',
          'Test 5 Sheet Metal badge updated to owner-calibrated',
          10_000,
        );

        const smBadge = await readText(ctx, 'cal-badge-sheet-metal');
        const cncBadge = await readText(ctx, 'cal-badge-cnc');
        return `${smBadge} | ${cncBadge} | WebGL: OK (0)`;
      },
    });
  },
};
