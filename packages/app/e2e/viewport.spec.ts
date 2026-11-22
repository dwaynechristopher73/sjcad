import { expect, test } from '@playwright/test';

test('loads parametric box from WASM Web Worker, renders in Three.js with zero console/WebGL errors, and exports valid STEP', async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  await page.goto('/');

  const statusBadge = page.getByTestId('status-badge');
  await expect(statusBadge).toHaveAttribute('data-status', 'ready', { timeout: 30_000 });
  await expect(statusBadge).toHaveText('ready');

  await expect(page.getByTestId('box-dimensions')).toHaveText('20 × 30 × 40 mm');
  await expect(page.getByTestId('box-volume')).toHaveText('24000.00 mm³');
  await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');

  const meshText = await page.getByTestId('mesh-stats').textContent();
  expect(meshText).not.toBeNull();
  const meshMatch = /^(\d+)\s+tris\s+\/\s+(\d+)\s+verts$/.exec(meshText ?? '');
  expect(meshMatch).not.toBeNull();
  const triangleCount = Number(meshMatch?.[1] ?? '0');
  const vertexCount = Number(meshMatch?.[2] ?? '0');
  expect(triangleCount).toBeGreaterThanOrEqual(12);
  expect(vertexCount).toBeGreaterThanOrEqual(24);

  const canvas = page.getByTestId('viewport-canvas');
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  expect(box?.width ?? 0).toBeGreaterThan(200);
  expect(box?.height ?? 0).toBeGreaterThan(200);

  // Verify live WebGL context state and non-uniform rendered pixels on the canvas.
  const renderProbe = await page.evaluate(() => {
    const el = document.querySelector<HTMLCanvasElement>('[data-testid="viewport-canvas"]');
    if (el === null) {
      return { ok: false, reason: 'canvas-missing', errorCode: -1, contextLost: true, distinctColors: 0 };
    }

    const gl = el.getContext('webgl2') ?? el.getContext('webgl');
    if (gl === null) {
      return { ok: false, reason: 'webgl-context-null', errorCode: -1, contextLost: true, distinctColors: 0 };
    }

    const errorCode = gl.getError();
    const contextLost = gl.isContextLost();

    // Sample a grid of rendered pixels via 2D drawImage to confirm the lit 3D box is drawn.
    const probeCanvas = document.createElement('canvas');
    probeCanvas.width = 64;
    probeCanvas.height = 64;
    const ctx = probeCanvas.getContext('2d');
    if (ctx === null) {
      return { ok: false, reason: '2d-context-null', errorCode, contextLost, distinctColors: 0 };
    }

    ctx.drawImage(el, 0, 0, probeCanvas.width, probeCanvas.height);
    const pixels = ctx.getImageData(0, 0, probeCanvas.width, probeCanvas.height).data;
    const colors = new Set<string>();
    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i] ?? 0;
      const g = pixels[i + 1] ?? 0;
      const b = pixels[i + 2] ?? 0;
      colors.add(`${String(r >> 3)},${String(g >> 3)},${String(b >> 3)}`);
    }

    return {
      ok: !contextLost && errorCode === gl.NO_ERROR,
      reason: 'ok',
      errorCode,
      contextLost,
      distinctColors: colors.size,
    };
  });

  expect(renderProbe.ok).toBe(true);
  expect(renderProbe.contextLost).toBe(false);
  expect(renderProbe.errorCode).toBe(0);
  expect(renderProbe.distinctColors).toBeGreaterThanOrEqual(4);

  // Verify browser Web Worker STEP export end-to-end.
  await page.getByTestId('export-step-btn').click();
  const stepStatus = page.getByTestId('step-status');
  await expect(stepStatus).toHaveAttribute('data-step-valid', 'true', { timeout: 15_000 });
  await expect(stepStatus).toContainText('ISO-10303-21 valid');

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
