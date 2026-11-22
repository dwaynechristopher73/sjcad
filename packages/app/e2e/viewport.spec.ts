import { expect, test, type Page } from '@playwright/test';

interface CanvasProbeResult {
  readonly ok: boolean;
  readonly errorCode: number;
  readonly contextLost: boolean;
  readonly distinctColors: number;
  readonly signature: string;
}

async function probeViewportCanvas(page: Page): Promise<CanvasProbeResult> {
  return page.evaluate(() => {
    const el = document.querySelector<HTMLCanvasElement>('[data-testid="viewport-canvas"]');
    if (el === null) {
      return { ok: false, errorCode: -1, contextLost: true, distinctColors: 0, signature: '' };
    }
    const gl = el.getContext('webgl2') ?? el.getContext('webgl');
    if (gl === null) {
      return { ok: false, errorCode: -1, contextLost: true, distinctColors: 0, signature: '' };
    }

    const errorCode = gl.getError();
    const contextLost = gl.isContextLost();

    const probeCanvas = document.createElement('canvas');
    probeCanvas.width = 64;
    probeCanvas.height = 64;
    const ctx = probeCanvas.getContext('2d');
    if (ctx === null) {
      return { ok: false, errorCode, contextLost, distinctColors: 0, signature: '' };
    }

    ctx.drawImage(el, 0, 0, probeCanvas.width, probeCanvas.height);
    const pixels = ctx.getImageData(0, 0, probeCanvas.width, probeCanvas.height).data;
    const colors = new Set<string>();
    const samples: number[] = [];
    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i] ?? 0;
      const g = pixels[i + 1] ?? 0;
      const b = pixels[i + 2] ?? 0;
      colors.add(`${String(r >> 3)},${String(g >> 3)},${String(b >> 3)}`);
      if ((i / 4) % 16 === 0) {
        samples.push(r >> 4, g >> 4, b >> 4);
      }
    }

    return {
      ok: !contextLost && errorCode === gl.NO_ERROR,
      errorCode,
      contextLost,
      distinctColors: colors.size,
      signature: samples.join(','),
    };
  });
}

