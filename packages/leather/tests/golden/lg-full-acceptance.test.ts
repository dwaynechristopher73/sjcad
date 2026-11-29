/**
 * Wave 10 Track B — Leather Golden Projects `LG-2`..`LG-5` headless blank-document-to-shop-file
 * acceptance suite (R13 §3.5, A6 §4 / §5.2 Brief `H6`, track-b brief Technical Spec §4).
 *
 * Test-only: exercises live `@sjcad/leather` builders (wallet, unroll/squish/squish-back, gusset,
 * hardware, watch strap, nesting) feeding live `@sjcad/interchange` exporters (SVG, DXF AC1009 /
 * AC1015 + `auditDxf`, clicker-die, HPGL + `parseHpgl` back-plot). No `occt-wasm` kernel is
 * instantiated anywhere in this file (P-13 = 0 by construction).
 *
 * Lives inside `packages/leather/tests/` (never `packages/interchange/**`) to preserve the acyclic
 * workspace DAG `@sjcad/leather -> @sjcad/interchange -> @sjcad/kernel`.
 */

import { describe, expect, it } from 'vitest';
import type { Vec2, Vec3 } from '@sjcad/kernel';
import {
  auditDxf,
  createClipper2PolygonKernel,
  exportClickerDie,
  exportToDxf,
  exportToHpgl,
  exportToSvg,
  parseHpgl,
  validateClickerDieBatch,
  type Contour2D,
  type Export2DDocument,
} from '@sjcad/interchange';
import {
  applyVariableSeamAllowance,
  buildGussetPattern,
  buildWalletPatterns,
  buildWatchStrapPatterns,
  computeMultiPolygonArea,
  createHardwareMarkerFromPreset,
  DEFAULT_LEATHER_LAYER_MAPPING,
  leatherPatternToExport2DDocument,
  measurePerEdgeSeamDistance,
  nestLeatherPatterns,
  project3DPointToFlat,
  squishBackCurve,
  squishBackPoint,
  unrollSurface,
  generateStitchLine,
  type AnalyticCylinderInput,
  type GeneratedStitchLine,
  type HideDefectZone,
  type LeatherPattern2D,
  type NestingSheetSpec,
  type Point2D,
  type TriangulatedSurfaceMesh,
  type UnrollResult,
  type WalletStyleKind,
  type WalletTemplateSpec,
  type WatchStrapStyleKind,
} from '../../src/index.js';

const TEST_TIMEOUT_MS = 60_000;

// ---------------------------------------------------------------------------
// Shared metrology helpers
// ---------------------------------------------------------------------------

function dist2(a: readonly [number, number], b: readonly [number, number]): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function dist3(a: Vec3, b: Vec3): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
}

function signedArea(ring: readonly Point2D[]): number {
  let a = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const p = ring[i]!;
    const q = ring[(i + 1) % ring.length]!;
    a += p[0] * q[1] - q[0] * p[1];
  }
  return 0.5 * a;
}

function pointInPolygon(pt: Point2D, ring: readonly Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const pi = ring[i]!;
    const pj = ring[j]!;
    if (pi[1] > pt[1] !== pj[1] > pt[1]) {
      const xCross = ((pj[0] - pi[0]) * (pt[1] - pi[1])) / (pj[1] - pi[1]) + pi[0];
      if (pt[0] < xCross) inside = !inside;
    }
  }
  return inside;
}

function pointToSegment3D(p: Vec3, a: Vec3, b: Vec3): number {
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const abz = b[2] - a[2];
  const len2 = abx * abx + aby * aby + abz * abz;
  const t =
    len2 <= 1e-24
      ? 0
      : Math.min(1, Math.max(0, ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby + (p[2] - a[2]) * abz) / len2));
  return dist3(p, [a[0] + t * abx, a[1] + t * aby, a[2] + t * abz]);
}

/**
 * Independent `L-01` stitch pitch metrology: for every consecutive hole pair (including the
 * closing wrap on closed loops) compare arc-length and straight chord spacing against the owning
 * span's effective pitch. Returns the max absolute errors in mm.
 */
function measureStitchPitchErrorMm(line: GeneratedStitchLine): { arcErrMm: number; chordErrMm: number } {
  const holes = line.holes;
  expect(holes.length).toBe(line.holeCount);
  const pairCount = line.closed ? holes.length : holes.length - 1;
  let arcErrMm = 0;
  let chordErrMm = 0;
  for (let k = 0; k < pairCount; k += 1) {
    const a = holes[k]!;
    const b = holes[(k + 1) % holes.length]!;
    const span = line.spanSummaries.find((s) => s.spanIndex === a.spanIndex);
    expect(span).toBeDefined();
    let ds = b.arcLengthMm - a.arcLengthMm;
    if (ds <= 0) ds += line.totalLengthMm;
    arcErrMm = Math.max(arcErrMm, Math.abs(ds - span!.effectivePitchMm));
    chordErrMm = Math.max(chordErrMm, Math.abs(dist2(a.position, b.position) - span!.effectivePitchMm));
  }
  return { arcErrMm, chordErrMm };
}

interface HpglBackplotMetrics {
  readonly widthErrMm: number;
  readonly heightErrMm: number;
  readonly minXErrMm: number;
  readonly minYErrMm: number;
}

/** `X-14` HPGL back-plot: parse the PLT stream and compare reconstructed extents to the document. */
function measureHpglBackplot(doc: Export2DDocument, hpglContent: string): HpglBackplotMetrics {
  const parsed = parseHpgl(hpglContent);
  expect(parsed.errors).toEqual([]);
  expect(parsed.hasInit).toBe(true);
  expect(parsed.hasAbsoluteMode).toBe(true);
  expect(parsed.endsWithPenPark).toBe(true);
  expect(parsed.strokes.length).toBeGreaterThan(0);
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const stroke of parsed.strokes) {
    for (const pt of stroke.pointsMm) {
      minX = Math.min(minX, pt[0]);
      minY = Math.min(minY, pt[1]);
      maxX = Math.max(maxX, pt[0]);
      maxY = Math.max(maxY, pt[1]);
    }
  }
  const b = doc.bounds;
  return {
    widthErrMm: Math.abs(maxX - minX - (b.max[0] - b.min[0])),
    heightErrMm: Math.abs(maxY - minY - (b.max[1] - b.min[1])),
    minXErrMm: Math.abs(minX - b.min[0]),
    minYErrMm: Math.abs(minY - b.min[1]),
  };
}

function expectBackplotWithin(m: HpglBackplotMetrics, tolMm: number): number {
  const worst = Math.max(m.widthErrMm, m.heightErrMm, m.minXErrMm, m.minYErrMm);
  expect(worst).toBeLessThanOrEqual(tolMm);
  return worst;
}

/** Full Tier-1 shop export gate for one `Export2DDocument`; returns the measured HPGL back-plot error. */
function assertShopExports(doc: Export2DDocument): number {
  // Every contour on the cut layer is closed (laser / die ready).
  const cutLayer = doc.layers.find((l) => l.operation === 'cut');
  expect(cutLayer).toBeDefined();
  for (const c of cutLayer!.contours) {
    expect(c.closed, `${doc.name}:${c.id} closed`).toBe(true);
  }

  const svg = exportToSvg(doc, { marginMm: 5 });
  expect(svg.content).toContain('<svg ');
  expect(svg.content).toContain('data-operation="cut"');

  for (const version of ['AC1009', 'AC1015'] as const) {
    const audit = auditDxf(exportToDxf(doc, { version }).content);
    expect(audit.errors, `${doc.name} ${version}`).toEqual([]);
    expect(audit.ok).toBe(true);
    expect(audit.version).toBe(version);
  }

  const die = exportClickerDie(doc);
  expect(die.ok).toBe(true);
  expect(die.report.kerfEnforcedMm).toBe(0);
  expect(die.report.openContourIds).toEqual([]);
  expect(die.report.closedContourCount).toBeGreaterThan(0);

  const hpgl = exportToHpgl(doc);
  return expectBackplotWithin(measureHpglBackplot(doc, hpgl.content), 0.05);
}

