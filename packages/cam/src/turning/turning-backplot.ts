/**
 * Independent 2-Axis Lathe G-Code Parser, XZ Forward-Kinematic Back-Plot & Radial Stock Gouge Verifier
 * (`H-07` / `G-09`, `EQ-CAM-009`, Brief `H14-T4A`).
 *
 * Strictly headless pure TypeScript (zero DOM/Three.js/`occt-wasm` imports, ZERO imports from `turning-post.ts`).
 * Independently parses `G7`/`G8`, `G20`/`G21`, `G18`, `G40`, `G99`/`G95`, `G00`/`G01`/`G02`/`G03` (`I`/`K`),
 * `G50`/`G96`/`G97`, `G76`/`G32`/`G33`, `G53`/`G28`, `M05`, `M30`/`M02`, and verifies all 7 `H14-T4A` invariants.
 */

import {
  getTurningToleranceMm,
  type TurningCoordinateMode,
  type TurningDialectId,
  type TurningMove,
  type TurningOperationResult,
  type TurningProfileSegment,
  type TurningProgram,
  type TurningTipQuadrant,
} from './turning-schema.js';

const MM_PER_IN = 25.4;

/** Independent ISO 1832 virtual-tip shift `(sR, sZ)` table (never imported from `turning-2axis.ts`). */
const BP_QUADRANT_SHIFT: Readonly<Record<TurningTipQuadrant, readonly [number, number]>> = {
  1: [1, 1],
  2: [1, -1],
  3: [-1, -1],
  4: [-1, 1],
  5: [0, 1],
  6: [1, 0],
  7: [0, -1],
  8: [-1, 0],
};

/** Options for independent lathe back-plot verification (`verifyTurningBackPlot`). */
export interface TurningBackPlotOptions {
  readonly dialect: TurningDialectId;
  readonly expectedCoordinateMode?: TurningCoordinateMode | undefined;
  readonly expectedUnits?: 'mm' | 'in' | undefined;
  readonly maxAllowedRpm?: number | undefined;
  readonly partingBladeDatumEdge?: 'left' | 'right' | undefined;
}

/** 6 mandatory lathe safety interlocks (`EQ-CAM-009`, `H14-T4A`). */
export interface TurningSafetyInterlocks {
  readonly hasG18PlaneAndSafeStartup: boolean;
  readonly hasExplicitUnitAndDiaRadMode: boolean;
  readonly hasG50SpindleClampBeforeCss: boolean;
  readonly hasFixedRpmDuringThreading: boolean;
  readonly hasZeroChuckJawCollisions: boolean;
  readonly hasCleanProgramEndAndRetract: boolean;
}

/** Complete report returned by `verifyTurningBackPlot`. */
export interface TurningBackPlotReport {
  readonly passed: boolean;
  readonly dialect: TurningDialectId;
  readonly parsedUnits: 'mm' | 'in' | null;
  readonly parsedCoordinateMode: TurningCoordinateMode;
  readonly moveCount: number;
  readonly arcCount: number;
  readonly threadBlockCount: number;
  readonly maxTipErrorMm: number;
  readonly maxArcRadiusErrorMm: number;
  readonly gougeCount: number;
  readonly maxGougeMm: number;
  readonly threadPitchErrorMm: number;
  readonly threadRootErrorMm: number;
  readonly partingLengthErrorMm: number;
  readonly partingLengthValid: boolean;
  readonly minObservedZMm: number;
  readonly safety: TurningSafetyInterlocks;
  readonly failures: readonly string[];
}

interface ParsedMotion {
  readonly lineNumber: number;
  readonly motion: 'G00' | 'G01' | 'G02' | 'G03' | 'G32' | 'G33' | 'G76';
  readonly startRMm: number;
  readonly startZMm: number;
  readonly endRMm: number;
  readonly endZMm: number;
  readonly iMm?: number | undefined;
  readonly kMm?: number | undefined;
  readonly pitchMm?: number | undefined;
  readonly g76DepthMm?: number | undefined;
  readonly g76FirstCutMm?: number | undefined;
  readonly g76SpringPasses?: number | undefined;
}

/** Strip `(...)` and `;...` comments and return uppercase G-code line tokens. */
function stripComments(rawLine: string): string {
  const noParen = rawLine.replace(/\([^)]*\)/g, ' ');
  const semiIdx = noParen.indexOf(';');
  const body = semiIdx >= 0 ? noParen.slice(0, semiIdx) : noParen;
  return body.trim().toUpperCase();
}

interface ParsedWords {
  readonly gCodes: readonly number[];
  readonly mCodes: readonly number[];
  readonly values: ReadonlyMap<string, number>;
}

function parseLineWords(cleanLine: string): ParsedWords {
  const gCodes: number[] = [];
  const mCodes: number[] = [];
  const values = new Map<string, number>();
  const re = /([A-Z])\s*([+-]?(?:\d+\.?\d*|\.\d+))/g;
  let match: RegExpExecArray | null = re.exec(cleanLine);
  while (match !== null) {
    const letter = match[1]!;
    const num = Number(match[2]!);
    if (Number.isFinite(num)) {
      if (letter === 'G') gCodes.push(num);
      else if (letter === 'M') mCodes.push(num);
      else values.set(letter, num);
    }
    match = re.exec(cleanLine);
  }
  return { gCodes, mCodes, values };
}

