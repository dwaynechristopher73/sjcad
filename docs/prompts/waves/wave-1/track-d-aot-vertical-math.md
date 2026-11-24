# Wave 1 — Track D (`AOT-MATH-1`): Ahead-of-Time Pure-Math Engines (`@sjcad/leather`, `@sjcad/horology`, `@sjcad/assembly`)

## Context
Read these files first before writing code:
- `docs/architecture/NORTH-STAR.md` (immutable charter: Leathercraft, Horology, Industrial Machinery verticals; canonical `mm` & 3 precision profiles)
- `docs/decisions/006-surfacing-and-leathercraft.md` (§3: stitch lines, hide materials)
- `docs/decisions/007-horology-and-assemblies.md` (§2–§4: ISO 53 / DIN 867 involute gear math, ISO 286 limits/fits, tolerance stack-up, `SE(3)` Lie-algebra mate solver)
- `docs/decisions/011-competitive-benchmarks-and-parity-gates.md` (metrics `L-01`, `L-02`, `H-01`–`H-05`, `A-02`)
- `docs/decisions/012-multi-team-wave-architecture.md` & `docs/prompts/waves/wave-1/WAVE-1-MANIFEST.md`
- `docs/architecture/OWNER-INPUTS.md` (§2, §3.1–§3.3, §7: `OR-01`, `OR-13`) & `docs/architecture/REFERENCE-SPECS.md` (§1.3, §2.1–§2.4)
- Existing scaffolded package entries: `packages/leather/src/index.ts`, `packages/horology/src/index.ts`, `packages/assembly/src/index.ts`

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-1-track-d` (inside isolated worktree `../sjcad-wave-1-track-d` or Swarm `workspace: "share"`).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/leather/src/**` & `packages/leather/tests/**`
  - `packages/horology/src/**` & `packages/horology/tests/**`
  - `packages/assembly/src/**` & `packages/assembly/tests/**`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-1-track-d.md`
- **Forbidden Shared Files (do not modify — Coordinator-only or owned by other Wave 1 tracks):**
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `packages/kernel/**`, `packages/interchange/**`, `packages/cam/**`, `packages/app/**`
  - Any `package.json`, `package-lock.json`, or `scripts/**`

---

## Goal
Based on the architecture and ownership boundaries above, implement three zero-dependency, 100% pure-TypeScript ahead-of-time mathematical foundation engines inside `@sjcad/leather`, `@sjcad/horology`, and `@sjcad/assembly` so Milestones `M4.3`, `M5.2`, `M6.1`, and `M6.2` inherit battle-tested, numerically verified domain math with zero `occt-wasm` or DOM dependencies.

## Technical Specification

### 1. `@sjcad/leather` (`packages/leather/src/`) — Stitch-Line Engine & Hide Library (`OR-01`, `OR-13`, `L-01`, `L-02`)
- **Stitch-Line Generator (`stitch-line.ts` — `OR-01`, `L-01`):**
  - Support both **machine sewing by SPI** (Cobra Class 4 range `3–22 spi`, exact `pitchMm = 25.4 / spi`, owner baseline & stepped presets from `OWNER-INPUTS.md` §3.3 and `REFERENCE-SPECS.md` §2.1: heavy belts/holsters `4–5 spi`, dress belts `5–7 spi`, thin wallets `6–8 spi`, watch straps `8–10 spi`) and **hand pricking irons** (`2.7, 3.0, 3.38, 3.85, 4.0, 5.0 mm` pitches; `french-slit`, `diamond`, `round` hole geometries with slant angle).
  - Support arbitrary 2D open/closed polylines & arc-sampled paths with exact arc-length parameterization, **corner-anchoring** (anchor stitch points at sharp corners above configurable turn-angle threshold, then redistribute inter-corner segments evenly with center-out symmetry), and edge-margin offset parameters (`3.0–3.5 mm` dress / `4.0–4.5 mm` heavy belts).
  - Verify `L-01`: arc-length spacing error `<= 0.01 mm` and exact deterministic hole count.
- **Hide Material & Tannage Library (`hide-library.ts` — `OR-13`):**
  - Model owner tanneries (**Horween**, **Wickett & Craig**, **Tasman**, **WYNY**), tannage classes (`veg-tan`, `veg-retan`), grain (`full-grain`, `top-grain`), leather weight conversion (`1 oz = 1/64 in ≈ 0.396875 mm`), and owner supplier tolerance bands: **`±0.5 oz (±0.2 mm)`** for split/skived panels and **`±1.0 oz (±0.4 mm)`** for full-weight unsplit hides.
  - Provide clearance/gusset allowance helpers (`computeThicknessBand(nominalOz, isSplit)`) and flag unmeasured stretch / wet-molding limits explicitly as `undefined` (`unmeasured` — awaiting `MEASUREMENT-KIT.md` Tests 3–4, never fabricated).

### 2. `@sjcad/horology` (`packages/horology/src/`) — ISO 286 Fits, Tolerance Stack-Up & ISO 53 Involute Gears (`H-04`, `H-05`, `H-01`–`H-03` Math)
- **Normative ISO 286 Limits & Fits Engine (`iso-286.ts` — `H-05`):**
  - Implement normative ISO 286-1 / ISO 286-2 tolerance grades (`IT5`–`IT18`) across nominal diameter steps `1–500 mm` (using geometric mean `D = sqrt(D_min * D_max)` and standard tolerance factor `i = 0.45 * cbrt(D) + 0.001 * D` µm with normative rounding) and fundamental deviations for key industrial/horology classes (`H7`, `H6`, `H8`, `g6`, `f7`, `h6`, `js6`, `k6`, `m6`, `n6`, `p6`, `s6`).
  - Return exact upper/lower deviations (`ES`/`EI` for holes, `es`/`ei` for shafts in `µm` and `mm`), min/max clearance or interference, and fit classification (`clearance` | `transition` | `interference`).
  - Include default horological friction-jewel press-fit helper (`holeDiameterMm = jewelOdMm - 0.01`, `OWNER-INPUTS.md` §3.6, flagged as default until per-diameter table).
- **Tolerance Stack-Up Analyzer (`tolerance-stack.ts` — `H-04`):**
  - Implement deterministic 1D linear stack-up analysis over signed contributors (`nominalMm`, `upperTolMm`, `lowerTolMm`, `direction: +1 | -1`, optional `processSigma` / `kFactor`):
    - **Worst-Case** (min, max, nominal, symmetric half-band),
    - **RSS & Modified RSS** (`k = 1.5` default Bender/shift factor),
    - **Process Capability** (`Cp`, `Cpk`, `Cpu`, `Cpl`) against caller-supplied `LSL`/`USL`.
  - Verify `H-04` closed-form accuracy `<= 1e-9`.
- **ISO 53 / DIN 867 Involute Gear Math (`involute-gear.ts` — `H-01`–`H-03` Foundation):**
  - Pure parametric involute tooth-profile math down to micro horology modules (`m = 0.05–10 mm`): reference/base/tip/root radii, profile shift `x`, involute function `inv(α) = tan(α) - α` + Newton-Raphson inverse `inv⁻¹(y)` (`<= 1e-12 rad`), operating pressure angle `α_w`, working center distance `a_w`, transverse contact ratio `ε_α`, undercut check (`z_min`), and exact analytic flank sampler `sampleInvoluteFlank(params, nPoints)` achieving `<= 1e-5 mm` deviation (`H-01` math gate) at 50 radii across `m = 0.05–10 mm`.

### 3. `@sjcad/assembly` (`packages/assembly/src/`) — `SE(3)` Lie Algebra & Core Mate Residuals (`A-02` Foundation)
- **Rigid-Body `SE(3)` / `SO(3)` Lie Algebra (`se3.ts`):**
  - Pure `Float64Array` / immutable matrix & twist math: Rodrigues `so(3)` exponential & logarithm (`expSO3`, `logSO3`, singularity-safe near `θ -> 0` via Taylor expansion and near `θ -> π`), exact `se(3)` exponential & logarithm (`expSE3`, `logSE3` with closed-form left Jacobian `J_l` and `J_l⁻¹`), compose/invert/transformPoint/transformVector, and right-perturbation numeric-vs-analytic Jacobian verifier.
- **Core Mate Residuals & Damped LM Micro-Solver (`mate-residuals.ts` — `A-02` Foundation):**
  - Implement exact geometric residual functions and analytic/right-perturbed `SE(3)` Jacobians for core rigid mates (`coincident`, `concentric`, `distance`, `angle`, `parallel`, `perpendicular`, `revolute`, `slider`, `cylindrical`, `rigid`) plus a pure-TS damped Levenberg-Marquardt rigid-chain solver verifying convergence to `<= 1e-6 mm` linear and `<= 1e-6 rad` angular residual (`A-02` horology target) on multi-part test chains.

## Non-Goals
- Do not add any external npm dependencies (`package.json` and `package-lock.json` remain untouched).
- Do not call `occt-wasm` or construct B-Rep solids (pure math engines only; OCCT extrusion/interference wiring lands in later milestones).
- Do not hardcode unverified NIHS 20-02 ogival lookup tables (gated by Pre-`M6.1` FH Standards Spike in `MASTER-ROADMAP.md`).
- Do not touch `packages/kernel/**`, `packages/interchange/**`, `packages/cam/**`, or `packages/app/**`.

## Verification Protocol
- Name ADR `011` Vitest tests starting with their exact metric IDs where applicable (`L-01`, `H-04`, `H-05`, `A-02`).
- Run:
  ```bash
  npm run typecheck
  npm run test:unit
  npm run build
  npm run check:bundle
  ```
- Confirm `git diff --name-only main..HEAD` touches **only** your Owned Allowlist.
- **70% Context Ceiling:** If approaching ~70% context before full completion, stop new sub-tasks, ensure the worktree compiles cleanly, commit WIP on `feat/wave-1-track-d`, write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-1-track-d.md`, and stop cleanly.

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run typecheck && npm run test:unit && npm run check:bundle` pass with `0` failures/skips: `L-01` stitch spacing `<= 0.01 mm` (both Cobra SPI `3–22` and pricking irons `2.7–5.0 mm`), `H-04` stack-up `<= 1e-9`, `H-05` ISO 286 `H7/g6`, `H7/f7`, `H7/p6` exact normative table match across `1–500 mm`, ISO 53 involute flank error `<= 1e-5 mm` down to `m = 0.05 mm`, and `A-02` `SE(3)` mate solver `<= 1e-6 mm` / `<= 1e-6 rad`.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `packages/kernel/tests/boundaries.test.ts` passes (zero `occt-wasm`/DOM/`three`/@sjcad/app imports across `@sjcad/leather`, `@sjcad/horology`, `@sjcad/assembly`), `expSE3(logSE3(T))` round-trips cleanly at `θ = 0`, `θ = 1e-9`, and `θ = π` without `NaN`, and `git diff --name-only main..HEAD` touches zero Forbidden Shared Files.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Out-of-range SPI (`< 3` or `> 22`), out-of-range ISO 286 diameter (`<= 0` or `> 500 mm`), non-positive gear module/undercut violation, or conflicting rigid mates throw or return structured diagnostics instead of silently producing `NaN`, and unmeasured hide stretch/wet-molding values remain explicitly `undefined` rather than fabricated.
