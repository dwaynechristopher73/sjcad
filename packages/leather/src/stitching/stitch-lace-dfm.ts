/**
 * Automated 7-gate Stitching & Lacing DFM Validator (`DFM-ST-01`..`DFM-ST-07`),
 * exact Bill of Materials (`computeStitchLaceBom`), and zero-waste offcut
 * spiral lace-disc radius solver (`computeSpiralLaceDiscRadius`).
 *
 * Encodes Volume 5 §6–§7 (`W12-STITCHING-LACING-AND-STITCH-DFM`).
 */

import { LeatherMathError, MM_PER_INCH, type Point2D } from '../stitch-line.js';
import {
  estimateThreadConsumption,
  isMetallicLace,
  recommendCobraClass4Setup,
  type ExpandedPunchGeometry,
  type LaceSpec,
  type ThreadConsumptionMode,
  type ThreadSpec,
} from './catalog.js';
import {
  STITCH_LACE_DFM_MESSAGES_DATA,
  type StitchLaceDfmMessageKey,
} from './stitching-catalog-data.js';

const EPS = 1e-12;

function interpolateStitchMsg(template: string, vars: Readonly<Record<string, string>>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

function buildStitchFinding(
  code: StitchLaceDfmCode,
  severity: StitchLaceDfmSeverity,
  messageKey: StitchLaceDfmMessageKey,
  vars: Readonly<Record<string, string>>,
  extras?: {
    readonly locationMm?: Point2D | undefined;
    readonly measuredValue?: number | undefined;
    readonly thresholdValue?: number | undefined;
  },
): StitchLaceDfmFinding {
  const entry = STITCH_LACE_DFM_MESSAGES_DATA[messageKey];
  return {
    code,
    severity,
    title: entry !== undefined ? entry.title : code,
    message: entry !== undefined ? interpolateStitchMsg(entry.message, vars) : code,
    ...(extras?.locationMm !== undefined ? { locationMm: extras.locationMm } : {}),
    ...(extras?.measuredValue !== undefined ? { measuredValue: extras.measuredValue } : {}),
    ...(extras?.thresholdValue !== undefined ? { thresholdValue: extras.thresholdValue } : {}),
    suggestedFix: entry !== undefined ? interpolateStitchMsg(entry.suggestedFix, vars) : '',
  };
}

// ---------------------------------------------------------------------------
// 1. 7-Gate Automated Stitch & Lace DFM Validator (`DFM-ST-01`..`DFM-ST-07`)
// ---------------------------------------------------------------------------

export type StitchLaceDfmSeverity = 'error' | 'warning' | 'info';

export type StitchLaceDfmCode =
  | 'DFM-ST-01'
  | 'DFM-ST-02'
  | 'DFM-ST-03'
  | 'DFM-ST-04'
  | 'DFM-ST-05'
  | 'DFM-ST-06'
  | 'DFM-ST-07';

export interface StitchLaceDfmFinding {
  readonly code: StitchLaceDfmCode;
  readonly severity: StitchLaceDfmSeverity;
  readonly title: string;
  readonly message: string;
  readonly locationMm?: Point2D;
  readonly measuredValue?: number;
  readonly thresholdValue?: number;
  readonly suggestedFix: string;
}

export interface DfmHoleCheckSample {
  readonly position: Point2D;
  readonly radiusMm?: number;
}

export interface DfmHardwareHole {
  readonly center: Point2D;
  readonly radiusMm?: number;
  readonly label?: string;
}

export interface ValidateStitchAndLaceInput {
  readonly mode: 'hand' | 'machine' | 'lacing';
  readonly pitchMm: number;
  readonly holeLengthMm: number;
  readonly holeWidthMm?: number;
  readonly holeStyle?: ExpandedPunchGeometry;
  readonly edgeMarginMm: number;
  readonly stackThicknessMm: number;
  readonly thread?: ThreadSpec;
  readonly laceSpec?: LaceSpec;
  /** Metric needle size `Nm` (e.g., `200` for US `#25`) for machine mode. */
  readonly needleNm?: number;
  /** Single-needle rotary/oscillating hook machine (default `true` — forbids `S-twist`). */
  readonly machineSingleNeedle?: boolean;
  /** Sewing machine speed in stitches/minute (default `600` SPM for high-speed checks). */
  readonly machineRpm?: number;
  /** True when evaluating a load-bearing transverse stitch row across a heavy strap. */
  readonly isTransverseStructuralRow?: boolean;
  /** Hide tannage for chemical/corrosion checks (`DFM-ST-05`, `DFM-ST-06`). */
  readonly hideTannage?: 'veg-tan' | 'chrome-tan' | 'combination' | 'synthetic';
  /** Thread termination method for thermal safety (`DFM-ST-06`). */
  readonly terminationMethod?: 'back-stitch' | 'heat-seal' | 'glue-tuck' | 'crimp-ferrule';
  /** Whether the seam is load-bearing / structural (default `true`). */
  readonly isStructuralSeam?: boolean;
  /** Sampled stitch/lace hole coordinates for core & hardware collision checking (`DFM-ST-04`). */
  readonly holes?: readonly DfmHoleCheckSample[];
  /** Internal spring-steel / stiffening core polygon (e.g. gun belt core `OR-06`). */
  readonly steelCorePolygon?: readonly Point2D[];
  /** Additional internal core polygons. */
  readonly steelCorePolygons?: readonly (readonly Point2D[])[];
  /** Hardware punch holes, buckle slots, or sizing holes to keep clear of (`>= 2.0 mm`). */
  readonly hardwareHoles?: readonly DfmHardwareHole[];
  /** Minimum observed local bend radius in mm (from 3D lace ribbon curvature or corner arc). */
  readonly localBendRadiusMm?: number;
  /** Hole counts on two mating panels for integer parity verification (`DFM-ST-06`). */
  readonly matingSeamHoleCounts?: { readonly panelA: number; readonly panelB: number };
  /** Total continuous hand-stitched thread strand length in mm (`DFM-ST-07` 1,800 mm check). */
  readonly handThreadStrandLengthMm?: number;
  /** Total continuous leather lace strand length in mm (`DFM-ST-07` 1,800 mm check). */
  readonly laceStrandLengthMm?: number;
  /** Minimum curvature-compensated hole pitch on convex corners (`DFM-ST-07`). */
  readonly minCurvaturePitchMm?: number;
  /** Explicit flag when curvature spacing had to clamp below 1.25x hole width. */
  readonly convexCornerCrowded?: boolean;
}

export interface StitchLaceDfmReport {
  /** `true` iff zero `error`-severity findings were raised. */
  readonly passed: boolean;
  readonly errorCount: number;
  readonly warningCount: number;
  readonly infoCount: number;
  readonly findings: readonly StitchLaceDfmFinding[];
  readonly byRule: Readonly<Record<StitchLaceDfmCode, readonly StitchLaceDfmFinding[]>>;
}

const SLIT_OR_DIAMOND_STYLES: ReadonlySet<ExpandedPunchGeometry> = new Set<ExpandedPunchGeometry>([
  'french-slit',
  'french-slant',
  'reverse-french-slant',
  'diamond',
  'thonging-slit-0',
  'thonging-slit-45',
  'thonging-slit-90',
  'needle-lr',
  'needle-ll',
  'needle-s',
  'needle-d',
  'needle-pcl',
  'needle-di',
]);

function pointInPolygon(pt: Point2D, poly: readonly Point2D[]): boolean {
  let inside = false;
  const n = poly.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const pi = poly[i]!;
    const pj = poly[j]!;
    const intersects =
      pi[1] > pt[1] !== pj[1] > pt[1] &&
      pt[0] < ((pj[0] - pi[0]) * (pt[1] - pi[1])) / (pj[1] - pi[1]) + pi[0];
    if (intersects) inside = !inside;
  }
  return inside;
}

