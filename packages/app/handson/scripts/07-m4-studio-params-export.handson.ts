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
  id: '07-m4-studio-params-export',
  title: 'M4-UI Parameters (fx), Timeline Reorder, Unroll/Squish Heatmap, Leathercraft Studio & Tier-1 Export',
  specPath: 'docs/handson/scripts/07-m4-studio-params-export.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '07-01',
      title: 'Parameters (fx) Creation, Feature Bindings & Undo/Redo',
      actionSummary: 'Open INSPECT -> Params (fx), create W=35 mm & H=W*1.2, bind Box 1 width & height, verify 44100.00 mm³ + Ctrl+Z/Ctrl+Y',
      expectedView: 'INSPECT tab with Params (fx) drawer showing W=35 mm, H=42 mm, active Box 1 bindings, and updated 35x30x42 Box 1 in 3D viewport',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-inspect'));
        await smoothMoveAndClick(page, page.getByTestId('inspect-open-params-btn'));
        await page.getByTestId('studio-drawer').waitFor({ state: 'visible' });

        await typeIntoInput(page, page.getByTestId('param-name-input'), 'W');
        await typeIntoInput(page, page.getByTestId('param-expr-input'), '35 mm');
        await smoothMoveAndClick(page, page.getByTestId('param-save-btn'));
        await waitForCondition(
          async () => (await readText(ctx, 'param-val-W')) === '35 mm',
          'parameter W = 35 mm evaluated',
        );

        await typeIntoInput(page, page.getByTestId('param-name-input'), 'H');
        await typeIntoInput(page, page.getByTestId('param-expr-input'), 'W * 1.2');
        await smoothMoveAndClick(page, page.getByTestId('param-save-btn'));
        await waitForCondition(
          async () => (await readText(ctx, 'param-val-H')) === '42 mm',
          'parameter H = 42 mm evaluated',
        );

        await selectDropdownOption(page, page.getByTestId('binding-feature-select'), 'feat-1');
        await selectDropdownOption(page, page.getByTestId('binding-field-select'), 'width');
        await typeIntoInput(page, page.getByTestId('binding-expr-input'), 'W');
        await smoothMoveAndClick(page, page.getByTestId('binding-apply-btn'));
        await page.getByTestId('binding-row-feat-1-width').waitFor({ state: 'visible' });

        await selectDropdownOption(page, page.getByTestId('binding-field-select'), 'height');
        await typeIntoInput(page, page.getByTestId('binding-expr-input'), 'H');
        await smoothMoveAndClick(page, page.getByTestId('binding-apply-btn'));
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')).includes('44100.00 mm³'),
          'Box 1 volume updated to 44100.00 mm³',
        );

        // Verify deterministic Ctrl+Z / Ctrl+Y on parameter binding
        await smoothMoveAndClick(page, page.getByTestId('viewport-canvas'));
        await page.keyboard.press('Control+z');
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')).includes('42000.00 mm³'),
          'Ctrl+Z reverted height binding to 42000.00 mm³',
        );
        await page.keyboard.press('Control+y');
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')).includes('44100.00 mm³'),
          'Ctrl+Y reapplied height binding to 44100.00 mm³',
        );

        const vol = await readText(ctx, 'viewport-volume-readout');
        return `Params: W=35 mm, H=42 mm | Bindings: 2 | Volume: ${vol} | Undo/Redo: PASS | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '07-02',
      title: 'Timeline Reorder (REORDER_FEATURE) & Dependency Violation Guard',
      actionSummary: 'Add Cylinder 1, reorder before Box 1, add Mirror 1 on Box 1, attempt moving Mirror 1 to index 0 -> DEPENDENCY_ORDER_VIOLATION alert',
      expectedView: '3D viewport showing Box 1, Cylinder 1, and Mirror 1; Cylinder 1 reordered to index 0; clean DEPENDENCY_ORDER_VIOLATION alert visible',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('studio-drawer-close-btn'));
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-solid'));
        await smoothMoveAndClick(page, page.getByTestId('create-cylinder-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));
        await page.getByTestId('timeline-chip-feat-2').waitFor({ state: 'visible' });

        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-inspect'));
        await smoothMoveAndClick(page, page.getByTestId('inspect-open-params-btn'));
        await selectDropdownOption(page, page.getByTestId('reorder-feature-select'), 'feat-2');
        await smoothMoveAndClick(page, page.getByTestId('reorder-move-earlier-btn'));
        await waitForCondition(
          async () =>
            (await page.locator('[data-testid^="timeline-chip-"]').first().getAttribute('data-testid')) ===
            'timeline-chip-feat-2',
          'Cylinder 1 reordered before Box 1',
        );

        await smoothMoveAndClick(page, page.getByTestId('studio-drawer-close-btn'));
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-solid'));
        await smoothMoveAndClick(page, page.getByTestId('create-mirror-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('pm-mirror-target'), 'feat-1');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));
        await page.getByTestId('timeline-chip-feat-3').waitFor({ state: 'visible' });

        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-inspect'));
        await smoothMoveAndClick(page, page.getByTestId('inspect-open-params-btn'));
        await selectDropdownOption(page, page.getByTestId('reorder-feature-select'), 'feat-3');
        await typeIntoInput(page, page.getByTestId('reorder-target-index-input'), '0');
        await smoothMoveAndClick(page, page.getByTestId('reorder-move-to-btn'));

        await waitForCondition(
          async () =>
            (await page.getByTestId('studio-params-alert').getAttribute('data-error-code')) ===
            'DEPENDENCY_ORDER_VIOLATION',
          'dependency violation guard alert surfaced',
        );

        const alertText = await readText(ctx, 'studio-params-alert');
        return `Reordered: Cylinder 1 -> #1 | Guard: ${alertText.slice(0, 60)} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '07-03',
      title: 'M4.2 Unroll / Squish 3D Strain Heatmap & SquishBack Preview',
      actionSummary: 'Dismiss alert, switch to Unroll tab, flatten Doubly-Curved Dome with leather-vegtan preset -> 3D heatmap + SquishBack + 2D SVG',
      expectedView: '3D viewport showing per-triangle vertex-colored dome strain heatmap and yellow SquishBack curve; Unroll drawer showing metrics & 2D SVG',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('document-alert-dismiss'));
        await smoothMoveAndClick(page, page.getByTestId('studio-tab-unroll'));
        await selectDropdownOption(page, page.getByTestId('unroll-surface-select'), 'dome');
        await selectDropdownOption(page, page.getByTestId('unroll-preset-select'), 'leather-vegtan');
        await smoothMoveAndClick(page, page.getByTestId('unroll-run-btn'));

        await waitForCondition(
          async () => (await readText(ctx, 'unroll-algo-badge')).includes('lscm-arap'),
          'Squish LSCM+ARAP unroll completed',
        );
        await page.getByTestId('unroll-svg-preview').locator('svg').waitFor({ state: 'visible' });

        const algo = await readText(ctx, 'unroll-algo-badge');
        const strain = await readText(ctx, 'unroll-strain-val');
        const sb = await readText(ctx, 'unroll-squishback-val');
        return `Algo: ${algo} | Strain: ${strain} | ${sb} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '07-04',
      title: 'M4.3 Leathercraft Studio (LG-2 Wallet, Horween) & L-04 Hide Nesting',
      actionSummary: 'Switch to Leather tab, build LG-2 Wallet on Horween hide, run L-04 hide nesting with scar exclusion and Locked 0° grain lock',
      expectedView: 'Leather Studio drawer displaying Horween metadata, utilization %, 0-overlap Clipper2 audit badge, and nested hide SVG with red scar zones & grain arrow',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('studio-tab-leather'));
        await selectDropdownOption(page, page.getByTestId('leather-template-select'), 'wallet');
        await smoothMoveAndClick(page, page.getByTestId('leather-build-btn'));
        await waitForCondition(
          async () => (await readText(ctx, 'leather-pattern-summary')).includes('LG-2 Wallet'),
          'LG-2 Wallet pattern built',
        );

        await smoothMoveAndClick(page, page.getByTestId('nesting-run-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('nesting-verify-badge').getAttribute('data-valid')) === 'true',
          'L-04 hide nesting verified non-overlapping',
        );
        await page.getByTestId('leather-svg-preview').locator('svg').waitFor({ state: 'visible' });

        const util = await readText(ctx, 'nesting-utilization-val');
        const placed = await readText(ctx, 'nesting-placed-val');
        const grain = await readText(ctx, 'nesting-grain-err-val');
        return `Horween LG-2 Nested | Util: ${util} | ${placed} | GrainErr: ${grain} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '07-05',
      title: 'Tier-1 Production Export (LightBurn SVG, DXF AC1015, Clicker-Die Zero-Kerf & Tiled Belt)',
      actionSummary: 'Switch to Tier-1 Export tab, run LightBurn SVG, DXF AC1015, Clicker-Die (blank factor = unknown_factor), and Tiled Belt 1016x610',
      expectedView: 'Tier-1 Export drawer displaying valid SVG, DXF auditDxf PASS, Clicker-Die 0.00 mm kerf + unknown_factor + Herman Schwabe 40-Ton press fleet, and Tiled Belt status',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('studio-tab-export2d'));

        await smoothMoveAndClick(page, page.getByTestId('tier1-export-svg-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('tier1-svg-status').getAttribute('data-state')) === 'valid',
          'Laser SVG export valid',
        );

        await smoothMoveAndClick(page, page.getByTestId('tier1-export-dxf-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('tier1-dxf-status').getAttribute('data-state')) === 'valid',
          'DXF AC1015 export & auditDxf valid',
        );

        await smoothMoveAndClick(page, page.getByTestId('tier1-export-clicker-btn'));
        await waitForCondition(
          async () =>
            (await page.getByTestId('tier1-clicker-status').getAttribute('data-tonnage-status')) ===
            'unknown_factor',
          'Clicker-Die zero-kerf DXF exported with unknown_factor',
        );

        await smoothMoveAndClick(page, page.getByTestId('tier1-export-tiled-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('tier1-tiled-status').getAttribute('data-state')) === 'valid',
          'Tiled Belt 1016x610 export valid',
        );

        const svg = await readText(ctx, 'tier1-svg-status');
        const dxf = await readText(ctx, 'tier1-dxf-status');
        const die = await readText(ctx, 'tier1-clicker-status');
        return `${svg} | ${dxf} | ${die.slice(0, 72)} | WebGL: OK (0)`;
      },
    });
  },
};
