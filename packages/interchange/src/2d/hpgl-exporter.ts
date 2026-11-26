/**
 * Headless HPGL / PLT Exporter & Back-Plotter (`M4.4`, `X-14`, `K-08`).
 *
 * Implements R4 §3.2 & §4.2.1:
 * - Canonical `40 plu/mm` (`1016 plu/in`, `1 plu = 0.025 mm`), right-handed `+X` right / `+Y` up
 * - Deterministic signed-integer quantization (`<= 0.0125 mm` per coordinate) with `normalizeZero`
 * - Grammar: `IN;`, `PA;`, `SP<n>;` (+ optional `VS<v>;` / `FS<f>;`), `PU<x>,<y>;`, `PD<x1>,<y1>,...;`, `PU;SP0;`
 * - Default leather plotter tool-slot mapping: `pen -> SP1`, `crease -> SP2`, `stitch -> SP3`,
 *   `knife`/`cut -> SP4` (honoring `Layer2D.hpglPenOverride` and `options.toolSlotMap`)
 * - Cut-priority layer ordering (`LAYER_CUT_PRIORITY`) + inner-holes-before-outer contour ordering
 * - Optional drag-knife or tangential-knife kinematic compensation on cutting layers (`cut`/`knife`)
 * - Deterministic `parseHpgl` back-plotter reconstructing pen-grouped polylines in canonical mm
 *
 * Strictly headless pure TypeScript (zero DOM/Three.js/external deps), LF line endings.
 */

import type { Vec2 } from '@sjcad/kernel';
import {
  LAYER_CUT_PRIORITY,
  computeDocumentBounds,
  discretizeCurve,
  dist2D,
  normalizeContourWinding,
  normalizeZero,
  sortContoursInnerBeforeOuter,
  type Contour2D,
  type Export2DDocument,
  type Export2DResult,
  type ExportDiagnostic,
  type Layer2D,
  type OperationLayer,
} from './export-2d-ir.js';
import {
  compensateContourForKnife,
  validateKnifeCompensationOptions,
  type KnifeCompensationOptions,
} from './knife-kinematics.js';
import type { Bounds2D } from './polygon-kernel.js';

/** Standard HPGL plotter resolution: 40 plotter units / mm = 1016 plu / inch (1 plu = 0.025 mm). */
export const DEFAULT_HPGL_UNITS_PER_MM = 40;

/** Default curve linearization chord tolerance in mm (1 plu = 0.025 mm). */
export const DEFAULT_HPGL_CHORD_TOLERANCE_MM = 0.025;

/** Per-tool HPGL plotter channel parameters (R4 §3.2). */
export interface HpglToolSlotConfig {
  /** HPGL pen/tool slot number (`1..8` -> `SP<n>;`). */
  readonly penNumber: number;
  /** Optional pen velocity in cm/s (`VS<v>;`). */
  readonly velocityCmPerSec?: number | undefined;
  /** Optional pen/blade force in grams or controller force units (`FS<f>;`). */
  readonly forceGrams?: number | undefined;
}

/** Default leather plotter tool-slot mapping (R4 §4.2.1). */
export const DEFAULT_HPGL_TOOL_SLOTS: Readonly<Record<OperationLayer, HpglToolSlotConfig>> =
  Object.freeze({
    pen: Object.freeze({ penNumber: 1 }),
    crease: Object.freeze({ penNumber: 2 }),
    stitch: Object.freeze({ penNumber: 3 }),
    knife: Object.freeze({ penNumber: 4 }),
    cut: Object.freeze({ penNumber: 4 }),
    engrave: Object.freeze({ penNumber: 5 }),
    score: Object.freeze({ penNumber: 6 }),
    construction: Object.freeze({ penNumber: 7 }),
  });

