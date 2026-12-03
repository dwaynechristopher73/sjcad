import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

function sha256Hex(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

async function attachErrorCollectors(page: Page): Promise<{
  readonly consoleErrors: string[];
  readonly pageErrors: string[];
}> {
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

async function exportAssemblyStepAndHash(page: Page): Promise<{
  readonly sha256: string;
  readonly bytes: number;
  readonly text: string;
}> {
  const dlPromise = page.waitForEvent('download');
  await page.getByTestId('asm-export-step-btn').click();
  const dl = await dlPromise;
  expect(dl.suggestedFilename()).toMatch(/\.step$/);
  await expect(page.getByTestId('asm-step-status')).toHaveAttribute('data-state', 'valid', {
    timeout: 25_000,
  });
  const filePath = await dl.path();
  expect(filePath).not.toBeNull();
  const text = readFileSync(filePath!, 'utf8');
  expect(text).toContain('ISO-10303-21');
  expect(text).toContain('AP242');
  return { sha256: sha256Hex(text), bytes: Buffer.byteLength(text, 'utf8'), text };
}

test.describe('Wave 14 Track D (G-11 #2): Non-Destructive Parametric Assembly Exploded Views', () => {
  test('auto-explode, strategy/slider/trails, unit parity, undo/redo, live AP242 STEP SHA-256 zero-leakage trap & hover-help', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = await attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    await page.getByTestId('ribbon-tab-assembly').click();
    await expect(page.getByTestId('assembly-panel')).toBeVisible();
    await page.getByTestId('asm-load-btn').click();
    await expect(page.getByTestId('asm-mass-readout')).toHaveAttribute('data-active-instances', /\d+/, {
      timeout: 30_000,
    });

    const massBefore = (await page.getByTestId('asm-mass-readout').textContent()) ?? '';
    const inertiaBefore = (await page.getByTestId('asm-inertia-readout').textContent()) ?? '';
    const bomBefore = (await page.getByTestId('asm-bom-table').textContent()) ?? '';
    const stepCanonical = await exportAssemblyStepAndHash(page);

    await page.getByTestId('asm-explode-auto-btn').scrollIntoViewIfNeeded();
    await page.getByTestId('asm-explode-auto-btn').click();
    const readout = page.getByTestId('asm-explode-readout');
    await expect(readout).toHaveAttribute('data-factor', '1.00', { timeout: 15_000 });
    const maxDispMm = Number((await readout.getAttribute('data-max-displacement-mm')) ?? '0');
    expect(maxDispMm).toBeGreaterThan(1);

    const stepExploded = await exportAssemblyStepAndHash(page);
    expect(stepExploded.sha256).toBe(stepCanonical.sha256);
    expect(stepExploded.bytes).toBe(stepCanonical.bytes);
    expect((await page.getByTestId('asm-mass-readout').textContent()) ?? '').toBe(massBefore);
    expect((await page.getByTestId('asm-inertia-readout').textContent()) ?? '').toBe(inertiaBefore);
    expect((await page.getByTestId('asm-bom-table').textContent()) ?? '').toBe(bomBefore);

    const trails = page.getByTestId('asm-explode-trails-toggle');
    await expect(trails).toBeChecked();
    await trails.uncheck();
    await expect(trails).not.toBeChecked();
    await trails.check();
    await expect(trails).toBeChecked();

    await page.getByTestId('asm-explode-strategy').selectOption('axial-z');
    await expect(readout).toHaveAttribute('data-strategy', 'axial-z', { timeout: 15_000 });
    await page.getByTestId('asm-explode-strategy').selectOption('radial');
    await expect(readout).toHaveAttribute('data-strategy', 'radial', { timeout: 15_000 });

    const radialDispMm = Number((await readout.getAttribute('data-max-displacement-mm')) ?? '0');
    expect(radialDispMm).toBeGreaterThan(1);

    await page.getByTestId('display-unit-select').selectOption('um');
    await expect(readout).toHaveAttribute('data-unit', 'um');
    expect((await readout.textContent()) ?? '').toContain(`${(radialDispMm * 1000).toFixed(1)} µm`);

    await page.getByTestId('display-unit-select').selectOption('in');
    await expect(readout).toHaveAttribute('data-unit', 'in');
    expect((await readout.textContent()) ?? '').toContain(`${(radialDispMm / 25.4).toFixed(4)} in`);

    await page.getByTestId('display-unit-select').selectOption('mm');
    await expect(readout).toHaveAttribute('data-unit', 'mm');
    expect((await readout.textContent()) ?? '').toContain(`${radialDispMm.toFixed(3)} mm`);

    await page.getByTestId('asm-explode-undo-btn').click();
    await expect(readout).toHaveAttribute('data-strategy', 'axial-z', { timeout: 15_000 });
    await page.getByTestId('asm-explode-redo-btn').click();
    await expect(readout).toHaveAttribute('data-strategy', 'radial', { timeout: 15_000 });
    await page.getByTestId('asm-explode-collapse-btn').click();
    await expect(readout).toHaveAttribute('data-factor', '0.00', { timeout: 15_000 });
    expect(Number((await readout.getAttribute('data-max-displacement-mm')) ?? '1')).toBe(0);

    const toggleBtn = page.getByTestId('hover-help-toggle-btn');
    if ((await toggleBtn.getAttribute('aria-pressed')) !== 'true') {
      await toggleBtn.click();
    }
    await page.getByTestId('asm-explode-auto-btn').hover();
    const card = page.getByTestId('hover-help-card');
    await expect(card).toBeVisible({ timeout: 5_000 });
    await expect(card).toContainText('Auto-Explode Assembly');
    await expect(card).toContainText('display-only');

    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('E-01 offline Service Worker supports exploded views under context.setOffline(true)', async ({
    page,
    context,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = await attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    await page.evaluate(async () => {
      if ('serviceWorker' in navigator) {
        await navigator.serviceWorker.ready;
      }
    });
    await page.reload();
    await waitForReady(page);

    await context.setOffline(true);
    try {
      await page.reload();
      await waitForReady(page);
      await page.getByTestId('ribbon-tab-assembly').click();
      await expect(page.getByTestId('assembly-panel')).toBeVisible();
      await page.getByTestId('asm-load-btn').click();
      await expect(page.getByTestId('asm-mass-readout')).toHaveAttribute('data-active-instances', /\d+/, {
        timeout: 30_000,
      });
      await page.getByTestId('asm-explode-auto-btn').scrollIntoViewIfNeeded();
      await page.getByTestId('asm-explode-auto-btn').click();
      await expect(page.getByTestId('asm-explode-readout')).toHaveAttribute('data-factor', '1.00', {
        timeout: 15_000,
      });
      await page.getByTestId('asm-explode-collapse-btn').click();
      await expect(page.getByTestId('asm-explode-readout')).toHaveAttribute('data-factor', '0.00', {
        timeout: 15_000,
      });
    } finally {
      await context.setOffline(false);
    }

    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
