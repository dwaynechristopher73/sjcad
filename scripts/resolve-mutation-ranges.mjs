/**
 * Pure-Node symbolic `@<symbol>` mutation-range resolver for StrykerJS shard matrices
 * (`ADR 028` Stage 0A, `+0 B` `P-18`).
 *
 * Converts symbolic patterns like `src/document/document-session.ts:@#syncCache-@#releaseAllCachedShapes`
 * into exact StrykerJS `file:start-end` numeric line ranges anchored on the blank line immediately
 * preceding the declaration (or its contiguous attached JSDoc block), enforcing strict
 * blank-line + closing-brace (`/^ {0,2}\}$/`) declaration boundaries and preserving `999999` EOF sentinels.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

const RANGE_PATTERN_RE = /^([^:]+):([^:-]+)-([^:-]+)$/;
const POSITIVE_INT_RE = /^[1-9]\d*$/;
const SYMBOL_TOKEN_RE = /^@([#A-Za-z_$][A-Za-z0-9_$]*)$/;
const CLOSING_BRACE_RE = /^ {0,2}\}$/;

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildDeclarationRegexes(symbol) {
  const escaped = escapeRegExp(symbol);
  if (symbol.startsWith('#')) {
    return [
      new RegExp(`^ {2}(?:(?:static|readonly|async|get|set)\\s+)*${escaped}(?:\\s*(?:<[^>]*>)?\\s*\\(|\\s*[?:=])`),
    ];
  }
  return [
    new RegExp(
      `^(?:export\\s+)?(?:default\\s+)?(?:declare\\s+)?(?:abstract\\s+)?(?:async\\s+)?(?:function|class|interface|type|const|let|enum)\\s+${escaped}(?![A-Za-z0-9_$])`,
    ),
    new RegExp(
      `^ {2}(?:(?:public|private|protected|static|readonly|override|async|get|set)\\s+)*${escaped}\\s*(?:<[^>]*>)?\\s*\\(`,
    ),
  ];
}

/**
 * Locate the unique top-level or class-member declaration matching `symbol` in `lines`,
 * walk back over any contiguous immediately-attached JSDoc block, assert a valid
 * blank-line + closing-brace boundary, and return the 1-based line number of that blank line.
 */
function resolveSymbolBoundaryBlankLine(lines, symbol, relFile) {
  const regexes = buildDeclarationRegexes(symbol);
  const matches = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    if (regexes.some((re) => re.test(line))) {
      matches.push(i);
    }
  }

  if (matches.length === 0) {
    throw new Error(`Unknown mutation-range anchor "@${symbol}" in ${relFile}`);
  }
  if (matches.length > 1) {
    const lineNums = matches.map((idx) => idx + 1).join(', ');
    throw new Error(
      `Ambiguous mutation-range anchor "@${symbol}" in ${relFile}: matched lines ${lineNums}`,
    );
  }

  let idx = matches[0] - 1;

  // Walk back over an immediately-attached contiguous JSDoc block (`/** ... */`).
  if (idx >= 0) {
    const prevTrim = (lines[idx] ?? '').trim();
    if (/^\/\*\*.*\*\/$/.test(prevTrim)) {
      idx -= 1;
    } else if (/^\*\/$/.test(prevTrim) || (prevTrim.endsWith('*/') && !prevTrim.startsWith('//'))) {
      let j = idx;
      let foundStart = false;
      while (j >= 0) {
        const line = lines[j] ?? '';
        const t = line.trim();
        if (/^ {0,2}\/\*\*/.test(line)) {
          foundStart = true;
          idx = j - 1;
          break;
        }
        if (t !== '' && !t.startsWith('*')) {
          break;
        }
        j -= 1;
      }
      if (!foundStart) {
        throw new Error(
          `Malformed JSDoc block before mutation-range anchor "@${symbol}" in ${relFile}`,
        );
      }
    }
  }

  if (idx < 0) {
    throw new Error(
      `Mutation-range anchor "@${symbol}" in ${relFile} has no preceding blank-line boundary`,
    );
  }

  const blankLineText = lines[idx] ?? '';
  if (blankLineText.trim() !== '') {
    throw new Error(
      `Expected blank line at ${relFile}:${idx + 1} before mutation-range anchor "@${symbol}"`,
    );
  }

  let prevNonBlankIdx = idx - 1;
  while (prevNonBlankIdx >= 0 && (lines[prevNonBlankIdx] ?? '').trim() === '') {
    prevNonBlankIdx -= 1;
  }
  const prevNonBlankLine = prevNonBlankIdx >= 0 ? (lines[prevNonBlankIdx] ?? '') : '';
  if (!CLOSING_BRACE_RE.test(prevNonBlankLine)) {
    throw new Error(
      `Expected closing brace (/^ {0,2}\\}$/) before blank line ${relFile}:${idx + 1} for anchor "@${symbol}", found "${prevNonBlankLine}"`,
    );
  }

  return idx + 1;
}

/**
 * Resolve a single StrykerJS `mutate` pattern inside `pkgDir`.
 *
 * - Plain file paths / globs pass through unchanged.
 * - Numeric `file:start-end` patterns pass through unchanged.
 * - Symbolic `file:startSpec-endSpec` patterns with `@<symbol>` bounds resolve to numeric `file:start-end`.
 */
export function resolveShardMutatePattern(pkgDir, pattern) {
  const trimmed = pattern.trim();
  if (!trimmed.includes(':')) {
    return trimmed;
  }

  const match = RANGE_PATTERN_RE.exec(trimmed);
  if (match === null) {
    if (trimmed.includes('@')) {
      throw new Error(`Invalid symbolic mutation-range pattern: "${trimmed}"`);
    }
    return trimmed;
  }

  const [, relFile, startSpec, endSpec] = match;
  const startIsNum = POSITIVE_INT_RE.test(startSpec);
  const endIsNum = POSITIVE_INT_RE.test(endSpec);
  if (startIsNum && endIsNum) {
    return trimmed;
  }

  const startSymMatch = startIsNum ? null : SYMBOL_TOKEN_RE.exec(startSpec);
  const endSymMatch = endIsNum ? null : SYMBOL_TOKEN_RE.exec(endSpec);
  if ((!startIsNum && startSymMatch === null) || (!endIsNum && endSymMatch === null)) {
    throw new Error(`Invalid mutation-range boundary in "${trimmed}"`);
  }

  const absPath = path.resolve(pkgDir, relFile);
  const lines = readFileSync(absPath, 'utf8').split(/\r?\n/);

  const startLine = startIsNum
    ? Number(startSpec)
    : resolveSymbolBoundaryBlankLine(lines, startSymMatch[1], relFile) + 1;
  const endLine = endIsNum
    ? Number(endSpec)
    : resolveSymbolBoundaryBlankLine(lines, endSymMatch[1], relFile);

  if (startLine < 1 || endLine < startLine) {
    throw new Error(
      `Resolved invalid mutation range ${relFile}:${startLine}-${endLine} from "${trimmed}"`,
    );
  }

  return `${relFile}:${startLine}-${endLine}`;
}

/**
 * Resolve an array of StrykerJS `mutate` patterns inside `pkgDir`.
 */
export function resolveShardMutatePatterns(pkgDir, patterns) {
  return patterns.map((pattern) => resolveShardMutatePattern(pkgDir, pattern));
}
