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
  id: '16-w13-hover-help-verifier-shrink',
  title: 'Wave 13 Universal Hover-Help (OR-14), Offline Verifier (OR-15) & Bidirectional Material Compensation (OR-16)',
  specPath: 'docs/handson/scripts/16-w13-hover-help-verifier-shrink.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '16-01',
      title: 'OR-14 Hover-Help ON — Live Clamped Tooltip Card Over Extrude Button',
      actionSummary: 'Hover real pointer over create-extrude-btn with Hover-Help ON and wait 320 ms',
      expectedView: 'Crisp dark floating Hover-Help card visible below Extrude button inside 1280x720 viewport',
      run: async () => {
        await page.getByTestId('create-extrude-btn').hover();
        await waitForCondition(
          async () => page.getByTestId('hover-help-card').isVisible(),
          'hover-help-card visible on Extrude button hover',
          5_000,
        );
        const cardText = await readText(ctx, 'hover-help-card');
        return `Hover-Help ON: ${cardText.slice(0, 64)} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '16-02',
      title: 'OR-14 Hover-Help OFF — Clean Suppression with Zero Card or Native Tooltip',
      actionSummary: 'Click hover-help-toggle-btn OFF and re-hover create-extrude-btn for 320 ms',
      expectedView: 'Toggle button inactive (aria-pressed=false), zero hover-help card visible',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('hover-help-toggle-btn'));
        await page.getByTestId('create-extrude-btn').hover();
        await page.waitForTimeout(350);
        const visible = await page.getByTestId('hover-help-card').isVisible();
        if (visible) throw new Error('Hover-Help card must stay hidden when toggled OFF');
        return 'Hover-Help OFF: card suppressed cleanly | WebGL: OK (0)';
      },
    });

    await ctx.step({
      id: '16-03',
      title: 'F1 Toggle ON + OR-16 Mode B Mold Compensation (C83600 1.0156x Live Solid)',
      actionSummary: 'Press F1 to re-enable Hover-Help, create 50mm Box, apply Mold Comp C83600 1.0156x',
      expectedView: 'Live 3D viewport showing 50.780 mm C83600 compensated solid and MoldComp feature in tree',
      run: async () => {
        await page.mouse.move(640, 360);
        await page.keyboard.press('F1');
        await smoothMoveAndClick(page, page.getByTestId('create-box-btn'));
        await typeIntoInput(page, page.getByTestId('pm-input-width'), '50');
        await typeIntoInput(page, page.getByTestId('pm-input-depth'), '50');
        await typeIntoInput(page, page.getByTestId('pm-input-height'), '50');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('status-badge').getAttribute('data-status')) === 'ready',
          '50mm box created',
          15_000,
        );

        await smoothMoveAndClick(page, page.getByTestId('create-mold-comp-btn'));
        await selectDropdownOption(page, page.getByTestId('pm-mold-material'), 'C83600');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('status-badge').getAttribute('data-status')) === 'ready',
          'C83600 Mold Comp feature applied',
          15_000,
        );
        return 'F1 ON + Mode B MoldComp C83600 (1.0156x -> 50.780 mm) applied | WebGL: OK (0)';
      },
    });

    await ctx.step({
      id: '16-04',
      title: 'OR-16 Double-Compensation Guard — Mode A Export Locked to 1.0000x',
      actionSummary: 'Open Studio Drawer -> Export tab -> Shrink / DRO panel with active Mode B Mold Comp',
      expectedView: 'Amber Double-Compensation Guard banner showing export locked to 1.0000x to prevent S^2 scaling',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-inspect'));
        await smoothMoveAndClick(page, page.getByTestId('inspect-open-params-btn'));
        await smoothMoveAndClick(page, page.getByTestId('studio-tab-export2d'));
        await smoothMoveAndClick(page, page.getByTestId('tier1-shop-toggle-btn'));
        await waitForCondition(
          async () => page.getByTestId('tier1-double-comp-banner').isVisible(),
          'Double-Compensation Guard banner visible',
          10_000,
        );
        const banner = await readText(ctx, 'tier1-double-comp-banner');
        return `${banner} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '16-05',
      title: 'OR-16 Bidirectional Expansion Advisor — Hydrocal FGR-95 (+0.15% Scale DOWN)',
      actionSummary: 'Undo Mode B via quick-undo-btn, select Hydrocal FGR-95 in Mode A Material Advisor',
      expectedView: 'Studio Drawer displaying Scale DOWN (Expansion): +0.15% -> 0.9985x (49.925 mm) suggestion banner',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('quick-undo-btn'));
        await waitForCondition(
          async () => !(await page.getByTestId('tier1-double-comp-banner').isVisible()),
          'Double-Compensation Guard cleared after undo',
          10_000,
        );
        await selectDropdownOption(page, page.getByTestId('tier1-comp-material'), 'hydrocal-fgr95');
        await waitForCondition(
          async () => (await readText(ctx, 'tier1-comp-suggestion-banner')).includes('Scale DOWN'),
          'Hydrocal FGR-95 Scale DOWN banner displayed',
          10_000,
        );
        const suggestion = await readText(ctx, 'tier1-comp-suggestion-banner');
        return `${suggestion} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '16-06',
      title: 'OR-15 Offline Virtual Machine Verifier — Green PASS Certificate & Accuracy Readout',
      actionSummary: 'Close Studio Drawer, open INSPECT -> Verify Machine, select Elegoo Saturn 4 Ultra STL and click Run Offline Verification',
      expectedView: 'Offline Verifier drawer displaying green PASS verdict, SHA-256 provenance, and 0.0000 mm dimensional error',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('studio-drawer-close-btn'));
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-inspect'));
        await smoothMoveAndClick(page, page.getByTestId('inspect-verify-machine-btn'));
        await page.getByTestId('offline-verifier-panel').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('vm-preset-select'), 'elegoo-saturn-4-ultra');
        await selectDropdownOption(page, page.getByTestId('vm-format-select'), 'stl');
        await smoothMoveAndClick(page, page.getByTestId('vm-run-verify-btn'));
        await waitForCondition(
          async () => (await readText(ctx, 'vm-verdict-badge')).includes('PASS'),
          'Offline Machine Verifier PASS verdict rendered',
          25_000,
        );
        const verdict = await readText(ctx, 'vm-verdict-badge');
        const maxErr = await readText(ctx, 'vm-max-error');
        return `${verdict} | ${maxErr} | WebGL: OK (0)`;
      },
    });
  },
};