/** Options for HPGL / PLT export (R4 §3.2). */
export interface HpglExportOptions {
  /** Plotter units per mm (default: `40`, i.e. `1016 plu/in`). */
  readonly unitsPerMm?: number | undefined;
  /** Maximum chord error in mm when linearizing curves to `PD` vectors (default: `0.025`). */
  readonly chordToleranceMm?: number | undefined;
  /** Optional drag-knife or tangential-knife kinematic compensation applied to `cut` & `knife` layers. */
  readonly knifeCompensation?: KnifeCompensationOptions | undefined;
  /** Optional per-operation HPGL tool slot overrides. */
  readonly toolSlotMap?: Readonly<Partial<Record<OperationLayer, HpglToolSlotConfig>>> | undefined;
  /** Optional plotter origin offset `[originXMm, originYMm]` subtracted before PLU scaling (default: `[0, 0]`). */
  readonly originOffsetMm?: readonly [number, number] | undefined;
  /** Sort inner holes before enclosing outer contours (default: `true`). */
  readonly orderInnerBeforeOuter?: boolean | undefined;
  /** Include non-output `construction` layer (default: `false`). */
  readonly includeConstruction?: boolean | undefined;
}

/** Options for the `parseHpgl` back-plotter. */
export interface HpglParseOptions {
  /** Plotter units per mm used to convert PLU back to canonical mm (default: `40`). */
  readonly unitsPerMm?: number | undefined;
  /** Origin offset `[originXMm, originYMm]` added back after dividing by `unitsPerMm` (default: `[0, 0]`). */
  readonly originOffsetMm?: readonly [number, number] | undefined;
}

/** Single continuous pen-down stroke parsed from an HPGL stream. */
export interface HpglParsedStroke {
  readonly penNumber: number;
  readonly velocityCmPerSec?: number | undefined;
  readonly forceGrams?: number | undefined;
  /** Reconstructed canonical mm coordinates. */
  readonly pointsMm: readonly Vec2[];
  /** Raw integer PLU coordinates parsed from the HPGL stream. */
  readonly pointsPlu: readonly Vec2[];
}

/** Structured result returned by `parseHpgl`. */
export interface HpglParseResult {
  readonly unitsPerMm: number;
  readonly originOffsetMm: Vec2;
  readonly hasInit: boolean;
  readonly hasAbsoluteMode: boolean;
  readonly endsWithPenPark: boolean;
  /** Sorted unique non-zero pen numbers used in the HPGL stream. */
  readonly penNumbersUsed: readonly number[];
  readonly strokes: readonly HpglParsedStroke[];
  readonly strokesByPen: Readonly<Record<number, readonly HpglParsedStroke[]>>;
  readonly statementCount: number;
  readonly errors: readonly string[];
}

function validatePenNumber(penNumber: number, context: string): void {
  if (!Number.isInteger(penNumber) || penNumber < 1 || penNumber > 8) {
    throw new RangeError(
      `${context} penNumber must be an integer in 1..8, received ${String(penNumber)}.`,
    );
  }
}

function validateToolSlotConfig(config: HpglToolSlotConfig, context: string): void {
  validatePenNumber(config.penNumber, context);
  if (
    config.velocityCmPerSec !== undefined &&
    (!Number.isFinite(config.velocityCmPerSec) || config.velocityCmPerSec <= 0)
  ) {
    throw new RangeError(
      `${context} velocityCmPerSec must be a positive finite number, received ${String(config.velocityCmPerSec)}.`,
    );
  }
  if (
    config.forceGrams !== undefined &&
    (!Number.isFinite(config.forceGrams) || config.forceGrams <= 0)
  ) {
    throw new RangeError(
      `${context} forceGrams must be a positive finite number, received ${String(config.forceGrams)}.`,
    );
  }
}

