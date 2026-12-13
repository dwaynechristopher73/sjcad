import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { Page } from '@playwright/test';

export interface MonitorRect {
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly primary: boolean;
}

export interface WindowBounds {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface HeadedWindowPlacement {
  readonly monitor: MonitorRect | null;
  readonly bounds: WindowBounds;
  readonly ozonePlatform: 'x11' | 'auto';
  readonly displayEnv?: string | undefined;
  readonly launchArgs: readonly string[];
  readonly summary: string;
}

export interface ResolvePlacementOptions {
  readonly viewport?: { readonly width: number; readonly height: number } | undefined;
  readonly env?: NodeJS.ProcessEnv | undefined;
  readonly platform?: NodeJS.Platform | undefined;
  readonly monitors?: readonly MonitorRect[] | undefined;
  readonly displayEnv?: string | undefined;
  readonly socketExists?: ((socketPath: string) => boolean) | undefined;
}

export const DEFAULT_HEADED_VIEWPORT = { width: 1280, height: 720 } as const;
export const DEFAULT_HEADED_WINDOW_CHROME_WIDTH = 40;
export const DEFAULT_HEADED_WINDOW_CHROME_HEIGHT = 140;

const XRANDR_MONITOR_RE =
  /^\s*\d+:\s+\+?(\*?)(\S+)\s+(\d+)(?:\/\d+)?x(\d+)(?:\/\d+)?([+-]\d+)([+-]\d+)/;
const COORD_OVERRIDE_RE = /^(-?\d+)\s*,\s*(-?\d+)$/;

/**
 * Parse `xrandr --listmonitors` output into monitor rectangles.
 * Example line: ` 1: +DP-1 2560/600x1440/340+0+720  DP-1`
 */
export function parseXrandrListMonitors(output: string): readonly MonitorRect[] {
  const monitors: MonitorRect[] = [];
  for (const line of output.split(/\r?\n/)) {
    const match = XRANDR_MONITOR_RE.exec(line);
    if (match === null) {
      continue;
    }
    const primary = match[1] === '*';
    const name = match[2] ?? '';
    const width = Number.parseInt(match[3] ?? '', 10);
    const height = Number.parseInt(match[4] ?? '', 10);
    const x = Number.parseInt(match[5] ?? '', 10);
    const y = Number.parseInt(match[6] ?? '', 10);
    if (
      name.length > 0 &&
      Number.isFinite(width) &&
      Number.isFinite(height) &&
      width > 0 &&
      height > 0 &&
      Number.isFinite(x) &&
      Number.isFinite(y)
    ) {
      monitors.push({ name, x, y, width, height, primary });
    }
  }
  return monitors;
}

function readXmlTag(block: string, tag: string): string | null {
  const re = new RegExp(`<${tag}>([^<]+)</${tag}>`);
  const match = re.exec(block);
  return match?.[1]?.trim() ?? null;
}

/**
 * Fallback parser for GNOME `~/.config/monitors.xml` (uses the last saved `<configuration>`).
 */
export function parseMonitorsXml(xml: string): readonly MonitorRect[] {
  const configs = [...xml.matchAll(/<configuration>([\s\S]*?)<\/configuration>/g)];
  const lastConfig = configs.at(-1)?.[1];
  if (lastConfig === undefined) {
    return [];
  }

  const monitors: MonitorRect[] = [];
  for (const lmMatch of lastConfig.matchAll(/<logicalmonitor>([\s\S]*?)<\/logicalmonitor>/g)) {
    const block = lmMatch[1] ?? '';
    const xStr = readXmlTag(block, 'x');
    const yStr = readXmlTag(block, 'y');
    const scaleStr = readXmlTag(block, 'scale') ?? '1';
    const widthStr = readXmlTag(block, 'width');
    const heightStr = readXmlTag(block, 'height');
    const connector = readXmlTag(block, 'connector') ?? `monitor-${String(monitors.length)}`;
    const primary = readXmlTag(block, 'primary')?.toLowerCase() === 'yes';

    if (xStr === null || yStr === null || widthStr === null || heightStr === null) {
      continue;
    }
    const x = Number.parseInt(xStr, 10);
    const y = Number.parseInt(yStr, 10);
    const scale = Number.parseFloat(scaleStr);
    const physW = Number.parseInt(widthStr, 10);
    const physH = Number.parseInt(heightStr, 10);
    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(scale) ||
      scale <= 0 ||
      !Number.isFinite(physW) ||
      !Number.isFinite(physH) ||
      physW <= 0 ||
      physH <= 0
    ) {
      continue;
    }

    monitors.push({
      name: connector,
      x,
      y,
      width: Math.round(physW / scale),
      height: Math.round(physH / scale),
      primary,
    });
  }
  return monitors;
}

