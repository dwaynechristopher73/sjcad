import { describe, expect, it, vi } from 'vitest';
import type { Page } from '@playwright/test';
import {
  applyHeadedWindowBounds,
  buildHeadedChromiumEnv,
  buildHeadedChromiumLaunchArgs,
  computeWindowBounds,
  detectLinuxDisplayEnv,
  parseMonitorsXml,
  parseXrandrListMonitors,
  resolveHeadedWindowPlacement,
  selectTargetMonitor,
  type MonitorRect,
} from '../handson/window-placement';

const DUAL_MONITORS: readonly MonitorRect[] = [
  { name: 'HDMI-1', x: 2560, y: 0, width: 3840, height: 2160, primary: true },
  { name: 'DP-1', x: 0, y: 720, width: 2560, height: 1440, primary: false },
];

describe('headed Chromium smaller-monitor window placement', () => {
  it('parses xrandr --listmonitors output accurately', () => {
    const sample = [
      'Monitors: 2',
      ' 0: +*HDMI-1 3840/1110x2160/630+2560+0  HDMI-1',
      ' 1: +DP-1 2560/600x1440/340+0+720  DP-1',
    ].join('\n');

    expect(parseXrandrListMonitors(sample)).toEqual(DUAL_MONITORS);
  });

  it('parses GNOME monitors.xml using the latest configuration and logical scaling', () => {
    const xml = `
<monitors version="2">
  <configuration>
    <logicalmonitor>
      <x>0</x><y>0</y><scale>1</scale><primary>yes</primary>
      <monitor><monitorspec><connector>OLD-0</connector></monitorspec><mode><width>1920</width><height>1080</height></mode></monitor>
    </logicalmonitor>
  </configuration>
  <configuration>
    <logicalmonitor>
      <x>2560</x><y>0</y><scale>1</scale><primary>yes</primary>
      <monitor><monitorspec><connector>HDMI-1</connector></monitorspec><mode><width>3840</width><height>2160</height></mode></monitor>
    </logicalmonitor>
    <logicalmonitor>
      <x>0</x><y>720</y><scale>2</scale>
      <monitor><monitorspec><connector>DP-1</connector></monitorspec><mode><width>3840</width><height>2160</height></mode></monitor>
    </logicalmonitor>
  </configuration>
</monitors>`;

    expect(parseMonitorsXml(xml)).toEqual([
      { name: 'HDMI-1', x: 2560, y: 0, width: 3840, height: 2160, primary: true },
      { name: 'DP-1', x: 0, y: 720, width: 1920, height: 1080, primary: false },
    ]);
  });

  it('selects the smallest monitor on dual-monitor desktops and returns null on single-monitor setups', () => {
    expect(selectTargetMonitor(DUAL_MONITORS, 'smallest')?.name).toBe('DP-1');
    expect(selectTargetMonitor([DUAL_MONITORS[0]!], 'smallest')).toBeNull();
    expect(selectTargetMonitor(DUAL_MONITORS, 'primary')?.name).toBe('HDMI-1');
    expect(selectTargetMonitor(DUAL_MONITORS, 'secondary')?.name).toBe('DP-1');
    expect(selectTargetMonitor(DUAL_MONITORS, 'dp-1')?.name).toBe('DP-1');

    // Equal area tie-breaker prefers non-primary
    const equalMonitors: readonly MonitorRect[] = [
      { name: 'HDMI-1', x: 0, y: 0, width: 2560, height: 1440, primary: true },
      { name: 'DP-1', x: 2560, y: 0, width: 2560, height: 1440, primary: false },
    ];
    expect(selectTargetMonitor(equalMonitors, 'smallest')?.name).toBe('DP-1');
  });

  it('centers window bounds inside the smaller monitor and clamps to small displays', () => {
    expect(computeWindowBounds(DUAL_MONITORS[1]!, { width: 1280, height: 720 })).toEqual({
      left: 620,
      top: 1010,
      width: 1320,
      height: 860,
    });

    const tinyMonitor: MonitorRect = {
      name: 'eDP-1',
      x: 100,
      y: 50,
      width: 1280,
      height: 800,
      primary: false,
    };
    expect(computeWindowBounds(tinyMonitor, { width: 1280, height: 720 })).toEqual({
      left: 100,
      top: 50,
      width: 1280,
      height: 800,
    });
  });

  it('resolves XWayland placement on Linux multi-monitor and supports env overrides', () => {
    const placement = resolveHeadedWindowPlacement({
      platform: 'linux',
      env: { WAYLAND_DISPLAY: 'wayland-0' },
      monitors: DUAL_MONITORS,
      socketExists: (p) => p === '/tmp/.X11-unix/X0',
    });
    expect(placement).not.toBeNull();
    expect(placement?.monitor?.name).toBe('DP-1');
    expect(placement?.ozonePlatform).toBe('x11');
    expect(placement?.displayEnv).toBe(':0');
    expect(placement?.launchArgs).toEqual([
      '--ozone-platform=x11',
      '--window-position=620,1010',
      '--window-size=1320,860',
    ]);

    expect(
      resolveHeadedWindowPlacement({
        platform: 'linux',
        env: { SJCAD_HANDSON_MONITOR: 'off' },
        monitors: DUAL_MONITORS,
        displayEnv: ':0',
      }),
    ).toBeNull();

    const custom = resolveHeadedWindowPlacement({
      platform: 'linux',
      env: { SJCAD_HANDSON_MONITOR: '100,800', DISPLAY: ':0' },
      monitors: DUAL_MONITORS,
    });
    expect(custom?.bounds.left).toBe(100);
    expect(custom?.bounds.top).toBe(800);
    expect(custom?.ozonePlatform).toBe('x11');

    // No X11 socket on Linux -> falls back cleanly to null
    expect(
      resolveHeadedWindowPlacement({
        platform: 'linux',
        env: { WAYLAND_DISPLAY: 'wayland-0' },
        monitors: DUAL_MONITORS,
        socketExists: () => false,
      }),
    ).toBeNull();
  });

  it('merges Chromium launch args and DISPLAY env cleanly without duplicates', () => {
    const placement = resolveHeadedWindowPlacement({
      platform: 'linux',
      env: {},
      monitors: DUAL_MONITORS,
      displayEnv: ':0',
    });

    const args = buildHeadedChromiumLaunchArgs(
      ['--enable-webgl', '--ozone-platform-hint=auto', '--window-position=0,0'],
      placement,
    );
    expect(args).toEqual([
      '--enable-webgl',
      '--ozone-platform=x11',
      '--window-position=620,1010',
      '--window-size=1320,860',
    ]);

    expect(buildHeadedChromiumLaunchArgs(['--enable-webgl'], null)).toEqual([
      '--enable-webgl',
      '--ozone-platform-hint=auto',
    ]);

    expect(detectLinuxDisplayEnv({}, (p) => p === '/tmp/.X11-unix/X0')).toBe(':0');
    expect(buildHeadedChromiumEnv({ FOO: '1', UNDEF: undefined }, placement)).toEqual({
      FOO: '1',
      DISPLAY: ':0',
    });
    expect(buildHeadedChromiumEnv({ DISPLAY: ':2' }, placement)).toEqual({ DISPLAY: ':2' });
  });

  it('applies CDP Browser.setWindowBounds and normalizes non-normal window states', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce({ windowId: 42, bounds: { windowState: 'maximized' } })
      .mockResolvedValue({});
    const detach = vi.fn().mockResolvedValue(undefined);
    const fakePage = {
      context: () => ({
        newCDPSession: vi.fn().mockResolvedValue({ send, detach }),
      }),
    } as unknown as Page;

    const placement = resolveHeadedWindowPlacement({
      platform: 'linux',
      env: { DISPLAY: ':0' },
      monitors: DUAL_MONITORS,
    });
    await applyHeadedWindowBounds(fakePage, placement);

    expect(send).toHaveBeenNthCalledWith(1, 'Browser.getWindowForTarget');
    expect(send).toHaveBeenNthCalledWith(2, 'Browser.setWindowBounds', {
      windowId: 42,
      bounds: { windowState: 'normal' },
    });
    expect(send).toHaveBeenNthCalledWith(3, 'Browser.setWindowBounds', {
      windowId: 42,
      bounds: { left: 620, top: 1010, width: 1320, height: 860 },
    });
    expect(detach).toHaveBeenCalledTimes(1);
  });
});
