import { describe, expect, it } from 'vitest';
import {
  evaluateParameterExpression,
  evaluateParameterTable,
  extractExpressionDependencies,
  ParameterError,
  parseParameterExpression,
  type UserParameterSpec,
} from '../src/parameters/index.js';

function expectParameterError(
  fn: () => unknown,
  expectedCode: ParameterError['code'],
): ParameterError {
  let caught: unknown;
  try {
    fn();
  } catch (error: unknown) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(ParameterError);
  const paramErr = caught as ParameterError;
  expect(paramErr.code).toBe(expectedCode);
  return paramErr;
}

describe('Pure-TS Parameter & Equation Engine (M3.4b)', () => {
  it('evaluates arithmetic precedence, unary operators, parentheses, and right-associative exponentiation', () => {
    expect(evaluateParameterExpression('1 + 2 * 3').value).toBe(7);
    expect(evaluateParameterExpression('(1 + 2) * 3').value).toBe(9);
    expect(evaluateParameterExpression('10 - 3 - 2').value).toBe(5);
    expect(evaluateParameterExpression('20 / 4 / 2').value).toBe(2.5);
    expect(evaluateParameterExpression('2 ^ 3 ^ 2').value).toBe(512);
    expect(evaluateParameterExpression('-2 ^ 2').value).toBe(-4);
    expect(evaluateParameterExpression('(-2) ^ 2').value).toBe(4);
    expect(evaluateParameterExpression('2 ^ -3').value).toBe(0.125);
    expect(evaluateParameterExpression('--5 + +3').value).toBe(8);
    expect(evaluateParameterExpression('1.5e2 + .5e1').value).toBe(155);
    expect(Object.is(evaluateParameterExpression('-0').value, 0)).toBe(true);
  });

  it('normalizes inline numeric and parenthesized unit suffixes deterministically to canonical mm and rad', () => {
    const mm = evaluateParameterExpression('12.5 mm');
    expect(mm.value).toBeCloseTo(12.5, 12);
    expect(mm.dimension).toBe('length');

    const cm = evaluateParameterExpression('2.5cm');
    expect(cm.value).toBeCloseTo(25, 12);
    expect(cm.dimension).toBe('length');

    const m = evaluateParameterExpression('0.25 m');
    expect(m.value).toBeCloseTo(250, 12);
    expect(m.dimension).toBe('length');

    const inch = evaluateParameterExpression('1.5 in');
    expect(inch.value).toBeCloseTo(38.1, 12);
    expect(inch.dimension).toBe('length');

    const um = evaluateParameterExpression('250 um');
    expect(um.value).toBeCloseTo(0.25, 12);
    expect(um.dimension).toBe('length');

    const deg = evaluateParameterExpression('45 deg');
    expect(deg.value).toBeCloseTo(Math.PI / 4, 12);
    expect(deg.dimension).toBe('angle');

    const rad = evaluateParameterExpression('1.5 rad');
    expect(rad.value).toBeCloseTo(1.5, 12);
    expect(rad.dimension).toBe('angle');

    // Mixed compatible length units add cleanly to canonical mm
    const mixedLen = evaluateParameterExpression('1 in + 2 cm + 500 um + 0.001 m');
    expect(mixedLen.value).toBeCloseTo(25.4 + 20 + 0.5 + 1.0, 12);
    expect(mixedLen.dimension).toBe('length');

    // Mixed compatible angle units add cleanly to canonical rad
    const mixedAng = evaluateParameterExpression('90 deg + pi / 2 * 1 rad');
    expect(mixedAng.value).toBeCloseTo(Math.PI, 12);
    expect(mixedAng.dimension).toBe('angle');

    // Parenthesized scalar expression with postfix unit suffix
    const parenCast = evaluateParameterExpression('(30 + 2) in');
    expect(parenCast.value).toBeCloseTo(32 * 25.4, 12);
    expect(parenCast.dimension).toBe('length');

    // Length / length cancels cleanly to dimensionless scalar; Pythagorean sqrt reduces length^2 -> length
    const ratio = evaluateParameterExpression('(100 mm) / (25 mm)');
    expect(ratio.value).toBeCloseTo(4, 12);
    expect(ratio.dimension).toBe('scalar');

    const hyp = evaluateParameterExpression('sqrt((30 mm)^2 + (40 mm)^2)');
    expect(hyp.value).toBeCloseTo(50, 12);
    expect(hyp.dimension).toBe('length');
  });

  it('supports all built-in constants and mathematical functions with dimensional tracking', () => {
    expect(evaluateParameterExpression('pi').value).toBeCloseTo(Math.PI, 15);
    expect(evaluateParameterExpression('e').value).toBeCloseTo(Math.E, 15);
    expect(evaluateParameterExpression('abs(-12.5 mm)').value).toBeCloseTo(12.5, 12);
    expect(evaluateParameterExpression('abs(-12.5 mm)').dimension).toBe('length');
    expect(evaluateParameterExpression('min(10 mm, 0.5 in, 8 mm)').value).toBeCloseTo(8, 12);
    expect(evaluateParameterExpression('max(10 mm, 0.5 in, 8 mm)').value).toBeCloseTo(12.7, 12);
    expect(evaluateParameterExpression('sqrt(81)').value).toBe(9);
    expect(evaluateParameterExpression('sin(30 deg)').value).toBeCloseTo(0.5, 12);
    expect(evaluateParameterExpression('cos(60 deg)').value).toBeCloseTo(0.5, 12);
    expect(evaluateParameterExpression('tan(45 deg)').value).toBeCloseTo(1, 12);
    expect(evaluateParameterExpression('asin(0.5)').value).toBeCloseTo(Math.PI / 6, 12);
    expect(evaluateParameterExpression('asin(0.5)').dimension).toBe('angle');
    expect(evaluateParameterExpression('acos(0.5)').value).toBeCloseTo(Math.PI / 3, 12);
    expect(evaluateParameterExpression('atan(1)').value).toBeCloseTo(Math.PI / 4, 12);
    expect(evaluateParameterExpression('atan2(10 mm, 10 mm)').value).toBeCloseTo(Math.PI / 4, 12);
    expect(evaluateParameterExpression('atan2(10 mm, 10 mm)').dimension).toBe('angle');
    expect(evaluateParameterExpression('floor(4.9)').value).toBe(4);
    expect(evaluateParameterExpression('ceil(4.1)').value).toBe(5);
    expect(evaluateParameterExpression('round(4.5)').value).toBe(5);
  });

  it('resolves out-of-order parameter DAGs topologically and respects UserParameterSpec.unit without double-converting', () => {
    const table: readonly UserParameterSpec[] = [
      { name: 'totalLen', expression: 'waist + tipAllowance + foldAllowance', comment: 'Overall strap' },
      { name: 'tipAllowance', expression: '5.5 in', unit: 'in' },
      { name: 'foldAllowance', expression: '2.0', unit: 'in' },
      { name: 'waist', expression: 'waistSizeIn * 1 in' },
      { name: 'waistSizeIn', expression: '34' },
      { name: 'holePitch', expression: '25.4 mm', unit: 'mm' },
      { name: 'pitchCount', expression: 'floor(waist / holePitch)' },
    ];

    const result = evaluateParameterTable(table);
    expect(result.evaluationOrder.indexOf('waistSizeIn')).toBeLessThan(
      result.evaluationOrder.indexOf('waist'),
    );
    expect(result.evaluationOrder.indexOf('waist')).toBeLessThan(
      result.evaluationOrder.indexOf('totalLen'),
    );
    expect(result.evaluationOrder.indexOf('tipAllowance')).toBeLessThan(
      result.evaluationOrder.indexOf('totalLen'),
    );
    expect(result.evaluationOrder.indexOf('foldAllowance')).toBeLessThan(
      result.evaluationOrder.indexOf('totalLen'),
    );

    expect(result.values['tipAllowance']!.value).toBeCloseTo(5.5 * 25.4, 12);
    expect(result.values['foldAllowance']!.value).toBeCloseTo(2.0 * 25.4, 12);
    expect(result.values['waist']!.value).toBeCloseTo(34 * 25.4, 12);
    expect(result.values['totalLen']!.value).toBeCloseTo(41.5 * 25.4, 12);
    expect(result.values['totalLen']!.dimension).toBe('length');
    expect(result.values['pitchCount']!.value).toBe(34);
    expect(result.values['pitchCount']!.dimension).toBe('scalar');

    // Parameter named `m` still works as an identifier when separated by operators
    const modTable = evaluateParameterTable([
      { name: 'm', expression: '0.5 mm' },
      { name: 'z', expression: '24' },
      { name: 'pitchDia', expression: 'm * z' },
    ]);
    expect(modTable.values['pitchDia']!.value).toBeCloseTo(12, 12);
    expect(modTable.values['pitchDia']!.dimension).toBe('length');
  });

  it('detects direct, indirect, and self cycles structurally before numeric evaluation with exact cyclePath', () => {
    // Self-reference (even with 0 * self so numeric short-circuiting cannot hide it)
    const selfErr = expectParameterError(
      () => evaluateParameterTable([{ name: 'a', expression: '0 * a + 1' }]),
      'CYCLIC_REFERENCE',
    );
    expect(selfErr.cyclePath).toEqual(['a', 'a']);

    // Direct 2-node cycle
    const twoCycleErr = expectParameterError(
      () =>
        evaluateParameterTable([
          { name: 'a', expression: 'b + 1' },
          { name: 'b', expression: 'a + 1' },
        ]),
      'CYCLIC_REFERENCE',
    );
    expect(twoCycleErr.cyclePath).toEqual(['a', 'b', 'a']);

    // Indirect 3-node cycle
    const threeCycleErr = expectParameterError(
      () =>
        evaluateParameterTable([
          { name: 'base', expression: '10 mm' },
          { name: 'x', expression: 'y + base' },
          { name: 'y', expression: 'z * 2' },
          { name: 'z', expression: 'x / 2' },
        ]),
      'CYCLIC_REFERENCE',
    );
    expect(threeCycleErr.cyclePath).toEqual(['x', 'y', 'z', 'x']);
  });

  it('emits typed ParameterError diagnostics for invalid names, duplicates, syntax, unknown refs, unit mismatches, divide-by-zero, and non-finite results', () => {
    // INVALID_NAME
    expectParameterError(
      () => evaluateParameterTable([{ name: '1bad', expression: '10' }]),
      'INVALID_NAME',
    );
    expectParameterError(
      () => evaluateParameterTable([{ name: 'has-dash', expression: '10' }]),
      'INVALID_NAME',
    );
    expectParameterError(
      () => evaluateParameterTable([{ name: 'pi', expression: '3.14' }]),
      'INVALID_NAME',
    );
    expectParameterError(
      () => evaluateParameterTable([{ name: 'sin', expression: '1' }]),
      'INVALID_NAME',
    );

    // DUPLICATE_NAME
    expectParameterError(
      () =>
        evaluateParameterTable([
          { name: 'w', expression: '10 mm' },
          { name: 'w', expression: '20 mm' },
        ]),
      'DUPLICATE_NAME',
    );

    // INVALID_SYNTAX
    for (const badExpr of [
      '',
      '   ',
      '1 +',
      '(1 + 2',
      '1 + 2)',
      '1 2',
      'unknownFn(1)',
      'sin(1, 2)',
      'min(1)',
      'atan2(1)',
      'sin + 1',
      '10 @ 2',
      '('.repeat(140) + '1' + ')'.repeat(140),
    ]) {
      expectParameterError(() => parseParameterExpression(badExpr), 'INVALID_SYNTAX');
    }

    // UNKNOWN_PARAMETER
    expectParameterError(
      () => evaluateParameterTable([{ name: 'a', expression: 'missingVar + 1' }]),
      'UNKNOWN_PARAMETER',
    );

    // UNIT_MISMATCH
    expectParameterError(() => evaluateParameterExpression('10 mm + 45 deg'), 'UNIT_MISMATCH');
    expectParameterError(() => evaluateParameterExpression('10 mm + 30 deg'), 'UNIT_MISMATCH');
    expectParameterError(() => evaluateParameterExpression('10 mm - 5'), 'UNIT_MISMATCH');
    expectParameterError(() => evaluateParameterExpression('sin(10 mm)'), 'UNIT_MISMATCH');
    expectParameterError(() => evaluateParameterExpression('asin(10 deg)'), 'UNIT_MISMATCH');
    expectParameterError(() => evaluateParameterExpression('min(10 mm, 10 deg)'), 'UNIT_MISMATCH');
    expectParameterError(() => evaluateParameterExpression('atan2(10 mm, 10 deg)'), 'UNIT_MISMATCH');
    expectParameterError(() => evaluateParameterExpression('2 ^ (1 mm)'), 'UNIT_MISMATCH');
    expectParameterError(() => evaluateParameterExpression('(10 mm) ^ 1.5'), 'UNIT_MISMATCH');
    expectParameterError(() => evaluateParameterExpression('sqrt(10 mm)'), 'UNIT_MISMATCH');
    expectParameterError(() => evaluateParameterExpression('10 mm * 20 mm'), 'UNIT_MISMATCH');
    expectParameterError(() => evaluateParameterExpression('(10 mm) in'), 'UNIT_MISMATCH');
    expectParameterError(
      () => evaluateParameterTable([{ name: 'a', expression: '10 mm', unit: 'deg' }]),
      'UNIT_MISMATCH',
    );

    // DIVIDE_BY_ZERO
    expectParameterError(() => evaluateParameterExpression('10 / 0'), 'DIVIDE_BY_ZERO');
    expectParameterError(
      () =>
        evaluateParameterTable([
          { name: 'a', expression: '5' },
          { name: 'b', expression: '10 / (a - 5)' },
        ]),
      'DIVIDE_BY_ZERO',
    );
    expectParameterError(() => evaluateParameterExpression('0 ^ -2'), 'DIVIDE_BY_ZERO');

    // NON_FINITE_RESULT
    expectParameterError(() => evaluateParameterExpression('sqrt(-4)'), 'NON_FINITE_RESULT');
    expectParameterError(() => evaluateParameterExpression('asin(1.5)'), 'NON_FINITE_RESULT');
    expectParameterError(() => evaluateParameterExpression('acos(-2)'), 'NON_FINITE_RESULT');
    expectParameterError(() => evaluateParameterExpression('1e308 * 10'), 'NON_FINITE_RESULT');

    // Static dependency extraction ignores built-in constants and preserves first-seen order
    expect(extractExpressionDependencies('2 * pi * r + offset + r - e')).toEqual(['r', 'offset']);
  });
});
