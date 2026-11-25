import { describe, expect, it } from 'vitest';
import {
  CaxIfPostProcessError,
  extractCaxIfValidationProperties,
  injectCaxIfValidationProperties,
  verifyCaxIfValidationConsistency,
} from '../../src/3d/index.js';

const MINIMAL_VALID_AP242_STEP = [
  'ISO-10303-21;',
  'HEADER;',
  "FILE_DESCRIPTION(('SJ Cad Fixture'),'2;1');",
  "FILE_NAME('Fixture','1970-01-01T00:00:00',('Author'),('SJ Cad'),'OCCT','OCCT','');",
  "FILE_SCHEMA(('AP242_MANAGED_MODEL_BASED_3D_ENGINEERING_MIM_LF {1 0 10303 442 1 1 4 }'));",
  'ENDSEC;',
  'DATA;',
  "#1 = APPLICATION_PROTOCOL_DEFINITION('international standard','ap242_managed_model_based_3d_engineering',2013,#2);",
  "#2 = APPLICATION_CONTEXT('Managed model based 3d engineering');",
  '#3 = SHAPE_DEFINITION_REPRESENTATION(#4,#10);',
  "#4 = PRODUCT_DEFINITION_SHAPE('','',#5);",
  "#5 = PRODUCT_DEFINITION('design','',#6,#9);",
  "#6 = PRODUCT_DEFINITION_FORMATION('','',#7);",
  "#7 = PRODUCT('WatchMainplate','WatchMainplate','',(#8));",
  "#8 = PRODUCT_CONTEXT('',#2,'mechanical');",
  "#9 = PRODUCT_DEFINITION_CONTEXT('part definition',#2,'design');",
  "#10 = ADVANCED_BREP_SHAPE_REPRESENTATION('',(#11),#20);",
  "#11 = AXIS2_PLACEMENT_3D('',#12,#13,#14);",
  "#12 = CARTESIAN_POINT('',(0.,0.,0.));",
  "#13 = DIRECTION('',(0.,0.,1.));",
  "#14 = DIRECTION('',(1.,0.,0.));",
  "#20 = ( GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#22)) GLOBAL_UNIT_ASSIGNED_CONTEXT((#21)) REPRESENTATION_CONTEXT('Context #1','3D Context') );",
  '#21 = ( LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.) );',
  "#22 = UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-07),#21,'distance_accuracy_value','confusion accuracy');",
  'ENDSEC;',
  'END-ISO-10303-21;',
  '',
].join('\n');

