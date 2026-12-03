import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import type { DocumentEvaluation, EvaluatedFeature } from '@sjcad/kernel';
import { fromCanonicalMm, toCanonicalMm } from '@sjcad/kernel/precision';
import {
  computeDocumentBounds,
  exportToSvg,
  getVirtualMachinePreset,
  mergeCalibrationIntoPreset,
  resolveMaterialCompensationConfig,
  verifyLaser2DArtifact,
} from '@sjcad/interchange';
import { buildWalletPatterns, leatherPatternToExport2DDocument } from '@sjcad/leather';
import { CadWorkerClient } from '../src/worker/cad-client.js';
import { getActiveMoldCompForExport, offsetPatternsForPreview } from '../src/worker/cad.worker.js';
import type { WorkerRequest, WorkerResponse } from '../src/worker/protocol.js';
import {
  resolveKnowledgeStubSource,
  WAVE13_KNOWLEDGE_LEAF_STUBS,
} from '../knowledge-pack-vite-plugin.js';
import {
  computeDefaultMoldCompensationDraft,
  createM34cDraftFromFeature,
  formatCompensatedDimensionParity,
  UI_MOLD_COMP_QUICK_PRESETS,
  validateM34cDraft,
} from '../src/ui/m34c-drafts.js';
import {
  createDraftFromFeature,
  formatFeatureSummary,
  validateDraft,
} from '../src/ui/state.js';
import {
  defaultFormatForMachinePreset,
  filterOwnerCalibratedOverlay,
  formatVerifierLengthParity,
} from '../src/ui/offline-verifier-panel.js';
import {
  createDefaultShopCalibrationProfile,
  validateShopCalibrationProfile,
} from '../src/persistence/shop-calibration-store.js';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const APP_DIR = resolve(THIS_DIR, '..');

function makeEvaluationWithBox(): DocumentEvaluation {
  const boxFeature: EvaluatedFeature = {
    id: 'feat-1',
    name: 'Box 1',
    kind: 'box',
    visible: true,
    suppressed: false,
    suppressedByDependency: false,
    rolledBack: false,
    params: { width: 50, depth: 50, height: 50, origin: [0, 0, 0] },
    mesh: {
      positions: new Float32Array(0),
      normals: new Float32Array(0),
      indices: new Uint32Array(0),
      vertexCount: 0,
      triangleCount: 0,
    },
    boundingBox: { min: [0, 0, 0], max: [50, 50, 50] },
    volume: 125_000,
    vertexCount: 0,
    triangleCount: 0,
  };
  return {
    state: {
      schemaVersion: 1,
      name: 'TestPart',
      precisionProfile: 'machining',
      rollbackFeatureId: null,
      features: [
        {
          id: 'feat-1',
          name: 'Box 1',
          kind: 'box',
          visible: true,
          params: { width: 50, depth: 50, height: 50, origin: [0, 0, 0] },
        },
      ],
      nextFeatureSequence: 2,
      nextKindSequence: {
        box: 2,
        cylinder: 1,
        sphere: 1,
        sketch: 1,
        extrude: 1,
        revolve: 1,
        fillet: 1,
        chamfer: 1,
        shell: 1,
        boolean: 1,
        datumPlane: 1,
        datumAxis: 1,
        mirror: 1,
        linearPattern: 1,
        circularPattern: 1,
        loft: 1,
        sweep: 1,
      },
    },
    features: [boxFeature],
    boundingBox: boxFeature.boundingBox,
    totalVisibleVolume: 125_000,
    totalTriangleCount: 0,
    totalVertexCount: 0,
    featureCount: 1,
    visibleFeatureCount: 1,
    canUndo: false,
    canRedo: false,
    lastAddedFeatureId: 'feat-1',
  };
}

