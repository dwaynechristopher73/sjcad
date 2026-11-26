import {
  BUILTIN_CONSTANTS,
  BUILTIN_FUNCTION_NAMES,
  isParameterUnitSuffix,
  ParameterError,
  type ParameterUnitSuffix,
} from './parameter-types.js';

/** Recursive-descent AST nodes for pure-TS parameter expressions (zero eval / new Function). */
export type ExpressionAstNode =
  | {
      readonly kind: 'number';
      readonly value: number;
      readonly unit?: ParameterUnitSuffix | undefined;
      readonly position: number;
    }
  | {
      readonly kind: 'identifier';
      readonly name: string;
      readonly position: number;
    }
  | {
      readonly kind: 'unary';
      readonly operator: '+' | '-';
      readonly operand: ExpressionAstNode;
      readonly position: number;
    }
  | {
      readonly kind: 'binary';
      readonly operator: '+' | '-' | '*' | '/' | '^';
      readonly left: ExpressionAstNode;
      readonly right: ExpressionAstNode;
      readonly position: number;
    }
  | {
      readonly kind: 'call';
      readonly callee: string;
      readonly args: readonly ExpressionAstNode[];
      readonly position: number;
    }
  | {
      readonly kind: 'unitCast';
      readonly operand: ExpressionAstNode;
      readonly unit: ParameterUnitSuffix;
      readonly position: number;
    };

type TokenKind =
  | 'number'
  | 'identifier'
  | 'plus'
  | 'minus'
  | 'star'
  | 'slash'
  | 'caret'
  | 'lparen'
  | 'rparen'
  | 'comma'
  | 'eof';

interface Token {
  readonly kind: TokenKind;
  readonly text: string;
  readonly value?: number | undefined;
  readonly position: number;
}

const MAX_EXPRESSION_LENGTH = 4096;
const MAX_PARSE_DEPTH = 128;

function isAsciiDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9';
}

