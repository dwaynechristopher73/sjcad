import {
  extractAstDependencies,
  parseParameterExpression,
  type ExpressionAstNode,
} from './expression-parser.js';
import {
  BUILTIN_CONSTANTS,
  BUILTIN_FUNCTION_NAMES,
  isParameterUnit,
  PARAMETER_UNIT_DEFINITIONS,
  ParameterError,
  type EvaluatedExpressionResult,
  type EvaluatedParameter,
  type FeatureParameterBinding,
  type ParameterDimensionKind,
  type ParameterTableEvaluation,
  type ParameterUnit,
  type UserParameterSpec,
} from './parameter-types.js';

const PARAMETER_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

interface DimensionalValue {
  readonly value: number;
  readonly lengthExp: number;
  readonly angleExp: number;
}

function normalizeZero(n: number): number {
  return Object.is(n, -0) ? 0 : n;
}

function assertFiniteResult(
  value: number,
  context: string,
  parameterName?: string,
  position?: number,
): number {
  if (!Number.isFinite(value)) {
    throw new ParameterError(
      'NON_FINITE_RESULT',
      `${context} produced a non-finite result (${String(value)})`,
      { parameterName, position },
    );
  }
  return normalizeZero(value);
}

function dimensionToExponents(dimension: ParameterDimensionKind): {
  readonly lengthExp: number;
  readonly angleExp: number;
} {
  switch (dimension) {
    case 'length':
      return { lengthExp: 1, angleExp: 0 };
    case 'angle':
      return { lengthExp: 0, angleExp: 1 };
    case 'scalar':
      return { lengthExp: 0, angleExp: 0 };
  }
}

function formatExponents(lengthExp: number, angleExp: number): string {
  if (lengthExp === 0 && angleExp === 0) {
    return 'scalar';
  }
  if (lengthExp === 1 && angleExp === 0) {
    return 'length';
  }
  if (lengthExp === 0 && angleExp === 1) {
    return 'angle';
  }
  const parts: string[] = [];
  if (lengthExp !== 0) {
    parts.push(lengthExp === 1 ? 'length' : `length^${String(lengthExp)}`);
  }
  if (angleExp !== 0) {
    parts.push(angleExp === 1 ? 'angle' : `angle^${String(angleExp)}`);
  }
  return parts.join('*');
}

function exponentsToDimensionKind(
  lengthExp: number,
  angleExp: number,
  parameterName?: string,
  position?: number,
): ParameterDimensionKind {
  if (lengthExp === 0 && angleExp === 0) {
    return 'scalar';
  }
  if (lengthExp === 1 && angleExp === 0) {
    return 'length';
  }
  if (lengthExp === 0 && angleExp === 1) {
    return 'angle';
  }
  throw new ParameterError(
    'UNIT_MISMATCH',
    `Expression evaluates to unsupported compound dimension "${formatExponents(lengthExp, angleExp)}" (expected scalar, length, or angle)`,
    { parameterName, position },
  );
}

/** Validate a user parameter identifier name (syntax and reserved built-ins). */
export function validateParameterName(name: string): void {
  if (typeof name !== 'string' || !PARAMETER_NAME_PATTERN.test(name)) {
    throw new ParameterError(
      'INVALID_NAME',
      `Invalid parameter name "${String(name)}": must match /^[A-Za-z_][A-Za-z0-9_]*$/`,
      { parameterName: typeof name === 'string' ? name : undefined },
    );
  }
  if (Object.prototype.hasOwnProperty.call(BUILTIN_CONSTANTS, name)) {
    throw new ParameterError(
      'INVALID_NAME',
      `Parameter name "${name}" conflicts with built-in constant "${name}"`,
      { parameterName: name },
    );
  }
  if (BUILTIN_FUNCTION_NAMES.has(name)) {
    throw new ParameterError(
      'INVALID_NAME',
      `Parameter name "${name}" conflicts with built-in function "${name}"`,
      { parameterName: name },
    );
  }
}