/**
 * Determine a usable Linux X11 / XWayland `DISPLAY` value (e.g. `:0`) if available.
 */
export function detectLinuxDisplayEnv(
  env: NodeJS.ProcessEnv = process.env,
  socketExists: (socketPath: string) => boolean = existsSync,
): string | undefined {
  const existing = env['DISPLAY']?.trim();
  if (existing !== undefined && existing.length > 0) {
    return existing;
  }
  if (socketExists('/tmp/.X11-unix/X0')) {
    return ':0';
  }
  if (socketExists('/tmp/.X11-unix/X1')) {
    return ':1';
  }
  return undefined;
}

/**
 * Detect attached desktop monitors on Linux via `xrandr --listmonitors` with `~/.config/monitors.xml` fallback.
 */
export function detectDesktopMonitors(
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
  socketExists: (socketPath: string) => boolean = existsSync,
): readonly MonitorRect[] {
  if (platform !== 'linux') {
    return [];
  }
  if (env['CI'] === 'true' || env['GITHUB_ACTIONS'] === 'true') {
    return [];
  }

  const displayEnv = detectLinuxDisplayEnv(env, socketExists);
  if (displayEnv !== undefined) {
    try {
      const res = spawnSync('xrandr', ['--listmonitors'], {
        encoding: 'utf8',
        timeout: 1_500,
        stdio: ['ignore', 'pipe', 'ignore'],
        env: { ...env, DISPLAY: displayEnv },
      });
      if (res.status === 0 && typeof res.stdout === 'string' && res.stdout.length > 0) {
        const parsed = parseXrandrListMonitors(res.stdout);
        if (parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Fall through to monitors.xml fallback.
    }
  }

  const monitorsXmlPath = join(homedir(), '.config', 'monitors.xml');
  if (existsSync(monitorsXmlPath)) {
    try {
      const xml = readFileSync(monitorsXmlPath, 'utf8');
      const parsed = parseMonitorsXml(xml);
      if (parsed.length > 0) {
        return parsed;
      }
    } catch {
      // Ignore unreadable monitors.xml.
    }
  }

  return [];
}

function compareSmallestFirst(a: MonitorRect, b: MonitorRect): number {
  const areaDiff = a.width * a.height - b.width * b.height;
  if (areaDiff !== 0) {
    return areaDiff;
  }
  if (a.primary !== b.primary) {
    return a.primary ? 1 : -1;
  }
  if (a.x !== b.x) {
    return a.x - b.x;
  }
  return a.y - b.y;
}

/**
 * Select the target monitor according to preference (`smallest` default, `secondary`, `primary`, or connector name).
 * For `smallest` and `secondary`, returns `null` when fewer than 2 monitors are attached so single-monitor hosts
 * keep native default placement.
 */
export function selectTargetMonitor(
  monitors: readonly MonitorRect[],
  preference: string = 'smallest',
): MonitorRect | null {
  if (monitors.length === 0) {
    return null;
  }

  const pref = preference.trim().toLowerCase();
  if (pref === '' || pref === 'smallest') {
    if (monitors.length < 2) {
      return null;
    }
    return [...monitors].sort(compareSmallestFirst)[0] ?? null;
  }

  if (pref === 'secondary') {
    if (monitors.length < 2) {
      return null;
    }
    const nonPrimary = monitors.filter((m) => !m.primary);
    const pool = nonPrimary.length > 0 ? nonPrimary : monitors;
    return [...pool].sort(compareSmallestFirst)[0] ?? null;
  }

  if (pref === 'primary') {
    return monitors.find((m) => m.primary) ?? monitors[0] ?? null;
  }

  return monitors.find((m) => m.name.toLowerCase() === pref) ?? null;
}

/**
 * Center the headed Chromium outer window on the target monitor while fitting within its bounds.
 */
export function computeWindowBounds(
  monitor: MonitorRect,
  viewport: { readonly width: number; readonly height: number } = DEFAULT_HEADED_VIEWPORT,
): WindowBounds {
  const width = Math.min(viewport.width + DEFAULT_HEADED_WINDOW_CHROME_WIDTH, monitor.width);
  const height = Math.min(viewport.height + DEFAULT_HEADED_WINDOW_CHROME_HEIGHT, monitor.height);
  const left = monitor.x + Math.max(0, Math.floor((monitor.width - width) / 2));
  const top = monitor.y + Math.max(0, Math.floor((monitor.height - height) / 2));
  return { left, top, width, height };
}

/**
 * Resolve headed Chromium window placement.
 *
 * Env override (`SJCAD_HANDSON_MONITOR` or `SJCAD_HEADED_MONITOR`):
 * - unset / `smallest` (default): smallest monitor when 2+ displays are attached
 * - `secondary`: smallest non-primary monitor when 2+ displays are attached
 * - `primary`: primary monitor
 * - `<connector>` (e.g. `DP-1`, `HDMI-1`): specific monitor connector
 * - `<x>,<y>` (e.g. `620,1010`): explicit window origin
 * - `off` | `auto` | `default` | `none`: disable explicit monitor placement
 */
export function resolveHeadedWindowPlacement(
  options: ResolvePlacementOptions = {},
): HeadedWindowPlacement | null {
  const env = options.env ?? process.env;
  const platform = options.platform ?? process.platform;
  const viewport = options.viewport ?? DEFAULT_HEADED_VIEWPORT;
  const socketExists = options.socketExists ?? existsSync;

  const rawPref = (env['SJCAD_HANDSON_MONITOR'] ?? env['SJCAD_HEADED_MONITOR'] ?? 'smallest').trim();
  const normalizedPref = rawPref.toLowerCase();
  if (
    normalizedPref === 'off' ||
    normalizedPref === 'none' ||
    normalizedPref === 'auto' ||
    normalizedPref === 'default'
  ) {
    return null;
  }

  const displayEnv =
    platform === 'linux'
      ? (options.displayEnv ?? detectLinuxDisplayEnv(env, socketExists))
      : undefined;

  const coordMatch = COORD_OVERRIDE_RE.exec(rawPref);
  if (coordMatch !== null) {
    const left = Number.parseInt(coordMatch[1] ?? '', 10);
    const top = Number.parseInt(coordMatch[2] ?? '', 10);
    const width = viewport.width + DEFAULT_HEADED_WINDOW_CHROME_WIDTH;
    const height = viewport.height + DEFAULT_HEADED_WINDOW_CHROME_HEIGHT;
    const useX11 = platform === 'linux' && displayEnv !== undefined;
    const ozonePlatform: 'x11' | 'auto' = useX11 ? 'x11' : 'auto';
    const launchArgs = [
      useX11 ? '--ozone-platform=x11' : '--ozone-platform-hint=auto',
      `--window-position=${String(left)},${String(top)}`,
      `--window-size=${String(width)},${String(height)}`,
    ];
    return {
      monitor: null,
      bounds: { left, top, width, height },
      ozonePlatform,
      ...(useX11 ? { displayEnv } : {}),
      launchArgs,
      summary: `custom(${String(left)},${String(top)}) ${String(width)}x${String(height)} [${ozonePlatform}]`,
    };
  }

  const monitors = options.monitors ?? detectDesktopMonitors(env, platform, socketExists);
  const target = selectTargetMonitor(monitors, rawPref);
  if (target === null) {
    return null;
  }

  // On Linux Wayland, native Wayland forbids client-specified window coordinates, so switch to XWayland
  // (`--ozone-platform=x11`) whenever an X11 display socket is available.
  const useX11 = platform === 'linux' && displayEnv !== undefined;
  if (platform === 'linux' && !useX11) {
    return null;
  }

  const bounds = computeWindowBounds(target, viewport);
  const ozonePlatform: 'x11' | 'auto' = useX11 ? 'x11' : 'auto';
  const launchArgs = [
    useX11 ? '--ozone-platform=x11' : '--ozone-platform-hint=auto',
    `--window-position=${String(bounds.left)},${String(bounds.top)}`,
    `--window-size=${String(bounds.width)},${String(bounds.height)}`,
  ];

  return {
    monitor: target,
    bounds,
    ozonePlatform,
    ...(useX11 ? { displayEnv } : {}),
    launchArgs,
    summary: `${target.name} (${String(target.width)}x${String(target.height)}+${String(target.x)}+${String(target.y)}) -> pos=${String(bounds.left)},${String(bounds.top)} size=${String(bounds.width)}x${String(bounds.height)} [${ozonePlatform}]`,
  };
}

/**
 * Merge headed window-placement flags into a Chromium launch args list without duplicating ozone/window flags.
 */
export function buildHeadedChromiumLaunchArgs(
  baseArgs: readonly string[],
  placement: HeadedWindowPlacement | null,
): string[] {
  if (placement === null) {
    const hasOzone = baseArgs.some((arg) => arg.startsWith('--ozone-platform'));
    return hasOzone ? [...baseArgs] : [...baseArgs, '--ozone-platform-hint=auto'];
  }
  const filtered = baseArgs.filter(
    (arg) =>
      !arg.startsWith('--ozone-platform') &&
      !arg.startsWith('--window-position=') &&
      !arg.startsWith('--window-size='),
  );
  return [...filtered, ...placement.launchArgs];
}

/**
 * Ensure `DISPLAY` is populated in Chromium's launch environment when XWayland placement is active.
 */
export function buildHeadedChromiumEnv(
  baseEnv: NodeJS.ProcessEnv,
  placement: HeadedWindowPlacement | null,
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, val] of Object.entries(baseEnv)) {
    if (val !== undefined) {
      result[key] = val;
    }
  }
  if (placement?.displayEnv === undefined) {
    return result;
  }
  const existing = result['DISPLAY']?.trim();
  if (existing !== undefined && existing.length > 0) {
    return result;
  }
  result['DISPLAY'] = placement.displayEnv;
  return result;
}