function isIdentStart(ch: string): boolean {
  return (ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch === '_';
}

function isIdentContinue(ch: string): boolean {
  return isIdentStart(ch) || isAsciiDigit(ch);
}

function isWhitespace(ch: string): boolean {
  return ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r';
}

function tokenize(source: string, parameterName?: string): readonly Token[] {
  if (typeof source !== 'string') {
    throw new ParameterError('INVALID_SYNTAX', 'Parameter expression must be a string', {
      parameterName,
      position: 0,
    });
  }
  if (source.length > MAX_EXPRESSION_LENGTH) {
    throw new ParameterError(
      'INVALID_SYNTAX',
      `Expression exceeds maximum allowed length of ${String(MAX_EXPRESSION_LENGTH)} characters`,
      { parameterName, position: MAX_EXPRESSION_LENGTH },
    );
  }

  const tokens: Token[] = [];
  let i = 0;
  const n = source.length;

  while (i < n) {
    const ch = source[i]!;
    if (isWhitespace(ch)) {
      i += 1;
      continue;
    }

    const start = i;

    if (isAsciiDigit(ch) || (ch === '.' && i + 1 < n && isAsciiDigit(source[i + 1]!))) {
      let sawDot = false;
      while (i < n) {
        const cur = source[i]!;
        if (isAsciiDigit(cur)) {
          i += 1;
        } else if (cur === '.' && !sawDot) {
          sawDot = true;
          i += 1;
        } else {
          break;
        }
      }

      // Optional scientific exponent ONLY when genuinely followed by [+-]?digits
      // so `10e` does not silently consume an identifier suffix, while `1e-4` parses as a number.
      if (i < n && (source[i] === 'e' || source[i] === 'E')) {
        let expIdx = i + 1;
        if (expIdx < n && (source[expIdx] === '+' || source[expIdx] === '-')) {
          expIdx += 1;
        }
        if (expIdx < n && isAsciiDigit(source[expIdx]!)) {
          i = expIdx;
          while (i < n && isAsciiDigit(source[i]!)) {
            i += 1;
          }
        }
      }

      const raw = source.slice(start, i);
      const parsed = Number(raw);
      if (!Number.isFinite(parsed)) {
        throw new ParameterError(
          'NON_FINITE_RESULT',
          `Numeric literal "${raw}" is not a finite IEEE-754 number`,
          { parameterName, position: start },
        );
      }
      tokens.push({ kind: 'number', text: raw, value: parsed, position: start });
      continue;
    }

    if (isIdentStart(ch)) {
      i += 1;
      while (i < n && isIdentContinue(source[i]!)) {
        i += 1;
      }
      tokens.push({ kind: 'identifier', text: source.slice(start, i), position: start });
      continue;
    }

    switch (ch) {
      case '+':
        tokens.push({ kind: 'plus', text: '+', position: start });
        i += 1;
        continue;
      case '-':
        tokens.push({ kind: 'minus', text: '-', position: start });
        i += 1;
        continue;
      case '*':
        tokens.push({ kind: 'star', text: '*', position: start });
        i += 1;
        continue;
      case '/':
        tokens.push({ kind: 'slash', text: '/', position: start });
        i += 1;
        continue;
      case '^':
        tokens.push({ kind: 'caret', text: '^', position: start });
        i += 1;
        continue;
      case '(':
        tokens.push({ kind: 'lparen', text: '(', position: start });
        i += 1;
        continue;
      case ')':
        tokens.push({ kind: 'rparen', text: ')', position: start });
        i += 1;
        continue;
      case ',':
        tokens.push({ kind: 'comma', text: ',', position: start });
        i += 1;
        continue;
      default:
        throw new ParameterError(
          'INVALID_SYNTAX',
          `Unexpected character "${ch}" at position ${String(start)}`,
          { parameterName, position: start },
        );
    }
  }

  tokens.push({ kind: 'eof', text: '', position: n });
  return tokens;
}

class RecursiveDescentParser {
  readonly #tokens: readonly Token[];
  readonly #parameterName: string | undefined;
  #cursor = 0;
  #depth = 0;

  constructor(tokens: readonly Token[], parameterName?: string) {
    this.#tokens = tokens;
    this.#parameterName = parameterName;
  }

  #peek(offset = 0): Token {
    const idx = Math.min(this.#cursor + offset, this.#tokens.length - 1);
    return this.#tokens[idx]!;
  }

  #advance(): Token {
    const tok = this.#peek();
    if (this.#cursor < this.#tokens.length - 1) {
      this.#cursor += 1;
    }
    return tok;
  }

  #enterDepth(position: number): void {
    this.#depth += 1;
    if (this.#depth > MAX_PARSE_DEPTH) {
      throw new ParameterError(
        'INVALID_SYNTAX',
        `Expression nesting exceeds maximum depth of ${String(MAX_PARSE_DEPTH)}`,
        { parameterName: this.#parameterName, position },
      );
    }
  }

  #leaveDepth(): void {
    this.#depth -= 1;
  }

  parse(): ExpressionAstNode {
    if (this.#peek().kind === 'eof') {
      throw new ParameterError('INVALID_SYNTAX', 'Expression cannot be empty', {
        parameterName: this.#parameterName,
        position: 0,
      });
    }
    const expr = this.#parseAdditive();
    const trailing = this.#peek();
    if (trailing.kind !== 'eof') {
      throw new ParameterError(
        'INVALID_SYNTAX',
        `Unexpected token "${trailing.text}" at position ${String(trailing.position)}`,
        { parameterName: this.#parameterName, position: trailing.position },
      );
    }
    return expr;
  }

  #parseAdditive(): ExpressionAstNode {
    let left = this.#parseMultiplicative();
    while (true) {
      const tok = this.#peek();
      if (tok.kind === 'plus' || tok.kind === 'minus') {
        this.#advance();
        const right = this.#parseMultiplicative();
        left = {
          kind: 'binary',
          operator: tok.kind === 'plus' ? '+' : '-',
          left,
          right,
          position: tok.position,
        };
      } else {
        break;
      }
    }
    return left;
  }

  #parseMultiplicative(): ExpressionAstNode {
    let left = this.#parseUnary();
    while (true) {
      const tok = this.#peek();
      if (tok.kind === 'star' || tok.kind === 'slash') {
        this.#advance();
        const right = this.#parseUnary();
        left = {
          kind: 'binary',
          operator: tok.kind === 'star' ? '*' : '/',
          left,
          right,
          position: tok.position,
        };
      } else {
        break;
      }
    }
    return left;
  }

  #parseUnary(): ExpressionAstNode {
    const tok = this.#peek();
    if (tok.kind === 'plus' || tok.kind === 'minus') {
      this.#enterDepth(tok.position);
      try {
        this.#advance();
        const operand = this.#parseUnary();
        return {
          kind: 'unary',
          operator: tok.kind === 'plus' ? '+' : '-',
          operand,
          position: tok.position,
        };
      } finally {
        this.#leaveDepth();
      }
    }
    return this.#parsePower();
  }

  #parsePower(): ExpressionAstNode {
    const base = this.#parsePrimary();
    const tok = this.#peek();
    if (tok.kind === 'caret') {
      this.#enterDepth(tok.position);
      try {
        this.#advance();
        // Right-associative: 2^3^2 === 2^(3^2) and 2^-3 === 2^(-3)
        const exponent = this.#parseUnary();
        return {
          kind: 'binary',
          operator: '^',
          left: base,
          right: exponent,
          position: tok.position,
        };
      } finally {
        this.#leaveDepth();
      }
    }
    return base;
  }

  #parsePrimary(): ExpressionAstNode {
    const tok = this.#peek();

    if (tok.kind === 'number') {
      this.#advance();
      const next = this.#peek();
      let unit: ParameterUnitSuffix | undefined;
      if (next.kind === 'identifier' && isParameterUnitSuffix(next.text) && this.#peek(1).kind !== 'lparen') {
        this.#advance();
        unit = next.text;
      }
      return {
        kind: 'number',
        value: tok.value!,
        ...(unit !== undefined ? { unit } : {}),
        position: tok.position,
      };
    }

    if (tok.kind === 'identifier') {
      this.#advance();
      if (this.#peek().kind === 'lparen') {
        if (!BUILTIN_FUNCTION_NAMES.has(tok.text)) {
          throw new ParameterError(
            'INVALID_SYNTAX',
            `Unknown function "${tok.text}" at position ${String(tok.position)}`,
            { parameterName: this.#parameterName, position: tok.position },
          );
        }
        this.#enterDepth(tok.position);
        try {
          this.#advance(); // consume '('
          const args: ExpressionAstNode[] = [];
          if (this.#peek().kind !== 'rparen') {
            while (true) {
              args.push(this.#parseAdditive());
              if (this.#peek().kind === 'comma') {
                this.#advance();
                continue;
              }
              break;
            }
          }
          const closing = this.#peek();
          if (closing.kind !== 'rparen') {
            throw new ParameterError(
              'INVALID_SYNTAX',
              `Expected ")" after arguments to "${tok.text}" at position ${String(closing.position)}`,
              { parameterName: this.#parameterName, position: closing.position },
            );
          }
          this.#advance(); // consume ')'
          this.#validateFunctionArity(tok.text, args.length, tok.position);
          return {
            kind: 'call',
            callee: tok.text,
            args,
            position: tok.position,
          };
        } finally {
          this.#leaveDepth();
        }
      }

      if (BUILTIN_FUNCTION_NAMES.has(tok.text)) {
        throw new ParameterError(
          'INVALID_SYNTAX',
          `Built-in function "${tok.text}" must be called with parentheses at position ${String(tok.position)}`,
          { parameterName: this.#parameterName, position: tok.position },
        );
      }

      return {
        kind: 'identifier',
        name: tok.text,
        position: tok.position,
      };
    }

    if (tok.kind === 'lparen') {
      this.#enterDepth(tok.position);
      try {
        this.#advance(); // consume '('
        const inner = this.#parseAdditive();
        const closing = this.#peek();
        if (closing.kind !== 'rparen') {
          throw new ParameterError(
            'INVALID_SYNTAX',
            `Expected closing ")" at position ${String(closing.position)}`,
            { parameterName: this.#parameterName, position: closing.position },
          );
        }
        this.#advance(); // consume ')'

        // Allow optional postfix unit suffix on a parenthesized scalar expression: e.g. `(waist + 2) in`
        const afterParen = this.#peek();
        if (
          afterParen.kind === 'identifier' &&
          isParameterUnitSuffix(afterParen.text) &&
          this.#peek(1).kind !== 'lparen'
        ) {
          this.#advance();
          return {
            kind: 'unitCast',
            operand: inner,
            unit: afterParen.text,
            position: afterParen.position,
          };
        }
        return inner;
      } finally {
        this.#leaveDepth();
      }
    }

    throw new ParameterError(
      'INVALID_SYNTAX',
      `Unexpected token "${tok.text || '<end of expression>'}" at position ${String(tok.position)}`,
      { parameterName: this.#parameterName, position: tok.position },
    );
  }

  #validateFunctionArity(callee: string, argCount: number, position: number): void {
    if (callee === 'min' || callee === 'max') {
      if (argCount < 2) {
        throw new ParameterError(
          'INVALID_SYNTAX',
          `Function "${callee}" requires at least 2 arguments, received ${String(argCount)}`,
          { parameterName: this.#parameterName, position },
        );
      }
      return;
    }
    if (callee === 'atan2') {
      if (argCount !== 2) {
        throw new ParameterError(
          'INVALID_SYNTAX',
          `Function "atan2" requires exactly 2 arguments, received ${String(argCount)}`,
          { parameterName: this.#parameterName, position },
        );
      }
      return;
    }
    if (argCount !== 1) {
      throw new ParameterError(
        'INVALID_SYNTAX',
        `Function "${callee}" requires exactly 1 argument, received ${String(argCount)}`,
        { parameterName: this.#parameterName, position },
      );
    }
  }
}

/** Parse a mathematical parameter expression string into a validated immutable AST. */
export function parseParameterExpression(
  expression: string,
  parameterName?: string,
): ExpressionAstNode {
  const tokens = tokenize(expression, parameterName);
  const parser = new RecursiveDescentParser(tokens, parameterName);
  return parser.parse();
}

/**
 * Statically extract all referenced user parameter names from an expression AST
 * (excluding built-in constants `pi` and `e`), returned in deterministic first-seen order.
 */
export function extractAstDependencies(ast: ExpressionAstNode): readonly string[] {
  const deps: string[] = [];
  const seen = new Set<string>();

  const visit = (node: ExpressionAstNode): void => {
    switch (node.kind) {
      case 'number':
        return;
      case 'identifier':
        if (!Object.prototype.hasOwnProperty.call(BUILTIN_CONSTANTS, node.name) && !seen.has(node.name)) {
          seen.add(node.name);
          deps.push(node.name);
        }
        return;
      case 'unary':
      case 'unitCast':
        visit(node.operand);
        return;
      case 'binary':
        visit(node.left);
        visit(node.right);
        return;
      case 'call':
        for (const arg of node.args) {
          visit(arg);
        }
        return;
    }
  };

  visit(ast);
  return deps;
}

/** Parse and extract static user-parameter identifier dependencies from an expression string. */
export function extractExpressionDependencies(
  expression: string,
  parameterName?: string,
): readonly string[] {
  const ast = parseParameterExpression(expression, parameterName);
  return extractAstDependencies(ast);
}
