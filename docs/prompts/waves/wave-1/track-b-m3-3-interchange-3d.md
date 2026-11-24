# Wave 1 — Track B (`M3.3`): 3D Interchange (CAx-IF STEP AP242, Shrink STL/3MF & Bridgeport DRO Setup Sheets)

## Context
Read these files first before writing code:
- `docs/architecture/NORTH-STAR.md` (immutable charter: canonical `mm`, Tier-1 STEP AP214/AP242 + companion setup sheets)
- `docs/decisions/008-manufacturing-and-cam.md` (§3: XCAF STEP export + Companion Manufacturing Setup Sheet)
- `docs/decisions/011-competitive-benchmarks-and-parity-gates.md` (metrics `X-01`, `X-02`, `X-04`, `X-09`, `X-10`, `X-11` STEP, `P-13`)
- `docs/decisions/012-multi-team-wave-architecture.md` & `docs/prompts/waves/wave-1/WAVE-1-MANIFEST.md`
- `docs/architecture/OWNER-INPUTS.md` (§2, §3.5, §7: `OR-03`, `OR-04`) & `docs/architecture/REFERENCE-SPECS.md` (§4.4, §6)
- `packages/kernel/src/port/brep-kernel.ts` and `packages/kernel/src/adapter/occt-wasm-kernel.ts`

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-1-track-b` (inside isolated worktree `../sjcad-wave-1-track-b` or Swarm `workspace: "share"`).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/interchange/src/3d/**` (export your public API from `packages/interchange/src/3d/index.ts`)
  - `packages/interchange/tests/3d/**`
  - `packages/kernel/src/port/brep-kernel.ts` (strictly additive read-only/export XCAF port methods & types if needed; do not break existing method signatures)
  - `packages/kernel/src/adapter/occt-wasm-kernel.ts` (strictly additive XCAF adapter implementation using `checkpoint()`/`releaseSince(mark)` for read-only export/import hygiene)
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-1-track-b.md`
- **Forbidden Shared Files (do not modify — Coordinator-only or owned by other Wave 1 tracks):**
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `packages/interchange/src/index.ts`, `packages/interchange/src/2d/**`, `packages/interchange/tests/2d/**`, `packages/interchange/package.json`, `package-lock.json`
  - `packages/kernel/src/index.ts`, `packages/kernel/src/document/**`, `packages/kernel/src/sketch/**`, `packages/kernel/src/bench/**`, `packages/kernel/tests/**`
  - `packages/leather/**`, `packages/horology/**`, `packages/assembly/**`, `packages/cam/**`, `packages/app/**`, root `package.json`, `scripts/**`

---

## Goal
Based on the architecture and ownership boundaries above, implement SJ Cad's headless Tier-1 3D interchange suite in `packages/interchange/src/3d/` (plus any minimal additive XCAF port methods on `BRepKernel`): TypeScript STEP AP242 CAx-IF geometric validation property post-processor, watertight binary/ASCII STL and 3MF exporters with per-alloy casting shrink-scale presets, companion manufacturing setup sheets (JSON + printable Markdown including Bridgeport Series I manual knee-mill DRO hole-coordinate tables), and verified STEP AP203/AP214/AP242 round-trip & editable body import coverage passing `X-01`, `X-02`, `X-04`, `X-09`, `X-10`, `X-11` (STEP), and `P-13`.

## Technical Specification

1. **STEP AP242 CAx-IF Geometric Validation Property Post-Processor (`cax-if-postprocessor.ts` — `X-02`):**
   - Pure headless TypeScript post-processor operating on canonical STEP AP242 text (zero `occt-wasm` imports in `packages/interchange`).
   - Inject valid ISO-10303-21 / CAx-IF GVP v4.6 entities (`PROPERTY_DEFINITION`, `PROPERTY_DEFINITION_REPRESENTATION`, `REPRESENTATION`, `MEASURE_REPRESENTATION_ITEM`, `CARTESIAN_POINT`) encoding exact `volume` (`mm³`), `surface_area` (`mm²`), and `centroid` (`[x, y, z]` `mm`) linked to the exported product definition without corrupting existing entity IDs (allocate monotonically after `maxExistingEntityId + 1`).
   - Provide a companion parser `extractCaxIfValidationProperties(stepText)` verifying round-trip self-consistency within `<= 1e-6` relative error.

2. **Per-Alloy Casting Shrink-Scale Presets & Watertight STL / 3MF Exporters (`shrink-presets.ts`, `stl-exporter.ts`, `threemf-exporter.ts` — `OR-03`, `X-10`, `G-05`):**
   - **Casting Shrink Presets (`OR-03`):** Encode reference defaults from `REFERENCE-SPECS.md` §6 (`C83600`/`C85700`/`C95400`/`C65500` copper alloys `× 1.0156`, stainless `316L`/`17-4PH` `× 1.0215`, sterling silver `925` `× 1.030`, pewter/britannia `× 1.0045`, zinc/Zamak `× 1.0115`, plus `none` `× 1.0` and custom per-axis override `(sx, sy, sz)` for resin DLP calibration), tagging reference defaults clearly as `source: 'reference-default'` until overridden by shop test-bar measurements.
   - **Watertight STL (`binary` and `ASCII`) & 3MF (`application/vnd.ms-package.3dmanufacturing-3dmodel+xml`):**
     - Consume `TessellatedMesh` from `@sjcad/kernel` (`mm` units, deterministic triangle/vertex formatting, optional shrink scale applied cleanly around origin or part centroid).
     - Implement a minimal, zero-dependency, deterministic ZIP writer (stored/CRC-32 entries with fixed DOS timestamp so output is byte-deterministic) emitting spec-compliant `[Content_Types].xml`, `_rels/.rels`, and `3D/3dmodel.model` (`unit="millimeter"`).
     - Provide a headless watertightness verifier `auditMeshWatertightness(mesh)` verifying `0` open boundary edges, `0` non-manifold edges, `0` degenerate triangles, and consistent outward normals. Honor resin-printer chord defaults (`0.005–0.012 mm`, `REFERENCE-SPECS.md` §4.4).

3. **Companion Manufacturing Setup Sheet + Manual Knee-Mill DRO Table (`setup-sheet.ts` — `X-04`, `OR-04`):**
   - Define immutable schema `ManufacturingSetupSheet` (`schemaVersion: '1.0.0'`) keyed by exact XCAF body/face names carrying:
     - Document precision profile (`horology`/`machining`/`leather`), raw stock dimensions & material grade, WCS/datum origin (`G54`–`G59` or manual DRO zero `X=0, Y=0, Z=0`), critical tolerance callouts, and tool/operation list.
     - **Bridgeport Series I Manual Knee-Mill DRO Section (`OR-04`):** Deterministic hole-coordinate table computed relative to a chosen datum origin (hole ID, `X` mm/in, `Y` mm/in, diameter, depth, through/blind flag, drill/ream/tap callout, sequence ordered deterministically to minimize backlash/travel) — strictly no G-code for manual knee-mill sheets.
   - Emit both deterministic JSON (`serializeSetupSheetJson`) and clean printable shop Markdown (`renderSetupSheetMarkdown`).

4. **Thin Additive XCAF STEP Port & Round-Trip / Import Verification (`step-roundtrip.ts` — `X-01`, `X-09`, `X-11`, `G-05`, `P-13`):**
   - If `BRepKernel` needs XCAF named-body / hierarchy export or import (`exportXcafStep`, `importXcafStep`), add minimal additive methods to `packages/kernel/src/port/brep-kernel.ts` and `packages/kernel/src/adapter/occt-wasm-kernel.ts` (wrapping read-only exports in `checkpoint()`/`releaseSince(mark)` and releasing all temporary handles in `finally` blocks so `getActiveShapeCount() === 0 && getWasmShapeCount() === 0`).
   - Verify in `packages/interchange/tests/3d/`:
     - `X-01`: 30 exported STEP models across `AP203`, `AP214`, `AP242` pass header/syntax audit and re-import cleanly with `0` errors.
     - `X-02`: CAx-IF validation properties written & self-consistent `<= 1e-6` relative error.
     - `X-09`: STEP export -> import -> export idempotence (`<= 1e-6 mm` geometric equality and byte-identical 2nd pass).
     - `X-10`: Binary/ASCII STL & 3MF watertight (`0` open edges), chord error `<=` setting, shrink scale verified quantitatively.
     - `X-11`: 20-case STEP editable body import geometry error `<= 1e-6 mm` (volume/bounds/centroid match + valid downstream boolean/fillet edit on imported solid).

## Non-Goals
- Do not add any external npm dependencies (`package.json` and `package-lock.json` remain untouched).
- Do not edit `packages/app/**`, `packages/interchange/src/2d/**`, `packages/interchange/src/index.ts`, or `packages/kernel/src/index.ts`.
- Do not implement native STEP PMI (`XCAFDoc_DimTolTool` is absent in `occt-wasm@5.18.1`; `X-04` stays `DECLARED-GAP` mitigated by companion setup sheets).

## Verification Protocol
- Name ADR `011` Vitest tests starting with their exact metric IDs (`X-01`, `X-02`, `X-09`, `X-10`, `X-11`, `P-13`) and verify `getActiveShapeCount() === 0 && getWasmShapeCount() === 0` after every OCCT test.
- Run:
  ```bash
  npm run typecheck
  npm run test:unit
  npm run build
  npm run check:bundle
  ```
- Confirm `git diff --name-only main..HEAD` touches **only** your Owned Allowlist.
- **70% Context Ceiling:** If approaching ~70% context before full completion, stop new sub-tasks, ensure the worktree compiles cleanly, commit WIP on `feat/wave-1-track-b`, write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-1-track-b.md`, and stop cleanly.

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run typecheck && npm run test:unit && npm run check:bundle` pass with `0` failures/skips, verifying `X-01` (30 STEP exports/re-imports), `X-02` (CAx-IF GVP `<= 1e-6`), `X-09` (2-pass STEP idempotence), `X-10` (watertight STL/3MF + `OR-03` shrink presets), `X-11` (20-case STEP editable import `<= 1e-6 mm`), and `OR-04` (deterministic Bridgeport DRO hole table JSON + Markdown).
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `packages/kernel/tests/boundaries.test.ts` passes (zero `occt-wasm` imports inside `packages/interchange`), `P-13` asserts `getActiveShapeCount() === 0 && getWasmShapeCount() === 0`, and `git diff --name-only main..HEAD` contains zero Forbidden Shared Files.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Passing a non-watertight mesh (with an intentionally deleted triangle) to `auditMeshWatertightness` reports exact open boundary edge count `> 0`, passing malformed STEP text to the CAx-IF post-processor throws a typed error without corrupting entities, and reference shrink presets explicitly report `source: 'reference-default'` rather than claiming shop-measured certainty.
