# ADR 024: SJ Cad Platform & Science Manual, Executable Calculation Audit, and Offline PWA Delivery (`OR-18`)

- **Status:** Accepted (Side-Track Architecture & Verification Standard — `OR-18`; renumbered from draft `ADR 021` / `OR-15` per [ADR 022](./022-wave-12-v1-1-architecture.md) §1 registry lock)
- **Date:** 2026-11-28 (Rebased onto `v1.0.0` GA 2026-11-30)
- **Milestone:** Cross-Cutting Documentation, Metrology & Long-Term Accuracy Assurance (`v1.0.0` GA & Beyond)
- **Depends On:** [NORTH-STAR.md](../architecture/NORTH-STAR.md), [MEASUREMENT-KIT.md](../architecture/MEASUREMENT-KIT.md), [ADR 009](./009-live-browser-and-ci-verification.md), [ADR 011](./011-competitive-benchmarks-and-parity-gates.md), [ADR 012](./012-multi-team-wave-architecture.md), [ADR 013](./013-test-strength-gates.md), [ADR 019](./019-v1-production-hardening-p18-reclamation-and-wave-9-architecture.md), [ADR 021](./021-wave-11-scorecard-closure-and-v1-ga.md), [ADR 022](./022-wave-12-v1-1-architecture.md)
- **Bundle & Invariant Lock:** `docs/architecture/NORTH-STAR.md` remains **100% immutable**. `scripts/check-bundle-size.mjs` (`P-18 <= 500,000 B` JS Brotli `q=11`, `<= 5,000,000 B` WASM) remains **100% immutable**. The manual adds **`+0 B`** to `packages/app/dist/assets/*.js`, keeps **`dist/sw.js < 5,000 B`**, and makes **`0` pixel changes** to Layer 2 golden baselines (`64/64` untouched).

---

## 1. Context & Problem Statement

SJ Cad (`v1.0.0`) now implements seven full packages across three demanding physical manufacturing verticals (**Leathercraft**, **Industrial Machinery**, and **Mechanical Horology**) plus multi-axis CAM and 8-dialect CNC post-processing. Existing documentation (`docs/USER-GUIDE.md`, `docs/research/R1`–`R15`, `docs/analysis/A1`–`A8`, and ADRs `001`–`022`) captures *workflow quickstarts* and *historical design rationale*, but leaves two structural gaps identified by the owner (`OR-18`):

1. **No Single Complete Platform & Science Reference:** Operators, engineers, and future autonomous sessions lack one authoritative manual covering **every workbench tab, architecture layer, and the exact mathematical/physical derivations behind every calculation** in SJ Cad.
2. **No Living Accuracy & Root-Cause Audit Mechanism:** Prose manuals silently rot when code changes. When a physical part comes off a laser, press brake, casting flask, or CNC mill out of spec today or two years from now, we need a **traceable, executable link** between:
   - the physical symptom,
   - the governing mathematical equation & assumptions (`EQ-*`),
   - its standards/calibration provenance (`exact-analytical`, `normative`, `empirical-calibrated`, `reference-default`),
   - the exact TypeScript source file & exported symbol, and
   - an automated CI Vitest test that re-verifies every documented equation against the live headless packages on every build.

---

## 2. Decisions

### 2.1 Modular Markdown Manual (`docs/manual/`)
The canonical source of truth for the manual lives in Git-native Markdown under `docs/manual/`:

| File | Coverage |
| :--- | :--- |
| `docs/manual/README.md` | Master index, architecture map, provenance legend, and how to use the manual as an accuracy/audit tool |
| `docs/manual/01-platform-architecture-and-precision.md` | 7-package headless topology, Web Worker RPC (45 commands), WASM arena, precision profiles, exact units, parameter DAG, persistence, FSA, PWA, and PDQ |
| `docs/manual/02-workbench-and-3d-modeling.md` | Complete 9-tab Ribbon UI, 21-constraint 2D Dogleg/LM + sparse `LDL^T` solver, NURBS/surface analysis, persistent topology naming, and B-Rep adapter |
| `docs/manual/03-leathercraft-and-surface-unrolling.md` | 4-tier `UnrollSrf`/`Squish` differential geometry (developability, analytic, ruled-hinge, LSCM + asymmetric ARAP, `SquishBack`), stitch/SPI, hide library, product templates, and exact Minkowski NFP/IFP nesting |
| `docs/manual/04-assemblies-machinery-and-sheet-metal.md` | `SO(3)/SE(3)` Lie algebra, 19-mate KKT active-set solver, Steiner inertia rollup, 3-stage B-Rep interference, sheet-metal bend/hem/DFM math, ISO 68-1 threads, bearings, and structural profiles |
| `docs/manual/05-horology-gears-fits-and-kinematics.md` | ISO 53 involute & NIHS-20-02 epicycloidal/ogival gears, normative ISO 286 limits/fits, friction jewels, 1D/3D WC/RSS/`Cp`/`Cpk` tolerance stacks, gear trains, 3 escapements, 48-month perpetual calendar, and VDA 4955 |
| `docs/manual/06-interchange-and-physical-manufacturing.md` | 1:1 SVG/kerf, DXF R12/AC1015, HPGL `40 plu/mm`, drag/tangential knife kinematics, clicker-die 0-kerf & press tonnage, tiled pass-through, HLR, CAx-IF STEP, watertight STL/3MF, casting shrink, and Bridgeport DRO |
| `docs/manual/07-cam-toolpaths-simulation-and-posts.md` | Feeds/speeds, 2.5D adaptive engagement & helical ramping, 3-axis hybrid drop-cutter & scallop height, 5-axis trunnion FK/IK & swarf/surface, Z-Map & Tri-Dexel collision, 8 post dialects, and independent `C-07` back-plot |
| `docs/manual/08-calibration-accuracy-audit-and-diagnostics.md` | Shop Calibration Tests 1–6 math, Master "Why Is My Physical Part Off?" Root-Cause Playbook, Executable Science Audit workflow, and change-control governance |
| `docs/manual/formula-registry.json` | Machine-readable canonical ledger of all `EQ-*` equations, provenance tags, source files, exported symbols, tests, and worked numerical examples |