/** Validate and clone a UserParameterSpec without mutating caller inputs. */
export function normalizeUserParameterSpec(spec: UserParameterSpec): UserParameterSpec {
  validateParameterName(spec.name);
  if (typeof spec.expression !== 'string' || spec.expression.trim().length === 0) {
    throw new ParameterError(
      'INVALID_SYNTAX',
      `Parameter "${spec.name}" expression must be a non-empty string`,
      { parameterName: spec.name, position: 0 },
    );
  }
  let unit: ParameterUnit | undefined;
  if (spec.unit !== undefined) {
    if (typeof spec.unit !== 'string' || !isParameterUnit(spec.unit)) {
      throw new ParameterError(
        'UNIT_MISMATCH',
        `Parameter "${spec.name}" has unsupported unit "${String(spec.unit)}"`,
        { parameterName: spec.name },
      );
    }
    unit = spec.unit;
  }
  const comment = spec.comment !== undefined ? spec.comment.trim() : undefined;
  return {
    name: spec.name,
    expression: spec.expression.trim(),
    ...(unit !== undefined ? { unit } : {}),
    ...(comment !== undefined && comment.length > 0 ? { comment } : {}),
  };
}

/** Validate and clone a FeatureParameterBinding without mutating caller inputs. */
export function normalizeFeatureParameterBinding(
  binding: FeatureParameterBinding,
): FeatureParameterBinding {
  if (typeof binding.featureId !== 'string' || binding.featureId.trim().length === 0) {
    throw new ParameterError(
      'INVALID_BINDING_TARGET',
      'Feature parameter binding requires a non-empty featureId',
    );
  }
  if (typeof binding.targetPath !== 'string' || binding.targetPath.trim().length === 0) {
    throw new ParameterError(
      'INVALID_BINDING_TARGET',
      `Feature parameter binding on "${binding.featureId}" requires a non-empty targetPath`,
    );
  }
  if (typeof binding.expression !== 'string' || binding.expression.trim().length === 0) {
    throw new ParameterError(
      'INVALID_SYNTAX',
      `Feature parameter binding "${binding.featureId}.${binding.targetPath}" requires a non-empty expression`,
      { position: 0 },
    );
  }
  return {
    featureId: binding.featureId.trim(),
    targetPath: binding.targetPath.trim(),
    expression: binding.expression.trim(),
  };
}

