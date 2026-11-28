import * as THREE from 'three';
import type {
  BoundingBox,
  DatumAxisFrame,
  DocumentEvaluation,
  FeatureId,
  SketchPlaneFrame,
} from '@sjcad/kernel';
import {
  createCylinderPreviewGeometry,
  createPlanePreviewGeometry,
} from './preview-geometry.js';

/** Resolved hit payload when raycasting a 3D DatumPlane quad in Plane Pick Mode. */
export interface DatumPlaneHit {
  readonly featureId: FeatureId;
  readonly featureName: string;
  readonly frame: SketchPlaneFrame;
}

interface DatumPlaneEntry {
  readonly featureId: FeatureId;
  readonly featureName: string;
  readonly frame: SketchPlaneFrame;
  readonly group: THREE.Group;
  readonly quadMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  readonly borderLoop: THREE.LineLoop<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  readonly centerIndicator: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
}

interface DatumAxisEntry {
  readonly featureId: FeatureId;
  readonly featureName: string;
  readonly axis: DatumAxisFrame;
  readonly group: THREE.Group;
  readonly line: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  readonly cone: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  readonly hitbox: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
}

const MIN_DATUM_PLANE_SIZE = 60;
const MIN_DATUM_AXIS_SPAN = 80;
const MIN_AXIS_HITBOX_RADIUS = 1.5;

const DATUM_PLANE_DEFAULT_COLOR = '#38bdf8';
const DATUM_BORDER_DEFAULT_COLOR = '#22d3ee';
const DATUM_AXIS_DEFAULT_COLOR = '#22d3ee';
const DATUM_HIGHLIGHT_COLOR = '#fbbf24';

const DATUM_PLANE_DEFAULT_OPACITY = 0.2;
const DATUM_PLANE_PICK_OPACITY = 0.28;
const DATUM_PLANE_HIGHLIGHT_OPACITY = 0.38;

const LOCAL_Y_AXIS = new THREE.Vector3(0, 1, 0);

function computeSceneDiagonal(bbox: BoundingBox | null): number {
  if (bbox === null) {
    return 0;
  }
  const dx = Math.max(0, bbox.max[0] - bbox.min[0]);
  const dy = Math.max(0, bbox.max[1] - bbox.min[1]);
  const dz = Math.max(0, bbox.max[2] - bbox.min[2]);
  const diag = Math.hypot(dx, dy, dz);
  return Number.isFinite(diag) ? diag : 0;
}

function computeDatumPlaneSize(bbox: BoundingBox | null): number {
  const diag = computeSceneDiagonal(bbox);
  if (diag <= 0) {
    return MIN_DATUM_PLANE_SIZE;
  }
  return Math.max(MIN_DATUM_PLANE_SIZE, diag * 1.25);
}

function computeDatumAxisSpan(bbox: BoundingBox | null): number {
  const diag = computeSceneDiagonal(bbox);
  if (diag <= 0) {
    return MIN_DATUM_AXIS_SPAN;
  }
  return Math.max(MIN_DATUM_AXIS_SPAN, diag * 1.45);
}

function applyDatumAxisUserData(
  obj: THREE.Object3D,
  featureId: FeatureId,
  featureName: string,
  axis: DatumAxisFrame,
): void {
  obj.userData['datumKind'] = 'datumAxis';
  obj.userData['featureId'] = featureId;
  obj.userData['featureName'] = featureName;
  obj.userData['axis'] = axis;
}

/**
 * Renders analytical 3D `DatumPlane` quads (with crisp borders and orientation ticks) and
 * `DatumAxis` directional lines (with arrowhead cones and invisible raycast hitboxes),
 * supporting selection, Sketch-on-DatumPlane pick-mode highlighting, and deterministic GPU disposal.
 */
export class DatumRenderer {
  readonly group = new THREE.Group();

  readonly #planes = new Map<FeatureId, DatumPlaneEntry>();
  readonly #axes = new Map<FeatureId, DatumAxisEntry>();
  #planePickTargets: THREE.Object3D[] = [];
  #allPickTargets: THREE.Object3D[] = [];

  #selectedFeatureId: FeatureId | null = null;
  #hoveredDatumPlaneId: FeatureId | null = null;
  #pickMode = false;

  constructor() {
    this.group.name = 'cad-datum-geometry';
  }