function pointToSegmentDist(p: Point2D, a: Point2D, b: Point2D): number {
  const vx = b[0] - a[0];
  const vy = b[1] - a[1];
  const wx = p[0] - a[0];
  const wy = p[1] - a[1];
  const len2 = vx * vx + vy * vy;
  if (len2 <= EPS) return Math.hypot(wx, wy);
  const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / len2));
  const projX = a[0] + t * vx;
  const projY = a[1] + t * vy;
  return Math.hypot(p[0] - projX, p[1] - projY);
}

function pointToPolygonDistance(pt: Point2D, poly: readonly Point2D[]): number {
  if (poly.length < 3) return Infinity;
  if (pointInPolygon(pt, poly)) return 0;
  let minD = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    const d = pointToSegmentDist(pt, a, b);
    if (d < minD) minD = d;
  }
  return minD;
}

/**
 * Execute all 7 automated Stitch & Lace DFM Engineering Validators (`DFM-ST-01`..`DFM-ST-07`)
 * from Volume 5 §6.
 */
export function validateStitchAndLaceFeature(
  input: ValidateStitchAndLaceInput,
): StitchLaceDfmReport {
  if (!Number.isFinite(input.pitchMm) || input.pitchMm <= 0) {
    throw new LeatherMathError('INVALID_PITCH', `pitchMm must be > 0; got ${String(input.pitchMm)}.`);
  }
  if (!Number.isFinite(input.holeLengthMm) || input.holeLengthMm <= 0) {
    throw new LeatherMathError(
      'INVALID_HOLE_PARAMS',
      `holeLengthMm must be > 0; got ${String(input.holeLengthMm)}.`,
    );
  }
  if (!Number.isFinite(input.stackThicknessMm) || input.stackThicknessMm <= 0) {
    throw new LeatherMathError(
      'INVALID_HOLE_PARAMS',
      `stackThicknessMm must be > 0; got ${String(input.stackThicknessMm)}.`,
    );
  }

  const findings: StitchLaceDfmFinding[] = [];

  // -------------------------------------------------------------------------
  // DFM-ST-01: Perforation Tear-Out Guard
  // -------------------------------------------------------------------------
  const perfRatio = input.holeLengthMm / input.pitchMm;
  if (perfRatio > 0.45) {
    findings.push(
      buildStitchFinding(
        'DFM-ST-01',
        'error',
        'DFM-ST-01-error',
        {
          perfPct: (perfRatio * 100).toFixed(1),
          holeLengthMm: input.holeLengthMm.toFixed(2),
          pitchMm: input.pitchMm.toFixed(2),
        },
        { measuredValue: perfRatio, thresholdValue: 0.45 },
      ),
    );
  } else if (perfRatio > 0.4) {
    findings.push(
      buildStitchFinding(
        'DFM-ST-01',
        'warning',
        'DFM-ST-01-warn',
        { perfPct: (perfRatio * 100).toFixed(1) },
        { measuredValue: perfRatio, thresholdValue: 0.4 },
      ),
    );
  }

  const spi = MM_PER_INCH / input.pitchMm;
  if (input.isTransverseStructuralRow && spi > 6.0) {
    findings.push(
      buildStitchFinding(
        'DFM-ST-01',
        'error',
        'DFM-ST-01-transverse',
        { spi: spi.toFixed(2) },
        { measuredValue: spi, thresholdValue: 6.0 },
      ),
    );
  }

  // -------------------------------------------------------------------------
  // DFM-ST-02: Thread-to-Pitch & Needle-Eye Match (+ S-Twist Machine Ban)
  // -------------------------------------------------------------------------
  if (input.thread) {
    const d = input.thread.diameterRelaxedMm;
    if (input.mode === 'hand') {
      const ratio = d / input.pitchMm;
      if (ratio < 0.1 || ratio > 0.26) {
        findings.push(
          buildStitchFinding(
            'DFM-ST-02',
            'warning',
            ratio < 0.1 ? 'DFM-ST-02-hand-low' : 'DFM-ST-02-hand-high',
            {
              ratio: ratio.toFixed(3),
              dMm: d.toFixed(2),
              pitchMm: input.pitchMm.toFixed(2),
            },
            { measuredValue: ratio, thresholdValue: ratio < 0.1 ? 0.1 : 0.26 },
          ),
        );
      }
    } else if (input.mode === 'machine') {
      if (input.needleNm !== undefined) {
        const bladeMm = input.needleNm / 100;
        const minBladeMm = 2.6 * d;
        if (bladeMm < minBladeMm) {
          findings.push(
            buildStitchFinding(
              'DFM-ST-02',
              'error',
              'DFM-ST-02-needle',
              {
                needleNm: String(input.needleNm),
                bladeMm: bladeMm.toFixed(2),
                minBladeMm: minBladeMm.toFixed(2),
                dMm: d.toFixed(2),
                recommendedNm: String(Math.ceil((minBladeMm * 100) / 10) * 10),
              },
              { measuredValue: bladeMm, thresholdValue: minBladeMm },
            ),
          );
        }
      }
      if (input.thread.twist === 'S' && input.machineSingleNeedle !== false) {
        findings.push(
          buildStitchFinding('DFM-ST-02', 'error', 'DFM-ST-02-s-twist', {
            threadId: input.thread.id,
          }),
        );
      }
    }
  }

  // -------------------------------------------------------------------------
  // DFM-ST-03: Edge-Margin Blowout Guard
  // -------------------------------------------------------------------------
  if (input.laceSpec) {
    const metallic = isMetallicLace(input.laceSpec);
    const minMargin = metallic
      ? Math.max(4.5, 1.25 * input.laceSpec.widthMm + 0.5 * input.stackThicknessMm)
      : Math.max(input.laceSpec.widthMm, 3.0);
    if (input.edgeMarginMm < minMargin - 1e-9) {
      findings.push(
        buildStitchFinding(
          'DFM-ST-03',
          'error',
          metallic ? 'DFM-ST-03-lace-metallic' : 'DFM-ST-03-lace',
          {
            edgeMarginMm: input.edgeMarginMm.toFixed(2),
            minMarginMm: minMargin.toFixed(2),
            laceId: input.laceSpec.id,
          },
          { measuredValue: input.edgeMarginMm, thresholdValue: minMargin },
        ),
      );
    }
  } else {
    const minStitchMargin = Math.max(2.0, 0.7 * input.stackThicknessMm);
    if (input.edgeMarginMm < minStitchMargin - 1e-9) {
      findings.push(
        buildStitchFinding(
          'DFM-ST-03',
          'error',
          'DFM-ST-03-stitch',
          {
            edgeMarginMm: input.edgeMarginMm.toFixed(2),
            minMarginMm: minStitchMargin.toFixed(2),
            stackMm: input.stackThicknessMm.toFixed(2),
          },
          { measuredValue: input.edgeMarginMm, thresholdValue: minStitchMargin },
        ),
      );
    }
  }

  // -------------------------------------------------------------------------
  // DFM-ST-04: Internal Core & Hardware Collision
  // -------------------------------------------------------------------------
  const corePolys: (readonly Point2D[])[] = [];
  if (input.steelCorePolygon && input.steelCorePolygon.length >= 3) {
    corePolys.push(input.steelCorePolygon);
  }
  if (input.steelCorePolygons) {
    for (const poly of input.steelCorePolygons) {
      if (poly.length >= 3) corePolys.push(poly);
    }
  }

  if (input.holes && input.holes.length > 0) {
    // Steel core clearance (< 3.0 mm HARD ERROR).
    if (corePolys.length > 0) {
      let worstCoreDist = Infinity;
      let worstCoreHole: Point2D | undefined;
      for (const hole of input.holes) {
        const holeR = hole.radiusMm ?? 0;
        for (const poly of corePolys) {
          const d = Math.max(0, pointToPolygonDistance(hole.position, poly) - holeR);
          if (d < worstCoreDist) {
            worstCoreDist = d;
            worstCoreHole = hole.position;
          }
        }
      }
      if (worstCoreDist < 3.0 - 1e-9) {
        findings.push(
          buildStitchFinding(
            'DFM-ST-04',
            'error',
            'DFM-ST-04-steel-core',
            { worstDistMm: worstCoreDist.toFixed(2) },
            { locationMm: worstCoreHole, measuredValue: worstCoreDist, thresholdValue: 3.0 },
          ),
        );
      }
    }

    // Hardware hole clearance (< 2.0 mm HARD ERROR).
    if (input.hardwareHoles && input.hardwareHoles.length > 0) {
      let worstHwDist = Infinity;
      let worstHwHole: Point2D | undefined;
      let worstHwLabel = 'hardware hole';
      for (const hole of input.holes) {
        const holeR = hole.radiusMm ?? 0;
        for (const hw of input.hardwareHoles) {
          const hwR = hw.radiusMm ?? 0;
          const centerDist = Math.hypot(
            hole.position[0] - hw.center[0],
            hole.position[1] - hw.center[1],
          );
          const clearance = Math.max(0, centerDist - holeR - hwR);
          if (clearance < worstHwDist) {
            worstHwDist = clearance;
            worstHwHole = hole.position;
            worstHwLabel = hw.label ?? 'hardware hole';
          }
        }
      }
      if (worstHwDist < 2.0 - 1e-9) {
        findings.push(
          buildStitchFinding(
            'DFM-ST-04',
            'error',
            'DFM-ST-04-hardware',
            { hwLabel: worstHwLabel, worstDistMm: worstHwDist.toFixed(2) },
            { locationMm: worstHwHole, measuredValue: worstHwDist, thresholdValue: 2.0 },
          ),
        );
      }
    }
  }

  // -------------------------------------------------------------------------
  // DFM-ST-05: Stainless Steel / Metallic Lace Physics & Corrosion
  // -------------------------------------------------------------------------
  if (input.laceSpec) {
    const lace = input.laceSpec;
    const metallic = isMetallicLace(lace);

    if (
      input.localBendRadiusMm !== undefined &&
      input.localBendRadiusMm < lace.minBendRadiusMm - 1e-9
    ) {
      findings.push(
        buildStitchFinding(
          'DFM-ST-05',
          'error',
          'DFM-ST-05-bend-radius',
          {
            localRadiusMm: input.localBendRadiusMm.toFixed(2),
            minRadiusMm: lace.minBendRadiusMm.toFixed(2),
            laceId: lace.id,
            minStackMm: (2 * lace.minBendRadiusMm).toFixed(2),
          },
          { measuredValue: input.localBendRadiusMm, thresholdValue: lace.minBendRadiusMm },
        ),
      );
    } else if (metallic && input.stackThicknessMm < 2 * lace.minBendRadiusMm - 1e-9) {
      findings.push(
        buildStitchFinding(
          'DFM-ST-05',
          'error',
          'DFM-ST-05-stack-thin',
          {
            stackMm: input.stackThicknessMm.toFixed(2),
            minStackMm: (2 * lace.minBendRadiusMm).toFixed(2),
            laceId: lace.id,
          },
          { measuredValue: input.stackThicknessMm, thresholdValue: 2 * lace.minBendRadiusMm },
        ),
      );
    }

    if (
      lace.requiresEyeletOrRoundHole &&
      input.holeStyle !== undefined &&
      SLIT_OR_DIAMOND_STYLES.has(input.holeStyle)
    ) {
      findings.push(
        buildStitchFinding('DFM-ST-05', 'error', 'DFM-ST-05-slit-hole', {
          holeStyle: input.holeStyle,
          laceId: lace.id,
        }),
      );
    }

    if (input.hideTannage === 'veg-tan') {
      if (lace.vegTanCorrosionRisk === 'forbidden') {
        findings.push(
          buildStitchFinding('DFM-ST-05', 'error', 'DFM-ST-05-corrosion-forbidden', {
            laceId: lace.id,
          }),
        );
      } else if (lace.vegTanCorrosionRisk === 'verdigris') {
        findings.push(
          buildStitchFinding('DFM-ST-05', 'warning', 'DFM-ST-05-corrosion-verdigris', {
            laceId: lace.id,
          }),
        );
      }
    }
  }

  // -------------------------------------------------------------------------
  // DFM-ST-06: Mating-Seam Parity & Thermal / Chemical Traps
  // -------------------------------------------------------------------------
  if (input.matingSeamHoleCounts) {
    const { panelA, panelB } = input.matingSeamHoleCounts;
    if (panelA !== panelB) {
      findings.push(
        buildStitchFinding(
          'DFM-ST-06',
          'error',
          'DFM-ST-06-parity',
          { panelA: String(panelA), panelB: String(panelB) },
          { measuredValue: Math.abs(panelA - panelB), thresholdValue: 0 },
        ),
      );
    }
  }

  if (input.thread) {
    const machineRpm = input.machineRpm ?? 600;
    if (
      input.mode === 'machine' &&
      (input.thread.fiber === 'uhmwpe-dyneema' || input.thread.meltOrCharTempC <= 145) &&
      machineRpm >= 200
    ) {
      findings.push(
        buildStitchFinding(
          'DFM-ST-06',
          'error',
          'DFM-ST-06-uhmwpe',
          {
            threadId: input.thread.id,
            meltTempC: String(input.thread.meltOrCharTempC),
            machineRpm: String(machineRpm),
          },
          { measuredValue: input.thread.meltOrCharTempC, thresholdValue: 145 },
        ),
      );
    }

    if (input.thread.fiber === 'ptfe-eptfe' && input.terminationMethod === 'heat-seal') {
      findings.push(
        buildStitchFinding('DFM-ST-06', 'error', 'DFM-ST-06-ptfe', {
          threadId: input.thread.id,
        }),
      );
    }

    if (
      input.thread.fiber === 'cotton' &&
      input.hideTannage === 'chrome-tan' &&
      input.isStructuralSeam !== false
    ) {
      findings.push(
        buildStitchFinding('DFM-ST-06', 'error', 'DFM-ST-06-cotton', {
          threadId: input.thread.id,
        }),
      );
    }
  }

  // -------------------------------------------------------------------------
  // DFM-ST-07: Hand 2-Yard (1,800 mm) Splice Advisory & Convex Corner Crowding
  // -------------------------------------------------------------------------
  if (
    input.handThreadStrandLengthMm !== undefined &&
    input.handThreadStrandLengthMm > 1800
  ) {
    const splices = Math.ceil(input.handThreadStrandLengthMm / 1800) - 1;
    findings.push(
      buildStitchFinding(
        'DFM-ST-07',
        'warning',
        'DFM-ST-07-hand-splice',
        {
          strandMm: input.handThreadStrandLengthMm.toFixed(0),
          strandCount: String(splices + 1),
          splices: String(splices),
        },
        { measuredValue: input.handThreadStrandLengthMm, thresholdValue: 1800 },
      ),
    );
  }

  if (input.laceStrandLengthMm !== undefined) {
    const maxLaceStrand = input.laceSpec?.maxRecommendedStrandMm ?? 1800;
    if (input.laceStrandLengthMm > maxLaceStrand) {
      const splices = Math.ceil(input.laceStrandLengthMm / maxLaceStrand) - 1;
      findings.push(
        buildStitchFinding(
          'DFM-ST-07',
          'warning',
          'DFM-ST-07-lace-splice',
          {
            strandMm: input.laceStrandLengthMm.toFixed(0),
            maxStrandMm: String(maxLaceStrand),
            splices: String(splices),
          },
          { measuredValue: input.laceStrandLengthMm, thresholdValue: maxLaceStrand },
        ),
      );
    }
  }

  const holeWidthForCrowd = input.holeWidthMm ?? input.holeLengthMm;
  const crowdFloor = 1.25 * holeWidthForCrowd;
  if (
    input.convexCornerCrowded ||
    (input.minCurvaturePitchMm !== undefined && input.minCurvaturePitchMm < crowdFloor - 1e-9)
  ) {
    findings.push(
      buildStitchFinding(
        'DFM-ST-07',
        'warning',
        'DFM-ST-07-corner-crowd',
        {
          pitchNote:
            input.minCurvaturePitchMm !== undefined
              ? ` (${input.minCurvaturePitchMm.toFixed(2)} mm)`
              : '',
          crowdFloorMm: crowdFloor.toFixed(2),
        },
        { measuredValue: input.minCurvaturePitchMm, thresholdValue: crowdFloor },
      ),
    );
  }

  const byRule: Record<StitchLaceDfmCode, StitchLaceDfmFinding[]> = {
    'DFM-ST-01': [],
    'DFM-ST-02': [],
    'DFM-ST-03': [],
    'DFM-ST-04': [],
    'DFM-ST-05': [],
    'DFM-ST-06': [],
    'DFM-ST-07': [],
  };
  let errorCount = 0;
  let warningCount = 0;
  let infoCount = 0;
  for (const f of findings) {
    byRule[f.code].push(f);
    if (f.severity === 'error') errorCount++;
    else if (f.severity === 'warning') warningCount++;
    else infoCount++;
  }

  return {
    passed: errorCount === 0,
    errorCount,
    warningCount,
    infoCount,
    findings,
    byRule,
  };
}