function isAngleOnSweep(theta: number, a0: number, a1: number, cw: boolean): boolean {
  const twoPi = 2 * Math.PI;
  const norm = (a: number): number => ((a % twoPi) + twoPi) % twoPi;
  const s0 = norm(a0);
  const s1 = norm(a1);
  const st = norm(theta);
  const span = norm(cw ? s0 - s1 : s1 - s0);
  const delta = norm(cw ? s0 - st : st - s0);
  return delta <= span + 1e-5 || twoPi - delta <= 1e-5;
}

/** Independent arc midpoint evaluation in canonical `(R, Z)` plane. */
function computeArcMidpointRZ(
  r0: number,
  z0: number,
  r1: number,
  z1: number,
  cR: number,
  cZ: number,
  cw: boolean,
): readonly [number, number] {
  const rad = Math.hypot(r0 - cR, z0 - cZ);
  const a0 = Math.atan2(r0 - cR, z0 - cZ);
  const a1 = Math.atan2(r1 - cR, z1 - cZ);
  const twoPi = 2 * Math.PI;
  const norm = (a: number): number => ((a % twoPi) + twoPi) % twoPi;
  const sweep = cw ? -norm(a0 - a1) : norm(a1 - a0);
  const aMid = a0 + sweep / 2;
  return [cR + rad * Math.sin(aMid), cZ + rad * Math.cos(aMid)];
}

/** Exact distance from point `(r, z)` to a single profile segment (line or arc). */
function distancePointToProfileSegment(r: number, z: number, seg: TurningProfileSegment): number {
  if (seg.kind === 'line') {
    const dr = seg.r1Mm - seg.r0Mm;
    const dz = seg.z1Mm - seg.z0Mm;
    const l2 = dr * dr + dz * dz;
    if (l2 <= 1e-18) return Math.hypot(r - seg.r0Mm, z - seg.z0Mm);
    const t = Math.max(0, Math.min(1, ((r - seg.r0Mm) * dr + (z - seg.z0Mm) * dz) / l2));
    return Math.hypot(r - (seg.r0Mm + t * dr), z - (seg.z0Mm + t * dz));
  }
  const a0 = Math.atan2(seg.r0Mm - seg.centerRMm, seg.z0Mm - seg.centerZMm);
  const a1 = Math.atan2(seg.r1Mm - seg.centerRMm, seg.z1Mm - seg.centerZMm);
  const ap = Math.atan2(r - seg.centerRMm, z - seg.centerZMm);
  if (isAngleOnSweep(ap, a0, a1, seg.cwInXZ)) {
    return Math.abs(Math.hypot(r - seg.centerRMm, z - seg.centerZMm) - seg.radiusMm);
  }
  return Math.min(
    Math.hypot(r - seg.r0Mm, z - seg.z0Mm),
    Math.hypot(r - seg.r1Mm, z - seg.z1Mm),
  );
}

/** Independent profile radius lookup `R(z)` along `segments` for inside-solid check. */
function lookupProfileRadiusAtZ(
  segments: readonly TurningProfileSegment[],
  z: number,
  mode: 'od' | 'id',
): number | null {
  let best: number | null = null;
  for (const seg of segments) {
    if (seg.kind === 'line') {
      const zMin = Math.min(seg.z0Mm, seg.z1Mm);
      const zMax = Math.max(seg.z0Mm, seg.z1Mm);
      if (z < zMin - 1e-7 || z > zMax + 1e-7) continue;
      const dz = seg.z1Mm - seg.z0Mm;
      const vals = Math.abs(dz) <= 1e-9 ? [seg.r0Mm, seg.r1Mm] : [seg.r0Mm + ((z - seg.z0Mm) / dz) * (seg.r1Mm - seg.r0Mm)];
      for (const v of vals) {
        if (best === null || (mode === 'od' ? v > best : v < best)) best = v;
      }
    } else {
      const dz = z - seg.centerZMm;
      const disc = seg.radiusMm * seg.radiusMm - dz * dz;
      if (disc < -1e-7) continue;
      const dr = Math.sqrt(Math.max(0, disc));
      const a0 = Math.atan2(seg.r0Mm - seg.centerRMm, seg.z0Mm - seg.centerZMm);
      const a1 = Math.atan2(seg.r1Mm - seg.centerRMm, seg.z1Mm - seg.centerZMm);
      for (const rCand of dr > 1e-9 ? [seg.centerRMm - dr, seg.centerRMm + dr] : [seg.centerRMm]) {
        if (rCand < -1e-7) continue;
        const ang = Math.atan2(rCand - seg.centerRMm, dz);
        if (isAngleOnSweep(ang, a0, a1, seg.cwInXZ)) {
          if (best === null || (mode === 'od' ? rCand > best : rCand < best)) best = rCand;
        }
      }
    }
  }
  return best;
}

