/**
 * Skiving zones & leathercraft hardware hole preset library (`OR-06`, ADR 006 §3, R2 §3.4).
 *
 * Pure headless TypeScript: generates inward skiving zone polygons (`score`/`pen` layer),
 * folded-edge crease lines (`crease` layer), and exact 2D `cut` hole/slot contours +
 * `construction` cap-clearance rings for all 11 leathercraft hardware presets.
 */

import {
  createClipper2PolygonKernel,
  ensurePolygonWinding,
  signedPolygonArea,
  type Polygon2D,
  type Polygon2DKernel,
} from '@sjcad/interchange';
import type { Point2D } from '../stitch-line.js';
import {
  LeatherPatternError,
  type FoldCreaseSegment,
  type HardwareMarker,
  type HardwarePresetKind,
  type SkivingZone,
} from './pattern-schema.js';

export interface HardwarePresetDefaults {
  readonly preset: HardwarePresetKind;
  readonly label: string;
  readonly primaryDiameterMm: number;
  readonly slotLengthMm?: number | undefined;
  readonly prongSpacingMm?: number | undefined;
  readonly prongSlotWidthMm?: number | undefined;
  readonly capOuterDiameterMm?: number | undefined;
}

/** Standard leathercraft hardware hole & clearance defaults (mm). */
export const HARDWARE_PRESET_SPECS: Readonly<Record<HardwarePresetKind, HardwarePresetDefaults>> =
  Object.freeze({
    'rivet-double-cap': Object.freeze({
      preset: 'rivet-double-cap',
      label: 'Double-Cap Rivet',
      primaryDiameterMm: 3.0,
      capOuterDiameterMm: 9.0,
    }),
    'rivet-copper': Object.freeze({
      preset: 'rivet-copper',
      label: '#9 Copper Rivet & Burr',
      primaryDiameterMm: 3.6,
      capOuterDiameterMm: 12.0,
    }),
    'chicago-screw': Object.freeze({
      preset: 'chicago-screw',
      label: 'Chicago Screw (3/16 in Post)',
      primaryDiameterMm: 5.0,
      capOuterDiameterMm: 10.0,
    }),
    'snap-line-20': Object.freeze({
      preset: 'snap-line-20',
      label: 'Line 20 Snap Fastener',
      primaryDiameterMm: 3.2,
      capOuterDiameterMm: 12.7,
    }),
    'snap-line-24': Object.freeze({
      preset: 'snap-line-24',
      label: 'Line 24 Heavy Snap Fastener',
      primaryDiameterMm: 3.8,
      capOuterDiameterMm: 15.0,
    }),
    'snap-magnetic': Object.freeze({
      preset: 'snap-magnetic',
      label: 'Magnetic Snap (Twin Prong Slots)',
      primaryDiameterMm: 2.0,
      slotLengthMm: 4.5,
      prongSpacingMm: 12.0,
      prongSlotWidthMm: 2.0,
      capOuterDiameterMm: 18.0,
    }),
    'buckle-prong-slot': Object.freeze({
      preset: 'buckle-prong-slot',
      label: 'Buckle Prong Oblong Slot',
      primaryDiameterMm: 4.5,
      slotLengthMm: 22.0,
    }),
    'sam-browne-stud': Object.freeze({
      preset: 'sam-browne-stud',
      label: 'Sam Browne Stud',
      primaryDiameterMm: 4.0,
      capOuterDiameterMm: 10.0,
    }),
    'grommet-eyelet': Object.freeze({
      preset: 'grommet-eyelet',
      label: '#0 Grommet / Eyelet',
      primaryDiameterMm: 6.35,
      capOuterDiameterMm: 12.7,
    }),
    'custom-round': Object.freeze({
      preset: 'custom-round',
      label: 'Custom Round Hole',
      primaryDiameterMm: 4.0,
    }),
    'custom-oblong': Object.freeze({
      preset: 'custom-oblong',
      label: 'Custom Oblong Slot',
      primaryDiameterMm: 3.5,
      slotLengthMm: 10.0,
    }),
  });

function rotateAndTranslate(
  localPt: Point2D,
  center: Point2D,
  cosA: number,
  sinA: number,
): Point2D {
  return [
    center[0] + localPt[0] * cosA - localPt[1] * sinA,
    center[1] + localPt[0] * sinA + localPt[1] * cosA,
  ];
}

