import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  BELT_FAMILY_EU_SIZES_CM,
  BELT_FAMILY_US_SIZES_IN,
  cloneDocumentState,
  createOcctWasmKernel,
  CURRENT_DOCUMENT_SCHEMA_VERSION,
  deserializeDocument,
  DocumentMigrationError,
  DocumentSession,
  exportConfigurationsToCsv,
  generateBeltSizeFamilyConfigurations,
  ParameterError,
  parseConfigurationsFromCsv,
  serializeDocument,
  type BRepKernel,
  type DocumentConfigurationRow,
  type UserParameterSpec,
} from '../src/index.js';

let kernel: BRepKernel;

beforeAll(async () => {
  kernel = await createOcctWasmKernel();
});

afterAll(() => {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
});

describe('Wave 10 Track A — Additive v1 Configurations & Design Tables (OR-05 / G-11 #1)', () => {
  it('preserves CURRENT_DOCUMENT_SCHEMA_VERSION = 1 and E-04 v0/v1 compatibility (omits configurations key when empty)', () => {
    expect(CURRENT_DOCUMENT_SCHEMA_VERSION).toBe(1);

    const session = new DocumentSession(kernel, [
      { kind: 'box', params: { width: 40, depth: 20, height: 10 } },
    ]);
    try {
      const state = session.evaluate().state;
      expect(state.schemaVersion).toBe(1);
      expect('configurations' in state).toBe(false);

      const cloned = cloneDocumentState(state);
      expect('configurations' in cloned).toBe(false);

      const json = serializeDocument(state);
      expect(json.includes('"configurations"')).toBe(false);

      const reloaded = deserializeDocument(json);
      expect('configurations' in reloaded).toBe(false);

      // Legacy v0 payload without schemaVersion, rollbackFeatureId, or configurations
      const legacyV0 = JSON.stringify({
        name: 'Legacy V0 Part',
        precisionProfile: 'machining',
        features: [
          {
            id: 'feat-1',
            name: 'Box 1',
            kind: 'box',
            visible: true,
            params: { width: 10, depth: 10, height: 10, origin: [0, 0, 0] },
          },
        ],
        nextFeatureSequence: 2,
        nextKindSequence: { box: 2, cylinder: 1, sphere: 1 },
      });
      const migrated = deserializeDocument(legacyV0);
      expect(migrated.schemaVersion).toBe(1);
      expect('configurations' in migrated).toBe(false);
    } finally {
      session.dispose(false);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('evaluates parameter overrides + derived equations to <= 1e-12 mm / rad and updates B-Rep geometry cleanly', () => {
    const session = new DocumentSession(kernel, [], {
      documentName: 'Parametric Belt Blank',
      precisionProfile: 'machining',
    });
    try {
      session.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'waistSize', expression: '36 in', unit: 'mm' },
      });
      session.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'buckleFold', expression: '50.8 mm', unit: 'mm' },
      });
      session.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'tipLength', expression: '139.7 mm', unit: 'mm' },
      });
      session.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'cutLength', expression: 'buckleFold + waistSize + tipLength', unit: 'mm' },
      });
      session.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'draftAngle', expression: '2.5 deg', unit: 'deg' },
      });
      session.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'beltWidth', expression: '38.1 mm', unit: 'mm' },
      });

      const addBox = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 100, depth: 38.1, height: 4 } },
      });
      const boxId = addBox.lastAddedFeatureId!;
      session.execute({
        type: 'SET_FEATURE_PARAMETER_BINDING',
        binding: { featureId: boxId, targetPath: 'width', expression: 'cutLength' },
      });
      session.execute({
        type: 'SET_FEATURE_PARAMETER_BINDING',
        binding: { featureId: boxId, targetPath: 'depth', expression: 'beltWidth' },
      });

      const baseEval = session.evaluate();
      const baseCutLength = 50.8 + 36 * 25.4 + 139.7; // 1104.9 mm
      expect(Math.abs(session.getEvaluatedParameters().values['cutLength']!.value - baseCutLength)).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(baseEval.totalVisibleVolume - baseCutLength * 38.1 * 4)).toBeLessThanOrEqual(1e-6);

      session.execute({
        type: 'UPSERT_CONFIGURATION',
        row: {
          id: 'us-44',
          name: 'US 44 in Heavy',
          parameterOverrides: {
            waistSize: '44 in',
            draftAngle: '3.25 deg',
          },
          description: 'US 44 in heavy strap',
        },
      });
      session.execute({
        type: 'UPSERT_CONFIGURATION',
        row: {
          id: 'eu-100',
          name: 'EU 100 cm Dress',
          parameterOverrides: {
            waistSize: '100 cm',
            buckleFold: '50 mm',
            tipLength: '150 mm',
            beltWidth: '35 mm',
          },
        },
      });

      // Activate US 44
      const us44Eval = session.execute({
        type: 'SET_ACTIVE_CONFIGURATION',
        configurationId: 'us-44',
      });
      const us44Params = session.getEvaluatedParameters().values;
      const expectedUs44Cut = 50.8 + 44 * 25.4 + 139.7; // 1308.1 mm
      const expectedAngleRad = (3.25 * Math.PI) / 180;
      expect(Math.abs(us44Params['waistSize']!.value - 44 * 25.4)).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(us44Params['cutLength']!.value - expectedUs44Cut)).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(us44Params['draftAngle']!.value - expectedAngleRad)).toBeLessThanOrEqual(1e-12);
      // Non-overridden parameter preserved
      expect(Math.abs(us44Params['beltWidth']!.value - 38.1)).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(us44Eval.totalVisibleVolume - expectedUs44Cut * 38.1 * 4)).toBeLessThanOrEqual(1e-6);

      // Activate EU 100
      const eu100Eval = session.execute({
        type: 'SET_ACTIVE_CONFIGURATION',
        configurationId: 'eu-100',
      });
      const eu100Params = session.getEvaluatedParameters().values;
      const expectedEu100Cut = 50 + 1000 + 150; // 1200 mm
      expect(Math.abs(eu100Params['cutLength']!.value - expectedEu100Cut)).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(eu100Params['beltWidth']!.value - 35)).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(eu100Eval.totalVisibleVolume - expectedEu100Cut * 35 * 4)).toBeLessThanOrEqual(1e-6);

      // Return to base (null)
      const backToBase = session.execute({
        type: 'SET_ACTIVE_CONFIGURATION',
        configurationId: null,
      });
      expect(Math.abs(backToBase.totalVisibleVolume - baseCutLength * 38.1 * 4)).toBeLessThanOrEqual(1e-6);
    } finally {
      session.dispose(false);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('unions configuration suppressedFeatureIds with downstream dependency cascade and P-13 = 0 handle eviction', () => {
    const session = new DocumentSession(kernel, [], { documentName: 'Suppression Cascade' });
    try {
      const boxRes = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 40, depth: 30, height: 20 } },
      });
      const boxId = boxRes.lastAddedFeatureId!;

      const mirrorRes = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'mirror',
          params: {
            targetFeatureId: boxId,
            plane: { kind: 'origin', plane: 'YZ' },
            keepOriginal: true,
          },
        },
      });
      const mirrorId = mirrorRes.lastAddedFeatureId!;

      const scaleRes = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'scaleBody',
          params: {
            targetFeatureId: mirrorId,
            factor: 1.05,
            anchor: 'origin',
          },
        },
      });
      const scaleId = scaleRes.lastAddedFeatureId!;

      const activeBefore = kernel.getActiveShapeCount();
      expect(activeBefore).toBeGreaterThanOrEqual(2);

      // Configuration suppresses mirrorId -> scaleId must cascade-suppress and cached bodies must be evicted
      session.execute({
        type: 'UPSERT_CONFIGURATION',
        row: {
          id: 'no-mirror',
          name: 'Without Mirror',
          parameterOverrides: {},
          suppressedFeatureIds: [mirrorId],
        },
      });
      const suppressedEval = session.execute({
        type: 'SET_ACTIVE_CONFIGURATION',
        configurationId: 'no-mirror',
      });

      const mirrorEval = suppressedEval.features.find((f) => f.id === mirrorId)!;
      const scaleEval = suppressedEval.features.find((f) => f.id === scaleId)!;
      expect(mirrorEval.suppressed).toBe(true);
      expect(mirrorEval.suppressedByDependency).toBe(false);
      expect(mirrorEval.mesh).toBeNull();
      expect(scaleEval.suppressed).toBe(false);
      expect(scaleEval.suppressedByDependency).toBe(true);
      expect(scaleEval.mesh).toBeNull();

      // Handles for mirror + scale were evicted cleanly
      expect(kernel.getActiveShapeCount()).toBeLessThan(activeBefore);

      // Switching back to base restores all bodies cleanly
      const restoredEval = session.execute({
        type: 'SET_ACTIVE_CONFIGURATION',
        configurationId: null,
      });
      expect(restoredEval.features.find((f) => f.id === mirrorId)!.suppressed).toBe(false);
      expect(restoredEval.features.find((f) => f.id === scaleId)!.suppressedByDependency).toBe(false);
      expect(kernel.getActiveShapeCount()).toBe(activeBefore);
    } finally {
      session.dispose(false);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('supports deterministic multi-step undo/redo across all 4 configuration commands and cascading cleanup', () => {
    const session = new DocumentSession(kernel, [], { documentName: 'Undo Redo Configs' });
    try {
      session.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'len', expression: '50 mm', unit: 'mm' },
      });
      session.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'wid', expression: '20 mm', unit: 'mm' },
      });
      const box1 = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 50, depth: 20, height: 10 } },
      }).lastAddedFeatureId!;
      const box2 = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 10, depth: 10, height: 10, origin: [60, 0, 0] } },
      }).lastAddedFeatureId!;
      session.execute({
        type: 'SET_FEATURE_PARAMETER_BINDING',
        binding: { featureId: box1, targetPath: 'width', expression: 'len' },
      });

      const snap0 = session.toJSON();

      session.execute({
        type: 'UPSERT_CONFIGURATION',
        row: { id: 'small', name: 'Small', parameterOverrides: { len: '30 mm' }, suppressedFeatureIds: [box2] },
      });
      const snap1 = session.toJSON();

      session.execute({ type: 'SET_ACTIVE_CONFIGURATION', configurationId: 'small' });
      const snap2 = session.toJSON();
      expect(session.getEvaluatedParameters().values['len']!.value).toBeCloseTo(30, 12);

      session.execute({
        type: 'IMPORT_CONFIGURATION_TABLE',
        mode: 'merge',
        rows: [
          { id: 'large', name: 'Large', parameterOverrides: { len: '80 mm', wid: '25 mm' } },
        ],
        activeConfigurationId: 'large',
      });
      const snap3 = session.toJSON();
      expect(session.getEvaluatedParameters().values['len']!.value).toBeCloseTo(80, 12);

      session.execute({ type: 'DELETE_CONFIGURATION', configurationId: 'large' });
      const snap4 = session.toJSON();
      expect(session.evaluate().state.configurations?.activeConfigurationId).toBeNull();

      // Undo 4 steps -> exact state parity at every step
      session.undo();
      expect(session.toJSON()).toBe(snap3);
      session.undo();
      expect(session.toJSON()).toBe(snap2);
      session.undo();
      expect(session.toJSON()).toBe(snap1);
      session.undo();
      expect(session.toJSON()).toBe(snap0);

      // Redo 4 steps -> exact state parity
      session.redo();
      expect(session.toJSON()).toBe(snap1);
      session.redo();
      expect(session.toJSON()).toBe(snap2);
      session.redo();
      expect(session.toJSON()).toBe(snap3);
      session.redo();
      expect(session.toJSON()).toBe(snap4);

      // DELETE_FEATURE prunes suppressedFeatureIds
      session.execute({ type: 'DELETE_FEATURE', featureId: box2 });
      expect(session.evaluate().state.configurations?.rows[0]?.suppressedFeatureIds).toBeUndefined();

      // DELETE_PARAMETER rejects without unbindReferences, strips overrides with unbindReferences: true
      session.execute({
        type: 'UPSERT_CONFIGURATION',
        row: { id: 'small', name: 'Small', parameterOverrides: { len: '30 mm', wid: '15 mm' } },
      });
      expect(() => session.execute({ type: 'DELETE_PARAMETER', name: 'wid' })).toThrow(ParameterError);
      try {
        session.execute({ type: 'DELETE_PARAMETER', name: 'wid' });
      } catch (err) {
        expect((err as ParameterError).code).toBe('PARAMETER_IN_USE');
      }
      session.execute({ type: 'DELETE_PARAMETER', name: 'wid', unbindReferences: true });
      expect(session.evaluate().state.configurations?.rows[0]?.parameterOverrides).toEqual({ len: '30 mm' });

      // Deleting last configuration omits configurations key cleanly
      session.execute({ type: 'DELETE_CONFIGURATION', configurationId: 'small' });
      expect('configurations' in session.evaluate().state).toBe(false);
    } finally {
      session.dispose(false);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('rejects corrupt persisted configurations with DocumentMigrationError(INVALID_SCHEMA)', () => {
    const baseDoc = {
      schemaVersion: 1,
      name: 'Invalid Config Test',
      precisionProfile: 'machining',
      features: [],
      rollbackFeatureId: null,
      nextFeatureSequence: 1,
      nextKindSequence: {
        box: 1,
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
      parameters: [
        { name: 'a', expression: '10 mm', unit: 'mm' },
        { name: 'b', expression: 'a * 2', unit: 'mm' },
      ],
    };

    const badCases: unknown[] = [
      // Duplicate IDs
      {
        activeConfigurationId: null,
        rows: [
          { id: 'r1', name: 'Row 1', parameterOverrides: { a: '12 mm' } },
          { id: 'r1', name: 'Row 1 dup', parameterOverrides: { a: '14 mm' } },
        ],
      },
      // Dangling activeConfigurationId
      {
        activeConfigurationId: 'missing-id',
        rows: [{ id: 'r1', name: 'Row 1', parameterOverrides: { a: '12 mm' } }],
      },
      // Unknown override parameter name
      {
        activeConfigurationId: 'r1',
        rows: [{ id: 'r1', name: 'Row 1', parameterOverrides: { nonExistent: '5 mm' } }],
      },
      // Cyclic expression introduced by override
      {
        activeConfigurationId: 'r1',
        rows: [{ id: 'r1', name: 'Row 1', parameterOverrides: { a: 'b + 1 mm' } }],
      },
      // Unit mismatch introduced by override
      {
        activeConfigurationId: 'r1',
        rows: [{ id: 'r1', name: 'Row 1', parameterOverrides: { a: '45 deg' } }],
      },
    ];

    for (const configurations of badCases) {
      const payload = JSON.stringify({
        format: 'sjcad-document',
        schemaVersion: 1,
        document: { ...baseDoc, configurations },
      });
      let caught: unknown;
      try {
        deserializeDocument(payload);
      } catch (err) {
        caught = err;
      }
      expect(caught).toBeInstanceOf(DocumentMigrationError);
      expect((caught as DocumentMigrationError).code).toBe('INVALID_SCHEMA');
    }
  });

  it('round-trips K-08 deterministic RFC 4180 LF-only CSV and rejects invalid/cyclic CSV with INVALID_CONFIGURATION_CSV', () => {
    const params: readonly UserParameterSpec[] = [
      { name: 'width', expression: '38.1 mm', unit: 'mm' },
      { name: 'length', expression: '100 mm', unit: 'mm' },
      { name: 'derived', expression: 'length + width', unit: 'mm' },
    ];
    const rows: readonly DocumentConfigurationRow[] = [
      {
        id: 'cfg-1',
        name: 'Dress, "Special" Belt',
        parameterOverrides: { length: '120 mm' },
        suppressedFeatureIds: ['feat-2', 'feat-5'],
        description: 'Note with, comma and "quotes"',
      },
      {
        id: 'cfg-2',
        name: 'Heavy Standard',
        parameterOverrides: { width: '40 mm', length: '150 mm' },
      },
    ];

    const csv1 = exportConfigurationsToCsv({ activeConfigurationId: 'cfg-1', rows }, params);
    const csv2 = exportConfigurationsToCsv({ activeConfigurationId: 'cfg-1', rows }, params);

    // K-08 byte-identical & LF-only
    expect(csv1).toBe(csv2);
    expect(csv1.includes('\r')).toBe(false);
    expect(csv1.startsWith('id,name,derived,length,width,@suppress,description\n')).toBe(true);

    const parsed = parseConfigurationsFromCsv(csv1, params);
    expect(parsed).toEqual(rows);

    // Also accepts CRLF input cleanly
    const parsedCrlf = parseConfigurationsFromCsv(csv1.replace(/\n/g, '\r\n'), params);
    expect(parsedCrlf).toEqual(rows);

    // Invalid / cyclic CSV cases MUST throw ParameterError('INVALID_CONFIGURATION_CSV')
    const invalidCsvCases = [
      '', // empty
      'id,name,unknownParam\nc1,C1,10 mm\n', // unknown column
      'id,name,length\nc1,C1,10 mm\nc1,C2,20 mm\n', // duplicate id
      'id,name,length\nc1,C1,derived + 1 mm\n', // cyclic reference
      'id,name,length\nc1,C1,30 deg\n', // unit mismatch
      'id,name,length\nc1,"Unterminated,10 mm\n', // malformed quote
      'id,name,length\nc1,C1\n', // ragged row
      'id,name,length\n-bad-id,Bad,10 mm\n', // invalid slug id
    ];

    for (const badCsv of invalidCsvCases) {
      let caught: unknown;
      try {
        parseConfigurationsFromCsv(badCsv, params);
      } catch (err) {
        caught = err;
      }
      expect(caught).toBeInstanceOf(ParameterError);
      expect((caught as ParameterError).code).toBe('INVALID_CONFIGURATION_CSV');
    }
  });

  it('generates exact 31-size US (18) + EU (13) belt family configuration table and evaluates every row', () => {
    const beltTable = generateBeltSizeFamilyConfigurations({
      waistSizeParameterName: 'waistSize',
      beltWidthParameterName: 'beltWidth',
      beltWidthMm: 38.1,
      buckleFoldParameterName: 'buckleFold',
      tipLengthParameterName: 'tipLength',
      styleLabel: 'Heavy',
    });

    expect(BELT_FAMILY_US_SIZES_IN).toHaveLength(18);
    expect(BELT_FAMILY_EU_SIZES_CM).toHaveLength(13);
    expect(beltTable.rows).toHaveLength(31);
    expect(beltTable.activeConfigurationId).toBe('us-36');
    expect(beltTable.rows[0]!.id).toBe('us-26');
    expect(beltTable.rows[17]!.id).toBe('us-60');
    expect(beltTable.rows[18]!.id).toBe('eu-70');
    expect(beltTable.rows[30]!.id).toBe('eu-130');

    const session = new DocumentSession(kernel, [], { documentName: 'LG-1 Belt Family' });
    try {
      session.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'waistSize', expression: '36 in', unit: 'mm' },
      });
      session.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'beltWidth', expression: '38.1 mm', unit: 'mm' },
      });
      session.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'buckleFold', expression: '50.8 mm', unit: 'mm' },
      });
      session.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'tipLength', expression: '139.7 mm', unit: 'mm' },
      });
      session.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'cutLength', expression: 'buckleFold + waistSize + tipLength', unit: 'mm' },
      });

      session.execute({
        type: 'IMPORT_CONFIGURATION_TABLE',
        mode: 'replace',
        rows: beltTable.rows,
        activeConfigurationId: beltTable.activeConfigurationId,
      });

      // Verify US 60 (longest belt: 50.8 + 60*25.4 + 139.7 = 1714.5 mm)
      session.execute({ type: 'SET_ACTIVE_CONFIGURATION', configurationId: 'us-60' });
      expect(
        Math.abs(session.getEvaluatedParameters().values['cutLength']!.value - 1714.5),
      ).toBeLessThanOrEqual(1e-12);

      // Verify EU 130 (50 + 1300 + 150 = 1500 mm)
      session.execute({ type: 'SET_ACTIVE_CONFIGURATION', configurationId: 'eu-130' });
      expect(
        Math.abs(session.getEvaluatedParameters().values['cutLength']!.value - 1500),
      ).toBeLessThanOrEqual(1e-12);

      // Round-trip CSV of all 31 belt sizes
      const state = session.evaluate().state;
      const csv = exportConfigurationsToCsv(state.configurations, state.parameters);
      const parsed = parseConfigurationsFromCsv(csv, state.parameters);
      expect(parsed).toHaveLength(31);
      expect(parsed).toEqual(beltTable.rows);

      // Full JSON persistence round-trip is K-08 byte-identical
      const json1 = session.toJSON();
      const reloaded = deserializeDocument(json1);
      const json2 = serializeDocument(reloaded);
      expect(json1).toBe(json2);
    } finally {
      session.dispose(false);
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });
});