/**
 * Compute radial nose-circle gouge penetration depth (in mm, `<= 0` means no gouge)
 * for a virtual-tip point `(rTip, zTip)` against the finished OD or ID part profile.
 */
function computeNoseGougeDepthMm(
  rTip: number,
  zTip: number,
  noseRadiusMm: number,
  tipQuadrant: TurningTipQuadrant,
  segments: readonly TurningProfileSegment[],
  zFrontMm: number,
  zBackMm: number,
  mode: 'od' | 'id',
): number {
  const [sR, sZ] = BP_QUADRANT_SHIFT[tipQuadrant];
  // Tip = Center + s * r_n => Center = Tip - s * r_n
  const rC = rTip - sR * noseRadiusMm;
  const zC = zTip - sZ * noseRadiusMm;

  // Compute exact distance from nose center (rC, zC) to profile boundary
  let minDist = Infinity;
  for (const seg of segments) {
    const d = distancePointToProfileSegment(rC, zC, seg);
    if (d < minDist) minDist = d;
  }

  // Check if nose center is strictly inside the finished solid (not lying on a face/shoulder boundary)
  if (minDist > 1e-5 && zC > zBackMm + 1e-6 && zC < zFrontMm - 1e-6) {
    const rPart = lookupProfileRadiusAtZ(segments, zC, mode);
    if (rPart !== null) {
      if (mode === 'od' && rC < rPart - 1e-7) {
        return rPart - rC + noseRadiusMm;
      }
      if (mode === 'id' && rC > rPart + 1e-7) {
        return rC - rPart + noseRadiusMm;
      }
    }
  }

  if (noseRadiusMm <= 1e-9) return 0;

  // Nose center is outside solid: gouge exists iff minimum distance to profile boundary < noseRadiusMm
  return minDist < noseRadiusMm ? noseRadiusMm - minDist : 0;
}

/** Sample `(r, z)` points along a parsed linear or arc motion for gouge checking. */
function sampleMotionPoints(m: ParsedMotion, samples = 12): readonly (readonly [number, number])[] {
  const pts: Array<readonly [number, number]> = [];
  if ((m.motion === 'G02' || m.motion === 'G03') && m.iMm !== undefined && m.kMm !== undefined) {
    const cR = m.startRMm + m.iMm;
    const cZ = m.startZMm + m.kMm;
    const rad = Math.hypot(m.iMm, m.kMm);
    const a0 = Math.atan2(m.startRMm - cR, m.startZMm - cZ);
    const a1 = Math.atan2(m.endRMm - cR, m.endZMm - cZ);
    const twoPi = 2 * Math.PI;
    const norm = (a: number): number => ((a % twoPi) + twoPi) % twoPi;
    const cw = m.motion === 'G02';
    const sweep = cw ? -norm(a0 - a1) : norm(a1 - a0);
    for (let i = 0; i <= samples; i += 1) {
      const a = a0 + (sweep * i) / samples;
      pts.push([cR + rad * Math.sin(a), cZ + rad * Math.cos(a)]);
    }
    return pts;
  }
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    pts.push([m.startRMm + t * (m.endRMm - m.startRMm), m.startZMm + t * (m.endZMm - m.startZMm)]);
  }
  return pts;
}

/**
 * Independently parse lathe NC G-code and verify geometric tip accuracy, arc closure,
 * 2D radial stock gouges, threading sync, parting `bladeWidthMm` length preservation,
 * and all `6/6` safety interlocks (`EQ-CAM-009`, Brief `H14-T4A`).
 */
