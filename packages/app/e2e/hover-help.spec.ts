import { expect, test, type Page } from '@playwright/test';

interface HelpEntry {
  readonly title: string;
  readonly category: string;
  readonly summary: string;
  readonly shortcut?: string;
  readonly tip?: string;
}

interface HelpCatalogV1 {
  readonly schemaVersion: 1;
  readonly entries: Readonly<Record<string, HelpEntry>>;
  readonly prefixes: Readonly<Record<string, HelpEntry>>;
}

async function waitForReady(page: Page): Promise<void> {
  await expect(page.getByTestId('status-badge')).toHaveAttribute('data-status', 'ready', {
    timeout: 30_000,
  });
  await expect(page.getByTestId('webgl-status')).toHaveText('OK (0)');
}

async function auditVisibleControls(
  page: Page,
  catalog: HelpCatalogV1,
  surface: string,
): Promise<{ readonly total: number; readonly uniqueIds: readonly string[]; readonly missing: readonly string[] }> {
  return page.evaluate(
    ({ cat, surf }) => {
      const hasOwn = Object.prototype.hasOwnProperty;
      const lookup = (id: string): boolean => {
        if (!id) return false;
        if (hasOwn.call(cat.entries, id)) return true;
        return Object.keys(cat.prefixes).some((p) => id.startsWith(p));
      };

      const selector =
        'button, select, input:not([type="hidden"]), textarea, a[href], [role="tab"], [role="menuitem"], [role="switch"]';
      const nodes = Array.from(document.querySelectorAll(selector));
      const uniqueIds = new Set<string>();
      const missing: string[] = [];
      let total = 0;

      for (const el of nodes) {
        if (!(el instanceof HTMLElement)) continue;
        if (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'file') continue;
        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;

        total += 1;
        const helpId = el.getAttribute('data-help-id');
        const testId = el.getAttribute('data-testid');

        if (helpId) {
          uniqueIds.add(helpId);
          if (!lookup(helpId)) missing.push(`${surf}: data-help-id="${helpId}"`);
          continue;
        }
        if (testId) {
          uniqueIds.add(testId);
          if (!lookup(testId)) missing.push(`${surf}: data-testid="${testId}"`);
          continue;
        }
        const ancestor = el.parentElement?.closest('[data-help-id], [data-testid]');
        const ancestorId =
          ancestor?.getAttribute('data-help-id') ?? ancestor?.getAttribute('data-testid') ?? '';
        if (ancestorId && lookup(ancestorId)) {
          uniqueIds.add(`ancestor:${ancestorId}`);
        } else {
          missing.push(
            `${surf}: untagged <${el.tagName.toLowerCase()} class="${el.className}" text="${(el.textContent ?? '').trim().slice(0, 24)}">`,
          );
        }
      }

      return { total, uniqueIds: [...uniqueIds], missing };
    },
    { cat: catalog, surf: surface },
  );
}