// ---------------------------------------------------------------------------
// 2. Zero-Waste Offcut Spiral Lace-Disc Radius Solver
// ---------------------------------------------------------------------------

export interface SpiralLaceDiscResult {
  readonly requiredLengthMm: number;
  readonly laceWidthMm: number;
  readonly coreRadiusMm: number;
  /** Exact required offcut disc outer radius `R_disc = sqrt(L_req * w_L / pi + R_core^2)`. */
  readonly outerRadiusMm: number;
  readonly outerDiameterMm: number;
  readonly totalDiscAreaMm2: number;
  readonly usableAnnulusAreaMm2: number;
  /** Back-checked continuous spiral lace length yielded by `outerRadiusMm` in mm. */
  readonly verifiedYieldLengthMm: number;
}

/**
 * Solve the exact circular offcut disc radius required to cut a continuous
 * spiral leather lace of length `requiredLengthMm` and width `laceWidthMm`
 * around an un-cuttable center core of radius `coreRadiusMm` (default `20 mm`,
 * Volume 3 §5.2 & Volume 5 §7).
 */
export function computeSpiralLaceDiscRadius(
  requiredLengthMm: number,
  laceWidthMm: number,
  coreRadiusMm = 20,
): SpiralLaceDiscResult {
  if (!Number.isFinite(requiredLengthMm) || requiredLengthMm <= 0) {
    throw new LeatherMathError(
      'INVALID_PATH',
      `requiredLengthMm must be finite and > 0; got ${String(requiredLengthMm)}.`,
    );
  }
  if (!Number.isFinite(laceWidthMm) || laceWidthMm <= 0) {
    throw new LeatherMathError(
      'INVALID_HOLE_PARAMS',
      `laceWidthMm must be finite and > 0; got ${String(laceWidthMm)}.`,
    );
  }
  if (!Number.isFinite(coreRadiusMm) || coreRadiusMm < 0) {
    throw new LeatherMathError(
      'INVALID_HOLE_PARAMS',
      `coreRadiusMm must be finite and >= 0; got ${String(coreRadiusMm)}.`,
    );
  }

  const outerRadiusMm = Math.sqrt((requiredLengthMm * laceWidthMm) / Math.PI + coreRadiusMm ** 2);
  const totalDiscAreaMm2 = Math.PI * outerRadiusMm * outerRadiusMm;
  const usableAnnulusAreaMm2 = Math.PI * (outerRadiusMm * outerRadiusMm - coreRadiusMm * coreRadiusMm);
  const verifiedYieldLengthMm = usableAnnulusAreaMm2 / laceWidthMm;

  return {
    requiredLengthMm,
    laceWidthMm,
    coreRadiusMm,
    outerRadiusMm,
    outerDiameterMm: 2 * outerRadiusMm,
    totalDiscAreaMm2,
    usableAnnulusAreaMm2,
    verifiedYieldLengthMm,
  };
}