function patternDoc(pattern: LeatherPattern2D): Export2DDocument {
  return leatherPatternToExport2DDocument([pattern], {
    name: pattern.name,
    includeAlignmentNotches: false,
  });
}

function stitchPositions(line: GeneratedStitchLine): readonly Point2D[] {
  return line.holes.map((h) => h.position);
}

/** Realistic irregular vegetable-tanned side hide (~1150 x 680 mm) with 2 interior scars (L-04). */
const IRREGULAR_HIDE_BOUNDARY: readonly Point2D[] = [
  [30, 60],
  [260, 20],
  [580, 10],
  [900, 25],
  [1120, 75],
  [1150, 280],
  [1130, 560],
  [920, 650],
  [600, 675],
  [280, 645],
  [45, 585],
  [0, 340],
];

const HIDE_DEFECT_ZONES: readonly HideDefectZone[] = [
  {
    id: 'scar-brand-1',
    label: 'Ranch Brand Scar',
    polygon: [
      [340, 250],
      [425, 245],
      [435, 330],
      [350, 340],
    ],
  },
  {
    id: 'scar-belly-2',
    label: 'Tick Bite / Thin Belly Scar',
    polygon: [
      [740, 360],
      [830, 350],
      [845, 435],
      [755, 445],
    ],
  },
];

// ---------------------------------------------------------------------------
// LG-2 — OR-12 wallets (bifold turned-edge, slim raw-edge, custom)
// ---------------------------------------------------------------------------

const WALLET_SPECS: Readonly<Record<WalletStyleKind, WalletTemplateSpec>> = {
  'bifold-turned': { style: 'bifold-turned' },
  'slim-raw-edge': { style: 'slim-raw-edge' },
  custom: {
    style: 'custom',
    outerWidthMm: 200,
    outerHeightMm: 95,
    cardSlotWidthMm: 96,
    tSlotRevealMm: 48,
    cardSlotsPerSide: 2,
    seamAllowanceMm: 3.25,
    turnedEdgeAllowanceMm: 4.0,
    stitchPitch: { kind: 'pricking-iron', pitchMm: 3.38 },
  },
};

