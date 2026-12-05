import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, type Download, type Page } from '@playwright/test';

function sha256Hex(buf: Buffer | string): string {
  return createHash('sha256').update(buf).digest('hex');
}

function attachErrorCollectors(page: Page): {
  readonly consoleErrors: string[];
  readonly pageErrors: string[];
} {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));
  return { consoleErrors, pageErrors };
}

async function waitForReady(page: Page): Promise<void> {
  await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
    timeout: 30_000,
  });
  await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
}

async function readVolumeMm3(page: Page): Promise<number> {
  const raw = (await page.getByTestId('viewport-volume-readout').textContent()) ?? '';
  const match = raw.match(/([0-9]+(?:\.[0-9]+)?)/);
  if (match === null || match[1] === undefined) {
    throw new Error(`Unable to parse volume readout from "${raw}"`);
  }
  return Number(match[1]);
}

async function readDownloadBuffer(download: Download): Promise<Buffer> {
  const filePath = await download.path();
  expect(filePath).not.toBeNull();
  return readFileSync(filePath!);
}

function assertWatertightBinaryStl(buf: Buffer): { readonly triCount: number } {
  expect(buf.byteLength).toBeGreaterThan(84);
  const triCount = buf.readUInt32LE(80);
  expect(triCount).toBeGreaterThanOrEqual(12);
  expect(buf.byteLength).toBe(84 + triCount * 50);

  const edgeCounts = new Map<string, number>();
  const q = (v: number): number => Math.round(v * 1e4);
  for (let t = 0; t < triCount; t += 1) {
    const base = 84 + t * 50 + 12;
    const verts: [string, string, string] = ['', '', ''];
    for (let v = 0; v < 3; v += 1) {
      const off = base + v * 12;
      verts[v] = `${q(buf.readFloatLE(off))},${q(buf.readFloatLE(off + 4))},${q(buf.readFloatLE(off + 8))}`;
    }
    for (let e = 0; e < 3; e += 1) {
      const a = verts[e]!;
      const b = verts[(e + 1) % 3]!;
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      edgeCounts.set(key, (edgeCounts.get(key) ?? 0) + 1);
    }
  }
  let openEdges = 0;
  let nonManifoldEdges = 0;
  for (const count of edgeCounts.values()) {
    if (count === 1) openEdges += 1;
    else if (count > 2) nonManifoldEdges += 1;
  }
  expect(openEdges).toBe(0);
  expect(nonManifoldEdges).toBe(0);
  return { triCount };
}

async function pickTopFaceOnCanvas(page: Page): Promise<void> {
  await page.getByTestId('viewcube-btn-top').click();
  await page.getByTestId('viewport-fit-all-btn').click();
  await page.waitForTimeout(150);
  const canvasBox = await page.getByTestId('viewport-canvas').boundingBox();
  expect(canvasBox).not.toBeNull();
  const cx = canvasBox!.x + canvasBox!.width * 0.5;
  const cy = canvasBox!.y + canvasBox!.height * 0.5;
  for (const [dx, dy] of [[0, 0], [12, 0], [-12, 0], [0, 12]] as const) {
    await page.mouse.move(cx + dx, cy + dy, { steps: 4 });
    await page.mouse.click(cx + dx, cy + dy);
    if ((await page.locator('[data-testid^="pm-direct-edit-face-"]').count()) > 0) {
      return;
    }
  }
  throw new Error('Failed to pick top face on viewport canvas');
}

async function pickFrontVerticalEdge(page: Page): Promise<void> {
  await page.getByTestId('viewcube-btn-iso').click();
  await page.getByTestId('viewport-fit-all-btn').click();
  await page.waitForTimeout(150);
  const canvasBox = await page.getByTestId('viewport-canvas').boundingBox();
  expect(canvasBox).not.toBeNull();
  const cx = canvasBox!.x + canvasBox!.width * 0.5;
  const cy = canvasBox!.y + canvasBox!.height * 0.5;
  for (const [dx, dy] of [
    [-18, 32],
    [-10, 32],
    [-26, 32],
    [-2, 32],
    [-14, 16],
    [-14, 48],
    [0, 20],
  ] as const) {
    await page.mouse.move(cx + dx, cy + dy, { steps: 4 });
    await page.mouse.click(cx + dx, cy + dy);
    if ((await page.locator('[data-testid^="pm-edge-chip-remove-"]').count()) > 0) {
      return;
    }
  }
  throw new Error('Failed to pick front vertical edge for Fillet');
}

