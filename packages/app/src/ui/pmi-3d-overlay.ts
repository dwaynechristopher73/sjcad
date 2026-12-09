/**
 * Zero-WebGL-draw-call, zero-reflow 3D PMI Viewport Overlay (`EQ-INT-015`, Option C True MBD).
 *
 * Strictly zero runtime imports from `@sjcad/{interchange,horology,leather,assembly,cam}`,
 * zero root `@sjcad/kernel` runtime imports, zero Three.js imports, and zero DOM layout reads
 * inside camera/damping rAF (`P-09`/`P-10`/`P-17`/`P-18`).
 */

import type { PrecisionProfileId, Vec3 } from '@sjcad/kernel';
import { fromCanonicalMm, type DisplayUnit } from '@sjcad/kernel/precision';
import type { Pmi3DAnnotationScene, Pmi3DCalloutAnchor } from '@sjcad/interchange';
import { createEl } from './dom.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const CLIP_W_EPSILON = 1e-9;
const BACKFACE_DOT_THRESHOLD = -0.15;
const NUDGE_MIN_DX = 110;
const NUDGE_MIN_DY = 26;

export interface Pmi3DProjectionSource {
  getProjectionState(outViewProj16: Float64Array): {
    readonly cameraPosMm: Vec3;
    readonly widthPx: number;
    readonly heightPx: number;
    readonly isSketchMode: boolean;
  };
}

export interface Pmi3DOverlayOptions {
  readonly onSelectCallout?: (calloutId: string) => void;
}

interface ProjectedBadgeItem {
  readonly kind: 'datum' | 'callout';
  readonly key: string;
  readonly anchorX: number;
  readonly anchorY: number;
  leaderX: number;
  leaderY: number;
  readonly ndcZ: number;
  readonly backFacing: boolean;
  readonly el: HTMLButtonElement;
}

function getToleranceDecimals(profile: PrecisionProfileId, unit: DisplayUnit): number {
  if (unit === 'um') return profile === 'horology' ? 1 : 0;
  if (unit === 'in') return profile === 'horology' ? 5 : profile === 'machining' ? 4 : 3;
  return profile === 'horology' ? 4 : profile === 'machining' ? 3 : 2;
}

function formatPmiValue(valueMm: number, profile: PrecisionProfileId, unit: DisplayUnit): string {
  const decimals = getToleranceDecimals(profile, unit);
  const converted = fromCanonicalMm(valueMm, unit);
  const normalized = Object.is(converted, -0) || Math.abs(converted) < 1e-12 ? 0 : converted;
  const fixed = normalized.toFixed(decimals);
  if (unit === 'um') return `${fixed} µm`;
  if (unit === 'in') return `${fixed}"`;
  return fixed;
}

/** Format a 3D PMI callout badge matching `formatPmi3DCalloutText` to `0.000 µm` across `mm`/`µm`/`in`. */
export function formatPmi3DBadgeLabel(
  callout: Pmi3DCalloutAnchor,
  profile: PrecisionProfileId,
  unit: DisplayUnit,
): string {
  const mod = callout.modifier === 'MMC' ? 'Ⓜ' : callout.modifier === 'LMC' ? 'Ⓛ' : '';
  const tol = formatPmiValue(callout.toleranceMm, profile, unit);
  const tolParts: string[] = [];
  if (callout.diameterZone) tolParts.push('Ø');
  tolParts.push(tol);
  if (mod.length > 0) tolParts.push(mod);
  const cells: string[] = [callout.glyph, tolParts.join(' ')];
  for (const d of callout.datums) {
    const dMod = d.modifier === 'MMC' ? 'Ⓜ' : d.modifier === 'LMC' ? 'Ⓛ' : '';
    cells.push(dMod.length > 0 ? `${d.label} ${dMod}` : d.label);
  }
  return cells.join(' | ');
}

function projectPointScratch(
  pt: Vec3,
  m: Float64Array,
  wPx: number,
  hPx: number,
  out: Float64Array,
  offset: number,
): boolean {
  const x = pt[0];
  const y = pt[1];
  const z = pt[2];
  const cx = m[0]! * x + m[4]! * y + m[8]! * z + m[12]!;
  const cy = m[1]! * x + m[5]! * y + m[9]! * z + m[13]!;
  const cz = m[2]! * x + m[6]! * y + m[10]! * z + m[14]!;
  const cw = m[3]! * x + m[7]! * y + m[11]! * z + m[15]!;
  if (cw <= CLIP_W_EPSILON) return false;
  const ndcZ = cz / cw;
  if (Math.abs(ndcZ) > 1) return false;
  out[offset] = 0.5 * (cx / cw + 1) * wPx;
  out[offset + 1] = 0.5 * (1 - cy / cw) * hPx;
  out[offset + 2] = ndcZ;
  return true;
}