describe('LG-2 Golden: OR-12 multi-style wallet blank-doc -> shop files', () => {
  for (const style of ['bifold-turned', 'slim-raw-edge', 'custom'] as const) {
    it(
      `LG-2 ${style}: 1:1 inter-panel stitch-hole pairing, L-01 <= 0.01 mm, L-02 <= 1e-3 mm, closed SVG/DXF, multi-die clicker, HPGL <= 0.05 mm, K-08`,
      () => {
        const spec = WALLET_SPECS[style];
        const wallet = buildWalletPatterns(spec);
        expect(wallet.style).toBe(style);
        expect(wallet.allMatingStitchCountsMatched).toBe(true);
        expect(wallet.panels.length).toBeGreaterThanOrEqual(style === 'slim-raw-edge' ? 4 : 6);
        const byId = new Map(wallet.panels.map((p) => [p.id, p] as const));

        // --- 1:1 inter-panel stitch-hole pairing measured on ACTUAL hole arrays (not the flag) ---
        const outer = wallet.panels.find((p) => p.metadata?.['panelRole'] === 'outer-shell')!;
        const liner = wallet.panels.find((p) => p.metadata?.['panelRole'] === 'inner-liner')!;
        const outerHoles = outer.stitchLines[0]!.stitchLine.holes;
        const linerHoles = liner.stitchLines[0]!.stitchLine.holes;
        expect(outerHoles.length).toBeGreaterThan(40);
        expect(linerHoles.length).toBe(outerHoles.length);
        let maxShellLinerHoleOffsetMm = 0;
        for (let i = 0; i < outerHoles.length; i += 1) {
          maxShellLinerHoleOffsetMm = Math.max(
            maxShellLinerHoleOffsetMm,
            dist2(outerHoles[i]!.position, linerHoles[i]!.position),
          );
        }
        // Shell & liner are saddle-stitched through together: every hole coincides 1:1.
        expect(maxShellLinerHoleOffsetMm).toBeLessThanOrEqual(1e-9);

        // T-slot left/right side seams: equal counts and exact mirror positions about the slot centerline.
        const slots = wallet.panels.filter((p) => p.metadata?.['panelRole'] === 't-slot');
        expect(slots.length).toBe((spec.cardSlotsPerSide ?? (style === 'bifold-turned' ? 3 : 2)) * (style === 'slim-raw-edge' ? 1 : 2));
        let maxSlotMirrorErrMm = 0;
        for (const slot of slots) {
          const left = slot.stitchLines.find((s) => s.specId === 'tslot-left')!.stitchLine.holes;
          const right = slot.stitchLines.find((s) => s.specId === 'tslot-right')!.stitchLine.holes;
          expect(left.length).toBeGreaterThanOrEqual(2);
          expect(right.length).toBe(left.length);
          for (let i = 0; i < left.length; i += 1) {
            const l = left[i]!.position;
            const r = right[i]!.position;
            maxSlotMirrorErrMm = Math.max(
              maxSlotMirrorErrMm,
              Math.abs(l[0] + r[0] - wallet.cardSlotWidthMm),
              Math.abs(l[1] - r[1]),
            );
          }
        }
        expect(maxSlotMirrorErrMm).toBeLessThanOrEqual(1e-9);

        // Pocket bases (bifold/custom have L+R): identical U-seam hole sets.
        const bases = wallet.panels.filter((p) => p.metadata?.['panelRole'] === 'pocket-base');
        expect(bases.length).toBe(style === 'slim-raw-edge' ? 1 : 2);
        if (bases.length === 2) {
          const a = bases[0]!.stitchLines[0]!.stitchLine.holes;
          const b = bases[1]!.stitchLines[0]!.stitchLine.holes;
          expect(b.length).toBe(a.length);
          for (let i = 0; i < a.length; i += 1) {
            expect(dist2(a[i]!.position, b[i]!.position)).toBeLessThanOrEqual(1e-9);
          }
        }

        // Every reported paired-seam count equals the real hole arrays it references.
        for (const check of wallet.pairedSeamChecks) {
          expect(byId.has(check.panelAId)).toBe(true);
          expect(byId.has(check.panelBId)).toBe(true);
          expect(check.holeCountA).toBe(check.holeCountB);
          expect(check.matched).toBe(true);
        }

        // --- L-01 stitch pitch spacing <= 0.01 mm on every stitch line of every panel ---
        let maxL01ArcErrMm = 0;
        let maxL01ChordErrMm = 0;
        let stitchLineCount = 0;
        for (const panel of wallet.panels) {
          for (const ps of panel.stitchLines) {
            const { arcErrMm, chordErrMm } = measureStitchPitchErrorMm(ps.stitchLine);
            maxL01ArcErrMm = Math.max(maxL01ArcErrMm, arcErrMm);
            maxL01ChordErrMm = Math.max(maxL01ChordErrMm, chordErrMm);
            stitchLineCount += 1;
            // Every hole lies strictly inside the panel net outline.
            for (const pos of stitchPositions(ps.stitchLine)) {
              expect(pointInPolygon(pos, panel.netContour)).toBe(true);
            }
          }
        }
        expect(stitchLineCount).toBeGreaterThanOrEqual(wallet.panels.length);
        expect(maxL01ArcErrMm).toBeLessThanOrEqual(0.01);
        expect(maxL01ChordErrMm).toBeLessThanOrEqual(0.01);

        // --- L-02 seam / turned-edge allowance offset <= 1e-3 mm on every outer-shell edge ---
        let maxL02ErrMm = 0;
        for (let e = 0; e < outer.netContour.length; e += 1) {
          const p0 = outer.netContour[e]!;
          const p1 = outer.netContour[(e + 1) % outer.netContour.length]!;
          const measured = measurePerEdgeSeamDistance(p0, p1, outer.cutContour);
          expect(Number.isFinite(measured)).toBe(true);
          maxL02ErrMm = Math.max(maxL02ErrMm, Math.abs(measured - wallet.turnedEdgeAllowanceMm));
        }
        expect(maxL02ErrMm).toBeLessThanOrEqual(1e-3);
        expect(signedArea(outer.cutContour)).toBeGreaterThanOrEqual(signedArea(outer.netContour) - 1e-6);
        if (wallet.turnedEdgeAllowanceMm > 0) {
          // Turned-edge styles carry a flesh-side folded-edge skive on the SCORE layer.
          expect(outer.skivingZones.length).toBe(1);
          expect(outer.skivingZones[0]!.zonePolygons!.length).toBeGreaterThan(0);
        } else {
          expect(outer.skivingZones).toEqual([]);
        }

        // --- Closed SVG / DXF AC1009+AC1015 / clicker-die / HPGL per panel ---
        const panelDocs = wallet.panels.map(patternDoc);
        let maxBackplotErrMm = 0;
        for (const doc of panelDocs) {
          maxBackplotErrMm = Math.max(maxBackplotErrMm, assertShopExports(doc));
          expect(exportToSvg(doc).content).toContain('data-operation="stitch"');
        }

        // --- Multi-die clicker batch: 0 kerf, 0 open contours across every wallet panel ---
        const batch = validateClickerDieBatch(panelDocs, { tonnageFactorTonsPerInch: 0.25 });
        expect(batch.ok).toBe(true);
        expect(batch.documentCount).toBe(panelDocs.length);
        expect(batch.openContourIds).toEqual([]);
        expect(batch.items.every((item) => item.ok)).toBe(true);
        expect(batch.tonnageStatus).toBe('within_capacity');
        expect(batch.pressChecks.length).toBe(2);
        // 40-ton Herman Schwabe press fits all wallet styles (including 10-panel bifold batch).
        expect(batch.pressChecks[1]!.pressName).toContain('Herman Schwabe');
        expect(batch.pressChecks[1]!.fits).toBe(true);

        // --- K-08 byte determinism: rebuild from a blank spec, byte-identical DXF + SVG ---
        const rebuilt = buildWalletPatterns(spec);
        const outerDocA = patternDoc(outer);
        const outerDocB = patternDoc(rebuilt.panels.find((p) => p.metadata?.['panelRole'] === 'outer-shell')!);
        expect(exportToDxf(outerDocB, { version: 'AC1015' }).content).toBe(
          exportToDxf(outerDocA, { version: 'AC1015' }).content,
        );
        expect(exportToSvg(outerDocB).content).toBe(exportToSvg(outerDocA).content);

        console.info(
          `[LG-2 ${style}] panels=${String(wallet.panels.length)} shellHoles=${String(outerHoles.length)} ` +
            `shellLinerHoleOffset=${maxShellLinerHoleOffsetMm.toExponential(2)}mm tslotMirror=${maxSlotMirrorErrMm.toExponential(2)}mm ` +
            `L01arc=${maxL01ArcErrMm.toExponential(2)}mm L01chord=${maxL01ChordErrMm.toExponential(2)}mm ` +
            `L02=${maxL02ErrMm.toExponential(2)}mm hpglBackplot=${maxBackplotErrMm.toFixed(4)}mm ` +
            `dieRule=${batch.totalRuleLengthMm.toFixed(1)}mm`,
        );
      },
      TEST_TIMEOUT_MS,
    );

    it(
      `LG-2 ${style}: nested irregular hide (0 overlaps, 0 defect hits) -> nested SVG/DXF`,
      () => {
        const wallet = buildWalletPatterns(WALLET_SPECS[style]);
        const kernel = createClipper2PolygonKernel();
        const sheet: NestingSheetSpec = {
          id: `lg2-hide-${style}`,
          name: 'LG-2 Veg-Tan Side Hide',
          kind: 'irregular-hide',
          boundaryPolygon: IRREGULAR_HIDE_BOUNDARY,
          defectZones: HIDE_DEFECT_ZONES,
          borderMarginMm: 10,
          partSpacingMm: 2.0,
          laserKerfMm: 0.2,
          hideGrainAngleRad: 0,
          randomSeed: 20261128,
          maxIterations: 6,
          timeBudgetMs: 20_000,
        };
        const parts = wallet.panels.map((panel) => ({
          patternId: panel.id,
          pattern: panel,
          quantity: 1,
          grainLock: 'bidirectional-0-180' as const,
        }));
        const nest = nestLeatherPatterns(sheet, parts, kernel);
        expect(nest.placements).toHaveLength(wallet.panels.length);
        expect(nest.unplacedPatternIds).toEqual([]);
        expect(nest.sheetsUsed).toBe(1);
        expect(nest.verifiedNonOverlapping).toBe(true);
        expect(nest.verifiedWithinUsableBounds).toBe(true);

        // Independent verification: rigid placement (area preserved), 0 pairwise overlap, 0 defect hits.
        const panelById = new Map(wallet.panels.map((p) => [p.id, p] as const));
        let maxAreaDriftMm2 = 0;
        for (const placement of nest.placements) {
          const src = panelById.get(placement.patternId)!;
          maxAreaDriftMm2 = Math.max(
            maxAreaDriftMm2,
            Math.abs(Math.abs(signedArea(placement.placedCutContour)) - Math.abs(signedArea(src.cutContour))),
          );
          for (const defect of HIDE_DEFECT_ZONES) {
            const hit = kernel.booleanOp('intersection', [placement.placedCutContour], [defect.polygon], 'non-zero');
            expect(Math.abs(computeMultiPolygonArea(hit))).toBe(0);
          }
          for (const pt of placement.placedCutContour) {
            expect(pointInPolygon(pt, IRREGULAR_HIDE_BOUNDARY)).toBe(true);
          }
        }
        expect(maxAreaDriftMm2).toBeLessThanOrEqual(1e-6);
        let overlapCount = 0;
        for (let i = 0; i < nest.placements.length; i += 1) {
          for (let j = i + 1; j < nest.placements.length; j += 1) {
            const inter = kernel.booleanOp(
              'intersection',
              [nest.placements[i]!.placedCutContour],
              [nest.placements[j]!.placedCutContour],
              'non-zero',
            );
            if (Math.abs(computeMultiPolygonArea(inter)) > 0) overlapCount += 1;
          }
        }
        expect(overlapCount).toBe(0);

        // Nested hide shop file: every placed cut contour on one SVG / DXF sheet.
        const nestedPatterns: LeatherPattern2D[] = nest.placements.map((p, idx) => ({
          id: `nest-${String(idx)}-${p.patternId}`,
          name: `Nested ${p.patternId}`,
          leatherThicknessMm: panelById.get(p.patternId)!.leatherThicknessMm,
          netContour: p.placedCutContour,
          cutContour: p.placedCutContour,
          cutHoles: [],
          grainDirectionRad: p.effectiveGrainAngleRad,
          stitchLines: [],
          skivingZones: [],
          hardwareMarkers: [],
          alignmentNotches: [],
          layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
        }));
        const nestDoc = leatherPatternToExport2DDocument(nestedPatterns, {
          name: `LG-2-${style}-nested-hide`,
          includeAlignmentNotches: false,
        });
        const svg = exportToSvg(nestDoc, { marginMm: 5 });
        expect(svg.content).toContain('<svg ');
        const cutPathCount = nestDoc.layers.find((l) => l.operation === 'cut')!.contours.length;
        expect(cutPathCount).toBe(wallet.panels.length);
        for (const p of nestedPatterns) {
          expect(svg.content).toContain(`${p.id}-cut-outer`);
        }
        expect(auditDxf(exportToDxf(nestDoc, { version: 'AC1015' }).content).errors).toEqual([]);
        // K-08: nesting is seeded & deterministic -> byte-identical nested SVG.
        const nestB = nestLeatherPatterns(sheet, parts, kernel);
        expect(nestB.placements.map((p) => p.placedCutContour)).toEqual(
          nest.placements.map((p) => p.placedCutContour),
        );

        console.info(
          `[LG-2 ${style} nest] parts=${String(nest.placements.length)} util=${(nest.materialUtilization * 100).toFixed(2)}% ` +
            `overlaps=${String(overlapCount)} areaDrift=${maxAreaDriftMm2.toExponential(2)}mm2 elapsed=${nest.elapsedMs.toFixed(0)}ms`,
        );
      },
      TEST_TIMEOUT_MS,
    );
  }
});

