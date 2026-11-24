# SJ Cad — Headless V8 Coverage Baseline (`Q-02`, ADR 013 §2)

> **Governance (ADR 013 Owner Q4):** All figures below come from real `npm run test:coverage` executions (`vitest@4.1.12` + `@vitest/coverage-v8@4.1.12`). Coverage floors are **ratchet-upward-only** — never fabricated ahead of measurement and never weakened.

## Recorded Baselines

| Date | Commit | Host | Scope | Statements | Branches | Functions | Lines | Artifact |
| :--- | :---: | :---: | :--- | ---: | ---: | ---: | ---: | :--- |
| 2026-11-24 | `bee0cd2` | `desktop` | 6 headless packages (initial) | 84.84% (5844/6888) | 71.48% (2898/4054) | 97.08% (498/513) | 84.71% (5575/6581) | Pre-hardening run |
| 2026-11-24 | `de40da0` | `desktop` | 6 headless packages (`HARDEN-1` final) | **88.94%** (6126/6888) | **80.88%** (3279/4054) | **98.25%** (504/513) | **88.94%** (5853/6581) | [`2026-11-24-de40da0-headless.json`](./2026-11-24-de40da0-headless.json) |
| 2026-11-24 | `d1a17b2` | `desktop` | `@sjcad/app` Tier-A (9 modules, `HARDEN-2`) | **98.39%** (2263/2300) | **92.29%** (1641/1778) | **99.62%** (265/266) | **99.09%** (2172/2192) | [`2026-11-24-d1a17b2-app.json`](./2026-11-24-d1a17b2-app.json) |
| 2026-11-24 | `d1a17b2` | `desktop` | `@sjcad/app` Full Package (all 24 modules) | 28.27% (2263/8005) | 35.11% (1641/4674) | 23.81% (265/1113) | 28.50% (2172/7621) | [`2026-11-24-d1a17b2-app.json`](./2026-11-24-d1a17b2-app.json) |

## Per-Package Breakdown (`de40da0`)

| Package | Statements | Branches | Functions | Lines |
| :--- | ---: | ---: | ---: | ---: |
| `@sjcad/kernel` | 88.92% (6116/6878) | 80.86% (3274/4049) | 98.23% (499/508) | 88.92% (5843/6571) |
| `@sjcad/interchange` | 100.00% (2/2) | 100.00% (1/1) | 100.00% (1/1) | 100.00% (2/2) |
| `@sjcad/leather` | 100.00% (2/2) | 100.00% (1/1) | 100.00% (1/1) | 100.00% (2/2) |
| `@sjcad/horology` | 100.00% (2/2) | 100.00% (1/1) | 100.00% (1/1) | 100.00% (2/2) |
| `@sjcad/assembly` | 100.00% (2/2) | 100.00% (1/1) | 100.00% (1/1) | 100.00% (2/2) |
| `@sjcad/cam` | 100.00% (2/2) | 100.00% (1/1) | 100.00% (1/1) | 100.00% (2/2) |
| **Combined Headless Total** | **88.94% (6126/6888)** | **80.88% (3279/4054)** | **98.25% (504/513)** | **88.94% (5853/6581)** |

## `@sjcad/app` Tier-A Per-File Breakdown (`d1a17b2`, `HARDEN-2`)

| Module | Statements | Branches | Functions | Lines |
| :--- | ---: | ---: | ---: | ---: |
| `src/ui/state.ts` | 99.68% (311/312) | 96.04% (315/328) | 100.00% (40/40) | 99.66% (292/293) |
| `src/sketch/sketch-session.ts` | 98.25% (844/859) | 90.93% (511/562) | 98.89% (89/90) | 98.32% (817/831) |
| `src/sketch/sketch-snapping.ts` | 98.97% (192/194) | 95.28% (121/127) | 100.00% (4/4) | 98.96% (191/193) |
| `src/worker/protocol.ts` *(type-only)* | 100.00% (0/0) | 100.00% (0/0) | 100.00% (0/0) | 100.00% (0/0) |
| `src/worker/cad-client.ts` | 97.39% (112/115) | 97.01% (65/67) | 100.00% (25/25) | 97.39% (112/115) |
| `src/persistence/autosave-store.ts` | 100.00% (117/117) | 100.00% (36/36) | 100.00% (31/31) | 100.00% (109/109) |
| `src/viewport/camera-views.ts` | 100.00% (38/38) | 65.38% (17/26) | 100.00% (5/5) | 100.00% (38/38) |
| `src/ui/m3-construct-drafts.ts` | 96.59% (453/469) | 90.54% (402/444) | 100.00% (50/50) | 100.00% (420/420) |
| `src/ui/m3-dressing-drafts.ts` | 100.00% (196/196) | 92.55% (174/188) | 100.00% (21/21) | 100.00% (193/193) |
| **Tier-A Subtotal (9 Modules)** | **98.39% (2263/2300)** | **92.29% (1641/1778)** | **99.62% (265/266)** | **99.09% (2172/2192)** |
| **Full `@sjcad/app` Total (24 Modules)** | **28.27% (2263/8005)** | **35.11% (1641/4674)** | **23.81% (265/1113)** | **28.50% (2172/7621)** |

*Note: Remaining 15 `@sjcad/app` modules are Tier-B/Tier-C browser/WebGL/DOM-bound modules verified by Playwright E2E and ADR `013` Layer 2 scripted hands-on visual tests.*

## `@sjcad/kernel` Per-File Coverage (`de40da0` vs Initial `bee0cd2`)

Highlights from `HARDEN-1` pure-TS mutant-killing tests (`packages/kernel/tests/mutation-hardening.test.ts`, `+30` tests, `~55 ms`):
- `src/document/document-persistence.ts`: jumped from `51.77%` lines / `40.00%` branches to near-complete coverage (see exact JSON in [`2026-11-24-de40da0-headless.json`](./2026-11-24-de40da0-headless.json)).
- `src/topology/topology-naming.ts`, `src/datum/datum-geometry.ts`, `src/precision/precision-profile.ts`, `src/document/feature-registry.ts`: lifted combined headless branch coverage by **`+9.40%`** (`71.48%` -> `80.88%`) and line coverage by **`+4.23%`** (`84.71%` -> `88.94%`).

## How to Run Locally & in CI
- **Local:** `npm run test:coverage` (runs `scripts/run-coverage.mjs` across all 6 headless packages + `@sjcad/app` Tier-A/full breakdown, writes `coverage/coverage-summary.json` and `coverage/coverage-summary.md`).
- **CI:** `.github/workflows/ci.yml` runs a parallel `coverage` job on every push/PR (`ubuntu-latest`, Node 22, 10-minute timeout), posts `coverage/coverage-summary.md` to `$GITHUB_STEP_SUMMARY`, and uploads `coverage-summary.json` as an artifact (`14` days retention).