function evaluateBinaryNode(
  node: Extract<ExpressionAstNode, { readonly kind: 'binary' }>,
  left: DimensionalValue,
  right: DimensionalValue,
  parameterName?: string,
): DimensionalValue {
  switch (node.operator) {
    case '+':
    case '-': {
      if (left.lengthExp !== right.lengthExp || left.angleExp !== right.angleExp) {
        throw new ParameterError(
          'UNIT_MISMATCH',
          `Cannot apply "${node.operator}" between "${formatExponents(left.lengthExp, left.angleExp)}" and "${formatExponents(right.lengthExp, right.angleExp)}"`,
          { parameterName, position: node.position },
        );
      }
      const raw = node.operator === '+' ? left.value + right.value : left.value - right.value;
      return {
        value: assertFiniteResult(
          raw,
          `Operator "${node.operator}"`,
          parameterName,
          node.position,
        ),
        lengthExp: left.lengthExp,
        angleExp: left.angleExp,
      };
    }

    case '*': {
      return {
        value: assertFiniteResult(
          left.value * right.value,
          'Operator "*"',
          parameterName,
          node.position,
        ),
        lengthExp: left.lengthExp + right.lengthExp,
        angleExp: left.angleExp + right.angleExp,
      };
    }

    case '/': {
      if (right.value === 0) {
        throw new ParameterError(
          'DIVIDE_BY_ZERO',
          `Division by zero at position ${String(node.position)}`,
          { parameterName, position: node.position },
        );
      }
      return {
        value: assertFiniteResult(
          left.value / right.value,
          'Operator "/"',
          parameterName,
          node.position,
        ),
        lengthExp: left.lengthExp - right.lengthExp,
        angleExp: left.angleExp - right.angleExp,
      };
    }

    case '^': {
      if (right.lengthExp !== 0 || right.angleExp !== 0) {
        throw new ParameterError(
          'UNIT_MISMATCH',
          `Exponent must be dimensionless scalar, received "${formatExponents(right.lengthExp, right.angleExp)}"`,
          { parameterName, position: node.position },
        );
      }
      let nextLengthExp = 0;
      let nextAngleExp = 0;
      if (left.lengthExp !== 0 || left.angleExp !== 0) {
        if (!Number.isInteger(right.value)) {
          throw new ParameterError(
            'UNIT_MISMATCH',
            `Dimensional base "${formatExponents(left.lengthExp, left.angleExp)}" requires an integer exponent, received ${String(right.value)}`,
            { parameterName, position: node.position },
          );
        }
        nextLengthExp = left.lengthExp * right.value;
        nextAngleExp = left.angleExp * right.value;
      }
      if (left.value === 0 && right.value < 0) {
        throw new ParameterError(
          'DIVIDE_BY_ZERO',
          `Zero raised to negative power (${String(right.value)}) at position ${String(node.position)}`,
          { parameterName, position: node.position },
        );
      }
      return {
        value: assertFiniteResult(
          Math.pow(left.value, right.value),
          'Operator "^"',
          parameterName,
          node.position,
        ),
        lengthExp: nextLengthExp,
        angleExp: nextAngleExp,
      };
    }
  }
}

