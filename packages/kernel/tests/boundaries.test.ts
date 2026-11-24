import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(THIS_DIR, '../../..');

function collectTsFiles(dir: string): string[] {
  if (!existsSync(dir)) {
    return [];
  }
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      results.push(...collectTsFiles(fullPath));
    } else if (entry.endsWith('.ts') || entry.endsWith('.tsx')) {
      results.push(fullPath);
    }
  }
  return results;
}

describe('SJ Cad architectural boundaries', () => {
  it('forbids direct occt-wasm dependency in packages/app/package.json', () => {
    const appPkgPath = join(REPO_ROOT, 'packages/app/package.json');
    const appPkg = JSON.parse(readFileSync(appPkgPath, 'utf8')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };

    expect(appPkg.dependencies?.['occt-wasm']).toBeUndefined();
    expect(appPkg.devDependencies?.['occt-wasm']).toBeUndefined();
    expect(appPkg.dependencies?.['@sjcad/kernel']).toBeDefined();
  });

  it('isolates occt-wasm imports strictly to packages/kernel/src/adapter/occt-wasm-kernel.ts', () => {
    const sourceFiles = [
      ...collectTsFiles(join(REPO_ROOT, 'packages/kernel/src')),
      ...collectTsFiles(join(REPO_ROOT, 'packages/app/src')),
    ];

    const occtImporters: string[] = [];
    for (const filePath of sourceFiles) {
      const content = readFileSync(filePath, 'utf8');
      if (/\bfrom\s+['"]occt-wasm(?:\/[^'"]*)?['"]|import\s*\(\s*['"]occt-wasm/.test(content)) {
        occtImporters.push(relative(REPO_ROOT, filePath).replaceAll('\\', '/'));
      }
    }

    expect(occtImporters).toEqual(['packages/kernel/src/adapter/occt-wasm-kernel.ts']);
  });

  it('forbids Three.js, DOM/WebGL, and browser storage imports inside packages/kernel/src', () => {
    const kernelFiles = collectTsFiles(join(REPO_ROOT, 'packages/kernel/src'));
    const offenders: string[] = [];

    for (const filePath of kernelFiles) {
      const content = readFileSync(filePath, 'utf8');
      if (
        /\bfrom\s+['"]three(?:\/[^'"]*)?['"]|\b(?:window|document)\.[A-Za-z_$]|\bHTMLElement\b|\bHTMLCanvasElement\b|\bWebGL2?RenderingContext\b|\blocalStorage\b|\bsessionStorage\b|\bindexedDB\b/.test(
          content,
        )
      ) {
        offenders.push(relative(REPO_ROOT, filePath).replaceAll('\\', '/'));
      }
    }

    expect(offenders).toEqual([]);
  });
});