  #clearEntries(): void {
    for (const entry of this.#planes.values()) {
      this.group.remove(entry.group);
      entry.quadMesh.geometry.dispose();
      entry.quadMesh.material.dispose();
      entry.borderLoop.geometry.dispose();
      entry.borderLoop.material.dispose();
      entry.centerIndicator.geometry.dispose();
      entry.centerIndicator.material.dispose();
    }
    this.#planes.clear();

    for (const entry of this.#axes.values()) {
      this.group.remove(entry.group);
      entry.line.geometry.dispose();
      entry.line.material.dispose();
      entry.cone.geometry.dispose();
      entry.cone.material.dispose();
      entry.hitbox.geometry.dispose();
      entry.hitbox.material.dispose();
    }
    this.#axes.clear();

    this.#planePickTargets = [];
    this.#allPickTargets = [];
  }

  #buildDatumPlane(
    featureId: FeatureId,
    featureName: string,
    frame: SketchPlaneFrame,
    size: number,
  ): DatumPlaneEntry | null {
    const xVec = new THREE.Vector3(frame.xAxis[0], frame.xAxis[1], frame.xAxis[2]);
    const yVec = new THREE.Vector3(frame.yAxis[0], frame.yAxis[1], frame.yAxis[2]);
    const nVec = new THREE.Vector3(frame.normal[0], frame.normal[1], frame.normal[2]);
    if (xVec.lengthSq() <= 1e-12 || yVec.lengthSq() <= 1e-12 || nVec.lengthSq() <= 1e-12) {
      return null;
    }
    xVec.normalize();
    yVec.normalize();
    nVec.normalize();

    const rotMat = new THREE.Matrix4().makeBasis(xVec, yVec, nVec);
    const group = new THREE.Group();
    group.name = `datum-plane-${featureId}`;
    group.position.set(frame.origin[0], frame.origin[1], frame.origin[2]);
    group.quaternion.setFromRotationMatrix(rotMat);
    group.userData['datumKind'] = 'datumPlane';
    group.userData['featureId'] = featureId;
    group.userData['featureName'] = featureName;
    group.userData['frame'] = frame;

    const quadGeom = createPlanePreviewGeometry(size, size);
    const quadMat = new THREE.MeshBasicMaterial({
      color: DATUM_PLANE_DEFAULT_COLOR,
      transparent: true,
      opacity: DATUM_PLANE_DEFAULT_OPACITY,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const quadMesh = new THREE.Mesh(quadGeom, quadMat);
    quadMesh.name = `datum-plane-quad-${featureId}`;
    quadMesh.renderOrder = 1;
    quadMesh.userData['datumKind'] = 'datumPlane';
    quadMesh.userData['featureId'] = featureId;
    quadMesh.userData['featureName'] = featureName;
    quadMesh.userData['frame'] = frame;

    const half = size * 0.5;
    const borderGeom = new THREE.BufferGeometry();
    borderGeom.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [-half, -half, 0, half, -half, 0, half, half, 0, -half, half, 0],
        3,
      ),
    );
    const borderMat = new THREE.LineBasicMaterial({
      color: DATUM_BORDER_DEFAULT_COLOR,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const borderLoop = new THREE.LineLoop(borderGeom, borderMat);
    borderLoop.name = `datum-plane-border-${featureId}`;
    borderLoop.renderOrder = 2;

    // Subtle center orientation indicator: +X tick with chevron, +Y tick, and short +Normal tick
    const tickLen = half * 0.22;
    const normalLen = half * 0.16;
    const arrowTip = tickLen * 0.22;
    const indicatorGeom = new THREE.BufferGeometry();
    indicatorGeom.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          // +X axis tick
          0, 0, 0, tickLen, 0, 0,
          // +X small chevron
          tickLen - arrowTip, arrowTip * 0.6, 0, tickLen, 0, 0,
          tickLen - arrowTip, -arrowTip * 0.6, 0, tickLen, 0, 0,
          // +Y axis tick
          0, 0, 0, 0, tickLen, 0,
          // +Normal short tick
          0, 0, 0, 0, 0, normalLen,
        ],
        3,
      ),
    );
    const indicatorMat = new THREE.LineBasicMaterial({
      color: DATUM_BORDER_DEFAULT_COLOR,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    });
    const centerIndicator = new THREE.LineSegments(indicatorGeom, indicatorMat);
    centerIndicator.name = `datum-plane-axes-${featureId}`;
    centerIndicator.renderOrder = 2;

    group.add(quadMesh, borderLoop, centerIndicator);

    return {
      featureId,
      featureName,
      frame,
      group,
      quadMesh,
      borderLoop,
      centerIndicator,
    };
  }

  #buildDatumAxis(
    featureId: FeatureId,
    featureName: string,
    axis: DatumAxisFrame,
    span: number,
  ): DatumAxisEntry | null {
    const dir = new THREE.Vector3(axis.direction[0], axis.direction[1], axis.direction[2]);
    if (dir.lengthSq() <= 1e-12) {
      return null;
    }
    dir.normalize();

    const quat = new THREE.Quaternion().setFromUnitVectors(LOCAL_Y_AXIS, dir);
    const group = new THREE.Group();
    group.name = `datum-axis-${featureId}`;
    group.position.set(axis.origin[0], axis.origin[1], axis.origin[2]);
    group.quaternion.copy(quat);
    applyDatumAxisUserData(group, featureId, featureName, axis);

    const halfSpan = span * 0.5;
    const lineGeom = new THREE.BufferGeometry();
    lineGeom.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([0, -halfSpan, 0, 0, halfSpan, 0], 3),
    );
    const lineMat = new THREE.LineBasicMaterial({
      color: DATUM_AXIS_DEFAULT_COLOR,
    });
    const line = new THREE.Line(lineGeom, lineMat);
    line.name = `datum-axis-line-${featureId}`;
    line.renderOrder = 3;
    applyDatumAxisUserData(line, featureId, featureName, axis);

    const coneHeight = THREE.MathUtils.clamp(span * 0.075, 3.5, 14);
    const coneRadius = coneHeight * 0.34;
    const coneGeom = createCylinderPreviewGeometry(0, coneRadius, coneHeight, 12);
    const coneMat = new THREE.MeshBasicMaterial({
      color: DATUM_AXIS_DEFAULT_COLOR,
    });
    const cone = new THREE.Mesh(coneGeom, coneMat);
    cone.name = `datum-axis-cone-${featureId}`;
    cone.position.set(0, halfSpan - coneHeight * 0.5, 0);
    cone.renderOrder = 3;
    applyDatumAxisUserData(cone, featureId, featureName, axis);

    const hitboxRadius = Math.max(MIN_AXIS_HITBOX_RADIUS, span * 0.025);
    const hitboxGeom = createCylinderPreviewGeometry(hitboxRadius, hitboxRadius, span, 10);
    const hitboxMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false,
    });
    const hitbox = new THREE.Mesh(hitboxGeom, hitboxMat);
    hitbox.name = `datum-axis-hitbox-${featureId}`;
    applyDatumAxisUserData(hitbox, featureId, featureName, axis);

    group.add(line, cone, hitbox);

    return {
      featureId,
      featureName,
      axis,
      group,
      line,
      cone,
      hitbox,
    };
  }

  #applyPlaneStyling(entry: DatumPlaneEntry): void {
    const isSelected = entry.featureId === this.#selectedFeatureId;
    const isHovered = entry.featureId === this.#hoveredDatumPlaneId;
    const highlighted = isSelected || isHovered;

    entry.quadMesh.material.color.set(
      highlighted ? DATUM_HIGHLIGHT_COLOR : DATUM_PLANE_DEFAULT_COLOR,
    );
    entry.quadMesh.material.opacity = highlighted
      ? DATUM_PLANE_HIGHLIGHT_OPACITY
      : this.#pickMode
        ? DATUM_PLANE_PICK_OPACITY
        : DATUM_PLANE_DEFAULT_OPACITY;

    const borderColor = highlighted ? DATUM_HIGHLIGHT_COLOR : DATUM_BORDER_DEFAULT_COLOR;
    entry.borderLoop.material.color.set(borderColor);
    entry.borderLoop.material.opacity = highlighted ? 1.0 : this.#pickMode ? 0.95 : 0.85;

    entry.centerIndicator.material.color.set(borderColor);
    entry.centerIndicator.material.opacity = highlighted ? 1.0 : this.#pickMode ? 0.88 : 0.75;
  }

  #applyAxisStyling(entry: DatumAxisEntry): void {
    const isSelected = entry.featureId === this.#selectedFeatureId;
    const color = isSelected ? DATUM_HIGHLIGHT_COLOR : DATUM_AXIS_DEFAULT_COLOR;
    entry.line.material.color.set(color);
    entry.cone.material.color.set(color);
  }

  #syncAllStyling(): void {
    for (const entry of this.#planes.values()) {
      this.#applyPlaneStyling(entry);
    }
    for (const entry of this.#axes.values()) {
      this.#applyAxisStyling(entry);
    }
  }

  setEvaluation(evaluation: DocumentEvaluation, selectedFeatureId: FeatureId | null): void {
    this.#clearEntries();
    this.#selectedFeatureId = selectedFeatureId;

    const planeSize = computeDatumPlaneSize(evaluation.boundingBox);
    const axisSpan = computeDatumAxisSpan(evaluation.boundingBox);

    for (const feature of evaluation.features) {
      if (
        !feature.visible ||
        feature.suppressed ||
        feature.suppressedByDependency ||
        feature.rolledBack
      ) {
        continue;
      }

      if (feature.kind === 'datumPlane' && feature.frame !== null) {
        const entry = this.#buildDatumPlane(feature.id, feature.name, feature.frame, planeSize);
        if (entry !== null) {
          this.#applyPlaneStyling(entry);
          this.group.add(entry.group);
          this.#planes.set(feature.id, entry);
          this.#planePickTargets.push(entry.quadMesh);
          this.#allPickTargets.push(entry.quadMesh);
        }
      } else if (feature.kind === 'datumAxis' && feature.axis !== null) {
        const entry = this.#buildDatumAxis(feature.id, feature.name, feature.axis, axisSpan);
        if (entry !== null) {
          this.#applyAxisStyling(entry);
          this.group.add(entry.group);
          this.#axes.set(feature.id, entry);
          this.#allPickTargets.push(entry.hitbox);
        }
      }
    }

    if (this.#hoveredDatumPlaneId !== null && !this.#planes.has(this.#hoveredDatumPlaneId)) {
      this.#hoveredDatumPlaneId = null;
    }

    this.group.updateMatrixWorld(true);
  }

  setSelectedFeature(featureId: FeatureId | null): void {
    if (this.#selectedFeatureId === featureId) {
      return;
    }
    this.#selectedFeatureId = featureId;
    this.#syncAllStyling();
  }

  setHoveredDatumPlane(featureId: FeatureId | null): void {
    if (this.#hoveredDatumPlaneId === featureId) {
      return;
    }
    this.#hoveredDatumPlaneId = featureId;
    for (const entry of this.#planes.values()) {
      this.#applyPlaneStyling(entry);
    }
  }

  setPickMode(active: boolean): void {
    this.#pickMode = active;
    if (!active) {
      this.#hoveredDatumPlaneId = null;
    }
    for (const entry of this.#planes.values()) {
      this.#applyPlaneStyling(entry);
    }
  }

  getDatumPlanePickTargets(): readonly THREE.Object3D[] {
    return this.#planePickTargets;
  }

  getAllPickTargets(): readonly THREE.Object3D[] {
    return this.#allPickTargets;
  }

  resolveDatumPlaneHit(object: THREE.Object3D): DatumPlaneHit | null {
    let cur: THREE.Object3D | null = object;
    while (cur !== null) {
      if (cur.userData['datumKind'] === 'datumPlane') {
        const featureId = cur.userData['featureId'] as FeatureId | undefined;
        const featureName = cur.userData['featureName'] as string | undefined;
        const frame = cur.userData['frame'] as SketchPlaneFrame | undefined;
        if (featureId !== undefined && featureName !== undefined && frame !== undefined) {
          return { featureId, featureName, frame };
        }
      }
      cur = cur.parent;
    }
    return null;
  }

  resolveFeatureId(object: THREE.Object3D): FeatureId | null {
    let cur: THREE.Object3D | null = object;
    while (cur !== null) {
      const datumKind = cur.userData['datumKind'];
      if (datumKind === 'datumPlane' || datumKind === 'datumAxis') {
        const featureId = cur.userData['featureId'] as FeatureId | undefined;
        if (featureId !== undefined) {
          return featureId;
        }
      }
      cur = cur.parent;
    }
    return null;
  }

  dispose(): void {
    this.#clearEntries();
    this.#selectedFeatureId = null;
    this.#hoveredDatumPlaneId = null;
    this.#pickMode = false;
  }
}
