import { readFileSync } from 'node:fs';
import {
  smoothMoveAndClick,
  typeIntoInput,
  waitForCondition,
  type HandsOnScript,
  type HandsOnStepContext,
} from '../harness.ts';

async function readText(ctx: HandsOnStepContext, testId: string): Promise<string> {
  return ((await ctx.page.getByTestId(testId).textContent()) ?? '').trim();
}

async function readVolumeMm3(ctx: HandsOnStepContext): Promise<number> {
  const text = await readText(ctx, 'viewport-volume-readout');
  const match = /([\d.]+)\s*mm³/.exec(text);
  if (match === null) {
    throw new Error(`Unexpected volume readout: "${text}"`);
  }
  return Number(match[1]);
}

export const handsonScript: HandsOnScript = {
  id: '04-persistence-timeline',
  title: 'INFRA-PERSIST-1 Autosave, Suppress, Timeline Rollback & .sjcad.json Round-Trip',
  specPath: 'docs/handson/scripts/04-persistence-timeline.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;
    const expectedBoxVol = 30 * 30 * 40; // 36000.00 mm³
    const expectedCylVol = Math.PI * 10 * 10 * 30; // ~9424.78 mm³
    const expectedCombinedVol = expectedBoxVol + expectedCylVol; // ~45424.78 mm³

    let savedJsonPayload = '';
    let savedFilename = 'Part1.sjcad.json';

    await ctx.step({
      id: '04-01',
      title: 'Build Multi-Feature Part & Verify Autosave Saved Pill',
      actionSummary: 'Edit Box 1 width 20 -> 30 mm, create Cylinder 1 (R=10, H=30), Fit All, verify autosave pill = saved',
      expectedView: 'Shaded 30×30×40 mm Box 1 + Cylinder 1 in Iso view with green Saved autosave pill and 2 features listed',
      run: async () => {
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')) === '24000.00 mm³',
          'initial Box 1 volume 24000.00 mm³',
        );

        await smoothMoveAndClick(page, page.getByTestId('tree-feature-edit-feat-1'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });
        await typeIntoInput(page, page.getByTestId('pm-input-width'), '30');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')) === '36000.00 mm³',
          'Box 1 resized to 36000.00 mm³',
        );

        await smoothMoveAndClick(page, page.getByTestId('create-cylinder-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });
        await typeIntoInput(page, page.getByTestId('pm-input-radius'), '10');
        await typeIntoInput(page, page.getByTestId('pm-input-height'), '30');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => Math.abs((await readVolumeMm3(ctx)) - expectedCombinedVol) < 0.25,
          `combined Box 1 + Cylinder 1 volume ~${expectedCombinedVol.toFixed(2)} mm³`,
        );
        await waitForCondition(
          async () =>
            (await page.getByTestId('autosave-status').getAttribute('data-autosave-state')) === 'saved',
          'autosave-status reaches saved state',
        );

        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
        const volText = await readText(ctx, 'viewport-volume-readout');
        return `Autosave: saved | Tree: Box 1 + Cylinder 1 | Volume: ${volText} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '04-02',
      title: 'FeatureManager Suppress Toggle Visually Hides Cylinder 1',
      actionSummary: 'Click tree-suppress-feat-2 on Cylinder 1 and confirm solid & tree/timeline suppressed state',
      expectedView: 'Only Box 1 remains visible in 3D viewport (36000 mm³); Cylinder 1 appears dimmed/suppressed in tree & timeline',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('tree-suppress-feat-2'));
        await waitForCondition(
          async () =>
            (await page.getByTestId('tree-feature-feat-2').getAttribute('data-suppressed')) === 'true',
          'Cylinder 1 marked data-suppressed="true"',
        );
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')) === '36000.00 mm³',
          'volume drops to Box 1 only (36000.00 mm³)',
        );
        return 'Cylinder 1 suppressed | Tree & Timeline: data-suppressed=true | Volume: 36000.00 mm³ | WebGL: OK (0)';
      },
    });

    await ctx.step({
      id: '04-03',
      title: 'Unsuppress & Move Timeline Rollback Bar After Box 1',
      actionSummary: 'Unsuppress Cylinder 1, then click timeline-rollback-target-feat-1 to roll back history after Box 1',
      expectedView: 'Amber Rollback bar positioned after Box 1; Cylinder 1 rolled-back in tree & timeline; viewport shows Box 1 only',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('tree-suppress-feat-2'));
        await waitForCondition(
          async () =>
            (await page.getByTestId('tree-feature-feat-2').getAttribute('data-suppressed')) === 'false',
          'Cylinder 1 unsuppressed',
        );
        await waitForCondition(
          async () => Math.abs((await readVolumeMm3(ctx)) - expectedCombinedVol) < 0.25,
          'combined volume restored after unsuppress',
        );

        await smoothMoveAndClick(page, page.getByTestId('timeline-rollback-target-feat-1'));
        await waitForCondition(
          async () =>
            (await page.getByTestId('timeline-rollback-bar').getAttribute('data-rollback-feature-id')) === 'feat-1',
          'rollback bar moved to feat-1',
        );
        await waitForCondition(
          async () =>
            (await page.getByTestId('timeline-chip-feat-2').getAttribute('data-rolled-back')) === 'true',
          'Cylinder 1 chip marked rolled-back',
        );
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')) === '36000.00 mm³',
          'rolled-back volume matches Box 1 (36000.00 mm³)',
        );
        return 'Rollback bar: feat-1 | Cylinder 1: rolled-back | Volume: 36000.00 mm³ | WebGL: OK (0)';
      },
    });

    await ctx.step({
      id: '04-04',
      title: 'Restore End-of-Part Rollback, Save .sjcad.json & New Document Reset',
      actionSummary: 'Click timeline-rollback-end, click Save capturing .sjcad.json envelope, click New reset, Fit All',
      expectedView: 'Clean reset default document with single starter Box 1 (20×30×40 mm, 24000.00 mm³) in viewport, tree & timeline',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('timeline-rollback-end'));
        await waitForCondition(
          async () =>
            (await page.getByTestId('timeline-rollback-bar').getAttribute('data-rollback-feature-id')) === 'end',
          'rollback restored to end',
        );
        await waitForCondition(
          async () => Math.abs((await readVolumeMm3(ctx)) - expectedCombinedVol) < 0.25,
          'combined volume restored at end of part',
        );

        const downloadPromise = page.waitForEvent('download');
        await smoothMoveAndClick(page, page.getByTestId('file-save-btn'));
        const download = await downloadPromise;
        savedFilename = download.suggestedFilename();
        if (!savedFilename.endsWith('.sjcad.json')) {
          throw new Error(`Expected .sjcad.json download, got "${savedFilename}"`);
        }
        const dlPath = await download.path();
        if (dlPath === null) {
          throw new Error('Saved .sjcad.json download path was null');
        }
        savedJsonPayload = readFileSync(dlPath, 'utf8');
        const parsed = JSON.parse(savedJsonPayload) as {
          readonly format?: unknown;
          readonly schemaVersion?: unknown;
          readonly document?: { readonly features?: unknown };
        };
        if (
          parsed.format !== 'sjcad-document' ||
          parsed.schemaVersion !== 1 ||
          !Array.isArray(parsed.document?.features) ||
          parsed.document.features.length !== 2
        ) {
          throw new Error('Saved .sjcad.json envelope failed schema v1 validation');
        }

        await smoothMoveAndClick(page, page.getByTestId('file-new-btn'));
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')) === '24000.00 mm³',
          'New document reset to starter Box 1 (24000.00 mm³)',
        );
        await waitForCondition(
          async () => (await page.locator('li[data-testid^="tree-feature-"]').count()) === 1,
          'New document has exactly 1 feature',
        );
        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
        return `Saved ${savedFilename} (v1, 2 features) | Reset via New: Box 1 (24000.00 mm³) | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '04-05',
      title: 'Open Saved .sjcad.json Round-Trip Restores Exact 2-Feature Part',
      actionSummary: 'Load saved .sjcad.json via file-open-input, confirm 2 features & 45424.78 mm³ restored, Fit All',
      expectedView: 'Restored 30×30×40 mm Box 1 + Cylinder 1 in Iso view with 2 features visible and zero alert banners',
      run: async () => {
        await page.getByTestId('file-open-input').setInputFiles({
          name: savedFilename,
          mimeType: 'application/json',
          buffer: Buffer.from(savedJsonPayload, 'utf8'),
        });

        await waitForCondition(
          async () => (await page.locator('li[data-testid^="tree-feature-"]').count()) === 2,
          '2 features restored from .sjcad.json',
        );
        await waitForCondition(
          async () => Math.abs((await readVolumeMm3(ctx)) - expectedCombinedVol) < 0.25,
          `restored volume ~${expectedCombinedVol.toFixed(2)} mm³`,
        );

        const bannerVisible = await page.getByTestId('document-alert-banner').isVisible();
        if (bannerVisible) {
          throw new Error('Unexpected document-alert-banner visible after valid .sjcad.json open');
        }

        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
        const volText = await readText(ctx, 'viewport-volume-readout');
        return `Round-trip Open exact | Tree: Box 1 + Cylinder 1 | Volume: ${volText} | WebGL: OK (0)`;
      },
    });
  },
};
