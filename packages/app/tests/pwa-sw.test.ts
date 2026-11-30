import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildServiceWorkerSource,
  collectPrecacheUrls,
  computePrecacheName,
} from '../pwa-sw-plugin.js';
import {
  isPerfModeEnabled,
  recordPerfDuration,
  recordPerfMark,
} from '../src/perf-telemetry.js';
import {
  registerServiceWorker,
  type ServiceWorkerContainerLike,
} from '../src/pwa/register-sw.js';

const PUBLIC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public');

describe('PWA precache Service Worker builder', () => {
  it('collects core shell, PNG icons, JS/CSS/Worker/WASM assets deterministically and excludes external/map/sw files', () => {
    const urls = collectPrecacheUrls([
      'assets/occt-wasm-B2a1c3d4.wasm',
      'assets/index-Abc12345.js',
      'assets/cad.worker-Def67890.js',
      'assets/index-Abc12345.css',
      'assets/index-Abc12345.js.map',
      'sw.js',
      'https://cdn.example.com/malicious.js',
      '//cdn.example.com/protocol-relative.js',
      'data:text/javascript,alert(1)',
      '../escape.js',
      'index.html',
      'manifest.json',
      'icon.svg',
      'icon-192.png',
      'icon-512.png',
      'assets/extra-badge.png',
      'knowledge/shop-catalogs-v1.json',
      'assets/index-Abc12345.js', // duplicate
    ]);

    expect(urls).toEqual([
      '/',
      '/assets/cad.worker-Def67890.js',
      '/assets/extra-badge.png',
      '/assets/index-Abc12345.css',
      '/assets/index-Abc12345.js',
      '/assets/occt-wasm-B2a1c3d4.wasm',
      '/icon-192.png',
      '/icon-512.png',
      '/icon.svg',
      '/index.html',
      '/knowledge/shop-catalogs-v1.json',
      '/manifest.json',
    ]);

    // Order-independent determinism
    const reversed = collectPrecacheUrls([
      'knowledge/shop-catalogs-v1.json',
      'assets/extra-badge.png',
      'assets/index-Abc12345.css',
      'assets/cad.worker-Def67890.js',
      'assets/index-Abc12345.js',
      'assets/occt-wasm-B2a1c3d4.wasm',
    ]);
    expect(reversed).toEqual(urls);
  });

  it('rotates deterministic content-addressed cache name when assets or digests change', () => {
    const urlsA = collectPrecacheUrls(['assets/index-aaaa.js', 'assets/occt-wasm-1111.wasm']);
    const urlsB = collectPrecacheUrls(['assets/index-bbbb.js', 'assets/occt-wasm-1111.wasm']);

    const nameA1 = computePrecacheName(urlsA, { '/index.html': 'h1' });
    const nameA2 = computePrecacheName(urlsA, { '/index.html': 'h1' });
    const nameA3 = computePrecacheName(urlsA, { '/index.html': 'h2' });
    const nameB = computePrecacheName(urlsB, { '/index.html': 'h1' });

    expect(nameA1).toMatch(/^sjcad-precache-[0-9a-f]{8}$/);
    expect(nameA2).toBe(nameA1);
    expect(nameA3).not.toBe(nameA1);
    expect(nameB).not.toBe(nameA1);
  });

  it('emits compact (< 5 KB) Service Worker source with install/activate/same-origin fetch handlers', () => {
    const urls = collectPrecacheUrls([
      'assets/index-1234.js',
      'assets/cad.worker-5678.js',
      'assets/occt-wasm-9abc.wasm',
    ]);
    const cacheName = computePrecacheName(urls);
    const source = buildServiceWorkerSource(urls, cacheName);

    expect(Buffer.byteLength(source, 'utf8')).toBeLessThan(5_000);
    expect(source).toContain(cacheName);
    expect(source).toContain("self.addEventListener('install'");
    expect(source).toContain("self.addEventListener('activate'");
    expect(source).toContain("self.addEventListener('fetch'");
    expect(source).toContain('self.skipWaiting()');
    expect(source).toContain('self.clients.claim()');
    expect(source).toContain('url.origin !== self.location.origin');
    expect(source).toContain('/assets/occt-wasm-9abc.wasm');
    expect(source).toContain('/icon-192.png');
    expect(source).toContain('/icon-512.png');
  });

  it('precaches /manual.html when present in dist and routes /manual.html offline navigation safely (< 5 KB)', () => {
    const urls = collectPrecacheUrls([
      'assets/index-1234.js',
      'assets/cad.worker-5678.js',
      'assets/occt-wasm-9abc.wasm',
      'manual.html',
    ]);
    expect(urls).toContain('/manual.html');
    const cacheName = computePrecacheName(urls, { '/manual.html': 'manual-hash' });
    const source = buildServiceWorkerSource(urls, cacheName);
    expect(Buffer.byteLength(source, 'utf8')).toBeLessThan(5_000);
    expect(source).toContain('/manual.html');
    expect(source).toContain("url.pathname === '/manual.html'");
  });

  it('ships valid 192x192 & 512x512 PNG icons and manifest.json with id, maskable PNGs, and .sjcad.json file_handlers', () => {
    const manifest = JSON.parse(readFileSync(path.join(PUBLIC_DIR, 'manifest.json'), 'utf8')) as {
      id?: string;
      description?: string;
      icons?: Array<{ src?: string; sizes?: string; type?: string; purpose?: string }>;
      file_handlers?: Array<{ action?: string; accept?: Record<string, string[]> }>;
    };

    expect(manifest.id).toBe('/');
    expect(manifest.description && manifest.description.length > 20).toBe(true);
    expect(manifest.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ src: '/icon.svg', type: 'image/svg+xml' }),
        expect.objectContaining({
          src: '/icon-192.png',
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any maskable',
        }),
        expect.objectContaining({
          src: '/icon-512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any maskable',
        }),
      ]),
    );
    expect(manifest.file_handlers).toEqual([
      {
        action: '/',
        accept: { 'application/json': ['.sjcad.json'] },
      },
    ]);

    for (const [filename, expectedSize] of [
      ['icon-192.png', 192],
      ['icon-512.png', 512],
    ] as const) {
      const buf = readFileSync(path.join(PUBLIC_DIR, filename));
      // PNG signature: 89 50 4E 47 0D 0A 1A 0A
      expect(Array.from(buf.subarray(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
      // IHDR width & height at byte offsets 16 and 20
      expect(buf.readUInt32BE(16)).toBe(expectedSize);
      expect(buf.readUInt32BE(20)).toBe(expectedSize);
    }
  });
});