function formatHpglScalar(value: number): string {
  const rounded = normalizeZero(Number(value.toFixed(2)));
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

function quantizeCoord(coordMm: number, originMm: number, unitsPerMm: number): number {
  if (!Number.isFinite(coordMm)) {
    throw new RangeError(`Cannot quantize non-finite coordinate: ${String(coordMm)}.`);
  }
  return normalizeZero(Math.round((coordMm - originMm) * unitsPerMm));
}

function discretizeContourToStrokes(
  contour: Contour2D,
  chordTolMm: number,
  diagnostics: ExportDiagnostic[],
): readonly (readonly Vec2[])[] {
  if (contour.curves.length === 0) {
    diagnostics.push({
      severity: 'warning',
      code: 'DEGENERATE_CURVE_SKIPPED',
      contourId: contour.id,
      message: `Skipped empty contour "${contour.id}" in HPGL export.`,
    });
    return [];
  }

  const pts: Vec2[] = [];
  for (const curve of contour.curves) {
    const segPts = discretizeCurve(curve, chordTolMm);
    for (const pt of segPts) {
      const prev = pts[pts.length - 1];
      if (prev === undefined || dist2D(prev, pt) > 1e-11) {
        pts.push([normalizeZero(pt[0]), normalizeZero(pt[1])]);
      }
    }
  }

  if (pts.length < 2) {
    diagnostics.push({
      severity: 'warning',
      code: 'DEGENERATE_CURVE_SKIPPED',
      contourId: contour.id,
      message: `Skipped degenerate contour "${contour.id}" with fewer than 2 points in HPGL export.`,
    });
    return [];
  }

  if (contour.closed && dist2D(pts[0]!, pts[pts.length - 1]!) > 1e-11) {
    pts.push(pts[0]!);
  }

  return [pts];
}

function resolveLayerToolSlot(
  layer: Layer2D,
  toolSlotMap?: Readonly<Partial<Record<OperationLayer, HpglToolSlotConfig>>>,
): HpglToolSlotConfig {
  const base = toolSlotMap?.[layer.operation] ?? DEFAULT_HPGL_TOOL_SLOTS[layer.operation];
  const resolved: HpglToolSlotConfig =
    layer.hpglPenOverride !== undefined
      ? {
          penNumber: layer.hpglPenOverride,
          velocityCmPerSec: base.velocityCmPerSec,
          forceGrams: base.forceGrams,
        }
      : base;
  validateToolSlotConfig(resolved, `Layer "${layer.name}" (${layer.operation})`);
  return resolved;
}

function computeStrokePathLengthMm(points: readonly Vec2[]): number {
  let len = 0;
  for (let i = 1; i < points.length; i += 1) {
    len += dist2D(points[i - 1]!, points[i]!);
  }
  return len;
}

function updateBoundsWithPoints(
  bounds: { minX: number; minY: number; maxX: number; maxY: number; hasPoints: boolean },
  points: readonly Vec2[],
): void {
  for (const pt of points) {
    if (pt[0] < bounds.minX) bounds.minX = pt[0];
    if (pt[1] < bounds.minY) bounds.minY = pt[1];
    if (pt[0] > bounds.maxX) bounds.maxX = pt[0];
    if (pt[1] > bounds.maxY) bounds.maxY = pt[1];
    bounds.hasPoints = true;
  }
}

/**
 * Serialize a canonical `Export2DDocument` into deterministic `40 plu/mm` HPGL/PLT output
 * (`mimeType: 'application/vnd.hp-hpgl'`), with optional drag/tangential knife kinematics (`X-14`, `K-08`).
 */
export function exportToHpgl(
  doc: Export2DDocument,
  options?: HpglExportOptions,
): Export2DResult {
  const unitsPerMm = options?.unitsPerMm ?? DEFAULT_HPGL_UNITS_PER_MM;
  if (!Number.isFinite(unitsPerMm) || unitsPerMm <= 0) {
    throw new RangeError(
      `HPGL unitsPerMm must be a positive finite number, received ${String(unitsPerMm)}.`,
    );
  }

  const chordTolMm = options?.chordToleranceMm ?? DEFAULT_HPGL_CHORD_TOLERANCE_MM;
  if (!Number.isFinite(chordTolMm) || chordTolMm <= 0) {
    throw new RangeError(
      `HPGL chordToleranceMm must be a positive finite number, received ${String(chordTolMm)}.`,
    );
  }

  const originOffsetMm = options?.originOffsetMm ?? ([0, 0] as const);
  if (!Number.isFinite(originOffsetMm[0]) || !Number.isFinite(originOffsetMm[1])) {
    throw new RangeError(
      `HPGL originOffsetMm must contain finite numbers, received [${String(originOffsetMm[0])}, ${String(originOffsetMm[1])}].`,
    );
  }

  if (options?.knifeCompensation !== undefined) {
    validateKnifeCompensationOptions(options.knifeCompensation);
  }

  const includeConstruction = options?.includeConstruction ?? false;
  const orderInnerBeforeOuter = options?.orderInnerBeforeOuter ?? true;

  const activeLayers = doc.layers
    .filter((layer) => includeConstruction || layer.operation !== 'construction')
    .map((layer, index) => ({ layer, index }))
    .sort((a, b) => {
      const pa = LAYER_CUT_PRIORITY[a.layer.operation];
      const pb = LAYER_CUT_PRIORITY[b.layer.operation];
      return pa !== pb ? pa - pb : a.index - b.index;
    })
    .map((entry) => entry.layer);

  const diagnostics: ExportDiagnostic[] = [];
  const lines: string[] = ['IN;', 'PA;'];

  let contourCount = 0;
  let closedContourCount = 0;
  let totalPathLengthMm = 0;
  const emittedBounds = {
    minX: Number.POSITIVE_INFINITY,
    minY: Number.POSITIVE_INFINITY,
    maxX: Number.NEGATIVE_INFINITY,
    maxY: Number.NEGATIVE_INFINITY,
    hasPoints: false,
  };

  let activePenNumber: number | null = null;
  let activeVelocity: number | undefined = undefined;
  let activeForce: number | undefined = undefined;

  for (const layer of activeLayers) {
    const toolSlot = resolveLayerToolSlot(layer, options?.toolSlotMap);
    const normalizedContours = layer.contours.map((c) => normalizeContourWinding(c, chordTolMm));
    const orderedContours = orderInnerBeforeOuter
      ? sortContoursInnerBeforeOuter(normalizedContours)
      : normalizedContours;

    const isCuttingLayer = layer.operation === 'cut' || layer.operation === 'knife';
    const layerStrokeGroups: (readonly Vec2[])[] = [];

    for (const contour of orderedContours) {
      let strokes: readonly (readonly Vec2[])[];
      if (isCuttingLayer && options?.knifeCompensation !== undefined) {
        const comp = compensateContourForKnife(contour, options.knifeCompensation, chordTolMm);
        diagnostics.push(...comp.diagnostics);
        strokes = comp.strokes;
      } else {
        strokes = discretizeContourToStrokes(contour, chordTolMm, diagnostics);
      }

      if (strokes.length === 0) {
        continue;
      }

      contourCount += 1;
      if (contour.closed) {
        closedContourCount += 1;
      }

      for (const stroke of strokes) {
        totalPathLengthMm += computeStrokePathLengthMm(stroke);
        updateBoundsWithPoints(emittedBounds, stroke);
        layerStrokeGroups.push(stroke);
      }
    }

    if (layerStrokeGroups.length === 0) {
      continue;
    }

    const toolChanged =
      activePenNumber !== toolSlot.penNumber ||
      activeVelocity !== toolSlot.velocityCmPerSec ||
      activeForce !== toolSlot.forceGrams;

    if (toolChanged) {
      const setupParts: string[] = [`SP${String(toolSlot.penNumber)};`];
      if (toolSlot.velocityCmPerSec !== undefined) {
        setupParts.push(`VS${formatHpglScalar(toolSlot.velocityCmPerSec)};`);
      }
      if (toolSlot.forceGrams !== undefined) {
        setupParts.push(`FS${formatHpglScalar(toolSlot.forceGrams)};`);
      }
      lines.push(setupParts.join(''));
      activePenNumber = toolSlot.penNumber;
      activeVelocity = toolSlot.velocityCmPerSec;
      activeForce = toolSlot.forceGrams;
    }

    for (const stroke of layerStrokeGroups) {
      const pluPts: Vec2[] = [];
      for (const pt of stroke) {
        const qx = quantizeCoord(pt[0], originOffsetMm[0], unitsPerMm);
        const qy = quantizeCoord(pt[1], originOffsetMm[1], unitsPerMm);
        const prev = pluPts[pluPts.length - 1];
        if (prev === undefined || prev[0] !== qx || prev[1] !== qy) {
          pluPts.push([qx, qy]);
        }
      }
      if (pluPts.length < 2) {
        continue;
      }
      const start = pluPts[0]!;
      lines.push(`PU${String(start[0])},${String(start[1])};`);
      const coords: string[] = [];
      for (let i = 1; i < pluPts.length; i += 1) {
        const p = pluPts[i]!;
        coords.push(`${String(p[0])},${String(p[1])}`);
      }
      lines.push(`PD${coords.join(',')};`);
    }
  }

  lines.push('PU;SP0;');

  const boundingBoxMm: Bounds2D = emittedBounds.hasPoints
    ? {
        min: [normalizeZero(emittedBounds.minX), normalizeZero(emittedBounds.minY)],
        max: [normalizeZero(emittedBounds.maxX), normalizeZero(emittedBounds.maxY)],
      }
    : computeDocumentBounds(activeLayers, chordTolMm);

  return {
    content: `${lines.join('\n')}\n`,
    mimeType: 'application/vnd.hp-hpgl',
    diagnostics,
    stats: {
      contourCount,
      closedContourCount,
      totalPathLengthMm,
      boundingBoxMm,
    },
  };
}

// ---------------------------------------------------------------------------
// HPGL / PLT Parser & Back-Plotter
// ---------------------------------------------------------------------------

function parseCoordinatePairs(argText: string, cmdName: string, errors: string[]): Vec2[] {
  const trimmed = argText.trim();
  if (trimmed.length === 0) {
    return [];
  }
  const tokens = trimmed.split(/[\s,]+/).filter((t) => t.length > 0);
  if (tokens.length % 2 !== 0) {
    errors.push(`${cmdName} command has odd coordinate count (${String(tokens.length)}).`);
  }
  const pairs: Vec2[] = [];
  for (let i = 0; i + 1 < tokens.length; i += 2) {
    const x = Number(tokens[i]);
    const y = Number(tokens[i + 1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      errors.push(`${cmdName} command contains non-numeric coordinates "${tokens[i]},${tokens[i + 1]}".`);
      continue;
    }
    pairs.push([normalizeZero(x), normalizeZero(y)]);
  }
  return pairs;
}

/**
 * Parse an HPGL/PLT command stream back into typed pen-grouped polylines in canonical `mm`
 * plus grammar validity flags (`hasInit`, `hasAbsoluteMode`, `endsWithPenPark`, `penNumbersUsed`).
 */
export function parseHpgl(content: string, options?: HpglParseOptions): HpglParseResult {
  const unitsPerMm = options?.unitsPerMm ?? DEFAULT_HPGL_UNITS_PER_MM;
  if (!Number.isFinite(unitsPerMm) || unitsPerMm <= 0) {
    throw new RangeError(
      `HPGL parse unitsPerMm must be a positive finite number, received ${String(unitsPerMm)}.`,
    );
  }
  const originOffsetMm: Vec2 = options?.originOffsetMm
    ? [options.originOffsetMm[0], options.originOffsetMm[1]]
    : [0, 0];
  if (!Number.isFinite(originOffsetMm[0]) || !Number.isFinite(originOffsetMm[1])) {
    throw new RangeError('HPGL parse originOffsetMm must contain finite numbers.');
  }

  const rawStatements = content
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  let hasInit = false;
  let hasAbsoluteMode = false;
  let activePen = 0;
  let activeVelocity: number | undefined = undefined;
  let activeForce: number | undefined = undefined;
  let penDown = false;
  let currentPlu: Vec2 | null = null;

  const strokes: HpglParsedStroke[] = [];
  const errors: string[] = [];
  const pensUsedSet = new Set<number>();
  const commandHistory: string[] = [];

  let currentStrokePlu: Vec2[] = [];

  const toMm = (plu: Vec2): Vec2 => [
    normalizeZero(originOffsetMm[0] + plu[0] / unitsPerMm),
    normalizeZero(originOffsetMm[1] + plu[1] / unitsPerMm),
  ];

  const flushStroke = (): void => {
    if (currentStrokePlu.length >= 2) {
      strokes.push({
        penNumber: activePen,
        velocityCmPerSec: activeVelocity,
        forceGrams: activeForce,
        pointsPlu: currentStrokePlu,
        pointsMm: currentStrokePlu.map(toMm),
      });
    }
    currentStrokePlu = [];
  };

  for (const stmt of rawStatements) {
    const match = /^([A-Za-z]{2})(.*)$/s.exec(stmt);
    if (match === null) {
      errors.push(`Unrecognized HPGL statement: "${stmt}".`);
      continue;
    }
    const op = match[1]!.toUpperCase();
    const arg = match[2]!.trim();
    commandHistory.push(`${op}${arg}`);

    switch (op) {
      case 'IN': {
        flushStroke();
        hasInit = true;
        penDown = false;
        activePen = 0;
        activeVelocity = undefined;
        activeForce = undefined;
        currentPlu = [0, 0];
        break;
      }
      case 'PA': {
        hasAbsoluteMode = true;
        if (arg.length > 0) {
          const pairs = parseCoordinatePairs(arg, 'PA', errors);
          for (const pt of pairs) {
            if (penDown) {
              if (currentStrokePlu.length === 0 && currentPlu !== null) {
                currentStrokePlu.push(currentPlu);
              }
              currentStrokePlu.push(pt);
            }
            currentPlu = pt;
          }
        }
        break;
      }
      case 'SP': {
        flushStroke();
        penDown = false;
        const pen = arg.length === 0 ? 0 : Number(arg);
        if (!Number.isInteger(pen) || pen < 0) {
          errors.push(`Invalid SP pen number: "${arg}".`);
          break;
        }
        activePen = pen;
        if (pen > 0) {
          pensUsedSet.add(pen);
        }
        break;
      }
      case 'VS': {
        if (arg.length === 0) {
          activeVelocity = undefined;
        } else {
          const v = Number(arg);
          if (!Number.isFinite(v) || v <= 0) {
            errors.push(`Invalid VS velocity value: "${arg}".`);
          } else {
            activeVelocity = v;
          }
        }
        break;
      }
      case 'FS': {
        if (arg.length === 0) {
          activeForce = undefined;
        } else {
          const f = Number(arg);
          if (!Number.isFinite(f) || f <= 0) {
            errors.push(`Invalid FS force value: "${arg}".`);
          } else {
            activeForce = f;
          }
        }
        break;
      }
      case 'PU': {
        flushStroke();
        penDown = false;
        if (arg.length > 0) {
          const pairs = parseCoordinatePairs(arg, 'PU', errors);
          if (pairs.length > 0) {
            currentPlu = pairs[pairs.length - 1]!;
          }
        }
        break;
      }
      case 'PD': {
        if (!penDown) {
          penDown = true;
          currentStrokePlu = currentPlu !== null ? [currentPlu] : [];
        }
        if (arg.length > 0) {
          const pairs = parseCoordinatePairs(arg, 'PD', errors);
          for (const pt of pairs) {
            currentStrokePlu.push(pt);
            currentPlu = pt;
          }
        }
        break;
      }
      default: {
        errors.push(`Unsupported HPGL command "${op}".`);
        break;
      }
    }
  }

  flushStroke();

  const lastCmd = commandHistory[commandHistory.length - 1];
  const prevCmd = commandHistory[commandHistory.length - 2];
  const endsWithPenPark =
    lastCmd === 'SP0' &&
    prevCmd !== undefined &&
    prevCmd.startsWith('PU') &&
    !penDown &&
    activePen === 0;

  const strokesByPenMutable: Record<number, HpglParsedStroke[]> = {};
  for (const stroke of strokes) {
    const existing = strokesByPenMutable[stroke.penNumber];
    if (existing !== undefined) {
      existing.push(stroke);
    } else {
      strokesByPenMutable[stroke.penNumber] = [stroke];
    }
  }

  const penNumbersUsed = Array.from(pensUsedSet).sort((a, b) => a - b);

  return {
    unitsPerMm,
    originOffsetMm,
    hasInit,
    hasAbsoluteMode,
    endsWithPenPark,
    penNumbersUsed,
    strokes,
    strokesByPen: strokesByPenMutable,
    statementCount: rawStatements.length,
    errors,
  };
}