// ---------------------------------------------------------------------------
// LG-3 — developable dopp-kit body -> unroll -> gusset -> hardware -> shop files
// ---------------------------------------------------------------------------

const LG3_BODY_RADIUS_MM = 150;
const LG3_BODY_HALF_SWEEP_RAD = 0.8; // arc width = 150 * 1.6 = 240 mm
const LG3_BODY_HEIGHT_MM = 140;
const LG3_LEATHER_T_MM = 1.6;
const LG3_GUSSET_K = 0.5;

interface Lg3Build {
  readonly unrolled: UnrollResult;
  readonly widthMm: number;
  readonly bodyPattern: LeatherPattern2D;
  readonly gussetPattern: LeatherPattern2D;
  readonly gusset: ReturnType<typeof buildGussetPattern>;
  readonly appliedEdgeAllowancesMm: readonly number[];
}

function buildLg3DoppKit(): Lg3Build {
  // Blank 3D developable body panel: barrel-front cylinder sector (R = 150 mm, 1.6 rad, H = 140 mm).
  const body: AnalyticCylinderInput = {
    kind: 'cylinder',
    patternId: 'lg3-dopp-body',
    radius: LG3_BODY_RADIUS_MM,
    frame: { origin: [0, 0, 0], xAxis: [1, 0, 0], yAxis: [0, 1, 0], zAxis: [0, 0, 1] },
    uMin: -LG3_BODY_HALF_SWEEP_RAD,
    uMax: LG3_BODY_HALF_SWEEP_RAD,
    vMin: 0,
    vMax: LG3_BODY_HEIGHT_MM,
    grainDirection3D: [0, 0, 1],
  };
  const unrolled = unrollSurface(body, { precisionProfile: 'leather' });
  const edge = (id: string) => unrolled.outerBoundary.find((e) => e.edgeId === id)!;
  const bottom = edge('bottom-arc');
  const right = edge('generator-u-max');
  const left = edge('generator-u-min');
  const widthMm = bottom.length2DMm;

  const p00 = bottom.points[0]!;
  const p10 = bottom.points[bottom.points.length - 1]!;
  const p11 = right.points[right.points.length - 1]!;
  const p01 = left.points[0]!;
  const net: readonly Point2D[] = [
    [p00[0], p00[1]],
    [p10[0], p10[1]],
    [p11[0], p11[1]],
    [p01[0], p01[1]],
  ];
  const edgeIds = ['bottom', 'right', 'top', 'left'] as const;

  // U-chain (left side down, bottom arc, right side up) receives the gusset.
  const parentPoints: readonly Point2D[] = [net[3]!, net[0]!, net[1]!, net[2]!];
  const gusset = buildGussetPattern({
    id: 'lg3-dopp-gusset',
    name: 'LG-3 Dopp Kit Gusset',
    parentPoints,
    constructionKind: 'exterior-flush',
    depthMm: 90,
    leatherThicknessMm: LG3_LEATHER_T_MM,
    neutralAxisFactor: LG3_GUSSET_K,
    seamAllowanceMm: 4.0,
    syncStitchSpec: { pitch: { kind: 'machine-spi', spi: 6 }, edgeMarginMm: 4.0, holeStyle: 'french-slit' },
    includeAlignmentNotches: true,
  });

  const seam = applyVariableSeamAllowance(
    net,
    {
      defaultAllowanceMm: 4.0,
      perEdgeOverrides: [{ edgeId: 'top', allowanceMm: 6.0 }], // zipper tape turn-under
      cornerJoin: 'miter',
    },
    { edgeIds },
  );

  // Hardware: zipper window slot along the top + 2 D-ring tab rivets on the gusset ends.
  const zipper = createHardwareMarkerFromPreset({
    id: 'zipper-window',
    label: 'YKK #5 Zipper Window',
    preset: 'custom-oblong',
    position: [widthMm * 0.5, LG3_BODY_HEIGHT_MM - 14],
    primaryDiameterMm: 6.0,
    slotLengthMm: widthMm - 50,
  });

  const bodyPattern: LeatherPattern2D = {
    id: 'lg3-dopp-body',
    name: 'LG-3 Dopp Kit Body Panel',
    leatherThicknessMm: LG3_LEATHER_T_MM,
    netContour: net,
    cutContour: seam.cutContour,
    cutHoles: [],
    edgeIds,
    grainDirectionRad: unrolled.grainAngle2DRad,
    stitchLines: [
      { specId: 'gusset-sync', name: 'Body-to-Gusset Stitch', stitchLine: gusset.parentStitchLine! },
    ],
    skivingZones: [],
    hardwareMarkers: [zipper],
    alignmentNotches: [],
    layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
  };

  let gMinX = Number.POSITIVE_INFINITY;
  let gMaxX = Number.NEGATIVE_INFINITY;
  let gMinY = Number.POSITIVE_INFINITY;
  let gMaxY = Number.NEGATIVE_INFINITY;
  for (const p of gusset.pattern.netContour) {
    gMinX = Math.min(gMinX, p[0]);
    gMaxX = Math.max(gMaxX, p[0]);
    gMinY = Math.min(gMinY, p[1]);
    gMaxY = Math.max(gMaxY, p[1]);
  }
  const gMidY = 0.5 * (gMinY + gMaxY);
  const dRings = [gMinX + 18, gMaxX - 18].map((x, i) =>
    createHardwareMarkerFromPreset({
      id: `d-ring-tab-rivet-${String(i + 1)}`,
      label: `D-Ring Tab Rivet ${String(i + 1)}`,
      preset: 'rivet-double-cap',
      position: [x, gMidY],
    }),
  );
  const gussetPattern: LeatherPattern2D = { ...gusset.pattern, hardwareMarkers: dRings };

  return { unrolled, widthMm, bodyPattern, gussetPattern, gusset, appliedEdgeAllowancesMm: seam.appliedEdgeAllowancesMm };
}

