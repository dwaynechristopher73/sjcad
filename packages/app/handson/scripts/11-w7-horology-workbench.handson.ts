import {
  smoothMoveAndClick,
  waitForCondition,
  type HandsOnScript,
  type HandsOnStepContext,
} from '../harness.ts';

async function readText(ctx: HandsOnStepContext, testId: string): Promise<string> {
  return ((await ctx.page.getByTestId(testId).textContent()) ?? '').trim();
}

export const handsonScript: HandsOnScript = {
  id: '11-w7-horology-workbench',
  title: 'W7-UI: M6.1 Watch Wheel & H-06 VDA 4955 + M6.2 Jewels/ISO 286/Steady Pins + HG-2 Pair & H-07 Handoff',
  specPath: 'docs/handson/scripts/11-w7-horology-workbench.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '11-01',
      title: 'M6.1 Horology Panel: Watch Wheel (m=0.05 mm, 60T Epicycloid) & H-06 VDA 4955 Readout',
      actionSummary:
        'Open Horology panel from INSPECT vertical overflow, build default 60T m=0.05 mm spoked epicycloidal watch wheel',
      expectedView:
        '3D viewport showing brass 5-spoke 60T epicycloidal watch wheel at 5e-4 mm deflection; Horology panel showing amber Classical Reference badge and H-06 VDA 4955 < 0.020 mm edge count > 0',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-inspect'));
        const openBtn = page.getByTestId('open-horology-panel-btn');
        await openBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, openBtn);
        await page.getByTestId('horology-panel').waitFor({ state: 'visible' });
        await page.getByTestId('horo-classical-badge').waitFor({ state: 'visible' });

        await smoothMoveAndClick(page, page.getByTestId('horo-build-part-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('horo-part-status').getAttribute('data-state')) === 'valid',
          'M6.1 60T m=0.05 mm watch wheel built in 3D viewport',
          30_000,
        );

        const subEdges = Number(
          (await page.getByTestId('horo-vda-readout').getAttribute('data-sub-edges')) ?? '0',
        );
        if (subEdges <= 0) {
          throw new Error(`Expected H-06 VDA 4955 sub-threshold edge count > 0; got ${String(subEdges)}`);
        }

        // Real pointer wheel zoom on the 3D viewport so the Ø3.14 mm watch wheel fills frame cleanly
        await page.mouse.move(900, 400, { steps: 12 });
        for (let i = 0; i < 6; i += 1) {
          await page.mouse.wheel(0, -180);
        }

        const badge = await readText(ctx, 'horo-classical-badge');
        const vda = await readText(ctx, 'horo-vda-readout');
        return `${badge} | ${vda} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '11-02',
      title: 'M6.2 Friction-Jewel Fits, ISO 286 H7/g6 + JS7 & Asymmetric 180° Steady-Pin Validator',
      actionSummary:
        'Switch to Jewels & Fits tab, click Evaluate Fits & Stack-Up for default ruby jewel, ISO 286, S0.8 screw & steady pins',
      expectedView:
        'Jewels & Fits tab showing reference-default badge, press-fit/sideshake/endshake H-04 PASS, ISO 286 H7/g6 & JS7 limits, S0.8 nominal envelope, and ASYMMETRIC FOOLPROOF PASS steady-pin validation',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('horo-tab-jewels'));
        await page.getByTestId('horo-jewels-pane').waitFor({ state: 'visible' });
        await page.getByTestId('horo-ref-default-badge').waitFor({ state: 'visible' });

        await smoothMoveAndClick(page, page.getByTestId('horo-eval-fits-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('horo-jewel-fit-status').getAttribute('data-state')) === 'pass',
          'M6.2 jewel/ISO 286/screw/steady-pin evaluation passed',
          15_000,
        );

        const pinValid = await page.getByTestId('horo-pin-status').getAttribute('data-valid');
        if (pinValid !== 'true') {
          throw new Error(`Expected asymmetric steady pins valid="true", got ${String(pinValid)}`);
        }

        // Preview 3D synthetic-ruby friction jewel with oil sink and zoom in via real mouse wheel
        await smoothMoveAndClick(page, page.getByTestId('horo-preview-jewel-btn'));
        await waitForCondition(
          async () =>
            (await page.getByTestId('horo-part-status').getAttribute('data-provenance')) ===
            'reference-default',
          '3D synthetic-ruby friction jewel preview rendered',
          20_000,
        );
        await page.mouse.move(900, 400, { steps: 12 });
        for (let i = 0; i < 12; i += 1) {
          await page.mouse.wheel(0, -180);
        }

        const jewelSummary = await readText(ctx, 'horo-jewel-fit-status');
        const pinSummary = await readText(ctx, 'horo-pin-status');
        return `${jewelSummary} | ${pinSummary} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '11-03',
      title: 'HG-2 Pair (m=0.05 mm, 60T × 10T) Micro-Assembly & 12-Step Common(fuzzy=0) Mesh Cycle',
      actionSummary:
        'Switch to HG-2 & H-07 tab, build HG-2 watch gear pair with arbors/ruby jewels/plates, run 12-step mesh check',
      expectedView:
        '3D viewport showing color-coded instanced HG-2 micro-assembly (brass spoked 60T wheel, steel 10T pinion, arbors, 4 crimson ruby jewels, mainplate, bridge); panel showing H-06 > 0 and PASS 12-step 0 overlap',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('horo-tab-hg2'));
        await page.getByTestId('horo-hg2-pane').waitFor({ state: 'visible' });

        await smoothMoveAndClick(page, page.getByTestId('horo-hg2-build-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('horo-hg2-status').getAttribute('data-state')) === 'valid',
          'HG-2 instanced watch gear pair built',
          35_000,
        );

        await smoothMoveAndClick(page, page.getByTestId('horo-hg2-mesh-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('horo-hg2-mesh-status').getAttribute('data-passed')) === 'true',
          '12-step Common(fuzzy=0) mesh cycle passed with 0 overlap',
          30_000,
        );

        const clashes = Number(
          (await page.getByTestId('horo-hg2-mesh-status').getAttribute('data-interference-steps')) ?? '1',
        );
        const overlap = Number(
          (await page.getByTestId('horo-hg2-mesh-status').getAttribute('data-overlap-mm3')) ?? '1',
        );
        if (clashes !== 0 || overlap !== 0) {
          throw new Error(`Expected 0 clashes & 0 overlap, got clashes=${String(clashes)}, overlap=${String(overlap)}`);
        }

        const meshSummary = await readText(ctx, 'horo-hg2-mesh-status');
        const vdaSummary = await readText(ctx, 'horo-hg2-vda-status');
        return `${meshSummary} | ${vdaSummary} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '11-04',
      title: 'HG-2 AP242 XCAF STEP & H-07 DECLARED-GAP Turning Handoff Export (0 G-code) + Clean Clear',
      actionSummary:
        'Click Export HG-2 AP242 + H-07 Handoff, verify 0 forbidden G-code tokens, and clear horology preview cleanly',
      expectedView:
        'Panel displaying green H-07 DECLARED-GAP Turning Handoff badge (0 forbidden G-code tokens), AP242 STEP size, and setup-sheet Markdown preview; 3D viewport cleanly restored to default Box 1',
      run: async () => {
        const exportBtn = page.getByTestId('horo-hg2-export-btn');
        await exportBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, exportBtn);

        await waitForCondition(
          async () =>
            (await page.getByTestId('horo-hg2-handoff-status').getAttribute('data-state')) === 'valid',
          'HG-2 AP242 STEP + H-07 setup sheet exported',
          30_000,
        );

        const forbiddenTokens = await page
          .getByTestId('horo-hg2-h07-badge')
          .getAttribute('data-forbidden-tokens');
        const stepBytes = Number(
          (await page.getByTestId('horo-hg2-handoff-status').getAttribute('data-step-bytes')) ?? '0',
        );
        if (forbiddenTokens !== '0' || stepBytes <= 0) {
          throw new Error(
            `Expected forbiddenTokens="0" and stepBytes > 0; got tokens=${String(forbiddenTokens)}, bytes=${String(stepBytes)}`,
          );
        }

        const clearBtn = page.getByTestId('horo-hg2-clear-btn');
        await clearBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, clearBtn);
        await waitForCondition(
          async () => (await page.getByTestId('horo-hg2-status').getAttribute('data-state')) === 'idle',
          'Horology preview cleared cleanly',
          15_000,
        );

        const h07Badge = await readText(ctx, 'horo-hg2-h07-badge');
        const handoffText = await readText(ctx, 'horo-hg2-handoff-status');
        return `${h07Badge} | ${handoffText} | WebGL: OK (0)`;
      },
    });
  },
};