function buildCircleRing(
  center: Point2D,
  diameterMm: number,
  wantCcw: boolean,
  segments = 32,
): readonly Point2D[] {
  const r = diameterMm * 0.5;
  const pts: Point2D[] = [];
  for (let i = 0; i < segments; i += 1) {
    const theta = (2 * Math.PI * i) / segments;
    pts.push([center[0] + r * Math.cos(theta), center[1] + r * Math.sin(theta)]);
  }
  return ensurePolygonWinding(pts, wantCcw);
}

function buildOblongSlotRing(
  center: Point2D,
  slotLengthMm: number,
  slotWidthMm: number,
  rotationRad: number,
  wantCcw: boolean,
  arcSteps = 16,
): readonly Point2D[] {
  const r = slotWidthMm * 0.5;
  const halfStraight = Math.max(0, (slotLengthMm - slotWidthMm) * 0.5);
  if (halfStraight <= 1e-9) {
    return buildCircleRing(center, slotWidthMm, wantCcw, arcSteps * 2);
  }
  const cosA = Math.cos(rotationRad);
  const sinA = Math.sin(rotationRad);
  const localPts: Point2D[] = [];
  // Right semicircle: -pi/2 -> +pi/2 around (+halfStraight, 0)
  for (let i = 0; i <= arcSteps; i += 1) {
    const theta = -Math.PI * 0.5 + (Math.PI * i) / arcSteps;
    localPts.push([halfStraight + r * Math.cos(theta), r * Math.sin(theta)]);
  }
  // Left semicircle: +pi/2 -> 3*pi/2 around (-halfStraight, 0)
  for (let i = 0; i <= arcSteps; i += 1) {
    const theta = Math.PI * 0.5 + (Math.PI * i) / arcSteps;
    localPts.push([-halfStraight + r * Math.cos(theta), r * Math.sin(theta)]);
  }
  const world = localPts.map((pt) => rotateAndTranslate(pt, center, cosA, sinA));
  return ensurePolygonWinding(world, wantCcw);
}

function buildRectRing(
  center: Point2D,
  localCenter: Point2D,
  widthMm: number,
  heightMm: number,
  rotationRad: number,
  wantCcw: boolean,
): readonly Point2D[] {
  const hw = widthMm * 0.5;
  const hh = heightMm * 0.5;
  const cosA = Math.cos(rotationRad);
  const sinA = Math.sin(rotationRad);
  const corners: readonly Point2D[] = [
    [localCenter[0] - hw, localCenter[1] - hh],
    [localCenter[0] + hw, localCenter[1] - hh],
    [localCenter[0] + hw, localCenter[1] + hh],
    [localCenter[0] - hw, localCenter[1] + hh],
  ];
  const world = corners.map((pt) => rotateAndTranslate(pt, center, cosA, sinA));
  return ensurePolygonWinding(world, wantCcw);
}

/**
 * Evaluate a `HardwareMarker` into exact CW 2D `cut` hole/slot contours and
 * CCW 2D `construction` cap-clearance circle contours.
 */
