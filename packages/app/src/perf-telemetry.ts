/**
 * Opt-in, zero-overhead Web Performance API telemetry gated strictly by `?sjcad_perf=1`.
 * Uses standard `performance.mark` / `performance.measure` with zero `window.__*` globals.
 */
export function isPerfModeEnabled(): boolean {
  if (typeof window === 'undefined' || typeof window.location?.search !== 'string') {
    return false;
  }
  if (!window.location.search.includes('sjcad_perf')) {
    return false;
  }
  try {
    return new URLSearchParams(window.location.search).get('sjcad_perf') === '1';
  } catch {
    return false;
  }
}

export function recordPerfMark(name: string): void {
  if (!isPerfModeEnabled()) {
    return;
  }
  if (typeof performance === 'undefined' || typeof performance.mark !== 'function') {
    return;
  }
  try {
    performance.mark(name);
  } catch {
    // Non-fatal in constrained test/browser contexts.
  }
}

export function recordPerfDuration(name: string, durationMs: number): void {
  if (!isPerfModeEnabled()) {
    return;
  }
  if (
    !Number.isFinite(durationMs) ||
    typeof performance === 'undefined' ||
    typeof performance.measure !== 'function'
  ) {
    return;
  }
  try {
    performance.measure(name, { start: 0, duration: Math.max(0, durationMs) });
  } catch {
    // Non-fatal in constrained test/browser contexts.
  }
}
