import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const SERVE_SCRIPT = path.resolve(TESTS_DIR, '../../../scripts/serve-dist.mjs');

interface RawHttpResponse {
  readonly statusCode: number;
  readonly headers: http.IncomingHttpHeaders;
  readonly body: Buffer;
}

function rawHttpGet(port: number, rawPath: string): Promise<RawHttpResponse> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method: 'GET',
        path: rawPath,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks),
          });
        });
      },
    );
    req.on('error', reject);
    req.end();
  });
}

function startServerProcess(args: readonly string[]): Promise<{
  child: ChildProcess;
  port: number;
  stdout: string;
  stderr: string;
}> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [SERVE_SCRIPT, ...args], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill('SIGKILL');
        reject(new Error(`Timed out waiting for serve-dist.mjs. stdout=${stdout} stderr=${stderr}`));
      }
    }, 10_000);

    child.stdout?.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8');
      const match = stdout.match(/at http:\/\/[^:]+:(\d+)\//);
      if (match !== null && !settled) {
        settled = true;
        clearTimeout(timer);
        resolve({ child, port: Number.parseInt(match[1]!, 10), stdout, stderr });
      }
    });

    child.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });

    child.on('exit', (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(new Error(`serve-dist.mjs exited prematurely (${String(code)}). stderr=${stderr}`));
      }
    });
  });
}

function stopServerProcess(child: ChildProcess): Promise<number | null> {
  return new Promise((resolve) => {
    if (child.exitCode !== null) {
      resolve(child.exitCode);
      return;
    }
    child.once('exit', (code) => resolve(code));
    child.kill('SIGTERM');
  });
}

describe('scripts/serve-dist.mjs zero-dep loopback server', () => {
  let tempRoot = '';
  let distDir = '';
  let emptyDir = '';
  let serverChild: ChildProcess | null = null;
  let boundPort = 0;

  beforeAll(async () => {
    tempRoot = mkdtempSync(path.join(tmpdir(), 'sjcad-serve-dist-'));
    distDir = path.join(tempRoot, 'dist');
    emptyDir = path.join(tempRoot, 'empty-dist');
    mkdirSync(path.join(distDir, 'assets'), { recursive: true });
    mkdirSync(emptyDir, { recursive: true });

    // Place a sibling secret file outside distDir to test traversal jail
    writeFileSync(path.join(tempRoot, 'package.json'), '{"secret":true}\n', 'utf8');
    writeFileSync(path.join(distDir, 'index.html'), '<!doctype html><title>SJ Cad</title>\n', 'utf8');
    writeFileSync(path.join(distDir, 'sw.js'), '/* sw */\n', 'utf8');
    writeFileSync(path.join(distDir, 'manifest.json'), '{"name":"SJ Cad"}\n', 'utf8');
    // Minimal valid WebAssembly magic header (\0asm\x01\x00\x00\x00)
    writeFileSync(
      path.join(distDir, 'assets', 'kernel-test.wasm'),
      Buffer.from([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]),
    );

    const started = await startServerProcess(['--port', '0', '--dir', distDir]);
    serverChild = started.child;
    boundPort = started.port;
  });

  afterAll(async () => {
    if (serverChild !== null) {
      await stopServerProcess(serverChild);
    }
    if (tempRoot.length > 0) {
      rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  it('serves / and .wasm with 200 OK, exact COOP/COEP/CORP/nosniff headers, MIME types, and cache policy', async () => {
    const indexRes = await rawHttpGet(boundPort, '/');
    expect(indexRes.statusCode).toBe(200);
    expect(indexRes.headers['content-type']).toBe('text/html; charset=utf-8');
    expect(indexRes.headers['cross-origin-opener-policy']).toBe('same-origin');
    expect(indexRes.headers['cross-origin-embedder-policy']).toBe('require-corp');
    expect(indexRes.headers['cross-origin-resource-policy']).toBe('same-origin');
    expect(indexRes.headers['x-content-type-options']).toBe('nosniff');
    expect(indexRes.headers['cache-control']).toBe('no-cache');
    expect(indexRes.body.toString('utf8')).toContain('<title>SJ Cad</title>');

    const wasmRes = await rawHttpGet(boundPort, '/assets/kernel-test.wasm');
    expect(wasmRes.statusCode).toBe(200);
    expect(wasmRes.headers['content-type']).toBe('application/wasm');
    expect(wasmRes.headers['cross-origin-opener-policy']).toBe('same-origin');
    expect(wasmRes.headers['cross-origin-embedder-policy']).toBe('require-corp');
    expect(wasmRes.headers['cross-origin-resource-policy']).toBe('same-origin');
    expect(wasmRes.headers['x-content-type-options']).toBe('nosniff');
    expect(wasmRes.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(Array.from(wasmRes.body)).toEqual([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]);

    const swRes = await rawHttpGet(boundPort, '/sw.js');
    expect(swRes.statusCode).toBe(200);
    expect(swRes.headers['cache-control']).toBe('no-cache');
  });

  it('rejects path-traversal attempts (/../package.json and encoded variants) with 403 Forbidden', async () => {
    for (const badPath of ['/../package.json', '/%2e%2e/package.json', '/assets/../../package.json']) {
      const res = await rawHttpGet(boundPort, badPath);
      expect(res.statusCode).toBe(403);
      expect(res.headers['cross-origin-opener-policy']).toBe('same-origin');
      expect(res.headers['cross-origin-embedder-policy']).toBe('require-corp');
      expect(res.body.toString('utf8')).not.toContain('secret');
    }
  });

  it('exits with code 1 and actionable message when dist/index.html is missing', async () => {
    const result = await new Promise<{ code: number | null; stderr: string }>((resolve) => {
      const child = spawn(process.execPath, [SERVE_SCRIPT, '--port', '0', '--dir', emptyDir], {
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let stderr = '';
      child.stderr?.on('data', (chunk: Buffer) => {
        stderr += chunk.toString('utf8');
      });
      child.once('exit', (code) => resolve({ code, stderr }));
    });

    expect(result.code).toBe(1);
    expect(result.stderr).toContain('npm run build');
  });

  it('emits an explicit Secure Context warning when bound to non-loopback --host 0.0.0.0 and shuts down cleanly on SIGTERM', async () => {
    const started = await startServerProcess([
      '--port',
      '0',
      '--host',
      '0.0.0.0',
      '--dir',
      distDir,
    ]);
    try {
      expect(started.stderr).toContain('Secure Context');
      expect(started.stderr).toContain('0.0.0.0');
    } finally {
      const exitCode = await stopServerProcess(started.child);
      expect(exitCode).toBe(0);
    }
  });
});