describe('LG-3 Golden: developable dopp-kit body -> unrollSurface -> gusset -> hardware -> shop files', () => {
  it(
    'LG-3: U-03 area rel <= 1e-6 & edge <= 0.05 mm, L-05 perimeter <= 0.05 mm & 1:1 holes, L-02, D-ring/zipper, SVG/DXF/clicker/HPGL, K-08',
    () => {
      const build = buildLg3DoppKit();
      const { unrolled, widthMm, gusset } = build;
      const R = LG3_BODY_RADIUS_MM;
      const H = LG3_BODY_HEIGHT_MM;
      const sweep = 2 * LG3_BODY_HALF_SWEEP_RAD;

      // --- U-03 developable unroll fidelity vs closed form ---
      expect(unrolled.strain.developabilityClass).toBe('exact-analytic');
      expect(unrolled.strain.algorithmUsed).toBe('analytic-cylinder');
      expect(unrolled.strain.invertedTriangleCount).toBe(0);
      const expectedArea = R * sweep * H;
      const areaRel = Math.abs(unrolled.strain.area2DMm2 - expectedArea) / expectedArea;
      const areaRel3D = Math.abs(unrolled.strain.area3DMm2 - expectedArea) / expectedArea;
      expect(areaRel).toBeLessThanOrEqual(1e-6);
      expect(areaRel3D).toBeLessThanOrEqual(1e-6);
      expect(unrolled.strain.maxBoundaryEdgeErrorMm).toBeLessThanOrEqual(0.05);

      // Independent 3D seam-length metrology: densely sampled 3D arc chord sum vs unrolled 2D edge length.
      const nSamples = 20_000;
      let arc3D = 0;
      let prev: Vec3 = [R * Math.cos(-LG3_BODY_HALF_SWEEP_RAD), R * Math.sin(-LG3_BODY_HALF_SWEEP_RAD), 0];
      for (let i = 1; i <= nSamples; i += 1) {
        const u = -LG3_BODY_HALF_SWEEP_RAD + (sweep * i) / nSamples;
        const cur: Vec3 = [R * Math.cos(u), R * Math.sin(u), 0];
        arc3D += dist3(prev, cur);
        prev = cur;
      }
      let maxEdgeErrMm = 0;
      for (const e of unrolled.outerBoundary) {
        const expected3D = e.edgeId.endsWith('arc') ? arc3D : H;
        maxEdgeErrMm = Math.max(maxEdgeErrMm, Math.abs(e.length2DMm - expected3D), e.lengthErrorMm);
      }
      expect(maxEdgeErrMm).toBeLessThanOrEqual(0.05);
      expect(Math.abs(widthMm - R * sweep)).toBeLessThanOrEqual(1e-6);

      // --- L-05 gusset perimeter match on the unrolled U-chain ---
      const parentLen = 2 * H + widthMm;
      const bendAllowance = Math.PI * LG3_GUSSET_K * LG3_LEATHER_T_MM; // 2 x 90 deg bends
      expect(Math.abs(gusset.parentPerimeterMm - parentLen)).toBeLessThanOrEqual(1e-6);
      expect(gusset.perimeterMismatchMm).toBeLessThanOrEqual(0.05);
      const gussetLenErrMm = Math.abs(gusset.gussetLengthMm - (parentLen + bendAllowance));
      expect(gussetLenErrMm).toBeLessThanOrEqual(0.05);
      expect(gusset.gussetWidthMm).toBeCloseTo(90 + 2 * 4.0, 9);
      // Seam lengths in 3D (unroll telemetry) agree with the unrolled parent perimeter.
      const chain3D = ['generator-u-min', 'bottom-arc', 'generator-u-max']
        .map((id) => unrolled.outerBoundary.find((e) => e.edgeId === id)!.length3DMm)
        .reduce((a, b) => a + b, 0);
      expect(Math.abs(chain3D - gusset.parentPerimeterMm)).toBeLessThanOrEqual(0.05);

      // Exact 1:1 stitch-hole pairing: count actual holes on body + both gusset edges.
      const parentHoles = gusset.parentStitchLine!.holes.length;
      const leftHoles = gusset.gussetLeftStitchLine!.holes.length;
      const rightHoles = gusset.gussetRightStitchLine!.holes.length;
      expect(parentHoles).toBeGreaterThan(50);
      expect(leftHoles).toBe(parentHoles);
      expect(rightHoles).toBe(parentHoles);
      const gussetStitchHoleTotal = build.gussetPattern.stitchLines.reduce(
        (sum, s) => sum + s.stitchLine.holes.length,
        0,
      );
      expect(gussetStitchHoleTotal).toBe(2 * parentHoles);
      for (const pos of stitchPositions(gusset.parentStitchLine!)) {
        // Every stitch hole lies strictly inside the cut contour and within the net panel bounds
        // (start/end holes of the open U-chain sit right on the top net edge y = H).
        expect(pointInPolygon(pos, build.bodyPattern.cutContour)).toBe(true);
        expect(pos[0]).toBeGreaterThanOrEqual(-1e-6);
        expect(pos[0]).toBeLessThanOrEqual(widthMm + 1e-6);
        expect(pos[1]).toBeGreaterThanOrEqual(-1e-6);
        expect(pos[1]).toBeLessThanOrEqual(H + 1e-6);
      }
      const l01 = [gusset.parentStitchLine!, gusset.gussetLeftStitchLine!, gusset.gussetRightStitchLine!].map(
        measureStitchPitchErrorMm,
      );
      const maxL01 = Math.max(...l01.map((m) => Math.max(m.arcErrMm, m.chordErrMm)));
      expect(maxL01).toBeLessThanOrEqual(0.01);

      // --- L-02 body seam allowance (4 mm sides/bottom, 6 mm zipper top) ---
      expect(build.appliedEdgeAllowancesMm).toEqual([4, 4, 6, 4]);
      let maxL02ErrMm = 0;
      const net = build.bodyPattern.netContour;
      for (let e = 0; e < net.length; e += 1) {
        const measured = measurePerEdgeSeamDistance(net[e]!, net[(e + 1) % net.length]!, build.bodyPattern.cutContour);
        maxL02ErrMm = Math.max(maxL02ErrMm, Math.abs(measured - build.appliedEdgeAllowancesMm[e]!));
      }
      expect(maxL02ErrMm).toBeLessThanOrEqual(1e-3);

      // --- Hardware markers: zipper window + 2 D-ring tab rivets land as cut holes ---
      const zipper = build.bodyPattern.hardwareMarkers[0]!;
      expect(zipper.cutContours).toHaveLength(1);
      for (const pt of zipper.cutContours![0]!) {
        expect(pointInPolygon(pt, net)).toBe(true);
      }
      expect(build.gussetPattern.hardwareMarkers).toHaveLength(2);
      for (const hw of build.gussetPattern.hardwareMarkers) {
        expect(hw.preset).toBe('rivet-double-cap');
        expect(hw.cutContours).toHaveLength(1);
        expect(hw.clearanceContours).toHaveLength(1);
        for (const pt of hw.cutContours![0]!) {
          expect(Math.abs(dist2(pt, hw.position) - 1.5)).toBeLessThanOrEqual(1e-9); // Ø3.0 mm
          expect(pointInPolygon(pt, build.gussetPattern.cutContour)).toBe(true);
        }
      }

      // --- Shop exports: per-pattern + combined kit ---
      const bodyDoc = patternDoc(build.bodyPattern);
      const gussetDoc = patternDoc(build.gussetPattern);
      const bodyCut = bodyDoc.layers.find((l) => l.operation === 'cut')!;
      expect(bodyCut.contours.some((c) => c.id.includes('-hw-zipper-window-cut-'))).toBe(true);
      const gussetCut = gussetDoc.layers.find((l) => l.operation === 'cut')!;
      expect(gussetCut.contours.filter((c) => c.id.includes('-hw-d-ring-tab-rivet-')).length).toBe(2);
      let maxBackplotErrMm = 0;
      for (const doc of [bodyDoc, gussetDoc]) {
        maxBackplotErrMm = Math.max(maxBackplotErrMm, assertShopExports(doc));
        const svg = exportToSvg(doc).content;
        expect(svg).toContain('data-operation="stitch"');
      }
      const kitDoc = leatherPatternToExport2DDocument([build.bodyPattern, build.gussetPattern], {
        name: 'LG-3-dopp-kit',
        includeAlignmentNotches: true,
      });
      expect(auditDxf(exportToDxf(kitDoc, { version: 'AC1009' }).content).errors).toEqual([]);
      const batch = validateClickerDieBatch([bodyDoc, gussetDoc], { tonnageFactorTonsPerInch: 0.3 });
      expect(batch.ok).toBe(true);
      expect(batch.openContourIds).toEqual([]);
      expect(batch.documentCount).toBe(2);

      // --- K-08: rebuild from blank, byte-identical DXF / SVG / HPGL ---
      const again = buildLg3DoppKit();
      const kitAgain = leatherPatternToExport2DDocument([again.bodyPattern, again.gussetPattern], {
        name: 'LG-3-dopp-kit',
        includeAlignmentNotches: true,
      });
      expect(exportToDxf(kitAgain, { version: 'AC1015' }).content).toBe(
        exportToDxf(kitDoc, { version: 'AC1015' }).content,
      );
      expect(exportToSvg(kitAgain).content).toBe(exportToSvg(kitDoc).content);
      expect(exportToHpgl(kitAgain).content).toBe(exportToHpgl(kitDoc).content);

      console.info(
        `[LG-3] areaRel=${areaRel.toExponential(2)} edgeErr=${maxEdgeErrMm.toExponential(2)}mm ` +
          `L05mismatch=${gusset.perimeterMismatchMm.toExponential(2)}mm gussetLenErr=${gussetLenErrMm.toExponential(2)}mm ` +
          `holes=${String(parentHoles)}/${String(leftHoles)}/${String(rightHoles)} L01=${maxL01.toExponential(2)}mm ` +
          `L02=${maxL02ErrMm.toExponential(2)}mm hpglBackplot=${maxBackplotErrMm.toFixed(4)}mm`,
      );
    },
    TEST_TIMEOUT_MS,
  );
});