### 2.2 Stable Formula IDs (`EQ-*`) & Provenance Classification
Every calculation in SJ Cad is assigned a permanent, grep-able Formula ID (`EQ-<DOMAIN>-<NNN>`) carrying one of four explicit provenance tags:

| Tag | Meaning | Adjustment Rule |
| :--- | :--- | :--- |
| **`exact-analytical`** | Closed-form geometry, algebra, kinematics, or IEEE-754 exact unit identity (e.g., `1 in = 25.4 mm`, Rodrigues `expSO3`, Steiner inertia tensor) | Never weakened or approximated arbitrarily; bugs require mathematical proof + regression test |
| **`normative`** | Published engineering standard table or governing equation (`ISO 286-1:2010`, `ISO 53`, `ISO 68-1`, `VDA 4955`, `ISO 10303-21 CAx-IF`) | Changes must cite the normative clause/edition |
| **`empirical-calibrated`** | Physical-process model driven by owner-measured shop data (`ShopCalibrationProfileV1`, Measurement Kit Tests 1–6: kerf, casting shrink, leather stretch, K-factor, CNC coupon) | Shop adjustments update calibration data (zero code edits); model changes require re-verification |
| **`reference-default`** | Industry-standard starter value shipped transparently until replaced by owner measurement or licensed table (`NIHS_20_02_CLASSICAL_REFERENCE`, starter feeds/speeds, reference K-factors, default jewel interference `0.010 mm`) | Explicitly badged as uncalibrated/unverified until owner supplies real table or measurement |

### 2.3 Executable Science Audit (`npm run manual:audit` + CI Vitest Gate)
To prevent manual drift and guarantee calculations stay true over time:
1. **`packages/app/tests/manual-science-audit.test.ts`** runs automatically inside `npm run test:unit` and `npm run verify`:
   - Parses `docs/manual/formula-registry.json` and verifies schema integrity, unique IDs, valid provenance tags, and that every `EQ-*` ID appears in its declared chapter Markdown file.
   - Verifies every referenced `sourceFiles` path and `verificationTests` path exists on disk and every declared `exportedSymbols` identifier is actually exported from its source file.
   - **Live Numerical Execution:** Imports the live workspace packages (`@sjcad/kernel`, `@sjcad/leather`, `@sjcad/interchange`, `@sjcad/assembly`, `@sjcad/horology`, `@sjcad/cam`) and executes worked numerical audit assertions across every domain to prove the live code matches the documented equations to machine/profile precision (`1e-12` to `1e-5` mm).
2. **`scripts/build-manual.mjs`** (`npm run manual:build` and wired into `vite build` before `sjcadPwaSwPlugin`):
   - Zero external npm dependencies (Node >= 22 built-ins only).
   - Deterministically compiles `docs/manual/*.md` + `docs/manual/formula-registry.json` into a single, self-contained, searchable, offline HTML manual at `packages/app/dist/manual.html` (zero external CDN requests, COOP/COEP compliant).
   - Because `manual.html` is emitted at `dist/manual.html` (not under `dist/assets/*.js`), **`P-18` JS Brotli size impact is strictly `+0 B`**.
3. **Offline PWA Precaching (`packages/app/pwa-sw-plugin.ts`):**
   - Extends `collectPrecacheUrls()` to include `'/manual.html'` whenever `manual.html` is present in `dist` (preserving 100% backward compatibility when absent).
   - Routes offline browser navigation (`request.mode === 'navigate'`) for `'/manual.html'` to cached `'/manual.html'` with mandatory COOP/COEP headers, keeping `dist/sw.js < 5,000 B`.

### 2.4 Change-Control Governance ("Knowing Why")
- Any future PR that alters a mathematical formula, tolerance threshold, default preset, or physical conversion factor in `packages/*/src/` **MUST** in the same PR:
  1. Update the corresponding `EQ-*` entry in `docs/manual/formula-registry.json` and chapter prose with the exact mathematical or physical reason for the adjustment.
  2. Pass `packages/app/tests/manual-science-audit.test.ts` and `npm run verify` with zero weakened tolerances.
  3. Pass dual `@jay` QA and `@hamilton` Metrology & Conversion sign-off.

---

## 3. Consequences

- **Positive:** Every user and agent can inspect both *how to operate* every feature of SJ Cad and *why every number is what it is*, online or 100% offline in the shop (`/manual.html`), backed by executable CI checks.
- **Zero Runtime Overhead:** `+0 B` added to `P-18` JS assets; `0` changes to main app runtime or Layer 2 golden PNGs; zero new npm dependencies.
- **Maintenance Contract:** Adding a new formula-bearing capability in Wave 10+ requires registering its `EQ-*` ID in `formula-registry.json` and adding its numerical check to `manual-science-audit.test.ts`.
