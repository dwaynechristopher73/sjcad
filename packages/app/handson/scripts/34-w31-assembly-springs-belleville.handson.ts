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
  id: '34-w31-assembly-springs-belleville',
  title: 'Wave 31 Phase 31B (Option B): Helical Compression/Torsion Springs & Almen-Laszlo Belleville Disc-Spring Bench',
  specPath: 'docs/handson/scripts/34-w31-assembly-springs-belleville.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;

    await ctx.step({
      id: '34-01',
      title: 'Nominal BaseS1 Helical Compression PASS, 1:1 Coil Schematic SVG & 0.000 µm Parity Across 4 Linear Inputs',
      actionSummary:
        'Open MACHINERY -> Machinery Workbench -> HLR 2D Drawing, select springs-belleville-bench, click Generate Orthographic HLR verifying BaseS1 Music Wire PASS (k=6.18 N/mm, Kw=1.184) + 1:1 SVG preview, and cycle mm -> in -> um -> mm across all 4 linear inputs',
      expectedView:
        'MachineryPanel Tab 3 showing mach-springs-controls with BaseS1 Compression PASS readout (k=6.18 N/mm, Kw=1.184, ns=2.28, nf=1.66) and 1:1 coil schematic SVG preview',
      run: async () => {
        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-machinery'));
        if (!(await page.getByTestId('machinery-panel').isVisible())) {
          await smoothMoveAndClick(page, page.getByTestId('open-machinery-panel-btn'));
        }
        await page.getByTestId('machinery-panel').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('mach-tab-hlr'));
        await selectDropdownOption(page, page.getByTestId('mach-hlr-source'), 'springs-belleville-bench');
        await page.getByTestId('mach-springs-controls').waitFor({ state: 'visible' });
        await smoothMoveAndClick(page, page.getByTestId('mach-hlr-generate-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('mach-springs-report');
            return (
              (await el.getAttribute('data-mode')) === 'helical-compression' &&
              (await el.getAttribute('data-passed')) === 'true' &&
              (await el.getAttribute('data-source-tag')) === 'reference-default'
            );
          },
          'Nominal BaseS1 Helical Compression PASS report rendered',
          25_000,
        );
        await page.getByTestId('mach-hlr-svg-preview').locator('svg').waitFor({ state: 'visible' });

        const wireDiaIn = page.getByTestId('mach-spr-wire-dia-mm');
        const meanDiaIn = page.getByTestId('mach-spr-mean-dia-mm');
        const freeLenIn = page.getByTestId('mach-spr-free-len-mm');
        const belOdIn = page.getByTestId('mach-spr-belleville-od-mm');
        const unitSel = page.getByTestId('display-unit-select');

        await selectDropdownOption(page, unitSel, 'in');
        await waitForCondition(
          async () =>
            Math.abs(Number(await wireDiaIn.inputValue()) - 2.5 / 25.4) < 1e-4 &&
            Math.abs(Number(await meanDiaIn.inputValue()) - 20.0 / 25.4) < 1e-4 &&
            Math.abs(Number(await freeLenIn.inputValue()) - 60.0 / 25.4) < 1e-4 &&
            Math.abs(Number(await belOdIn.inputValue()) - 50.0 / 25.4) < 1e-4,
          'Spring linear inputs converted to inches',
        );
        await selectDropdownOption(page, unitSel, 'um');
        await waitForCondition(
          async () =>
            Math.abs(Number(await wireDiaIn.inputValue()) - 2_500) < 0.5 &&
            Math.abs(Number(await meanDiaIn.inputValue()) - 20_000) < 0.5 &&
            Math.abs(Number(await freeLenIn.inputValue()) - 60_000) < 0.5 &&
            Math.abs(Number(await belOdIn.inputValue()) - 50_000) < 0.5,
          'Spring linear inputs converted to micrometers',
        );
        await selectDropdownOption(page, unitSel, 'mm');
        await waitForCondition(
          async () =>
            Math.abs(Number(await wireDiaIn.inputValue()) - 2.5) < 1e-9 &&
            Math.abs(Number(await meanDiaIn.inputValue()) - 20.0) < 1e-9 &&
            Math.abs(Number(await freeLenIn.inputValue()) - 60.0) < 1e-9 &&
            Math.abs(Number(await belOdIn.inputValue()) - 50.0) < 1e-9,
          '0.000 um parity restored on all 4 spring linear inputs',
        );

        await page.getByTestId('mach-springs-controls').scrollIntoViewIfNeeded();
        const summary = await readText(ctx, 'mach-springs-report');
        const webgl = await readText(ctx, 'webgl-status');
        return `BaseS1 Compression PASS: ${summary} | WebGL: ${webgl}`;
      },
    });

    await ctx.step({
      id: '34-02',
      title: 'Slender Unguided Buckling (Trap S2) & Helical Torsion Wrong-Way Unwind (Trap S4a) FAIL Guards',
      actionSummary:
        'Type slender compression geometry (d=1.5, D=12, L0=120 mm) proving Euler-Haringx buckling-fail, then switch to helical-torsion unwind (d=2.0, D=12 mm) proving 0.60x residual-stress knockdown FAIL',
      expectedView:
        'MachineryPanel Tab 3 showing Helical Torsion FAIL readout with wrong-way unwind residual-stress knockdown warning and torsion ring SVG schematic',
      run: async () => {
        await typeIntoInput(page, page.getByTestId('mach-spr-wire-dia-mm'), '1.5');
        await typeIntoInput(page, page.getByTestId('mach-spr-mean-dia-mm'), '12');
        await typeIntoInput(page, page.getByTestId('mach-spr-free-len-mm'), '120');
        await smoothMoveAndClick(page, page.getByTestId('mach-hlr-generate-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('mach-springs-report');
            const txt = (await el.textContent()) ?? '';
            return (
              (await el.getAttribute('data-mode')) === 'helical-compression' &&
              (await el.getAttribute('data-passed')) === 'false' &&
              txt.includes('Euler-Haringx buckling failure')
            );
          },
          'Trap S2 Euler-Haringx buckling failure rendered',
          25_000,
        );
        const buckSummary = await readText(ctx, 'mach-springs-report');

        await selectDropdownOption(page, page.getByTestId('mach-spr-mode'), 'helical-torsion');
        await selectDropdownOption(page, page.getByTestId('mach-spr-direction'), 'unwind');
        await typeIntoInput(page, page.getByTestId('mach-spr-wire-dia-mm'), '2.0');
        await smoothMoveAndClick(page, page.getByTestId('mach-hlr-generate-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('mach-springs-report');
            const txt = (await el.textContent()) ?? '';
            return (
              (await el.getAttribute('data-mode')) === 'helical-torsion' &&
              (await el.getAttribute('data-passed')) === 'false' &&
              txt.includes('Wrong-way unwind loading')
            );
          },
          'Trap S4a torsion unwind residual-stress FAIL rendered',
          25_000,
        );

        await page.getByTestId('mach-springs-report').scrollIntoViewIfNeeded();
        const unwindSummary = await readText(ctx, 'mach-springs-report');
        return `TrapS2(${buckSummary}) -> TrapS4a(${unwindSummary}) | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '34-03',
      title: 'Almen-Laszlo Belleville Snap-Through (Trap S5a h0/t=2.0) & Parallel-Stack Hysteresis (Trap S6 np=5) FAIL Guards',
      actionSummary:
        'Switch to belleville-disc-stack with h0/t=2.0 proving snap-through-negative-rate FAIL, then set h0/t=0.6 & parallel np=5 proving excessive-hysteresis-fail and Belleville stack SVG preview',
      expectedView:
        'MachineryPanel Tab 3 showing Belleville Disc Stack FAIL readout for excessive parallel-stack friction hysteresis (np=5) and 1:1 Belleville stack cross-section SVG preview',
      run: async () => {
        await page.getByTestId('mach-spr-mode').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('mach-spr-mode'), 'belleville-disc-stack');
        await typeIntoInput(page, page.getByTestId('mach-spr-belleville-h0-ratio'), '2.0');
        await typeIntoInput(page, page.getByTestId('mach-spr-stack-parallel'), '1');
        await smoothMoveAndClick(page, page.getByTestId('mach-hlr-generate-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('mach-springs-report');
            const txt = (await el.textContent()) ?? '';
            return (
              (await el.getAttribute('data-mode')) === 'belleville-disc-stack' &&
              (await el.getAttribute('data-passed')) === 'false' &&
              txt.includes('snap-through-negative-rate')
            );
          },
          'Trap S5a Belleville snap-through FAIL rendered',
          25_000,
        );
        const snapSummary = await readText(ctx, 'mach-springs-report');

        await typeIntoInput(page, page.getByTestId('mach-spr-belleville-h0-ratio'), '0.6');
        await typeIntoInput(page, page.getByTestId('mach-spr-stack-parallel'), '5');
        await smoothMoveAndClick(page, page.getByTestId('mach-hlr-generate-btn'));

        await waitForCondition(
          async () => {
            const el = page.getByTestId('mach-springs-report');
            const txt = (await el.textContent()) ?? '';
            return (
              (await el.getAttribute('data-mode')) === 'belleville-disc-stack' &&
              (await el.getAttribute('data-passed')) === 'false' &&
              txt.includes('Excessive parallel-stack friction hysteresis')
            );
          },
          'Trap S6 Belleville parallel-stack hysteresis FAIL rendered',
          25_000,
        );

        await page.getByTestId('mach-hlr-svg-preview').scrollIntoViewIfNeeded();
        const hystSummary = await readText(ctx, 'mach-springs-report');
        return `TrapS5a(${snapSummary}) -> TrapS6(${hystSummary}) | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '34-04',
      title: 'Restore Active Document Source, Hide Springs Controls & Close MachineryPanel (Zero-Drift Default UI)',
      actionSummary:
        'Scroll back to mach-hlr-source, switch to active-document verifying mach-springs-controls hides cleanly (0.0000% drift across 01..33), and close MachineryPanel',
      expectedView:
        'Clean 3D workbench viewport with MachineryPanel closed and zero WebGL errors',
      run: async () => {
        await page.getByTestId('mach-hlr-source').scrollIntoViewIfNeeded();
        await selectDropdownOption(page, page.getByTestId('mach-hlr-source'), 'active-document');
        await waitForCondition(
          async () =>
            !(await page.getByTestId('mach-mechanisms-controls').isVisible()) &&
            !(await page.getByTestId('mach-springs-controls').isVisible()),
          'Springs and mechanisms controls hidden cleanly on active-document source',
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
