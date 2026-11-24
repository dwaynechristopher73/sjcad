/**
 * SJ Cad — Zero-Behavior-Change ESLint Baseline (`HARDEN-4`, ADR 013 §5 / Q-04)
 *
 * Captured against clean `main` commit `4004c79` on `2026-11-24`.
 * Total baselined pre-existing findings: 6 errors, 0 warnings across 4 files.
 *
 * Governance:
 * - Zero runtime behavior changes were made in `HARDEN-4` (`git diff packages/ * /src/` empty).
 * - Only the exact pre-existing rule on each specific legacy file is suppressed below;
 *   all other rules (including type-aware `no-floating-promises` & `no-misused-promises`)
 *   remain strictly enforced on every file in the workspace.
 * - Ratchet-down only: entries may be removed as touched files are cleaned up, never expanded.
 */

export const eslintBaselineOverrides = [
  {
    // Baseline: 2 `no-fallthrough` findings at lines 775, 817 (commit 4004c79).
    // Exhaustive inner `switch (def.kind)` returns in all union branches; syntax-only
    // `no-fallthrough` does not model TypeScript discriminated-union exhaustiveness.
    name: 'sjcad/baseline/m3-construct-drafts',
    files: ['packages/app/src/ui/m3-construct-drafts.ts'],
    rules: {
      'no-fallthrough': 'off',
    },
  },
  {
    // Baseline: 2 `no-fallthrough` findings at lines 307, 321 (commit 4004c79).
    // Exhaustive inner `switch (def.kind)` returns in all union branches.
    name: 'sjcad/baseline/document-session',
    files: ['packages/kernel/src/document/document-session.ts'],
    rules: {
      'no-fallthrough': 'off',
    },
  },
  {
    // Baseline: 1 `prefer-const` finding at line 192 (`let compoundId`, commit 4004c79).
    name: 'sjcad/baseline/box-kernel-test',
    files: ['packages/kernel/tests/box-kernel.test.ts'],
    rules: {
      'prefer-const': 'off',
    },
  },
  {
    // Baseline: 1 `no-control-regex` finding at line 65 (commit 4004c79).
    // Intentional ASCII control-character rejection (`\x00-\x1f\x7f`) matching `git check-ref-format`.
    name: 'sjcad/baseline/wave-worktrees',
    files: ['scripts/wave-worktrees.mjs'],
    rules: {
      'no-control-regex': 'off',
    },
  },
];
