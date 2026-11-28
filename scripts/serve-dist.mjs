#!/usr/bin/env node
/**
 * Zero-dependency loopback production server for SJ Cad (`packages/app/dist`).
 *
 * Uses Node >= 22 built-ins only (`node:http`, `node:fs`, `node:path`, `node:url`,
 * `node:child_process`) and sets mandatory Cross-Origin Isolation headers required by
 * SharedArrayBuffer / occt-wasm and the offline PWA Service Worker.
 */

import { spawn } from 'node:child_process';
import { createReadStream, existsSync, realpathSync, statSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DIST_DIR = path.resolve(SCRIPT_DIR, '../packages/app/dist');
const DEFAULT_HOST = '127.0.0.1';
const DEFAULT_PORT = 4173;

const MIME_TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.webmanifest', 'application/manifest+json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.wasm', 'application/wasm'],
  ['.ico', 'image/x-icon'],
  ['.txt', 'text/plain; charset=utf-8'],
]);

const NO_CACHE_PATHS = new Set(['/', '/index.html', '/sw.js', '/manifest.json']);
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);

const ISOLATION_HEADERS = Object.freeze({
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
});

export function isLoopbackHost(host) {
  return LOOPBACK_HOSTS.has(String(host).trim().toLowerCase());
}

export function parseServeArgs(argv) {
  let host = DEFAULT_HOST;
  let port = DEFAULT_PORT;
  let open = false;
  let help = false;
  let distDir = DEFAULT_DIST_DIR;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      help = true;
    } else if (arg === '--open') {
      open = true;
    } else if (arg === '--port' && i + 1 < argv.length) {
      port = parsePort(argv[++i]);
    } else if (arg.startsWith('--port=')) {
      port = parsePort(arg.slice('--port='.length));
    } else if (arg === '--host' && i + 1 < argv.length) {
      host = argv[++i];
    } else if (arg.startsWith('--host=')) {
      host = arg.slice('--host='.length);
    } else if (arg === '--dir' && i + 1 < argv.length) {
      distDir = path.resolve(argv[++i]);
    } else if (arg.startsWith('--dir=')) {
      distDir = path.resolve(arg.slice('--dir='.length));
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return { host, port, open, help, distDir };
}

function parsePort(raw) {
  if (!/^\d+$/.test(raw)) {
    throw new Error(`Invalid port "${raw}": expected an integer between 0 and 65535.`);
  }
  const value = Number.parseInt(raw, 10);
  if (!Number.isInteger(value) || value < 0 || value > 65535) {
    throw new Error(`Invalid port "${raw}": expected an integer between 0 and 65535.`);
  }
  return value;
}

function getCacheControl(requestPath) {
  if (requestPath.startsWith('/assets/')) {
    return 'public, max-age=31536000, immutable';
  }
  if (NO_CACHE_PATHS.has(requestPath)) {
    return 'no-cache';
  }
  return 'public, max-age=3600';
}

