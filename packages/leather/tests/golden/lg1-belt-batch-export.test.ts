/**
 * Wave 10 Track C — `LG-1` Full 31-Size Belt Family Batch Export Golden Acceptance.
 *
 * Proves:
 * - Full 31-size US (`26–60 in`, 18 sizes) + EU (`70–130 cm`, 13 sizes) `LG-1` belt family via
 *   `generateBeltSizeFamilyConfigurations()` driven through `exportConfigurationsBatch()`.
 * - `OR-10` automatic tiling on 1016 × 610 mm laser bed for all 24/31 sizes with cut length > 1016 mm
 *   (US 34–60 in = 14 sizes, EU 85–130 cm = 10 sizes; US 26–32 in & EU 70–80 cm fit on 1 tile).
 * - `OR-02` 0.00 mm kerf closed clicker-die DXF (`auditDxf PASS`, 0 open contours) + `L-01` stitch pitch.
 * - `L-04` Horween backbone hide nesting (0 scar/defect overlap via Clipper2 intersection, grain error <= 1°).
 * - `K-08` 100% byte-identical stored `.zip` across 2 consecutive 31-size runs + `readStoredZip` CRC-32 + `P-13 = 0`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  DocumentSession,
  generateBeltSizeFamilyConfigurations,
  type BRepKernel,
} from '@sjcad/kernel';
import {
  auditDxf,
  createClipper2PolygonKernel,
  DEFAULT_LASER_BED_MM,
  exportClickerDie,
  exportConfigurationsBatch,
  exportTiled2D,
  parseHpgl,
  readStoredZip,
} from '@sjcad/interchange';
import {
  buildBeltPattern,
  computeGrainAlignmentErrorDeg,
  computeMultiPolygonArea,
  leatherPatternToExport2DDocument,
  nestLeatherPatterns,
  OWNER_HIDE_LIBRARY,
  type BeltBuildResult,
  type HideDefectZone,
  type NestingSheetSpec,
} from '../../src/index.js';

const TEST_TIMEOUT_MS = 60_000;

describe('LG-1 Golden Acceptance: 31-Size US/EU Belt Family Batch Export, OR-10 Tiling, OR-02 Clicker Die & L-04 Horween Nesting', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  }, TEST_TIMEOUT_MS);

  afterAll(() => {
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
    kernel.dispose();
  });

  it(
    'batch-exports all 31 US/EU LG-1 belt sizes deterministically (K-08) with 24/31 OR-10 auto-tiled, 0-kerf OR-02 die DXF, and P-13 = 0',
    () => {
      const polygonKernel = createClipper2PolygonKernel();
      const beltTable = generateBeltSizeFamilyConfigurations({
        systems: ['US', 'EU'],
        waistSizeParameterName: 'waistSize',
        beltWidthParameterName: 'beltWidth',
        beltWidthMm: 38.1,
        buckleFoldParameterName: 'buckleFold',
        tipLengthParameterName: 'tipLength',
        styleLabel: 'Heavy',
      });
      expect(beltTable.rows.length).toBe(31);

      const session = new DocumentSession(kernel, [], {
        documentName: 'LG-1 Belt Family 38.1mm',
        precisionProfile: 'leather',
        parameters: [
          { name: 'waistSize', expression: '36 in', unit: 'mm' },
          { name: 'beltWidth', expression: '38.1 mm', unit: 'mm' },
          { name: 'buckleFold', expression: '50.8 mm', unit: 'mm' },
          { name: 'tipLength', expression: '139.7 mm', unit: 'mm' },
        ],
      });

      try {
        session.execute({
          type: 'IMPORT_CONFIGURATION_TABLE',
          mode: 'replace',
          activeConfigurationId: beltTable.activeConfigurationId,
          rows: beltTable.rows,
        });

        const builtByConfig = new Map<string, BeltBuildResult>();
        const renderBelt2D = ({
          configuration,
          resolvedParameters,
        }: {
          readonly configuration: { readonly id: string; readonly name: string };
          readonly resolvedParameters: Readonly<Record<string, number>>;
        }) => {
          const isUs = configuration.id.startsWith('us-');
          const sizeSystem = isUs ? ('US' as const) : ('EU' as const);
          const waistMm = resolvedParameters['waistSize']!;
          const sizeValue = isUs ? Math.round(waistMm / 25.4) : Math.round(waistMm / 10);
          const belt = buildBeltPattern(
            {
              id: configuration.id,
              name: configuration.name,
              sizeSystem,
              sizeValue,
              widthMm: resolvedParameters['beltWidth']!,
              stylePreset: 'heavy-gun',
              buckleFoldAllowanceMm: resolvedParameters['buckleFold']!,
              tipLengthMm: resolvedParameters['tipLength']!,
            },
            polygonKernel,
          );
          builtByConfig.set(configuration.id, belt);
          return [
            leatherPatternToExport2DDocument([belt.primaryPattern], {
              name: belt.primaryPattern.name,
              precisionProfile: 'leather',
            }),
          ];
        };

        const preActive = kernel.getActiveShapeCount();
        const preWasm = kernel.getWasmShapeCount();

        const run1 = exportConfigurationsBatch({
          session,
          kernel,
          formats: ['svg-laser', 'dxf-ac1015', 'dxf-clicker-die', 'svg-tiled-belt'],
          render2dForConfiguration: renderBelt2D,
        });
        const run2 = exportConfigurationsBatch({
          session,
          kernel,
          formats: ['svg-laser', 'dxf-ac1015', 'dxf-clicker-die', 'svg-tiled-belt'],
          render2dForConfiguration: renderBelt2D,
        });

        // P-13 = 0 WASM leaks & K-08 byte-identical 31-size archive
        expect(kernel.getActiveShapeCount()).toBe(preActive);
        expect(kernel.getWasmShapeCount()).toBe(preWasm);
        expect(run1.zipBytes).not.toBeNull();
        expect(run2.zipBytes).not.toBeNull();
        expect(Buffer.compare(run1.zipBytes!, run2.zipBytes!)).toBe(0);
        expect(run1.manifest.configurationCount).toBe(31);
        expect(run1.manifestJson).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);

        // Verify stored ZIP CRC-32 across all entries
        const zipEntries = readStoredZip(run1.zipBytes!);
        expect(zipEntries.length).toBe(run1.artifacts.length + 1);

        // OR-10 auto-tiling audit: exactly 24/31 sizes exceed 1016 mm (US 34-60 = 14, EU 85-130 = 10)
        let exceededBedCount = 0;
        let singleTileCount = 0;
        for (const row of beltTable.rows) {
          const belt = builtByConfig.get(row.id)!;
          expect(belt).toBeDefined();
          // Exact L = F + S + T formula verification
          expect(Math.abs(belt.cutLengthMmL - (belt.buckleFoldMmF + belt.sizeMmS + belt.tipLengthMmT))).toBeLessThanOrEqual(1e-9);
          // L-01 stitch pitch accuracy
          for (const span of belt.stitchLine.spanSummaries) {
            expect(Math.abs(span.effectivePitchMm - belt.stitchLine.targetPitchMm)).toBeLessThanOrEqual(
              belt.stitchLine.targetPitchMm * 0.15,
            );
          }

          const rowTiles = run1.artifacts.filter(
            (a) => a.configurationId === row.id && a.format === 'svg-tiled-belt',
          );
          if (belt.cutLengthMmL > DEFAULT_LASER_BED_MM.widthMm) {
            exceededBedCount += 1;
            expect(rowTiles.length, `${row.id} (${belt.cutLengthMmL.toFixed(1)} mm) must tile`).toBeGreaterThanOrEqual(2);
          } else {
            singleTileCount += 1;
            expect(rowTiles.length, `${row.id} (${belt.cutLengthMmL.toFixed(1)} mm) fits single bed`).toBe(1);
          }
        }
        expect(exceededBedCount).toBe(24);
        expect(singleTileCount).toBe(7);

        // Spot-check OR-10 registration mark global-coordinate parity <= 1e-4 mm on US 44 & EU 130
        for (const checkId of ['us-44', 'eu-130'] as const) {
          const belt = builtByConfig.get(checkId)!;
          const doc2d = leatherPatternToExport2DDocument([belt.primaryPattern], {
            name: belt.primaryPattern.name,
            precisionProfile: 'leather',
          });
          const tiled = exportTiled2D(doc2d);
          expect(tiled.exceededBed).toBe(true);
          expect(tiled.tiles.length).toBeGreaterThanOrEqual(2);
          const t0Regs = tiled.tiles[0]!.registrationPointsGlobalMm;
          const t1Regs = tiled.tiles[1]!.registrationPointsGlobalMm;
          expect(t0Regs.length).toBeGreaterThanOrEqual(2);
          for (const p0 of t0Regs) {
            const minDist = Math.min(...t1Regs.map((p1) => Math.hypot(p1[0] - p0[0], p1[1] - p0[1])));
            expect(minDist).toBeLessThanOrEqual(1e-4);
          }

          // OR-02 zero-kerf clicker-die validation
          const die = exportClickerDie(doc2d);
          expect(die.ok).toBe(true);
          expect(die.report.kerfEnforcedMm).toBe(0);
          expect(die.report.openContourIds).toEqual([]);
          expect(die.report.tonnageStatus).toBe('unknown_factor');
          expect(auditDxf(die.dxf!.content).ok).toBe(true);
        }

        // Audit every clicker-die & AC1015 DXF in the 31-size batch
        const dxfArtifacts = run1.artifacts.filter(
          (a) => a.format === 'dxf-ac1015' || a.format === 'dxf-clicker-die',
        );
        expect(dxfArtifacts.length).toBe(62);
        for (const dxfArt of dxfArtifacts) {
          const audit = auditDxf(dxfArt.data as string);
          expect(audit.ok, dxfArt.filename).toBe(true);
          expect(audit.errors, dxfArt.filename).toEqual([]);
        }

        // Verify HPGL batch export on representative US & EU sizes (X-14)
        const hpglRun = exportConfigurationsBatch({
          session,
          kernel,
          configurationIds: ['us-32', 'us-44', 'eu-95'],
          formats: ['hpgl'],
          render2dForConfiguration: renderBelt2D,
        });
        expect(hpglRun.artifacts.length).toBe(3);
        for (const pltArt of hpglRun.artifacts) {
          const parsed = parseHpgl(pltArt.data as string);
          expect(parsed.errors, pltArt.filename).toEqual([]);
          expect(parsed.strokes.length).toBeGreaterThan(0);
        }
      } finally {
        session.dispose(false);
      }
    },
    TEST_TIMEOUT_MS,
  );

  it('nests multi-size LG-1 belt strips along a Horween backbone hide with 0 defect overlap and <= 1 deg grain lock (L-04)', () => {
    const polygonKernel = createClipper2PolygonKernel();
    const horweenHide = OWNER_HIDE_LIBRARY.find((h) => h.tannery === 'horween');
    expect(horweenHide).toBeDefined();

    const sizes: readonly { readonly sys: 'US' | 'EU'; readonly val: number }[] = [
      { sys: 'US', val: 30 },
      { sys: 'US', val: 34 },
      { sys: 'US', val: 36 },
      { sys: 'EU', val: 90 },
    ];
    const parts = sizes.map((s) => {
      const belt = buildBeltPattern(
        {
          id: `belt-${s.sys.toLowerCase()}-${String(s.val)}`,
          name: `${s.sys} ${String(s.val)} Belt`,
          sizeSystem: s.sys,
          sizeValue: s.val,
          widthMm: 38.1,
          stylePreset: 'heavy-gun',
        },
        polygonKernel,
      );
      return {
        patternId: belt.primaryPattern.id,
        pattern: belt.primaryPattern,
        quantity: 1,
        grainLock: 'locked-0' as const,
      };
    });

    const scars: readonly HideDefectZone[] = [
      {
        id: 'belly-scar-1',
        label: 'Belly Scar',
        polygon: [
          [120, 520],
          [320, 520],
          [320, 610],
          [120, 610],
        ],
      },
      {
        id: 'brand-mark-2',
        label: 'Brand Mark',
        polygon: [
          [980, 480],
          [1160, 480],
          [1160, 600],
          [980, 600],
        ],
      },
    ];
    const sheet: NestingSheetSpec = {
      id: `horween-backbone-${horweenHide!.id}`,
      name: `${horweenHide!.tanneryDisplayName} ${horweenHide!.name} Backbone`,
      kind: 'irregular-hide',
      boundaryPolygon: [
        [0, 0],
        [1450, 0],
        [1450, 650],
        [0, 650],
      ],
      defectZones: scars,
      borderMarginMm: 10,
      partSpacingMm: 6,
      laserKerfMm: 0.14,
      hideGrainAngleRad: 0,
      randomSeed: 42,
      maxIterations: 6,
      timeBudgetMs: 20_000,
    };

    const nested = nestLeatherPatterns(sheet, parts, polygonKernel);

    expect(nested.placements).toHaveLength(4);
    expect(nested.unplacedPatternIds).toEqual([]);
    expect(nested.verifiedNonOverlapping).toBe(true);
    expect(nested.verifiedWithinUsableBounds).toBe(true);
    for (const placed of nested.placements) {
      const grainErr = computeGrainAlignmentErrorDeg(placed.rotationRad, 0, 'locked-0');
      expect(grainErr).toBeLessThanOrEqual(1.0);
      for (const scar of scars) {
        const hit = polygonKernel.booleanOp(
          'intersection',
          [placed.placedCutContour],
          [scar.polygon],
          'non-zero',
        );
        expect(Math.abs(computeMultiPolygonArea(hit))).toBe(0);
      }
    }
  });
});