// ---------------------------------------------------------------------------
// 3. Exact Stitching & Lacing Bill of Materials (`computeStitchLaceBom`)
// ---------------------------------------------------------------------------

export interface BomStitchRunInput {
  readonly runId: string;
  readonly mode: ThreadConsumptionMode;
  readonly seamLengthMm: number;
  readonly pitchMm: number;
  readonly stackThicknessMm: number;
  readonly topThread: ThreadSpec;
  readonly bobbinThread?: ThreadSpec;
  readonly colorHex?: string;
  readonly slitLengthMm?: number;
  readonly slantAngleDeg?: number;
  readonly zigzagWidthMm?: number;
  readonly backTackStitches?: number;
  /** Bobbin linear capacity in mm for bobbin-change estimation (default `25,000 mm` for Class 4). */
  readonly bobbinCapacityMm?: number;
}

export interface BomLaceRunInput {
  readonly runId: string;
  readonly laceSpec: LaceSpec;
  readonly requiredLengthMm: number;
  readonly holeCount: number;
  readonly strandCount?: 1 | 2;
  readonly colorHex?: string;
  /** Whether to compute a zero-waste spiral hide-disc offcut circle (default `true` for natural hides). */
  readonly computeSpiralDisc?: boolean;
}

export interface StitchLaceBomInput {
  readonly stitchRuns?: readonly BomStitchRunInput[];
  readonly laceRuns?: readonly BomLaceRunInput[];
  /** Production batch multiplier (e.g. `31` for a full belt size run; default `1`). */
  readonly batchQuantity?: number;
}

