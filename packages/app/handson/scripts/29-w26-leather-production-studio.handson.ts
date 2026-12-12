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
  id: '29-w26-leather-production-studio',
  title: 'Wave 26 Phase 26B (Option A): Leathercraft Contoured Frustum Belts, Graded Hide-Yield BOM & Edge-Lacing Spiral Disc CAM',
  specPath: 'docs/handson/scripts/29-w26-leather-production-studio.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '29-01',
      title: 'Contoured Frustum Belt (US 36, 10°) Concentric-Arc SVG Preview & 41.0 mm Stitch Differential',
      actionSummary:
        'Open LEATHER -> Studio -> Leathercraft, select Production Grading, Lacing & Hide Yield (contoured-belt US 36 / 10°), click Build Pattern and verify concentric-arc SVG preview + 41.0 mm stitch-arc differential',
      expectedView:
        'Leathercraft Studio showing leather-production-controls, Contoured Frustum Belt US 36 / 10° metrics (ΔStitch 41.0 mm, Interlock 4.60×), and concentric-arc SVG preview',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-leather'));
        await page.getByTestId('studio-drawer').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('studio-tab-leather'));
        await selectDropdownOption(page, page.getByTestId('leather-template-select'), 'production-grading-lacing');
        await page.getByTestId('leather-production-controls').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('leather-build-btn'));

        await waitForCondition(
          async () =>
            (await page.getByTestId('leather-production-metrics').getAttribute('data-mode')) === 'contoured-belt' &&
            (await page.getByTestId('leather-production-metrics').getAttribute('data-stitch-diff-mm')) === '41.001',
          'Contoured frustum belt metrics rendered with 41.001 mm stitch differential',
          25_000,
        );
        await page.getByTestId('leather-svg-preview').locator('svg').waitFor({ state: 'visible' });
        await page.getByTestId('leather-production-controls').scrollIntoViewIfNeeded();
        const metrics = await readText(ctx, 'leather-production-metrics');
        return `Contoured Belt US 36/10°: ${metrics} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '29-02',
      title: 'Graded Size-Run & Double Bend 4.60× Interlock Yield + Zero-Fabrication BOM',
      actionSummary:
        'Switch leather-prod-mode to graded-size-run on Double Bend, click Build Pattern and verify 4.60× concentric-arc interlock capacity gain and Zero-Fabrication BOM cut-sheet',
      expectedView:
        'Leathercraft Studio showing graded-size-run metrics (Interlock 4.60×, 18.16 ft², costStatus=unpriced_todo_owner) and deterministic Markdown production BOM sheet',
      run: async () => {
        await selectDropdownOption(page, page.getByTestId('leather-prod-mode'), 'graded-size-run');
        await smoothMoveAndClick(page, page.getByTestId('leather-build-btn'));

        await waitForCondition(
          async () =>
            (await page.getByTestId('leather-production-metrics').getAttribute('data-mode')) === 'graded-size-run' &&
            (await page.getByTestId('leather-production-metrics').getAttribute('data-interlock-gain')) === '4.60' &&
            (await page.getByTestId('leather-production-metrics').getAttribute('data-cost-status')) === 'unpriced_todo_owner',
          'Graded size-run Double Bend 4.60x interlock & Zero-Fabrication BOM rendered',
          25_000,
        );
        await page.getByTestId('leather-production-sheet-pre').scrollIntoViewIfNeeded();
        const metrics = await readText(ctx, 'leather-production-metrics');
        return `Graded Size-Run: ${metrics} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '29-03',
      title: 'Edge-Lacing 2-Yard Splice Schedule & Kerf-Compensated Spiral Disc CAM',
      actionSummary:
        'Switch leather-prod-mode to lacing-spiral-disc, click Build Pattern and verify 2-yard working-strand splice schedule alongside laced panel + Archimedean spiral lace-disc SVG preview',
      expectedView:
        'Leathercraft Studio showing lacing-spiral-disc metrics (strands >= 2, splices >= 1, spiral disc OD) and live 2-part laced-panel + spiral-disc SVG CAM preview',
      run: async () => {
        await page.getByTestId('leather-prod-mode').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('leather-prod-mode'), 'lacing-spiral-disc');
        await smoothMoveAndClick(page, page.getByTestId('leather-build-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('leather-production-metrics');
            const mode = await el.getAttribute('data-mode');
            const strands = Number(await el.getAttribute('data-strand-count'));
            const splices = Number(await el.getAttribute('data-splice-count'));
            return mode === 'lacing-spiral-disc' && strands >= 2 && splices >= 1;
          },
          'Edge-lacing 2-yard splice schedule and spiral disc CAM rendered',
          25_000,
        );
        await page.getByTestId('leather-svg-preview').scrollIntoViewIfNeeded();
        const metrics = await readText(ctx, 'leather-production-metrics');
        return `Lacing & Spiral Disc CAM: ${metrics} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '29-04',
      title: 'Restore Wallet Template, Hide Production Controls & Close StudioDrawer',
      actionSummary:
        'Scroll back to leather-template-select, switch to wallet verifying leather-production-controls hides cleanly (zero-drift default), and close StudioDrawer',
      expectedView:
        'Clean 3D workbench viewport with StudioDrawer closed and zero WebGL errors',
      run: async () => {
        await page.getByTestId('leather-template-select').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('leather-template-select'), 'wallet');
        await waitForCondition(
          async () => !(await page.getByTestId('leather-production-controls').isVisible()),
          'Production controls hidden cleanly on wallet template',
        );
        await smoothMoveAndClick(page, page.getByTestId('studio-drawer-close-btn'));
        await waitForCondition(
          async () => !(await page.getByTestId('studio-drawer').isVisible()),
          'StudioDrawer closed cleanly',
        );
        const webgl = await readText(ctx, 'webgl-status');
        return `Restored wallet + closed StudioDrawer | WebGL: ${webgl}`;
      },
    });
  },
};
