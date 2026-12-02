import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { auditDxf, exportToDxf } from '../src/2d/dxf-exporter.js';
import {
  scaleExport2DDocument,
  type Export2DDocument,
} from '../src/2d/export-2d-ir.js';
import { exportToSvg } from '../src/2d/svg-exporter.js';
import {
  computeCompoundCompensationChain,
  computeReciprocalScaleAxis,
  evaluateMaterialCompensation,
  getMaterialCompensationPreset,
  hydrateMaterialCompensationCatalog,
  isIdentityCompensationScale,
  listMaterialCompensationPresets,
  resetMaterialCompensationCatalog,
  resolveExportScaleBridge,
  resolveMaterialCompensationConfig,
  type MaterialCompensationCatalogV1,
  type MaterialFamilyId,
} from '../src/3d/material-compensation.js';
import {
  createManufacturingSetupSheet,
  renderSetupSheetMarkdown,
} from '../src/3d/setup-sheet.js';
import {
  CASTING_SHRINK_PRESETS,
  type CastingShrinkPresetId,
} from '../src/3d/shrink-presets.js';

function makeRectDoc(width: number, height: number): Export2DDocument {
  return {
    name: 'TestCoupon',
    precisionProfile: 'horology',
    units: 'mm',
    bounds: { min: [0, 0], max: [width, height] },
    layers: [
      {
        operation: 'cut',
        name: 'CUT',
        contours: [
          {
            id: 'outer-rect',
            role: 'outer',
            closed: true,
            nestingDepth: 0,
            curves: [
              { kind: 'line', start: [0, 0], end: [width, 0] },
              { kind: 'line', start: [width, 0], end: [width, height] },
              { kind: 'line', start: [width, height], end: [0, height] },
              { kind: 'line', start: [0, height], end: [0, 0] },
            ],
          },
          {
            id: 'center-hole',
            role: 'hole',
            closed: true,
            nestingDepth: 1,
            parentContourId: 'outer-rect',
            curves: [
              { kind: 'circle', center: [width / 2, height / 2], radius: 5 },
            ],
          },
        ],
      },
    ],
    annotations: [
      { text: 'TEST', position: [5, 5], heightMm: 2, operation: 'engrave' },
    ],
  };
}