describe('registerServiceWorker', () => {
  it('registers /sw.js with root scope in production mode', async () => {
    const fakeRegistration = { scope: 'http://127.0.0.1:4173/' } as ServiceWorkerRegistration;
    const register = vi.fn().mockResolvedValue(fakeRegistration);
    const container: ServiceWorkerContainerLike = { register };

    const result = await registerServiceWorker({
      isProd: true,
      serviceWorker: container,
    });

    expect(register).toHaveBeenCalledTimes(1);
    expect(register).toHaveBeenCalledWith('/sw.js', { scope: '/' });
    expect(result).toBe(fakeRegistration);
  });

  it('skips registration in dev mode or when serviceWorker API is unavailable', async () => {
    const register = vi.fn();
    const container: ServiceWorkerContainerLike = { register };

    const devResult = await registerServiceWorker({
      isProd: false,
      serviceWorker: container,
    });
    expect(devResult).toBeNull();
    expect(register).not.toHaveBeenCalled();

    const unsupportedResult = await registerServiceWorker({
      isProd: true,
      serviceWorker: undefined,
    });
    expect(unsupportedResult).toBeNull();
  });

  it('swallows registration rejection safely without throwing', async () => {
    const register = vi.fn().mockRejectedValue(new Error('SW blocked in private context'));
    const container: ServiceWorkerContainerLike = { register };

    const result = await registerServiceWorker({
      isProd: true,
      serviceWorker: container,
    });

    expect(register).toHaveBeenCalledTimes(1);
    expect(result).toBeNull();
  });
});

describe('opt-in perf telemetry helpers', () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      Object.defineProperty(globalThis, 'window', {
        value: originalWindow,
        configurable: true,
        writable: true,
      });
    }
    vi.restoreAllMocks();
  });

  it('stays disabled when window is absent or ?sjcad_perf=1 is not set', () => {
    delete (globalThis as { window?: unknown }).window;
    expect(isPerfModeEnabled()).toBe(false);

    Object.defineProperty(globalThis, 'window', {
      value: { location: { search: '' } },
      configurable: true,
      writable: true,
    });
    expect(isPerfModeEnabled()).toBe(false);

    const markSpy = vi.spyOn(performance, 'mark');
    const measureSpy = vi.spyOn(performance, 'measure');
    recordPerfMark('sjcad:ready-frame');
    recordPerfDuration('sjcad:worker-wasm-init', 42);
    expect(markSpy).not.toHaveBeenCalled();
    expect(measureSpy).not.toHaveBeenCalled();
  });

  it('records standard Web Performance API marks and measures when ?sjcad_perf=1 is active', () => {
    Object.defineProperty(globalThis, 'window', {
      value: { location: { search: '?sjcad_perf=1' } },
      configurable: true,
      writable: true,
    });
    expect(isPerfModeEnabled()).toBe(true);

    const markSpy = vi.spyOn(performance, 'mark').mockImplementation(() => ({}) as PerformanceMark);
    const measureSpy = vi
      .spyOn(performance, 'measure')
      .mockImplementation(() => ({}) as PerformanceMeasure);

    recordPerfMark('sjcad:ready-frame');
    recordPerfDuration('sjcad:worker-wasm-init', 123.4);
    recordPerfDuration('sjcad:invalid', Number.NaN);

    expect(markSpy).toHaveBeenCalledWith('sjcad:ready-frame');
    expect(measureSpy).toHaveBeenCalledTimes(1);
    expect(measureSpy).toHaveBeenCalledWith('sjcad:worker-wasm-init', {
      start: 0,
      duration: 123.4,
    });
  });
});