// ---------------------------------------------------------------------------
// LG-4 — doubly-curved holster -> Squish (leather-vegtan) -> SquishBack -> shop files
// ---------------------------------------------------------------------------

const LG4_NX = 8;
const LG4_NY = 8;
const LG4_W_MM = 140;
const LG4_H_MM = 100;
const LG4_DOME_MM = 12;

/**
 * Wet-moulded holster blank: `z = h sin(pi u) sin(pi v)` over 140 x 100 mm with a union-jack
 * (quad-center) triangulation so mesh connectivity is exactly mirror-symmetric in X and Y.
 */
function buildSymmetricHolsterMesh(): TriangulatedSurfaceMesh {
  const stride = LG4_NX + 1;
  const cornerCount = stride * (LG4_NY + 1);
  const vertices3D = new Float64Array((cornerCount + LG4_NX * LG4_NY) * 3);
  const evalXYZ = (u: number, v: number): Vec3 => [
    (u - 0.5) * LG4_W_MM,
    (v - 0.5) * LG4_H_MM,
    LG4_DOME_MM * Math.sin(Math.PI * u) * Math.sin(Math.PI * v),
  ];
  for (let j = 0; j <= LG4_NY; j += 1) {
    for (let i = 0; i <= LG4_NX; i += 1) {
      const p = evalXYZ(i / LG4_NX, j / LG4_NY);
      vertices3D.set(p, 3 * (j * stride + i));
    }
  }
  const tris: number[] = [];
  for (let j = 0; j < LG4_NY; j += 1) {
    for (let i = 0; i < LG4_NX; i += 1) {
      const c = cornerCount + j * LG4_NX + i;
      vertices3D.set(evalXYZ((i + 0.5) / LG4_NX, (j + 0.5) / LG4_NY), 3 * c);
      const v00 = j * stride + i;
      const v10 = v00 + 1;
      const v01 = v00 + stride;
      const v11 = v01 + 1;
      tris.push(v00, v10, c, v10, v11, c, v11, v01, c, v01, v00, c);
    }
  }
  return {
    kind: 'mesh',
    patternId: 'lg4-holster-shell',
    vertices3D,
    triangles: Uint32Array.from(tris),
    grainDirection3D: [1, 0, 0],
  };
}

function flatOuterPolygon(unrolled: UnrollResult): Point2D[] {
  const poly: Point2D[] = [];
  for (const edge of unrolled.outerBoundary) {
    for (const pt of edge.points) {
      const last = poly[poly.length - 1];
      if (last === undefined || dist2(pt, last) > 1e-6) poly.push([pt[0], pt[1]]);
    }
  }
  if (poly.length > 1 && dist2(poly[0]!, poly[poly.length - 1]!) <= 1e-6) poly.pop();
  return signedArea(poly) < 0 ? poly.reverse() : poly;
}

function vertex2D(unrolled: UnrollResult, idx: number): Vec2 {
  const v = unrolled.correspondence.vertices2D;
  return [v[2 * idx]!, v[2 * idx + 1]!];
}

function vertex3D(unrolled: UnrollResult, idx: number): Vec3 {
  const v = unrolled.correspondence.vertices3D;
  return [v[3 * idx]!, v[3 * idx + 1]!, v[3 * idx + 2]!];
}

function buildLg4Holster(): {
  readonly unrolled: UnrollResult;
  readonly pattern: LeatherPattern2D;
  readonly stitch: GeneratedStitchLine;
} {
  const unrolled = unrollSurface(buildSymmetricHolsterMesh(), {
    mode: 'squish-lscm-arap',
    elasticityPreset: 'leather-vegtan',
    precisionProfile: 'leather',
  });
  const trim = flatOuterPolygon(unrolled);
  const stitch = generateStitchLine({
    points: trim,
    closed: true,
    edgeMarginMm: 6.0,
    pitch: { kind: 'machine-spi', spi: 6 },
    holeStyle: 'french-slit',
    distributionMode: 'anchor-corners',
  });
  const pattern: LeatherPattern2D = {
    id: 'lg4-holster-flat',
    name: 'LG-4 Molded Holster Flat',
    leatherThicknessMm: 3.4,
    netContour: trim,
    cutContour: trim,
    cutHoles: [],
    grainDirectionRad: unrolled.grainAngle2DRad,
    stitchLines: [{ specId: 'holster-welt-stitch', name: 'Holster Welt Stitch', stitchLine: stitch }],
    skivingZones: [],
    hardwareMarkers: [],
    alignmentNotches: [],
    layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
  };
  return { unrolled, pattern, stitch };
}

