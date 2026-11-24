import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { brotliCompressSync, constants as zlibConstants } from 'node:zlib';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

interface BundleFileMeasurement {
  readonly file: string;
  readonly kind: 'js' | 'wasm';
  readonly rawBytes: number;
  readonly brotliBytes: number;
}

interface BundleMeasurement {
  readonly metricId: 'P-18';
  readonly pass: boolean;
  readonly jsBrotliBytes: number;
  readonly jsLimitBytes: number;
  readonly wasmBrotliBytes: number;
  readonly wasmLimitBytes: number;
  readonly totalBrotliBytes: number;
  readonly files: readonly BundleFileMeasurement[];
  readonly errors: readonly string[];
}

interface CheckBundleSizeModule {
  readonly BROTLI_QUALITY: number;
  readonly DEFAULT_BUNDLE_LIMITS: {
    readonly jsLimitBytes: number;
    readonly wasmLimitBytes: number;
  };
  readonly brotliCompressMax: (data: Buffer | Uint8Array) => Buffer;
  readonly measureBundleAssets: (
    assetsDir: string,
    limits?: { readonly jsLimitBytes?: number; readonly wasmLimitBytes?: number },
  ) => BundleMeasurement;
}

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(THIS_DIR, '../../..');
const SCRIPT_PATH = path.join(REPO_ROOT, 'scripts', 'check-bundle-size.mjs');

/**
 * Deterministic pseudo-random byte generator (xorshift32) producing
 * incompressible payloads for repeatable budget-overflow tests.
 */
function makeIncompressibleBytes(length: number, seed: number): Buffer {
  const buf = Buffer.allocUnsafe(length);
  let state = seed >>> 0 || 0x12345678;
  for (let i = 0; i < length; i += 1) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    buf[i] = state & 0xff;
  }
  return buf;
}