function evaluateAstNode(
  node: ExpressionAstNode,
  scope: Readonly<Record<string, EvaluatedParameter>>,
  parameterName?: string,
): DimensionalValue {
  switch (node.kind) {
    case 'number': {
      if (node.unit !== undefined) {
        const def = PARAMETER_UNIT_DEFINITIONS[node.unit];
        const exps = dimensionToExponents(def.dimension);
        return {
          value: assertFiniteResult(
            node.value * def.toCanonicalScale,
            `Unit conversion "${String(node.value)} ${node.unit}"`,
            parameterName,
            node.position,
          ),
          lengthExp: exps.lengthExp,
          angleExp: exps.angleExp,
        };
      }
      return {
        value: normalizeZero(node.value),
        lengthExp: 0,
        angleExp: 0,
      };
    }

    case 'identifier': {
      if (Object.prototype.hasOwnProperty.call(BUILTIN_CONSTANTS, node.name)) {
        return {
          value: BUILTIN_CONSTANTS[node.name]!,
          lengthExp: 0,
          angleExp: 0,
        };
      }
      const entry = Object.prototype.hasOwnProperty.call(scope, node.name)
        ? scope[node.name]
        : undefined;
      if (entry === undefined) {
        throw new ParameterError(
          'UNKNOWN_PARAMETER',
          `Unknown parameter "${node.name}" at position ${String(node.position)}`,
          { parameterName: parameterName ?? node.name, position: node.position },
        );
      }
      const exps = dimensionToExponents(entry.dimension);
      return {
        value: entry.value,
        lengthExp: exps.lengthExp,
        angleExp: exps.angleExp,
      };
    }

    case 'unitCast': {
      const inner = evaluateAstNode(node.operand, scope, parameterName);
      if (inner.lengthExp !== 0 || inner.angleExp !== 0) {
        throw new ParameterError(
          'UNIT_MISMATCH',
          `Cannot apply unit suffix "${node.unit}" to non-scalar dimension "${formatExponents(inner.lengthExp, inner.angleExp)}"`,
          { parameterName, position: node.position },
        );
      }
      const def = PARAMETER_UNIT_DEFINITIONS[node.unit];
      const exps = dimensionToExponents(def.dimension);
      return {
        value: assertFiniteResult(
          inner.value * def.toCanonicalScale,
          `Unit suffix "${node.unit}"`,
          parameterName,
          node.position,
        ),
        lengthExp: exps.lengthExp,
        angleExp: exps.angleExp,
      };
    }

    case 'unary': {
      const operand = evaluateAstNode(node.operand, scope, parameterName);
      const value = node.operator === '-' ? normalizeZero(-operand.value) : operand.value;
      return {
        value,
        lengthExp: operand.lengthExp,
        angleExp: operand.angleExp,
      };
    }

    case 'binary': {
      const left = evaluateAstNode(node.left, scope, parameterName);
      const right = evaluateAstNode(node.right, scope, parameterName);
      return evaluateBinaryNode(node, left, right, parameterName);
    }

    case 'call': {
      const evaluatedArgs = node.args.map((arg) => evaluateAstNode(arg, scope, parameterName));

      switch (node.callee) {
        case 'abs': {
          const a = evaluatedArgs[0]!;
          return {
            value: normalizeZero(Math.abs(a.value)),
            lengthExp: a.lengthExp,
            angleExp: a.angleExp,
          };
        }
        case 'floor': {
          const a = evaluatedArgs[0]!;
          return {
            value: normalizeZero(Math.floor(a.value)),
            lengthExp: a.lengthExp,
            angleExp: a.angleExp,
          };
        }
        case 'ceil': {
          const a = evaluatedArgs[0]!;
          return {
            value: normalizeZero(Math.ceil(a.value)),
            lengthExp: a.lengthExp,
            angleExp: a.angleExp,
          };
        }
        case 'round': {
          const a = evaluatedArgs[0]!;
          return {
            value: normalizeZero(Math.round(a.value)),
            lengthExp: a.lengthExp,
            angleExp: a.angleExp,
          };
        }
        case 'min':
        case 'max': {
          const first = evaluatedArgs[0]!;
          for (let i = 1; i < evaluatedArgs.length; i++) {
            const arg = evaluatedArgs[i]!;
            if (arg.lengthExp !== first.lengthExp || arg.angleExp !== first.angleExp) {
              throw new ParameterError(
                'UNIT_MISMATCH',
                `Function "${node.callee}" arguments must share the same dimension ("${formatExponents(first.lengthExp, first.angleExp)}" vs "${formatExponents(arg.lengthExp, arg.angleExp)}")`,
                { parameterName, position: node.position },
              );
            }
          }
          let best = first.value;
          for (let i = 1; i < evaluatedArgs.length; i++) {
            const val = evaluatedArgs[i]!.value;
            best = node.callee === 'min' ? Math.min(best, val) : Math.max(best, val);
          }
          return {
            value: normalizeZero(best),
            lengthExp: first.lengthExp,
            angleExp: first.angleExp,
          };
        }
        case 'sqrt': {
          const a = evaluatedArgs[0]!;
          if (a.lengthExp % 2 !== 0 || a.angleExp % 2 !== 0) {
            throw new ParameterError(
              'UNIT_MISMATCH',
              `Function "sqrt" requires even dimensional exponents, received "${formatExponents(a.lengthExp, a.angleExp)}"`,
              { parameterName, position: node.position },
            );
          }
          if (a.value < 0) {
            throw new ParameterError(
              'NON_FINITE_RESULT',
              `Function "sqrt" received negative input (${String(a.value)})`,
              { parameterName, position: node.position },
            );
          }
          return {
            value: assertFiniteResult(Math.sqrt(a.value), 'Function "sqrt"', parameterName, node.position),
            lengthExp: a.lengthExp / 2,
            angleExp: a.angleExp / 2,
          };
        }
        case 'sin':
        case 'cos':
        case 'tan': {
          const a = evaluatedArgs[0]!;
          if (a.lengthExp !== 0 || (a.angleExp !== 0 && a.angleExp !== 1)) {
            throw new ParameterError(
              'UNIT_MISMATCH',
              `Function "${node.callee}" requires angle or scalar input, received "${formatExponents(a.lengthExp, a.angleExp)}"`,
              { parameterName, position: node.position },
            );
          }
          const raw =
            node.callee === 'sin'
              ? Math.sin(a.value)
              : node.callee === 'cos'
                ? Math.cos(a.value)
                : Math.tan(a.value);
          return {
            value: assertFiniteResult(raw, `Function "${node.callee}"`, parameterName, node.position),
            lengthExp: 0,
            angleExp: 0,
          };
        }
        case 'asin':
        case 'acos':
        case 'atan': {
          const a = evaluatedArgs[0]!;
          if (a.lengthExp !== 0 || a.angleExp !== 0) {
            throw new ParameterError(
              'UNIT_MISMATCH',
              `Function "${node.callee}" requires scalar input, received "${formatExponents(a.lengthExp, a.angleExp)}"`,
              { parameterName, position: node.position },
            );
          }
          if ((node.callee === 'asin' || node.callee === 'acos') && (a.value < -1 || a.value > 1)) {
            throw new ParameterError(
              'NON_FINITE_RESULT',
              `Function "${node.callee}" input (${String(a.value)}) is outside [-1, 1]`,
              { parameterName, position: node.position },
            );
          }
          const raw =
            node.callee === 'asin'
              ? Math.asin(a.value)
              : node.callee === 'acos'
                ? Math.acos(a.value)
                : Math.atan(a.value);
          return {
            value: assertFiniteResult(raw, `Function "${node.callee}"`, parameterName, node.position),
            lengthExp: 0,
            angleExp: 1,
          };
        }
        case 'atan2': {
          const y = evaluatedArgs[0]!;
          const x = evaluatedArgs[1]!;
          if (y.lengthExp !== x.lengthExp || y.angleExp !== x.angleExp) {
            throw new ParameterError(
              'UNIT_MISMATCH',
              `Function "atan2" arguments must share the same dimension ("${formatExponents(y.lengthExp, y.angleExp)}" vs "${formatExponents(x.lengthExp, x.angleExp)}")`,
              { parameterName, position: node.position },
            );
          }
          return {
            value: assertFiniteResult(
              Math.atan2(y.value, x.value),
              'Function "atan2"',
              parameterName,
              node.position,
            ),
            lengthExp: 0,
            angleExp: 1,
          };
        }
        default:
          throw new ParameterError(
            'INVALID_SYNTAX',
            `Unsupported function "${node.callee}"`,
            { parameterName, position: node.position },
          );
      }
    }
  }
}