export interface BomThreadLineItem {
  readonly threadId: string;
  readonly threadLabel: string;
  readonly colorHex: string;
  readonly handLengthMm: number;
  readonly machineTopLengthMm: number;
  readonly machineBobbinLengthMm: number;
  readonly totalLengthMm: number;
  readonly totalLengthM: number;
  readonly totalLengthYd: number;
  readonly spoolConsumptionPct: number;
  readonly estimatedBobbinChanges: number;
  /** Planned 1,800 mm hand-stitching splice coordinates (arc lengths in mm per hand run). */
  readonly handSpliceScheduleMm: readonly number[];
  readonly totalHandSpliceCount: number;
  readonly recommendedCobraNeedleNm?: number;
}

export interface BomLaceLineItem {
  readonly laceId: string;
  readonly laceLabel: string;
  readonly colorHex: string;
  readonly isMetallic: boolean;
  readonly totalLengthMm: number;
  readonly totalLengthM: number;
  readonly totalLengthFt: number;
  readonly spliceCount: number;
  readonly eyeletOrGrommetCount: number;
  readonly crimpFerruleCount: number;
  readonly spiralDiscForSingleUnit?: SpiralLaceDiscResult;
}

export interface StitchLaceBomReport {
  readonly batchQuantity: number;
  readonly threadItems: readonly BomThreadLineItem[];
  readonly laceItems: readonly BomLaceLineItem[];
  readonly totalThreadLengthMm: number;
  readonly totalLaceLengthMm: number;
  readonly totalEyeletCount: number;
  readonly totalCrimpFerruleCount: number;
  readonly totalBobbinChanges: number;
}

