import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(THIS_DIR, '../../..');

const DOMAIN_PACKAGES = [
  'packages/interchange',
  'packages/leather',
  'packages/horology',
  'packages/assembly',
  'packages/cam',
] as const;

const HEADLESS_PACKAGES = ['packages/kernel', ...DOMAIN_PACKAGES] as const;

interface PackageJsonManifest {
  readonly name?: string;
  readonly dependencies?: Record<string, string>;
  readonly devDependencies?: Record<string, string>;
  readonly peerDependencies?: Record<string, string>;
  readonly optionalDependencies?: Record<string, string>;
}

function readPackageJson(pkgDir: string): PackageJsonManifest {
  const pkgPath = join(REPO_ROOT, pkgDir, 'package.json');
  return JSON.parse(readFileSync(pkgPath, 'utf8')) as PackageJsonManifest;
}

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

function toRepoRelative(filePath: string): string {
  return relative(REPO_ROOT, filePath).replaceAll('\\', '/');
}

describe('SJ Cad architectural boundaries', () => {
  it('verifies all headless domain packages exist with TypeScript source entrypoints', () => {
    for (const pkgDir of DOMAIN_PACKAGES) {
      expect(existsSync(join(REPO_ROOT, pkgDir, 'package.json'))).toBe(true);
      const srcFiles = collectTsFiles(join(REPO_ROOT, pkgDir, 'src'));
      expect(srcFiles.length).toBeGreaterThan(0);
    }
  });

  it('forbids direct occt-wasm dependency in packages/app and all domain packages', () => {
    const nonKernelPackages = ['packages/app', ...DOMAIN_PACKAGES] as const;

    for (const pkgDir of nonKernelPackages) {
      const pkg = readPackageJson(pkgDir);
      expect(pkg.dependencies?.['occt-wasm'], `${pkgDir} dependencies`).toBeUndefined();
      expect(pkg.devDependencies?.['occt-wasm'], `${pkgDir} devDependencies`).toBeUndefined();
      expect(pkg.peerDependencies?.['occt-wasm'], `${pkgDir} peerDependencies`).toBeUndefined();
      expect(
        pkg.optionalDependencies?.['occt-wasm'],
        `${pkgDir} optionalDependencies`,
      ).toBeUndefined();
      expect(pkg.dependencies?.['@sjcad/kernel'], `${pkgDir} -> @sjcad/kernel`).toBeDefined();
    }
  });

  it('isolates occt-wasm imports strictly to packages/kernel/src/adapter/occt-wasm-kernel.ts', () => {
    const sourceFiles = [
      ...HEADLESS_PACKAGES.flatMap((pkgDir) => collectTsFiles(join(REPO_ROOT, pkgDir, 'src'))),
      ...collectTsFiles(join(REPO_ROOT, 'packages/app/src')),
    ];

    const occtImporters: string[] = [];
    for (const filePath of sourceFiles) {
      const content = readFileSync(filePath, 'utf8');
      if (/\bfrom\s+['"]occt-wasm(?:\/[^'"]*)?['"]|import\s*\(\s*['"]occt-wasm/.test(content)) {
        occtImporters.push(toRepoRelative(filePath));
      }
    }

    expect(occtImporters).toEqual(['packages/kernel/src/adapter/occt-wasm-kernel.ts']);
  });

  it('forbids Three.js, DOM/WebGL, and browser storage references across all headless packages', () => {
    const headlessFiles = HEADLESS_PACKAGES.flatMap((pkgDir) =>
      collectTsFiles(join(REPO_ROOT, pkgDir, 'src')),
    );
    const offenders: string[] = [];

    const forbiddenPattern =
      /\bfrom\s+['"]three(?:\/[^'"]*)?['"]|import\s*\(\s*['"]three(?:\/[^'"]*)?['"]|\b(?:window|document)\.[A-Za-z_$]|\bHTMLElement\b|\bHTMLCanvasElement\b|\bWebGL(?:2?[A-Z][A-Za-z0-9_]*)\b|\blocalStorage\b|\bsessionStorage\b|\bindexedDB\b/;

    for (const filePath of headlessFiles) {
      const content = readFileSync(filePath, 'utf8');
      if (forbiddenPattern.test(content)) {
        offenders.push(toRepoRelative(filePath));
      }
    }

    expect(offenders).toEqual([]);
  });

  it('forbids imports from @sjcad/app or packages/app across all headless packages', () => {
    const headlessFiles = HEADLESS_PACKAGES.flatMap((pkgDir) =>
      collectTsFiles(join(REPO_ROOT, pkgDir, 'src')),
    );
    const offenders: string[] = [];

    const appImportPattern =
      /(?:\bfrom\s+|import\s*\(\s*)['"](?:@sjcad\/app(?:\/[^'"]*)?|[^'"]*(?:packages\/app|\.\.\/app(?:\/|$))[^'"]*)['"]/;

    for (const filePath of headlessFiles) {
      const content = readFileSync(filePath, 'utf8');
      if (appImportPattern.test(content)) {
        offenders.push(toRepoRelative(filePath));
      }
    }

    expect(offenders).toEqual([]);
  });
});
