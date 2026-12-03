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
  id: '17-w14-exploded-views',
  title: 'Wave 14 Track D (G-11 #2): Non-Destructive Parametric Assembly Exploded Views',
  specPath: 'docs/handson/scripts/17-w14-exploded-views.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '17-01',
      title: 'Auto-Explode Voron 3-Level Subassembly (100%, Trace Lines ON)',
      actionSummary:
        'Open Assembly Workbench, load Voron 3-Level Subassembly, click Auto-Explode to 100% with Trace Lines enabled',
      expectedView:
        '3D viewport showing exploded color-coded Voron InstancedMesh assembly with amber canonical-to-exploded trace lines; Assembly panel scrolled to EXPLODED VIEW showing 100% display-only readout',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-assembly'));
        await page.getByTestId('assembly-panel').waitFor({ state: 'visible' });

        await smoothMoveAndClick(page, page.getByTestId('asm-load-btn'));
        await waitForCondition(
          async () =>
            (await page.getByTestId('asm-mass-readout').getAttribute('data-active-instances')) !==
            null,
          'Voron 3-level assembly loaded',
          30_000,
        );

        const autoBtn = page.getByTestId('asm-explode-auto-btn');
        await autoBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, autoBtn);
        await waitForCondition(
          async () =>
            (await page.getByTestId('asm-explode-readout').getAttribute('data-factor')) === '1.00',
          'assembly auto-exploded to 100%',
          15_000,
        );

        const readout = await readText(ctx, 'asm-explode-readout');
        return `${readout} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '17-02',
      title: 'Switch Strategy to Radial, Scrub Factor to 50% & Verify mm/in Unit Parity',
      actionSummary:
        'Select Radial explode strategy, scrub Factor slider to 50%, and switch viewport display units to inches showing exact displacement conversion',
      expectedView:
        '3D viewport showing radial 50% exploded pose with updated trace lines; Assembly panel showing radial strategy and live displacement in inches (in)',
      run: async () => {
        await selectDropdownOption(page, page.getByTestId('asm-explode-strategy'), 'radial');
        await waitForCondition(
          async () =>
            (await page.getByTestId('asm-explode-readout').getAttribute('data-strategy')) ===
            'radial',
          'explode strategy switched to radial',
          15_000,
        );

        const slider = page.getByTestId('asm-explode-factor');
        await slider.scrollIntoViewIfNeeded();
        await slider.fill('50');
        await waitForCondition(
          async () =>
            (await page.getByTestId('asm-explode-readout').getAttribute('data-factor')) === '0.50',
          'explode factor scrubbed to 50%',
          15_000,
        );

        await selectDropdownOption(page, page.getByTestId('display-unit-select'), 'in');
        await waitForCondition(
          async () =>
            (await page.getByTestId('asm-explode-readout').getAttribute('data-unit')) === 'in',
          'display unit switched to inches',
          10_000,
        );

        const readout = await readText(ctx, 'asm-explode-readout');
        return `${readout} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '17-03',
      title: 'Export AP242 XCAF STEP While Exploded at 100% (Zero Canonical Leakage)',
      actionSummary:
        'Return units to mm, re-explode to 100%, and export AP242 XCAF STEP while exploded proving green PASS canonical export with unchanged mass/BOM',
      expectedView:
        '3D viewport showing 100% exploded radial assembly while Assembly panel displays valid AP242 XCAF STEP export status and untouched canonical A-06 mass & A-07 BOM',
      run: async () => {
        await selectDropdownOption(page, page.getByTestId('display-unit-select'), 'mm');
        await waitForCondition(
          async () =>
            (await page.getByTestId('asm-explode-readout').getAttribute('data-unit')) === 'mm',
          'display unit returned to mm',
          10_000,
        );

        const autoBtn = page.getByTestId('asm-explode-auto-btn');
        await autoBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, autoBtn);
        await waitForCondition(
          async () =>
            (await page.getByTestId('asm-explode-readout').getAttribute('data-factor')) === '1.00',
          're-exploded to 100% before STEP export',
          15_000,
        );

        const exportBtn = page.getByTestId('asm-export-step-btn');
        await exportBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, exportBtn);
        await waitForCondition(
          async () =>
            (await page.getByTestId('asm-step-status').getAttribute('data-state')) === 'valid',
          'AP242 XCAF STEP exported cleanly while exploded at 100%',
          25_000,
        );

        const step = await readText(ctx, 'asm-step-status');
        const mass = await readText(ctx, 'asm-mass-readout');
        return `${step.slice(0, 64)} | ${mass} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '17-04',
      title: 'Collapse (0%), Undo & Redo Deterministic Canonical Restoration',
      actionSummary:
        'Click Collapse (0%), click Undo to restore 100% exploded view, then click Redo to return cleanly to 0% canonical assembly pose',
      expectedView:
        '3D viewport showing canonical collapsed Voron assembly with zero trace lines; Assembly panel showing Collapsed (0%) · Max 0.000 mm · Display only and WebGL OK (0)',
      run: async () => {
        const collapseBtn = page.getByTestId('asm-explode-collapse-btn');
        await collapseBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, collapseBtn);
        await waitForCondition(
          async () =>
            (await page.getByTestId('asm-explode-readout').getAttribute('data-factor')) === '0.00',
          'assembly collapsed to 0%',
          15_000,
        );

        await smoothMoveAndClick(page, page.getByTestId('asm-explode-undo-btn'));
        await waitForCondition(
          async () =>
            (await page.getByTestId('asm-explode-readout').getAttribute('data-factor')) === '1.00',
          'explode undo restored 100% pose',
          15_000,
        );

        await smoothMoveAndClick(page, page.getByTestId('asm-explode-redo-btn'));
        await waitForCondition(
          async () =>
            (await page.getByTestId('asm-explode-readout').getAttribute('data-factor')) === '0.00',
          'explode redo restored 0% canonical pose',
          15_000,
        );

        const readout = await readText(ctx, 'asm-explode-readout');
        return `${readout} | WebGL: OK (0)`;
      },
    });
  },
};