test.describe('OR-14 Universal Hover-Help — 100% Live-DOM Gate, Modality Guard & Offline Precache', () => {
  test('sweeps all 9 ribbon tabs and every drawer/panel/popover/PM verifying 100% live-DOM coverage', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');
    await waitForReady(page);
    page.setDefaultTimeout(8_000);

    const catalog = await page.evaluate(async () => {
      const res = await fetch('/knowledge/hover-help-v1.json');
      if (!res.ok) throw new Error(`HTTP ${String(res.status)}`);
      return (await res.json()) as HelpCatalogV1;
    });
    expect(catalog.schemaVersion).toBe(1);

    const allMissing: string[] = [];
    const seenIds = new Set<string>();
    const check = async (name: string): Promise<void> => {
      const res = await auditVisibleControls(page, catalog, name);
      for (const id of res.uniqueIds) seenIds.add(id);
      for (const m of res.missing) allMissing.push(m);
    };

    // 1. All 9 ribbon tabs
    const tabs = ['solid', 'sketch', 'leather', 'assembly', 'machinery', 'horology', 'cam', 'inspect', 'export'];
    for (const tab of tabs) {
      await page.getByTestId(`ribbon-tab-${tab}`).click();
      await check(`ribbon:${tab}`);
    }

    // 2. Studio Drawer (all 4 tabs including params + expanded Tier-1 sections)
    await page.getByTestId('ribbon-tab-inspect').click();
    await page.getByTestId('inspect-open-params-btn').click();
    await expect(page.getByTestId('studio-drawer')).toBeVisible();
    for (const stab of ['params', 'unroll', 'leather', 'export2d']) {
      await page.getByTestId(`studio-tab-${stab}`).click();
      if (stab === 'leather') {
        await page.getByTestId('leather-template-select').selectOption('specialty-multi-ply');
        await expect(page.getByTestId('leather-specialty-controls')).toBeVisible();
        await check('studio:leather:specialty');
        await page.getByTestId('leather-template-select').selectOption('production-grading-lacing');
        await expect(page.getByTestId('leather-production-controls')).toBeVisible();
        await check('studio:leather:production');
        await page.getByTestId('leather-template-select').selectOption('forming-mold-seam');
        await expect(page.getByTestId('leather-forming-controls')).toBeVisible();
        await check('studio:leather:forming');
        await page.getByTestId('leather-template-select').selectOption('closure-handle-anchor');
        await expect(page.getByTestId('leather-closure-controls')).toBeVisible();
        await check('studio:leather:closures');
        await page.getByTestId('leather-template-select').selectOption('wallet');
        await expect(page.getByTestId('leather-closure-controls')).toBeHidden();
      }
      if (stab === 'export2d') {
        await page.getByTestId('tier1-m44-toggle-btn').click();
        await page.getByTestId('tier1-shop-toggle-btn').click();
      }
      await check(`studio:${stab}`);
    }

    // 3. Leather DFM & Stitch Studio panel
    await page.getByTestId('studio-tab-leather').click();
    await page.getByTestId('open-leather-dfm-btn').click();
    await expect(page.getByTestId('leather-dfm-panel')).toBeVisible();
    await check('panel:leather-dfm');
    await page.getByTestId('leather-dfm-close-btn').click();

    // 4. Assembly Panel (auto-opens on ribbon-tab-assembly)
    await page.getByTestId('ribbon-tab-assembly').click();
    if (!(await page.getByTestId('assembly-panel').isVisible())) {
      await page.getByTestId('open-assembly-panel-btn').click();
    }
    await expect(page.getByTestId('assembly-panel')).toBeVisible();
    await check('panel:assembly');
    await page.getByTestId('asm-close-btn').click();

    // 5. Machinery Panel (all 3 tabs)
    await page.getByTestId('ribbon-tab-machinery').click();
    if (!(await page.getByTestId('machinery-panel').isVisible())) {
      await page.getByTestId('open-machinery-panel-btn').click();
    }
    await expect(page.getByTestId('machinery-panel')).toBeVisible();
    for (const mtab of ['mach-tab-mates-clash', 'mach-tab-sheet-metal', 'mach-tab-hlr']) {
      await page.getByTestId(mtab).click();
      if (mtab === 'mach-tab-hlr') {
        const d02Details = page.getByTestId('mach-d02-details');
        if ((await d02Details.getAttribute('open')) === null) {
          await page.getByTestId('mach-d02-summary').click();
        }
        await check(`panel:${mtab}`);
        const gdtDetails = page.getByTestId('mach-d02-gdt-details');
        if ((await gdtDetails.getAttribute('open')) === null) {
          await page.getByTestId('mach-d02-gdt-summary').click();
        }
        await expect(d02Details).toHaveAttribute('open', '');
        await expect(gdtDetails).toHaveAttribute('open', '');
        await check(`panel:${mtab}:gdt`);
        await page.getByTestId('mach-d02-sheet-mode').selectOption('mbd-3d-pmi');
        await expect(page.getByTestId('mach-pmi-3d-controls')).toBeVisible();
        await check(`panel:${mtab}:mbd`);
        await page.getByTestId('mach-d02-sheet-mode').selectOption('multi-sheet');
        await expect(page.getByTestId('mach-pmi-3d-controls')).toBeHidden();
        await page.getByTestId('mach-hlr-source').selectOption('mechanisms-bench');
        await expect(page.getByTestId('mach-mechanisms-controls')).toBeVisible();
        await check(`panel:${mtab}:mechanisms`);
        await page.getByTestId('mach-hlr-source').selectOption('springs-belleville-bench');
        await expect(page.getByTestId('mach-springs-controls')).toBeVisible();
        await check('panel:hlr:springs');
        await page.getByTestId('mach-hlr-source').selectOption('bearing-life-preload-bench');
        await expect(page.getByTestId('mach-bearings-controls')).toBeVisible();
        await check('panel:hlr:bearings');
        await page.getByTestId('mach-hlr-source').selectOption('active-document');
        await expect(page.getByTestId('mach-mechanisms-controls')).toBeHidden();
        await expect(page.getByTestId('mach-springs-controls')).toBeHidden();
        await expect(page.getByTestId('mach-bearings-controls')).toBeHidden();
        continue;
      }
      await check(`panel:${mtab}`);
    }
    await page.getByTestId('mach-close-btn').click();

    // 6. Horology Panel (all 3 tabs)
    await page.getByTestId('ribbon-tab-horology').click();
    if (!(await page.getByTestId('horology-panel').isVisible())) {
      await page.getByTestId('open-horology-panel-btn').click();
    }
    await expect(page.getByTestId('horology-panel')).toBeVisible();
    for (const htab of ['horo-tab-gears', 'horo-tab-jewels', 'horo-tab-hg2']) {
      await page.getByTestId(htab).click();
      if (htab === 'horo-tab-gears') {
        await check(`panel:${htab}`);
        await page.getByTestId('horo-part-kind').selectOption('chronometry-bench');
        await expect(page.getByTestId('horo-chronometry-controls')).toBeVisible();
        await check(`panel:${htab}:chronometry`);
        await page.getByTestId('horo-part-kind').selectOption('case-rotor-bench');
        await expect(page.getByTestId('horo-case-rotor-controls')).toBeVisible();
        await check(`panel:${htab}:case-rotor`);
        await page.getByTestId('horo-part-kind').selectOption('complications-bench');
        await expect(page.getByTestId('horo-complications-controls')).toBeVisible();
        await check(`panel:${htab}:complications`);
        await page.getByTestId('horo-part-kind').selectOption('watch-wheel');
        await expect(page.getByTestId('horo-chronometry-controls')).toBeHidden();
        await expect(page.getByTestId('horo-case-rotor-controls')).toBeHidden();
        await expect(page.getByTestId('horo-complications-controls')).toBeHidden();
        continue;
      }
      await check(`panel:${htab}`);
    }
    await page.getByTestId('horo-close-btn').click();

    // 7. CAM Panel (all 3 tabs)
    await page.getByTestId('ribbon-tab-cam').click();
    if (!(await page.getByTestId('cam-panel').isVisible())) {
      await page.getByTestId('open-cam-panel-btn').click();
    }
    await expect(page.getByTestId('cam-panel')).toBeVisible();
    for (const ctab of ['cam-tab-toolpaths', 'cam-tab-sim', 'cam-tab-post']) {
      await page.getByTestId(ctab).click();
      if (ctab === 'cam-tab-toolpaths') {
        const turnDetails = page.getByTestId('cam-turning-details');
        if ((await turnDetails.getAttribute('open')) === null) {
          await page.getByTestId('cam-turning-summary').click();
        }
        await page.getByTestId('cam-turning-op-select').selectOption('millturn-c-polar-hex');
        await check(`panel:${ctab}`);
        await page.getByTestId('cam-turning-op-select').selectOption('turn-swiss-complete');
        await page.getByTestId('cam-strategy-select').selectOption('workholding-and-probing');
        await expect(page.getByTestId('cam-workholding-controls')).toBeVisible();
        await check(`panel:${ctab}:workholding`);
        await page.getByTestId('cam-strategy-select').selectOption('highspeed-trochoidal-sld');
        await expect(page.getByTestId('cam-highspeed-controls')).toBeVisible();
        await check(`panel:${ctab}:highspeed`);
        await page.getByTestId('cam-strategy-select').selectOption('holemaking-thread-tap');
        await expect(page.getByTestId('cam-holemaking-controls')).toBeVisible();
        await check(`panel:${ctab}:holemaking`);
        await page.getByTestId('cam-strategy-select').selectOption('2d-contour');
        await expect(page.getByTestId('cam-workholding-controls')).toBeHidden();
        await expect(page.getByTestId('cam-highspeed-controls')).toBeHidden();
        await expect(page.getByTestId('cam-holemaking-controls')).toBeHidden();
      } else {
        await check(`panel:${ctab}`);
      }
    }
    await page.getByTestId('cam-close-btn').click();

    // 8. Surface Analysis Panel (all 5 modes)
    await page.getByTestId('ribbon-tab-inspect').click();
    await page.getByTestId('open-surface-analysis-btn').click();
    await expect(page.getByTestId('surface-analysis-panel')).toBeVisible();
    for (const mode of ['zebra', 'curvature', 'comb', 'draft', 'deviation']) {
      await page.getByTestId(`sa-mode-${mode}`).click();
      await check(`panel:sa-${mode}`);
    }
    await page.getByTestId('surface-analysis-close-btn').click();

    // 9. Shop Calibration Panel & Offline Machine Verifier Panel (OR-15)
    await page.getByTestId('inspect-open-calibration-btn').click();
    await expect(page.getByTestId('calibration-panel')).toBeVisible();
    await check('panel:calibration');
    await page.getByTestId('cal-close-btn').click();

    await page.getByTestId('inspect-verify-machine-btn').click();
    await expect(page.getByTestId('offline-verifier-panel')).toBeVisible();
    await check('panel:offline-verifier');
    await page.getByTestId('vm-close-btn').click();

    // 10. 2D Sketch Plane Pick + Active Sketch + Advanced Popover
    await page.getByTestId('ribbon-tab-sketch').click();
    await page.getByTestId('sketch-new-btn').click();
    await check('sketch:pick-plane');
    await page.getByTestId('origin-plane-top').click();
    await check('sketch:active');
    await page.getByTestId('sketch-advanced-tools-btn').click();
    await expect(page.getByTestId('sketch-advanced-popover')).toBeVisible();
    await check('sketch:advanced-popover');
    await page.getByTestId('sketch-advanced-close-btn').click();
    await page.getByTestId('sketch-cancel-btn').click();

    // 11. Representative PropertyManagers
    await page.getByTestId('ribbon-tab-solid').click();
    for (const btnId of [
      'create-box-btn',
      'create-extrude-btn',
      'create-fillet-btn',
      'create-hole-btn',
      'create-draft-btn',
      'create-scale-body-btn',
      'create-mold-comp-btn',
      'create-direct-edit-btn',
      'create-datum-plane-btn',
      'create-loft-btn',
      'create-sweep-btn',
    ]) {
      await page.getByTestId(btnId).scrollIntoViewIfNeeded();
      await page.getByTestId(btnId).click();
      await expect(page.getByTestId('property-manager')).toBeVisible();
      await check(`pm:${btnId}`);
      if (btnId === 'create-sweep-btn') {
        await page.getByTestId('pm-sweep-spine-kind').selectOption('sketch3d');
        await check('pm:create-sweep-btn:sketch3d-spine');
      }
      if (btnId === 'create-direct-edit-btn') {
        for (const op of ['moveFaceTranslate', 'moveFaceRotate', 'deleteFace'] as const) {
          await page.getByTestId('pm-direct-edit-op').selectOption(op);
          await check(`pm:create-direct-edit-btn:${op}`);
        }
      }
      await page.getByTestId('pm-cancel-btn').click();
    }

    // 12. Wave 15 Sketch3D PropertyManager (spline3d, helix3d, curveOnSurface3d)
    await page.getByTestId('ribbon-tab-sketch').click();
    await page.getByTestId('create-sketch3d-btn').click();
    await expect(page.getByTestId('property-manager')).toHaveAttribute('data-kind', 'sketch3d');
    await check('pm:create-sketch3d-btn:spline3d');
    await page.getByTestId('pm-sketch3d-entity-kind').selectOption('helix3d');
    await check('pm:create-sketch3d-btn:helix3d');
    await page.getByTestId('pm-sketch3d-entity-kind').selectOption('curveOnSurface3d');
    await check('pm:create-sketch3d-btn:curveOnSurface3d');
    await page.getByTestId('pm-cancel-btn').click();

    expect(allMissing, `Undocumented live-DOM controls:\n${allMissing.join('\n')}`).toEqual([]);
    expect(seenIds.size).toBeGreaterThan(250);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('verifies live hover card clamping, pointer modality guard, keyboard Tab/Esc, Shift+? input guard, OFF reload persistence, and F1 toggle', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');
    await waitForReady(page);
    page.setDefaultTimeout(8_000);

    const toggleBtn = page.getByTestId('hover-help-toggle-btn');
    const card = page.getByTestId('hover-help-card');

    // Default ON
    await expect(toggleBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(toggleBtn).toHaveAttribute('data-active', 'true');

    // Mouse click must NEVER flash a Hover-Help card (pointer modality guard)
    await page.getByTestId('create-box-btn').click();
    await expect(page.getByTestId('property-manager')).toBeVisible();
    await page.mouse.move(640, 360);
    await page.waitForTimeout(300);
    await expect(card).toBeHidden();

    // Shift+? inside an <input> types '?' without toggling Hover-Help
    const nameInput = page.getByTestId('pm-input-name');
    await nameInput.click();
    await page.waitForTimeout(300);
    await expect(card).toBeHidden();
    await nameInput.type('?');
    await expect(nameInput).toHaveValue(/\?$/);
    await expect(toggleBtn).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('pm-cancel-btn').click();

    // Live pointer hover renders clamped card with pointer-events: none and stashes native title
    await page.getByTestId('create-extrude-btn').hover();
    await expect(card).toBeVisible({ timeout: 3_000 });
    await expect(card).toContainText('Extrude');
    const cardAudit = await page.evaluate(() => {
      const c = document.querySelector('[data-testid="hover-help-card"]');
      if (!(c instanceof HTMLElement)) return null;
      const r = c.getBoundingClientRect();
      return {
        pointerEvents: window.getComputedStyle(c).pointerEvents,
        inViewport: r.left >= 0 && r.top >= 0 && r.right <= window.innerWidth && r.bottom <= window.innerHeight,
      };
    });
    expect(cardAudit).toEqual({ pointerEvents: 'none', inViewport: true });

    // Edge clamping near top-right header toggle button
    await toggleBtn.hover();
    await expect(card).toBeVisible({ timeout: 3_000 });
    await expect(card).toContainText('Toggle Hover-Help');
    const rightClamp = await page.evaluate(() => {
      const c = document.querySelector('[data-testid="hover-help-card"]');
      if (!(c instanceof HTMLElement)) return false;
      const r = c.getBoundingClientRect();
      return r.left >= 8 && r.right <= window.innerWidth - 7 && r.top >= 8 && r.bottom <= window.innerHeight - 7;
    });
    expect(rightClamp).toBe(true);

    // Move away, then test keyboard Tab (:focus-visible) opens card and Escape dismisses immediately
    await page.mouse.move(640, 360);
    await expect(card).toBeHidden();
    await toggleBtn.focus();
    await page.keyboard.press('Tab');
    // Tab moves focus via keyboard modality -> card opens if focused element has an entry
    await page.keyboard.press('Shift+Tab');
    await expect(card).toBeVisible({ timeout: 2_000 });
    await page.keyboard.press('Escape');
    await expect(card).toBeHidden();

    // Toggle OFF, reload page, confirm persistence and suppression of BOTH Hover-Help & native title
    await toggleBtn.click();
    await expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');
    await page.reload();
    await waitForReady(page);
    await expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(toggleBtn).toHaveAttribute('data-active', 'false');

    const undoBtn = page.getByTestId('quick-undo-btn');
    await undoBtn.hover();
    await page.waitForTimeout(350);
    await expect(card).toBeHidden();
    const undoTitleAttr = await undoBtn.getAttribute('title');
    expect(undoTitleAttr).toBeNull();

    // F1 toggles Hover-Help back ON cleanly
    await page.keyboard.press('F1');
    await expect(toggleBtn).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('create-box-btn').hover();
    await expect(card).toBeVisible({ timeout: 3_000 });
    await expect(card).toContainText('Create Box');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('E-01 offline Service Worker serves /knowledge/hover-help-v1.json cleanly under context.setOffline(true)', async ({
    context,
    page,
  }) => {
    test.setTimeout(90_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');
    await waitForReady(page);
    page.setDefaultTimeout(8_000);

    const hasController = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      await navigator.serviceWorker.ready;
      return navigator.serviceWorker.controller !== null;
    });
    if (!hasController) {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await waitForReady(page);
    }

    const cachedPaths = await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      const names = await caches.keys();
      const paths: string[] = [];
      for (const name of names) {
        if (!name.startsWith('sjcad-precache-')) continue;
        const cache = await caches.open(name);
        for (const req of await cache.keys()) {
          paths.push(new URL(req.url).pathname);
        }
      }
      return paths;
    });
    expect(cachedPaths).toContain('/knowledge/hover-help-v1.json');

    await context.setOffline(true);
    try {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await waitForReady(page);

      await page.getByTestId('create-box-btn').hover();
      const card = page.getByTestId('hover-help-card');
      await expect(card).toBeVisible({ timeout: 5_000 });
      await expect(card).toContainText('Create Box');
    } finally {
      await context.setOffline(false);
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