export class Pmi3DOverlayLayer {
  readonly svgElement: SVGSVGElement;
  readonly layerElement: HTMLDivElement;

  readonly #projectionSource: Pmi3DProjectionSource;
  readonly #onSelectCallout: ((calloutId: string) => void) | undefined;
  readonly #vpScratch = new Float64Array(16);
  readonly #ptScratch = new Float64Array(6);

  readonly #linePool: SVGLineElement[] = [];
  readonly #dotPool: SVGCircleElement[] = [];
  readonly #calloutButtons = new Map<string, HTMLButtonElement>();
  readonly #datumButtons = new Map<string, HTMLButtonElement>();

  #scene: Pmi3DAnnotationScene | null = null;
  #displayUnit: DisplayUnit = 'mm';
  #showDatums = true;
  #selectedCalloutId: string | null = null;
  #disposed = false;

  constructor(projectionSource: Pmi3DProjectionSource, options?: Pmi3DOverlayOptions) {
    this.#projectionSource = projectionSource;
    this.#onSelectCallout = options?.onSelectCallout;

    this.svgElement = document.createElementNS(SVG_NS, 'svg');
    this.svgElement.setAttribute('class', 'pmi-3d-svg');
    this.svgElement.setAttribute('data-testid', 'pmi-3d-svg');
    this.svgElement.setAttribute('aria-hidden', 'true');
    this.svgElement.setAttribute('hidden', '');

    this.layerElement = createEl('div', {
      className: 'pmi-3d-layer',
      testId: 'pmi-3d-layer',
      attrs: { 'aria-label': '3D PMI Viewport Annotations' },
    });
    this.layerElement.hidden = true;
  }

  isVisible(): boolean {
    return !this.#disposed && this.#scene !== null;
  }

