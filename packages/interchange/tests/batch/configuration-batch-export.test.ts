import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  DocumentSession,
  type BRepKernel,
  type SketchData,
} from '@sjcad/kernel';
import {
  auditDxf,
  auditMeshWatertightness,
  auditStepSyntax,
  BatchExportError,
  computeDocumentBounds,
  decodeUtf8,
  exportConfigurationsBatch,
  MAX_BATCH_ZIP_BYTES,
  parseBinaryStl,
  parseHpgl,
  polygonToContour2D,
  readStoredZip,
  type Export2DDocument,
} from '../../src/index.js';

const TEST_TIMEOUT_MS = 60_000;

function polygonSketch(
  prefix: string,
  loops: readonly (readonly (readonly [number, number])[])[],
): SketchData {
  const entities: SketchData['entities'][number][] = [];
  loops.forEach((pts, li) => {
    const pid = (i: number): string => `${prefix}${String(li)}-p${String(i)}`;
    pts.forEach(([x, y], i) => {
      entities.push({ id: pid(i), kind: 'point', x, y, construction: false, fixed: true });
    });
    pts.forEach((_, i) => {
      entities.push({
        id: `${prefix}${String(li)}-l${String(i)}`,
        kind: 'line',
        startPointId: pid(i),
        endPointId: pid((i + 1) % pts.length),
        construction: false,
      });
    });
  });
  return { plane: { kind: 'origin', plane: 'XY' }, entities, constraints: [] };
}