describe('STEP AP242 CAx-IF GVP v4.6 Post-Processor', () => {
  it('X-02 injects valid ISO-10303-21 CAx-IF GVP v4.6 entities monotonically and round-trips <= 1e-6 relative error', () => {
    const props = {
      volumeMm3: 12345.678901234,
      surfaceAreaMm2: 3456.78901234,
      centroidMm: [12.5, -4.125, 2.75] as const,
      productName: 'WatchMainplate',
    };

    const run1 = injectCaxIfValidationProperties(MINIMAL_VALID_AP242_STEP, props);
    const run2 = injectCaxIfValidationProperties(MINIMAL_VALID_AP242_STEP, props);

    // Byte-deterministic output
    expect(run1.stepText).toBe(run2.stepText);

    // Monotonic allocation strictly after maxExistingEntityId (#22)
    expect(run1.firstInjectedEntityId).toBe(23);
    expect(run1.lastInjectedEntityId).toBe(32);
    expect(run1.injectedEntityCount).toBe(10);

    // Required CAx-IF GVP v4.6 entity types present
    expect(run1.stepText).toContain('DERIVED_UNIT_ELEMENT(#21,3.)');
    expect(run1.stepText).toContain('DERIVED_UNIT_ELEMENT(#21,2.)');
    expect(run1.stepText).toContain("MEASURE_REPRESENTATION_ITEM('volume',VOLUME_MEASURE(");
    expect(run1.stepText).toContain("MEASURE_REPRESENTATION_ITEM('surface area',AREA_MEASURE(");
    expect(run1.stepText).toContain("CARTESIAN_POINT('centroid',(");
    expect(run1.stepText).toContain("REPRESENTATION('geometric validation property',");
    expect(run1.stepText).toContain("PROPERTY_DEFINITION('geometric validation property','CAx-IF GVP v4.6',#4)");
    expect(run1.stepText).toContain('PROPERTY_DEFINITION_REPRESENTATION(');

    // Original entities remain intact and unmodified
    expect(run1.stepText).toContain("#7 = PRODUCT('WatchMainplate','WatchMainplate','',(#8));");
    expect(run1.stepText).toContain('#21 = ( LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.) );');

    // Companion parser round-trip
    const extracted = extractCaxIfValidationProperties(run1.stepText);
    expect(extracted).toHaveLength(1);
    expect(extracted[0]!.productName).toBe('WatchMainplate');
    expect(extracted[0]!.productDefinitionShapeId).toBe(4);

    const report = verifyCaxIfValidationConsistency(props, extracted[0]!, 1e-6);
    expect(report.passed).toBe(true);
    expect(report.volumeRelativeError).toBeLessThanOrEqual(1e-12);
    expect(report.surfaceAreaRelativeError).toBeLessThanOrEqual(1e-12);
    expect(report.centroidMaxError).toBeLessThanOrEqual(1e-12);
  });

  it('rejects malformed STEP text with typed CaxIfPostProcessError without corrupting entities', () => {
    const validProps = {
      volumeMm3: 100,
      surfaceAreaMm2: 120,
      centroidMm: [0, 0, 0] as const,
    };

    const cases: Array<{ readonly label: string; readonly step: string; readonly code: string }> = [
      { label: 'empty string', step: '', code: 'MALFORMED_STEP' },
      { label: 'missing ISO envelope', step: 'HEADER;\nENDSEC;\nDATA;\nENDSEC;', code: 'MALFORMED_STEP' },
      {
        label: 'missing DATA section',
        step: 'ISO-10303-21;\nHEADER;\nENDSEC;\nEND-ISO-10303-21;',
        code: 'MISSING_DATA_SECTION',
      },
      {
        label: 'unterminated string literal',
        step: MINIMAL_VALID_AP242_STEP.replace("'WatchMainplate'", "'WatchMainplate"),
        code: 'MALFORMED_STEP',
      },
      {
        label: 'duplicate entity ID',
        step: MINIMAL_VALID_AP242_STEP.replace('#22 =', '#21 ='),
        code: 'DUPLICATE_ENTITY_ID',
      },
      {
        label: 'missing PRODUCT_DEFINITION_SHAPE',
        step: MINIMAL_VALID_AP242_STEP.replace(
          "#4 = PRODUCT_DEFINITION_SHAPE('','',#5);",
          "#4 = CARTESIAN_POINT('',(0.,0.,0.));",
        ),
        code: 'MISSING_PRODUCT_DEFINITION',
      },
      {
        label: 'missing 3D geometric context',
        step: MINIMAL_VALID_AP242_STEP.replace(
          'GEOMETRIC_REPRESENTATION_CONTEXT(3)',
          'GEOMETRIC_REPRESENTATION_CONTEXT(2)',
        ),
        code: 'MISSING_GEOMETRIC_CONTEXT',
      },
    ];

    for (const testCase of cases) {
      let caught: unknown = null;
      try {
        injectCaxIfValidationProperties(testCase.step, validProps);
      } catch (err) {
        caught = err;
      }
      expect(caught, testCase.label).toBeInstanceOf(CaxIfPostProcessError);
      expect((caught as CaxIfPostProcessError).code, testCase.label).toBe(testCase.code);
    }

    // Invalid property inputs also throw typed CaxIfPostProcessError
    expect(() =>
      injectCaxIfValidationProperties(MINIMAL_VALID_AP242_STEP, {
        volumeMm3: -5,
        surfaceAreaMm2: 100,
        centroidMm: [0, 0, 0],
      }),
    ).toThrow(CaxIfPostProcessError);

    expect(() =>
      injectCaxIfValidationProperties(MINIMAL_VALID_AP242_STEP, {
        volumeMm3: 100,
        surfaceAreaMm2: 100,
        centroidMm: [Number.NaN, 0, 0],
      }),
    ).toThrow(CaxIfPostProcessError);
  });
});