  setScene(
    scene: Pmi3DAnnotationScene | null,
    options?: {
      readonly displayUnit?: DisplayUnit | undefined;
      readonly showDatums?: boolean | undefined;
      readonly selectedCalloutId?: string | null | undefined;
    },
  ): void {
    if (this.#disposed) return;
    if (options?.displayUnit !== undefined) this.#displayUnit = options.displayUnit;
    if (options?.showDatums !== undefined) this.#showDatums = options.showDatums;
    if (options?.selectedCalloutId !== undefined) this.#selectedCalloutId = options.selectedCalloutId;
    this.#scene = scene;
    if (scene === null) {
      this.#hideAll();
      return;
    }
    this.#syncBadgeNodes(scene);
    this.refreshProjection();
  }

  setDisplayUnit(unit: DisplayUnit): void {
    if (this.#displayUnit === unit) return;
    this.#displayUnit = unit;
    if (this.#scene !== null) {
      for (const callout of this.#scene.callouts) {
        const btn = this.#calloutButtons.get(callout.id);
        if (btn !== undefined) {
          btn.textContent = formatPmi3DBadgeLabel(callout, this.#scene.precisionProfile, unit);
        }
      }
    }
  }

  setShowDatums(show: boolean): void {
    if (this.#showDatums === show) return;
    this.#showDatums = show;
    if (this.#scene !== null) {
      this.refreshProjection();
    }
  }

  setSelectedCallout(calloutId: string | null): void {
    this.#selectedCalloutId = calloutId;
    for (const [id, btn] of this.#calloutButtons.entries()) {
      const selected = calloutId !== null && id === calloutId;
      btn.classList.toggle('selected', selected);
      btn.dataset['selected'] = selected ? 'true' : 'false';
    }
  }

  refreshProjection(): void {
    if (this.#disposed) return;
    const scene = this.#scene;
    if (scene === null) {
      this.#hideAll();
      return;
    }

    const proj = this.#projectionSource.getProjectionState(this.#vpScratch);
    if (proj.isSketchMode || proj.widthPx <= 0 || proj.heightPx <= 0) {
      this.#hideAll();
      return;
    }

    this.svgElement.removeAttribute('hidden');
    this.layerElement.hidden = false;
    this.svgElement.setAttribute('viewBox', `0 0 ${String(proj.widthPx)} ${String(proj.heightPx)}`);

    const items: ProjectedBadgeItem[] = [];
    const cam = proj.cameraPosMm;

    const pushAnchor = (
      kind: 'datum' | 'callout',
      key: string,
      anchorMm: Vec3,
      leaderEndMm: Vec3,
      outwardNormal: Vec3,
      el: HTMLButtonElement | undefined,
    ): void => {
      if (el === undefined) return;
      const okA = projectPointScratch(anchorMm, this.#vpScratch, proj.widthPx, proj.heightPx, this.#ptScratch, 0);
      const okL = projectPointScratch(leaderEndMm, this.#vpScratch, proj.widthPx, proj.heightPx, this.#ptScratch, 3);
      if (!okA || !okL) {
        el.hidden = true;
        return;
      }
      const dx = cam[0] - anchorMm[0];
      const dy = cam[1] - anchorMm[1];
      const dz = cam[2] - anchorMm[2];
      const dLen = Math.hypot(dx, dy, dz);
      const backFacing =
        dLen > 1e-12 &&
        (outwardNormal[0] * dx + outwardNormal[1] * dy + outwardNormal[2] * dz) / dLen < BACKFACE_DOT_THRESHOLD;

      items.push({
        kind,
        key,
        anchorX: this.#ptScratch[0]!,
        anchorY: this.#ptScratch[1]!,
        leaderX: this.#ptScratch[3]!,
        leaderY: this.#ptScratch[4]!,
        ndcZ: this.#ptScratch[2]!,
        backFacing,
        el,
      });
    };

    for (const datum of scene.datums) {
      const btn = this.#datumButtons.get(datum.label);
      if (!this.#showDatums) {
        if (btn !== undefined) btn.hidden = true;
        continue;
      }
      pushAnchor('datum', datum.label, datum.anchorPointMm, datum.leaderEndMm, datum.outwardNormal, btn);
    }

    for (const callout of scene.callouts) {
      pushAnchor(
        'callout',
        callout.id,
        callout.anchorPointMm,
        callout.leaderEndMm,
        callout.outwardNormal,
        this.#calloutButtons.get(callout.id),
      );
    }

    // Clamp leaders into visible padding and perform gentle 2-pass screen-space vertical overlap nudge (N <= 16)
    const padX = 56;
    const padY = 24;
    const maxX = Math.max(padX, proj.widthPx - padX);
    const maxY = Math.max(padY, proj.heightPx - padY);
    for (const item of items) {
      item.leaderX = Math.min(maxX, Math.max(padX, item.leaderX));
      item.leaderY = Math.min(maxY, Math.max(padY, item.leaderY));
    }
    if (items.length > 1 && items.length <= 16) {
      for (let pass = 0; pass < 2; pass += 1) {
        for (let i = 0; i < items.length; i += 1) {
          const a = items[i]!;
          for (let j = i + 1; j < items.length; j += 1) {
            const b = items[j]!;
            if (Math.abs(a.leaderX - b.leaderX) < NUDGE_MIN_DX && Math.abs(a.leaderY - b.leaderY) < NUDGE_MIN_DY) {
              const shift = (NUDGE_MIN_DY - Math.abs(a.leaderY - b.leaderY)) * 0.55;
              if (a.leaderY <= b.leaderY) {
                a.leaderY = Math.max(padY, a.leaderY - shift);
                b.leaderY = Math.min(maxY, b.leaderY + shift);
              } else {
                a.leaderY = Math.min(maxY, a.leaderY + shift);
                b.leaderY = Math.max(padY, b.leaderY - shift);
              }
            }
          }
        }
      }
    }

    // Painter's order: farthest first so closer callouts stack above
    items.sort((a, b) => b.ndcZ - a.ndcZ);
    this.#ensureSvgPool(items.length);

    for (let i = 0; i < items.length; i += 1) {
      const item = items[i]!;
      const line = this.#linePool[i]!;
      const dot = this.#dotPool[i]!;
      line.setAttribute('x1', item.anchorX.toFixed(1));
      line.setAttribute('y1', item.anchorY.toFixed(1));
      line.setAttribute('x2', item.leaderX.toFixed(1));
      line.setAttribute('y2', item.leaderY.toFixed(1));
      line.setAttribute('class', `pmi-3d-leader pmi-3d-leader-${item.kind}${item.backFacing ? ' backfacing' : ''}`);
      line.style.display = '';

      dot.setAttribute('cx', item.anchorX.toFixed(1));
      dot.setAttribute('cy', item.anchorY.toFixed(1));
      dot.setAttribute('class', `pmi-3d-anchor pmi-3d-anchor-${item.kind}${item.backFacing ? ' backfacing' : ''}`);
      dot.style.display = '';

      item.el.hidden = false;
      item.el.classList.toggle('backfacing', item.backFacing);
      item.el.style.zIndex = String(i + 1);
      item.el.style.transform = `translate3d(${item.leaderX.toFixed(1)}px, ${item.leaderY.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }
    for (let i = items.length; i < this.#linePool.length; i += 1) {
      this.#linePool[i]!.style.display = 'none';
      this.#dotPool[i]!.style.display = 'none';
    }
  }

  clear(): void {
    this.#scene = null;
    this.#selectedCalloutId = null;
    this.#hideAll();
  }

  dispose(): void {
    this.#disposed = true;
    this.#scene = null;
    this.#calloutButtons.clear();
    this.#datumButtons.clear();
    this.#linePool.length = 0;
    this.#dotPool.length = 0;
    this.svgElement.replaceChildren();
    this.layerElement.replaceChildren();
    this.svgElement.remove();
    this.layerElement.remove();
  }

  #hideAll(): void {
    this.svgElement.setAttribute('hidden', '');
    this.layerElement.hidden = true;
    for (const line of this.#linePool) line.style.display = 'none';
    for (const dot of this.#dotPool) dot.style.display = 'none';
    for (const btn of this.#calloutButtons.values()) btn.hidden = true;
    for (const btn of this.#datumButtons.values()) btn.hidden = true;
  }

  #ensureSvgPool(count: number): void {
    while (this.#linePool.length < count) {
      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('class', 'pmi-3d-leader');
      this.svgElement.append(line);
      this.#linePool.push(line);

      const dot = document.createElementNS(SVG_NS, 'circle');
      dot.setAttribute('r', '3');
      dot.setAttribute('class', 'pmi-3d-anchor');
      this.svgElement.append(dot);
      this.#dotPool.push(dot);
    }
  }

  #syncBadgeNodes(scene: Pmi3DAnnotationScene): void {
    const activeCallouts = new Set<string>();
    for (const callout of scene.callouts) {
      activeCallouts.add(callout.id);
      let btn = this.#calloutButtons.get(callout.id);
      if (btn === undefined) {
        const calloutId = callout.id;
        btn = createEl('button', {
          className: 'pmi-3d-badge pmi-3d-callout-badge',
          testId: `pmi-3d-callout-${calloutId}`,
          attrs: {
            type: 'button',
            'data-pmi-callout-id': calloutId,
            'aria-label': `3D PMI Feature Control Frame ${calloutId}`,
          },
        });
        btn.addEventListener('pointerdown', (e) => e.stopPropagation());
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.setSelectedCallout(calloutId);
          this.#onSelectCallout?.(calloutId);
        });
        this.layerElement.append(btn);
        this.#calloutButtons.set(calloutId, btn);
      }
      btn.textContent = formatPmi3DBadgeLabel(callout, scene.precisionProfile, this.#displayUnit);
      const selected = this.#selectedCalloutId === callout.id;
      btn.classList.toggle('selected', selected);
      btn.dataset['selected'] = selected ? 'true' : 'false';
    }
    for (const [id, btn] of this.#calloutButtons.entries()) {
      if (!activeCallouts.has(id)) {
        btn.remove();
        this.#calloutButtons.delete(id);
      }
    }

    const activeDatums = new Set<string>();
    for (const datum of scene.datums) {
      activeDatums.add(datum.label);
      let btn = this.#datumButtons.get(datum.label);
      if (btn === undefined) {
        const label = datum.label;
        btn = createEl('button', {
          className: 'pmi-3d-badge pmi-3d-datum-badge',
          testId: `pmi-3d-datum-${label}`,
          text: `[${label}]`,
          attrs: {
            type: 'button',
            'data-pmi-datum-label': label,
            'aria-label': `3D PMI Datum ${label}`,
          },
        });
        btn.addEventListener('pointerdown', (e) => e.stopPropagation());
        this.layerElement.append(btn);
        this.#datumButtons.set(label, btn);
      }
    }
    for (const [label, btn] of this.#datumButtons.entries()) {
      if (!activeDatums.has(label)) {
        btn.remove();
        this.#datumButtons.delete(label);
      }
    }
  }
}