export function evaluateHardwareMarker(marker: HardwareMarker): HardwareMarker {
  if (!Number.isFinite(marker.position[0]) || !Number.isFinite(marker.position[1])) {
    throw new LeatherPatternError(
      'INVALID_HARDWARE_MARKER',
      `Hardware marker "${marker.id}" position contains non-finite coordinates.`,
    );
  }
  if (!Number.isFinite(marker.rotationDeg)) {
    throw new LeatherPatternError(
      'INVALID_HARDWARE_MARKER',
      `Hardware marker "${marker.id}" rotationDeg must be finite.`,
    );
  }
  if (!Number.isFinite(marker.primaryDiameterMm) || marker.primaryDiameterMm <= 0) {
    throw new LeatherPatternError(
      'INVALID_HARDWARE_MARKER',
      `Hardware marker "${marker.id}" primaryDiameterMm must be > 0; received ${String(marker.primaryDiameterMm)}.`,
    );
  }

  const rotRad = (marker.rotationDeg * Math.PI) / 180;
  const cutContours: (readonly Point2D[])[] = [];
  const clearanceContours: (readonly Point2D[])[] = [];

  if (marker.preset === 'snap-magnetic') {
    const spacing = marker.prongSpacingMm ?? HARDWARE_PRESET_SPECS['snap-magnetic'].prongSpacingMm ?? 12.0;
    const slotW = marker.prongSlotWidthMm ?? marker.primaryDiameterMm;
    const slotL = marker.slotLengthMm ?? HARDWARE_PRESET_SPECS['snap-magnetic'].slotLengthMm ?? 4.5;
    if (!Number.isFinite(spacing) || spacing <= 0 || !Number.isFinite(slotW) || slotW <= 0 || !Number.isFinite(slotL) || slotL <= 0) {
      throw new LeatherPatternError(
        'INVALID_HARDWARE_MARKER',
        `Magnetic snap "${marker.id}" requires positive prongSpacingMm, prongSlotWidthMm, and slotLengthMm.`,
      );
    }
    cutContours.push(
      buildRectRing(marker.position, [-spacing * 0.5, 0], slotW, slotL, rotRad, false),
      buildRectRing(marker.position, [spacing * 0.5, 0], slotW, slotL, rotRad, false),
    );
  } else if (
    marker.preset === 'buckle-prong-slot' ||
    marker.preset === 'custom-oblong' ||
    (marker.slotLengthMm !== undefined && marker.slotLengthMm > marker.primaryDiameterMm)
  ) {
    const slotLen = marker.slotLengthMm ?? HARDWARE_PRESET_SPECS['buckle-prong-slot'].slotLengthMm ?? 22.0;
    if (!Number.isFinite(slotLen) || slotLen < marker.primaryDiameterMm) {
      throw new LeatherPatternError(
        'INVALID_HARDWARE_MARKER',
        `Oblong hardware marker "${marker.id}" slotLengthMm (${String(slotLen)}) must be >= primaryDiameterMm (${String(marker.primaryDiameterMm)}).`,
      );
    }
    cutContours.push(
      buildOblongSlotRing(marker.position, slotLen, marker.primaryDiameterMm, rotRad, false),
    );
  } else {
    cutContours.push(buildCircleRing(marker.position, marker.primaryDiameterMm, false));
  }

  if (marker.capOuterDiameterMm !== undefined) {
    if (!Number.isFinite(marker.capOuterDiameterMm) || marker.capOuterDiameterMm <= 0) {
      throw new LeatherPatternError(
        'INVALID_HARDWARE_MARKER',
        `Hardware marker "${marker.id}" capOuterDiameterMm must be positive.`,
      );
    }
    clearanceContours.push(buildCircleRing(marker.position, marker.capOuterDiameterMm, true));
  }

  return {
    ...marker,
    cutContours,
    clearanceContours,
  };
}

/** Instantiate and evaluate a `HardwareMarker` from one of the 11 standard presets. */
export function createHardwareMarkerFromPreset(options: {
  readonly id: string;
  readonly preset: HardwarePresetKind;
  readonly position: Point2D;
  readonly rotationDeg?: number | undefined;
  readonly label?: string | undefined;
  readonly primaryDiameterMm?: number | undefined;
  readonly slotLengthMm?: number | undefined;
  readonly prongSpacingMm?: number | undefined;
  readonly prongSlotWidthMm?: number | undefined;
  readonly capOuterDiameterMm?: number | undefined;
}): HardwareMarker {
  const defaults = HARDWARE_PRESET_SPECS[options.preset];
  const raw: HardwareMarker = {
    id: options.id,
    label: options.label ?? defaults.label,
    preset: options.preset,
    position: options.position,
    rotationDeg: options.rotationDeg ?? 0,
    primaryDiameterMm: options.primaryDiameterMm ?? defaults.primaryDiameterMm,
    ...(options.slotLengthMm !== undefined
      ? { slotLengthMm: options.slotLengthMm }
      : defaults.slotLengthMm !== undefined
        ? { slotLengthMm: defaults.slotLengthMm }
        : {}),
    ...(options.prongSpacingMm !== undefined
      ? { prongSpacingMm: options.prongSpacingMm }
      : defaults.prongSpacingMm !== undefined
        ? { prongSpacingMm: defaults.prongSpacingMm }
        : {}),
    ...(options.prongSlotWidthMm !== undefined
      ? { prongSlotWidthMm: options.prongSlotWidthMm }
      : defaults.prongSlotWidthMm !== undefined
        ? { prongSlotWidthMm: defaults.prongSlotWidthMm }
        : {}),
    ...(options.capOuterDiameterMm !== undefined
      ? { capOuterDiameterMm: options.capOuterDiameterMm }
      : defaults.capOuterDiameterMm !== undefined
        ? { capOuterDiameterMm: defaults.capOuterDiameterMm }
        : {}),
  };
  return evaluateHardwareMarker(raw);
}