describe('Wave 13 Phase 13B — OR-15 / OR-16 UI Drafts, Unit Parity & Vite Knowledge Stubs', () => {
  it('validates mold_compensation drafts across auto-material, custom-isotropic, custom-anisotropic, and bounds traps', () => {
    const evalDoc = makeEvaluationWithBox();
    const def = computeDefaultMoldCompensationDraft(evalDoc, 'feat-1');
    expect(def.kind).toBe('mold_compensation');
    expect(def.targetFeatureId).toBe('feat-1');
    expect(def.materialId).toBe('C83600');
    expect(def.enabled).toBe(true);

    const resAuto = validateDraft(def, evalDoc, 'mm', null);
    expect(resAuto.ok).toBe(true);
    if (resAuto.ok && resAuto.input.kind === 'mold_compensation') {
      expect(resAuto.input.params.resolvedScale[0]).toBeCloseTo(1.0156, 6);
      expect(resAuto.input.params.role).toBe('positive-pattern');
      expect(resAuto.input.params.anchor).toBe('centroid');
    }

    // Expanding material Hydrocal FGR-95 scales strictly DOWN (< 1.0)
    const expDraft = { ...def, materialId: 'hydrocal-fgr95', role: 'mold-cavity' as const };
    const resExp = validateM34cDraft(expDraft, 'mm');
    expect(resExp.ok).toBe(true);
    if (resExp.ok && resExp.input.kind === 'mold_compensation') {
      expect(resExp.input.params.resolvedScale[0]).toBeLessThan(1.0);
      expect(resExp.input.params.resolvedScale[0]).toBeCloseTo(1 / 1.0015, 10);
    }

    // Custom anisotropic
    const anisoDraft = {
      ...def,
      scaleMode: 'custom-anisotropic' as const,
      scaleX: '1.004',
      scaleY: '1.010',
      scaleZ: '1.010',
    };
    const resAniso = validateM34cDraft(anisoDraft, 'mm');
    expect(resAniso.ok).toBe(true);
    if (resAniso.ok && resAniso.input.kind === 'mold_compensation') {
      expect(resAniso.input.params.resolvedScale).toEqual([1.004, 1.01, 1.01]);
    }

    // Out-of-bounds traps (< 0.50 or > 2.00)
    expect(
      validateM34cDraft({ ...def, scaleMode: 'custom-isotropic', scaleX: '0.49' }, 'mm').ok,
    ).toBe(false);
    expect(
      validateM34cDraft({ ...def, scaleMode: 'custom-isotropic', scaleX: '2.01' }, 'mm').ok,
    ).toBe(false);
    expect(
      validateM34cDraft(
        { ...def, scaleMode: 'custom-anisotropic', scaleX: '1.0', scaleY: 'bad', scaleZ: '1.0' },
        'mm',
      ).ok,
    ).toBe(false);

    // Round-trip from EvaluatedFeature -> draft -> summary
    const moldFeat: EvaluatedFeature = {
      ...evalDoc.features[0]!,
      id: 'feat-2',
      name: 'MoldComp 1',
      kind: 'mold_compensation',
      params: {
        targetFeatureId: 'feat-1',
        materialId: 'C83600',
        role: 'positive-pattern',
        enabled: true,
        scaleMode: 'auto-material',
        resolvedScale: [1.0156, 1.0156, 1.0156],
        anchor: 'centroid',
        keepNominalBody: false,
      },
    };
    const roundTrip = createDraftFromFeature(moldFeat, 'mm');
    expect(roundTrip?.kind).toBe('mold_compensation');
    expect(createM34cDraftFromFeature(moldFeat, 'mm')?.kind).toBe('mold_compensation');
    expect(formatFeatureSummary(moldFeat, 'mm')).toContain('C83600 (1.0156×)');
    expect(
      formatFeatureSummary(
        { ...moldFeat, params: { ...moldFeat.params, enabled: false } },
        'mm',
      ),
    ).toContain('disabled 1:1');
  });

  it('maintains 0.000 um canonical mm/um/in unit-switch parity across OR-15 and OR-16 readouts', () => {
    const nominalMm = 50.0;
    for (const preset of UI_MOLD_COMP_QUICK_PRESETS) {
      const s = preset.scale[0];
      const canonicalMm = nominalMm * s;
      const mmText = formatCompensatedDimensionParity(nominalMm, s, 'mm');
      const umText = formatCompensatedDimensionParity(nominalMm, s, 'um');
      const inText = formatCompensatedDimensionParity(nominalMm, s, 'in');

      expect(mmText).toBe(`${canonicalMm.toFixed(3)} mm`);
      expect(umText).toBe(`${(canonicalMm * 1000).toFixed(1)} µm`);
      expect(inText).toBe(`${(canonicalMm / 25.4).toFixed(4)} in`);

      // Direct canonical round-trip proves 0.000 um drift (exact 25.4 mm/in)
      expect(Math.abs(toCanonicalMm(fromCanonicalMm(canonicalMm, 'in'), 'in') - canonicalMm)).toBeLessThanOrEqual(
        1e-12,
      );
      expect(Math.abs(toCanonicalMm(fromCanonicalMm(canonicalMm, 'um'), 'um') - canonicalMm)).toBeLessThanOrEqual(
        1e-12,
      );
    }

    expect(formatVerifierLengthParity(0.0025, 'mm')).toBe('0.0025 mm');
    expect(formatVerifierLengthParity(0.0025, 'um')).toBe('2.5 µm');
    expect(formatVerifierLengthParity(25.4, 'in')).toBe('1.0000 in');
    expect(formatVerifierLengthParity(Number.POSITIVE_INFINITY, 'mm')).toBe('∞');

    expect(defaultFormatForMachinePreset('trotec-speedy-400')).toBe('svg');
    expect(defaultFormatForMachinePreset('haas-mini-mill')).toBe('gcode');
    expect(defaultFormatForMachinePreset('herman-schwabe-40t')).toBe('dxf');
    expect(defaultFormatForMachinePreset('drag-knife-plotter-1200')).toBe('hpgl');
    expect(defaultFormatForMachinePreset('bridgeport-series-i-dro')).toBe('dro-sheet');
    expect(defaultFormatForMachinePreset('tajima-dst-industrial')).toBe('dst');
    expect(defaultFormatForMachinePreset('elegoo-saturn-4-ultra')).toBe('stl');
  });

  it('registers WAVE13_KNOWLEDGE_LEAF_STUBS and verifies JSON pack schema parity for virtual-machines & material-compensation', () => {
    expect(WAVE13_KNOWLEDGE_LEAF_STUBS).toHaveLength(2);
    for (const stub of WAVE13_KNOWLEDGE_LEAF_STUBS) {
      expect(resolveKnowledgeStubSource(`/workspace${stub.suffix}`)).toBe(stub.code);
      expect(stub.code).toContain('=[]');
    }

    const vmJson = JSON.parse(
      readFileSync(resolve(APP_DIR, 'public/knowledge/virtual-machines-v1.json'), 'utf8'),
    ) as { readonly schemaVersion: number; readonly presets: readonly unknown[] };
    expect(vmJson.schemaVersion).toBe(1);
    expect(vmJson.presets).toHaveLength(15);

    const mcJson = JSON.parse(
      readFileSync(resolve(APP_DIR, 'public/knowledge/material-compensation-v1.json'), 'utf8'),
    ) as { readonly schemaVersion: number; readonly presets: readonly unknown[] };
    expect(mcJson.schemaVersion).toBe(1);
    expect(mcJson.presets).toHaveLength(60);
  });

  it('validates ShopCalibrationProfileV1.materials.compensationOverrides for both shrinking (>1) and expanding (<1) entries', () => {
    const base = createDefaultShopCalibrationProfile();
    const okProfile = validateShopCalibrationProfile({
      ...base,
      materials: {
        compensationOverrides: {
          C83600: { scale: 1.0172, behavior: 'shrinkage', sourceTag: 'owner-calibrated' },
          'hydrocal-fgr95': { scale: 0.9985, behavior: 'expansion', sourceTag: 'owner-calibrated' },
        },
      },
    });
    expect(okProfile.ok).toBe(true);
    if (okProfile.ok) {
      expect(okProfile.profile.materials?.compensationOverrides['C83600']?.scale).toBe(1.0172);
      expect(okProfile.profile.materials?.compensationOverrides['hydrocal-fgr95']?.scale).toBe(0.9985);
    }
  });

  it('dispatches OR-15 and OR-16 RPCs through CadWorkerClient', async () => {
    const sent: WorkerRequest[] = [];
    class MockWorker {
      #listeners = new Map<string, ((event: MessageEvent<WorkerResponse>) => void)[]>();
      addEventListener(type: string, cb: (event: MessageEvent<WorkerResponse>) => void): void {
        const list = this.#listeners.get(type) ?? [];
        list.push(cb);
        this.#listeners.set(type, list);
      }
      postMessage(req: WorkerRequest): void {
        sent.push(req);
        const emit = (data: WorkerResponse): void => {
          for (const cb of this.#listeners.get('message') ?? []) {
            cb({ data } as MessageEvent<WorkerResponse>);
          }
        };
        if (req.type === 'VERIFY_MACHINE_ARTIFACT') {
          emit({
            id: req.id,
            ok: true,
            type: 'MACHINE_ARTIFACT_VERIFIED',
            result: {
              report: { status: 'PASS', maxDimensionalErrorMm: 0, checks: [] } as never,
              certificate: {
                schemaVersion: 1,
                status: 'PASS',
                machinePresetId: req.params.machinePresetId,
                artifactSha256: 'abc123',
              } as never,
              overlaySvg: '<svg/>',
              preset: { id: req.params.machinePresetId } as never,
              stageBAirCutBanner: null,
              durationMs: 1.2,
            },
          });
        } else if (req.type === 'GENERATE_CALIBRATION_COUPON') {
          emit({
            id: req.id,
            ok: true,
            type: 'CALIBRATION_COUPON_GENERATED',
            result: {
              couponId: req.params.couponId,
              title: 'Laser Kerf Coupon',
              filename: 'coupon.svg',
              mimeType: 'image/svg+xml',
              payloadText: '<svg/>',
              bytes: 6,
              nominalSummary: '50 mm nominal',
              notes: 'Cut on Trotec',
            },
          });
        } else if (req.type === 'EVALUATE_MATERIAL_COMPENSATION') {
          emit({
            id: req.id,
            ok: true,
            type: 'MATERIAL_COMPENSATION_EVALUATED',
            result: {
              evaluation: {
                materialId: req.params.materialId,
                behavior: 'expansion',
                scaleFactor: [0.9985, 0.9985, 0.9985],
              } as never,
              activeMoldCompensation: null,
              doubleCompensationBlocked: false,
              doubleCompensationWarning: null,
            },
          });
        } else if (req.type === 'DISPOSE') {
          emit({ id: req.id, ok: true, type: 'DISPOSED' });
        }
      }
      terminate(): void {}
    }

    vi.stubGlobal('Worker', MockWorker);
    try {
      const client = new CadWorkerClient();
      const verified = await client.verifyMachineArtifact({
        machinePresetId: 'elegoo-saturn-4-ultra',
        format: 'stl',
      });
      expect(verified.durationMs).toBe(1.2);

      const coupon = await client.generateCalibrationCoupon({
        couponId: 'laser-kerf-test-1',
      });
      expect(coupon.filename).toBe('coupon.svg');

      const comp = await client.evaluateMaterialCompensation({
        materialId: 'hydrocal-fgr95',
        includeCatalog: true,
      });
      expect(comp.doubleCompensationBlocked).toBe(false);

      await client.dispose();
      expect(sent.map((r) => r.type)).toEqual([
        'VERIFY_MACHINE_ARTIFACT',
        'GENERATE_CALIBRATION_COUPON',
        'EVALUATE_MATERIAL_COMPENSATION',
        'DISPOSE',
      ]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('enforces multi-body Double-Compensation Guard when an uncompensated solid precedes MoldComp 1 (Hamilton H9-T6)', () => {
    const baseDoc = makeEvaluationWithBox();
    const box1 = baseDoc.features[0]!;
    const moldCompFeature: EvaluatedFeature = {
      ...box1,
      id: 'feat-2',
      name: 'MoldComp 1',
      kind: 'mold_compensation',
      params: {
        targetFeatureId: 'feat-1',
        materialId: 'C83600',
        role: 'positive-pattern',
        enabled: true,
        scaleMode: 'auto-material',
        resolvedScale: [1.0156, 1.0156, 1.0156],
        anchor: 'centroid',
        keepNominalBody: false,
      },
      activeMoldCompensation: {
        featureId: 'feat-2',
        featureName: 'MoldComp 1',
        materialId: 'C83600',
        role: 'positive-pattern',
        scale: [1.0156, 1.0156, 1.0156],
      },
    };
    const multiBodyEval: DocumentEvaluation = {
      ...baseDoc,
      features: [box1, moldCompFeature],
      featureCount: 2,
      visibleFeatureCount: 2,
    };

    // When featureId is omitted (e.g., 3MF / STEP / 2D / setup exports of default document),
    // getActiveMoldCompForExport MUST find MoldComp 1 instead of stopping at Box 1.
    const found = getActiveMoldCompForExport(multiBodyEval);
    expect(found).toBeDefined();
    expect(found?.featureId).toBe('feat-2');
    expect(found?.scale).toEqual([1.0156, 1.0156, 1.0156]);

    // Resolving Mode A export config with the discovered activeMoldCompensation blocks S^2 scaling to 1:1.
    const resolved = resolveMaterialCompensationConfig({
      enabled: true,
      materialId: 'C83600',
      alreadyCompensatedInTree: found,
    });
    expect(resolved.doubleCompensationBlocked).toBe(true);
    expect(resolved.scale).toEqual([1, 1, 1]);
  });

  it('preserves honest virtual-reference-default provenance and 19 um Saturn 4 Ultra resolution on uncalibrated profiles (Hamilton H9-T6)', () => {
    const saturn = getVirtualMachinePreset('elegoo-saturn-4-ultra');
    expect(saturn).toBeDefined();
    expect(saturn?.xyResolutionMm).toBe(0.019);

    // Fresh uncalibrated ShopCalibrationProfileV1 must NOT leak reference-default 22 um or stamp owner-calibrated.
    const defaultProfile = createDefaultShopCalibrationProfile();
    const uncalOverlay = filterOwnerCalibratedOverlay(defaultProfile);
    expect(uncalOverlay).toEqual({});

    const uncalMerged = mergeCalibrationIntoPreset(saturn!, uncalOverlay);
    expect(uncalMerged.sourceTag).toBe('reference-default');
    expect(uncalMerged.xyResolutionMm).toBe(0.019);

    // Once an owner-calibrated casting measurement exists, the casting domain IS forwarded honestly.
    const ownerCalProfile = {
      ...defaultProfile,
      casting: {
        ...defaultProfile.casting!,
        xyPixelUm: 19,
        alloyScaleFactors: {
          ...defaultProfile.casting!.alloyScaleFactors,
          C83600: {
            sTotal: 1.016,
            sourceTag: 'owner-calibrated' as const,
          },
        },
      },
    };
    const calOverlay = filterOwnerCalibratedOverlay(ownerCalProfile);
    expect(calOverlay.casting?.xyPixelUm).toBe(19);
    expect(calOverlay.laser).toBeUndefined();
    const calMerged = mergeCalibrationIntoPreset(saturn!, calOverlay);
    expect(calMerged.sourceTag).toBe('owner-calibrated');
    expect(calMerged.xyResolutionMm).toBe(0.019);
  });

  it('shifts skivingZones.creaseSegments in offsetPatternsForPreview so default-wallet-bifold passes Trotec SVG verification <= 1e-3 mm', () => {
    const wallet = buildWalletPatterns({ style: 'bifold-turned' });
    const shifted = offsetPatternsForPreview(wallet.panels);
    const outer = shifted[0]!;
    expect(outer.skivingZones.length).toBeGreaterThan(0);

    let creaseCount = 0;
    for (const zone of outer.skivingZones) {
      for (const seg of zone.creaseSegments ?? []) {
        creaseCount += 1;
        expect(seg.start[0]).toBeGreaterThanOrEqual(-1e-9);
        expect(seg.start[1]).toBeGreaterThanOrEqual(-1e-9);
        expect(seg.end[0]).toBeGreaterThanOrEqual(-1e-9);
        expect(seg.end[1]).toBeGreaterThanOrEqual(-1e-9);
      }
    }
    expect(creaseCount).toBeGreaterThan(0);

    const doc = leatherPatternToExport2DDocument(shifted, {
      name: 'default-wallet-bifold',
      precisionProfile: 'leather',
    });
    const allBounds = computeDocumentBounds(doc.layers);
    const cutBounds = computeDocumentBounds(doc.layers.filter((l) => l.operation === 'cut'));
    expect(Math.abs(allBounds.min[0] - cutBounds.min[0])).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(allBounds.min[1] - cutBounds.min[1])).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(allBounds.max[0] - cutBounds.max[0])).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(allBounds.max[1] - cutBounds.max[1])).toBeLessThanOrEqual(1e-9);

    const trotec = getVirtualMachinePreset('trotec-speedy-400');
    expect(trotec).toBeDefined();
    const svg = exportToSvg(doc, { palette: 'lightburn-default' }).content;
    const report = verifyLaser2DArtifact({
      machinePreset: trotec!,
      precisionProfile: 'leather',
      format: 'svg',
      artifactText: svg,
      nominalBoundsMm: {
        widthMm: cutBounds.max[0] - cutBounds.min[0],
        heightMm: cutBounds.max[1] - cutBounds.min[1],
      },
      expectedKerfMm: 0,
    });
    expect(report.overallStatus).toBe('PASS');
    expect(report.maxDimensionalErrorMm).toBeLessThanOrEqual(1e-3);
  });
});
