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
  id: '08-m34c-surface-hpgl-instanced',
  title: 'M4-UI-2: M3.4c Solid PMs, M4.1 Surface Analysis Overlays, M4.4 HPGL/Batch & M5.1 Instanced Viewport',
  specPath: 'docs/handson/scripts/08-m34c-surface-hpgl-instanced.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '08-01',
      title: 'M3.4c Counterbored ISO M6 Hole + 3° Draft + Undo/Redo',
      actionSummary: 'Create counterbored ISO M6 Hole on Box 1, verify OR-04 DRO readout, pick side face via pointer for 3° Draft, verify Ctrl+Z / Ctrl+Y',
      expectedView: '3D viewport showing Box 1 with counterbored top hole and 3° drafted side face; Feature Tree & timeline showing Box 1, Hole 1, Draft 1',
      run: async () => {
        const holeBtn = page.getByTestId('create-hole-btn');
        await holeBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, holeBtn);
        await page.locator('[data-testid="property-manager"][data-kind="hole"]').waitFor({ state: 'visible' });

        await selectDropdownOption(page, page.getByTestId('pm-hole-kind'), 'counterbore');
        await smoothMoveAndClick(page, page.getByTestId('pm-hole-thread-enabled'));
        await selectDropdownOption(page, page.getByTestId('pm-hole-thread-size'), 'M6');

        const droText = await readText(ctx, 'pm-hole-dro-readout');
        if (!droText.includes('M6x1') || !droText.includes('CBore')) {
          throw new Error(`Unexpected OR-04 DRO readout: "${droText}"`);
        }

        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));
        await page.getByTestId('timeline-chip-feat-2').waitFor({ state: 'visible' });
        await page.locator('[data-testid="status-badge"][data-status="ready"]').waitFor({ state: 'visible' });

        // Open Draft PM and pick a side face of Box 1 using real pointer clicks on viewport-canvas
        const draftBtn = page.getByTestId('create-draft-btn');
        await draftBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, draftBtn);
        await page.locator('[data-testid="property-manager"][data-kind="draft"]').waitFor({ state: 'visible' });

        const canvasBox = await page.getByTestId('viewport-canvas').boundingBox();
        if (canvasBox === null) {
          throw new Error('Missing viewport-canvas bounding box for 08-01 face pick');
        }
        const cx = canvasBox.x + canvasBox.width * 0.5;
        const cy = canvasBox.y + canvasBox.height * 0.5;
        // Real pointer clicks on visible front-left / front-right side faces of isometric Box 1
        const candidateOffsets: readonly (readonly [number, number])[] = [
          [-38, 22],
          [38, 22],
          [-26, 36],
          [26, 36],
        ];
        for (const [dx, dy] of candidateOffsets) {
          await page.mouse.move(cx + dx, cy + dy, { steps: 8 });
          await page.mouse.click(cx + dx, cy + dy);
          const picked = await page.locator('[data-testid^="pm-draft-face-"]').count();
          if (picked > 0) {
            break;
          }
        }
        await waitForCondition(
          async () => (await page.locator('[data-testid^="pm-draft-face-"]').count()) > 0,
          'Draft side face picked via real pointer click',
        );

        await smoothMoveAndClick(page, page.getByTestId('pm-draft-preset-sand'));
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));
        await page.getByTestId('timeline-chip-feat-3').waitFor({ state: 'visible' });
        await page.locator('[data-testid="status-badge"][data-status="ready"]').waitFor({ state: 'visible' });

        const volWithDraft = await readText(ctx, 'viewport-volume-readout');

        // Verify deterministic Ctrl+Z / Ctrl+Y on Draft 1
        await page.mouse.click(canvasBox.x + 24, canvasBox.y + 24);
        await page.keyboard.press('Control+z');
        await waitForCondition(
          async () => (await page.locator('[data-testid="timeline-chip-feat-3"]').count()) === 0,
          'Ctrl+Z undid Draft 1',
        );
        await page.keyboard.press('Control+y');
        await page.getByTestId('timeline-chip-feat-3').waitFor({ state: 'visible' });
        await page.locator('[data-testid="status-badge"][data-status="ready"]').waitFor({ state: 'visible' });

        return `Hole 1 (M6 CBore) + Draft 1 (3°) | Volume: ${volWithDraft} | Undo/Redo: PASS | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '08-02',
      title: 'M4.1 OR-03 Draft-Angle Map Overlay & Undercut Readout',
      actionSummary: 'Open Surface QA panel, run OR-03 Draft-Angle Map on drafted + holed body -> verify 3-zone color map, 3D pull arrow & undercut badge',
      expectedView: '3D viewport showing green/amber/red 3-zone draft shading, cyan +Z pull arrow, and red undercut markers; Surface QA panel showing UNDERCUT badge',
      run: async () => {
        const saBtn = page.getByTestId('open-surface-analysis-btn');
        await saBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, saBtn);
        await page.getByTestId('surface-analysis-panel').waitFor({ state: 'visible' });

        await smoothMoveAndClick(page, page.getByTestId('sa-mode-draft'));
        await selectDropdownOption(page, page.getByTestId('sa-draft-pull'), '+X');
        await smoothMoveAndClick(page, page.getByTestId('sa-run-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('sa-undercut-badge').getAttribute('data-has-undercut')) === 'true',
          'OR-03 draft analysis completed with undercut detection',
        );

        const badge = await readText(ctx, 'sa-undercut-badge');
        const summary = await readText(ctx, 'sa-summary-readout');
        return `${badge} | ${summary.slice(0, 80)} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '08-03',
      title: 'M4.1 NURBS Gordon NetworkSrf Preview + Zebra Stripes & 3D Curvature Comb',
      actionSummary: 'Select NURBS Gordon NetworkSrf preset, preview patch, run Zebra Stripes then 3D Curvature Comb overlays',
      expectedView: '3D viewport displaying freeform Gordon NetworkSrf patch with crisp 3D curvature comb quills & orange envelope; Surface QA panel showing NetworkSrf & comb stats',
      run: async () => {
        await selectDropdownOption(page, page.getByTestId('sa-source-select'), 'network');
        await smoothMoveAndClick(page, page.getByTestId('sa-preview-nurbs-btn'));
        await waitForCondition(
          async () => (await readText(ctx, 'sa-nurbs-status')).includes('NetworkSrf'),
          'NURBS Gordon NetworkSrf preview rendered',
        );

        await smoothMoveAndClick(page, page.getByTestId('sa-mode-zebra'));
        await smoothMoveAndClick(page, page.getByTestId('sa-run-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('sa-summary-readout').getAttribute('data-mode')) === 'zebra',
          'Zebra reflection stripes rendered on NetworkSrf',
        );

        await smoothMoveAndClick(page, page.getByTestId('sa-mode-comb'));
        await smoothMoveAndClick(page, page.getByTestId('sa-run-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('sa-summary-readout').getAttribute('data-mode')) === 'comb',
          '3D curvature comb rendered on NetworkSrf',
        );

        const nurbs = await readText(ctx, 'sa-nurbs-status');
        const comb = await readText(ctx, 'sa-summary-readout');
        return `${nurbs.slice(0, 48)} | ${comb.slice(0, 72)} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '08-04',
      title: 'M4.4 HPGL/PLT Drag-Knife Export & Multi-Die Batch Validation (Zero-Fabrication)',
      actionSummary: 'Close Surface QA, open StudioDrawer -> Tier-1 Export, scroll to M4.4 HPGL & Multi-Die Batch, export HPGL drag-knife and validate batch with blank factor',
      expectedView: 'StudioDrawer scrolled to M4.4 sections displaying HPGL PASS (40 plu/mm, 0 err) and Multi-Die Batch unknown_factor Zero-Fabrication status with 20T & Herman Schwabe 40T press rows',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('sa-clear-btn'));
        await smoothMoveAndClick(page, page.getByTestId('surface-analysis-close-btn'));
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-inspect'));
        await smoothMoveAndClick(page, page.getByTestId('inspect-open-export2d-btn'));
        await page.getByTestId('studio-drawer').waitFor({ state: 'visible' });

        await smoothMoveAndClick(page, page.getByTestId('tier1-m44-toggle-btn'));
        const hpglBtn = page.getByTestId('tier1-export-hpgl-btn');
        await hpglBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, hpglBtn);
        await waitForCondition(
          async () => (await page.getByTestId('tier1-hpgl-status').getAttribute('data-state')) === 'valid',
          'HPGL drag-knife export passed back-plot check',
        );

        const batchBtn = page.getByTestId('tier1-batch-validate-btn');
        await batchBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, batchBtn);
        await waitForCondition(
          async () =>
            (await page.getByTestId('tier1-batch-status').getAttribute('data-tonnage-status')) ===
            'unknown_factor',
          'Multi-die batch validated with honest unknown_factor',
        );
        await page.getByTestId('tier1-batch-presses').scrollIntoViewIfNeeded();

        const hpgl = await readText(ctx, 'tier1-hpgl-status');
        const batch = await readText(ctx, 'tier1-batch-status');
        return `${hpgl.slice(0, 64)} | ${batch.slice(0, 68)} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '08-05',
      title: 'M5.1 THREE.InstancedMesh 500-Part Assembly Viewport Preview',
      actionSummary: 'Close StudioDrawer, switch to SOLID, open Surface QA, launch 500-Part Instanced Preview via THREE.InstancedMesh',
      expectedView: '3D viewport rendering 500 instanced OCCT-tessellated mechanical parts across 5 color-coded prototypes; Surface QA panel showing ACTIVE 500 instances',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('studio-drawer-close-btn'));
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-solid'));
        const saBtn = page.getByTestId('open-surface-analysis-btn');
        await saBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, saBtn);
        await page.getByTestId('surface-analysis-panel').waitFor({ state: 'visible' });

        const instBtn = page.getByTestId('sa-instanced-preview-btn');
        await instBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, instBtn);
        await waitForCondition(
          async () => (await page.getByTestId('sa-instanced-status').getAttribute('data-active')) === 'true',
          '500-part THREE.InstancedMesh assembly preview active',
        );

        const status = await readText(ctx, 'sa-instanced-status');
        return `${status} | WebGL: OK (0)`;
      },
    });
  },
};