/**
 * Evaluate a `SkivingZone` along selected edges of a CCW pattern contour, generating
 * clipped inward zone boundary polygons (`score`/`pen` layer) and optional fold-crease
 * segments (`crease` layer for `'folded-edge'` skiving).
 */
export function evaluateSkivingZone(
  contourInput: readonly Point2D[],
  zone: SkivingZone,
  options?: {
    readonly edgeIds?: readonly string[] | undefined;
    readonly foldCreaseOffsetRatio?: number | undefined;
    readonly polygonKernel?: Polygon2DKernel | undefined;
  },
): SkivingZone {
  if (!Number.isFinite(zone.widthMm) || zone.widthMm <= 0) {
    throw new LeatherPatternError(
      'INVALID_SKIVING_ZONE',
      `Skiving zone "${zone.id}" widthMm must be positive and finite; received ${String(zone.widthMm)}.`,
    );
  }
  if (!Number.isFinite(zone.nominalThicknessMm) || zone.nominalThicknessMm <= 0) {
    throw new LeatherPatternError(
      'INVALID_SKIVING_ZONE',
      `Skiving zone "${zone.id}" nominalThicknessMm must be positive and finite.`,
    );
  }
  if (
    !Number.isFinite(zone.targetEdgeThicknessMm) ||
    zone.targetEdgeThicknessMm < 0 ||
    zone.targetEdgeThicknessMm > zone.nominalThicknessMm
  ) {
    throw new LeatherPatternError(
      'INVALID_SKIVING_ZONE',
      `Skiving zone "${zone.id}" targetEdgeThicknessMm (${String(zone.targetEdgeThicknessMm)}) must be in [0, ${String(zone.nominalThicknessMm)}].`,
    );
  }
  if (contourInput.length < 3 || Math.abs(signedPolygonArea(contourInput)) <= 1e-9) {
    throw new LeatherPatternError(
      'INVALID_CONTOUR',
      `Cannot evaluate skiving zone "${zone.id}" on degenerate contour.`,
    );
  }

  const contourCcw = ensurePolygonWinding(contourInput, true);
  const kernel = options?.polygonKernel ?? createClipper2PolygonKernel();
  const targetEdgeSet = new Set(zone.edgeIds);
  const selectAll = targetEdgeSet.size === 0;
  const foldRatio = options?.foldCreaseOffsetRatio ?? 0.5;

  const stripQuads: Polygon2D[] = [];
  const creaseSegments: FoldCreaseSegment[] = [];
  const n = contourCcw.length;

  for (let i = 0; i < n; i += 1) {
    const edgeId = options?.edgeIds?.[i] ?? `edge-${String(i)}`;
    if (!selectAll && !targetEdgeSet.has(edgeId)) continue;

    const p0 = contourCcw[i]!;
    const p1 = contourCcw[(i + 1) % n]!;
    const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    if (len <= 1e-9) continue;

    const tx = (p1[0] - p0[0]) / len;
    const ty = (p1[1] - p0[1]) / len;
    // Inward unit normal for CCW contour is left normal (-ty, tx)
    const inX = -ty;
    const inY = tx;

    const q2: Point2D = [p1[0] + inX * zone.widthMm, p1[1] + inY * zone.widthMm];
    const q3: Point2D = [p0[0] + inX * zone.widthMm, p0[1] + inY * zone.widthMm];
    stripQuads.push(ensurePolygonWinding([p0, p1, q2, q3], true));

    if (zone.profile === 'folded-edge') {
      const creaseOff = zone.widthMm * foldRatio;
      creaseSegments.push({
        id: `${zone.id}-${edgeId}-fold`,
        start: [p0[0] + inX * creaseOff, p0[1] + inY * creaseOff],
        end: [p1[0] + inX * creaseOff, p1[1] + inY * creaseOff],
        label: `Folded-edge crease (${edgeId})`,
      });
    }
  }

  if (stripQuads.length === 0) {
    return {
      ...zone,
      zonePolygons: [],
      creaseSegments,
    };
  }

  const unified = kernel.booleanOp('union', stripQuads, [], 'positive');
  const clipped = kernel.booleanOp('intersection', unified, [contourCcw], 'non-zero');
  const zonePolygons = clipped
    .filter((ring) => ring.length >= 3 && Math.abs(signedPolygonArea(ring)) > 1e-6)
    .map((ring) => ensurePolygonWinding(ring, true));

  return {
    ...zone,
    zonePolygons,
    creaseSegments,
  };
}
