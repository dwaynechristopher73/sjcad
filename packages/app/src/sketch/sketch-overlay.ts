import { formatLength, fromCanonicalMm } from '@sjcad/kernel/precision';
import {
  discretizeSketchSpline2D,
  evaluateResolvedSplinePoint2D,
  evaluateSketchSplinePoint2D,
  getSplinePointIds,
  resolveSplineBasisFromCoords,
  type M4SketchConstraint,
  type M4SketchEntity,
  type SketchSplineEntity,
} from '@sjcad/kernel/sketch-spline-eval';
import type {
  DisplayUnit,
  SketchConstraintId,
  SketchEntityId,
  SketchPointEntity,
  SketchPointId,
  SketchProfileLoop,
  SketchProfileRegion,
  SketchSolveResult,
  Vec2,
} from '@sjcad/kernel';
import type { CadViewport } from '../viewport/viewport.js';
import { createEl } from '../ui/dom.js';
import { displayUnitLabel } from '../ui/state.js';
import { computeAdaptiveGridStepMm } from './sketch-snapping.js';
import {
  isDimensionalConstraint,
  type DimensionalConstraint,
  type SketchSessionController,
  type SketchSessionSnapshot,
} from './sketch-session.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const TWO_PI = Math.PI * 2;

declare global {
  interface Window {
    __sjcadSketchProject?: (
      xMm: number,
      yMm: number,
    ) => { readonly clientX: number; readonly clientY: number } | null;
  }
}

type EntityDofState =
  | 'under_constrained'
  | 'fully_constrained'
  | 'conflicting'
  | 'redundant'
  | 'construction';

interface PooledLineNode {
  readonly kind: 'line';
  readonly group: SVGGElement;
  readonly halo: SVGLineElement;
  readonly stroke: SVGLineElement;
  readonly hit: SVGLineElement;
}

interface PooledCircleNode {
  readonly kind: 'circle';
  readonly group: SVGGElement;
  readonly halo: SVGCircleElement;
  readonly stroke: SVGCircleElement;
  readonly hit: SVGCircleElement;
}

interface PooledArcNode {
  readonly kind: 'arc';
  readonly group: SVGGElement;
  readonly halo: SVGPathElement;
  readonly stroke: SVGPathElement;
  readonly hit: SVGPathElement;
}

interface PooledEllipseNode {
  readonly kind: 'ellipse';
  readonly group: SVGGElement;
  readonly halo: SVGEllipseElement;
  readonly stroke: SVGEllipseElement;
  readonly hit: SVGEllipseElement;
}

interface PooledSplineNode {
  readonly kind: 'spline';
  readonly group: SVGGElement;
  readonly controlPoly: SVGPolylineElement;
  readonly halo: SVGPathElement;
  readonly stroke: SVGPathElement;
  readonly hit: SVGPathElement;
}

type PooledEntityNode =
  | PooledLineNode
  | PooledCircleNode
  | PooledArcNode
  | PooledEllipseNode
  | PooledSplineNode;

interface PooledPointNode {
  readonly group: SVGGElement;
  readonly hit: SVGCircleElement;
  readonly halo: SVGCircleElement;
  readonly dot: SVGCircleElement;
}

interface PooledConstraintNode {
  readonly group: SVGGElement;
  readonly bg: SVGRectElement;
  readonly text: SVGTextElement;
}

interface PooledDimensionLeaderNode {
  readonly group: SVGGElement;
  readonly line: SVGLineElement;
  readonly extA: SVGLineElement;
  readonly extB: SVGLineElement;
}

function createSvgEl<K extends keyof SVGElementTagNameMap>(tag: K): SVGElementTagNameMap[K] {
  return document.createElementNS(SVG_NS, tag);
}

function mod2Pi(angle: number): number {
  let a = angle % TWO_PI;
  if (a < 0) a += TWO_PI;
  return a;
}

function constraintGlyphText(kind: M4SketchConstraint['kind']): string {
  switch (kind) {
    case 'horizontal':
      return 'H';
    case 'vertical':
      return 'V';
    case 'perpendicular':
      return '⊥';
    case 'parallel':
      return '∥';
    case 'tangent':
      return 'T';
    case 'equal':
      return '=';
    case 'concentric':
      return '◎';
    case 'midpoint':
      return 'M';
    case 'fix':
      return 'F';
    case 'coincident':
      return '●';
    case 'pointOnLine':
    case 'pointOnCircle':
      return '×';
    case 'distance':
    case 'horizontalDistance':
    case 'verticalDistance':
      return 'D';
    case 'radius':
      return 'R';
    case 'diameter':
      return 'Ø';
    case 'angle':
      return '∠';
    case 'symmetric':
      return '⇄';
    case 'collinear':
      return '═';
    case 'g2':
      return 'G2';
  }
}

function strokeColorForState(state: EntityDofState): string {
  switch (state) {
    case 'fully_constrained':
      return '#34d399';
    case 'under_constrained':
      return '#38bdf8';
    case 'conflicting':
      return '#f87171';
    case 'redundant':
      return '#fbbf24';
    case 'construction':
      return '#94a3b8';
  }
}

function constraintColorForState(state: 'active' | 'redundant' | 'conflicting' | 'driven'): string {
  switch (state) {
    case 'conflicting':
      return '#f87171';
    case 'redundant':
      return '#fbbf24';
    case 'driven':
      return '#94a3b8';
    case 'active':
      return '#38bdf8';
  }
}

function constraintReferencedEntities(c: M4SketchConstraint): readonly SketchEntityId[] {
  switch (c.kind) {
    case 'coincident':
      return [c.pointAId, c.pointBId];
    case 'fix':
      return [c.pointId];
    case 'horizontal':
    case 'vertical': {
      const ids: SketchEntityId[] = [];
      if (c.entityId !== undefined) ids.push(c.entityId);
      if (c.pointAId !== undefined) ids.push(c.pointAId);
      if (c.pointBId !== undefined) ids.push(c.pointBId);
      return ids;
    }
    case 'parallel':
    case 'perpendicular':
    case 'angle':
    case 'collinear':
      return [c.lineAId, c.lineBId];
    case 'tangent':
    case 'equal':
    case 'concentric':
    case 'g2':
      return [c.entityAId, c.entityBId];
    case 'midpoint':
    case 'pointOnLine':
      return [c.pointId, c.lineId];
    case 'pointOnCircle':
      return [c.pointId, c.circleOrArcId];
    case 'distance':
      return [c.pointAId, c.targetId];
    case 'horizontalDistance':
    case 'verticalDistance':
      return [c.pointAId, c.pointBId];
    case 'radius':
    case 'diameter':
      return [c.entityId];
    case 'symmetric':
      return [c.pointAId, c.pointBId, c.mirrorLineId];
  }
}

/**
 * Pooled, zero-allocation HTML/SVG 2D Sketcher overlay mounted above the WebGL viewport canvas.
 * Mutates pooled SVG attributes/classes/datasets in place during 60 FPS drag/pan/zoom.
 */
export class SketchOverlayLayer {
  readonly svgElement: SVGSVGElement;
  readonly dimensionLayerElement: HTMLDivElement;
  readonly dofBadgeElement: HTMLDivElement;
  readonly cursorReadoutElement: HTMLDivElement;
  readonly statusToastElement: HTMLDivElement;

  readonly #viewport: CadViewport;
  readonly #session: SketchSessionController;

  readonly #gridGroup: SVGGElement;
  readonly #originAxisX: SVGLineElement;
  readonly #originAxisY: SVGLineElement;
  readonly #originDot: SVGCircleElement;
  readonly #profilesGroup: SVGGElement;
  readonly #guidesGroup: SVGGElement;
  readonly #guideAlignLine: SVGLineElement;
  readonly #rubberLine: SVGLineElement;
  readonly #rubberRect: SVGRectElement;
  readonly #rubberCircle: SVGCircleElement;
  readonly #rubberArc: SVGPathElement;
  readonly #rubberEllipse: SVGEllipseElement;
  readonly #rubberPolygon: SVGPolygonElement;
  readonly #rubberSplineCurve: SVGPathElement;
  readonly #rubberSplinePoly: SVGPolylineElement;
  readonly #entitiesGroup: SVGGElement;
  readonly #pointsGroup: SVGGElement;
  readonly #constraintsGroup: SVGGElement;
  readonly #dimensionsGroup: SVGGElement;
  readonly #snapIndicatorGroup: SVGGElement;
  readonly #snapMarkerCircle: SVGCircleElement;
  readonly #snapMarkerLabel: SVGTextElement;

  // Reusable inline dimension popover editor
  readonly #dimPopoverForm: HTMLFormElement;
  readonly #dimPopoverInput: HTMLInputElement;
  readonly #dimPopoverUnit: HTMLSpanElement;
  readonly #dimPopoverDrivingBtn: HTMLButtonElement;
  #openPopoverDimId: SketchConstraintId | null = null;

  // Element pools (zero per-frame DOM node recreation)
  readonly #gridLinePool: SVGLineElement[] = [];
  readonly #profilePool = new Map<string, SVGPathElement>();
  readonly #entityPool = new Map<SketchEntityId, PooledEntityNode>();
  readonly #pointPool = new Map<SketchPointId, PooledPointNode>();
  readonly #constraintPool = new Map<SketchConstraintId, PooledConstraintNode>();
  readonly #dimLeaderPool = new Map<SketchConstraintId, PooledDimensionLeaderNode>();
  readonly #dimLabelPool = new Map<SketchConstraintId, HTMLButtonElement>();

  readonly #onPointerDown: (event: PointerEvent) => void;
  readonly #onPointerMove: (event: PointerEvent) => void;
  readonly #onPointerUp: (event: PointerEvent) => void;
  readonly #onWheel: (event: WheelEvent) => void;
  readonly #onContextMenu: (event: MouseEvent) => void;
  readonly #onDblClick: (event: MouseEvent) => void;

  #panningPointerId: number | null = null;
  #lastPanClientX = 0;
  #lastPanClientY = 0;
  #latestSnapshot: SketchSessionSnapshot;
  #displayUnit: DisplayUnit = 'mm';

