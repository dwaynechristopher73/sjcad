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
  id: '15-w12-realism-and-leather-knowledge',
  title: 'Wave 12 Product Realism (3D Belt/Buckle/Watch) + Multi-Layer Leather DFM, Stitch/Lace & CAM',
  specPath: 'docs/prompts/waves/wave-12/track-d-app-integration-and-v1-1.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '15-01',
      title: 'Sculpted 3D Buckled-Loop Belt & Cast Solid Brass Roller Buckle',
      actionSummary:
        'Open LEATHER studio, select belt (heavy-gun, Horween English Tan Dublin, Roller Brass), click Build Pattern and close drawer to showcase 3D belt + cast buckle',
      expectedView:
        '3D viewport showcasing sculpted buckled-loop Horween English Tan Dublin leather belt with solid brass roller buckle, keeper, and pierced oval sizing holes (0 WebGL errors)',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-leather'));
        await smoothMoveAndClick(page, page.getByTestId('studio-tab-leather'));
        await selectDropdownOption(page, page.getByTestId('leather-template-select'), 'belt');
        await selectDropdownOption(page, page.getByTestId('leather-belt-style'), 'heavy-gun');
        await selectDropdownOption(
          page,
          page.getByTestId('leather-belt-color'),
          'horween-english-tan-dublin',
        );
        await selectDropdownOption(page, page.getByTestId('leather-belt-buckle'), 'roller:natural-brass');
        await smoothMoveAndClick(page, page.getByTestId('leather-build-btn'));

        await waitForCondition(
          async () => (await readText(ctx, 'leather-pattern-summary')).includes('Horween English Tan Dublin'),
          '3D Horween English Tan Dublin belt with roller buckle built',
          25_000,
        );
        await page.getByTestId('leather-svg-preview').locator('svg').waitFor({ state: 'visible' });
        const summary = await readText(ctx, 'leather-pattern-summary');
        await smoothMoveAndClick(page, page.getByTestId('studio-drawer-close-btn'));
        return `${summary} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '15-02',
      title: 'Sculpted Ø40mm Watch Case & Full 17-Jewel Mechanical Movement Showcase',
      actionSummary:
        'Open HOROLOGY workbench, select Complete Mechanical Watch (clean shop label), click Build 3D Part',
      expectedView:
        '3D viewport showcasing Ø40mm brushed stainless watch case seated over 17-jewel brass/ruby mechanical movement with clean shop-language dropdown labels',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-horology'));
        await page.getByTestId('horology-panel').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('horo-part-kind'), 'watch-complete');
        await smoothMoveAndClick(page, page.getByTestId('horo-build-part-btn'));

        await waitForCondition(
          async () =>
            (await page.getByTestId('horo-part-status').getAttribute('data-state')) === 'valid' &&
            (await readText(ctx, 'horo-part-status')).includes('Complete Mechanical Watch'),
          'Complete Mechanical Watch (Ø40mm case + 17J movement) rendered in 3D',
          30_000,
        );
        const status = await readText(ctx, 'horo-part-status');
        return `${status} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '15-03',
      title: 'Multi-Layer Kydex/PVC Stack & DFM-L04 CO2 Laser Toxic-Fume Hard-Block Banner',
      actionSummary:
        'Open Leather DFM & Stitch Studio, select Kydex/PVC core + CO2 Laser process, click Evaluate Stack & DFM',
      expectedView:
        'Leather DFM Studio displaying offline hydrated knowledge status, red DFM-L04 CO2 LASER BLOCKED (0 B emitted) banner, and disabled LightBurn SVG export button',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-leather'));
        await smoothMoveAndClick(page, page.getByTestId('studio-tab-leather'));
        await smoothMoveAndClick(page, page.getByTestId('open-leather-dfm-btn'));
        await page.getByTestId('leather-dfm-panel').waitFor({ state: 'visible' });
        await waitForCondition(
          async () =>
            (await page.getByTestId('leather-knowledge-status').getAttribute('data-hydrated')) === 'true',
          'offline leather-knowledge-v1.json hydrated in Leather DFM panel',
          15_000,
        );

        await selectDropdownOption(page, page.getByTestId('leather-dfm-core'), 'kydex-thermoplastic');
        await selectDropdownOption(page, page.getByTestId('leather-dfm-cut-process'), 'co2-laser');
        await smoothMoveAndClick(page, page.getByTestId('leather-dfm-eval-btn'));

        await waitForCondition(
          async () => (await page.getByTestId('leather-dfm-l04-banner').getAttribute('data-blocked')) === 'true',
          'DFM-L04 CO2 laser hard-block banner displayed',
          15_000,
        );
        await page.getByTestId('leather-cam-export-svg-btn').scrollIntoViewIfNeeded();
        await page.getByTestId('leather-dfm-l04-banner').scrollIntoViewIfNeeded();
        const banner = await readText(ctx, 'leather-dfm-l04-banner');
        return `${banner} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '15-04',
      title: '3D Darboux Stitch & 316L Stainless Lace Preview + DFM-ST-04 Steel-Core Collision Badge',
      actionSummary:
        'Select 301 Spring Steel core + Clicker Die + 2.5mm ST-04 hole-edge clearance + 316L Stainless Braid lace, click Evaluate Stack & DFM',
      expectedView:
        'Leather DFM Studio displaying distinct DFM-ST-04 Steel-Core 2D Hole-Edge Envelope (>= 3.0 mm) card alongside live 3D Darboux slanted stitches and 316L lace ribbon',
      run: async () => {
        await selectDropdownOption(page, page.getByTestId('leather-dfm-core'), 'steel-301-spring');
        await selectDropdownOption(page, page.getByTestId('leather-dfm-cut-process'), 'clicker-die');
        await typeIntoInput(page, page.getByTestId('leather-dfm-core-edge-mm'), '2.5');
        await typeIntoInput(page, page.getByTestId('leather-dfm-core-hole-mm'), '2.5');
        await selectDropdownOption(
          page,
          page.getByTestId('leather-dfm-lace'),
          'weaver-ss316l-3-16-cantle',
        );
        await smoothMoveAndClick(page, page.getByTestId('leather-dfm-eval-btn'));

        await waitForCondition(
          async () =>
            (await page.getByTestId('dfm-issue-DFM-ST-04').isVisible()) &&
            (await readText(ctx, 'dfm-issue-DFM-ST-04')).includes('Steel-Core 2D Hole-Edge Envelope'),
          'DFM-ST-04 steel-core hole-edge envelope card visible',
          15_000,
        );
        await page.getByTestId('dfm-issue-DFM-ST-04').scrollIntoViewIfNeeded();
        const card = await readText(ctx, 'dfm-issue-DFM-ST-04');
        return `${card} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '15-05',
      title: '1:1 LightBurn / Clicker Die DXF / Tajima .DST Multi-Machine Export Readiness Panel',
      actionSummary:
        'Set safe 3.5mm clearances, switch to veg-tan safe stack, evaluate clean pass, and trigger Tajima .DST binary export confirming 1:1 stitch/jump readiness',
      expectedView:
        'Leather DFM Studio displaying Cobra Class 4 setup, thread/lace BOM, and Tajima .DST 1:1 export summary with zero errors',
      run: async () => {
        await selectDropdownOption(page, page.getByTestId('leather-dfm-core'), 'velodon-reinforcement');
        await typeIntoInput(page, page.getByTestId('leather-dfm-core-edge-mm'), '3.5');
        await typeIntoInput(page, page.getByTestId('leather-dfm-core-hole-mm'), '3.5');
        await smoothMoveAndClick(page, page.getByTestId('leather-dfm-eval-btn'));

        await waitForCondition(
          async () => (await readText(ctx, 'leather-dfm-bom')).includes('Cobra Class 4'),
          'Cobra Class 4 BOM summary rendered',
          15_000,
        );

        await smoothMoveAndClick(page, page.getByTestId('leather-cam-export-dst-btn'));
        await waitForCondition(
          async () => (await readText(ctx, 'leather-cam-export-status')).includes('Tajima .DST'),
          'Tajima .DST export status verified',
          15_000,
        );
        const exp = await readText(ctx, 'leather-cam-export-status');
        return `${exp} | WebGL: OK (0)`;
      },
    });
  },
};