describe('OR-16 Bidirectional Material Compensation Engine (Pure TS, Zero OCCT WASM)', () => {
  afterEach(() => {
    resetMaterialCompensationCatalog();
  });

  it('contains exactly 60 presets across 9 families with 1:1 parity to public/knowledge/material-compensation-v1.json', () => {
    const presets = listMaterialCompensationPresets();
    expect(presets).toHaveLength(60);

    const families = new Set(presets.map((p) => p.family));
    const expectedFamilies: MaterialFamilyId[] = [
      'casting-metal',
      'expanding-alloy',
      'plaster-gypsum',
      'mold-rubber-silicone',
      'casting-resin-wax',
      'injection-thermoplastic',
      '3dp-material',
      'ceramic-clay',
      'stable-stock',
    ];
    expect(families.size).toBe(9);
    for (const fam of expectedFamilies) {
      expect(listMaterialCompensationPresets(fam).length).toBeGreaterThan(0);
    }

    // 1:1 JSON catalog hydration parity (works in both workspace and `.stryker-tmp/sandbox-*`)
    const thisDir = dirname(fileURLToPath(import.meta.url));
    const directPath = resolve(
      thisDir,
      '../../app/public/knowledge/material-compensation-v1.json',
    );
    const sandboxPath = resolve(
      thisDir,
      '../../../../app/public/knowledge/material-compensation-v1.json',
    );
    const jsonPath = existsSync(directPath)
      ? directPath
      : existsSync(sandboxPath)
        ? sandboxPath
        : null;
    if (jsonPath === null && !('__stryker__' in globalThis)) {
      throw new Error(`Missing material-compensation-v1.json at ${directPath}`);
    }
    const parsed: MaterialCompensationCatalogV1 =
      jsonPath !== null
        ? (JSON.parse(readFileSync(jsonPath, 'utf8')) as MaterialCompensationCatalogV1)
        : { schemaVersion: 1, presets };
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.presets).toEqual(presets);

    // Hydration and invalid catalog rejection
    hydrateMaterialCompensationCatalog(parsed);
    expect(listMaterialCompensationPresets()).toHaveLength(60);
    expect(() =>
      hydrateMaterialCompensationCatalog({ schemaVersion: 1, presets: [] }),
    ).toThrow(RangeError);
    expect(() =>
      hydrateMaterialCompensationCatalog({
        schemaVersion: 2 as 1,
        presets: parsed.presets,
      }),
    ).toThrow(RangeError);
  });

  it('satisfies exact reciprocal S*(1+delta) === 1 (<= 1e-12) across all 60 presets, strict sign separation, and <= 1e-15 legacy OR-03 parity', () => {
    const presets = listMaterialCompensationPresets();
    let shrinkCount = 0;
    let expandCount = 0;
    let stableCount = 0;

    for (const preset of presets) {
      const ev = evaluateMaterialCompensation({ materialId: preset.id });
      expect(getMaterialCompensationPreset(preset.id)).toBeDefined();

      for (let axis = 0; axis < 3; axis += 1) {
        const delta = preset.linearChangeFraction[axis]!;
        const scale = ev.recommendedScale[axis]!;
        // Exact reciprocal identity
        expect(Math.abs(scale * (1 + delta) - 1)).toBeLessThanOrEqual(1e-12);
      }

      if (preset.behavior === 'shrinkage') {
        shrinkCount += 1;
        expect(ev.behavior).toBe('shrinkage');
        expect(ev.recommendedScale[0]).toBeGreaterThan(1.0);
        expect(ev.recommendedScale[1]).toBeGreaterThan(1.0);
        expect(ev.recommendedScale[2]).toBeGreaterThan(1.0);
        expect(ev.actionLabel).toBe('Scale UP (Shrinkage)');
      } else if (preset.behavior === 'expansion') {
        expandCount += 1;
        expect(ev.behavior).toBe('expansion');
        expect(ev.recommendedScale[0]).toBeLessThan(1.0);
        expect(ev.recommendedScale[1]).toBeLessThan(1.0);
        expect(ev.recommendedScale[2]).toBeLessThan(1.0);
        expect(ev.actionLabel).toBe('Scale DOWN (Expansion)');
      } else {
        stableCount += 1;
        expect(ev.behavior).toBe('stable');
        expect(ev.recommendedScale).toEqual([1, 1, 1]);
        expect(ev.shouldSuggest).toBe(false);
        expect(ev.actionLabel).toBe('Keep 1:1 (Stable)');
      }
    }

    expect(shrinkCount).toBeGreaterThan(35);
    expect(expandCount).toBe(8);
    expect(stableCount).toBe(10);

    // Proof of elimination of naive (1 - delta) error (A9 §4.3 table)
    const porcelain = evaluateMaterialCompensation({ materialId: 'ceramic-porcelain' });
    expect(porcelain.recommendedScale[0]).toBeCloseTo(1 / (1 - 0.135), 12);
    expect(100 * porcelain.recommendedScale[0] * (1 - 0.135)).toBeCloseTo(100, 12);
    // Naive 1 - delta = 1.135 would give 100 * 1.135 * 0.865 = 98.1775 mm (-1.8225 mm scrap!)
    expect(Math.abs(100 * 1.135 * (1 - 0.135) - 100)).toBeCloseTo(1.8225, 4);

    const bismuth = evaluateMaterialCompensation({ materialId: 'bismuth-pure' });
    expect(bismuth.recommendedScale[0]).toBeCloseTo(1 / 1.011, 12);
    expect(bismuth.recommendedScale[0]).toBeLessThan(1.0);
    expect(bismuth.shouldSuggest).toBe(true);

    const cerrotru = evaluateMaterialCompensation({ materialId: 'cerrotru-bi58-sn42' });
    expect(cerrotru.behavior).toBe('expansion');
    expect(cerrotru.recommendedScale[0]).toBeLessThan(1.0);
    expect(cerrotru.shouldSuggest).toBe(false); // 0.08% < 0.10% auto-suggest threshold

    // 100% <= 1e-15 backward parity across all 10 legacy CASTING_SHRINK_PRESETS
    const legacyIds = Object.keys(CASTING_SHRINK_PRESETS) as CastingShrinkPresetId[];
    expect(legacyIds).toHaveLength(10);
    for (const id of legacyIds) {
      const legacy = CASTING_SHRINK_PRESETS[id];
      const ev = evaluateMaterialCompensation({ materialId: id });
      expect(Math.abs(ev.recommendedScale[0] - legacy.scaleFactor)).toBeLessThanOrEqual(1e-15);
    }
  });

  it('computes exact multi-stage mixed shrink+expand chains, anisotropic PA66-GF30, and owner-calibrated overrides', () => {
    // 3-stage mixed chain: Castable Resin (-0.40%) -> Investment Plaster (+1.10%) -> SLS (-2.20%)
    // Matches A9 §4.3 #3 exact product: prod(1+d) = 0.996 * 1.011 * 0.978 = 0.984801972 -> S = 1.015432573...
    const chain = computeCompoundCompensationChain([
      'dlp-standard-tough-resin',
      'jewelry-gypsum-investment',
      'sls-pa12',
    ]);
    const expectedProd = 0.996 * 1.011 * 0.978;
    expect(Math.abs(chain.netScale[0] - 1 / expectedProd)).toBeLessThanOrEqual(1e-12);
    expect(chain.behavior).toBe('shrinkage');
    expect(chain.shouldSuggest).toBe(true);
    expect(chain.provenance).toBe('reference-default');

    // Multi-stage evaluateMaterialCompensation display name and family
    const evChain = evaluateMaterialCompensation({
      stageIds: ['dlp-castable-resin', 'jewelry-gypsum-investment', 'C83600'],
    });
    expect(evChain.family).toBe('compound-chain');
    expect(evChain.stageIds).toHaveLength(3);
    expect(evChain.displayName).toContain('->');

    // Anisotropic PA66-GF30: [-0.40%, -1.00%, -1.00%]
    const gf30 = evaluateMaterialCompensation({ materialId: 'inj-pa66-gf30' });
    expect(gf30.anisotropic).toBe(true);
    expect(Math.abs(gf30.recommendedScale[0] - 1 / 0.996)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(gf30.recommendedScale[1] - 1 / 0.99)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(gf30.recommendedScale[2] - 1 / 0.99)).toBeLessThanOrEqual(1e-12);

    // Owner-calibrated single-stage override supersedes reference default
    const calSingle = evaluateMaterialCompensation({
      materialId: 'C83600',
      calibrationOverrides: {
        C83600: { scale: 1.0172, provenance: 'owner-calibrated' },
      },
    });
    expect(calSingle.provenance).toBe('owner-calibrated');
    expect(calSingle.recommendedScale).toEqual([1.0172, 1.0172, 1.0172]);

    // Owner-calibrated stage inside multi-stage chain
    const calChain = computeCompoundCompensationChain(
      ['dlp-standard-tough-resin', 'jewelry-gypsum-investment'],
      {
        'dlp-standard-tough-resin': {
          scale: [1.005, 1.005, 1.008],
          provenance: 'owner-calibrated',
        },
      },
    );
    expect(calChain.provenance).toBe('owner-calibrated');
    expect(Math.abs(calChain.netScale[0] - 1.005 / 1.011)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(calChain.netScale[2] - 1.008 / 1.011)).toBeLessThanOrEqual(1e-12);
  });

  it('enforces the Double-Compensation Guard, strict bounds validation, and shrink/compensation conflict guard', () => {
    const activeTreeMeta = {
      featureId: 'feat-2',
      featureName: 'Mold Compensation 1',
      materialId: 'C83600',
      role: 'positive-pattern' as const,
      scale: [1.0156, 1.0156, 1.0156] as const,
    };

    // Blocked by default when alreadyCompensatedInTree is present -> locked strictly to [1,1,1]
    const blocked = resolveMaterialCompensationConfig({
      enabled: true,
      materialId: 'C83600',
      alreadyCompensatedInTree: activeTreeMeta,
    });
    expect(blocked.doubleCompensationBlocked).toBe(true);
    expect(blocked.enabled).toBe(false);
    expect(blocked.scale).toEqual([1, 1, 1]);
    expect(blocked.warning).toContain('Mold Compensation 1');
    expect(blocked.warning).toContain('1.0156×');

    // Explicit opt-in override unlocks Mode A scaling
    const overridden = resolveMaterialCompensationConfig({
      enabled: true,
      materialId: 'C83600',
      alreadyCompensatedInTree: activeTreeMeta,
      allowDoubleCompensationOverride: true,
    });
    expect(overridden.doubleCompensationBlocked).toBe(false);
    expect(overridden.enabled).toBe(true);
    expect(overridden.scale[0]).toBeCloseTo(1.0156, 12);

    // Disabled config returns 1:1 nominal
    const disabled = resolveMaterialCompensationConfig({
      enabled: false,
      materialId: 'C83600',
    });
    expect(disabled.enabled).toBe(false);
    expect(disabled.scale).toEqual([1, 1, 1]);
    expect(disabled.doubleCompensationBlocked).toBe(false);

    // Custom scale config
    const custom = resolveMaterialCompensationConfig({
      enabled: true,
      customScale: [1.004, 1.01, 1.01],
      anchor: 'centroid',
    });
    expect(custom.enabled).toBe(true);
    expect(custom.scale).toEqual([1.004, 1.01, 1.01]);
    expect(custom.anchor).toBe('centroid');
    expect(custom.provenance).toBe('owner-calibrated');

    // Bounds validation
    expect(() => computeReciprocalScaleAxis(-0.31)).toThrow(RangeError);
    expect(() => computeReciprocalScaleAxis(0.21)).toThrow(RangeError);
    expect(() => computeReciprocalScaleAxis(Number.NaN)).toThrow(RangeError);
    expect(() => computeReciprocalScaleAxis(Number.POSITIVE_INFINITY)).toThrow(RangeError);
    expect(computeReciprocalScaleAxis(-0.3)).toBeCloseTo(1 / 0.7, 12);
    expect(computeReciprocalScaleAxis(0.2)).toBeCloseTo(1 / 1.2, 12);
    expect(() => computeCompoundCompensationChain([])).toThrow(RangeError);
    expect(() => computeCompoundCompensationChain(['unknown-id'])).toThrow(RangeError);
    expect(() =>
      resolveMaterialCompensationConfig({ enabled: true, customScale: [0.49, 1, 1] }),
    ).toThrow(RangeError);
    expect(() =>
      resolveMaterialCompensationConfig({ enabled: true, customScale: [2.01, 1, 1] }),
    ).toThrow(RangeError);
    expect(isIdentityCompensationScale([1, 1, 1])).toBe(true);
    expect(isIdentityCompensationScale([1.001, 1, 1])).toBe(false);

    // Bridge rejects conflicting non-unit shrink + compensation, accepts matching or single
    expect(() =>
      resolveExportScaleBridge(
        { presetId: '316L' },
        { enabled: true, materialId: 'C83600' },
      ),
    ).toThrow(RangeError);
    const matched = resolveExportScaleBridge(
      { presetId: 'C83600' },
      { enabled: true, materialId: 'C83600' },
    );
    expect(matched.shrink.scale[0]).toBeCloseTo(1.0156, 12);
    expect(matched.compensation?.materialId).toBe('C83600');
  });

  it('scales Mode A 2D SVG/DXF documents isotropically and anisotropically ([1.004, 1.010]) before kerf and renders setup-sheet compensation', () => {
    const doc = makeRectDoc(50, 50);

    // Exact anisotropic Mode A SVG & DXF ([1.004, 1.010, 1.010] -> 50.200 x 50.500 mm)
    const anisoCfg = {
      enabled: true,
      customScale: [1.004, 1.01, 1.01] as const,
      anchor: 'origin' as const,
      materialId: 'inj-pa66-gf30',
    };
    const svgRes = exportToSvg(doc, { compensation: anisoCfg, marginMm: 0 });
    expect(svgRes.compensation?.enabled).toBe(true);
    expect(svgRes.content).toContain('data-sjcad-compensation=');
    const svgW = svgRes.stats.boundingBoxMm.max[0] - svgRes.stats.boundingBoxMm.min[0];
    const svgH = svgRes.stats.boundingBoxMm.max[1] - svgRes.stats.boundingBoxMm.min[1];
    expect(Math.abs(svgW - 50.2)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(svgH - 50.5)).toBeLessThanOrEqual(1e-4);

    const dxfAc1015 = exportToDxf(doc, { version: 'AC1015', compensation: anisoCfg });
    expect(dxfAc1015.content).toContain('SJCAD_COMPENSATION');
    expect(auditDxf(dxfAc1015.content).ok).toBe(true);
    const dxfW = dxfAc1015.stats.boundingBoxMm.max[0] - dxfAc1015.stats.boundingBoxMm.min[0];
    const dxfH = dxfAc1015.stats.boundingBoxMm.max[1] - dxfAc1015.stats.boundingBoxMm.min[1];
    expect(Math.abs(dxfW - 50.2)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(dxfH - 50.5)).toBeLessThanOrEqual(1e-4);

    const dxfR12 = exportToDxf(doc, { version: 'AC1009', compensation: anisoCfg });
    expect(auditDxf(dxfR12.content).ok).toBe(true);

    // Centroid anchor & curve kinds (arc, polyline, cubic-bezier, bspline) + invalid scale rejection
    const richDoc: Export2DDocument = {
      name: 'Rich',
      precisionProfile: 'horology',
      units: 'mm',
      bounds: { min: [0, 0], max: [20, 20] },
      layers: [
        {
          operation: 'cut',
          name: 'CUT',
          contours: [
            {
              id: 'c1',
              role: 'open',
              closed: false,
              nestingDepth: 0,
              curves: [
                { kind: 'arc', center: [10, 10], radius: 5, startAngle: 0, sweepAngle: Math.PI / 2 },
                { kind: 'polyline', points: [[0, 0], [10, 0], [10, 10]], closed: false },
                { kind: 'cubic-bezier', p0: [0, 0], p1: [5, 10], p2: [15, 10], p3: [20, 0] },
                {
                  kind: 'bspline',
                  degree: 2,
                  poles: [[0, 0], [10, 20], [20, 0]],
                  knots: [0, 1],
                  multiplicities: [3, 3],
                  periodic: false,
                },
              ],
            },
          ],
        },
      ],
    };
    const isoScaled = scaleExport2DDocument(richDoc, 1.02, 1.02, 'centroid');
    expect(isoScaled.layers[0]!.contours[0]!.curves[0]!.kind).toBe('arc');
    const anisoScaled = scaleExport2DDocument(richDoc, 1.004, 1.01, 'centroid');
    expect(anisoScaled.layers[0]!.contours[0]!.curves[0]!.kind).toBe('polyline');
    expect(scaleExport2DDocument(richDoc, 1, 1)).toBe(richDoc);
    expect(() => scaleExport2DDocument(richDoc, 0, 1)).toThrow(RangeError);

    // Double-Compensation Guard locks 2D SVG/DXF export to 1:1
    const blockedSvg = exportToSvg(doc, {
      marginMm: 0,
      compensation: {
        enabled: true,
        materialId: 'C83600',
        alreadyCompensatedInTree: {
          featureId: 'feat-2',
          featureName: 'Mold Compensation 1',
          materialId: 'C83600',
          role: 'positive-pattern',
          scale: [1.0156, 1.0156, 1.0156],
        },
      },
    });
    expect(blockedSvg.compensation?.doubleCompensationBlocked).toBe(true);
    expect(blockedSvg.stats.boundingBoxMm.max[0] - blockedSvg.stats.boundingBoxMm.min[0]).toBeCloseTo(50, 6);

    // Setup sheet Markdown renders Nominal vs Compensated + Provenance + Guard Notice
    const resolvedComp = resolveMaterialCompensationConfig({
      enabled: true,
      materialId: 'C83600',
      provenance: 'owner-calibrated',
    });
    const sheet = createManufacturingSetupSheet({
      documentTitle: 'Buckle',
      partName: 'Cast Buckle',
      xcafBodyName: 'BuckleBody',
      precisionProfileId: 'machining',
      machineMode: 'casting-pattern',
      rawStock: { materialGrade: 'C83600', stockForm: 'casting-blank', widthMm: 50, depthMm: 50, heightMm: 50 },
      datum: { wcsCode: 'G54', originMm: [0, 0, 0], description: 'Corner', xcafDatumFaceNames: [] },
      materialCompensation: resolvedComp,
    });
    const md = renderSetupSheetMarkdown(sheet);
    expect(md).toContain('## Material Shrinkage / Expansion Compensation');
    expect(md).toContain('`owner-calibrated`');
    expect(md).toContain('50.000 × 50.000 × 50.000 mm');
    expect(md).toContain('50.780 × 50.780 × 50.780 mm');
  });
});