/**
 * Evaluate a single expression string against an already-evaluated parameter scope,
 * returning its canonical kernel value, dimensional kind, and static dependencies.
 */
export function evaluateParameterExpression(
  expression: string,
  scope: Readonly<Record<string, EvaluatedParameter>> = {},
  contextName?: string,
): EvaluatedExpressionResult {
  const ast = parseParameterExpression(expression, contextName);
  const dependencies = extractAstDependencies(ast);
  const raw = evaluateAstNode(ast, scope, contextName);
  const dimension = exponentsToDimensionKind(raw.lengthExp, raw.angleExp, contextName, 0);
  return {
    value: raw.value,
    dimension,
    dependencies,
  };
}

/**
 * Statically parse, validate, structurally detect reference cycles, topologically sort,
 * and deterministically evaluate a table of user parameters.
 */
export function evaluateParameterTable(
  parameters: readonly UserParameterSpec[],
): ParameterTableEvaluation {
  const normalizedSpecs: UserParameterSpec[] = [];
  const specMap = new Map<string, UserParameterSpec>();
  const astMap = new Map<string, ExpressionAstNode>();
  const depMap = new Map<string, readonly string[]>();

  // 1. Validate names, duplicates, and expression syntax.
  for (const rawSpec of parameters) {
    const spec = normalizeUserParameterSpec(rawSpec);
    if (specMap.has(spec.name)) {
      throw new ParameterError(
        'DUPLICATE_NAME',
        `Duplicate parameter name "${spec.name}"`,
        { parameterName: spec.name },
      );
    }
    const ast = parseParameterExpression(spec.expression, spec.name);
    const deps = extractAstDependencies(ast);

    normalizedSpecs.push(spec);
    specMap.set(spec.name, spec);
    astMap.set(spec.name, ast);
    depMap.set(spec.name, deps);
  }

  // 2. Verify all static identifier references exist before cycle / numeric evaluation.
  for (const spec of normalizedSpecs) {
    const deps = depMap.get(spec.name)!;
    for (const dep of deps) {
      if (!specMap.has(dep)) {
        throw new ParameterError(
          'UNKNOWN_PARAMETER',
          `Parameter "${spec.name}" references unknown parameter "${dep}"`,
          { parameterName: spec.name },
        );
      }
    }
  }

  // 3. Structural DFS cycle detection + deterministic topological ordering.
  // State: 0 = unvisited, 1 = visiting (on active DFS stack), 2 = visited.
  const visitState = new Map<string, 0 | 1 | 2>();
  const stack: string[] = [];
  const evaluationOrder: string[] = [];

  const dfs = (name: string): void => {
    visitState.set(name, 1);
    stack.push(name);

    const deps = depMap.get(name)!;
    for (const dep of deps) {
      const state = visitState.get(dep) ?? 0;
      if (state === 1) {
        const cycleStart = stack.indexOf(dep);
        const cyclePath = [...stack.slice(cycleStart), dep];
        throw new ParameterError(
          'CYCLIC_REFERENCE',
          `Cyclic parameter reference detected: ${cyclePath.join(' -> ')}`,
          { parameterName: name, cyclePath },
        );
      }
      if (state === 0) {
        dfs(dep);
      }
    }

    stack.pop();
    visitState.set(name, 2);
    evaluationOrder.push(name);
  };

  for (const spec of normalizedSpecs) {
    if ((visitState.get(spec.name) ?? 0) === 0) {
      dfs(spec.name);
    }
  }

  // 4. Evaluate parameters in strict topological dependency order.
  const values: Record<string, EvaluatedParameter> = {};

  for (const name of evaluationOrder) {
    const spec = specMap.get(name)!;
    const ast = astMap.get(name)!;
    const deps = depMap.get(name)!;
    const raw = evaluateAstNode(ast, values, spec.name);
    let dimension = exponentsToDimensionKind(raw.lengthExp, raw.angleExp, spec.name, 0);
    let value = raw.value;

    if (spec.unit !== undefined) {
      const unitDef = PARAMETER_UNIT_DEFINITIONS[spec.unit];
      if (dimension === 'scalar' && unitDef.dimension !== 'scalar') {
        value = assertFiniteResult(
          value * unitDef.toCanonicalScale,
          `Parameter "${spec.name}" unit "${spec.unit}"`,
          spec.name,
        );
        dimension = unitDef.dimension;
      } else if (dimension !== unitDef.dimension) {
        throw new ParameterError(
          'UNIT_MISMATCH',
          `Parameter "${spec.name}" declared unit "${spec.unit}" (${unitDef.dimension}) does not match expression dimension (${dimension})`,
          { parameterName: spec.name },
        );
      }
    }

    values[name] = {
      name: spec.name,
      expression: spec.expression,
      value,
      dimension,
      ...(spec.unit !== undefined ? { unit: spec.unit } : {}),
      dependencies: deps,
      ...(spec.comment !== undefined ? { comment: spec.comment } : {}),
    };
  }

  return {
    values,
    evaluationOrder,
  };
}