describe('LG-4 Golden: doubly-curved holster -> Squish leather-vegtan -> SquishBack -> shop files', () => {
  it(
    'LG-4: U-04/U-05 0 inverted tris & mirror symmetry <= 1e-6, U-06 SquishBack <= 0.05 mm, SVG/DXF/HPGL X-14 <= 0.05 mm, K-08',
    () => {
      const { unrolled, pattern, stitch } = buildLg4Holster();
      const stride = LG4_NX + 1;

      // --- U-04 / U-05 Squish strain gates ---
      expect(unrolled.strain.developabilityClass).toBe('doubly-curved');
      expect(unrolled.strain.algorithmUsed).toBe('lscm-arap');
      expect(unrolled.strain.invertedTriangleCount).toBe(0);
      expect(unrolled.strain.perTriangleArealStrain).toHaveLength(LG4_NX * LG4_NY * 4);
      expect(Number.isFinite(unrolled.strain.maxLinearStretchPct)).toBe(true);
      // Veg-tan resists stretch (4:1 stretch/compress weight) more than chrome-tan on the same blank.
      const chrome = unrollSurface(buildSymmetricHolsterMesh(), {
        mode: 'squish-lscm-arap',
        elasticityPreset: 'leather-chrome',
        precisionProfile: 'leather',
      });
      expect(chrome.strain.invertedTriangleCount).toBe(0);
      expect(unrolled.strain.maxLinearStretchPct).toBeLessThan(chrome.strain.maxLinearStretchPct);

      // Mirror symmetry (rigid-motion invariant): center-relative radii of X- and Y-mirrored vertices.
      const centerIdx = (LG4_NY / 2) * stride + LG4_NX / 2;
      const c2 = vertex2D(unrolled, centerIdx);
      let maxMirrorAsym = 0;
      for (let j = 0; j <= LG4_NY; j += 1) {
        for (let i = 0; i <= LG4_NX; i += 1) {
          const r0 = dist2(vertex2D(unrolled, j * stride + i), c2);
          const rx = dist2(vertex2D(unrolled, j * stride + (LG4_NX - i)), c2);
          const ry = dist2(vertex2D(unrolled, (LG4_NY - j) * stride + i), c2);
          const scale = Math.max(40, r0);
          maxMirrorAsym = Math.max(maxMirrorAsym, Math.abs(r0 - rx) / scale, Math.abs(r0 - ry) / scale);
        }
      }
      expect(maxMirrorAsym).toBeLessThanOrEqual(1e-6);

      // --- 2D trim & stitch curves on the flat blank ---
      expect(pattern.cutContour.length).toBe(2 * (LG4_NX + LG4_NY));
      expect(stitch.holes.length).toBeGreaterThan(60);
      for (const pos of stitchPositions(stitch)) {
        expect(pointInPolygon(pos, pattern.cutContour)).toBe(true);
      }
      const l01 = measureStitchPitchErrorMm(stitch);
      expect(l01.arcErrMm).toBeLessThanOrEqual(0.01);

      // --- U-06 SquishBack: 2D stitch curve -> 3D -> flat round trip ---
      const corr = unrolled.correspondence;
      const stitch2D: Vec2[] = stitch.holes.map((h) => [h.position[0], h.position[1]]);
      const stitchBack = squishBackCurve(corr, [...stitch2D, stitch2D[0]!]);
      expect(stitchBack.allInsideDomain).toBe(true);
      expect(stitchBack.points3D.length).toBeGreaterThanOrEqual(stitch2D.length + 1);
      let maxStitchRoundTrip2DMm = 0;
      let maxOnSurfaceMm = 0;
      for (const p2 of stitch2D) {
        const back = squishBackPoint(corr, p2);
        expect(back.isInsideDomain).toBe(true);
        const proj = project3DPointToFlat(corr, back.point3D);
        maxStitchRoundTrip2DMm = Math.max(maxStitchRoundTrip2DMm, dist2(proj.point2D, p2));
        maxOnSurfaceMm = Math.max(maxOnSurfaceMm, proj.distanceToSurfaceMm);
      }
      for (const p of stitchBack.points3D) {
        maxOnSurfaceMm = Math.max(maxOnSurfaceMm, project3DPointToFlat(corr, p).distanceToSurfaceMm);
      }
      expect(maxStitchRoundTrip2DMm).toBeLessThanOrEqual(0.05);
      expect(maxOnSurfaceMm).toBeLessThanOrEqual(0.05);

      // 3D stitch-groove round trip: mid-row mesh polyline (3D) -> flat -> SquishBack -> original 3D path.
      const midRow = Array.from({ length: LG4_NX - 1 }, (_, k) => (LG4_NY / 2) * stride + (k + 1));
      const groove3D = midRow.map((idx) => vertex3D(unrolled, idx));
      const groove2D = groove3D.map((p) => {
        const proj = project3DPointToFlat(corr, p);
        expect(proj.distanceToSurfaceMm).toBeLessThanOrEqual(1e-6);
        return proj.point2D;
      });
      const grooveBack = squishBackCurve(corr, groove2D);
      expect(grooveBack.allInsideDomain).toBe(true);
      let maxGrooveErrMm = Math.max(
        dist3(grooveBack.points3D[0]!, groove3D[0]!),
        dist3(grooveBack.points3D[grooveBack.points3D.length - 1]!, groove3D[groove3D.length - 1]!),
      );
      for (const p of grooveBack.points3D) {
        let best = Number.POSITIVE_INFINITY;
        for (let k = 0; k + 1 < groove3D.length; k += 1) {
          best = Math.min(best, pointToSegment3D(p, groove3D[k]!, groove3D[k + 1]!));
        }
        maxGrooveErrMm = Math.max(maxGrooveErrMm, best);
      }
      for (let k = 0; k < groove3D.length; k += 1) {
        maxGrooveErrMm = Math.max(maxGrooveErrMm, dist3(squishBackPoint(corr, groove2D[k]!).point3D, groove3D[k]!));
      }
      expect(maxGrooveErrMm).toBeLessThanOrEqual(0.05);

      // Trim curve round trip: every flat boundary vertex maps back onto its 3D blank boundary vertex.
      const boundaryIdx: number[] = [];
      for (let i = 0; i <= LG4_NX; i += 1) boundaryIdx.push(i, LG4_NY * stride + i);
      for (let j = 1; j < LG4_NY; j += 1) boundaryIdx.push(j * stride, j * stride + LG4_NX);
      let maxTrimErrMm = 0;
      for (const idx of boundaryIdx) {
        const back = squishBackPoint(corr, vertex2D(unrolled, idx));
        maxTrimErrMm = Math.max(maxTrimErrMm, dist3(back.point3D, vertex3D(unrolled, idx)));
      }
      expect(maxTrimErrMm).toBeLessThanOrEqual(0.05);

      // --- Shop exports: SVG / DXF / clicker / HPGL X-14 back-plot ---
      const doc = patternDoc(pattern);
      const backplotErrMm = assertShopExports(doc);
      expect(exportToSvg(doc).content).toContain('data-operation="stitch"');
      const drag = exportToHpgl(doc, { knifeCompensation: { mode: 'drag', bladeOffsetMm: 0.5 } });
      const dragParsed = parseHpgl(drag.content);
      expect(dragParsed.errors).toEqual([]);
      expect(dragParsed.endsWithPenPark).toBe(true);

      // --- K-08: rebuild from blank mesh; squish + exports byte-identical ---
      const again = buildLg4Holster();
      expect(Array.from(again.unrolled.correspondence.vertices2D)).toEqual(Array.from(corr.vertices2D));
      const docAgain = patternDoc(again.pattern);
      expect(exportToSvg(docAgain).content).toBe(exportToSvg(doc).content);
      expect(exportToDxf(docAgain, { version: 'AC1015' }).content).toBe(exportToDxf(doc, { version: 'AC1015' }).content);
      expect(exportToHpgl(docAgain).content).toBe(exportToHpgl(doc).content);

      console.info(
        `[LG-4] inverted=${String(unrolled.strain.invertedTriangleCount)} mirrorAsym=${maxMirrorAsym.toExponential(2)} ` +
          `vegtanStretch=${unrolled.strain.maxLinearStretchPct.toFixed(3)}% chromeStretch=${chrome.strain.maxLinearStretchPct.toFixed(3)}% ` +
          `areaDelta=${unrolled.strain.areaDeltaPct.toFixed(4)}% stitchRT2D=${maxStitchRoundTrip2DMm.toExponential(2)}mm ` +
          `onSurface=${maxOnSurfaceMm.toExponential(2)}mm groove3D=${maxGrooveErrMm.toExponential(2)}mm trim3D=${maxTrimErrMm.toExponential(2)}mm ` +
          `L01=${l01.arcErrMm.toExponential(2)}mm hpglBackplot=${backplotErrMm.toFixed(4)}mm holes=${String(stitch.holes.length)}`,
      );
    },
    TEST_TIMEOUT_MS,
  );
});

// ---------------------------------------------------------------------------
// LG-5 — dress 20/18 & heavy 22/20 watch straps
// ---------------------------------------------------------------------------

/** Replace polygonal Ø2.0 mm sizing-hole contours with their exact analytic circles (hardware marker data). */
function withAnalyticSizingHoles(
  doc: Export2DDocument,
  holes: readonly { readonly position: Point2D; readonly radiusMm: number }[],
): { readonly doc: Export2DDocument; readonly replaced: number; readonly maxRadiusErrMm: number } {
  let replaced = 0;
  let maxRadiusErrMm = 0;
  const layers = doc.layers.map((layer) => {
    if (layer.operation !== 'cut') return layer;
    const contours = layer.contours.map((c): Contour2D => {
      if (c.role !== 'hole') return c;
      const pts = c.curves.flatMap((cv) => (cv.kind === 'line' ? [cv.start] : []));
      if (pts.length !== c.curves.length || pts.length < 8) return c;
      const match = holes.find((h) => pts.every((p) => Math.abs(dist2(p, h.position) - h.radiusMm) <= 1e-6));
      if (match === undefined) return c;
      for (const p of pts) {
        maxRadiusErrMm = Math.max(maxRadiusErrMm, Math.abs(dist2(p, match.position) - match.radiusMm));
      }
      replaced += 1;
      return { ...c, curves: [{ kind: 'circle', center: match.position, radius: match.radiusMm }] };
    });
    return { ...layer, contours };
  });
  return { doc: { ...doc, layers }, replaced, maxRadiusErrMm };
}

const LG5_CASES: readonly {
  readonly style: WatchStrapStyleKind;
  readonly caseLugOpeningMm: number;
  readonly buckleWidthMm: number;
}[] = [
  { style: 'dress-standard', caseLugOpeningMm: 20.0, buckleWidthMm: 18 },
  { style: 'heavy-tool', caseLugOpeningMm: 22.0, buckleWidthMm: 20 },
];

/** Realistic heavy-leather drag-knife blade offset (60 deg blade); R = 1.0 mm < 1.5 * 1.0 mm. */
const LG5_DRAG_BLADE_OFFSET_MM = 1.0;

