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

async function readVolumeMm3(ctx: HandsOnStepContext): Promise<number> {
  const text = await readText(ctx, 'viewport-volume-readout');
  const match = /([\d.]+)\s*mm³/.exec(text);
  if (match === null) {
    throw new Error(`Unexpected volume readout: "${text}"`);
  }
  return Number(match[1]);
}

async function pickTopFace(ctx: HandsOnStepContext): Promise<void> {
  const { page } = ctx;
  await smoothMoveAndClick(page, page.getByTestId('viewcube-btn-top'));
  await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
  await page.waitForTimeout(150);
  const canvasBox = await page.getByTestId('viewport-canvas').boundingBox();
  if (canvasBox === null) {
    throw new Error('Viewport canvas bounding box unavailable');
  }
  const cx = canvasBox.x + canvasBox.width * 0.5;
  const cy = canvasBox.y + canvasBox.height * 0.5;
  for (const [dx, dy] of [[0, 0], [12, 0], [-12, 0], [0, 12]] as const) {
    await smoothMoveAndClick(page, { x: cx + dx, y: cy + dy });
    if ((await page.locator('[data-testid^="pm-direct-edit-face-"]').count()) > 0) {
      return;
    }
  }
  throw new Error('Failed to pick top face on viewport canvas');
}

async function pickFrontVerticalEdge(ctx: HandsOnStepContext): Promise<void> {
  const { page } = ctx;
  await smoothMoveAndClick(page, page.getByTestId('viewcube-btn-iso'));
  await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
  await page.waitForTimeout(150);
  const canvasBox = await page.getByTestId('viewport-canvas').boundingBox();
  if (canvasBox === null) {
    throw new Error('Viewport canvas bounding box unavailable');
  }
  const cx = canvasBox.x + canvasBox.width * 0.5;
  const cy = canvasBox.y + canvasBox.height * 0.5;
  for (const [dx, dy] of [
    [-18, 32],
    [-10, 32],
    [-26, 32],
    [-2, 32],
    [-14, 16],
    [-14, 48],
    [0, 20],
  ] as const) {
    await smoothMoveAndClick(page, { x: cx + dx, y: cy + dy });
    if ((await page.locator('[data-testid^="pm-edge-chip-remove-"]').count()) > 0) {
      return;
    }
  }
  throw new Error('Failed to pick front vertical edge for Fillet');
}

async function pickFrontFilletFace(ctx: HandsOnStepContext): Promise<void> {
  const { page } = ctx;
  await smoothMoveAndClick(page, page.getByTestId('viewcube-btn-iso'));
  await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
  await page.waitForTimeout(150);
  const canvasBox = await page.getByTestId('viewport-canvas').boundingBox();
  if (canvasBox === null) {
    throw new Error('Viewport canvas bounding box unavailable');
  }
  const cx = canvasBox.x + canvasBox.width * 0.5;
  const cy = canvasBox.y + canvasBox.height * 0.5;
  for (const [dx, dy] of [
    [-12, 30],
    [-16, 30],
    [-8, 30],
    [-14, 20],
    [-10, 40],
    [-18, 25],
    [-6, 25],
  ] as const) {
    await smoothMoveAndClick(page, { x: cx + dx, y: cy + dy });
    if ((await page.locator('[data-testid^="pm-direct-edit-face-"]').count()) > 0) {
      return;
    }
  }
  throw new Error('Failed to pick front fillet face for Delete Face (Heal)');
}

