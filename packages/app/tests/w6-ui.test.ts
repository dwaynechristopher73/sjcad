import { describe, expect, it } from 'vitest';
import { formatByteCount } from '../src/ui/panel-helpers.js';
import {
  formatHlrSummary,
  formatInterferenceSummary,
  formatMateSolveSummary,
  formatSheetMetalBendRow,
  getSheetMetalMaterialWarning,
  getSheetMetalPresetDefaults,
  TEST5_REFERENCE_BADGE_TEXT,
  validateHlrViewSelection,
} from '../src/ui/machinery-panel.js';
import type {
  AssemblyInterferencePayload,
  AssemblyMateSolvePayload,
  HlrPreviewPayload,
  SheetMetalBendRowPayload,
} from '../src/worker/protocol.js';

describe('W6-UI panel-helpers & MachineryPanel pure formatters', () => {
  it('formats byte counts deterministically across B, KB, MB and invalid inputs', () => {
    expect(formatByteCount(0)).toBe('0 B');
    expect(formatByteCount(512)).toBe('512 B');
    expect(formatByteCount(1024)).toBe('1.0 KB');
    expect(formatByteCount(1536)).toBe('1.5 KB');
    expect(formatByteCount(2 * 1024 * 1024)).toBe('2.00 MB');
    expect(formatByteCount(-10)).toBe('0 B');
    expect(formatByteCount(Number.NaN)).toBe('0 B');
  });

  it('formats M5.2 mate solve readouts for solved, redundant, and conflicting states', () => {
    const solved: AssemblyMateSolvePayload = {
      presetId: 'gearbox-subassembly',
      status: 'solved',
      rawStatus: 'converged',
      converged: true,
      iterations: 3,
      maxLinearResidualMm: 1.2e-13,
      maxAngularResidualRad: 4.5e-14,
      remainingDof: 1,
      redundantMateIds: [],
      minimalConflictingMateIds: [],
      mates: [],
      diagnostics: [],
    };
    const solvedText = formatMateSolveSummary(solved);
    expect(solvedText).toContain('SOLVED (3 iters)');
    expect(solvedText).toContain('DOF 1');
    expect(solvedText).not.toContain('IIS conflicts');

    const conflicting: AssemblyMateSolvePayload = {
      ...solved,
      status: 'conflicting',
      rawStatus: 'conflicting',
      converged: false,
      maxLinearResidualMm: 12.5,
      redundantMateIds: ['m-dup'],
      minimalConflictingMateIds: ['mate-gb-concentric-out', 'mate-custom-1'],
    };
    const conflictText = formatMateSolveSummary(conflicting);
    expect(conflictText).toContain('CONFLICTING');
    expect(conflictText).toContain('redundant: m-dup');
    expect(conflictText).toContain('IIS conflicts: mate-gb-concentric-out, mate-custom-1');
  });

  it('formats M5.2 exact B-Rep interference summaries cleanly', () => {
    const clean: AssemblyInterferencePayload = {
      presetId: 'gearbox-subassembly',
      clearanceLimitMm: 0,
      seedDemoClash: false,
      checkedPairs: 4,
      culledPairs: 6,
      totalPossiblePairs: 10,
      interferenceCount: 0,
      tangentContactCount: 3,
      clearanceViolationCount: 0,
      minClearanceMm: 0,
      pairs: [],
    };
    expect(formatInterferenceSummary(clean)).toBe(
      'Checked 4 / Culled 6 pairs · 0 clash · 3 tangent · 0 clr viol · minClr 0.000 mm',
    );

    const noClr: AssemblyInterferencePayload = { ...clean, minClearanceMm: null };
    expect(formatInterferenceSummary(noClr)).toContain('minClr n/a');
  });

  it('enforces Test 5 reference-default sheet-metal alloy warnings and preset defaults', () => {
    expect(getSheetMetalMaterialWarning('mild_steel_crs')).toBe(TEST5_REFERENCE_BADGE_TEXT);
    expect(getSheetMetalMaterialWarning('stainless_304')).toBe(TEST5_REFERENCE_BADGE_TEXT);
    expect(getSheetMetalMaterialWarning('aluminum_5052_h32')).toBe(TEST5_REFERENCE_BADGE_TEXT);
    expect(getSheetMetalMaterialWarning('aluminum_6061_t6')).toBe(TEST5_REFERENCE_BADGE_TEXT);
    expect(getSheetMetalMaterialWarning('aluminum_6061_t6', 0.42)).toBeNull();

    const hopper = getSheetMetalPresetDefaults('mg1-hopper');
    expect(hopper.bendAngleDeg).toBe(65);
    expect(hopper.flangeLengthMm).toBe(70);
    expect(getSheetMetalPresetDefaults('l-bracket').bendAngleDeg).toBe(90);
    expect(getSheetMetalPresetDefaults('u-channel').flangeLengthMm).toBe(40);

    const row: SheetMetalBendRowPayload = {
      bendId: 'wall-south',
      direction: 'up',
      angleDeg: 65,
      insideRadiusMm: 2,
      kFactor: 0.45,
      bendAllowanceMm: 3.29,
      ossbMm: 2.55,
      bendDeductionMm: 1.81,
    };
    expect(formatSheetMetalBendRow(row)).toBe(
      'wall-south: UP 65.0° · BA 3.29 · OSSB 2.55 · BD 1.81 mm',
    );
  });

  it('validates HLR view selection and formats per-view orthographic summaries', () => {
    const empty = validateHlrViewSelection([]);
    expect(empty.ok).toBe(false);
    expect(validateHlrViewSelection(['front', 'top', 'right', 'iso'])).toEqual({ ok: true });

    const hlr: HlrPreviewPayload = {
      title: 'MG-1 4-Wall Hopper',
      source: 'active-sheet-metal',
      convention: 'third-angle',
      includeHiddenLines: true,
      svgPreview: '<svg/>',
      views: [
        { view: 'front', visibleEdgeCount: 18, hiddenEdgeCount: 6, deduplicatedHiddenCount: 2 },
        { view: 'top', visibleEdgeCount: 24, hiddenEdgeCount: 4, deduplicatedHiddenCount: 1 },
      ],
      bounds2D: { widthMm: 340.5, heightMm: 290.2 },
      totalVisibleEdges: 42,
      totalHiddenEdges: 10,
    };
    expect(formatHlrSummary(hlr)).toBe(
      'third-angle · 340.5×290.2 mm · FRONT(18v/6h) · TOP(24v/4h)',
    );
  });
});