describe('bundle size gate (static Brotli q=11)', () => {
  let bundleGate: CheckBundleSizeModule;
  const tempDirs: string[] = [];

  function createFixtureDir(): string {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'sjcad-bundle-gate-'));
    tempDirs.push(dir);
    return dir;
  }

  beforeAll(async () => {
    bundleGate = (await import(pathToFileURL(SCRIPT_PATH).href)) as CheckBundleSizeModule;
  });

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir !== undefined) {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  it('computes exact Brotli q=11 totals and passes when JS and WASM assets are within default limits', () => {
    expect(bundleGate.BROTLI_QUALITY).toBe(11);
    expect(bundleGate.DEFAULT_BUNDLE_LIMITS).toEqual({
      jsLimitBytes: 500_000,
      wasmLimitBytes: 5_000_000,
    });

    const dir = createFixtureDir();
    const appJs = Buffer.from('export const cad = () => "sjcad-app-bundle";\n'.repeat(200), 'utf8');
    const workerJs = Buffer.from('self.onmessage = (e) => self.postMessage(e.data);\n'.repeat(150), 'utf8');
    const kernelWasm = makeIncompressibleBytes(4096, 0x51c4d001);
    const stylesCss = Buffer.from('body { margin: 0; color: #fff; }\n'.repeat(50), 'utf8');

    writeFileSync(path.join(dir, 'index-abc123.js'), appJs);
    writeFileSync(path.join(dir, 'cad.worker-def456.js'), workerJs);
    writeFileSync(path.join(dir, 'occt-wasm-7890ab.wasm'), kernelWasm);
    writeFileSync(path.join(dir, 'index-abc123.css'), stylesCss);

    const expectedAppJsBr = brotliCompressSync(appJs, {
      params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 11 },
    }).byteLength;
    const expectedWorkerJsBr = brotliCompressSync(workerJs, {
      params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 11 },
    }).byteLength;
    const expectedWasmBr = brotliCompressSync(kernelWasm, {
      params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 11 },
    }).byteLength;

    const result = bundleGate.measureBundleAssets(dir);

    expect(result.metricId).toBe('P-18');
    expect(result.pass).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.jsLimitBytes).toBe(500_000);
    expect(result.wasmLimitBytes).toBe(5_000_000);
    expect(result.jsBrotliBytes).toBe(expectedAppJsBr + expectedWorkerJsBr);
    expect(result.wasmBrotliBytes).toBe(expectedWasmBr);
    expect(result.totalBrotliBytes).toBe(result.jsBrotliBytes + result.wasmBrotliBytes);
    expect(result.files).toEqual([
      {
        file: 'cad.worker-def456.js',
        kind: 'js',
        rawBytes: workerJs.byteLength,
        brotliBytes: expectedWorkerJsBr,
      },
      {
        file: 'index-abc123.js',
        kind: 'js',
        rawBytes: appJs.byteLength,
        brotliBytes: expectedAppJsBr,
      },
      {
        file: 'occt-wasm-7890ab.wasm',
        kind: 'wasm',
        rawBytes: kernelWasm.byteLength,
        brotliBytes: expectedWasmBr,
      },
    ]);
  });

  it('fails when App JS Brotli total exceeds the JS byte budget', () => {
    const dir = createFixtureDir();
    writeFileSync(path.join(dir, 'index.js'), makeIncompressibleBytes(2048, 0x11111111));
    writeFileSync(path.join(dir, 'kernel.wasm'), makeIncompressibleBytes(512, 0x22222222));

    const result = bundleGate.measureBundleAssets(dir, {
      jsLimitBytes: 1024,
      wasmLimitBytes: 4096,
    });

    expect(result.pass).toBe(false);
    expect(result.jsBrotliBytes).toBeGreaterThan(1024);
    expect(result.wasmBrotliBytes).toBeLessThanOrEqual(4096);
    expect(result.errors.some((e) => e.includes('App JS'))).toBe(true);
  });

  it('fails when Kernel WASM Brotli total exceeds the WASM byte budget', () => {
    const dir = createFixtureDir();
    writeFileSync(path.join(dir, 'index.js'), Buffer.from('export const x = 1;\n', 'utf8'));
    writeFileSync(path.join(dir, 'kernel.wasm'), makeIncompressibleBytes(2048, 0x33333333));

    const result = bundleGate.measureBundleAssets(dir, {
      jsLimitBytes: 4096,
      wasmLimitBytes: 1024,
    });

    expect(result.pass).toBe(false);
    expect(result.jsBrotliBytes).toBeLessThanOrEqual(4096);
    expect(result.wasmBrotliBytes).toBeGreaterThan(1024);
    expect(result.errors.some((e) => e.includes('Kernel WASM'))).toBe(true);
  });

  it('fails loudly when either App JS or Kernel WASM total is 0 bytes', () => {
    const jsOnlyDir = createFixtureDir();
    writeFileSync(path.join(jsOnlyDir, 'index.js'), Buffer.from('console.log("ok");', 'utf8'));

    const missingWasm = bundleGate.measureBundleAssets(jsOnlyDir);
    expect(missingWasm.pass).toBe(false);
    expect(missingWasm.wasmBrotliBytes).toBe(0);
    expect(missingWasm.errors.some((e) => e.includes('Kernel WASM'))).toBe(true);

    const wasmOnlyDir = createFixtureDir();
    writeFileSync(path.join(wasmOnlyDir, 'kernel.wasm'), makeIncompressibleBytes(256, 0x44444444));
    writeFileSync(path.join(wasmOnlyDir, 'empty.js'), Buffer.alloc(0));

    const zeroJs = bundleGate.measureBundleAssets(wasmOnlyDir);
    expect(zeroJs.pass).toBe(false);
    expect(zeroJs.jsBrotliBytes).toBe(0);
    expect(zeroJs.errors.some((e) => e.includes('App JS'))).toBe(true);
  });

  it('throws loudly when the assets directory is missing or is not a directory', () => {
    const missingDir = path.join(os.tmpdir(), `sjcad-nonexistent-${process.pid}-${Date.now()}`);
    expect(() => bundleGate.measureBundleAssets(missingDir)).toThrow(/not found/i);

    const dir = createFixtureDir();
    const notADir = path.join(dir, 'not-a-dir.txt');
    writeFileSync(notADir, 'hello', 'utf8');
    expect(() => bundleGate.measureBundleAssets(notADir)).toThrow(/not a directory/i);
  });

  it('emits strict single-object JSON via CLI --json and exits 0 on pass, 1 on fail', () => {
    const passDir = createFixtureDir();
    writeFileSync(path.join(passDir, 'app.js'), Buffer.from('export const ok = true;\n', 'utf8'));
    writeFileSync(path.join(passDir, 'occt.wasm'), makeIncompressibleBytes(256, 0x55555555));

    const passRun = spawnSync(
      process.execPath,
      [SCRIPT_PATH, `--assets-dir=${passDir}`, '--json'],
      { encoding: 'utf8' },
    );
    expect(passRun.status).toBe(0);
    const parsedPass = JSON.parse(passRun.stdout.trim()) as BundleMeasurement;
    expect(parsedPass.metricId).toBe('P-18');
    expect(parsedPass.pass).toBe(true);
    expect(parsedPass.jsLimitBytes).toBe(500_000);
    expect(parsedPass.wasmLimitBytes).toBe(5_000_000);
    expect(parsedPass.totalBrotliBytes).toBe(
      parsedPass.jsBrotliBytes + parsedPass.wasmBrotliBytes,
    );
    expect(parsedPass.files).toHaveLength(2);

    const failDir = createFixtureDir();
    writeFileSync(path.join(failDir, 'app.js'), Buffer.from('export const noWasm = true;\n', 'utf8'));

    const failRun = spawnSync(
      process.execPath,
      [SCRIPT_PATH, `--assets-dir=${failDir}`, '--json'],
      { encoding: 'utf8' },
    );
    expect(failRun.status).toBe(1);
    const parsedFail = JSON.parse(failRun.stdout.trim()) as BundleMeasurement;
    expect(parsedFail.metricId).toBe('P-18');
    expect(parsedFail.pass).toBe(false);
    expect(parsedFail.wasmBrotliBytes).toBe(0);

    const missingDir = path.join(os.tmpdir(), `sjcad-missing-cli-${process.pid}-${Date.now()}`);
    const missingRun = spawnSync(
      process.execPath,
      [SCRIPT_PATH, `--assets-dir=${missingDir}`, '--json'],
      { encoding: 'utf8' },
    );
    expect(missingRun.status).toBe(1);
    expect(missingRun.stderr).toMatch(/not found/i);
  });
});