function resolveSafeFilePath(rawUrl, realDistDir) {
  const rawPath = (rawUrl ?? '/').split(/[?#]/, 1)[0] ?? '/';
  let decoded;
  try {
    decoded = decodeURIComponent(rawPath);
  } catch {
    return { status: 400, message: 'Bad Request' };
  }

  if (decoded.includes('\0') || decoded.includes('\\')) {
    return { status: 403, message: 'Forbidden' };
  }

  const segments = decoded.split('/');
  if (segments.includes('..')) {
    return { status: 403, message: 'Forbidden' };
  }

  const normalizedPath = decoded === '/' ? '/index.html' : decoded;
  const relativePath = normalizedPath.replace(/^\/+/, '');
  const candidatePath = path.resolve(realDistDir, relativePath);
  const distPrefix = realDistDir.endsWith(path.sep) ? realDistDir : `${realDistDir}${path.sep}`;

  if (candidatePath !== realDistDir && !candidatePath.startsWith(distPrefix)) {
    return { status: 403, message: 'Forbidden' };
  }

  if (!existsSync(candidatePath)) {
    return { status: 404, message: 'Not Found' };
  }

  let realTarget;
  try {
    realTarget = realpathSync(candidatePath);
  } catch {
    return { status: 404, message: 'Not Found' };
  }

  if (realTarget !== realDistDir && !realTarget.startsWith(distPrefix)) {
    return { status: 403, message: 'Forbidden' };
  }

  const stat = statSync(realTarget);
  if (!stat.isFile()) {
    return { status: 404, message: 'Not Found' };
  }

  return {
    status: 200,
    filePath: realTarget,
    requestPath: normalizedPath,
    size: stat.size,
  };
}

function sendPlain(res, statusCode, body, extraHeaders = {}) {
  res.writeHead(statusCode, {
    ...ISOLATION_HEADERS,
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-cache',
    ...extraHeaders,
  });
  res.end(body);
}

function openBrowser(url) {
  try {
    let command;
    let args;
    if (process.platform === 'darwin') {
      command = 'open';
      args = [url];
    } else if (process.platform === 'win32') {
      command = 'cmd';
      args = ['/c', 'start', '', url];
    } else {
      command = 'xdg-open';
      args = [url];
    }
    const child = spawn(command, args, { detached: true, stdio: 'ignore' });
    child.unref();
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.warn(`Could not open browser automatically: ${detail}`);
  }
}

export function createDistServer(distDir) {
  const realDistDir = realpathSync(distDir);
  return http.createServer((req, res) => {
    const method = req.method ?? 'GET';
    if (method !== 'GET' && method !== 'HEAD') {
      sendPlain(res, 405, 'Method Not Allowed\n', { Allow: 'GET, HEAD' });
      return;
    }

    const resolved = resolveSafeFilePath(req.url, realDistDir);
    if (resolved.status !== 200) {
      sendPlain(res, resolved.status, `${resolved.message}\n`);
      return;
    }

    const ext = path.extname(resolved.filePath).toLowerCase();
    const contentType = MIME_TYPES.get(ext) ?? 'application/octet-stream';
    const headers = {
      ...ISOLATION_HEADERS,
      'Content-Type': contentType,
      'Content-Length': String(resolved.size),
      'Cache-Control': getCacheControl(resolved.requestPath),
    };

    res.writeHead(200, headers);
    if (method === 'HEAD') {
      res.end();
      return;
    }

    const stream = createReadStream(resolved.filePath);
    stream.on('error', () => {
      if (!res.headersSent) {
        sendPlain(res, 500, 'Internal Server Error\n');
      } else {
        res.destroy();
      }
    });
    stream.pipe(res);
  });
}

function main() {
  let options;
  try {
    options = parseServeArgs(process.argv.slice(2));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Error: ${message}`);
    process.exit(1);
  }

  if (options.help) {
    console.log(
      'Usage: node scripts/serve-dist.mjs [--port 4173] [--host 127.0.0.1] [--open] [--dir <path>]',
    );
    process.exit(0);
  }

  const indexHtmlPath = path.join(options.distDir, 'index.html');
  if (!existsSync(indexHtmlPath) || !statSync(indexHtmlPath).isFile()) {
    console.error(`Error: Missing production build at ${indexHtmlPath}. Run npm run build first.`);
    process.exit(1);
  }

  if (!isLoopbackHost(options.host)) {
    console.warn(
      `Warning: Plain HTTP on non-loopback host "${options.host}" is not a Chromium Secure Context. ` +
        'Service Worker, SharedArrayBuffer, and File System Access API require 127.0.0.1/localhost ' +
        'or HTTPS (reverse proxy, Tailscale HTTPS, or mkcert).',
    );
  }

  const server = createDistServer(options.distDir);

  let shuttingDown = false;
  const shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    server.close(() => {
      process.exit(0);
    });
    if (typeof server.closeAllConnections === 'function') {
      server.closeAllConnections();
    }
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  server.on('error', (error) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Server error: ${message}`);
    process.exit(1);
  });

  server.listen(options.port, options.host, () => {
    const addr = server.address();
    const boundPort = typeof addr === 'object' && addr !== null ? addr.port : options.port;
    const displayHost = options.host.includes(':') && !options.host.startsWith('[')
      ? `[${options.host}]`
      : options.host;
    const url = `http://${displayHost}:${boundPort}/`;
    console.log(`SJ Cad serving ${options.distDir} at ${url}`);
    if (options.open) {
      openBrowser(url);
    }
  });
}

const isMain =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  main();
}