  constructor(viewport: CadViewport, session: SketchSessionController) {
    this.#viewport = viewport;
    this.#session = session;
    this.#latestSnapshot = session.getSnapshot();

    this.svgElement = createSvgEl('svg');
    this.svgElement.classList.add('sketch-overlay-svg');
    this.svgElement.dataset['testid'] = 'sketch-overlay';
    this.svgElement.dataset['active'] = 'false';

    this.#gridGroup = createSvgEl('g');
    this.#gridGroup.setAttribute('class', 'sketch-grid-layer');

    this.#originAxisX = createSvgEl('line');
    this.#originAxisX.setAttribute('class', 'sketch-origin-axis-x');
    this.#originAxisY = createSvgEl('line');
    this.#originAxisY.setAttribute('class', 'sketch-origin-axis-y');
    this.#originDot = createSvgEl('circle');
    this.#originDot.setAttribute('class', 'sketch-origin-dot');
    this.#originDot.setAttribute('r', '4');

    this.#profilesGroup = createSvgEl('g');
    this.#profilesGroup.setAttribute('class', 'sketch-profiles-layer');

    this.#guidesGroup = createSvgEl('g');
    this.#guidesGroup.setAttribute('class', 'sketch-guides-layer');

    this.#guideAlignLine = createSvgEl('line');
    this.#guideAlignLine.setAttribute('class', 'sketch-align-guide');
    this.#guideAlignLine.style.display = 'none';

    this.#rubberLine = createSvgEl('line');
    this.#rubberLine.setAttribute('class', 'sketch-rubberband');
    this.#rubberLine.style.display = 'none';

    this.#rubberRect = createSvgEl('rect');
    this.#rubberRect.setAttribute('class', 'sketch-rubberband');
    this.#rubberRect.style.display = 'none';

    this.#rubberCircle = createSvgEl('circle');
    this.#rubberCircle.setAttribute('class', 'sketch-rubberband');
    this.#rubberCircle.style.display = 'none';

    this.#rubberArc = createSvgEl('path');
    this.#rubberArc.setAttribute('class', 'sketch-rubberband');
    this.#rubberArc.style.display = 'none';

    this.#rubberEllipse = createSvgEl('ellipse');
    this.#rubberEllipse.setAttribute('class', 'sketch-rubberband');
    this.#rubberEllipse.style.display = 'none';

    this.#rubberPolygon = createSvgEl('polygon');
    this.#rubberPolygon.setAttribute('class', 'sketch-rubberband');
    this.#rubberPolygon.style.display = 'none';

    this.#rubberSplinePoly = createSvgEl('polyline');
    this.#rubberSplinePoly.setAttribute('class', 'sketch-spline-control-poly');
    this.#rubberSplinePoly.setAttribute('fill', 'none');
    this.#rubberSplinePoly.setAttribute('stroke-dasharray', '4 3');
    this.#rubberSplinePoly.style.display = 'none';

    this.#rubberSplineCurve = createSvgEl('path');
    this.#rubberSplineCurve.setAttribute('class', 'sketch-rubberband');
    this.#rubberSplineCurve.style.display = 'none';

    this.#guidesGroup.append(
      this.#guideAlignLine,
      this.#rubberLine,
      this.#rubberRect,
      this.#rubberCircle,
      this.#rubberArc,
      this.#rubberEllipse,
      this.#rubberPolygon,
      this.#rubberSplinePoly,
      this.#rubberSplineCurve,
    );

    this.#entitiesGroup = createSvgEl('g');
    this.#entitiesGroup.setAttribute('class', 'sketch-entities-layer');

    this.#pointsGroup = createSvgEl('g');
    this.#pointsGroup.setAttribute('class', 'sketch-points-layer');

    this.#constraintsGroup = createSvgEl('g');
    this.#constraintsGroup.setAttribute('class', 'sketch-constraints-layer');

    this.#dimensionsGroup = createSvgEl('g');
    this.#dimensionsGroup.setAttribute('class', 'sketch-dimensions-layer');

    this.#snapIndicatorGroup = createSvgEl('g');
    this.#snapIndicatorGroup.setAttribute('class', 'sketch-snap-indicator');
    this.#snapIndicatorGroup.dataset['testid'] = 'sketch-snap-indicator';
    this.#snapIndicatorGroup.dataset['snapKind'] = 'none';
    this.#snapIndicatorGroup.style.display = 'none';

    this.#snapMarkerCircle = createSvgEl('circle');
    this.#snapMarkerCircle.setAttribute('class', 'sketch-snap-ring');
    this.#snapMarkerCircle.setAttribute('r', '7');

    this.#snapMarkerLabel = createSvgEl('text');
    this.#snapMarkerLabel.setAttribute('class', 'sketch-snap-label');
    this.#snapMarkerLabel.setAttribute('x', '10');
    this.#snapMarkerLabel.setAttribute('y', '-8');

    this.#snapIndicatorGroup.append(this.#snapMarkerCircle, this.#snapMarkerLabel);

    this.svgElement.append(
      this.#gridGroup,
      this.#originAxisX,
      this.#originAxisY,
      this.#originDot,
      this.#profilesGroup,
      this.#guidesGroup,
      this.#entitiesGroup,
      this.#pointsGroup,
      this.#constraintsGroup,
      this.#dimensionsGroup,
      this.#snapIndicatorGroup,
    );

    // Sibling HTML layer for interactive dimension badges & inline popover input
    this.dimensionLayerElement = createEl('div', {
      className: 'sketch-dimension-layer',
      testId: 'sketch-dimension-layer',
    });
    this.dimensionLayerElement.hidden = true;

