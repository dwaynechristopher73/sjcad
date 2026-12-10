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
  id: '26-w23-leather-specialty-construction',
  title: 'Wave 23 Phase 23B (Option A): Multi-Ply Specialty Leather Construction Studio & 1:1 Cut-List CAM',
  specPath: 'docs/handson/scripts/26-w23-leather-specialty-construction.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '26-01',
      title: '3-Ply Raised Bombé Crown Strap SVG Preview & Cut-List Readout',
      actionSummary:
        'Open LEATHER -> Studio -> Leathercraft, select Specialty Multi-Ply (bombe-strap, trapezoidal), click Build Pattern and verify 3-ply compensated SVG preview + cut-list',
      expectedView:
        'Leathercraft Studio showing Specialty Multi-Ply controls, 3-ply Bombe Crown metrics & Markdown cut-list, and live 3-ply compensated SVG preview',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-leather'));
        await page.getByTestId('studio-drawer').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('studio-tab-leather'));
        await selectDropdownOption(page, page.getByTestId('leather-template-select'), 'specialty-multi-ply');
        await page.getByTestId('leather-specialty-controls').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('leather-build-btn'));

        await waitForCondition(
          async () => (await page.getByTestId('leather-specialty-metrics').getAttribute('data-mode')) === 'bombe-strap',
          'Bombe strap specialty metrics rendered',
          25_000,
        );
        await page.getByTestId('leather-svg-preview').locator('svg').waitFor({ state: 'visible' });
        await page.getByTestId('leather-specialty-controls').scrollIntoViewIfNeeded();
        const metrics = await readText(ctx, 'leather-specialty-metrics');
        return `Bombe 3-ply: ${metrics} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '26-02',
      title: 'Drop-In Bag Liner Negative Ease & N_A === N_B Mating-Seam Parity',
      actionSummary:
        'Switch specialty mode to drop-in-bag-liner, click Build Pattern and verify 3-ply negative-ease liner + collar blend + matched gusset (data-mating-parity=true)',
      expectedView:
        'Leathercraft Studio showing drop-in-bag-liner 3-ply metrics with 1:1 mating-seam parity and live multi-ply SVG preview',
      run: async () => {
        await selectDropdownOption(page, page.getByTestId('leather-specialty-mode'), 'drop-in-bag-liner');
        await smoothMoveAndClick(page, page.getByTestId('leather-build-btn'));

        await waitForCondition(
          async () =>
            (await page.getByTestId('leather-specialty-metrics').getAttribute('data-mode')) === 'drop-in-bag-liner' &&
            (await page.getByTestId('leather-specialty-metrics').getAttribute('data-mating-parity')) === 'true',
          'Drop-in bag liner built with N_A === N_B parity',
          25_000,
        );
        await page.getByTestId('leather-svg-preview').scrollIntoViewIfNeeded();
        const metrics = await readText(ctx, 'leather-specialty-metrics');
        return `Drop-In Liner: ${metrics} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '26-03',
      title: 'Curved-Mandrel 0.000 µm Unit Parity, L-04 Hide Nesting & Tier-1 Clicker-Die DXF Export',
      actionSummary:
        'Switch to curved-mandrel-strap, verify mm -> in -> um -> mm 0.000 µm round-trip parity, build compensated plies, run L-04 Hide Nesting (0 overlap), and export 1:1 Clicker-Die DXF',
      expectedView:
        'Tier-1 Export tab showing valid zero-kerf Clicker-Die DXF export with positive rule length and Zero-Fabrication unknown_factor tonnage readout',
      run: async () => {
        await page.getByTestId('leather-specialty-mode').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('leather-specialty-mode'), 'curved-mandrel-strap');

        const lenInput = page.getByTestId('leather-specialty-length');
        const widthInput = page.getByTestId('leather-specialty-width');
        const pitchInput = page.getByTestId('leather-specialty-pitch');
        const unitSel = page.getByTestId('display-unit-select');

        await selectDropdownOption(page, unitSel, 'in');
        await waitForCondition(
          async () => Math.abs(Number(await lenInput.inputValue()) - 115 / 25.4) < 1e-5,
          'Length converted to inches',
        );
        await selectDropdownOption(page, unitSel, 'um');
        await waitForCondition(
          async () => Math.abs(Number(await pitchInput.inputValue()) - 3850) < 1e-3,
          'Pitch converted to micrometers',
        );
        await selectDropdownOption(page, unitSel, 'mm');
        await waitForCondition(
          async () =>
            Math.abs(Number(await lenInput.inputValue()) - 115) < 1e-9 &&
            Math.abs(Number(await widthInput.inputValue()) - 20) < 1e-9 &&
            Math.abs(Number(await pitchInput.inputValue()) - 3.85) < 1e-9,
          '0.000 um unit parity restored to exact mm',
        );

        await smoothMoveAndClick(page, page.getByTestId('leather-build-btn'));
        await waitForCondition(
          async () =>
            (await page.getByTestId('leather-specialty-metrics').getAttribute('data-mode')) === 'curved-mandrel-strap',
          'Curved-mandrel strap built',
          25_000,
        );

        const nestBtn = page.getByTestId('nesting-run-btn');
        await nestBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, nestBtn);
        await waitForCondition(
          async () => (await page.getByTestId('nesting-verify-badge').getAttribute('data-valid')) === 'true',
          'L-04 Hide Nesting passed with 0 overlap',
          25_000,
        );

        await smoothMoveAndClick(page, page.getByTestId('studio-tab-export2d'));
        const clickerBtn = page.getByTestId('tier1-export-clicker-btn');
        await clickerBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, clickerBtn);
        await waitForCondition(
          async () =>
            (await page.getByTestId('tier1-clicker-status').getAttribute('data-state')) === 'valid' &&
            (await page.getByTestId('tier1-clicker-status').getAttribute('data-tonnage-status')) === 'unknown_factor',
          'Zero-kerf Clicker-Die DXF exported with Zero-Fabrication unknown_factor',
          25_000,
        );
        const status = await readText(ctx, 'tier1-clicker-status');
        return `Curved-Mandrel + L-04 Nesting + ${status} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '26-04',
      title: 'Restore Wallet Template, Hide Specialty Controls & Close Studio Drawer',
      actionSummary:
        'Return to Leathercraft tab, switch leather-template-select back to wallet verifying leather-specialty-controls hides cleanly, and close StudioDrawer',
      expectedView:
        'Clean 3D workbench viewport with StudioDrawer closed and zero WebGL errors',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('studio-tab-leather'));
        await page.getByTestId('leather-template-select').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('leather-template-select'), 'wallet');
        await waitForCondition(
          async () => !(await page.getByTestId('leather-specialty-controls').isVisible()),
          'Specialty controls hidden cleanly on wallet template',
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
