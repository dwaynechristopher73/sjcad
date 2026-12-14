import { expect, test, type Page } from '@playwright/test';

const EXPECTED_DISCLAIMER =
  'Analytical engineering pre-screening only (classical continuum elasticity & reference-default elastomer properties) — NOT an ISO 22810, ISO 6425, or DIN 8310 accredited water-resistance certification. Verify physical watch cases via calibrated dry-vacuum and wet-pressure proof testing.';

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

test.describe('Wave 28 Phase 28B (Option D): Watch-Case O-Ring Gland Sealing & Automatic Rotor / Magic-Lever Bench & E-01 Offline', () => {
  test('verifies hidden default, dive-200m-magic-lever PASS + disclaimer, 0.000 um cord/gap unit parity, Trap H9/H11 FAIL flip, zero-drift reset & E-01 offline', async ({
    context,
    page,
  }) => {
    test.setTimeout(90_000);
    const { consoleErrors, pageErrors } = attachErrorCollectors(page);
    await page.goto('/');
    await waitForReady(page);

    // 1. Open Horology Workbench; verify contextual case/rotor controls strictly hidden on default watch-wheel (0.0000% drift on 01..30)
    await page.getByTestId('ribbon-tab-horology').click();
    if (!(await page.getByTestId('horology-panel').isVisible())) {
      await page.getByTestId('open-horology-panel-btn').click();
    }
    await expect(page.getByTestId('horology-panel')).toBeVisible();
    await expect(page.getByTestId('horo-case-rotor-controls')).toBeHidden();

    // 2. Switch to Case O-Ring Sealing & Automatic Rotor Bench -> verify controls visible & OR-14 hover card
    await page.getByTestId('horo-part-kind').selectOption('case-rotor-bench');
    await expect(page.getByTestId('horo-case-rotor-controls')).toBeVisible();

    await page.mouse.move(10, 10);
    await page.getByTestId('horo-case-rotor-preset').hover();
    await expect(page.getByTestId('hover-help-card')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('hover-help-card')).toContainText('Case Sealing & Rotor Preset');
    await page.mouse.move(10, 10);

    // 3. Evaluate dive-200m-magic-lever preset -> PASS, 30-atm-300m-plus, SF_wind = 2.73, verbatim disclaimer visible
    await page.getByTestId('horo-case-rotor-preset').selectOption('dive-200m-magic-lever');
    await page.getByTestId('horo-eval-case-rotor-btn').click();
    const stat = page.getByTestId('horo-case-rotor-status');
    await expect(stat).toHaveAttribute('data-state', 'pass', { timeout: 20_000 });
    await expect(stat).toHaveAttribute('data-sealing-pass', 'true');
    await expect(stat).toHaveAttribute('data-winding-pass', 'true');
    await expect(stat).toHaveAttribute('data-rating-tier', '30-atm-300m-plus');
    await expect(stat).toHaveAttribute('data-stalled', 'false');
    await expect(stat).toHaveAttribute('data-pawl-skip', 'false');
    await expect(stat).toContainText('PASS [dive-200m-magic-lever]');
    await expect(stat).toContainText('30-atm-300m-plus');
    await expect(stat).toContainText('SF_wind=2.73');
    await expect(stat).toContainText(EXPECTED_DISCLAIMER);

    const sheet = page.getByTestId('horo-case-rotor-sheet-preview');
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText(EXPECTED_DISCLAIMER);

    // 4. Verify 0.000 um mm -> in -> um -> mm round-trip parity on BOTH horo-case-cord-dia-mm & horo-case-ext-gap-mm
    const cordIn = page.getByTestId('horo-case-cord-dia-mm');
    const gapIn = page.getByTestId('horo-case-ext-gap-mm');
    const unitSel = page.getByTestId('display-unit-select');
    expect(Number(await cordIn.inputValue())).toBeCloseTo(0.8, 6);
    expect(Number(await gapIn.inputValue())).toBeCloseTo(0.05, 6);

    await unitSel.selectOption('in');
    expect(Math.abs(Number(await cordIn.inputValue()) - 0.8 / 25.4)).toBeLessThan(1e-4);
    expect(Math.abs(Number(await gapIn.inputValue()) - 0.05 / 25.4)).toBeLessThan(1e-4);

    await unitSel.selectOption('um');
    expect(Math.abs(Number(await cordIn.inputValue()) - 800)).toBeLessThan(0.5);
    expect(Math.abs(Number(await gapIn.inputValue()) - 50)).toBeLessThan(0.5);

    await unitSel.selectOption('mm');
    expect(Math.abs(Number(await cordIn.inputValue()) - 0.8)).toBeLessThan(1e-9);
    expect(Math.abs(Number(await gapIn.inputValue()) - 0.05)).toBeLessThan(1e-9);

    // 5. Inject Trap H9 (nbr-60a, 0.25 mm gap, 300 m) + Trap H11 (brass-c360, sleeve-bushing, bidirectional-reverser) -> red FAIL banner
    await page.getByTestId('horo-case-elastomer').selectOption('nbr-60a');
    const depthIn = page.getByTestId('horo-case-depth-m');
    await depthIn.fill('300');
    await depthIn.dispatchEvent('change');
    await gapIn.fill('0.25');
    await gapIn.dispatchEvent('change');
    await page.getByTestId('horo-rotor-alloy').selectOption('brass-c360');
    await page.getByTestId('horo-rotor-bearing').selectOption('sleeve-bushing');
    await page.getByTestId('horo-rotor-mechanism').selectOption('bidirectional-reverser');
    await page.getByTestId('horo-eval-case-rotor-btn').click();

    await expect(stat).toHaveAttribute('data-state', 'fail', { timeout: 20_000 });
    await expect(stat).toHaveAttribute('data-sealing-pass', 'false');
    await expect(stat).toHaveAttribute('data-rating-tier', '5-atm-50m');
    await expect(stat).toHaveClass(/studio-alert/);
    await expect(stat).toContainText('FAIL');

    // Also verify brass-stall-trap-demo preset proves full dual Trap H9 + Trap H11 STALLED FAIL
    await page.getByTestId('horo-case-rotor-preset').selectOption('brass-stall-trap-demo');
    await page.getByTestId('horo-eval-case-rotor-btn').click();
    await expect(stat).toHaveAttribute('data-state', 'fail', { timeout: 20_000 });
    await expect(stat).toHaveAttribute('data-sealing-pass', 'false');
    await expect(stat).toHaveAttribute('data-winding-pass', 'false');
    await expect(stat).toHaveAttribute('data-stalled', 'true');
    await expect(stat).toContainText('STALLED');
    await expect(stat).toContainText('SF_wind=0.75');

    // 6. Reset to default watch-wheel -> hides horo-case-rotor-controls cleanly, zero WebGL errors
    await page.getByTestId('horo-part-kind').selectOption('watch-wheel');
    await expect(page.getByTestId('horo-case-rotor-controls')).toBeHidden();
    await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');

    // 7. E-01 Offline Service Worker check under COOP/COEP
    await page.evaluate(async () => {
      if ('serviceWorker' in navigator) {
        await navigator.serviceWorker.ready;
      }
    });
    await context.setOffline(true);
    try {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await waitForReady(page);
      const isolated = await page.evaluate(() => self.crossOriginIsolated);
      expect(isolated).toBe(true);
    } finally {
      await context.setOffline(false);
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