describe('LG-5 Golden: dress 20/18 & heavy 22/20 watch straps -> shop files', () => {
  for (const tc of LG5_CASES) {
    it(
      `LG-5 ${tc.style} ${String(tc.caseLugOpeningMm)}/${String(tc.buckleWidthMm)}: SKIVE+STITCH layers, Ø2.0 DRAG_KNIFE_TIGHT_RADIUS, lug clearance in [0.20, 0.40] mm, L-01, K-08`,
      () => {
        const lugWidthMm = tc.caseLugOpeningMm - 0.3;
        const spec = {
          style: tc.style,
          lugWidthMm,
          buckleWidthMm: tc.buckleWidthMm,
          holeShape: 'round-2mm',
          paddingMode: tc.style === 'dress-standard' ? 'padded' : 'flat',
        } as const;
        const strap = buildWatchStrapPatterns(spec);
        expect(strap.patterns).toHaveLength(4);

        // --- Lug clearance contract (HG-1 <-> LG-5): measured strap lug-end width vs case opening ---
        let maxClearanceDevMm = 0;
        const clearances: number[] = [];
        for (const piece of [strap.tailPattern, strap.bucklePattern]) {
          const lugEnd = piece.cutContour.filter((p) => Math.abs(p[0]) <= 1e-9);
          expect(lugEnd).toHaveLength(2);
          const measuredLugEndWidthMm = Math.abs(lugEnd[0]![1] - lugEnd[1]![1]);
          const clearance = tc.caseLugOpeningMm - measuredLugEndWidthMm;
          clearances.push(clearance);
          expect(clearance).toBeGreaterThanOrEqual(0.2);
          expect(clearance).toBeLessThanOrEqual(0.4);
          maxClearanceDevMm = Math.max(maxClearanceDevMm, Math.abs(clearance - 0.3));
          // No strap point is wider than the lug end (0 interference with the case horns).
          for (const p of piece.cutContour) {
            expect(Math.abs(p[1])).toBeLessThanOrEqual(lugWidthMm * 0.5 + 1e-9);
          }
        }
        expect(maxClearanceDevMm).toBeLessThanOrEqual(1e-9);

        // --- SKIVE zones (SCORE layer) + STITCH layer present in the docs, SVG and DXF ---
        expect(strap.tailPattern.skivingZones).toHaveLength(1);
        expect(strap.bucklePattern.skivingZones).toHaveLength(2);
        const strapDocs = strap.patterns.map(patternDoc);
        let maxBackplotErrMm = 0;
        for (const [k, piece] of [strap.tailPattern, strap.bucklePattern].entries()) {
          const doc = strapDocs[k]!;
          const skiveLayer = doc.layers.find((l) => l.operation === 'score');
          const stitchLayer = doc.layers.find((l) => l.operation === 'stitch');
          expect(skiveLayer).toBeDefined();
          expect(stitchLayer).toBeDefined();
          const skiveIds = skiveLayer!.contours.map((c) => c.id).filter((id) => id.includes('-skive-'));
          expect(skiveIds.length).toBe(
            piece.skivingZones.reduce((n, z) => n + (z.zonePolygons?.length ?? 0), 0),
          );
          expect(skiveIds.length).toBeGreaterThan(0);
          expect(stitchLayer!.contours.length).toBe(piece.stitchLines[0]!.stitchLine.holes.length);

          const svg = exportToSvg(doc).content;
          expect(svg).toContain('data-operation="score"');
          expect(svg).toContain('data-operation="stitch"');
          for (const id of skiveIds) expect(svg).toContain(id);
          const dxfAudit = auditDxf(exportToDxf(doc, { version: 'AC1015' }).content);
          expect(dxfAudit.errors).toEqual([]);
          const dxf = exportToDxf(doc, { version: 'AC1015' }).content;
          expect(dxf).toMatch(/\n\s*8\r?\n\s*SCORE\r?\n/);
          expect(dxf).toMatch(/\n\s*8\r?\n\s*STITCH\r?\n/);

          const l01 = measureStitchPitchErrorMm(piece.stitchLines[0]!.stitchLine);
          expect(l01.arcErrMm).toBeLessThanOrEqual(0.01);
        }
        for (const doc of strapDocs) {
          maxBackplotErrMm = Math.max(maxBackplotErrMm, assertShopExports(doc));
        }
        const batch = validateClickerDieBatch(strapDocs, { tonnageFactorTonsPerInch: 0.4 });
        expect(batch.ok).toBe(true);
        expect(batch.openContourIds).toEqual([]);

        // --- Ø2.0 mm sizing holes -> DRAG_KNIFE_TIGHT_RADIUS in HPGL drag-knife export ---
        const sizing = strap.tailPattern.hardwareMarkers.filter((m) => m.id.startsWith('strap-hole-'));
        expect(sizing.length).toBe(tc.style === 'dress-standard' ? 6 : 7);
        for (const m of sizing) {
          expect(m.preset).toBe('custom-round');
          expect(m.primaryDiameterMm).toBe(2.0);
        }
        const tailDoc = strapDocs[0]!;
        const analytic = withAnalyticSizingHoles(
          tailDoc,
          sizing.map((m) => ({ position: m.position, radiusMm: m.primaryDiameterMm * 0.5 })),
        );
        // Each hole is emitted twice (pattern cutHoles + hardware cut contour): all are true Ø2.0 rings.
        expect(analytic.replaced).toBe(2 * sizing.length);
        expect(analytic.maxRadiusErrMm).toBeLessThanOrEqual(1e-9);
        expect(1.0).toBeLessThan(1.5 * LG5_DRAG_BLADE_OFFSET_MM);
        const dragOpts = { knifeCompensation: { mode: 'drag', bladeOffsetMm: LG5_DRAG_BLADE_OFFSET_MM } } as const;
        const drag = exportToHpgl(analytic.doc, dragOpts);
        const tight = drag.diagnostics.filter((d) => d.code === 'DRAG_KNIFE_TIGHT_RADIUS');
        expect(tight.length).toBe(analytic.replaced);
        for (const d of tight) expect(d.severity).toBe('warning');
        expect(parseHpgl(drag.content).errors).toEqual([]);
        // Negative control: a fine 0.5 mm offset blade (1.5 * 0.5 = 0.75 < R = 1.0) raises no warning.
        const fine = exportToHpgl(analytic.doc, { knifeCompensation: { mode: 'drag', bladeOffsetMm: 0.5 } });
        expect(fine.diagnostics.filter((d) => d.code === 'DRAG_KNIFE_TIGHT_RADIUS')).toEqual([]);
        // Analytic-circle doc still back-plots within X-14 tolerance.
        expectBackplotWithin(measureHpglBackplot(analytic.doc, exportToHpgl(analytic.doc).content), 0.05);

        // --- K-08: rebuild from blank spec -> byte-identical drag HPGL + DXF ---
        const again = buildWatchStrapPatterns(spec);
        const tailAgain = withAnalyticSizingHoles(
          patternDoc(again.tailPattern),
          again.tailPattern.hardwareMarkers
            .filter((m) => m.id.startsWith('strap-hole-'))
            .map((m) => ({ position: m.position, radiusMm: m.primaryDiameterMm * 0.5 })),
        );
        expect(exportToHpgl(tailAgain.doc, dragOpts).content).toBe(drag.content);
        expect(exportToDxf(patternDoc(again.bucklePattern), { version: 'AC1015' }).content).toBe(
          exportToDxf(strapDocs[1]!, { version: 'AC1015' }).content,
        );

        console.info(
          `[LG-5 ${tc.style}] lug=${lugWidthMm.toFixed(2)}mm clearance=${clearances.map((c) => c.toFixed(4)).join('/')}mm ` +
            `sizingHoles=${String(sizing.length)} tightRadiusWarnings=${String(tight.length)} ` +
            `hpglBackplot=${maxBackplotErrMm.toFixed(4)}mm dieRule=${batch.totalRuleLengthMm.toFixed(1)}mm`,
        );
      },
      TEST_TIMEOUT_MS,
    );
  }
});