    this.#dimPopoverInput = createEl('input', {
      className: 'sketch-dim-input',
      testId: 'sketch-dim-input',
      attrs: {
        type: 'number',
        step: 'any',
        inputmode: 'decimal',
        'aria-label': 'Dimension value',
      },
    });
    this.#dimPopoverInput.addEventListener('input', () => {
      delete this.#dimPopoverInput.dataset['invalid'];
    });
    this.#dimPopoverInput.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        this.#session.cancelEditDimension();
      }
    });

    this.#dimPopoverUnit = createEl('span', { className: 'sketch-dim-unit', text: 'mm' });

    this.#dimPopoverDrivingBtn = createEl('button', {
      className: 'sketch-dim-mode-btn',
      text: 'Driving',
      title: 'Toggle Driving vs Reference (Driven) dimension',
      testId: 'sketch-dim-driving-toggle',
      attrs: { type: 'button' },
    });
    this.#dimPopoverDrivingBtn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (this.#openPopoverDimId !== null) {
        this.#session.toggleDimensionDriving(this.#openPopoverDimId);
      }
    });

    const okBtn = createEl('button', {
      className: 'sketch-dim-ok-btn',
      text: 'OK',
      title: 'Apply dimension (Enter)',
      attrs: { type: 'submit' },
    });

    this.#dimPopoverForm = createEl(
      'form',
      { className: 'sketch-dim-popover', testId: 'sketch-dim-popover' },
      this.#dimPopoverInput,
      this.#dimPopoverUnit,
      this.#dimPopoverDrivingBtn,
      okBtn,
    );
    this.#dimPopoverForm.hidden = true;
    this.#dimPopoverForm.addEventListener('pointerdown', (event) => {
      event.stopPropagation();
    });
    this.#dimPopoverForm.addEventListener('submit', (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (this.#openPopoverDimId === null) {
        return;
      }
      const parsed = Number(this.#dimPopoverInput.value.trim());
      const ok = this.#session.commitDimensionValue(this.#openPopoverDimId, parsed);
      if (!ok) {
        this.#dimPopoverInput.dataset['invalid'] = 'true';
        this.#dimPopoverInput.focus();
      }
    });

    this.dimensionLayerElement.append(this.#dimPopoverForm);

    // Floating DOF Status Pill
    this.dofBadgeElement = createEl('div', {
      className: 'sketch-dof-badge',
      testId: 'sketch-dof-badge',
      text: 'Sketch Ready · 0 DOF',
      dataset: {
        status: 'fully_constrained',
        dof: '0',
        entityCount: '0',
        constraintCount: '0',
        profileCount: '0',
      },
    });
    this.dofBadgeElement.hidden = true;

    // Live cursor coordinate readout in active DisplayUnit
    this.cursorReadoutElement = createEl('div', {
      className: 'sketch-cursor-readout',
      testId: 'sketch-cursor-coords',
      text: 'X: 0.000 mm  Y: 0.000 mm',
    });
    this.cursorReadoutElement.hidden = true;

    // Non-crashing sketch operation diagnostic / warning toast (hidden unless statusMessage != null)
    this.statusToastElement = createEl('div', {
      className: 'sketch-status-toast',
      testId: 'sketch-status-toast',
      attrs: { role: 'status' },
    });
    this.statusToastElement.hidden = true;

    // Pointer & wheel interaction handlers
    this.#onPointerDown = (event: PointerEvent) => {
      if (!this.#latestSnapshot.active) {
        return;
      }
      if (event.button === 1 || event.button === 2) {
        event.preventDefault();
        this.#panningPointerId = event.pointerId;
        this.#lastPanClientX = event.clientX;
        this.#lastPanClientY = event.clientY;
        try {
          this.svgElement.setPointerCapture(event.pointerId);
        } catch {
          // Ignore capture errors in synthetic test environments.
        }
        return;
      }
      if (event.button !== 0) {
        return;
      }
      const coords = this.#viewport.screenToSketch(event.clientX, event.clientY);
      if (coords === null) {
        return;
      }
      const hit = this.#extractHitFromTarget(event.target);
      this.#session.handlePointerDown(
        coords.u,
        coords.v,
        this.#viewport.getMmPerPx(),
        { shiftKey: event.shiftKey, altKey: event.altKey },
        hit,
      );
    };

    this.#onPointerMove = (event: PointerEvent) => {
      if (!this.#latestSnapshot.active) {
        return;
      }
      if (this.#panningPointerId === event.pointerId) {
        const dx = event.clientX - this.#lastPanClientX;
        const dy = event.clientY - this.#lastPanClientY;
        this.#lastPanClientX = event.clientX;
        this.#lastPanClientY = event.clientY;
        this.#viewport.panSketchByScreenDelta(dx, dy);
        return;
      }
      const coords = this.#viewport.screenToSketch(event.clientX, event.clientY);
      if (coords === null) {
        return;
      }
      this.#session.handlePointerMove(
        coords.u,
        coords.v,
        this.#viewport.getMmPerPx(),
        event.altKey,
      );
    };

    this.#onPointerUp = (event: PointerEvent) => {
      if (this.#panningPointerId === event.pointerId) {
        this.#panningPointerId = null;
        try {
          this.svgElement.releasePointerCapture(event.pointerId);
        } catch {
          // Ignore capture errors.
        }
        return;
      }
      if (!this.#latestSnapshot.active || event.button !== 0) {
        return;
      }
      this.#session.handlePointerUp();
    };

    this.#onWheel = (event: WheelEvent) => {
      if (!this.#latestSnapshot.active) {
        return;
      }
      event.preventDefault();
      this.#viewport.zoomSketchAtClientPoint(event.clientX, event.clientY, event.deltaY);
    };

    this.#onContextMenu = (event: MouseEvent) => {
      if (this.#latestSnapshot.active) {
        event.preventDefault();
      }
    };

    this.#onDblClick = (event: MouseEvent) => {
      if (!this.#latestSnapshot.active) {
        return;
      }
      if (this.#session.commitActiveSpline()) {
        event.preventDefault();
      }
    };

    this.svgElement.addEventListener('pointerdown', this.#onPointerDown);
    this.svgElement.addEventListener('dblclick', this.#onDblClick);
    window.addEventListener('pointermove', this.#onPointerMove);
    window.addEventListener('pointerup', this.#onPointerUp);
    this.svgElement.addEventListener('wheel', this.#onWheel, { passive: false });
    this.svgElement.addEventListener('contextmenu', this.#onContextMenu);
  }

  #extractHitFromTarget(target: EventTarget | null): {
    readonly pointId: SketchPointId | null;
    readonly entityId: SketchEntityId | null;
    readonly constraintId: SketchConstraintId | null;
  } {
    let el = target instanceof Element ? target : null;
    while (el !== null && el !== this.svgElement) {
      const pointId = el.getAttribute('data-point-id');
      if (pointId !== null) {
        return { pointId, entityId: null, constraintId: null };
      }
      const constraintId = el.getAttribute('data-constraint-id');
      if (constraintId !== null) {
        return { pointId: null, entityId: null, constraintId };
      }
      const entityId = el.getAttribute('data-entity-id');
      if (entityId !== null) {
        return { pointId: null, entityId, constraintId: null };
      }
      el = el.parentElement;
    }
    return { pointId: null, entityId: null, constraintId: null };
  }

  setDisplayUnit(unit: DisplayUnit): void {
    this.#displayUnit = unit;
    if (this.#latestSnapshot.active) {
      this.render(this.#latestSnapshot);
    }
  }

  refreshProjection(): void {
    if (this.#latestSnapshot.active) {
      this.render(this.#latestSnapshot);
    }
  }

  render(snapshot: SketchSessionSnapshot): void {
    this.#latestSnapshot = snapshot;

    if (!snapshot.active || snapshot.frame === null) {
      this.svgElement.dataset['active'] = 'false';
      this.svgElement.classList.remove('active');
      this.dimensionLayerElement.hidden = true;
      this.#dimPopoverForm.hidden = true;
      this.#openPopoverDimId = null;
      this.dofBadgeElement.hidden = true;
      this.cursorReadoutElement.hidden = true;
      this.statusToastElement.hidden = true;
      delete window.__sjcadSketchProject;
      return;
    }

    // Install strictly read-only Playwright projection hook while sketch is active
    window.__sjcadSketchProject = (xMm: number, yMm: number) => {
      const projected = this.#viewport.projectSketchToScreen(xMm, yMm);
      if (projected === null) {
        return null;
      }
      return { clientX: projected.clientX, clientY: projected.clientY };
    };

    const rect = this.#viewport.getViewportRect();
    const width = Math.max(rect.width, 1);
    const height = Math.max(rect.height, 1);
    const mmPerPx = this.#viewport.getMmPerPx();
    const screenDet = this.#viewport.getSketchScreenBasisDet();

    this.svgElement.dataset['active'] = 'true';
    this.svgElement.dataset['planeOrigin'] = snapshot.frame.origin.map((v) => v.toFixed(3)).join(',');
    this.svgElement.dataset['mmPerPx'] = mmPerPx.toFixed(6);
    this.svgElement.dataset['tool'] = snapshot.activeTool;
    this.svgElement.setAttribute('viewBox', `0 0 ${width.toFixed(1)} ${height.toFixed(1)}`);
    this.svgElement.classList.add('active');
    this.dimensionLayerElement.hidden = false;
    this.dofBadgeElement.hidden = false;
    this.cursorReadoutElement.hidden = false;

    this.#renderGridAndOrigin(rect, mmPerPx);
    this.#renderProfiles(snapshot.profiles, screenDet, mmPerPx);
    this.#renderEntitiesAndPoints(snapshot, screenDet, mmPerPx);
    this.#renderConstraints(snapshot);
    this.#renderDimensions(snapshot);
    this.#renderRubberBandAndSnap(snapshot, screenDet, mmPerPx);
    this.#renderDofBadge(snapshot);
    this.#renderCursorReadout(snapshot);
    this.#renderStatusToast(snapshot);
  }

  #getOrCreateGridLine(index: number): SVGLineElement {
    const existing = this.#gridLinePool[index];
    if (existing !== undefined) {
      existing.style.display = '';
      return existing;
    }
    const line = createSvgEl('line');
    this.#gridLinePool.push(line);
    this.#gridGroup.append(line);
    return line;
  }

  #renderGridAndOrigin(rect: DOMRect, mmPerPx: number): void {
    const { minorStepMm, majorStepMm } = computeAdaptiveGridStepMm(mmPerPx, this.#displayUnit);
    const corners = [
      this.#viewport.screenToSketch(rect.left, rect.top),
      this.#viewport.screenToSketch(rect.right, rect.top),
      this.#viewport.screenToSketch(rect.left, rect.bottom),
      this.#viewport.screenToSketch(rect.right, rect.bottom),
    ];

    let minU = Number.POSITIVE_INFINITY;
    let maxU = Number.NEGATIVE_INFINITY;
    let minV = Number.POSITIVE_INFINITY;
    let maxV = Number.NEGATIVE_INFINITY;
    for (const c of corners) {
      if (c === null) continue;
      if (c.u < minU) minU = c.u;
      if (c.u > maxU) maxU = c.u;
      if (c.v < minV) minV = c.v;
      if (c.v > maxV) maxV = c.v;
    }

    let lineIdx = 0;
    const maxLines = 160;
    if (Number.isFinite(minU) && Number.isFinite(maxU) && Number.isFinite(minV) && Number.isFinite(maxV)) {
      const startU = Math.floor(minU / minorStepMm) * minorStepMm;
      const endU = Math.ceil(maxU / minorStepMm) * minorStepMm;
      const startV = Math.floor(minV / minorStepMm) * minorStepMm;
      const endV = Math.ceil(maxV / minorStepMm) * minorStepMm;

      for (let u = startU; u <= endU + minorStepMm * 0.25 && lineIdx < maxLines; u += minorStepMm) {
        if (Math.abs(u) < minorStepMm * 1e-3) continue;
        const a = this.#viewport.projectSketchToScreen(u, minV);
        const b = this.#viewport.projectSketchToScreen(u, maxV);
        if (a === null || b === null) continue;
        const line = this.#getOrCreateGridLine(lineIdx++);
        const isMajor = Math.abs(Math.round(u / majorStepMm) * majorStepMm - u) < minorStepMm * 1e-3;
        line.setAttribute('class', isMajor ? 'sketch-grid-major' : 'sketch-grid-minor');
        line.setAttribute('x1', a.x.toFixed(1));
        line.setAttribute('y1', a.y.toFixed(1));
        line.setAttribute('x2', b.x.toFixed(1));
        line.setAttribute('y2', b.y.toFixed(1));
      }

      for (let v = startV; v <= endV + minorStepMm * 0.25 && lineIdx < maxLines; v += minorStepMm) {
        if (Math.abs(v) < minorStepMm * 1e-3) continue;
        const a = this.#viewport.projectSketchToScreen(minU, v);
        const b = this.#viewport.projectSketchToScreen(maxU, v);
        if (a === null || b === null) continue;
        const line = this.#getOrCreateGridLine(lineIdx++);
        const isMajor = Math.abs(Math.round(v / majorStepMm) * majorStepMm - v) < minorStepMm * 1e-3;
        line.setAttribute('class', isMajor ? 'sketch-grid-major' : 'sketch-grid-minor');
        line.setAttribute('x1', a.x.toFixed(1));
        line.setAttribute('y1', a.y.toFixed(1));
        line.setAttribute('x2', b.x.toFixed(1));
        line.setAttribute('y2', b.y.toFixed(1));
      }
    }

    for (let i = lineIdx; i < this.#gridLinePool.length; i++) {
      this.#gridLinePool[i]!.style.display = 'none';
    }

    // Sketch Origin crosshair axes
    const o = this.#viewport.projectSketchToScreen(0, 0);
    const xPos = this.#viewport.projectSketchToScreen(Number.isFinite(maxU) ? maxU : 100, 0);
    const xNeg = this.#viewport.projectSketchToScreen(Number.isFinite(minU) ? minU : -100, 0);
    const yPos = this.#viewport.projectSketchToScreen(0, Number.isFinite(maxV) ? maxV : 100);
    const yNeg = this.#viewport.projectSketchToScreen(0, Number.isFinite(minV) ? minV : -100);

    if (o !== null && xPos !== null && xNeg !== null && yPos !== null && yNeg !== null) {
      this.#originAxisX.setAttribute('x1', xNeg.x.toFixed(1));
      this.#originAxisX.setAttribute('y1', xNeg.y.toFixed(1));
      this.#originAxisX.setAttribute('x2', xPos.x.toFixed(1));
      this.#originAxisX.setAttribute('y2', xPos.y.toFixed(1));

      this.#originAxisY.setAttribute('x1', yNeg.x.toFixed(1));
      this.#originAxisY.setAttribute('y1', yNeg.y.toFixed(1));
      this.#originAxisY.setAttribute('x2', yPos.x.toFixed(1));
      this.#originAxisY.setAttribute('y2', yPos.y.toFixed(1));

      this.#originDot.setAttribute('cx', o.x.toFixed(1));
      this.#originDot.setAttribute('cy', o.y.toFixed(1));
    }
  }

  #buildLoopPathD(loop: SketchProfileLoop, screenDet: number, mmPerPx: number): string {
    const parts: string[] = [];
    let started = false;

    for (const seg of loop.segments) {
      if (seg.kind === 'circle') {
        const c = this.#viewport.projectSketchToScreen(seg.center[0], seg.center[1]);
        if (c === null) continue;
        const rPx = seg.radius / Math.max(mmPerPx, 1e-9);
        const sweep = screenDet < 0 ? (seg.ccw ? 0 : 1) : (seg.ccw ? 1 : 0);
        parts.push(
          `M ${(c.x - rPx).toFixed(2)} ${c.y.toFixed(2)} ` +
            `A ${rPx.toFixed(2)} ${rPx.toFixed(2)} 0 1 ${String(sweep)} ${(c.x + rPx).toFixed(2)} ${c.y.toFixed(2)} ` +
            `A ${rPx.toFixed(2)} ${rPx.toFixed(2)} 0 1 ${String(sweep)} ${(c.x - rPx).toFixed(2)} ${c.y.toFixed(2)} Z`,
        );
        started = false;
        continue;
      }

      const s = this.#viewport.projectSketchToScreen(seg.start[0], seg.start[1]);
      const e = this.#viewport.projectSketchToScreen(seg.end[0], seg.end[1]);
      if (s === null || e === null) continue;

      if (!started) {
        parts.push(`M ${s.x.toFixed(2)} ${s.y.toFixed(2)}`);
        started = true;
      }

      if (seg.kind === 'line') {
        parts.push(`L ${e.x.toFixed(2)} ${e.y.toFixed(2)}`);
      } else {
        const rPx = seg.radius / Math.max(mmPerPx, 1e-9);
        const largeArc = Math.abs(seg.sweepAngle) > Math.PI ? 1 : 0;
        const ccw = seg.sweepAngle >= 0;
        const sweep = screenDet < 0 ? (ccw ? 0 : 1) : (ccw ? 1 : 0);
        parts.push(
          `A ${rPx.toFixed(2)} ${rPx.toFixed(2)} 0 ${String(largeArc)} ${String(sweep)} ${e.x.toFixed(2)} ${e.y.toFixed(2)}`,
        );
      }
    }

    if (started) {
      parts.push('Z');
    }
    return parts.join(' ');
  }

  #renderProfiles(
    profiles: readonly SketchProfileRegion[],
    screenDet: number,
    mmPerPx: number,
  ): void {
    const activeIds = new Set<string>();
    for (const region of profiles) {
      activeIds.add(region.id);
      let path = this.#profilePool.get(region.id);
      if (path === undefined) {
        path = createSvgEl('path');
        path.setAttribute('class', 'sketch-profile-fill');
        path.setAttribute('fill-rule', 'evenodd');
        path.dataset['testid'] = `sketch-profile-${region.id}`;
        this.#profilePool.set(region.id, path);
        this.#profilesGroup.append(path);
      }
      const dParts = [this.#buildLoopPathD(region.outerLoop, screenDet, mmPerPx)];
      for (const hole of region.holeLoops) {
        dParts.push(this.#buildLoopPathD(hole, screenDet, mmPerPx));
      }
      path.setAttribute('d', dParts.join(' '));
      path.dataset['areaMm2'] = region.area.toFixed(4);
      path.dataset['holeCount'] = String(region.holeLoops.length);
      path.dataset['selected'] = 'false';
    }

    for (const [id, path] of this.#profilePool.entries()) {
      if (!activeIds.has(id)) {
        path.remove();
        this.#profilePool.delete(id);
      }
    }
  }

  #computeEntityDofState(
    entity: M4SketchEntity,
    solveResult: SketchSolveResult<M4SketchEntity> | null,
    conflictingEntities: ReadonlySet<SketchEntityId>,
    redundantEntities: ReadonlySet<SketchEntityId>,
    underPoints: ReadonlySet<SketchPointId>,
  ): EntityDofState {
    if (entity.construction) {
      return 'construction';
    }
    if (conflictingEntities.has(entity.id)) {
      return 'conflicting';
    }
    if (redundantEntities.has(entity.id)) {
      return 'redundant';
    }
    if (solveResult === null) {
      return 'under_constrained';
    }
    if (solveResult.status === 'over_constrained_conflicting' || solveResult.status === 'failed_to_converge') {
      if (conflictingEntities.size === 0) {
        return 'conflicting';
      }
    }
    switch (entity.kind) {
      case 'point':
        return underPoints.has(entity.id) ? 'under_constrained' : 'fully_constrained';
      case 'line':
        return underPoints.has(entity.startPointId) || underPoints.has(entity.endPointId)
          ? 'under_constrained'
          : 'fully_constrained';
      case 'circle':
      case 'ellipse':
        return underPoints.has(entity.centerPointId) || solveResult.dof > 0
          ? 'under_constrained'
          : 'fully_constrained';
      case 'arc':
        return underPoints.has(entity.centerPointId) ||
          underPoints.has(entity.startPointId) ||
          underPoints.has(entity.endPointId) ||
          solveResult.dof > 0
          ? 'under_constrained'
          : 'fully_constrained';
      case 'spline':
        return getSplinePointIds(entity).some((pid) => underPoints.has(pid))
          ? 'under_constrained'
          : 'fully_constrained';
    }
  }

  #getOrCreateEntityNode(
    entity: Exclude<M4SketchEntity, SketchPointEntity>,
  ): PooledEntityNode {
    const existing = this.#entityPool.get(entity.id);
    if (existing !== undefined && existing.kind === entity.kind) {
      return existing;
    }
    if (existing !== undefined) {
      existing.group.remove();
      this.#entityPool.delete(entity.id);
    }

    const group = createSvgEl('g');
    group.setAttribute('class', 'sketch-entity-group');
    group.dataset['testid'] = `sketch-entity-${entity.id}`;
    group.dataset['entityId'] = entity.id;
    group.dataset['kind'] = entity.kind;

    if (entity.kind === 'line') {
      const halo = createSvgEl('line');
      halo.setAttribute('class', 'sketch-selection-halo');
      const stroke = createSvgEl('line');
      stroke.setAttribute('class', 'sketch-entity-stroke');
      const hit = createSvgEl('line');
      hit.setAttribute('class', 'sketch-entity-hit');
      group.append(halo, stroke, hit);
      this.#entitiesGroup.append(group);
      const node: PooledLineNode = { kind: 'line', group, halo, stroke, hit };
      this.#entityPool.set(entity.id, node);
      return node;
    }

    if (entity.kind === 'circle') {
      const halo = createSvgEl('circle');
      halo.setAttribute('class', 'sketch-selection-halo');
      const stroke = createSvgEl('circle');
      stroke.setAttribute('class', 'sketch-entity-stroke');
      const hit = createSvgEl('circle');
      hit.setAttribute('class', 'sketch-entity-hit');
      group.append(halo, stroke, hit);
      this.#entitiesGroup.append(group);
      const node: PooledCircleNode = { kind: 'circle', group, halo, stroke, hit };
      this.#entityPool.set(entity.id, node);
      return node;
    }

    if (entity.kind === 'ellipse') {
      const halo = createSvgEl('ellipse');
      halo.setAttribute('class', 'sketch-selection-halo');
      const stroke = createSvgEl('ellipse');
      stroke.setAttribute('class', 'sketch-entity-stroke');
      const hit = createSvgEl('ellipse');
      hit.setAttribute('class', 'sketch-entity-hit');
      group.append(halo, stroke, hit);
      this.#entitiesGroup.append(group);
      const node: PooledEllipseNode = { kind: 'ellipse', group, halo, stroke, hit };
      this.#entityPool.set(entity.id, node);
      return node;
    }

    if (entity.kind === 'spline') {
      const controlPoly = createSvgEl('polyline');
      controlPoly.setAttribute('class', 'sketch-spline-control-poly');
      controlPoly.setAttribute('fill', 'none');
      controlPoly.setAttribute('stroke-dasharray', '4 3');
      const halo = createSvgEl('path');
      halo.setAttribute('class', 'sketch-selection-halo');
      const stroke = createSvgEl('path');
      stroke.setAttribute('class', 'sketch-entity-stroke');
      const hit = createSvgEl('path');
      hit.setAttribute('class', 'sketch-entity-hit');
      group.append(controlPoly, halo, stroke, hit);
      this.#entitiesGroup.append(group);
      const node: PooledSplineNode = { kind: 'spline', group, controlPoly, halo, stroke, hit };
      this.#entityPool.set(entity.id, node);
      return node;
    }

    const halo = createSvgEl('path');
    halo.setAttribute('class', 'sketch-selection-halo');
    const stroke = createSvgEl('path');
    stroke.setAttribute('class', 'sketch-entity-stroke');
    const hit = createSvgEl('path');
    hit.setAttribute('class', 'sketch-entity-hit');
    group.append(halo, stroke, hit);
    this.#entitiesGroup.append(group);
    const node: PooledArcNode = { kind: 'arc', group, halo, stroke, hit };
    this.#entityPool.set(entity.id, node);
    return node;
  }

  #getOrCreatePointNode(id: SketchPointId): PooledPointNode {
    const existing = this.#pointPool.get(id);
    if (existing !== undefined) {
      return existing;
    }
    const group = createSvgEl('g');
    group.setAttribute('class', 'sketch-point-group');
    group.dataset['testid'] = `sketch-point-${id}`;
    group.dataset['pointId'] = id;

    const hit = createSvgEl('circle');
    hit.setAttribute('class', 'sketch-point-hit');
    hit.setAttribute('r', '10');

    const halo = createSvgEl('circle');
    halo.setAttribute('class', 'sketch-point-halo');
    halo.setAttribute('r', '7');

    const dot = createSvgEl('circle');
    dot.setAttribute('class', 'sketch-point-dot');
    dot.setAttribute('r', '3.5');

    group.append(hit, halo, dot);
    this.#pointsGroup.append(group);
    const node: PooledPointNode = { group, hit, halo, dot };
    this.#pointPool.set(id, node);
    return node;
  }

  #renderEntitiesAndPoints(
    snapshot: SketchSessionSnapshot,
    screenDet: number,
    mmPerPx: number,
  ): void {
    const pointsById = new Map<SketchPointId, SketchPointEntity>();
    for (const e of snapshot.entities) {
      if (e.kind === 'point') {
        pointsById.set(e.id, e);
      }
    }

    const solve = snapshot.solveResult;
    const underPoints = new Set<SketchPointId>(solve?.underConstrainedPointIds ?? []);
    const conflictingConstraints = new Set<SketchConstraintId>(solve?.conflictingConstraintIds ?? []);
    const redundantConstraints = new Set<SketchConstraintId>(solve?.redundantConstraintIds ?? []);

    const conflictingEntities = new Set<SketchEntityId>();
    const redundantEntities = new Set<SketchEntityId>();
    for (const c of snapshot.constraints) {
      if (conflictingConstraints.has(c.id)) {
        for (const eid of constraintReferencedEntities(c)) conflictingEntities.add(eid);
      } else if (redundantConstraints.has(c.id)) {
        for (const eid of constraintReferencedEntities(c)) redundantEntities.add(eid);
      }
    }

    const activeCurveIds = new Set<SketchEntityId>();
    const activePointIds = new Set<SketchPointId>();

    for (const entity of snapshot.entities) {
      const dofState = this.#computeEntityDofState(
        entity,
        solve,
        conflictingEntities,
        redundantEntities,
        underPoints,
      );
      const selected = snapshot.selectedEntityIds.has(entity.id);
      const strokeColor = strokeColorForState(dofState);

      if (entity.kind === 'point') {
        activePointIds.add(entity.id);
        const node = this.#getOrCreatePointNode(entity.id);
        const p = this.#viewport.projectSketchToScreen(entity.x, entity.y);
        if (p === null) {
          node.group.style.display = 'none';
          continue;
        }
        node.group.style.display = '';
        node.group.dataset['xMm'] = entity.x.toFixed(4);
        node.group.dataset['yMm'] = entity.y.toFixed(4);
        node.group.dataset['dofState'] = dofState;
        node.group.dataset['selected'] = String(selected);

        const cx = p.x.toFixed(2);
        const cy = p.y.toFixed(2);
        node.hit.setAttribute('cx', cx);
        node.hit.setAttribute('cy', cy);
        node.halo.setAttribute('cx', cx);
        node.halo.setAttribute('cy', cy);
        node.halo.style.display = selected ? '' : 'none';
        node.dot.setAttribute('cx', cx);
        node.dot.setAttribute('cy', cy);
        node.dot.setAttribute('fill', selected ? '#facc15' : strokeColor);
        continue;
      }

      activeCurveIds.add(entity.id);
      const node = this.#getOrCreateEntityNode(entity);
      node.group.dataset['dofState'] = dofState;
      node.group.dataset['construction'] = String(entity.construction);
      node.group.dataset['selected'] = String(selected);
      node.halo.style.display = selected ? '' : 'none';
      node.stroke.setAttribute('stroke', strokeColor);
      if (entity.construction) {
        node.stroke.setAttribute('stroke-dasharray', '6 4');
      } else {
        node.stroke.removeAttribute('stroke-dasharray');
      }

      if (entity.kind === 'line' && node.kind === 'line') {
        const ps = pointsById.get(entity.startPointId);
        const pe = pointsById.get(entity.endPointId);
        if (ps === undefined || pe === undefined) {
          node.group.style.display = 'none';
          continue;
        }
        const s = this.#viewport.projectSketchToScreen(ps.x, ps.y);
        const e = this.#viewport.projectSketchToScreen(pe.x, pe.y);
        if (s === null || e === null) {
          node.group.style.display = 'none';
          continue;
        }
        node.group.style.display = '';
        const x1 = s.x.toFixed(2);
        const y1 = s.y.toFixed(2);
        const x2 = e.x.toFixed(2);
        const y2 = e.y.toFixed(2);
        for (const lineEl of [node.halo, node.stroke, node.hit]) {
          lineEl.setAttribute('x1', x1);
          lineEl.setAttribute('y1', y1);
          lineEl.setAttribute('x2', x2);
          lineEl.setAttribute('y2', y2);
        }
      } else if (entity.kind === 'circle' && node.kind === 'circle') {
        const cPt = pointsById.get(entity.centerPointId);
        if (cPt === undefined) {
          node.group.style.display = 'none';
          continue;
        }
        const c = this.#viewport.projectSketchToScreen(cPt.x, cPt.y);
        if (c === null) {
          node.group.style.display = 'none';
          continue;
        }
        node.group.style.display = '';
        const cx = c.x.toFixed(2);
        const cy = c.y.toFixed(2);
        const r = Math.max(entity.radius / Math.max(mmPerPx, 1e-9), 0.5).toFixed(2);
        for (const circleEl of [node.halo, node.stroke, node.hit]) {
          circleEl.setAttribute('cx', cx);
          circleEl.setAttribute('cy', cy);
          circleEl.setAttribute('r', r);
        }
      } else if (entity.kind === 'arc' && node.kind === 'arc') {
        const cPt = pointsById.get(entity.centerPointId);
        const ps = pointsById.get(entity.startPointId);
        const pe = pointsById.get(entity.endPointId);
        if (cPt === undefined || ps === undefined || pe === undefined) {
          node.group.style.display = 'none';
          continue;
        }
        const s = this.#viewport.projectSketchToScreen(ps.x, ps.y);
        const e = this.#viewport.projectSketchToScreen(pe.x, pe.y);
        if (s === null || e === null) {
          node.group.style.display = 'none';
          continue;
        }
        node.group.style.display = '';
        const aStart = Math.atan2(ps.y - cPt.y, ps.x - cPt.x);
        const aEnd = Math.atan2(pe.y - cPt.y, pe.x - cPt.x);
        const delta = entity.ccw ? mod2Pi(aEnd - aStart) : mod2Pi(aStart - aEnd);
        const largeArc = delta > Math.PI ? 1 : 0;
        const svgSweep = screenDet < 0 ? (entity.ccw ? 0 : 1) : (entity.ccw ? 1 : 0);
        const rPx = Math.max(entity.radius / Math.max(mmPerPx, 1e-9), 0.5);
        const d = `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${rPx.toFixed(2)} ${rPx.toFixed(2)} 0 ${String(largeArc)} ${String(svgSweep)} ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
        for (const pathEl of [node.halo, node.stroke, node.hit]) {
          pathEl.setAttribute('d', d);
        }
      } else if (entity.kind === 'ellipse' && node.kind === 'ellipse') {
        const cPt = pointsById.get(entity.centerPointId);
        if (cPt === undefined) {
          node.group.style.display = 'none';
          continue;
        }
        const c = this.#viewport.projectSketchToScreen(cPt.x, cPt.y);
        const majorEnd = this.#viewport.projectSketchToScreen(
          cPt.x + entity.majorRadius * Math.cos(entity.rotationRad),
          cPt.y + entity.majorRadius * Math.sin(entity.rotationRad),
        );
        if (c === null || majorEnd === null) {
          node.group.style.display = 'none';
          continue;
        }
        node.group.style.display = '';
        const cx = c.x.toFixed(2);
        const cy = c.y.toFixed(2);
        const rx = Math.max(entity.majorRadius / Math.max(mmPerPx, 1e-9), 0.5).toFixed(2);
        const ry = Math.max(entity.minorRadius / Math.max(mmPerPx, 1e-9), 0.5).toFixed(2);
        const screenAngleDeg = (Math.atan2(majorEnd.y - c.y, majorEnd.x - c.x) * 180) / Math.PI;
        const transform = `rotate(${screenAngleDeg.toFixed(2)} ${cx} ${cy})`;
        for (const ellEl of [node.halo, node.stroke, node.hit]) {
          ellEl.setAttribute('cx', cx);
          ellEl.setAttribute('cy', cy);
          ellEl.setAttribute('rx', rx);
          ellEl.setAttribute('ry', ry);
          ellEl.setAttribute('transform', transform);
        }
      } else if (entity.kind === 'spline' && node.kind === 'spline') {
        const ptIds = getSplinePointIds(entity);
        const polyPts: string[] = [];
        let missing = false;
        for (const pid of ptIds) {
          const p = pointsById.get(pid);
          if (p === undefined) {
            missing = true;
            break;
          }
          const sp = this.#viewport.projectSketchToScreen(p.x, p.y);
          if (sp === null) {
            missing = true;
            break;
          }
          polyPts.push(`${sp.x.toFixed(2)},${sp.y.toFixed(2)}`);
        }
        if (missing || polyPts.length < 2) {
          node.group.style.display = 'none';
          continue;
        }
        node.group.style.display = '';
        node.group.dataset['splineMode'] = entity.mode;
        node.controlPoly.setAttribute('points', polyPts.join(' '));
        const tol = Math.max(mmPerPx * 0.5, 0.05);
        const sampled = discretizeSketchSpline2D(entity, pointsById, tol);
        const dParts: string[] = [];
        for (let i = 0; i < sampled.length; i++) {
          const sp = this.#viewport.projectSketchToScreen(sampled[i]![0], sampled[i]![1]);
          if (sp === null) continue;
          dParts.push(`${dParts.length === 0 ? 'M' : 'L'} ${sp.x.toFixed(2)} ${sp.y.toFixed(2)}`);
        }
        const d = dParts.join(' ');
        for (const pathEl of [node.halo, node.stroke, node.hit]) {
          pathEl.setAttribute('d', d);
        }
      }
    }

    for (const [id, node] of this.#entityPool.entries()) {
      if (!activeCurveIds.has(id)) {
        node.group.remove();
        this.#entityPool.delete(id);
      }
    }
    for (const [id, node] of this.#pointPool.entries()) {
      if (!activePointIds.has(id)) {
        node.group.remove();
        this.#pointPool.delete(id);
      }
    }
  }

  #getOrCreateConstraintNode(c: M4SketchConstraint): PooledConstraintNode {
    const existing = this.#constraintPool.get(c.id);
    if (existing !== undefined) {
      return existing;
    }
    const group = createSvgEl('g');
    group.setAttribute('class', 'sketch-constraint-glyph');
    group.dataset['testid'] = `sketch-constraint-${c.id}`;
    group.dataset['constraintId'] = c.id;
    group.dataset['kind'] = c.kind;

    const wide = c.kind === 'g2';
    const bg = createSvgEl('rect');
    bg.setAttribute('class', 'sketch-constraint-bg');
    bg.setAttribute('x', wide ? '-12' : '-9');
    bg.setAttribute('y', '-9');
    bg.setAttribute('width', wide ? '24' : '18');
    bg.setAttribute('height', '18');
    bg.setAttribute('rx', '4');

    const text = createSvgEl('text');
    text.setAttribute('class', 'sketch-constraint-text');
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('dominant-baseline', 'central');
    text.textContent = constraintGlyphText(c.kind);

    group.append(bg, text);
    this.#constraintsGroup.append(group);
    const node: PooledConstraintNode = { group, bg, text };
    this.#constraintPool.set(c.id, node);
    return node;
  }

  #computeConstraintAnchor2D(
    c: M4SketchConstraint,
    entities: Map<SketchEntityId, M4SketchEntity>,
  ): { readonly u: number; readonly v: number } | null {
    const getPt = (id: SketchPointId): SketchPointEntity | null => {
      const e = entities.get(id);
      return e?.kind === 'point' ? e : null;
    };
    const pointsById = new Map<SketchPointId, SketchPointEntity>();
    for (const e of entities.values()) {
      if (e.kind === 'point') pointsById.set(e.id, e);
    }
    const getEntityMid = (id: SketchEntityId): { readonly u: number; readonly v: number } | null => {
      const e = entities.get(id);
      if (e === undefined) return null;
      if (e.kind === 'point') return { u: e.x, v: e.y };
      if (e.kind === 'line') {
        const a = getPt(e.startPointId);
        const b = getPt(e.endPointId);
        return a !== null && b !== null ? { u: (a.x + b.x) * 0.5, v: (a.y + b.y) * 0.5 } : null;
      }
      if (e.kind === 'circle') {
        const ctr = getPt(e.centerPointId);
        return ctr !== null ? { u: ctr.x + e.radius * 0.707, v: ctr.y + e.radius * 0.707 } : null;
      }
      if (e.kind === 'spline') {
        try {
          const pt = evaluateSketchSplinePoint2D(e, pointsById, 0.5);
          return { u: pt[0], v: pt[1] };
        } catch {
          const s = getPt(e.startPointId);
          return s !== null ? { u: s.x, v: s.y } : null;
        }
      }
      const ctr = getPt(e.centerPointId);
      return ctr !== null ? { u: ctr.x, v: ctr.y } : null;
    };

    if (c.kind === 'g2') {
      const eA = entities.get(c.entityAId);
      const eB = entities.get(c.entityBId);
      const endsOf = (ent: M4SketchEntity | undefined): SketchPointEntity[] => {
        if (ent === undefined) return [];
        if (ent.kind === 'line' || ent.kind === 'arc' || ent.kind === 'spline') {
          const ps = getPt(ent.startPointId);
          const pe = getPt(ent.endPointId);
          return [ps, pe].filter((p): p is SketchPointEntity => p !== null);
        }
        return [];
      };
      const endsA = endsOf(eA);
      const endsB = endsOf(eB);
      let best: { u: number; v: number; d: number } | null = null;
      for (const a of endsA) {
        for (const b of endsB) {
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (best === null || d < best.d) {
            best = { u: 0.5 * (a.x + b.x), v: 0.5 * (a.y + b.y), d };
          }
        }
      }
      if (best !== null) {
        return { u: best.u, v: best.v };
      }
    }

    const refs = constraintReferencedEntities(c);
    let sumU = 0;
    let sumV = 0;
    let count = 0;
    for (const refId of refs) {
      const anchor = getEntityMid(refId);
      if (anchor !== null) {
        sumU += anchor.u;
        sumV += anchor.v;
        count += 1;
      }
    }
    if (count === 0) {
      return null;
    }
    return { u: sumU / count, v: sumV / count };
  }

  #renderConstraints(snapshot: SketchSessionSnapshot): void {
    const entityMap = new Map<SketchEntityId, M4SketchEntity>();
    for (const e of snapshot.entities) {
      entityMap.set(e.id, e);
    }

    const conflicting = new Set(snapshot.solveResult?.conflictingConstraintIds ?? []);
    const redundant = new Set(snapshot.solveResult?.redundantConstraintIds ?? []);
    const activeIds = new Set<SketchConstraintId>();

    // Track screen-cell occupancy to gently offset overlapping glyphs
    const occupancy = new Map<string, number>();

    for (const c of snapshot.constraints) {
      if (isDimensionalConstraint(c)) {
        continue;
      }
      activeIds.add(c.id);
      const node = this.#getOrCreateConstraintNode(c);
      const anchor = this.#computeConstraintAnchor2D(c, entityMap);
      if (anchor === null) {
        node.group.style.display = 'none';
        continue;
      }
      const pt = this.#viewport.projectSketchToScreen(anchor.u, anchor.v);
      if (pt === null) {
        node.group.style.display = 'none';
        continue;
      }

      const cellKey = `${String(Math.round(pt.x / 18))},${String(Math.round(pt.y / 18))}`;
      const stackIdx = occupancy.get(cellKey) ?? 0;
      occupancy.set(cellKey, stackIdx + 1);

      const gx = pt.x + stackIdx * 20;
      const gy = pt.y - 14;
      const state: 'active' | 'redundant' | 'conflicting' | 'driven' = !c.driving
        ? 'driven'
        : conflicting.has(c.id)
          ? 'conflicting'
          : redundant.has(c.id)
            ? 'redundant'
            : 'active';
      const selected = snapshot.selectedConstraintIds.has(c.id);
      const color = selected ? '#facc15' : constraintColorForState(state);

      node.group.style.display = '';
      node.group.dataset['state'] = state;
      node.group.dataset['selected'] = String(selected);
      node.group.setAttribute('transform', `translate(${gx.toFixed(1)}, ${gy.toFixed(1)})`);
      node.bg.setAttribute('stroke', color);
      node.text.setAttribute('fill', color);
    }

    for (const [id, node] of this.#constraintPool.entries()) {
      if (!activeIds.has(id)) {
        node.group.remove();
        this.#constraintPool.delete(id);
      }
    }
  }

  #getOrCreateDimLeader(id: SketchConstraintId): PooledDimensionLeaderNode {
    const existing = this.#dimLeaderPool.get(id);
    if (existing !== undefined) {
      return existing;
    }
    const group = createSvgEl('g');
    group.setAttribute('class', 'sketch-dim-leader-group');
    const extA = createSvgEl('line');
    extA.setAttribute('class', 'sketch-dim-ext-line');
    const extB = createSvgEl('line');
    extB.setAttribute('class', 'sketch-dim-ext-line');
    const line = createSvgEl('line');
    line.setAttribute('class', 'sketch-dim-leader-line');
    group.append(extA, extB, line);
    this.#dimensionsGroup.append(group);
    const node: PooledDimensionLeaderNode = { group, line, extA, extB };
    this.#dimLeaderPool.set(id, node);
    return node;
  }

  #getOrCreateDimLabel(c: DimensionalConstraint): HTMLButtonElement {
    const existing = this.#dimLabelPool.get(c.id);
    if (existing !== undefined) {
      return existing;
    }
    const btn = createEl('button', {
      className: 'sketch-dim-label',
      testId: `sketch-dim-label-${c.id}`,
      dataset: {
        constraintId: c.id,
        kind: c.kind,
      },
      attrs: {
        type: 'button',
        title: 'Click to edit dimension value',
      },
    });
    btn.addEventListener('pointerdown', (event) => {
      event.stopPropagation();
    });
    btn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.#session.beginEditDimension(c.id);
    });
    btn.addEventListener('dblclick', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.#session.beginEditDimension(c.id);
    });
    this.dimensionLayerElement.insertBefore(btn, this.#dimPopoverForm);
    this.#dimLabelPool.set(c.id, btn);
    return btn;
  }

  #computeDimensionGeometry(
    c: DimensionalConstraint,
    entityMap: Map<SketchEntityId, M4SketchEntity>,
  ): {
    readonly lx: number;
    readonly ly: number;
    readonly leaderStart: readonly [number, number];
    readonly leaderEnd: readonly [number, number];
    readonly extA: readonly [number, number, number, number] | null;
    readonly extB: readonly [number, number, number, number] | null;
    readonly displayText: string;
    readonly rawDisplayValue: number;
    readonly canonicalValue: number;
    readonly isAngle: boolean;
  } | null {
    const getPt = (id: SketchPointId): SketchPointEntity | null => {
      const e = entityMap.get(id);
      return e?.kind === 'point' ? e : null;
    };

    if (c.kind === 'radius' || c.kind === 'diameter') {
      const target = entityMap.get(c.entityId);
      if (target === undefined || (target.kind !== 'circle' && target.kind !== 'arc')) {
        return null;
      }
      const ctr = getPt(target.centerPointId);
      if (ctr === null) {
        return null;
      }
      const sc = this.#viewport.projectSketchToScreen(ctr.x, ctr.y);
      const angle = Math.PI * 0.25;
      const rim = this.#viewport.projectSketchToScreen(
        ctr.x + target.radius * Math.cos(angle),
        ctr.y + target.radius * Math.sin(angle),
      );
      if (sc === null || rim === null) {
        return null;
      }
      const dx = rim.x - sc.x;
      const dy = rim.y - sc.y;
      const len = Math.hypot(dx, dy);
      const ux = len > 1e-3 ? dx / len : 0.707;
      const uy = len > 1e-3 ? dy / len : -0.707;
      const lx = rim.x + ux * 26;
      const ly = rim.y + uy * 26;
      const measuredMm = c.kind === 'radius' ? target.radius : target.radius * 2;
      const canonicalMm = c.driving ? c.value : measuredMm;
      const prefix = c.kind === 'radius' ? 'R ' : 'Ø ';
      const formatted = `${prefix}${formatLength(canonicalMm, this.#displayUnit)}`;
      return {
        lx,
        ly,
        leaderStart: [sc.x, sc.y],
        leaderEnd: [lx, ly],
        extA: null,
        extB: null,
        displayText: c.driving ? formatted : `(${formatted})`,
        rawDisplayValue: fromCanonicalMm(canonicalMm, this.#displayUnit),
        canonicalValue: canonicalMm,
        isAngle: false,
      };
    }

    if (c.kind === 'angle') {
      const lineA = entityMap.get(c.lineAId);
      const lineB = entityMap.get(c.lineBId);
      if (lineA?.kind !== 'line' || lineB?.kind !== 'line') {
        return null;
      }
      const a1 = getPt(lineA.startPointId);
      const a2 = getPt(lineA.endPointId);
      const b1 = getPt(lineB.startPointId);
      const b2 = getPt(lineB.endPointId);
      if (a1 === null || a2 === null || b1 === null || b2 === null) {
        return null;
      }
      const midU = (a1.x + a2.x + b1.x + b2.x) * 0.25;
      const midV = (a1.y + a2.y + b1.y + b2.y) * 0.25;
      const pMid = this.#viewport.projectSketchToScreen(midU, midV);
      if (pMid === null) {
        return null;
      }
      let rad = c.valueRad;
      if (!c.driving) {
        const ux = a2.x - a1.x;
        const uy = a2.y - a1.y;
        const vx = b2.x - b1.x;
        const vy = b2.y - b1.y;
        const d = Math.hypot(ux, uy) * Math.hypot(vx, vy);
        if (d > 1e-9) {
          rad = Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / d)));
        }
      }
      const deg = (rad * 180) / Math.PI;
      const formatted = `${deg.toFixed(1)}°`;
      return {
        lx: pMid.x,
        ly: pMid.y - 22,
        leaderStart: [pMid.x, pMid.y],
        leaderEnd: [pMid.x, pMid.y - 22],
        extA: null,
        extB: null,
        displayText: c.driving ? formatted : `(${formatted})`,
        rawDisplayValue: deg,
        canonicalValue: deg,
        isAngle: true,
      };
    }

    // Linear distances: distance (point-point / point-line), horizontalDistance, verticalDistance
    const ptA = getPt(c.pointAId);
    if (ptA === null) {
      return null;
    }

    let uB = ptA.x;
    let vB = ptA.y;
    let measuredMm = c.value;

    if (c.kind === 'distance' && c.targetKind === 'line') {
      const line = entityMap.get(c.targetId);
      if (line?.kind !== 'line') {
        return null;
      }
      const l1 = getPt(line.startPointId);
      const l2 = getPt(line.endPointId);
      if (l1 === null || l2 === null) {
        return null;
      }
      const dx = l2.x - l1.x;
      const dy = l2.y - l1.y;
      const lenSq = dx * dx + dy * dy;
      const t = lenSq > 1e-9 ? ((ptA.x - l1.x) * dx + (ptA.y - l1.y) * dy) / lenSq : 0;
      uB = l1.x + t * dx;
      vB = l1.y + t * dy;
      measuredMm = Math.hypot(ptA.x - uB, ptA.y - vB);
    } else {
      const pointBId = c.kind === 'distance' ? c.targetId : c.pointBId;
      const ptB = getPt(pointBId);
      if (ptB === null) {
        return null;
      }
      uB = ptB.x;
      vB = ptB.y;
      if (c.kind === 'horizontalDistance') {
        measuredMm = c.signed === true ? ptB.x - ptA.x : Math.abs(ptB.x - ptA.x);
      } else if (c.kind === 'verticalDistance') {
        measuredMm = c.signed === true ? ptB.y - ptA.y : Math.abs(ptB.y - ptA.y);
      } else {
        measuredMm = Math.hypot(ptB.x - ptA.x, ptB.y - ptA.y);
      }
    }

    const sa = this.#viewport.projectSketchToScreen(ptA.x, ptA.y);
    const sb = this.#viewport.projectSketchToScreen(uB, vB);
    if (sa === null || sb === null) {
      return null;
    }
    const dx = sb.x - sa.x;
    const dy = sb.y - sa.y;
    const segLen = Math.hypot(dx, dy);
    // Offset perpendicular to segment (default upward/rightward for consistent readability)
    let nx = segLen > 1e-3 ? -dy / segLen : 0;
    let ny = segLen > 1e-3 ? dx / segLen : -1;
    if (ny > 0.25) {
      nx = -nx;
      ny = -ny;
    }
    const offsetPx = 24;
    const ax = sa.x + nx * offsetPx;
    const ay = sa.y + ny * offsetPx;
    const bx = sb.x + nx * offsetPx;
    const by = sb.y + ny * offsetPx;
    const lx = (ax + bx) * 0.5;
    const ly = (ay + by) * 0.5;

    const canonicalMm = c.driving ? c.value : measuredMm;
    const formatted = formatLength(canonicalMm, this.#displayUnit);
    return {
      lx,
      ly,
      leaderStart: [ax, ay],
      leaderEnd: [bx, by],
      extA: [sa.x, sa.y, ax, ay],
      extB: [sb.x, sb.y, bx, by],
      displayText: c.driving ? formatted : `(${formatted})`,
      rawDisplayValue: fromCanonicalMm(canonicalMm, this.#displayUnit),
      canonicalValue: canonicalMm,
      isAngle: false,
    };
  }

  #renderDimensions(snapshot: SketchSessionSnapshot): void {
    const entityMap = new Map<SketchEntityId, M4SketchEntity>();
    for (const e of snapshot.entities) {
      entityMap.set(e.id, e);
    }

    const conflicting = new Set(snapshot.solveResult?.conflictingConstraintIds ?? []);
    const redundant = new Set(snapshot.solveResult?.redundantConstraintIds ?? []);
    const activeIds = new Set<SketchConstraintId>();

    let popoverAnchor: {
      readonly id: SketchConstraintId;
      readonly lx: number;
      readonly ly: number;
      readonly rawDisplayValue: number;
      readonly isAngle: boolean;
      readonly driving: boolean;
    } | null = null;

    for (const c of snapshot.constraints) {
      if (!isDimensionalConstraint(c)) {
        continue;
      }
      activeIds.add(c.id);
      const geom = this.#computeDimensionGeometry(c, entityMap);
      const leader = this.#getOrCreateDimLeader(c.id);
      const label = this.#getOrCreateDimLabel(c);

      if (geom === null) {
        leader.group.style.display = 'none';
        label.hidden = true;
        continue;
      }

      const state: 'active' | 'redundant' | 'conflicting' | 'driven' = !c.driving
        ? 'driven'
        : conflicting.has(c.id)
          ? 'conflicting'
          : redundant.has(c.id)
            ? 'redundant'
            : 'active';
      const selected =
        snapshot.selectedConstraintIds.has(c.id) || snapshot.editingDimensionId === c.id;
      const stroke = selected ? '#facc15' : constraintColorForState(state);

      leader.group.style.display = '';
      leader.line.setAttribute('x1', geom.leaderStart[0].toFixed(1));
      leader.line.setAttribute('y1', geom.leaderStart[1].toFixed(1));
      leader.line.setAttribute('x2', geom.leaderEnd[0].toFixed(1));
      leader.line.setAttribute('y2', geom.leaderEnd[1].toFixed(1));
      leader.line.setAttribute('stroke', stroke);

      if (geom.extA !== null) {
        leader.extA.style.display = '';
        leader.extA.setAttribute('x1', geom.extA[0].toFixed(1));
        leader.extA.setAttribute('y1', geom.extA[1].toFixed(1));
        leader.extA.setAttribute('x2', geom.extA[2].toFixed(1));
        leader.extA.setAttribute('y2', geom.extA[3].toFixed(1));
      } else {
        leader.extA.style.display = 'none';
      }

      if (geom.extB !== null) {
        leader.extB.style.display = '';
        leader.extB.setAttribute('x1', geom.extB[0].toFixed(1));
        leader.extB.setAttribute('y1', geom.extB[1].toFixed(1));
        leader.extB.setAttribute('x2', geom.extB[2].toFixed(1));
        leader.extB.setAttribute('y2', geom.extB[3].toFixed(1));
      } else {
        leader.extB.style.display = 'none';
      }

      const rect = this.#viewport.getViewportRect();
      const clampedLx = Math.max(56, Math.min(Math.max(56, rect.width - 56), geom.lx));
      const clampedLy = Math.max(24, Math.min(Math.max(24, rect.height - 24), geom.ly));

      label.hidden = false;
      label.textContent = geom.displayText;
      label.style.left = `${clampedLx.toFixed(1)}px`;
      label.style.top = `${clampedLy.toFixed(1)}px`;
      label.dataset['state'] = state;
      label.dataset['driving'] = String(c.driving);
      label.dataset['selected'] = String(selected);
      if (geom.isAngle) {
        label.dataset['valueDeg'] = geom.canonicalValue.toFixed(3);
        delete label.dataset['valueMm'];
      } else {
        label.dataset['valueMm'] = geom.canonicalValue.toFixed(4);
        delete label.dataset['valueDeg'];
      }

      if (snapshot.editingDimensionId === c.id) {
        popoverAnchor = {
          id: c.id,
          lx: clampedLx,
          ly: clampedLy,
          rawDisplayValue: geom.rawDisplayValue,
          isAngle: geom.isAngle,
          driving: c.driving,
        };
      }
    }

    for (const [id, leader] of this.#dimLeaderPool.entries()) {
      if (!activeIds.has(id)) {
        leader.group.remove();
        this.#dimLeaderPool.delete(id);
      }
    }
    for (const [id, label] of this.#dimLabelPool.entries()) {
      if (!activeIds.has(id)) {
        label.remove();
        this.#dimLabelPool.delete(id);
      }
    }

    if (popoverAnchor !== null) {
      const rect = this.#viewport.getViewportRect();
      const px = Math.max(96, Math.min(rect.width - 96, popoverAnchor.lx));
      const py = Math.max(48, Math.min(rect.height - 48, popoverAnchor.ly - 30));
      this.#dimPopoverForm.hidden = false;
      this.#dimPopoverForm.style.left = `${px.toFixed(1)}px`;
      this.#dimPopoverForm.style.top = `${py.toFixed(1)}px`;
      this.#dimPopoverUnit.textContent = popoverAnchor.isAngle
        ? '°'
        : displayUnitLabel(this.#displayUnit);
      this.#dimPopoverDrivingBtn.textContent = popoverAnchor.driving ? 'Driving' : 'Ref';
      this.#dimPopoverDrivingBtn.dataset['driving'] = String(popoverAnchor.driving);

      if (this.#openPopoverDimId !== popoverAnchor.id) {
        this.#openPopoverDimId = popoverAnchor.id;
        delete this.#dimPopoverInput.dataset['invalid'];
        const decimals = popoverAnchor.isAngle ? 2 : this.#displayUnit === 'um' ? 1 : 3;
        this.#dimPopoverInput.value = String(Number(popoverAnchor.rawDisplayValue.toFixed(decimals)));
        this.#dimPopoverInput.focus();
        this.#dimPopoverInput.select();
      }
    } else {
      this.#dimPopoverForm.hidden = true;
      this.#openPopoverDimId = null;
    }
  }

  #renderRubberBandAndSnap(
    snapshot: SketchSessionSnapshot,
    screenDet: number,
    mmPerPx: number,
  ): void {
    this.#rubberLine.style.display = 'none';
    this.#rubberRect.style.display = 'none';
    this.#rubberCircle.style.display = 'none';
    this.#rubberArc.style.display = 'none';
    this.#rubberEllipse.style.display = 'none';
    this.#rubberPolygon.style.display = 'none';
    this.#rubberSplineCurve.style.display = 'none';
    this.#rubberSplinePoly.style.display = 'none';
    this.#guideAlignLine.style.display = 'none';

    const rb = snapshot.rubberBand;
    if (rb !== null) {
      switch (rb.kind) {
        case 'line':
        case 'arc-chord': {
          const a = this.#viewport.projectSketchToScreen(rb.start[0], rb.start[1]);
          const b = this.#viewport.projectSketchToScreen(rb.end[0], rb.end[1]);
          if (a !== null && b !== null) {
            this.#rubberLine.style.display = '';
            this.#rubberLine.setAttribute('x1', a.x.toFixed(2));
            this.#rubberLine.setAttribute('y1', a.y.toFixed(2));
            this.#rubberLine.setAttribute('x2', b.x.toFixed(2));
            this.#rubberLine.setAttribute('y2', b.y.toFixed(2));
          }
          break;
        }
        case 'rectangle': {
          const a = this.#viewport.projectSketchToScreen(rb.corner0[0], rb.corner0[1]);
          const b = this.#viewport.projectSketchToScreen(rb.corner1[0], rb.corner1[1]);
          if (a !== null && b !== null) {
            this.#rubberRect.style.display = '';
            this.#rubberRect.setAttribute('x', Math.min(a.x, b.x).toFixed(2));
            this.#rubberRect.setAttribute('y', Math.min(a.y, b.y).toFixed(2));
            this.#rubberRect.setAttribute('width', Math.abs(b.x - a.x).toFixed(2));
            this.#rubberRect.setAttribute('height', Math.abs(b.y - a.y).toFixed(2));
          }
          break;
        }
        case 'circle': {
          const c = this.#viewport.projectSketchToScreen(rb.center[0], rb.center[1]);
          if (c !== null) {
            this.#rubberCircle.style.display = '';
            this.#rubberCircle.setAttribute('cx', c.x.toFixed(2));
            this.#rubberCircle.setAttribute('cy', c.y.toFixed(2));
            this.#rubberCircle.setAttribute(
              'r',
              Math.max(rb.radius / Math.max(mmPerPx, 1e-9), 0.5).toFixed(2),
            );
          }
          break;
        }
        case 'arc-preview': {
          const s = this.#viewport.projectSketchToScreen(rb.start[0], rb.start[1]);
          const e = this.#viewport.projectSketchToScreen(rb.end[0], rb.end[1]);
          if (s !== null && e !== null) {
            const aStart = Math.atan2(rb.start[1] - rb.center[1], rb.start[0] - rb.center[0]);
            const aEnd = Math.atan2(rb.end[1] - rb.center[1], rb.end[0] - rb.center[0]);
            const delta = rb.ccw ? mod2Pi(aEnd - aStart) : mod2Pi(aStart - aEnd);
            const largeArc = delta > Math.PI ? 1 : 0;
            const svgSweep = screenDet < 0 ? (rb.ccw ? 0 : 1) : (rb.ccw ? 1 : 0);
            const rPx = Math.max(rb.radius / Math.max(mmPerPx, 1e-9), 0.5);
            this.#rubberArc.style.display = '';
            this.#rubberArc.setAttribute(
              'd',
              `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${rPx.toFixed(2)} ${rPx.toFixed(2)} 0 ${String(largeArc)} ${String(svgSweep)} ${e.x.toFixed(2)} ${e.y.toFixed(2)}`,
            );
          }
          break;
        }
        case 'ellipse': {
          const c = this.#viewport.projectSketchToScreen(rb.center[0], rb.center[1]);
          const majorEnd = this.#viewport.projectSketchToScreen(
            rb.center[0] + rb.majorRadius * Math.cos(rb.rotationRad),
            rb.center[1] + rb.majorRadius * Math.sin(rb.rotationRad),
          );
          if (c !== null && majorEnd !== null) {
            const cx = c.x.toFixed(2);
            const cy = c.y.toFixed(2);
            const rx = Math.max(rb.majorRadius / Math.max(mmPerPx, 1e-9), 0.5).toFixed(2);
            const ry = Math.max(rb.minorRadius / Math.max(mmPerPx, 1e-9), 0.5).toFixed(2);
            const deg = (Math.atan2(majorEnd.y - c.y, majorEnd.x - c.x) * 180) / Math.PI;
            this.#rubberEllipse.style.display = '';
            this.#rubberEllipse.setAttribute('cx', cx);
            this.#rubberEllipse.setAttribute('cy', cy);
            this.#rubberEllipse.setAttribute('rx', rx);
            this.#rubberEllipse.setAttribute('ry', ry);
            this.#rubberEllipse.setAttribute('transform', `rotate(${deg.toFixed(2)} ${cx} ${cy})`);
          }
          break;
        }
        case 'polygon': {
          const pts: string[] = [];
          for (const v of rb.vertices) {
            const p = this.#viewport.projectSketchToScreen(v[0], v[1]);
            if (p !== null) {
              pts.push(`${p.x.toFixed(2)},${p.y.toFixed(2)}`);
            }
          }
          if (pts.length >= 3) {
            this.#rubberPolygon.style.display = '';
            this.#rubberPolygon.setAttribute('points', pts.join(' '));
          }
          break;
        }
        case 'spline': {
          const allPts: Vec2[] =
            rb.previewPoint !== null ? [...rb.points, rb.previewPoint] : [...rb.points];
          if (allPts.length >= 2) {
            const polyCoords: string[] = [];
            for (const v of allPts) {
              const sp = this.#viewport.projectSketchToScreen(v[0], v[1]);
              if (sp !== null) polyCoords.push(`${sp.x.toFixed(2)},${sp.y.toFixed(2)}`);
            }
            if (polyCoords.length >= 2) {
              this.#rubberSplinePoly.style.display = '';
              this.#rubberSplinePoly.setAttribute('points', polyCoords.join(' '));
            }
            const tmpSpline: SketchSplineEntity = {
              id: 'rb-spline',
              kind: 'spline',
              mode: rb.mode,
              degree: Math.min(3, allPts.length - 1),
              startPointId: 'p0',
              endPointId: `p${String(allPts.length - 1)}`,
              construction: false,
            };
            const basis = resolveSplineBasisFromCoords(tmpSpline, allPts);
            const tMin = basis.flatKnots[basis.degree]!;
            const tMax = basis.flatKnots[basis.controlPoints.length]!;
            const steps = Math.max(16, allPts.length * 8);
            const dParts: string[] = [];
            for (let i = 0; i <= steps; i++) {
              const t = tMin + ((tMax - tMin) * i) / steps;
              const pt = evaluateResolvedSplinePoint2D(basis, t);
              const sp = this.#viewport.projectSketchToScreen(pt[0], pt[1]);
              if (sp !== null) {
                dParts.push(`${dParts.length === 0 ? 'M' : 'L'} ${sp.x.toFixed(2)} ${sp.y.toFixed(2)}`);
              }
            }
            if (dParts.length >= 2) {
              this.#rubberSplineCurve.style.display = '';
              this.#rubberSplineCurve.setAttribute('d', dParts.join(' '));
            }
          }
          break;
        }
      }
    }

    // Alignment inference guide line
    if (snapshot.snap.guideStart !== undefined) {
      const a = this.#viewport.projectSketchToScreen(
        snapshot.snap.guideStart[0],
        snapshot.snap.guideStart[1],
      );
      const b = this.#viewport.projectSketchToScreen(snapshot.snap.x, snapshot.snap.y);
      if (a !== null && b !== null) {
        this.#guideAlignLine.style.display = '';
        this.#guideAlignLine.setAttribute('x1', a.x.toFixed(2));
        this.#guideAlignLine.setAttribute('y1', a.y.toFixed(2));
        this.#guideAlignLine.setAttribute('x2', b.x.toFixed(2));
        this.#guideAlignLine.setAttribute('y2', b.y.toFixed(2));
      }
    }

    // Snap cursor indicator badge
    if (snapshot.snap.kind !== 'none' && snapshot.cursorCoords !== null) {
      const sp = this.#viewport.projectSketchToScreen(snapshot.snap.x, snapshot.snap.y);
      if (sp !== null) {
        this.#snapIndicatorGroup.style.display = '';
        this.#snapIndicatorGroup.dataset['snapKind'] = snapshot.snap.kind;
        this.#snapIndicatorGroup.setAttribute(
          'transform',
          `translate(${sp.x.toFixed(1)}, ${sp.y.toFixed(1)})`,
        );
        this.#snapMarkerLabel.textContent = snapshot.snap.label;
      } else {
        this.#snapIndicatorGroup.style.display = 'none';
      }
    } else {
      this.#snapIndicatorGroup.style.display = 'none';
      this.#snapIndicatorGroup.dataset['snapKind'] = 'none';
    }
  }

  #renderDofBadge(snapshot: SketchSessionSnapshot): void {
    const solve = snapshot.solveResult;
    const status = solve?.status ?? 'fully_constrained';
    const dof = solve?.dof ?? 0;
    const profileCount = snapshot.profiles.length;
    const entityCount = snapshot.entities.length;
    const constraintCount = snapshot.constraints.length;

    let label: string;
    switch (status) {
      case 'fully_constrained':
        label = `Fully Constrained · 0 DOF`;
        break;
      case 'under_constrained':
        label = `Under-Constrained · ${String(dof)} DOF`;
        break;
      case 'over_constrained_redundant':
        label = `Redundant Constraints (${String(solve?.redundantConstraintIds.length ?? 0)})`;
        break;
      case 'over_constrained_conflicting':
      case 'failed_to_converge':
        label = `Over-Constrained / Conflicting (${String(solve?.conflictingConstraintIds.length ?? 0)})`;
        break;
    }

    const profileText =
      profileCount > 0 ? ` · ${String(profileCount)} ${profileCount === 1 ? 'profile' : 'profiles'}` : '';
    this.dofBadgeElement.textContent = `${label}${profileText}`;
    this.dofBadgeElement.dataset['status'] = status;
    this.dofBadgeElement.dataset['dof'] = String(dof);
    this.dofBadgeElement.dataset['entityCount'] = String(entityCount);
    this.dofBadgeElement.dataset['constraintCount'] = String(constraintCount);
    this.dofBadgeElement.dataset['profileCount'] = String(profileCount);
  }

  #renderCursorReadout(snapshot: SketchSessionSnapshot): void {
    const coords = snapshot.snap.kind !== 'none'
      ? ([snapshot.snap.x, snapshot.snap.y] as const)
      : snapshot.cursorCoords;
    if (coords === null) {
      this.cursorReadoutElement.textContent = `X: ${formatLength(0, this.#displayUnit)}  Y: ${formatLength(0, this.#displayUnit)}`;
      return;
    }
    this.cursorReadoutElement.textContent = `X: ${formatLength(coords[0], this.#displayUnit)}  Y: ${formatLength(coords[1], this.#displayUnit)}`;
  }

  #renderStatusToast(snapshot: SketchSessionSnapshot): void {
    const msg = snapshot.statusMessage;
    if (msg === null) {
      this.statusToastElement.hidden = true;
      delete this.statusToastElement.dataset['kind'];
      return;
    }
    this.statusToastElement.hidden = false;
    this.statusToastElement.dataset['kind'] = msg.kind;
    this.statusToastElement.textContent = msg.text;
  }

  dispose(): void {
    delete window.__sjcadSketchProject;
    this.svgElement.removeEventListener('pointerdown', this.#onPointerDown);
    this.svgElement.removeEventListener('dblclick', this.#onDblClick);
    window.removeEventListener('pointermove', this.#onPointerMove);
    window.removeEventListener('pointerup', this.#onPointerUp);
    this.svgElement.removeEventListener('wheel', this.#onWheel);
    this.svgElement.removeEventListener('contextmenu', this.#onContextMenu);
  }
}