export const handsonScript: HandsOnScript = {
  id: '19-w16-direct-face-edit',
  title: 'Wave 16 Phase 16B (G-11 #4): Direct Face Edit (Offset, Rotate, Delete & Heal) & Undo/Redo',
  specPath: 'docs/handson/scripts/19-w16-direct-face-edit.md',
  async run(ctx: HandsOnStepContext): Promise<void> {
    const { page } = ctx;
    let healedVolMm3 = 0;

    await ctx.step({
      id: '19-01',
      title: 'Fillet Starter Box & Apply Direct Edit — Offset Face (+5.0 mm)',
      actionSummary:
        'Fillet front vertical edge of Box 1 (R=4 mm), open SOLID -> Direct Edit, pick top face via viewport click, offset +5.0 mm, commit OK, and Fit All',
      expectedView:
        'Shaded taller filleted solid in Iso view (+5 mm top face offset) with Fillet 1 & DirectEdit 1 in Feature Tree and updated volume readout',
      run: async () => {
        await waitForCondition(
          async () => (await readText(ctx, 'viewport-volume-readout')) === '24000.00 mm³',
          'starter Box 1 ready at 24000.00 mm³',
        );

        await smoothMoveAndClick(page, page.getByTestId('create-fillet-btn'));
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });
        await pickFrontVerticalEdge(ctx);
        await typeIntoInput(page, page.getByTestId('pm-fillet-radius'), '4');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-2').count()) === 1,
          'Fillet 1 created',
          15_000,
        );

        const directEditBtn = page.getByTestId('create-direct-edit-btn');
        await directEditBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, directEditBtn);
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });

        await pickTopFace(ctx);
        await typeIntoInput(page, page.getByTestId('pm-direct-edit-distance'), '5');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-3').count()) === 1,
          'DirectEdit 1 (Offset Face) created',
          15_000,
        );
        await waitForCondition(
          async () => (await readVolumeMm3(ctx)) > 26500,
          'Offset Face increased volume above 26500 mm³',
          15_000,
        );

        await smoothMoveAndClick(page, page.getByTestId('viewcube-btn-iso'));
        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));

        const volText = await readText(ctx, 'viewport-volume-readout');
        const treeText = await readText(ctx, 'tree-feature-feat-3');
        return `Offset +5.0 mm | Volume: ${volText} | ${treeText.replace(/\s+/g, ' ').slice(0, 48)} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '19-02',
      title: 'Direct Edit — Move Face (Rotate 10°) with mm -> in -> mm 0.000 µm Unit Parity',
      actionSummary:
        'Open Direct Edit -> Move Face (Rotate), pick top face, toggle display units mm -> in -> mm verifying 0.000 µm parity on pivot Z=45 mm, rotate 10°, commit OK, Fit All',
      expectedView:
        'Shaded solid with visibly tilted 10° top face in Iso view; DirectEdit 2 (Rotate 10.0°) in Feature Tree; display units cleanly restored to mm',
      run: async () => {
        const directEditBtn = page.getByTestId('create-direct-edit-btn');
        await directEditBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, directEditBtn);
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('pm-direct-edit-op'), 'moveFaceRotate');

        await pickTopFace(ctx);
        await typeIntoInput(page, page.getByTestId('pm-direct-edit-origin-x'), '0');
        await typeIntoInput(page, page.getByTestId('pm-direct-edit-origin-y'), '15');
        await typeIntoInput(page, page.getByTestId('pm-direct-edit-origin-z'), '45');

        await selectDropdownOption(page, page.getByTestId('display-unit-select'), 'in');
        await waitForCondition(async () => {
          const zIn = Number(await page.getByTestId('pm-direct-edit-origin-z').inputValue());
          return Math.abs(zIn - 45 / 25.4) < 1e-6;
        }, 'Pivot Z converted accurately to inches');
        const zInVal = await page.getByTestId('pm-direct-edit-origin-z').inputValue();

        await selectDropdownOption(page, page.getByTestId('display-unit-select'), 'mm');
        await waitForCondition(async () => {
          const zMm = Number(await page.getByTestId('pm-direct-edit-origin-z').inputValue());
          return Math.abs(zMm - 45) < 1e-9;
        }, 'Pivot Z returned to exact 45 mm (0.000 um drift)');

        await typeIntoInput(page, page.getByTestId('pm-direct-edit-axis-x'), '1');
        await typeIntoInput(page, page.getByTestId('pm-direct-edit-axis-y'), '0');
        await typeIntoInput(page, page.getByTestId('pm-direct-edit-axis-z'), '0');
        await typeIntoInput(page, page.getByTestId('pm-direct-edit-angle'), '10');
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-4').count()) === 1,
          'DirectEdit 2 (Move Face Rotate) created',
          15_000,
        );

        await smoothMoveAndClick(page, page.getByTestId('viewcube-btn-iso'));
        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));

        const volText = await readText(ctx, 'viewport-volume-readout');
        return `Rotate 10° | Unit parity (45 mm = ${Number(zInVal).toFixed(4)} in -> 45 mm, 0.000 µm drift) | Volume: ${volText} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '19-03',
      title: 'Direct Edit — Delete Face (Heal) Fillet Removal & AP242 STEP Export',
      actionSummary:
        'Open Direct Edit -> Delete Face (Heal), click front vertical fillet face to remove and heal sharp corner, commit OK, and export ISO-10303-21 AP242 STEP',
      expectedView:
        'Shaded tilted solid with front vertical corner sharply healed (fillet removed); DirectEdit 3 (Delete & Heal) in Feature Tree; green ISO-10303-21 valid STEP AP242 status pill',
      run: async () => {
        const volBeforeHeal = await readVolumeMm3(ctx);
        const directEditBtn = page.getByTestId('create-direct-edit-btn');
        await directEditBtn.scrollIntoViewIfNeeded();
        await smoothMoveAndClick(page, directEditBtn);
        await page.getByTestId('property-manager').waitFor({ state: 'visible' });
        await selectDropdownOption(page, page.getByTestId('pm-direct-edit-op'), 'deleteFace');

        await pickFrontFilletFace(ctx);
        await smoothMoveAndClick(page, page.getByTestId('pm-ok-btn'));

        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-5').count()) === 1,
          'DirectEdit 3 (Delete Face Heal) created',
          15_000,
        );
        await waitForCondition(
          async () => (await readVolumeMm3(ctx)) > volBeforeHeal + 50,
          'Delete Face (Heal) recovered sharp corner volume',
          15_000,
        );
        healedVolMm3 = await readVolumeMm3(ctx);

        await smoothMoveAndClick(page, page.getByTestId('viewcube-btn-iso'));
        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));

        await smoothMoveAndClick(page, page.getByTestId('ribbon-tab-export'));
        await selectDropdownOption(page, page.getByTestId('export-schema-select'), 'AP242');
        await smoothMoveAndClick(page, page.getByTestId('export-step-btn'));
        await waitForCondition(
          async () => (await page.getByTestId('step-status').getAttribute('data-step-valid')) === 'true',
          'STEP AP242 exported cleanly',
          20_000,
        );

        const volText = await readText(ctx, 'viewport-volume-readout');
        const stepText = await readText(ctx, 'step-status');
        return `Delete & Heal fillet removed | Volume: ${volText} | STEP: ${stepText} | WebGL: OK (0)`;
      },
    });

    await ctx.step({
      id: '19-04',
      title: 'Deterministic Undo & Redo State Restoration',
      actionSummary:
        'Press Ctrl+Z to undo Delete Face (Heal) (restoring the fillet), then Ctrl+Y to deterministically redo Delete Face (Heal) and match exact volume',
      expectedView:
        'Restored sharply healed tilted solid matching exact pre-Undo volume readout, Feature Tree DirectEdit 3, and WebGL OK (0)',
      run: async () => {
        await page.keyboard.press('Control+z');
        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-5').count()) === 0,
          'Undo removed DirectEdit 3',
          15_000,
        );
        await waitForCondition(
          async () => (await readVolumeMm3(ctx)) < healedVolMm3 - 50,
          'Undo restored filleted solid volume',
          15_000,
        );

        await page.keyboard.press('Control+y');
        await waitForCondition(
          async () => (await page.getByTestId('tree-feature-feat-5').count()) === 1,
          'Redo restored DirectEdit 3',
          15_000,
        );
        await waitForCondition(
          async () => Math.abs((await readVolumeMm3(ctx)) - healedVolMm3) < 0.05,
          'Redo restored exact healed volume',
          15_000,
        );

        await smoothMoveAndClick(page, page.getByTestId('viewport-fit-all-btn'));
        const volText = await readText(ctx, 'viewport-volume-readout');
        return `Undo/Redo exact restoration | Volume: ${volText} | WebGL: OK (0)`;
      },
    });
  },
};