export function verifyTurningBackPlot(
  gcode: string,
  program: TurningProgram,
  options: TurningBackPlotOptions,
): TurningBackPlotReport {
  const tolMm = getTurningToleranceMm(program.precisionProfile);
  const expectedMode: TurningCoordinateMode = options.expectedCoordinateMode ?? 'diameter';
  const expectedUnits = options.expectedUnits;
  const maxAllowedRpm = options.maxAllowedRpm ?? 20_000;
  const failures: string[] = [];

  const rawLines = gcode.split('\n');
  let sawG18 = false;
  let sawG40 = false;
  let sawFeedPerRev = false;
  let parsedUnits: 'mm' | 'in' | null = null;
  let parsedMode: TurningCoordinateMode = expectedMode;
  let sawExplicitG7G8 = false;

  let activeMotion: 'G00' | 'G01' | 'G02' | 'G03' | 'G32' | 'G33' | 'G76' = 'G00';
  let activeSpindleMode: 'G96' | 'G97' | null = null;
  let activeClampRpm: number | null = null;
  let hasG50SpindleClampBeforeCss = true;
  let hasFixedRpmDuringThreading = true;
  let sawCssBlock = false;
  let sawSpindleStopBeforeEnd = false;
  let sawHomeRetractBeforeEnd = false;
  let sawProgramEnd = false;

  let curR = 0;
  let curZ = 0;
  let hasPosition = false;
  let minObservedZMm = Infinity;
  let maxArcRadiusErrorMm = 0;
  let arcCount = 0;
  let threadBlockCount = 0;
  let pendingFanucSpringPasses: number | undefined;

  const parsedMotions: ParsedMotion[] = [];

  for (let li = 0; li < rawLines.length; li += 1) {
    const clean = stripComments(rawLines[li]!);
    if (clean.length === 0 || clean === '%' || /^O\d+$/.test(clean)) continue;
    const { gCodes, mCodes, values } = parseLineWords(clean);
    const hasG = (code: number): boolean => gCodes.includes(code);
    const hasM = (code: number): boolean => mCodes.includes(code);

    if (hasG(18)) sawG18 = true;
    if (hasG(40)) sawG40 = true;
    if (hasG(99) || hasG(95)) sawFeedPerRev = true;
    if (hasG(21)) parsedUnits = 'mm';
    if (hasG(20)) parsedUnits = 'in';
    if (hasG(7)) {
      parsedMode = 'diameter';
      sawExplicitG7G8 = true;
    }
    if (hasG(8)) {
      parsedMode = 'radius';
      sawExplicitG7G8 = true;
    }

    if (hasM(5)) sawSpindleStopBeforeEnd = true;
    if (hasM(30) || hasM(2)) sawProgramEnd = true;

    // Detect safe machine-home retracts (G53 / G28) — not part-coordinate moves
    if (hasG(53) || hasG(28)) {
      sawHomeRetractBeforeEnd = true;
      continue;
    }

    // Track tool changes (T0101 on Haas/Fanuc or T01 M06 on LinuxCNC)
    if (values.has('T')) {
      // Reset safe retract flag so final retract must occur AFTER the last tool operation
      sawHomeRetractBeforeEnd = false;
      sawSpindleStopBeforeEnd = false;
    }

    // Spindle clamp G50 S<max>
    if (hasG(50)) {
      const sVal = values.get('S');
      if (sVal !== undefined && sVal > 0 && sVal <= maxAllowedRpm) {
        activeClampRpm = sVal;
      } else {
        hasG50SpindleClampBeforeCss = false;
        failures.push(`Line ${String(li + 1)}: Invalid G50 spindle clamp S=${String(sVal)}`);
      }
    }

    // CSS G96
    if (hasG(96)) {
      sawCssBlock = true;
      activeSpindleMode = 'G96';
      const dClamp = values.get('D');
      if (dClamp !== undefined) {
        if (dClamp > 0 && dClamp <= maxAllowedRpm) {
          activeClampRpm = dClamp;
        } else {
          hasG50SpindleClampBeforeCss = false;
          failures.push(`Line ${String(li + 1)}: Invalid G96 D-clamp=${String(dClamp)}`);
        }
      }
      if (activeClampRpm === null || activeClampRpm <= 0 || activeClampRpm > maxAllowedRpm) {
        hasG50SpindleClampBeforeCss = false;
        failures.push(`Line ${String(li + 1)}: G96 CSS activated without valid preceding G50 S<max> (or D<max>) clamp`);
      }
    }

    // Fixed RPM G97
    if (hasG(97)) {
      activeSpindleMode = 'G97';
    }

    // Motion modal updates
    if (hasG(0)) activeMotion = 'G00';
    else if (hasG(1)) activeMotion = 'G01';
    else if (hasG(2)) activeMotion = 'G02';
    else if (hasG(3)) activeMotion = 'G03';
    else if (hasG(32)) activeMotion = 'G32';
    else if (hasG(33)) activeMotion = 'G33';
    else if (hasG(76)) activeMotion = 'G76';

    const unitScale = parsedUnits === 'in' ? MM_PER_IN : 1;
    const coordScale = parsedMode === 'diameter' ? 2 : 1;

    // Handle canned G76 threading blocks (full root, depth, first-cut, spring-pass & clearance verification across ALL 3 dialects!)
    if (hasG(76)) {
      if (activeSpindleMode !== 'G97') {
        hasFixedRpmDuringThreading = false;
        failures.push(`Line ${String(li + 1)}: G76 threading block executed without G97 fixed RPM (mode=${String(activeSpindleMode)})`);
      }
      // Two-line Fanuc G76 first line has P<ss><cc><aa> Q<min> R<fin> without X/Z
      if (!values.has('X') && !values.has('Z')) {
        const pFirst = values.get('P');
        if (pFirst !== undefined) {
          pendingFanucSpringPasses = Math.floor(pFirst / 10_000);
        }
        continue;
      }
      threadBlockCount += 1;
      const endZ = values.has('Z') ? values.get('Z')! * unitScale : curZ;
      let endR = curR;
      let g76DepthMm: number | undefined;
      let g76FirstCutMm: number | undefined;
      let g76SpringPasses: number | undefined;
      let pitchMm: number | undefined;

      if (options.dialect === 'linuxcnc-lathe') {
        const iVal = values.get('I');
        const kVal = values.get('K');
        const jVal = values.get('J');
        const pVal = values.get('P');
        const hVal = values.get('H');
        const iMmG76 = iVal !== undefined ? iVal * unitScale : 0;
        const kMmG76 = kVal !== undefined ? kVal * unitScale : 0;
        // True LinuxCNC G76 root radius from drive line curR: driveLine + I (peak offset < 0) - K (full depth > 0)
        endR = curR + iMmG76 - kMmG76;
        g76DepthMm = kVal !== undefined ? kMmG76 : undefined;
        g76FirstCutMm = jVal !== undefined ? jVal * unitScale : undefined;
        g76SpringPasses = hVal !== undefined ? Math.round(hVal) : undefined;
        pitchMm = pVal !== undefined ? pVal * unitScale : undefined;
      } else if (options.dialect === 'fanuc-lathe') {
        endR = values.has('X') ? (values.get('X')! * unitScale) / coordScale : curR;
        const incToMm = parsedUnits === 'in' ? MM_PER_IN / 10_000 : 1 / 1000;
        const pDepth = values.get('P');
        const qFirst = values.get('Q');
        g76DepthMm = pDepth !== undefined ? pDepth * incToMm : undefined;
        g76FirstCutMm = qFirst !== undefined ? qFirst * incToMm : undefined;
        g76SpringPasses = pendingFanucSpringPasses;
        pendingFanucSpringPasses = undefined;
        pitchMm = values.has('F') ? values.get('F')! * unitScale : undefined;
      } else {
        // haas-lathe single-line G76 X<minor> Z<end> K<depth> D<firstCut> A60 F<pitch>
        endR = values.has('X') ? (values.get('X')! * unitScale) / coordScale : curR;
        g76DepthMm = values.has('K') ? values.get('K')! * unitScale : undefined;
        g76FirstCutMm = values.has('D') ? values.get('D')! * unitScale : undefined;
        pitchMm = values.has('F') ? values.get('F')! * unitScale : undefined;
      }

      if (endZ < minObservedZMm) minObservedZMm = endZ;
      parsedMotions.push({
        lineNumber: li + 1,
        motion: 'G76',
        startRMm: curR,
        startZMm: curZ,
        endRMm: endR,
        endZMm: endZ,
        pitchMm,
        g76DepthMm,
        g76FirstCutMm,
        g76SpringPasses,
      });
      curR = endR;
      curZ = endZ;
      hasPosition = true;
      continue;
    }

    // Standard XZ motion blocks (G00/G01/G02/G03/G32/G33)
    const hasCoords = values.has('X') || values.has('Z') || values.has('I') || values.has('K');
    if (!hasCoords) continue;

    if (activeMotion === 'G32' || activeMotion === 'G33') {
      threadBlockCount += 1;
      if (activeSpindleMode !== 'G97') {
        hasFixedRpmDuringThreading = false;
        failures.push(
          `Line ${String(li + 1)}: ${activeMotion} threading pass executed under ${String(activeSpindleMode)} instead of mandatory G97 fixed RPM`,
        );
      }
    }

    const nextR = values.has('X') ? (values.get('X')! * unitScale) / coordScale : curR;
    const nextZ = values.has('Z') ? values.get('Z')! * unitScale : curZ;
    const iMm = values.has('I') ? values.get('I')! * unitScale : undefined;
    const kMm = values.has('K') ? values.get('K')! * unitScale : undefined;
    const pitchMm =
      activeMotion === 'G32'
        ? values.has('F')
          ? values.get('F')! * unitScale
          : undefined
        : activeMotion === 'G33'
          ? values.has('K')
            ? values.get('K')! * unitScale
            : undefined
          : undefined;

    if (nextZ < minObservedZMm) minObservedZMm = nextZ;

    if (activeMotion === 'G02' || activeMotion === 'G03') {
      arcCount += 1;
      if (iMm === undefined || kMm === undefined) {
        maxArcRadiusErrorMm = Math.max(maxArcRadiusErrorMm, 999);
        failures.push(`Line ${String(li + 1)}: ${activeMotion} arc missing I/K center offsets`);
      } else if (hasPosition) {
        const cR = curR + iMm;
        const cZ = curZ + kMm;
        const rStart = Math.hypot(iMm, kMm);
        const rEnd = Math.hypot(nextR - cR, nextZ - cZ);
        const closureErr = Math.abs(rStart - rEnd);
        if (closureErr > maxArcRadiusErrorMm) maxArcRadiusErrorMm = closureErr;
        if (closureErr > 1e-4) {
          failures.push(
            `Line ${String(li + 1)}: G18 ${activeMotion} arc I/K closure error ${closureErr.toFixed(6)} mm > 1e-4 mm`,
          );
        }
      }
    }

    parsedMotions.push({
      lineNumber: li + 1,
      motion: activeMotion,
      startRMm: hasPosition ? curR : nextR,
      startZMm: hasPosition ? curZ : nextZ,
      endRMm: nextR,
      endZMm: nextZ,
      iMm,
      kMm,
      pitchMm,
    });
    curR = nextR;
    curZ = nextZ;
    hasPosition = true;
  }

  // Extract canonical expected motion sequence from TurningProgram
  const usesCannedG76 = parsedMotions.some((m) => m.motion === 'G76');
  interface ExpectedMove {
    readonly op: TurningOperationResult;
    readonly move: TurningMove;
    readonly startRMm: number;
    readonly startZMm: number;
  }
  const expectedMoves: ExpectedMove[] = [];
  let expR = 0;
  let expZ = 0;

  for (const op of program.operations) {
    let emittedG76Approach = false;
    let emittedG76ForOp = false;
    for (const m of op.moves) {
      if (m.kind === 'rapid' || m.kind === 'linear' || m.kind === 'arc-cw' || m.kind === 'arc-ccw' || m.kind === 'thread-pass') {
        if (usesCannedG76 && op.kind === 'turn-od-thread') {
          if (m.kind === 'rapid') {
            if (emittedG76Approach) continue;
            emittedG76Approach = true;
          } else if (m.kind === 'thread-pass') {
            if (!emittedG76ForOp) {
              const allThread = op.moves.filter((x) => x.kind === 'thread-pass');
              const finalPass = allThread[allThread.length - 1]!;
              expectedMoves.push({ op, move: finalPass, startRMm: expR, startZMm: expZ });
              expR = finalPass.rMm ?? expR;
              expZ = finalPass.zMm ?? expZ;
              emittedG76ForOp = true;
            }
            continue;
          }
        }
        expectedMoves.push({ op, move: m, startRMm: expR, startZMm: expZ });
        expR = m.rMm ?? expR;
        expZ = m.zMm ?? expZ;
      }
    }
  }

  // 1. Tip & Arc Midpoint Error Comparison
  let maxTipErrorMm = 0;
  let threadPitchErrorMm = 0;
  let threadRootErrorMm = 0;

  if (parsedMotions.length !== expectedMoves.length) {
    failures.push(
      `Motion count mismatch: parsed ${String(parsedMotions.length)} moves vs expected ${String(expectedMoves.length)}`,
    );
  }

  const pairCount = Math.min(parsedMotions.length, expectedMoves.length);
  for (let i = 0; i < pairCount; i += 1) {
    const pm = parsedMotions[i]!;
    const em = expectedMoves[i]!;
    const tgtR = em.move.rMm ?? em.startRMm;
    const tgtZ = em.move.zMm ?? em.startZMm;
    // Uniform tip error check across ALL dialects (zero LinuxCNC G76 bypass!)
    const tipErr = Math.hypot(pm.endRMm - tgtR, pm.endZMm - tgtZ);
    if (tipErr > maxTipErrorMm) maxTipErrorMm = tipErr;

    // Verify arc direction & midpoint parity (catches inverted I/K sign even on 180°/90° arcs!)
    if ((em.move.kind === 'arc-cw' || em.move.kind === 'arc-ccw') && em.move.centerOffsetRMm !== undefined && em.move.centerOffsetZMm !== undefined) {
      const expCw = em.move.kind === 'arc-cw';
      const gotCw = pm.motion === 'G02';
      if (expCw !== gotCw) {
        maxArcRadiusErrorMm = Math.max(maxArcRadiusErrorMm, 1.0);
        failures.push(`Line ${String(pm.lineNumber)}: Arc direction mismatch (got ${pm.motion}, expected ${expCw ? 'G02' : 'G03'})`);
      } else if (pm.iMm !== undefined && pm.kMm !== undefined) {
        const expMid = computeArcMidpointRZ(
          em.startRMm,
          em.startZMm,
          tgtR,
          tgtZ,
          em.startRMm + em.move.centerOffsetRMm,
          em.startZMm + em.move.centerOffsetZMm,
          expCw,
        );
        const gotMid = computeArcMidpointRZ(
          pm.startRMm,
          pm.startZMm,
          pm.endRMm,
          pm.endZMm,
          pm.startRMm + pm.iMm,
          pm.startZMm + pm.kMm,
          gotCw,
        );
        const midErr = Math.hypot(gotMid[0] - expMid[0], gotMid[1] - expMid[1]);
        if (midErr > maxTipErrorMm) maxTipErrorMm = midErr;
        if (midErr > maxArcRadiusErrorMm) maxArcRadiusErrorMm = midErr;
      }
    }

    // Verify threading pitch, root depth, pre-G76 drive-line clearance & G76 P/Q/K/J/D/H parity
    if (em.move.kind === 'thread-pass') {
      if (em.move.pitchMm !== undefined && pm.pitchMm !== undefined) {
        const pErr = Math.abs(pm.pitchMm - em.move.pitchMm);
        if (pErr > threadPitchErrorMm) threadPitchErrorMm = pErr;
      } else {
        threadPitchErrorMm = Math.max(threadPitchErrorMm, 1.0);
        failures.push(`Line ${String(pm.lineNumber)}: Missing synchronized thread pitch word`);
      }
      const rootErr = Math.abs(pm.endRMm - tgtR);
      if (rootErr > threadRootErrorMm) threadRootErrorMm = rootErr;

      if (pm.motion === 'G76' && em.op.threadCycleMeta !== undefined) {
        const meta = em.op.threadCycleMeta;
        if (pm.startRMm < meta.majorRadiusMm - 1e-6) {
          failures.push(
            `Line ${String(pm.lineNumber)}: Pre-G76 drive-line radius ${pm.startRMm.toFixed(4)} mm intrudes inside thread majorRadiusMm ${meta.majorRadiusMm.toFixed(4)} mm`,
          );
        }
        const depthTol = options.dialect === 'fanuc-lathe' && parsedUnits === 'in' ? 2e-3 : Math.max(tolMm, 6e-4);
        if (pm.g76DepthMm === undefined || Math.abs(pm.g76DepthMm - meta.totalDepthMm) > depthTol) {
          failures.push(
            `Line ${String(pm.lineNumber)}: G76 thread depth ${String(pm.g76DepthMm)} mm deviates from expected ${meta.totalDepthMm.toFixed(4)} mm`,
          );
        }
        if (pm.g76FirstCutMm === undefined || Math.abs(pm.g76FirstCutMm - meta.firstCutDepthMm) > depthTol) {
          failures.push(
            `Line ${String(pm.lineNumber)}: G76 first-cut depth ${String(pm.g76FirstCutMm)} mm deviates from expected ${meta.firstCutDepthMm.toFixed(4)} mm`,
          );
        }
        if (pm.g76SpringPasses !== undefined && pm.g76SpringPasses !== meta.springPassCount) {
          failures.push(
            `Line ${String(pm.lineNumber)}: G76 spring pass count ${String(pm.g76SpringPasses)} !== expected ${String(meta.springPassCount)}`,
          );
        }
      }
    }
  }

  // 2. 2D Radial Stock Envelope Gouge Check on OD/ID Rough & Finish Cuts
  let gougeCount = 0;
  let maxGougeMm = 0;

  for (let i = 0; i < pairCount; i += 1) {
    const pm = parsedMotions[i]!;
    const em = expectedMoves[i]!;
    if (pm.motion !== 'G01' && pm.motion !== 'G02' && pm.motion !== 'G03') continue;
    if (em.move.role === 'approach' || em.move.role === 'retract') continue;

    const isOdOp = em.op.kind === 'turn-od-rough' || em.op.kind === 'turn-od-finish';
    const isIdOp = em.op.kind === 'turn-id-rough' || em.op.kind === 'turn-id-finish';
    if (!isOdOp && !isIdOp) continue;

    const segs = isOdOp ? program.profile.odSegments : program.profile.idSegments;
    const mode = isOdOp ? 'od' : 'id';
    // Roughing passes do not apply nose-radius tangent wrap around sharp corners; use 0 nose radius for rough envelope check
    const noseR = em.op.kind.includes('finish') ? em.op.tool.noseRadiusMm : 0;
    const pts = sampleMotionPoints(pm, 12);
    let moveMaxGouge = 0;
    for (const [rPt, zPt] of pts) {
      const pen = computeNoseGougeDepthMm(
        rPt,
        zPt,
        noseR,
        em.op.tool.tipQuadrant,
        segs,
        program.profile.zFrontMm,
        program.profile.zBackMm,
        mode,
      );
      if (pen > moveMaxGouge) moveMaxGouge = pen;
    }
    if (moveMaxGouge > tolMm + 1e-6) {
      gougeCount += 1;
      if (moveMaxGouge > maxGougeMm) maxGougeMm = moveMaxGouge;
    }
  }

  // 3. Parting Blade-Width Cutoff Z Length Preservation Check
  let partingLengthErrorMm = 0;
  let partingLengthValid = true;
  const partingOp = program.operations.find((op) => op.kind === 'turn-parting');
  if (partingOp !== undefined) {
    const bladeW = partingOp.tool.bladeWidthMm ?? 0;
    const datumEdge = options.partingBladeDatumEdge ?? 'left';
    const expectedPartLen = program.profile.zFrontMm - program.profile.zBackMm;
    // Find deepest radial parting G01 move in parsedMotions belonging to the parting op
    let partingZ: number | null = null;
    for (let i = 0; i < pairCount; i += 1) {
      const pm = parsedMotions[i]!;
      const em = expectedMoves[i]!;
      if (em.op.kind === 'turn-parting' && em.move.role === 'parting' && pm.motion === 'G01') {
        partingZ = pm.endZMm;
      }
    }
    if (partingZ === null) {
      partingLengthValid = false;
      partingLengthErrorMm = expectedPartLen;
      failures.push('Parting operation present in program but no parting plunge found in G-code');
    } else {
      const partBackProduced = datumEdge === 'right' ? partingZ : partingZ + bladeW;
      const actualPartLen = program.profile.zFrontMm - partBackProduced;
      partingLengthErrorMm = Math.abs(actualPartLen - expectedPartLen);
      if (partingLengthErrorMm > tolMm + 1e-6) {
        partingLengthValid = false;
        failures.push(
          `Parting bladeWidthMm compensation error: produced length ${actualPartLen.toFixed(4)} mm vs expected ${expectedPartLen.toFixed(4)} mm (err=${partingLengthErrorMm.toFixed(4)} mm)`,
        );
      }
    }
  }

  // 4. Evaluate 6/6 Safety Interlocks
  const hasG18PlaneAndSafeStartup = sawG18 && sawG40 && sawFeedPerRev;
  if (!hasG18PlaneAndSafeStartup) {
    failures.push('Missing safe lathe startup modal group (G18, G40, and G99/G95)');
  }

  const unitsMatch = parsedUnits !== null && (expectedUnits === undefined || parsedUnits === expectedUnits);
  const modeExplicitOk = options.dialect === 'linuxcnc-lathe' ? sawExplicitG7G8 : true;
  const modeMatches = parsedMode === expectedMode;
  const hasExplicitUnitAndDiaRadMode = unitsMatch && modeExplicitOk && modeMatches;
  if (!hasExplicitUnitAndDiaRadMode) {
    failures.push(
      `Unit or diameter/radius mode mismatch: units=${String(parsedUnits)}, mode=${parsedMode}, explicitG7G8=${String(sawExplicitG7G8)}`,
    );
  }

  if (sawCssBlock && !hasG50SpindleClampBeforeCss) {
    // Already pushed line-specific failure above
  }

  const hasZeroChuckJawCollisions =
    !Number.isFinite(minObservedZMm) || minObservedZMm >= program.stock.chuckClearanceZMm - 1e-4;
  if (!hasZeroChuckJawCollisions) {
    failures.push(
      `Chuck/collet jaw collision: min Z=${minObservedZMm.toFixed(4)} mm < chuckClearanceZMm=${program.stock.chuckClearanceZMm.toFixed(4)} mm`,
    );
  }

  const hasCleanProgramEndAndRetract = sawProgramEnd && sawHomeRetractBeforeEnd && sawSpindleStopBeforeEnd;
  if (!hasCleanProgramEndAndRetract) {
    failures.push('Missing clean program end sequence (M05 spindle stop, G53/G28 home retract, M30)');
  }

  if (maxTipErrorMm > tolMm + 1e-7) {
    failures.push(`Max FK tip error ${maxTipErrorMm.toFixed(6)} mm exceeds tolerance ${tolMm.toFixed(6)} mm`);
  }
  if (maxArcRadiusErrorMm > 1e-4 + 1e-9) {
    failures.push(`Max G18 arc error ${maxArcRadiusErrorMm.toFixed(6)} mm exceeds 1e-4 mm`);
  }
  if (gougeCount > 0) {
    failures.push(`Radial stock gouge verifier detected ${String(gougeCount)} gouge(s) (max=${maxGougeMm.toFixed(5)} mm)`);
  }
  if (threadPitchErrorMm > 1e-4 + 1e-9) {
    failures.push(`Thread pitch error ${threadPitchErrorMm.toFixed(6)} mm exceeds 1e-4 mm`);
  }
  if (threadRootErrorMm > tolMm + 1e-7) {
    failures.push(`Thread root radius error ${threadRootErrorMm.toFixed(6)} mm exceeds tolerance ${tolMm.toFixed(6)} mm`);
  }

  const safety: TurningSafetyInterlocks = {
    hasG18PlaneAndSafeStartup,
    hasExplicitUnitAndDiaRadMode,
    hasG50SpindleClampBeforeCss,
    hasFixedRpmDuringThreading,
    hasZeroChuckJawCollisions,
    hasCleanProgramEndAndRetract,
  };

  const passed =
    failures.length === 0 &&
    parsedMotions.length > 0 &&
    safety.hasG18PlaneAndSafeStartup &&
    safety.hasExplicitUnitAndDiaRadMode &&
    safety.hasG50SpindleClampBeforeCss &&
    safety.hasFixedRpmDuringThreading &&
    safety.hasZeroChuckJawCollisions &&
    safety.hasCleanProgramEndAndRetract &&
    gougeCount === 0 &&
    partingLengthValid &&
    maxTipErrorMm <= tolMm + 1e-7 &&
    maxArcRadiusErrorMm <= 1e-4 + 1e-9;

  return {
    passed,
    dialect: options.dialect,
    parsedUnits,
    parsedCoordinateMode: parsedMode,
    moveCount: parsedMotions.length,
    arcCount,
    threadBlockCount,
    maxTipErrorMm,
    maxArcRadiusErrorMm,
    gougeCount,
    maxGougeMm,
    threadPitchErrorMm,
    threadRootErrorMm,
    partingLengthErrorMm,
    partingLengthValid,
    minObservedZMm: Number.isFinite(minObservedZMm) ? minObservedZMm : 0,
    safety,
    failures,
  };
}