/**
 * Reinforce headed window bounds via Chromium CDP `Browser.setWindowBounds`.
 * Needed on desktop compositors such as GNOME Mutter (`center-new-windows=true`) that may override
 * initial `--window-position` placement on newly mapped XWayland windows.
 */
export async function applyHeadedWindowBounds(
  page: Page,
  placement: HeadedWindowPlacement | null,
): Promise<void> {
  if (placement === null) {
    return;
  }

  let cdp: Awaited<ReturnType<ReturnType<Page['context']>['newCDPSession']>> | null = null;
  try {
    cdp = await page.context().newCDPSession(page);
    const win = (await cdp.send('Browser.getWindowForTarget')) as {
      readonly windowId: number;
      readonly bounds?: { readonly windowState?: string };
    };
    if (win.bounds?.windowState !== undefined && win.bounds.windowState !== 'normal') {
      await cdp.send('Browser.setWindowBounds', {
        windowId: win.windowId,
        bounds: { windowState: 'normal' },
      });
    }
    await cdp.send('Browser.setWindowBounds', {
      windowId: win.windowId,
      bounds: {
        left: placement.bounds.left,
        top: placement.bounds.top,
        width: placement.bounds.width,
        height: placement.bounds.height,
      },
    });
  } catch {
    // Best-effort placement: never fail tests if CDP window control is unavailable.
  } finally {
    if (cdp !== null) {
      await cdp.detach().catch(() => undefined);
    }
  }
}
