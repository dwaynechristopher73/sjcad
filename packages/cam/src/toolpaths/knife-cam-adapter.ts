/**
 * Zero-Duplication Drag-Knife & Tangential-Knife CAM Bridge (`M7.1`, `C-10`).
 *
 * Wraps `@sjcad/interchange`'s verified `knife-kinematics.ts` (`compensateContourForKnife`,
 * `compensateDragKnifeContour`, `compensateTangentialKnifeContour`, `simulateDragKnifeTip`)
 * directly into controller-agnostic `CamProgram` / `ToolpathMove` IR (`<= 0.05 mm` tracking fidelity).
 */

import {
  compensateContourForKnife,
  simulateDragKnifeTip,
  type Contour2D,
  type DragKnifeSimulationResult,
  type KnifeCompensationOptions,
  type KnifeCompensationResult,
} from '@sjcad/interchange';
import {
  CamValidationError,
  validateCamToolDefinition,
  validatePositiveStep,
  type CamToolDefinition,
} from '../library/tool-library.js';
import {
  assembleCamProgram,
  computeToolpathMetrics,
  type CamOperationResult,
  type CamProgram,
  type CamSetupSpec,
  type ToolpathMove,
} from '../ir/cam-ir.js';

/** Configuration for lowering 2D contours through `@sjcad/interchange` knife kinematics into CAM IR. */
export interface KnifeCamOperationOptions {
  readonly operationId: string;
  readonly name?: string | undefined;
  readonly tool: CamToolDefinition;
  readonly contours: readonly Contour2D[];
  readonly knifeOptions: KnifeCompensationOptions;
  readonly cutZMm: number;
  readonly retractZMm: number;
  readonly clearanceZMm: number;
  readonly feedRateMmPerMin?: number | undefined;
  readonly plungeFeedMmPerMin?: number | undefined;
  readonly chordToleranceMm?: number | undefined;
  /** When true (default for drag-knife), run `simulateDragKnifeTip` to report tracking fidelity (`C-10`). */
  readonly verifyTipTracking?: boolean | undefined;
}

/** Per-contour knife compensation & optional tip simulation telemetry attached to the CAM operation. */
export interface KnifeCamContourReport {
  readonly contourId: string;
  readonly compensation: KnifeCompensationResult;
  readonly dragSimulation?: DragKnifeSimulationResult | undefined;
}

/** Complete CAM operation result for drag-knife or tangential-knife cutting (`C-10`). */
export interface KnifeCamOperationResult extends CamOperationResult {
  readonly knifeMode: 'drag' | 'tangential';
  readonly contourReports: readonly KnifeCamContourReport[];
  readonly maxCornerErrorMm: number;
  readonly maxPathErrorMm: number;
  readonly totalCornerLifts: number;
}

/**
 * Convert 2D contours into a controller-agnostic `CamOperationResult` using `@sjcad/interchange`
 * `compensateContourForKnife()` and `simulateDragKnifeTip()` with zero duplicated knife math.
 */
