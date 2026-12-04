import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, type Download, type Page } from '@playwright/test';

interface ScreenPoint {
  readonly clientX: number;
  readonly clientY: number;
}

declare global {
  interface Window {
    __sjcadSketchProject?: (u: number, v: number) => ScreenPoint | null;
  }
}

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

/**
 * Verifies a binary STL buffer is structurally valid and watertight (every undirected
 * quantized edge shared by exactly 2 triangles — X-10 2-manifold check).
 */
function assertWatertightBinaryStl(buf: Buffer): { readonly triCount: number } {
  expect(buf.byteLength).toBeGreaterThan(84);
  const triCount = buf.readUInt32LE(80);
  expect(triCount).toBeGreaterThan(20);
  expect(buf.byteLength).toBe(84 + triCount * 50);

  const edgeCounts = new Map<string, number>();
  const q = (v: number): number => Math.round(v * 1e4);
  for (let t = 0; t < triCount; t += 1) {
    const base = 84 + t * 50 + 12; // skip 12-byte facet normal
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

async function projectSketchPoint(page: Page, uMm: number, vMm: number): Promise<ScreenPoint> {
  const pt = await page.evaluate(
    ([u, v]) => (typeof window.__sjcadSketchProject === 'function' ? window.__sjcadSketchProject(u, v) : null),
    [uMm, vMm] as const,
  );
  if (pt === null) {
    throw new Error(`window.__sjcadSketchProject(${String(uMm)}, ${String(vMm)}) returned null`);
  }
  return pt;
}

async function drawCenteredSquareSketchOnXY(page: Page, halfMm: number): Promise<void> {
  const sideMm = halfMm * 2;
  await page.getByTestId('ribbon-tab-sketch').click();
  await page.getByTestId('sketch-new-btn').click();
  await page.getByTestId('origin-plane-top').locator('button').click();
  const overlay = page.getByTestId('sketch-overlay');
  await expect(overlay).toHaveAttribute('data-active', 'true');

  await page.getByTestId('sketch-tool-rectangle').click();
  const p0 = await projectSketchPoint(page, -halfMm, -halfMm);
  const p1 = await projectSketchPoint(page, halfMm, halfMm);
  await page.mouse.move(p0.clientX, p0.clientY);
  await page.mouse.click(p0.clientX, p0.clientY);
  await page.mouse.move(p1.clientX, p1.clientY, { steps: 4 });
  await page.mouse.click(p1.clientX, p1.clientY);
  await expect(page.locator('[data-testid^="sketch-entity-line-"]')).toHaveCount(4);
  await expect(page.locator('[data-testid^="sketch-profile-"]')).toHaveCount(1);

  await page.getByTestId('sketch-tool-dimension').click();
  const dimInput = page.getByTestId('sketch-dim-input');
  const topMid = await projectSketchPoint(page, 0, halfMm);
  await page.mouse.click(topMid.clientX, topMid.clientY);
  await expect(dimInput).toBeVisible();
  await dimInput.fill(String(sideMm));
  await dimInput.press('Enter');
  await expect(dimInput).toBeHidden();

  const solvedPts = await page.locator('[data-testid^="sketch-point-"]').evaluateAll((els) =>
    els.map((el) => ({
      x: Number(el.getAttribute('data-x-mm')),
      y: Number(el.getAttribute('data-y-mm')),
    })),
  );
  const maxX = Math.max(...solvedPts.map((p) => p.x));
  const midY = (Math.min(...solvedPts.map((p) => p.y)) + Math.max(...solvedPts.map((p) => p.y))) * 0.5;
  const rightMid = await projectSketchPoint(page, maxX, midY);
  await page.mouse.click(rightMid.clientX, rightMid.clientY);
  await expect(dimInput).toBeVisible();
  await dimInput.fill(String(sideMm));
  await dimInput.press('Enter');
  await expect(dimInput).toBeHidden();
  await expect(page.locator('[data-testid^="sketch-dim-label-"]')).toHaveCount(2);

  await page.getByTestId('sketch-finish-btn').click();
  await expect(overlay).toHaveAttribute('data-active', 'false');
}

test.describe('Wave 15 Track D (G-11 #3): 3D Sketch, Spatial Guide Sweeps, Unit Parity & Offline', () => {
  test('creates 3D helix/spline sketches with 0.000 um unit parity, negative controls, 3D-spine Sweep, K-08 AP242 STEP, watertight STL/3MF, Undo/Redo & OR-14 hover-help', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    // Start clean canvas (remove starter Box 1)
    await page.getByTestId('tree-feature-delete-feat-1').click();
    await expect(page.getByTestId('viewport-volume-readout')).toHaveText('0.00 mm³');

    // 1. OR-14 Hover-Help on SKETCH -> 3D Sketch button
    await page.getByTestId('ribbon-tab-sketch').click();
    const toggleBtn = page.getByTestId('hover-help-toggle-btn');
    if ((await toggleBtn.getAttribute('aria-pressed')) !== 'true') {
      await toggleBtn.click();
    }
    const sketch3dBtn = page.getByTestId('create-sketch3d-btn');
    await sketch3dBtn.scrollIntoViewIfNeeded();
    await expect(sketch3dBtn).toBeVisible();
    await sketch3dBtn.hover();
    const card = page.getByTestId('hover-help-card');
    await expect(card).toBeVisible({ timeout: 5_000 });
    await expect(card).toContainText('3D Sketch');

    // Open Sketch3D PropertyManager & verify Hover-Help on PM control
    await sketch3dBtn.click();
    await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'sketch3d');
    await page.getByTestId('pm-sketch3d-entity-kind').hover();
    await expect(card).toBeVisible({ timeout: 5_000 });
    await expect(card).toContainText('3D Curve Type');

    // 2. Negative controls: collinear arc3d and pitchMm <= 0 rejected cleanly without crashing Worker
    await page.getByTestId('pm-sketch3d-entity-kind').selectOption('arc3d');
    await page.getByTestId('pm-sketch3d-pt-x-0').fill('0');
    await page.getByTestId('pm-sketch3d-pt-y-0').fill('0');
    await page.getByTestId('pm-sketch3d-pt-z-0').fill('0');
    await page.getByTestId('pm-sketch3d-pt-x-1').fill('10');
    await page.getByTestId('pm-sketch3d-pt-y-1').fill('10');
    await page.getByTestId('pm-sketch3d-pt-z-1').fill('10');
    await page.getByTestId('pm-sketch3d-pt-x-2').fill('20');
    await page.getByTestId('pm-sketch3d-pt-y-2').fill('20');
    await page.getByTestId('pm-sketch3d-pt-z-2').fill('20');
    await page.getByTestId('pm-ok-btn').click();
    await expect(page.getByTestId('pm-error')).toBeVisible();
    await expect(page.getByTestId('pm-error')).toContainText(/collinear/i);
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready');

    await page.getByTestId('pm-sketch3d-entity-kind').selectOption('helix3d');
    await page.getByTestId('pm-sketch3d-helix-pitch').fill('0');
    await page.getByTestId('pm-ok-btn').click();
    await expect(page.getByTestId('pm-error')).toBeVisible();
    await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready');

    // 3. Recovery + exact mm -> in -> um -> mm unit round-trip (0.000 um drift)
    await page.getByTestId('pm-sketch3d-helix-origin-x').fill('0');
    await page.getByTestId('pm-sketch3d-helix-origin-y').fill('0');
    await page.getByTestId('pm-sketch3d-helix-origin-z').fill('0');
    await page.getByTestId('pm-sketch3d-helix-axis-x').fill('0');
    await page.getByTestId('pm-sketch3d-helix-axis-y').fill('0');
    await page.getByTestId('pm-sketch3d-helix-axis-z').fill('1');
    await page.getByTestId('pm-sketch3d-helix-pitch').fill('6.35');
    await page.getByTestId('pm-sketch3d-helix-height').fill('25.4');
    await page.getByTestId('pm-sketch3d-helix-radius').fill('12.7');
    await page.getByTestId('pm-sketch3d-helix-radius').blur();

    await page.getByTestId('display-unit-select').selectOption('in');
    expect(Number(await page.getByTestId('pm-sketch3d-helix-pitch').inputValue())).toBeCloseTo(0.25, 9);
    expect(Number(await page.getByTestId('pm-sketch3d-helix-height').inputValue())).toBeCloseTo(1, 9);
    expect(Number(await page.getByTestId('pm-sketch3d-helix-radius').inputValue())).toBeCloseTo(0.5, 9);

    await page.getByTestId('display-unit-select').selectOption('um');
    expect(Number(await page.getByTestId('pm-sketch3d-helix-pitch').inputValue())).toBeCloseTo(6350, 6);
    expect(Number(await page.getByTestId('pm-sketch3d-helix-height').inputValue())).toBeCloseTo(25400, 6);
    expect(Number(await page.getByTestId('pm-sketch3d-helix-radius').inputValue())).toBeCloseTo(12700, 6);

    await page.getByTestId('display-unit-select').selectOption('mm');
    expect(Math.abs(Number(await page.getByTestId('pm-sketch3d-helix-pitch').inputValue()) - 6.35)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(Number(await page.getByTestId('pm-sketch3d-helix-height').inputValue()) - 25.4)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(Number(await page.getByTestId('pm-sketch3d-helix-radius').inputValue()) - 12.7)).toBeLessThanOrEqual(1e-9);

    // Commit Helix 3D Sketch & verify Feature Tree summary + Undo / Redo
    await page.getByTestId('pm-ok-btn').click();
    await expect(page.getByTestId('tree-feature-feat-2')).toContainText('3D Sketch 1');
    await expect(page.getByTestId('tree-feature-feat-2')).toContainText('helix3d');

    await page.keyboard.press('Control+z');
    await expect(page.getByTestId('tree-feature-feat-2')).toHaveCount(0);
    await page.keyboard.press('Control+y');
    await expect(page.getByTestId('tree-feature-feat-2')).toContainText('3D Sketch 1');

    // 4. Create spatial spline3d spine (feat-3) rising in 3D from (0,0,0) to (24,4,45)
    await page.getByTestId('ribbon-tab-sketch').click();
    await page.getByTestId('create-sketch3d-btn').click();
    await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'sketch3d');
    await page.getByTestId('pm-sketch3d-pt-x-0').fill('0');
    await page.getByTestId('pm-sketch3d-pt-y-0').fill('0');
    await page.getByTestId('pm-sketch3d-pt-z-0').fill('0');
    await page.getByTestId('pm-sketch3d-pt-x-1').fill('6');
    await page.getByTestId('pm-sketch3d-pt-y-1').fill('6');
    await page.getByTestId('pm-sketch3d-pt-z-1').fill('15');
    await page.getByTestId('pm-sketch3d-pt-x-2').fill('18');
    await page.getByTestId('pm-sketch3d-pt-y-2').fill('-4');
    await page.getByTestId('pm-sketch3d-pt-z-2').fill('30');
    await page.getByTestId('pm-sketch3d-pt-x-3').fill('26');
    await page.getByTestId('pm-sketch3d-pt-y-3').fill('6');
    await page.getByTestId('pm-sketch3d-pt-z-3').fill('45');
    await page.getByTestId('pm-ok-btn').click();
    await expect(page.getByTestId('tree-feature-feat-3')).toContainText('3D Sketch 2');
    await expect(page.getByTestId('tree-feature-feat-3')).toContainText('spline3d');

    // 5. Create closed 6x6 mm 2D profile sketch on Origin Top (XY) (feat-4)
    await drawCenteredSquareSketchOnXY(page, 3);
    await expect(page.getByTestId('tree-feature-feat-4')).toContainText('Sketch 1');

    // 6. Sweep 2D profile along 3D Sketch spline spine (feat-5)
    await page.getByTestId('ribbon-tab-solid').click();
    await page.getByTestId('create-sweep-btn').click();
    await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'sweep');
    await page.getByTestId('pm-sweep-profile-sketch').selectOption('feat-4');
    await page.getByTestId('pm-sweep-spine-kind').selectOption('sketch3d');
    await page.getByTestId('pm-sweep-spine-sketch3d').selectOption('feat-3');
    await page.getByTestId('pm-sweep-mode').selectOption('fixed');
    await page.getByTestId('pm-sweep-operation').selectOption('new');
    await page.getByTestId('pm-ok-btn').click();

    await expect(page.getByTestId('tree-feature-feat-5')).toContainText('Sweep 1', { timeout: 20_000 });
    await expect(async () => {
      expect(await readVolumeMm3(page)).toBeGreaterThan(1200);
    }).toPass({ timeout: 15_000 });
    const sweepVol = await readVolumeMm3(page);

    // Undo / Redo on Sweep 1 restores exact volume deterministically
    await page.keyboard.press('Control+z');
    await expect(page.getByTestId('tree-feature-feat-5')).toHaveCount(0);
    await expect(page.getByTestId('viewport-volume-readout')).toHaveText('0.00 mm³');
    await page.keyboard.press('Control+y');
    await expect(page.getByTestId('tree-feature-feat-5')).toContainText('Sweep 1');
    await expect(async () => {
      expect(Math.abs((await readVolumeMm3(page)) - sweepVol)).toBeLessThanOrEqual(0.01);
    }).toPass({ timeout: 15_000 });

    // 7. K-08 deterministic STEP AP242 export (2x identical SHA-256)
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
    const stepText1 = stepBuf1.toString('utf8');
    expect(stepText1).toContain('ISO-10303-21;');
    expect(stepText1).toContain('AP242');

    const [stepDl2] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('export-step-btn').click(),
    ]);
    await expect(page.getByTestId('step-status')).toHaveAttribute('data-step-valid', 'true', {
      timeout: 20_000,
    });
    const stepBuf2 = await readDownloadBuffer(stepDl2);
    expect(sha256Hex(stepBuf2)).toBe(sha256Hex(stepBuf1));

    // 8. Watertight STL & 3MF export (X-10)
    await page.getByTestId('inspect-open-export2d-btn').click();
    await expect(page.getByTestId('studio-drawer')).toBeVisible();

    const [stlDl] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('tier1-export-stl-btn').click(),
    ]);
    expect(stlDl.suggestedFilename()).toMatch(/\.stl$/);
    await expect(page.getByTestId('tier1-3d-status')).toHaveAttribute('data-state', 'valid', {
      timeout: 15_000,
    });
    const stlBuf = await readDownloadBuffer(stlDl);
    assertWatertightBinaryStl(stlBuf);

    const [threeMfDl] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('tier1-export-3mf-btn').click(),
    ]);
    expect(threeMfDl.suggestedFilename()).toMatch(/\.3mf$/);
    await expect(page.getByTestId('tier1-3d-status')).toContainText('.3mf', { timeout: 15_000 });
    const threeMfBuf = await readDownloadBuffer(threeMfDl);
    expect(threeMfBuf.byteLength).toBeGreaterThan(200);
    // Valid 3MF ZIP magic bytes ("PK")
    expect(threeMfBuf[0]).toBe(0x50);
    expect(threeMfBuf[1]).toBe(0x4b);

    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('E-01 offline Service Worker supports 3D Sketch under context.setOffline(true) and COOP/COEP', async ({
    page,
    context,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    const isolated = await page.evaluate(() => window.crossOriginIsolated);
    expect(isolated).toBe(true);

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

      await page.getByTestId('ribbon-tab-sketch').click();
      await page.getByTestId('create-sketch3d-btn').click();
      await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'sketch3d');
      await page.getByTestId('pm-ok-btn').click();
      await expect(page.getByTestId('tree-feature-feat-2')).toContainText('3D Sketch 1');
    } finally {
      await context.setOffline(false);
    }

    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
