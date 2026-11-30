import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Plugin, ResolvedConfig } from 'vite';

const CORE_PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon.svg',
  '/icon-192.png',
  '/icon-512.png',
] as const;
const OPTIONAL_HTML_PRECACHE_URLS = new Set(['/manual.html']);
const PRECACHE_EXTENSIONS = new Set(['.js', '.css', '.wasm', '.png', '.json']);
const EXTERNAL_URL_RE = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

function normalizeLocalPrecachePath(rawPath: string): string | null {
  const trimmed = rawPath.trim();
  if (trimmed.length === 0 || EXTERNAL_URL_RE.test(trimmed)) {
    return null;
  }
  const normalized = trimmed.replaceAll('\\', '/').replace(/^\.\//, '');
  if (normalized.includes('..') || normalized.includes('?') || normalized.includes('#')) {
    return null;
  }
  const withLeadingSlash = normalized.startsWith('/') ? normalized : `/${normalized}`;
  if (withLeadingSlash === '/sw.js' || withLeadingSlash.endsWith('.map')) {
    return null;
  }
  return withLeadingSlash;
}

/**
 * Build a deterministic, sorted list of same-origin URLs to precache in the SJ Cad Service Worker.
 * Always includes `/`, `/index.html`, `/manifest.json`, `/icon.svg`, `/icon-192.png`,
 * `/icon-512.png`, plus all local JS/CSS/WASM/PNG build outputs (excluding source maps, `sw.js`,
 * and external URLs).
 */
export function collectPrecacheUrls(distFiles: readonly string[]): readonly string[] {
  const urls = new Set<string>(CORE_PRECACHE_URLS);

  for (const file of distFiles) {
    const candidate = normalizeLocalPrecachePath(file);
    if (candidate === null) {
      continue;
    }
    const ext = path.posix.extname(candidate).toLowerCase();
    if (
      PRECACHE_EXTENSIONS.has(ext) ||
      urls.has(candidate) ||
      OPTIONAL_HTML_PRECACHE_URLS.has(candidate)
    ) {
      urls.add(candidate);
    }
  }

  return [...urls].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * Compute a deterministic content-addressed precache name (`sjcad-precache-<sha256_8>`).
 */
export function computePrecacheName(
  precacheUrls: readonly string[],
  assetDigests?: Readonly<Record<string, string>>,
): string {
  const hash = createHash('sha256');
  const sortedUrls = [...precacheUrls].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  for (const url of sortedUrls) {
    hash.update(url);
    hash.update('\0');
    const digest = assetDigests?.[url];
    if (digest !== undefined) {
      hash.update(digest);
      hash.update('\0');
    }
  }
  return `sjcad-precache-${hash.digest('hex').slice(0, 8)}`;
}

/**
 * Generate the minimal zero-dependency precaching Service Worker source (`< 5 KB` raw).
 */
export function buildServiceWorkerSource(
  precacheUrls: readonly string[],
  cacheVersion: string,
): string {
  const cacheName = cacheVersion.startsWith('sjcad-precache-')
    ? cacheVersion
    : `sjcad-precache-${cacheVersion}`;
  const urlsJson = JSON.stringify(precacheUrls, null, 2);

  return `/* SJ Cad Offline Precache Service Worker (ADR 011 E-01) */
const CACHE_NAME = ${JSON.stringify(cacheName)};
const CACHE_PREFIX = 'sjcad-precache-';
const PRECACHE_URLS = ${urlsJson};
const PRECACHE_SET = new Set(PRECACHE_URLS);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') {
    return;
  }

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.origin !== self.location.origin) {
    return;
  }

  const withIso = (res) => {
    if (!res || res.status === 0) return res;
    const h = new Headers(res.headers);
    h.set('Cross-Origin-Opener-Policy', 'same-origin');
    h.set('Cross-Origin-Embedder-Policy', 'require-corp');
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
  };

  if (request.mode === 'navigate') {
    const navTarget =
      url.pathname === '/manual.html' && PRECACHE_SET.has('/manual.html')
        ? '/manual.html'
        : '/index.html';
    event.respondWith(
      caches.match(navTarget).then((cached) => {
        if (cached) {
          return withIso(cached);
        }
        return fetch(request)
          .then(withIso)
          .catch(async () => {
            const fallback = await caches.match(navTarget);
            if (fallback) {
              return withIso(fallback);
            }
            throw new Error('Offline and ' + navTarget + ' not cached');
          });
      }),
    );
    return;
  }

  if (PRECACHE_SET.has(url.pathname)) {
    event.respondWith(
      caches.match(url.pathname).then((cached) => (cached ? withIso(cached) : fetch(request).then(withIso))),
    );
  }
});
`;
}

function collectDistFilesRecursive(rootDir: string, currentDir: string = rootDir): string[] {
  if (!existsSync(currentDir)) {
    return [];
  }
  const files: string[] = [];
  const entries = readdirSync(currentDir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectDistFilesRecursive(rootDir, fullPath));
    } else if (entry.isFile()) {
      files.push(path.relative(rootDir, fullPath).replaceAll('\\', '/'));
    }
  }
  return files;
}

/**
 * Zero-dependency Vite build plugin emitting `dist/sw.js` precaching all app shell,
 * JS, CSS, Web Worker, and OCCT WASM assets under a deterministic content-hashed cache name.
 */
export function sjcadPwaSwPlugin(): Plugin {
  let outDir = 'dist';
  let rootDir = process.cwd();
  let isBuild = false;

  return {
    name: 'sjcad-pwa-sw-plugin',
    apply: 'build',
    configResolved(config: ResolvedConfig) {
      rootDir = config.root;
      outDir = path.resolve(rootDir, config.build.outDir);
      isBuild = config.command === 'build';
    },
    closeBundle() {
      if (!isBuild || !existsSync(outDir) || !statSync(outDir).isDirectory()) {
        return;
      }
      const manualScript = path.resolve(rootDir, '../../scripts/build-manual.mjs');
      const registryPath = path.resolve(rootDir, '../../docs/manual/formula-registry.json');
      if (existsSync(manualScript) && existsSync(registryPath)) {
        execFileSync(process.execPath, [manualScript, '--out', path.join(outDir, 'manual.html')], {
          stdio: 'pipe',
        });
      }
      const distFiles = collectDistFilesRecursive(outDir);
      const precacheUrls = collectPrecacheUrls(distFiles);
      const assetDigests: Record<string, string> = {};
      for (const url of precacheUrls) {
        const rel = url === '/' ? 'index.html' : url.slice(1);
        const fullPath = path.join(outDir, rel);
        if (existsSync(fullPath) && statSync(fullPath).isFile()) {
          const digest = createHash('sha256').update(readFileSync(fullPath)).digest('hex');
          assetDigests[url] = digest;
        }
      }
      const cacheName = computePrecacheName(precacheUrls, assetDigests);
      const swSource = buildServiceWorkerSource(precacheUrls, cacheName);
      writeFileSync(path.join(outDir, 'sw.js'), swSource, 'utf8');
    },
  };
}