const MM_PER_YARD = 914.4;
const MM_PER_FOOT = 304.8;
const DEFAULT_CLASS4_BOBBIN_CAPACITY_MM = 25000;

/**
 * Compute an exact production Bill of Materials for thread spools, stepped
 * machine bobbins, bobbin changes, `1,800 mm` hand splice schedules, metallic
 * eyelets/crimp ferrules, and zero-waste spiral offcut discs (Volume 5 §7).
 */
export function computeStitchLaceBom(input: StitchLaceBomInput): StitchLaceBomReport {
  const batchQuantity = Math.max(1, Math.round(input.batchQuantity ?? 1));

  interface ThreadAccum {
    readonly spec: ThreadSpec;
    readonly colorHex: string;
    handMm: number;
    topMm: number;
    bobbinMm: number;
    bobbinCapacityMm: number;
    maxMachineStackMm: number;
    handSpliceScheduleMm: number[];
    totalHandSplices: number;
  }

  const threadMap = new Map<string, ThreadAccum>();

  const getThreadBucket = (
    spec: ThreadSpec,
    colorHex: string,
    bobbinCapMm: number,
  ): ThreadAccum => {
    const key = `${spec.id}::${colorHex.toLowerCase()}`;
    let bucket = threadMap.get(key);
    if (!bucket) {
      bucket = {
        spec,
        colorHex,
        handMm: 0,
        topMm: 0,
        bobbinMm: 0,
        bobbinCapacityMm: bobbinCapMm,
        maxMachineStackMm: 0,
        handSpliceScheduleMm: [],
        totalHandSplices: 0,
      };
      threadMap.set(key, bucket);
    }
    return bucket;
  };

  for (const run of input.stitchRuns ?? []) {
    const topColor = run.colorHex ?? run.topThread.colorHex;
    const bobbinSpec = run.bobbinThread ?? run.topThread;
    const bobbinColor = run.colorHex ?? bobbinSpec.colorHex;
    const bobbinCap = run.bobbinCapacityMm ?? DEFAULT_CLASS4_BOBBIN_CAPACITY_MM;

    const est = estimateThreadConsumption({
      mode: run.mode,
      seamLengthMm: run.seamLengthMm,
      pitchMm: run.pitchMm,
      stackThicknessMm: run.stackThicknessMm,
      topThreadDiameterMm: run.topThread.diameterRelaxedMm,
      bobbinThreadDiameterMm: bobbinSpec.diameterRelaxedMm,
      ...(run.slitLengthMm !== undefined ? { slitLengthMm: run.slitLengthMm } : {}),
      ...(run.slantAngleDeg !== undefined ? { slantAngleDeg: run.slantAngleDeg } : {}),
      ...(run.zigzagWidthMm !== undefined ? { zigzagWidthMm: run.zigzagWidthMm } : {}),
      ...(run.backTackStitches !== undefined ? { backTackStitches: run.backTackStitches } : {}),
    });

    if (run.mode === 'hand-saddle') {
      const bucket = getThreadBucket(run.topThread, topColor, bobbinCap);
      bucket.handMm += est.totalLengthMm * batchQuantity;
      if (est.recommendedHandSpliceCount > 0) {
        const strandCount = est.recommendedHandSpliceCount + 1;
        for (let s = 1; s < strandCount; s++) {
          bucket.handSpliceScheduleMm.push((run.seamLengthMm * s) / strandCount);
        }
        bucket.totalHandSplices += est.recommendedHandSpliceCount * batchQuantity;
      }
    } else {
      const topBucket = getThreadBucket(run.topThread, topColor, bobbinCap);
      topBucket.topMm += est.topOrPrimaryLengthMm * batchQuantity;
      if (run.stackThicknessMm > topBucket.maxMachineStackMm) {
        topBucket.maxMachineStackMm = run.stackThicknessMm;
      }

      const bobBucket = getThreadBucket(bobbinSpec, bobbinColor, bobbinCap);
      bobBucket.bobbinMm += est.bobbinOrLooperLengthMm * batchQuantity;
      if (run.stackThicknessMm > bobBucket.maxMachineStackMm) {
        bobBucket.maxMachineStackMm = run.stackThicknessMm;
      }
    }
  }

  const threadItems: BomThreadLineItem[] = [];
  let totalThreadLengthMm = 0;
  let totalBobbinChanges = 0;

  for (const bucket of threadMap.values()) {
    const totalMm = bucket.handMm + bucket.topMm + bucket.bobbinMm;
    totalThreadLengthMm += totalMm;
    const totalM = totalMm / 1000;
    const spoolLenM = Math.max(1, bucket.spec.standardSpoolLengthM);
    const spoolPct = (totalM / spoolLenM) * 100;
    const bobbinChanges =
      bucket.bobbinMm > 0
        ? Math.max(0, Math.ceil(bucket.bobbinMm / bucket.bobbinCapacityMm) - 1)
        : 0;
    totalBobbinChanges += bobbinChanges;

    let recommendedCobraNeedleNm: number | undefined;
    if (bucket.maxMachineStackMm > 0) {
      recommendedCobraNeedleNm = recommendCobraClass4Setup({
        stackThicknessMm: bucket.maxMachineStackMm,
      }).recommendedNeedleNm;
    }

    threadItems.push({
      threadId: bucket.spec.id,
      threadLabel: bucket.spec.label,
      colorHex: bucket.colorHex,
      handLengthMm: bucket.handMm,
      machineTopLengthMm: bucket.topMm,
      machineBobbinLengthMm: bucket.bobbinMm,
      totalLengthMm: totalMm,
      totalLengthM: totalM,
      totalLengthYd: totalMm / MM_PER_YARD,
      spoolConsumptionPct: spoolPct,
      estimatedBobbinChanges: bobbinChanges,
      handSpliceScheduleMm: bucket.handSpliceScheduleMm,
      totalHandSpliceCount: bucket.totalHandSplices,
      ...(recommendedCobraNeedleNm !== undefined ? { recommendedCobraNeedleNm } : {}),
    });
  }

  // Group lace runs.
  interface LaceAccum {
    readonly spec: LaceSpec;
    readonly colorHex: string;
    singleUnitLengthMm: number;
    totalLengthMm: number;
    spliceCount: number;
    eyeletCount: number;
    ferruleCount: number;
    computeSpiral: boolean;
  }

  const laceMap = new Map<string, LaceAccum>();
  for (const run of input.laceRuns ?? []) {
    const colorHex = run.colorHex ?? run.laceSpec.colorHex;
    const key = `${run.laceSpec.id}::${colorHex.toLowerCase()}`;
    const metallic = isMetallicLace(run.laceSpec);
    const strands = run.strandCount ?? 1;
    const perStrand = run.requiredLengthMm / strands;
    const splicesPerStrand =
      perStrand > run.laceSpec.maxRecommendedStrandMm
        ? Math.ceil(perStrand / run.laceSpec.maxRecommendedStrandMm) - 1
        : 0;
    const runSplices = splicesPerStrand * strands;

    const eyelets = run.laceSpec.requiresEyeletOrRoundHole ? run.holeCount : 0;
    // Metallic strands require 2 buried crimp ferrules per continuous strand (+2 per splice).
    const ferrules = metallic ? 2 * (strands + runSplices) : 0;

    let bucket = laceMap.get(key);
    if (!bucket) {
      bucket = {
        spec: run.laceSpec,
        colorHex,
        singleUnitLengthMm: 0,
        totalLengthMm: 0,
        spliceCount: 0,
        eyeletCount: 0,
        ferruleCount: 0,
        computeSpiral: run.computeSpiralDisc ?? !metallic,
      };
      laceMap.set(key, bucket);
    }
    bucket.singleUnitLengthMm += run.requiredLengthMm;
    bucket.totalLengthMm += run.requiredLengthMm * batchQuantity;
    bucket.spliceCount += runSplices * batchQuantity;
    bucket.eyeletCount += eyelets * batchQuantity;
    bucket.ferruleCount += ferrules * batchQuantity;
  }

  const laceItems: BomLaceLineItem[] = [];
  let totalLaceLengthMm = 0;
  let totalEyeletCount = 0;
  let totalCrimpFerruleCount = 0;

  for (const bucket of laceMap.values()) {
    const metallic = isMetallicLace(bucket.spec);
    totalLaceLengthMm += bucket.totalLengthMm;
    totalEyeletCount += bucket.eyeletCount;
    totalCrimpFerruleCount += bucket.ferruleCount;
    const spiralDiscForSingleUnit =
      bucket.computeSpiral && !metallic && bucket.singleUnitLengthMm > 0
        ? computeSpiralLaceDiscRadius(bucket.singleUnitLengthMm, bucket.spec.widthMm, 20)
        : undefined;

    laceItems.push({
      laceId: bucket.spec.id,
      laceLabel: bucket.spec.label,
      colorHex: bucket.colorHex,
      isMetallic: metallic,
      totalLengthMm: bucket.totalLengthMm,
      totalLengthM: bucket.totalLengthMm / 1000,
      totalLengthFt: bucket.totalLengthMm / MM_PER_FOOT,
      spliceCount: bucket.spliceCount,
      eyeletOrGrommetCount: bucket.eyeletCount,
      crimpFerruleCount: bucket.ferruleCount,
      ...(spiralDiscForSingleUnit ? { spiralDiscForSingleUnit } : {}),
    });
  }

  return {
    batchQuantity,
    threadItems,
    laceItems,
    totalThreadLengthMm,
    totalLaceLengthMm,
    totalEyeletCount,
    totalCrimpFerruleCount,
    totalBobbinChanges,
  };
}