function rect(x0: number, x1: number, y0: number, y1: number): readonly (readonly [number, number])[] {
  return [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
}

function buildMultiSizeMg4BuckleSession(kernel: BRepKernel): DocumentSession {
  const session = new DocumentSession(kernel, [], {
    documentName: 'MG-4 Cast Belt Buckle',
    precisionProfile: 'machining',
    parameters: [
      { name: 'strapWidth', expression: '38.1 mm', unit: 'mm' },
      { name: 'frameBar', expression: '7 mm', unit: 'mm' },
      { name: 'buckleLen', expression: '62 mm', unit: 'mm' },
      { name: 'thickness', expression: '6 mm', unit: 'mm' },
    ],
  });

  session.execute({
    type: 'ADD_FEATURE',
    feature: {
      kind: 'sketch',
      name: 'Outer Frame Sketch',
      params: polygonSketch('of', [rect(-31, 31, -26.05, 26.05)]),
    },
  });
  session.execute({
    type: 'ADD_FEATURE',
    feature: {
      kind: 'extrude',
      name: 'Outer Frame Extrude',
      params: {
        sketchFeatureId: 'feat-1',
        extent: { kind: 'blind', distance: 6, direction: 'normal' },
        operation: 'new',
      },
    },
  });
  session.execute({
    type: 'ADD_FEATURE',
    feature: {
      kind: 'sketch',
      name: 'Strap Window Sketch',
      params: polygonSketch('win', [
        rect(-24, -2, -19.65, 19.65),
        rect(2, 24, -19.65, 19.65),
      ]),
    },
  });
  session.execute({
    type: 'ADD_FEATURE',
    feature: {
      kind: 'extrude',
      name: 'Strap Window Cut',
      params: {
        sketchFeatureId: 'feat-3',
        extent: { kind: 'through', direction: 'both' },
        operation: 'cut',
        targetFeatureIds: ['feat-2'],
      },
    },
  });

  // Bind outer frame Y and window Y to strapWidth so configurations drive real 3D geometry
  const bind = (featureId: string, targetPath: string, expression: string): void => {
    session.execute({
      type: 'SET_FEATURE_PARAMETER_BINDING',
      binding: { featureId, targetPath, expression },
    });
  };
  bind('feat-1', 'sketch.entity.of0-p0.y', '-(strapWidth + 2 * frameBar) / 2');
  bind('feat-1', 'sketch.entity.of0-p1.y', '-(strapWidth + 2 * frameBar) / 2');
  bind('feat-1', 'sketch.entity.of0-p2.y', '(strapWidth + 2 * frameBar) / 2');
  bind('feat-1', 'sketch.entity.of0-p3.y', '(strapWidth + 2 * frameBar) / 2');
  bind('feat-2', 'extent.distance', 'thickness');

  for (const li of [0, 1]) {
    bind('feat-3', `sketch.entity.win${String(li)}-p0.y`, '-(strapWidth + 1.2 mm) / 2');
    bind('feat-3', `sketch.entity.win${String(li)}-p1.y`, '-(strapWidth + 1.2 mm) / 2');
    bind('feat-3', `sketch.entity.win${String(li)}-p2.y`, '(strapWidth + 1.2 mm) / 2');
    bind('feat-3', `sketch.entity.win${String(li)}-p3.y`, '(strapWidth + 1.2 mm) / 2');
  }

  session.execute({
    type: 'IMPORT_CONFIGURATION_TABLE',
    mode: 'replace',
    activeConfigurationId: 'buckle-150',
    rows: [
      {
        id: 'buckle-125',
        name: '1.25 in (31.75 mm) Cast Buckle',
        parameterOverrides: { strapWidth: '31.75 mm' },
      },
      {
        id: 'buckle-150',
        name: '1.50 in (38.10 mm) Cast Buckle',
        parameterOverrides: { strapWidth: '38.1 mm' },
      },
    ],
  });

  return session;
}

function makeSimpleRect2D(name: string, widthMm: number, heightMm: number): Export2DDocument {
  const contour = polygonToContour2D(
    `${name}-outer`,
    [
      [0, 0],
      [widthMm, 0],
      [widthMm, heightMm],
      [0, heightMm],
    ],
    'outer',
    0,
  );
  const layers = [{ name: 'CUT', operation: 'cut' as const, contours: [contour], annotations: [] }];
  return {
    name,
    units: 'mm',
    precisionProfile: 'leather',
    bounds: computeDocumentBounds(layers),
    layers,
  };
}

describe('Zero-Dep Domain-Agnostic Configuration Batch Export (Wave 10 Track C)', () => {
  let kernel: BRepKernel;
  const openSessions: DocumentSession[] = [];

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  }, TEST_TIMEOUT_MS);

  afterEach(() => {
    while (openSessions.length > 0) {
      openSessions.pop()!.dispose(false);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  afterAll(() => {
    kernel.dispose();
  });

  it(
    'exports multi-size MG-4 cast buckle STEP AP242 + shrink-scaled C83600 STL & 3MF with K-08 determinism, CRC-32 integrity & P-13 = 0',
    () => {
      const session = buildMultiSizeMg4BuckleSession(kernel);
      openSessions.push(session);

      const preActive = kernel.getActiveShapeCount();
      const preWasm = kernel.getWasmShapeCount();
      const preEval = session.evaluate();
      const preCanUndo = preEval.canUndo;
      const preCanRedo = preEval.canRedo;
      const preActiveConfig = preEval.state.configurations?.activeConfigurationId;
      expect(preActiveConfig).toBe('buckle-150');

      const opts = {
        session,
        kernel,
        formats: ['step-ap242', 'stl-binary', '3mf'] as const,
        shrink: { presetId: 'C83600' as const },
        chordToleranceMm: 0.008,
      };

      const run1 = exportConfigurationsBatch(opts);
      const run2 = exportConfigurationsBatch(opts);

      // P-13 = 0 and caller session untouched
      expect(kernel.getActiveShapeCount()).toBe(preActive);
      expect(kernel.getWasmShapeCount()).toBe(preWasm);
      const postEval = session.evaluate();
      expect(postEval.state.configurations?.activeConfigurationId).toBe('buckle-150');
      expect(postEval.canUndo).toBe(preCanUndo);
      expect(postEval.canRedo).toBe(preCanRedo);

      // K-08 100% byte-identical ZIP archive & manifest
      expect(run1.zipBytes).not.toBeNull();
      expect(run2.zipBytes).not.toBeNull();
      expect(run1.zipFilename).toBe('mg-4-cast-belt-buckle-batch.zip');
      expect(Buffer.compare(run1.zipBytes!, run2.zipBytes!)).toBe(0);
      expect(run1.manifestJson).toBe(run2.manifestJson);

      // Zero wall-clock timestamps in manifest
      expect(run1.manifestJson).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
      expect(run1.manifest.schemaVersion).toBe('1.0.0');
      expect(run1.manifest.configurationCount).toBe(2);
      expect(run1.manifest.artifactCount).toBe(6);

      // Verify stored ZIP entries & CRC-32
      const entries = readStoredZip(run1.zipBytes!);
      expect(entries.length).toBe(7); // 6 artifacts + batch-manifest.json
      const entryPaths = entries.map((e) => e.path);
      expect(entryPaths).toEqual([...entryPaths].sort());

      const manifestEntry = entries.find((e) => e.path === 'batch-manifest.json');
      expect(manifestEntry).toBeDefined();
      expect(decodeUtf8(manifestEntry!.data)).toBe(run1.manifestJson);

      // Verify each buckle size's STEP syntax and shrink-scaled STL dimensions (C83600 = 1.0156)
      const expectedOuterYByConfig: Record<string, number> = {
        'buckle-125': (31.75 + 14) * 1.0156,
        'buckle-150': (38.1 + 14) * 1.0156,
      };
      for (const cfgId of ['buckle-125', 'buckle-150'] as const) {
        const stepEntry = entries.find((e) => e.path.includes(`/${cfgId}/`) && e.path.endsWith('.step'));
        expect(stepEntry).toBeDefined();
        const stepAudit = auditStepSyntax(decodeUtf8(stepEntry!.data));
        expect(stepAudit.valid).toBe(true);

        const stlEntry = entries.find((e) => e.path.includes(`/${cfgId}/`) && e.path.endsWith('.stl'));
        expect(stlEntry).toBeDefined();
        const parsedStl = parseBinaryStl(stlEntry!.data);
        expect(parsedStl.triangleCount).toBeGreaterThan(20);
        const watertight = auditMeshWatertightness({
          positions: parsedStl.positions,
          normals: parsedStl.normals,
          indices: parsedStl.indices,
          vertexCount: parsedStl.positions.length / 3,
          triangleCount: parsedStl.triangleCount,
        });
        expect(watertight.isWatertight).toBe(true);
        let minY = Infinity;
        let maxY = -Infinity;
        for (let i = 1; i < parsedStl.positions.length; i += 3) {
          const y = parsedStl.positions[i]!;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
        expect(Math.abs(maxY - minY - expectedOuterYByConfig[cfgId]!)).toBeLessThanOrEqual(1e-3);

        const threeMfEntry = entries.find((e) => e.path.includes(`/${cfgId}/`) && e.path.endsWith('.3mf'));
        expect(threeMfEntry).toBeDefined();
        const threeMfParts = readStoredZip(threeMfEntry!.data);
        const modelPart = threeMfParts.find((p) => p.path === '3D/3dmodel.model');
        expect(modelPart).toBeDefined();
        expect(decodeUtf8(modelPart!.data)).toContain('unit="millimeter"');
      }
    },
    TEST_TIMEOUT_MS,
  );

  it('exports 2D formats via injected render2dForConfiguration callback with zero workspace cycles & K-08 determinism', () => {
    const session = new DocumentSession(kernel, [], {
      documentName: 'Leather Panel Family',
      precisionProfile: 'leather',
      parameters: [
        { name: 'panelW', expression: '120 mm', unit: 'mm' },
        { name: 'panelH', expression: '80 mm', unit: 'mm' },
      ],
    });
    openSessions.push(session);

    session.execute({
      type: 'IMPORT_CONFIGURATION_TABLE',
      mode: 'replace',
      activeConfigurationId: 'small',
      rows: [
        { id: 'small', name: 'Small Panel', parameterOverrides: { panelW: '100 mm', panelH: '60 mm' } },
        { id: 'oversized', name: 'Oversized Strip', parameterOverrides: { panelW: '1250 mm', panelH: '40 mm' } },
      ],
    });

    const preActive = kernel.getActiveShapeCount();
    const preWasm = kernel.getWasmShapeCount();

    const run1 = exportConfigurationsBatch({
      session,
      kernel,
      formats: ['svg-laser', 'dxf-ac1015', 'dxf-clicker-die', 'svg-tiled-belt', 'hpgl'],
      render2dForConfiguration: ({ configuration, resolvedParameters }) => [
        makeSimpleRect2D(configuration.id, resolvedParameters['panelW']!, resolvedParameters['panelH']!),
      ],
    });
    const run2 = exportConfigurationsBatch({
      session,
      kernel,
      formats: ['svg-laser', 'dxf-ac1015', 'dxf-clicker-die', 'svg-tiled-belt', 'hpgl'],
      render2dForConfiguration: ({ configuration, resolvedParameters }) => [
        makeSimpleRect2D(configuration.id, resolvedParameters['panelW']!, resolvedParameters['panelH']!),
      ],
    });

    expect(kernel.getActiveShapeCount()).toBe(preActive);
    expect(kernel.getWasmShapeCount()).toBe(preWasm);
    expect(Buffer.compare(run1.zipBytes!, run2.zipBytes!)).toBe(0);

    const entries = readStoredZip(run1.zipBytes!);
    // Oversized 1250 mm > 1016 mm laser bed produces 2 tiles; small produces 1 tiled SVG
    const oversizedTiles = entries.filter(
      (e) => e.path.includes('/oversized/') && e.path.includes('-tile') && e.path.endsWith('.svg'),
    );
    expect(oversizedTiles.length).toBeGreaterThanOrEqual(2);

    for (const dxfEntry of entries.filter((e) => e.path.endsWith('.dxf'))) {
      const audit = auditDxf(decodeUtf8(dxfEntry.data));
      expect(audit.ok, dxfEntry.path).toBe(true);
      expect(audit.errors).toEqual([]);
    }

    for (const pltEntry of entries.filter((e) => e.path.endsWith('.plt'))) {
      const parsed = parseHpgl(decodeUtf8(pltEntry.data));
      expect(parsed.errors, pltEntry.path).toEqual([]);
      expect(parsed.strokes.length).toBeGreaterThan(0);
    }
  });

  it('enforces MAX_BATCH_ZIP_BYTES = 256 MiB with structured error directing user to Shop Output Folder', () => {
    expect(MAX_BATCH_ZIP_BYTES).toBe(256 * 1024 * 1024);

    const session = new DocumentSession(kernel, [], {
      documentName: 'Size Guard Doc',
      precisionProfile: 'leather',
      parameters: [{ name: 'w', expression: '100 mm', unit: 'mm' }],
    });
    openSessions.push(session);
    session.execute({
      type: 'UPSERT_CONFIGURATION',
      row: { id: 'cfg-a', name: 'Config A', parameterOverrides: { w: '120 mm' } },
    });

    let caught: unknown;
    try {
      exportConfigurationsBatch({
        session,
        kernel,
        formats: ['svg-laser'],
        maxZipBytes: 128,
        render2dForConfiguration: ({ configuration, resolvedParameters }) => [
          makeSimpleRect2D(configuration.id, resolvedParameters['w']!, 50),
        ],
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(BatchExportError);
    const err = caught as BatchExportError;
    expect(err.code).toBe('MAX_ZIP_SIZE_EXCEEDED');
    expect(err.message).toContain('Shop Output Folder');
    expect(err.estimatedBytes).toBeGreaterThan(128);
    expect(err.maxBytes).toBe(128);
  });

  it('restores original activeConfigurationId, preserves undo stack, and leaks 0 WASM handles (P-13 = 0) when a row fails mid-batch', () => {
    const session = new DocumentSession(kernel, [], {
      documentName: 'Mid-Batch Failure Guard',
      precisionProfile: 'machining',
      parameters: [{ name: 'boxW', expression: '20 mm', unit: 'mm' }],
    });
    openSessions.push(session);

    session.execute({
      type: 'ADD_FEATURE',
      feature: {
        kind: 'box',
        name: 'Box 1',
        params: { width: 20, depth: 20, height: 10 },
      },
    });
    session.execute({
      type: 'SET_FEATURE_PARAMETER_BINDING',
      binding: { featureId: 'feat-1', targetPath: 'width', expression: 'boxW' },
    });
    session.execute({
      type: 'IMPORT_CONFIGURATION_TABLE',
      mode: 'replace',
      activeConfigurationId: 'good-1',
      rows: [
        { id: 'good-1', name: 'Valid 30 mm', parameterOverrides: { boxW: '30 mm' } },
        { id: 'bad-2', name: 'Invalid Negative Width', parameterOverrides: { boxW: '-15 mm' } },
        { id: 'good-3', name: 'Valid 45 mm', parameterOverrides: { boxW: '45 mm' } },
      ],
    });

    const preActive = kernel.getActiveShapeCount();
    const preWasm = kernel.getWasmShapeCount();
    const preJson = session.toJSON();
    const preEval = session.evaluate();
    const preCanUndo = preEval.canUndo;
    const preCanRedo = preEval.canRedo;

    let caught: unknown;
    try {
      exportConfigurationsBatch({
        session,
        kernel,
        formats: ['step-ap242', 'stl-binary'],
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(BatchExportError);
    expect((caught as BatchExportError).code).toBe('CONFIGURATION_EVALUATION_FAILED');
    expect((caught as BatchExportError).configurationId).toBe('bad-2');

    // Exact pre-batch restoration & zero handle leaks (P-13 = 0)
    expect(kernel.getActiveShapeCount()).toBe(preActive);
    expect(kernel.getWasmShapeCount()).toBe(preWasm);
    const postEval = session.evaluate();
    expect(postEval.state.configurations?.activeConfigurationId).toBe('good-1');
    expect(session.toJSON()).toBe(preJson);
    expect(postEval.canUndo).toBe(preCanUndo);
    expect(postEval.canRedo).toBe(preCanRedo);
  });

  it('rejects empty configuration table and missing 2D renderer with structured BatchExportError codes', () => {
    const session = new DocumentSession(kernel, [], {
      documentName: 'Empty Configs',
      precisionProfile: 'leather',
    });
    openSessions.push(session);

    expect(() =>
      exportConfigurationsBatch({
        session,
        kernel,
        formats: ['step-ap242'],
      }),
    ).toThrow(BatchExportError);

    session.execute({
      type: 'UPSERT_CONFIGURATION',
      row: { id: 'base', name: 'Base', parameterOverrides: {} },
    });

    let err: unknown;
    try {
      exportConfigurationsBatch({
        session,
        kernel,
        formats: ['svg-laser'],
      });
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(BatchExportError);
    expect((err as BatchExportError).code).toBe('MISSING_2D_RENDERER');
  });
});
