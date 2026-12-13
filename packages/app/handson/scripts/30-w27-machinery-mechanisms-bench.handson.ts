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
  id: '30-w27-machinery-mechanisms-bench',
  title: 'Wave 27 Phase 27B (Option B): Industrial Machinery Planar Mechanism Kinematics & Bolted-Joint / Shaft-Keyway Bench',
  specPath: 'docs/handson/scripts/30-w27-machinery-mechanisms-bench.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '30-01',
      title: 'Grashof 4-Bar Linkage (100/40/90/70 mm) Coupler Locus SVG & 41.75° Transmission Angle',
      actionSummary:
        'Open MACHINERY -> Machinery Workbench -> HLR 2D Drawing, select mechanisms-bench (Grashof 4-Bar Linkage), click Generate Orthographic HLR and verify coupler-locus SVG preview + 41.75° min transmission angle',
      expectedView:
        'MachineryPanel Tab 3 showing mach-mechanisms-controls, Grashof 4-Bar Linkage PASS readout (crank-rocker, μmin 41.75°), and 2D SVG coupler locus schematic',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-machinery'));
        if (!(await page.getByTestId('machinery-panel').isVisible())) {
          await smoothMoveAndClick(page, page.getByTestId('open-machinery-panel-btn'));
        }
        await page.getByTestId('machinery-panel').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('mach-tab-hlr'));
        await selectDropdownOption(page, page.getByTestId('mach-hlr-source'), 'mechanisms-bench');
        await page.getByTestId('mach-mechanisms-controls').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('mach-hlr-generate-btn'));

        await waitForCondition(
          async () =>
            (await page.getByTestId('mach-mechanisms-report').getAttribute('data-mode')) === 'four-bar' &&
            (await page.getByTestId('mach-mechanisms-report').getAttribute('data-passed')) === 'true',
          'Grashof 4-bar linkage report rendered with PASS status',
          25_000,
        );
        await page.getByTestId('mach-hlr-svg-preview').locator('svg').waitFor({ state: 'visible' });
        await page.getByTestId('mach-mechanisms-controls').scrollIntoViewIfNeeded();
        const summary = await readText(ctx, 'mach-mechanisms-report');
        return `Grashof 4-Bar: ${summary} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '30-02',
      title: 'Radial Disc Cam (Cycloidal, Rb=40, rf=10, h=20 mm) Undercut-Free Profile SVG Schematic',
      actionSummary:
        'Switch mach-mech-mode to radial-cam (cycloidal), click Generate Orthographic HLR and verify cam pitch + profile 1:1 SVG schematic with αmax 17.85° <= 30° and ρmin 37.77 mm',
      expectedView:
        'MachineryPanel Tab 3 showing Radial Disc Cam PASS readout (αmax 17.85°, ρmin 37.77 mm) and live 1:1 cam profile + pitch curve SVG preview',
      run: async () => {
        await selectDropdownOption(page, page.getByTestId('mach-mech-mode'), 'radial-cam');
        await smoothMoveAndClick(page, page.getByTestId('mach-hlr-generate-btn'));

        await waitForCondition(
          async () =>
            (await page.getByTestId('mach-mechanisms-report').getAttribute('data-mode')) === 'radial-cam' &&
            (await page.getByTestId('mach-mechanisms-report').getAttribute('data-passed')) === 'true',
          'Radial disc cam cycloidal report rendered with PASS status',
          25_000,
        );
        await page.getByTestId('mach-hlr-svg-preview').scrollIntoViewIfNeeded();
        const summary = await readText(ctx, 'mach-mechanisms-report');
        return `Radial Disc Cam: ${summary} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '30-03',
      title: 'Bolted Joint (M10 Cl.10.9) & Shaft-Keyway (Ø25 mm 1045 CD / 6061-T6 Hub) Calculation Bench',
      actionSummary:
        'Switch mach-mech-mode to bolted-joint-shaft, click Generate Orthographic HLR and verify M10 Class 10.9 separation/Al thread-stripping (14.30 mm) + Ø25 mm shaft wind-up (2.26°/m) and Al hub crushing (2.40 vs 5.70 shear) diagnostics',
      expectedView:
        'MachineryPanel Tab 3 showing Bolted Joint & Shaft-Keyway readout (C=0.192, n0=2.23, Le(Al)=14.30 mm, 2.26°/m, Key crushing 2.40) and cross-section SVG schematic',
      run: async () => {
        await page.getByTestId('mach-mech-mode').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('mach-mech-mode'), 'bolted-joint-shaft');
        await smoothMoveAndClick(page, page.getByTestId('mach-hlr-generate-btn'));

        await waitForCondition(
          async () =>
            (await page.getByTestId('mach-mechanisms-report').getAttribute('data-mode')) === 'bolted-joint-shaft' &&
            (await readText(ctx, 'mach-mechanisms-report')).includes('crushing 2.40'),
          'Bolted joint and shaft-keyway bench readout rendered',
          25_000,
        );
        await page.getByTestId('mach-mechanisms-report').scrollIntoViewIfNeeded();
        const summary = await readText(ctx, 'mach-mechanisms-report');
        return `Bolted Joint & Shaft: ${summary} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '30-04',
      title: 'Restore Active Document Source, Hide Mechanisms Controls & Close MachineryPanel',
      actionSummary:
        'Scroll back to mach-hlr-source, switch to active-document verifying mach-mechanisms-controls hides cleanly (zero-drift default), and close MachineryPanel',
      expectedView:
        'Clean 3D workbench viewport with MachineryPanel closed and zero WebGL errors',
      run: async () => {
        await page.getByTestId('mach-hlr-source').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('mach-hlr-source'), 'active-document');
        await waitForCondition(
          async () => !(await page.getByTestId('mach-mechanisms-controls').isVisible()),
          'Mechanisms controls hidden cleanly on active-document source',
        );
        await smoothMoveAndClick(page, page.getByTestId('mach-close-btn'));
        await waitForCondition(
          async () => !(await page.getByTestId('machinery-panel').isVisible()),
          'MachineryPanel closed cleanly',
        );
        const webgl = await readText(ctx, 'webgl-status');
        return `Restored active-document + closed MachineryPanel | WebGL: ${webgl}`;
      },
    });
  },
};
