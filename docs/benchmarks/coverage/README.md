# SJ Cad — Headless V8 Coverage Baseline (`Q-02`, ADR 013 §2)

> **Governance (ADR 013 Owner Q4):** All figures below come from real `npm run test:coverage` executions (`vitest@4.1.12` + `@vitest/coverage-v8@4.1.12`). Coverage floors are **ratchet-upward-only** — never fabricated ahead of measurement and never weakened.

## Recorded Baselines

| Date | Commit | Host | Scope | Statements | Branches | Functions | Lines | Artifact |
| :--- | :---: | :---: | :--- | ---: | ---: | ---: | ---: | :--- |
| 2026-11-24 | `bee0cd2` | `desktop` | 6 headless packages (initial) | 84.84% (5844/6888) | 71.48% (2898/4054) | 97.08% (498/513) | 84.71% (5575/6581) | Pre-hardening run |
| 2026-11-24 | `de40da0` | `desktop` | 6 headless packages (`HARDEN-1` final) | **88.94%** (6126/6888) | **80.88%** (3279/4054) | **98.25%** (504/513) | **88.94%** (5853/6581) | [`2026-11-24-de40da0-headless.json`](./2026-11-24-de40da0-headless.json) |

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

*Note: `@sjcad/app` unit coverage will be added in `HARDEN-2` (`Q-02` Phase 2).*

## `@sjcad/kernel` Per-File Coverage (`de40da0` vs Initial `bee0cd2`)

Highlights from `HARDEN-1` pure-TS mutant-killing tests (`packages/kernel/tests/mutation-hardening.test.ts`, `+30` tests, `~55 ms`):
- `src/document/document-persistence.ts`: jumped from `51.77%` lines / `40.00%` branches to near-complete coverage (see exact JSON in [`2026-11-24-de40da0-headless.json`](./2026-11-24-de40da0-headless.json)).
- `src/topology/topology-naming.ts`, `src/datum/datum-geometry.ts`, `src/precision/precision-profile.ts`, `src/document/feature-registry.ts`: lifted combined headless branch coverage by **`+9.40%`** (`71.48%` -> `80.88%`) and line coverage by **`+4.23%`** (`84.71%` -> `88.94%`).

## How to Run Locally & in CI
- **Local:** `npm run test:coverage` (runs `scripts/run-coverage.mjs` across all 6 headless packages, writes `coverage/coverage-summary.json` and `coverage/coverage-summary.md`).
- **CI:** `.github/workflows/ci.yml` runs a parallel `coverage` job on every push/PR (`ubuntu-latest`, Node 22, 10-minute timeout), posts `coverage/coverage-summary.md` to `$GITHUB_STEP_SUMMARY`, and uploads `coverage-summary.json` as an artifact (`14` days retention).