async function pickFrontFilletFace(page: Page): Promise<void> {
  await page.getByTestId('viewcube-btn-iso').click();
  await page.getByTestId('viewport-fit-all-btn').click();
  await page.waitForTimeout(150);
  const canvasBox = await page.getByTestId('viewport-canvas').boundingBox();
  expect(canvasBox).not.toBeNull();
  const cx = canvasBox!.x + canvasBox!.width * 0.5;
  const cy = canvasBox!.y + canvasBox!.height * 0.5;
  for (const [dx, dy] of [
    [-12, 30],
    [-16, 30],
    [-8, 30],
    [-14, 20],
    [-10, 40],
    [-18, 25],
    [-6, 25],
  ] as const) {
    await page.mouse.move(cx + dx, cy + dy, { steps: 4 });
    await page.mouse.click(cx + dx, cy + dy);
    if ((await page.locator('[data-testid^="pm-direct-edit-face-"]').count()) > 0) {
      return;
    }
  }
  throw new Error('Failed to pick front fillet face on viewport canvas');
}

test.describe('Wave 16 Phase 16B (G-11 #4): Direct Face Edit, Anisotropic Mold Comp & Offline', () => {
  test('executes Offset Face (0.000 um parity), Move Face (Rotate), Delete Face (Heal + unhealable error), Undo/Redo, anisotropic Mold Comp STEP/STL/3MF & OR-14 Hover-Help', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    // Starter Box 1 is 20x30x40 mm = 24,000.00 mm^3
    await expect(page.getByTestId('viewport-volume-readout')).toHaveText('24000.00 mm³');

    // 1. OR-14 Hover-Help on SOLID -> SOLID TOOLS -> Direct Edit button
    const toggleBtn = page.getByTestId('hover-help-toggle-btn');
    if ((await toggleBtn.getAttribute('aria-pressed')) !== 'true') {
      await toggleBtn.click();
    }
    const directEditBtn = page.getByTestId('create-direct-edit-btn');
    await directEditBtn.scrollIntoViewIfNeeded();
    await expect(directEditBtn).toBeVisible();
    await directEditBtn.hover();
    const card = page.getByTestId('hover-help-card');
    await expect(card).toBeVisible({ timeout: 5_000 });
    await expect(card).toContainText('Direct Face Edit');

    // 2. Open Direct Edit PM, verify Hover-Help on pm-direct-edit-op & mm/in/um 0.000 um parity
    await directEditBtn.click();
    await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'directEdit');
    await page.getByTestId('pm-direct-edit-op').hover();
    await expect(card).toBeVisible({ timeout: 5_000 });
    await expect(card).toContainText('Direct Face Edit Operation');

    await pickTopFaceOnCanvas(page);

    // Test exact mm -> in -> um -> mm round-trip parity (0.000 um drift)
    await page.getByTestId('pm-direct-edit-distance').fill('5.125');
    await page.getByTestId('pm-direct-edit-distance').blur();
    await page.getByTestId('display-unit-select').selectOption('in');
    expect(Number(await page.getByTestId('pm-direct-edit-distance').inputValue())).toBeCloseTo(
      5.125 / 25.4,
      9,
    );
    await page.getByTestId('display-unit-select').selectOption('um');
    expect(Number(await page.getByTestId('pm-direct-edit-distance').inputValue())).toBeCloseTo(
      5125,
      6,
    );
    await page.getByTestId('display-unit-select').selectOption('mm');
    expect(
      Math.abs(Number(await page.getByTestId('pm-direct-edit-distance').inputValue()) - 5.125),
    ).toBeLessThanOrEqual(1e-9);

    // Apply Offset Face (+5.0 mm on +Z top face -> 20x30x45 = 27,000.00 mm^3)
    await page.getByTestId('pm-direct-edit-distance').fill('5');
    await page.getByTestId('pm-ok-btn').click();
    await expect(page.getByTestId('tree-feature-feat-2')).toContainText('DirectEdit 1', {
      timeout: 15_000,
    });
    await expect(async () => {
      expect(Math.abs((await readVolumeMm3(page)) - 27000)).toBeLessThanOrEqual(0.05);
    }).toPass({ timeout: 15_000 });

    // 3. Move Face (Rotate) 10 deg on +Z top face about pivot [0, 15, 45], axis [1, 0, 0]
    await directEditBtn.scrollIntoViewIfNeeded();
    await directEditBtn.click();
    await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'directEdit');
    await page.getByTestId('pm-direct-edit-op').selectOption('moveFaceRotate');
    await pickTopFaceOnCanvas(page);
    await page.getByTestId('pm-direct-edit-origin-x').fill('0');
    await page.getByTestId('pm-direct-edit-origin-y').fill('15');
    await page.getByTestId('pm-direct-edit-origin-z').fill('45');
    await page.getByTestId('pm-direct-edit-axis-x').fill('1');
    await page.getByTestId('pm-direct-edit-axis-y').fill('0');
    await page.getByTestId('pm-direct-edit-axis-z').fill('0');
    await page.getByTestId('pm-direct-edit-angle').fill('10');
    await page.getByTestId('pm-ok-btn').click();
    await expect(page.getByTestId('tree-feature-feat-3')).toContainText('DirectEdit 2', {
      timeout: 15_000,
    });
    await expect(page.getByTestId('tree-feature-feat-3')).toContainText('Rotate 10.0°');

    // Undo / Redo restoration on DirectEdit 2
    await page.keyboard.press('Control+z');
    await expect(page.getByTestId('tree-feature-feat-3')).toHaveCount(0);
    await expect(async () => {
      expect(Math.abs((await readVolumeMm3(page)) - 27000)).toBeLessThanOrEqual(0.05);
    }).toPass({ timeout: 15_000 });
    await page.keyboard.press('Control+y');
    await expect(page.getByTestId('tree-feature-feat-3')).toContainText('DirectEdit 2');

    // 4. Negative Control: Delete Face (Heal) on an unhealable outer box face displays structured error without crashing Worker
    await page.getByTestId('file-new-btn').click();
    await expect(page.getByTestId('viewport-volume-readout')).toHaveText('24000.00 mm³', {
      timeout: 15_000,
    });
    await directEditBtn.scrollIntoViewIfNeeded();
    await directEditBtn.click();
    await page.getByTestId('pm-direct-edit-op').selectOption('deleteFace');
    await pickTopFaceOnCanvas(page);
    await page.getByTestId('pm-ok-btn').click();
    await expect(page.getByTestId('pm-error')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready');
    await page.getByTestId('pm-cancel-btn').click();

    // 5. Positive Control: Add R=4 mm Fillet on front vertical edge, then Delete Face (Heal) to recover exact 24,000.00 mm^3!
    await page.getByTestId('create-fillet-btn').click();
    await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'fillet');
    await pickFrontVerticalEdge(page);
    await page.getByTestId('pm-fillet-radius').fill('4');
    await page.getByTestId('pm-ok-btn').click();
    await expect(page.getByTestId('tree-feature-feat-2')).toContainText('Fillet 1', {
      timeout: 15_000,
    });
    const volFilleted = await readVolumeMm3(page);
    expect(volFilleted).toBeLessThan(23900);

    await directEditBtn.scrollIntoViewIfNeeded();
    await directEditBtn.click();
    await page.getByTestId('pm-direct-edit-op').selectOption('deleteFace');
    await pickFrontFilletFace(page);
    await page.getByTestId('pm-ok-btn').click();
    await expect(page.getByTestId('tree-feature-feat-3')).toContainText('DirectEdit 1', {
      timeout: 15_000,
    });
    await expect(async () => {
      expect(Math.abs((await readVolumeMm3(page)) - 24000)).toBeLessThanOrEqual(0.1);
    }).toPass({ timeout: 15_000 });

    // 6. Anisotropic Mold Comp ([1.004, 1.010, 1.015]) -> exact gp_GTrsf B-Rep volume + K-08 STEP AP242 + X-10 STL/3MF
    const moldBtn = page.getByTestId('create-mold-comp-btn');
    await moldBtn.scrollIntoViewIfNeeded();
    await moldBtn.click();
    await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'mold_compensation');
    await page.getByTestId('pm-mold-scale-mode').selectOption('custom-anisotropic');
    await page.getByTestId('pm-mold-sx').fill('1.004');
    await page.getByTestId('pm-mold-sy').fill('1.010');
    await page.getByTestId('pm-mold-sz').fill('1.015');
    await expect(page.getByTestId('pm-mold-preview')).toContainText('Anisotropic B-Rep (gp_GTrsf)');
    await page.getByTestId('pm-ok-btn').click();
    await expect(page.getByTestId('tree-feature-feat-4')).toContainText('MoldComp 1', {
      timeout: 15_000,
    });
    const expectedAnisoVol = 24000 * 1.004 * 1.01 * 1.015;
    await expect(async () => {
      expect(Math.abs((await readVolumeMm3(page)) - expectedAnisoVol)).toBeLessThanOrEqual(0.2);
    }).toPass({ timeout: 15_000 });

    // K-08 byte-identical STEP AP242 export (2x identical SHA-256)
    await page.getByTestId('ribbon-tab-export').click();
    await page.getByTestId('export-schema-select').selectOption('AP242');
    const [stepDl1] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('export-step-btn').click(),
    ]);
    await expect(page.getByTestId('step-status')).toHaveAttribute('data-step-valid', 'true', {
      timeout: 20_000,
    });
    const stepBuf1 = await readDownloadBuffer(stepDl1);
    expect(stepBuf1.toString('utf8')).toContain('ISO-10303-21;');
    expect(stepBuf1.toString('utf8')).toContain('AP242');

    const [stepDl2] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('export-step-btn').click(),
    ]);
    await expect(page.getByTestId('step-status')).toHaveAttribute('data-step-valid', 'true', {
      timeout: 20_000,
    });
    const stepBuf2 = await readDownloadBuffer(stepDl2);
    expect(sha256Hex(stepBuf2)).toBe(sha256Hex(stepBuf1));

    // X-10 watertight STL & 3MF export
    await page.getByTestId('inspect-open-export2d-btn').click();
    await expect(page.getByTestId('studio-drawer')).toBeVisible();
    const [stlDl] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('tier1-export-stl-btn').click(),
    ]);
    await expect(page.getByTestId('tier1-3d-status')).toHaveAttribute('data-state', 'valid', {
      timeout: 15_000,
    });
    assertWatertightBinaryStl(await readDownloadBuffer(stlDl));

    const [threeMfDl] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('tier1-export-3mf-btn').click(),
    ]);
    await expect(page.getByTestId('tier1-3d-status')).toContainText('.3mf', { timeout: 15_000 });
    const threeMfBuf = await readDownloadBuffer(threeMfDl);
    expect(threeMfBuf.byteLength).toBeGreaterThan(200);
    expect(threeMfBuf[0]).toBe(0x50);
    expect(threeMfBuf[1]).toBe(0x4b);

    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('E-01 offline Service Worker supports Direct Face Edit under context.setOffline(true) and COOP/COEP', async ({
    page,
    context,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    expect(await page.evaluate(() => window.crossOriginIsolated)).toBe(true);
    const hasController = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      await navigator.serviceWorker.ready;
      return navigator.serviceWorker.controller !== null;
    });
    if (!hasController) {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await waitForReady(page);
    }

    await context.setOffline(true);
    try {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await waitForReady(page);
      expect(await page.evaluate(() => window.crossOriginIsolated)).toBe(true);

      const directEditBtn = page.getByTestId('create-direct-edit-btn');
      await directEditBtn.scrollIntoViewIfNeeded();
      await directEditBtn.click();
      await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'directEdit');
      await pickTopFaceOnCanvas(page);
      await page.getByTestId('pm-direct-edit-distance').fill('5');
      await page.getByTestId('pm-ok-btn').click();
      await expect(page.getByTestId('tree-feature-feat-2')).toContainText('DirectEdit 1', {
        timeout: 15_000,
      });
      await expect(async () => {
        expect(Math.abs((await readVolumeMm3(page)) - 27000)).toBeLessThanOrEqual(0.05);
      }).toPass({ timeout: 15_000 });
    } finally {
      await context.setOffline(false);
    }

    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