test('renders hybrid workbench shell, ViewCube presets, Orbit/Zoom controls, Origin planes, and display modes with zero console/WebGL errors', async ({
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

  // Wait for WASM Worker boot and initial Box 1 render
  const statusBadge = page.getByTestId('status-badge');
  await expect(statusBadge).toHaveAttribute('data-status', 'ready', { timeout: 30_000 });
  await expect(statusBadge).toHaveText('ready');

  // Verify Fusion 360 Ribbon tabs (SOLID active, SKETCH disabled for M2, INSPECT, EXPORT)
  await expect(page.getByTestId('ribbon-tab-solid')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('ribbon-tab-sketch')).toBeDisabled();
  await expect(page.getByTestId('ribbon-tab-sketch')).toContainText('M2');
  await expect(page.getByTestId('ribbon-tab-inspect')).toBeVisible();
  await expect(page.getByTestId('ribbon-tab-export')).toBeVisible();

  // Verify SolidWorks FeatureManager Design Tree (Origin planes + initial Box 1)
  await expect(page.getByTestId('feature-tree')).toBeVisible();
  await expect(page.getByTestId('origin-plane-front')).toHaveAttribute('data-visible', 'false');
  await expect(page.getByTestId('origin-plane-top')).toHaveAttribute('data-visible', 'false');
  await expect(page.getByTestId('origin-plane-right')).toHaveAttribute('data-visible', 'false');
  await expect(page.getByTestId('tree-feature-feat-1')).toContainText('Box 1');
  await expect(page.getByTestId('tree-feature-feat-1')).toHaveAttribute('data-visible', 'true');

  // Verify Fusion 360 Bottom Parametric Timeline
  await expect(page.getByTestId('timeline-bar')).toBeVisible();
  await expect(page.getByTestId('timeline-chip-feat-1')).toContainText('Box 1');
  await expect(page.getByTestId('timeline-count')).toContainText('1 feature');

  // Verify Viewport metrics and WebGL status
  await expect(page.getByTestId('viewport-volume-readout')).toHaveText('24000.00 mm³');
  await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');

  const canvas = page.getByTestId('viewport-canvas');
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  expect(box?.width ?? 0).toBeGreaterThan(200);
  expect(box?.height ?? 0).toBeGreaterThan(200);

  const isoProbe = await probeViewportCanvas(page);
  expect(isoProbe.ok).toBe(true);
  expect(isoProbe.contextLost).toBe(false);
  expect(isoProbe.errorCode).toBe(0);
  expect(isoProbe.distinctColors).toBeGreaterThanOrEqual(4);

  // Toggle Origin Top Plane visibility and confirm visual render updates
  await page.getByTestId('origin-plane-top').locator('button').click();
  await expect(page.getByTestId('origin-plane-top')).toHaveAttribute('data-visible', 'true');
  const planeProbe = await probeViewportCanvas(page);
  expect(planeProbe.ok).toBe(true);
  expect(planeProbe.signature).not.toBe(isoProbe.signature);

  // Turn Top Plane off before ViewCube tests
  await page.getByTestId('origin-plane-top').locator('button').click();
  await expect(page.getByTestId('origin-plane-top')).toHaveAttribute('data-visible', 'false');

  // ViewCube snap presets: Top -> Front -> Right -> Iso
  const orientation = page.getByTestId('viewcube-orientation');
  await page.getByTestId('viewcube-btn-top').click();
  await expect(orientation).toHaveAttribute('data-preset', 'top');
  const topProbe = await probeViewportCanvas(page);
  expect(topProbe.ok).toBe(true);
  expect(topProbe.signature).not.toBe(isoProbe.signature);

  await page.getByTestId('viewcube-btn-front').click();
  await expect(orientation).toHaveAttribute('data-preset', 'front');
  const frontProbe = await probeViewportCanvas(page);
  expect(frontProbe.ok).toBe(true);
  expect(frontProbe.signature).not.toBe(topProbe.signature);

  await page.getByTestId('viewcube-btn-right').click();
  await expect(orientation).toHaveAttribute('data-preset', 'right');
  const rightProbe = await probeViewportCanvas(page);
  expect(rightProbe.ok).toBe(true);
  expect(rightProbe.signature).not.toBe(frontProbe.signature);

  await page.getByTestId('viewcube-btn-iso').click();
  await expect(orientation).toHaveAttribute('data-preset', 'iso');

  // Interactive Orbit drag + Wheel zoom + Fit All
  const startAzimuth = await orientation.getAttribute('data-azimuth');
  const cx = (box?.x ?? 0) + (box?.width ?? 400) * 0.5;
  const cy = (box?.y ?? 0) + (box?.height ?? 400) * 0.5;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 120, cy - 50, { steps: 8 });
  await page.mouse.up();
  await page.mouse.wheel(0, -180);

  await expect(orientation).not.toHaveAttribute('data-azimuth', startAzimuth ?? '');
  const orbitedProbe = await probeViewportCanvas(page);
  expect(orbitedProbe.ok).toBe(true);
  expect(orbitedProbe.signature).not.toBe(isoProbe.signature);

  // Fit All and return to Iso
  await page.getByTestId('viewport-fit-all-btn').click();
  await page.getByTestId('viewcube-btn-iso').click();
  await expect(orientation).toHaveAttribute('data-preset', 'iso');

  // Display mode toggle: Shaded + Edges <-> Wireframe
  const shadedBeforeWire = await probeViewportCanvas(page);
  await page.getByTestId('viewport-mode-wireframe-btn').click();
  await expect(page.getByTestId('viewport-mode-wireframe-btn')).toHaveAttribute('data-active', 'true');
  await expect(page.getByTestId('viewport-mode-shaded-btn')).toHaveAttribute('data-active', 'false');
  const wireProbe = await probeViewportCanvas(page);
  expect(wireProbe.ok).toBe(true);
  expect(wireProbe.signature).not.toBe(shadedBeforeWire.signature);

  await page.getByTestId('viewport-mode-shaded-btn').click();
  await expect(page.getByTestId('viewport-mode-shaded-btn')).toHaveAttribute('data-active', 'true');

  await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