export function generateKnifeCamOperation(
  options: KnifeCamOperationOptions,
): KnifeCamOperationResult {
  validateCamToolDefinition(options.tool);
  if (options.contours.length === 0) {
    throw new CamValidationError(
      'INVALID_OPERATION',
      'Knife CAM operation requires at least one Contour2D.',
      'contours',
    );
  }
  if (
    !Number.isFinite(options.cutZMm) ||
    !Number.isFinite(options.retractZMm) ||
    !Number.isFinite(options.clearanceZMm) ||
    options.clearanceZMm < options.retractZMm ||
    options.retractZMm <= options.cutZMm
  ) {
    throw new CamValidationError(
      'INVALID_OPERATION',
      'Knife CAM requires clearanceZMm >= retractZMm > cutZMm.',
      'cutZMm',
    );
  }

  const expectedKind = options.knifeOptions.mode === 'drag' ? 'drag-knife' : 'tangential-knife';
  if (options.tool.kind !== expectedKind) {
    throw new CamValidationError(
      'INVALID_TOOL_GEOMETRY',
      `Knife CAM mode "${options.knifeOptions.mode}" requires tool.kind === "${expectedKind}", received "${options.tool.kind}".`,
      'tool',
    );
  }

  const feedRate = options.feedRateMmPerMin ?? options.tool.defaultFeedRateMmPerMin;
  const plungeFeed = options.plungeFeedMmPerMin ?? options.tool.defaultPlungeFeedMmPerMin;
  validatePositiveStep('feedRateMmPerMin', feedRate);
  validatePositiveStep('plungeFeedMmPerMin', plungeFeed);
  const chordToleranceMm = options.chordToleranceMm ?? 0.015;
  validatePositiveStep('chordToleranceMm', chordToleranceMm);

  const strategy = options.knifeOptions.mode === 'drag' ? 'drag-knife' : 'tangential-knife';
  const opName = options.name ?? `${strategy}: ${options.operationId}`;

  const moves: ToolpathMove[] = [];
  const diagnostics: string[] = [];
  const contourReports: KnifeCamContourReport[] = [];

  moves.push({ kind: 'comment', text: opName });
  moves.push({
    kind: 'tool-change',
    toolNumber: options.tool.toolNumber,
    lengthOffsetRegister: options.tool.lengthOffsetRegister,
    diameterOffsetRegister: options.tool.diameterOffsetRegister,
    toolName: options.tool.name,
  });
  moves.push({ kind: 'spindle', state: 'off', rpm: 0 });
  moves.push({ kind: 'coolant', mode: 'off' });

  let maxCornerErrorMm = 0;
  let maxPathErrorMm = 0;
  let totalCornerLifts = 0;

  for (const contour of options.contours) {
    let comp: KnifeCompensationResult;
    try {
      comp = compensateContourForKnife(contour, options.knifeOptions, chordToleranceMm);
    } catch (err) {
      throw new CamValidationError(
        'INVALID_OPERATION',
        `Knife compensation failed for contour "${contour.id}": ${err instanceof Error ? err.message : String(err)}`,
        'knifeOptions',
      );
    }

    for (const d of comp.diagnostics) {
      diagnostics.push(`[${d.code}] ${d.message}`);
    }

    if (comp.mode === 'drag') {
      const pts = comp.spindlePoints;
      if (pts.length >= 2) {
        const first = pts[0]!;
        moves.push({ kind: 'rapid', target: [first[0], first[1], options.clearanceZMm] });
        moves.push({ kind: 'rapid', target: [first[0], first[1], options.retractZMm] });
        moves.push({
          kind: 'linear',
          target: [first[0], first[1], options.cutZMm],
          feedMmPerMin: plungeFeed,
          role: 'plunge',
        });
        for (let i = 1; i < pts.length; i += 1) {
          const pt = pts[i]!;
          moves.push({
            kind: 'linear',
            target: [pt[0], pt[1], options.cutZMm],
            feedMmPerMin: feedRate,
            role: 'cut',
          });
        }
        const last = pts[pts.length - 1]!;
        moves.push({ kind: 'rapid', target: [last[0], last[1], options.clearanceZMm] });
      }

      const dragSim =
        options.verifyTipTracking !== false
          ? simulateDragKnifeTip(pts, contour, comp.bladeOffsetMm)
          : undefined;
      if (dragSim !== undefined) {
        if (dragSim.maxCornerErrorMm > maxCornerErrorMm) {
          maxCornerErrorMm = dragSim.maxCornerErrorMm;
        }
        if (dragSim.maxPathErrorMm > maxPathErrorMm) {
          maxPathErrorMm = dragSim.maxPathErrorMm;
        }
      }
      contourReports.push({ contourId: contour.id, compensation: comp, dragSimulation: dragSim });
    } else {
      totalCornerLifts += comp.cornerLiftCount;
      for (const step of comp.steps) {
        switch (step.zAction) {
          case 'rapid':
            moves.push({
              kind: 'rapid',
              target: [step.xMm, step.yMm, options.clearanceZMm],
              cAxisDeg: step.cAxisDeg,
            });
            break;
          case 'plunge':
            moves.push({
              kind: 'linear',
              target: [step.xMm, step.yMm, options.cutZMm],
              feedMmPerMin: plungeFeed,
              role: 'plunge',
              cAxisDeg: step.cAxisDeg,
            });
            break;
          case 'cut':
            moves.push({
              kind: 'linear',
              target: [step.xMm, step.yMm, options.cutZMm],
              feedMmPerMin: feedRate,
              role: 'cut',
              cAxisDeg: step.cAxisDeg,
            });
            break;
          case 'lift':
            moves.push({
              kind: 'rapid',
              target: [step.xMm, step.yMm, options.retractZMm],
              cAxisDeg: step.cAxisDeg,
            });
            break;
          case 'rotate':
            moves.push({
              kind: 'rapid',
              target: [step.xMm, step.yMm, options.retractZMm],
              cAxisDeg: step.cAxisDeg,
            });
            break;
        }
      }
      if (comp.steps.length > 0) {
        const last = comp.steps[comp.steps.length - 1]!;
        moves.push({
          kind: 'rapid',
          target: [last.xMm, last.yMm, options.clearanceZMm],
          cAxisDeg: last.cAxisDeg,
        });
      }
      contourReports.push({ contourId: contour.id, compensation: comp });
    }
  }

  const metrics = computeToolpathMetrics(moves);
  return {
    operationId: options.operationId,
    name: opName,
    strategy,
    axisTier: '2.5-axis',
    tool: options.tool,
    moves,
    ...metrics,
    maxEngagementAngleDeg: 0,
    cutterCompensation: 'center',
    diagnostics,
    knifeMode: options.knifeOptions.mode,
    contourReports,
    maxCornerErrorMm,
    maxPathErrorMm,
    totalCornerLifts,
  };
}

/** Build a complete controller-agnostic `CamProgram` for a knife cutting operation (`C-10`). */
export function generateKnifeCamProgram(
  programId: string,
  programName: string,
  setup: CamSetupSpec,
  options: KnifeCamOperationOptions,
): { readonly program: CamProgram; readonly operation: KnifeCamOperationResult } {
  const operation = generateKnifeCamOperation(options);
  const program = assembleCamProgram(programId, programName, setup, [operation]);
  return { program, operation };
}
