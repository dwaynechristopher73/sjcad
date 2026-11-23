# R6 — Competitive Capability Baseline, CAD Benchmark Criteria & Parity Targets

- **Phase:** External read-only review, requested by the repo owner on 2026-11-23
- **Author:** Claude (Anthropic), acting as `@researcher` from outside the repo. Nothing in the repo was modified; this file is delivered for the owner to commit.
- **Target ADR:** `docs/decisions/011-competitive-benchmarks-and-parity-gates.md` (proposed)
- **Aligned with:** `NORTH-STAR.md`, `MASTER-ROADMAP.md`, `CURRENT-STATE.md` (`main` `fd724f5`, `M3.1c-1` active), ADRs `001`, `004`–`010`
- **Evidence base:** repo docs in §7.1, web sources in §7.2 (retrieved 2026-11-23)

**How to read this file**

| Tag | Meaning |
| :--- | :--- |
| `[A]` | Verified this session against a vendor or standards document (URL in §7.2). |
| `[B]` | Widely documented product behavior from the reviewer's training knowledge. Not re-verified this session. Treat as `Unverified — needs spike` before quoting as fact. |
| `[C]` | No public figure exists. The target is SJ Cad-set. |

| Tier | Meaning |
| :--- | :--- |
| **MUST-MATCH** | SJ Cad must equal the competitor baseline to claim parity. Fails block the milestone. |
| **BEAT** | SJ Cad can and should exceed the baseline. Counted in the lead score. |
| **DECLARED-GAP** | SJ Cad will not match, for a stated reason. Listed publicly, never hidden. |

---

## 1. Executive Recommendation

**Recommendation:** lock a numbered metric registry (ADR `011`), build a benchmark harness as bounded infra slices, and attach metric IDs as exit gates to every remaining milestone. Report two numbers after every slice: **Parity Score** (MUST-MATCH passed / total) and **Lead Score** (BEAT passed / total), plus the DECLARED-GAP list.

**Why a registry and not a competitor score to chase:** no public benchmark publishes SolidWorks-versus-Fusion accuracy or speed scores. SPECapc for Solidworks rates the *workstation* running SolidWorks, needs a SolidWorks seat, and produces relative composites `[A]`. "As good or better" therefore has to be built from five measurable layers:

| Layer | What it proves | Source of truth |
| :--- | :--- | :--- |
| L1 Kernel numerics | Resolution, envelope, tolerance growth | Published kernel constants `[A]` |
| L2 Known-answer accuracy | Geometry equals closed-form math | Analytic formulas (no competitor seat needed) |
| L3 Standards conformance | Files and geometry pass industry checks | NIST, CAx-IF, VDA 4955 / ISO 10303-59, ISO 10791-7 |
| L4 Capability parity | Feature-by-feature coverage | §2 matrix |
| L5 Performance and capacity | Speed, FPS, memory on named hardware | SJ Cad-set budgets `[C]` |

**Seven findings the planner must act on**

1. **Precision promise is 10x looser than SolidWorks on paper.** Parasolid's default linear precision is `1e-8 m = 1e-5 mm` inside a 1 km box `[A]`. NORTH-STAR `horology` B-Rep tolerance is `1e-4 mm`. OCCT's own floor (`1e-7 mm`, R3) is 100x finer than Parasolid, so the kernel can do it; the profile just does not promise it. Fix without touching NORTH-STAR: gate horology known-answer tests at `<= 1e-5 mm` (metric `K-04`). Needs an owner decision (§6.3 Q1).
2. **Standard data-quality checks will flag watch geometry.** VDA 4955-style defaults treat anything under `0.020 mm` as a tiny element or gap `[A]`. Watch-gear tooth tips at `m = 0.05 mm` are `0.015–0.020 mm` (R3). Downstream CAM and checkers may delete or "heal" them. SJ Cad needs a profile-scaled quality check and an export warning (`H-06`, `X-13`).
3. **Fillet and blend robustness is the known OCCT weak point** against Parasolid `[A/B]`. Measure it with a fixed torture corpus and declare the residual gap honestly (`F-03`).
4. **Semantic PMI / GD&T in STEP AP242 is a gap.** SolidWorks MBD and Fusion both ship PMI workflows `[A/B]`; `occt-wasm` does not bind `XCAFDoc_DimTolTool` (R4). Setup sheet stays the mitigation (`X-04`).
5. **Browser memory caps capacity.** wasm32 tops out at 4 GB `[A]`; Memory64 reaches 16 GB in Chrome and Firefox but Safari lacked it in early 2026 `[A]`. Owner decision: 500 parts at >= 30 FPS is MUST-MATCH; 2,000+ parts is DECLARED-GAP.
6. **A free head-to-head against real Fusion output exists.** The Fusion 360 Gallery reconstruction dataset has 8,625 human sketch+extrude sequences with Fusion's own B-Rep/STEP results, split 6,900 train / 1,725 test `[A]`. Replaying them in SJ Cad is the only competitor comparison available without a seat (`F-02`).
7. **The roadmap has capability holes** that both competitors ship as standard (§2.3). The largest: sketch splines/ellipses/offset/trim, user parameters and equations, hole/thread features, draft, document save/open persistence, mesh export, drawings, and turning CAM (which watch parts depend on).

**Metric registry size:** 107 metrics across 12 groups (§4.2). 27 are slotted for `INFRA-BENCH-1` because they exercise features `CURRENT-STATE.md` reports as already on `main`; the planner confirms that against the code.

---

## 2. Candidate Evaluation Matrix (Competitor Capability Baseline)

Competitor cells are `[B]` unless tagged. Symbols: `Y` ships it, `P` partial, `N` absent, `Add` needs an add-on. "SJ Cad" reflects only the docs listed in §7.1; the reviewer did not see `packages/` source.

### 2.1 Kernel and precision

| Item | SolidWorks 2026 | Fusion (Oct 2026) | Rhino 8 | SJ Cad |
| :--- | :--- | :--- | :--- | :--- |
| Kernel | Parasolid `[A]` | ASM (Autodesk Shape Manager) `[B]` | openNURBS | OCCT via `occt-wasm@5.18.1` |
| Linear resolution | `1e-8 m = 1e-5 mm` `[A]` | `1e-8 m = 1e-5 mm` (ASM as set by Inventor) `[A]`; Fusion-specific value `[B]` | User absolute tolerance, default `0.001` units | `1e-7 mm` confusion (R3); profile promise `1e-4 / 1e-3 / 5e-2 mm` |
| Angular resolution | `1e-11 rad` `[A]` | `~1e-10` (ACIS `resnor`) | User angle tolerance, default 1 deg | OCCT `1e-12 rad`; solver `1e-6 rad` |
| Modeling envelope | 1 km box centred on origin `[A]` | +/-100 m (Inventor/ASM) `[A]` | Unbounded, tolerance-relative | Unspecified. Set and test +/-10 m (`K-06`) |
| Local (per-entity) tolerances | Y | Y | N | Y (OCCT) |
| Constraint solver | D-Cubed 2D/3D DCM | D-Cubed (Autodesk is a named licensee) `[A]` | N/A | Own TS Dogleg/LM (ADR 005) |

### 2.2 Capability matrix

| Area | Capability | SolidWorks | Fusion | Strongest add-on / rival | SJ Cad: today -> planned | Tier |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- |
| Sketch | Line, circle, arc, rectangle, point | Y | Y | | Done (M2) | MUST-MATCH |
| Sketch | Ellipse, slot, polygon, conic | Y | Y | | Not found | MUST-MATCH |
| Sketch | Splines (fit-point and control-point) | Y | Y | Rhino | M4.1 (curves only) | MUST-MATCH |
| Sketch | Offset, trim, extend, mirror, sketch pattern, sketch fillet | Y | Y | | Not found | MUST-MATCH |
| Sketch | Project / convert model edges into sketch | Y | Y | | Not found | MUST-MATCH |
| Sketch | Symmetric, collinear, curvature (G2) constraints | Y | Y | | Not found (18 constraints exist) | MUST-MATCH |
| Sketch | DOF / redundant / conflict diagnostics | Y (SketchXpert) | P | | Done, minimal conflict set | BEAT |
| Sketch | 3D sketch | Y | Y | | Not found | DECLARED-GAP (decide) |
| Sketch | Text | Y | Y | | Not found | MUST-MATCH (engrave/laser) |
| Solid | Extrude, revolve, sweep, loft | Y | Y | | Kernel done; UI M3.1c | MUST-MATCH |
| Solid | Extent types: up-to-face, up-to-next, offset-from-face, taper, thin | Y | Y | | blind/symmetric/through only | MUST-MATCH |
| Solid | Loft/sweep guide curves, twist, path+guide | Y | Y | | Sweep `Fixed` mode only | MUST-MATCH |
| Solid | Fillet constant + variable, chamfer x3 | Y | Y | | Kernel done | MUST-MATCH |
| Solid | Face fillet, full-round, curvature-continuous fillet | Y | P | | Not found | DECLARED-GAP (OCCT) |
| Solid | Shell, boolean, mirror, linear/circular pattern | Y | Y | | Kernel done | MUST-MATCH |
| Solid | Feature (not body) patterns; curve/sketch/fill/table patterns | Y | P | | Body patterns only | MUST-MATCH (feature); GAP (rest) |
| Solid | Draft, rib | Y | Y | | Not found | MUST-MATCH |
| Solid | Hole wizard, threads (cosmetic + modeled), counterbore/sink | Y | Y | | Not found (horology screw holes in M6) | MUST-MATCH |
| Solid | Direct edit: move/offset/delete face, press-pull | Y | Y | | Not found | DECLARED-GAP (decide) |
| Solid | Split body, scale, move/copy body | Y | Y | | Not found | MUST-MATCH |
| Solid | Wrap/emboss, dome, flex, deform, freeform | Y | P | | Not found | DECLARED-GAP |
| Param | User parameters, equations, global variables | Y | Y | | Not found | MUST-MATCH |
| Param | Configurations / design tables | Y | Y | DriveWorks | Not found | DECLARED-GAP (decide) |
| Param | Suppress, reorder, rollback | Y | Y | | Timeline exists; reorder not found | MUST-MATCH |
| Param | Persistent face/edge naming across edits | Y | Y | | Done (M3.1a), fails loudly | BEAT |
| Surface | Extrude/revolve/sweep/loft/boundary/fill/offset/ruled | Y | Y | Rhino, Alias | M4.1 | MUST-MATCH |
| Surface | Trim, untrim, extend, knit/stitch, thicken | Y | Y | Rhino | M4.1 (untrim/thicken not named) | MUST-MATCH |
| Surface | Sub-D / T-spline freeform | Add | Y | Power Surfacing | Not found | DECLARED-GAP |
| Surface | Zebra, curvature map, comb, draft, deviation analysis | Y | Y | | Zebra + curvature M4.1 | MUST-MATCH |
| Flatten | Developable unroll | Y (sheet metal, Premium flatten) | P (sheet metal) | Rhino `UnrollSrf` `[A]` | M4.2 tier 1-2 | BEAT |
| Flatten | Double-curved flatten with strain report | Y (Premium) | N | Rhino `Squish` `[A]`, ExactFlat | M4.2 tier 3 | MUST-MATCH |
| Flatten | Sheet metal: flanges, hems, K-factor/BA/BD/bend tables | Y | Y | Logopress | M5.3 | MUST-MATCH |
| Leather | Stitch lines, seam allowance, gussets, skive zones | N | N | Pattern CAD (Lectra, Gerber) | M4.3 | BEAT |
| Leather | True-shape nesting; hides with defect zones | Add | Add (extension) | SigmaNEST, Deepnest | M4.3 | MUST-MATCH / BEAT (hides) |
| Assembly | Instance graph, subassemblies, BOM, mass rollup | Y | Y | | M5.1 | MUST-MATCH |
| Assembly | Mates: coincident, concentric, distance, angle, parallel, perpendicular | Y | Y (via joints) | | M5.2 | MUST-MATCH |
| Assembly | Mates: tangent, lock/rigid, planar, ball, pin-slot, limits | Y | Y | | Not found | MUST-MATCH |
| Assembly | Mechanical: gear, cam, rack-pinion, screw, hinge, universal | Y | P (motion links) | | gear_ratio + cam_follower M5.2 | MUST-MATCH (rack, screw); GAP (universal) |
| Assembly | Interference, clearance, exact overlap volume | Y | Y | | M5.2, exact B-Rep | MUST-MATCH |
| Assembly | Exploded views, animation | Y | Y | | Not found | DECLARED-GAP (decide) |
| Assembly | Very large assembly modes (Large Design Review, selective load) | Y `[A]` | P | | 500 parts target | DECLARED-GAP > 2,000 |
| Motion | Kinematic motion with drivers | Y | Y | | M6.3 | MUST-MATCH |
| Motion | Dynamics: contact, friction, springs, forces | Y (Motion) | P (event sim) | Adams | Not in NORTH-STAR | DECLARED-GAP |
| Tolerance | 1D stack: worst-case + RSS | Y (TolAnalyst, Premium) | N | | M6.2 (+Cp/Cpk, ISO 286) | BEAT |
| Tolerance | 3D statistical / Monte Carlo | N | N | CETOL 6-sigma, 3DCS | Not planned | DECLARED-GAP |
| Tolerance | GD&T annotation, semantic PMI export | Y (MBD) | Y `[A]` | | Setup sheet only | DECLARED-GAP |
| Gears | True involute spur/helical/internal | P (Toolbox gears are approximate) | P (script) | GearTrax, KISSsoft | M6.1 | BEAT native, MUST-MATCH add-on |
| Gears | NIHS 20-02 watch profiles, jewels, escapement | N | N | Watch-industry tools | M6.1–M6.2 | BEAT |
| Drawings | Views, sections, details, dimensions, BOM tables, title blocks | Y (+AI auto-drawing 2026 `[A]`) | Y | | M5.3 orthographic DXF/SVG only | DECLARED-GAP (decide) |
| Interchange | STEP AP203/214/242 export | Y | Y | | Done (AP214/AP242) | MUST-MATCH |
| Interchange | STEP import | Y | Y | | M3.3 re-import for tests | MUST-MATCH |
| Interchange | IGES, ACIS | Y | Y | | Not found | DECLARED-GAP |
| Interchange | Parasolid, native SLDPRT / F3D / CATIA / NX | Y | Y (cloud) | | Licensed formats | DECLARED-GAP |
| Interchange | DXF/DWG export | Y | Y | | DXF M3.2 | MUST-MATCH (DXF); GAP (DWG) |
| Interchange | DXF import to sketch | Y | Y | | Not found | MUST-MATCH |
| Interchange | 1:1 SVG with operation layers | N | Add | LightBurn-native | M3.2 | BEAT |
| Interchange | HPGL/PLT with drag-knife math | N | N | Plotter drivers | M4.4 | BEAT |
| Interchange | STL / 3MF / OBJ export, mesh import | Y | Y | | Charter names STL/glTF; no slice | MUST-MATCH |
| CAM | 2.5D: face, contour, pocket, adaptive, slot, drill, tap, bore, thread-mill, engrave, chamfer | Y (SW CAM) | Y | Mastercam, SolidCAM iMachining | M7.1 (subset) | MUST-MATCH |
| CAM | 3-axis: adaptive, parallel, contour/waterline, scallop, pencil, spiral, radial, flow, rest machining | Add (CAMWorks) | Y | hyperMILL, Mastercam | M7.1 (parallel, waterline, scallop) | MUST-MATCH (rest, pencil); GAP (spiral, radial) |
| CAM | 3+2 and 4-axis indexed | Y (SW CAM Pro) | Y | | M7.2 | MUST-MATCH |
| CAM | 5-axis simultaneous: swarf, multi-axis contour, flow, collision avoidance | Add | Y (extension) `[A]` | hyperMILL, Mastercam | M7.2 | MUST-MATCH |
| CAM | Turning, mill-turn, Swiss-type | Add | Y `[A]` | Esprit, GibbsCAM | Not in NORTH-STAR | DECLARED-GAP (decide; horology uses it) |
| CAM | Laser / waterjet / plasma 2D profile with kerf | Add | Y | | M3.2 / M7.1 | MUST-MATCH |
| CAM | Drag-knife / tangential-knife paths | N | N | Plotter software | M4.4 / M7.1 | BEAT |
| CAM | Stock simulation, gouge + holder collision | Y | Y | Vericut (G-code level) | M7 Z-map + tri-dexel | MUST-MATCH; GAP vs Vericut |
| CAM | Post library breadth | Large | Hundreds, open and editable | | 8 dialects | DECLARED-GAP (breadth) |
| CAM | Probing, inspection, additive, wire EDM | Add | Y / Add | | Not in NORTH-STAR | DECLARED-GAP |
| Sim | FEA, CFD, generative design | Y / Add | Y / Add | Ansys | Not in NORTH-STAR | DECLARED-GAP |
| Platform | Runs with no install, account, licence server or cloud | N | N | | Core mission | BEAT |
| Platform | Linux / macOS / Windows from one build | N (Windows) | P (Win/Mac) | Onshape (cloud) | Browser | BEAT |
| Platform | Bit-identical output across machines | Unclaimed | Unclaimed | | Deterministic pipeline | BEAT |
| Platform | Save/open, autosave, crash recovery, file versioning | Y | Y | | Not found in docs read | MUST-MATCH |
| Platform | PDM, multi-user collaboration, AI assistants | Y `[A]` | Y `[A]` | | Not in NORTH-STAR | DECLARED-GAP |

### 2.3 Roadmap gaps (capabilities both competitors ship that no SJ Cad milestone names)

| Gap | Item | Why it matters to the three verticals | Suggested slot |
| :--- | :--- | :--- | :--- |
| `G-01` | Sketch ellipse, slot, polygon, spline, offset, trim, mirror, project edges, symmetric/collinear constraints | Daily sketching; leather patterns are spline + offset work | New `M3.4` or fold into `M4.1` |
| `G-02` | User parameters and equations | Parametric gear trains and machinery families | New slice before `M5` |
| `G-03` | Hole/thread feature, draft, rib, extent types (up-to-face, taper) | Machinery parts; watch plates | New slice in `M3` or `M5.3` |
| `G-04` | Document save/open, autosave, crash recovery, schema versioning | A local-first tool must not lose work | Verify in code first; else new infra slice |
| `G-05` | STL / 3MF export and STEP import as an editable body | Printing, reuse of vendor parts | `M3.3` extension |
| `G-06` | DXF import into sketch | Existing leather and laser patterns | `M3.2` extension |
| `G-07` | Extra mates: tangent, rigid, planar, ball, slot, limits, rack-pinion, screw | Industrial machinery assemblies | `M5.2` |
| `G-08` | 2D drawings with dimensions and title block | Shop documentation | Decide: full drawings or DECLARED-GAP |
| `G-09` | Turning / Swiss-type CAM | Arbors, pinions, screws are turned parts | Decide: add `M7.4` or DECLARED-GAP |
| `G-10` | Rest machining, pencil, thread milling | Standard finishing workflow | `M7.1` |
| `G-11` | Exploded views, configurations, 3D sketch, direct edit | Convenience; not blocking | DECLARED-GAP unless owner wants them |

---

## 3. Exact Kernel & Data Contracts (Benchmark Harness)

All paths are **proposals**: the reviewer did not see `packages/`. `Unverified — needs spike`: confirm Vitest's `bench` mode in the installed version, and whether `occt-wasm` exposes shape tolerance (`BRep_Tool::Tolerance`) and adaptive mass properties.

```ts
// packages/kernel/src/bench/metric-registry.ts  (headless; zero DOM / Three.js)
import type { PrecisionProfileId } from '../precision/precision-profile.js';

export type MetricGroup = 'K'|'S'|'F'|'U'|'L'|'A'|'H'|'X'|'C'|'P'|'D'|'E';
export type MetricTier = 'MUST_MATCH' | 'BEAT' | 'DECLARED_GAP';
/** verify = deterministic, runs in `npm run verify`; bench = timed, runs in `npm run bench`. */
export type MetricGate = 'verify' | 'bench' | 'report_only';
export type SourceConfidence = 'A' | 'B' | 'C';
export type HostClass = 'any' | 'desktop' | 'ci';

export interface MetricSpec {
  readonly id: `${MetricGroup}-${string}`;
  readonly title: string;
  readonly unit: string;                       // 'mm' | 'rad' | 'ratio' | 'ms' | 'fps' | 'MB' | 'pct' | 'count'
  readonly comparator: 'lte' | 'gte' | 'eq';
  readonly target: number;
  readonly tier: MetricTier;
  readonly gate: MetricGate;
  readonly hostClass: HostClass;
  readonly profile?: PrecisionProfileId | undefined;
  readonly competitorBaseline: string;         // free text + confidence tag
  readonly source: SourceConfidence;
  readonly milestone: string;                  // e.g. 'INFRA-BENCH-1', 'M4.2'
  readonly gapReason?: string | undefined;     // required when tier === 'DECLARED_GAP'
}

export interface HostFingerprint {
  readonly hostClass: HostClass;
  readonly os: string;
  readonly cpuModel: string;
  readonly logicalCores: number;
  readonly memoryGb: number;
  readonly gpuRenderer: string | null;         // WebGL UNMASKED_RENDERER; null in Node
  readonly browser: string | null;
  readonly nodeVersion: string;
}

export interface MetricResult {
  readonly id: MetricSpec['id'];
  readonly value: number;
  readonly pass: boolean;
  readonly samples?: readonly number[] | undefined;  // timed metrics: >= 5 runs, value = median
}

export interface BenchmarkReport {
  readonly schemaVersion: '1.0.0';
  readonly commit: string;
  readonly generatedAtIso: string;
  readonly host: HostFingerprint;
  readonly results: readonly MetricResult[];
  readonly summary: {
    readonly parityPassed: number;  readonly parityTotal: number;   // MUST_MATCH
    readonly leadPassed: number;    readonly leadTotal: number;     // BEAT
    readonly declaredGaps: readonly MetricSpec['id'][];
    readonly notYetMeasured: readonly MetricSpec['id'][];
  };
}
```

**Harness rules**

| Rule | Detail |
| :--- | :--- |
| Two gate types | Accuracy metrics are deterministic and run inside `npm run verify`. Timed metrics run in `npm run bench` so wall-clock noise never makes `verify` flaky. |
| Ratchet | A target may only be tightened. If a first measurement beats the target, the target moves to the measured value rounded to one significant figure. Existing test tolerances are never loosened; where an R6 target is looser than an existing test, the existing value wins. |
| Hosts | `desktop` = owner's Omarchy machine (headline numbers). `ci` = GitHub Actions runner (regression only; no GPU, so FPS metrics are desktop-only). Every report embeds `HostFingerprint`. |
| CI regression gate | Timed metric fails on `ci` when the median of 5 runs is > 25% slower than the stored baseline for that host class. |
| Output | `docs/benchmarks/results/<YYYY-MM-DD>-<commit>-<hostClass>.json` plus generated `docs/benchmarks/SCORECARD.md`. |
| Honesty | `notYetMeasured` is reported, never counted as pass. No result is written by hand. |
| Leak check | Every bench suite ends with `getActiveShapeCount() === 0`. |

---

## 4. Standards, Algorithms & Machine Specs (Benchmark Criteria and Metric Registry)

### 4.1 Public CAD benchmarks and what each one actually measures

| Benchmark / standard | Owner | Measures | Usable without a competitor seat? | SJ Cad use |
| :--- | :--- | :--- | :---: | :--- |
| SPECapc for Solidworks 2024 / 2025 `[A]` | SPEC | CPU composite, GPU composite; sub-tests for shaded, shaded-with-edges, hidden-line, RealView, drawing, CPU ray trace. Older editions added rebuild, convert and simulate composites; the 2019 edition's models ran from roughly 0.4 to 1.15 GB in memory. | N | Borrow the categories for group `P`; scores are not comparable. |
| NIST MBE PMI test cases (CTC 1–5, FTC 6–11, STC) `[A]` | NIST | CAD and STEP translator conformance for geometry and PMI. Free CAD models and AP203/AP242 files. | Y | `X-03`, `X-04` |
| CAx-IF Recommended Practices: Geometric and Assembly Validation Properties v4.6 (Apr 2023) `[A]` | CAx-IF / MBx-IF | Volume, surface area, centroid, bounding box and assembly properties embedded in STEP so a receiver can recompute and compare. | Y | `X-02`, `X-03` |
| SASIG PDQ guideline -> ISO 10303-59; VDA 4955 `[A]` | SASIG, VDA, ISO | Geometry quality criteria: tiny elements, gaps, embedded duplicates, self-intersection. Common default threshold `0.020 mm` `[A]`. | Y | `X-13`, `H-06` |
| Fusion 360 Gallery reconstruction dataset `[A]` | Autodesk Research | 8,625 real sketch+extrude sequences with Fusion B-Rep + STEP ground truth; 1,725-design test split. | Y | `F-02` |
| ABC dataset `[B]` | NYU et al. | About one million B-Rep models with STEP files. | Y | `X-05` |
| ISO 10791-7:2020 and NAS 979 `[A]` | ISO, AIA | Machined test pieces for 3- to 5-axis accuracy: cone frustum, and an S-shaped flank-milling piece in Annex A. | Y (virtual cut) | `C-04` |
| ESICUP irregular nesting instances `[B]` | EURO SIG | Standard 2D nesting problems with best-known utilizations. | Y | `L-03` |
| ISO 286-1, ISO 53 / DIN 867, NIHS 20-02 | ISO, DIN, NIHS | Limits and fits, involute rack, watch gear profiles. | Y (NIHS is licensed) | `H-01`–`H-05` |
| NAFEMS FEA benchmarks, SPECviewperf | NAFEMS, SPEC | Solver accuracy; GPU traces. | — | Out of scope |

### 4.2 Metric registry

`Gate`: V = `verify`, B = `bench`, R = report-only. `Slot`: `IB1/2/3` = `INFRA-BENCH-1/2/3` (§6.2), else the milestone that must pass it. Profile-specific targets are written `horology / machining / leather`.

#### K — Kernel precision and geometric accuracy

| ID | Metric and method | Competitor baseline | SJ Cad target | Tier | Gate | Slot |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `K-01` | Smallest feature that survives extrude -> cut -> fillet -> STEP round trip | Parasolid resolution `1e-5 mm`; vendors advise staying well above it `[A]` | `1e-3 / 1e-2 / 5e-2 mm` step survives; dimension error `<= 1e-5 / 1e-4 / 1e-3 mm` | MUST-MATCH | V | IB1 |
| `K-02` | Volume, area, centroid of box, cylinder, cone, sphere, torus at 0.05, 50, 5,000 mm vs closed form | No published error `[C]` | Relative error `<= 1e-8` planar, `<= 1e-7` curved (provisional; ratchet) | MUST-MATCH | V | IB1 |
| `K-03` | 20-operation known-answer part (extrudes, cuts, patterns, fillets) with closed-form volume | `[C]` | Volume relative `<= 1e-7`; dimensions `<= 1e-5 / 1e-4 / 1e-3 mm` | MUST-MATCH | V | IB1 |
| `K-04` | Tolerance growth: max vertex/edge tolerance in the result after 50 chained booleans | Parasolid session precision `1e-5 mm` `[A]` | `<= 1e-5 / 1e-4 / 1e-3 mm` | MUST-MATCH | V | IB1 (spike) |
| `K-05` | Angular closure of a 360-instance circular pattern; datum axis direction error | Parasolid `1e-11 rad` `[A]` | `<= 1e-11 rad` | MUST-MATCH | V | IB1 |
| `K-06` | Envelope: repeat `K-03` translated 0, 1 m, 10 m from origin | 1 km box `[A]`; +/-100 m `[A]` | Same pass limits out to 10 m | MUST-MATCH to 10 m; DECLARED-GAP beyond | V | IB1 |
| `K-07` | Mixed scale: `m = 0.05 mm` gear and a 2,000 mm panel in one document, both valid, exact interference query works | Handled by both kernels `[B]` | Both valid; `K-01` limits hold | MUST-MATCH | V | M5.2 |
| `K-08` | Determinism: STEP, SVG, DXF bytes identical across 3 runs and across `desktop` vs `ci` | Not claimed by either `[C]` | 100% identical | BEAT | V | IB1 |
| `K-09` | Tessellation honours chordal deviation on sphere, torus, B-spline face | SolidWorks "Deviation" is the max chordal deviation setting `[A]` | Measured max chord error `<=` profile `linearDeflectionMm` | MUST-MATCH | V | IB1 |
| `K-10` | Mass properties: centre of mass and inertia tensor vs closed form | Selectable accuracy, no published error `[B/C]` | Relative `<= 1e-6` (existing R3 G5 gate); ratchet toward `1e-8` | MUST-MATCH | V | IB1 |
| `K-11` | Validity: every feature output passes `isValid` | Check Entity / validation tools `[B]` | 100% | MUST-MATCH | V | IB1 |

#### S — Sketcher

| ID | Metric and method | Competitor baseline | SJ Cad target | Tier | Gate | Slot |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `S-01` | Solver residual on fully constrained sketches | D-Cubed: accuracy bounded by machine resolution `[A]` | `<= 1e-6 / 1e-5 / 1e-4 mm` (existing) | MUST-MATCH | V | IB1 |
| `S-02` | Constraint types supported, counted against §2.2 | SolidWorks ~17 relations, Fusion ~12 `[B]` | Existing 18 + symmetric, collinear, G2 | MUST-MATCH | V | `G-01` |
| `S-03` | Entity and tool coverage against §2.2 | Both ship all `[B]` | Ellipse, slot, polygon, spline, offset, trim, mirror, project, fillet, text | MUST-MATCH | V | `G-01` |
| `S-04` | Diagnostics: exact redundant and minimal conflicting constraint IDs on 30 seeded faults | SketchXpert / warnings `[B]` | 100% correct IDs | BEAT | V | IB1 |
| `S-05` | Drag-solve latency, p95, on 150 and 400 coupled variables | `[C]` | `<= 4 ms` at 150; `<= 16 ms` at 400 | MUST-MATCH | B | IB1 |
| `S-06` | Large sketch: 1,000 coupled variables | Sparse commercial solver `[B]` | `<= 100 ms` | DECLARED-GAP until `planegcs` adapter (ADR 005) | B | M4+ |
| `S-07` | Convergence from perturbed starts on a 200-sketch corpus (incl. Gallery sketches) | `[C]` | `>= 99.5%` converge; 0 branch flips in drag tests | MUST-MATCH | V | IB2 |
| `S-08` | Profile detection on 100 nested/intersecting sketches; area vs Green's theorem | `[C]` | 100% correct regions; area `<= 1e-9 mm^2` | MUST-MATCH | V | IB1 |

#### F — Features and robustness

| ID | Metric and method | Competitor baseline | SJ Cad target | Tier | Gate | Slot |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `F-01` | Feature coverage: MUST-MATCH rows of §2.2 "Solid" and "Param" | Both ship all `[B]` | 100% of MUST-MATCH rows | MUST-MATCH | R | per gap |
| `F-02` | Fusion parity replay: rebuild the 1,725-design Gallery test split; compare body count and volume to Fusion's STEP | Fusion's own output `[A]` | `>= 99%` valid with volume relative `<= 1e-5` | MUST-MATCH | B | IB2 (spike) |
| `F-03` | Fillet/chamfer torture corpus, 40 cases: tangent chains, 3-edge vertices (convex, concave, mixed), variable radius, radius larger than adjacent face, seams, B-spline edges | Parasolid handles blend overflow in most cases `[A/B]` | `>= 90%` succeed; 100% of failures return `FAULTY_EDGES`, 0 crashes, 0 invalid solids | MUST-MATCH (diagnostics); DECLARED-GAP (overflow, setback) | V | IB2 |
| `F-04` | Boolean robustness, 500 pairs: coplanar, tangent, near-coincident at 1x and 10x tolerance, slivers | `[C]` | `>= 99%` valid; 0 "reported OK but invalid" | MUST-MATCH | V | IB2 |
| `F-05` | Shell/offset where thickness approaches minimum concave radius, 30 cases | `[C]` | `>= 95%`; structured error otherwise | MUST-MATCH (diagnostics) | V | IB2 |
| `F-06` | Naming stability: 100 scripted upstream edits that add or remove edges under a downstream fillet | Both occasionally rebind to the wrong face `[B]` | 0 silent wrong-face rebinds; correct rebind or `MISSING_TOPOLOGY_REF` | BEAT | V | IB1 |
| `F-07` | Undo/redo determinism: 1,000 random command sequences, state hash after undo-all then redo-all | `[C]` | 100% equal | BEAT | V | IB1 |
| `F-08` | Rebuild equivalence: full rebuild from scratch equals cached incremental state | `[C]` | 100% equal hashes | MUST-MATCH | V | IB1 |
| `F-09` | Parameters and equations drive features; cyclic reference detected | Both `[B]` | Implemented; cycle error is structured | MUST-MATCH | V | `G-02` |
| `F-10` | Loft/sweep validity on 20 cases incl. guide curves and twist | Both `[B]` | `>= 95%` valid; volume vs closed form where one exists `<= 1e-6` | MUST-MATCH | V | `G-03` |

#### U — Surfacing and flattening

| ID | Metric and method | Competitor baseline | SJ Cad target | Tier | Gate | Slot |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `U-01` | Patch continuity at joins: position, tangent angle, curvature mismatch | G2 in SolidWorks/Fusion; G3+ in Rhino/Alias `[B]` | G0 `<=` brep tol; G1 `<= 0.05 deg`; G2 `<= 1%` | MUST-MATCH (G2); DECLARED-GAP (G3, Class-A) | V | M4.1 |
| `U-02` | Analysis tools present: zebra, curvature map, comb, draft, deviation | Both `[B]` | All five | MUST-MATCH | R | M4.1 |
| `U-03` | Developable unroll of cylinder, cone, ruled strip vs closed form | Rhino reports area change only; a clean unroll shows ~0.01% `[A]` | Area relative `<= 1e-6`; edge length `<= 5e-3 / 2e-2 / 5e-2 mm`; per-edge error reported | BEAT | V | M4.2 |
| `U-04` | Double-curved flatten: spherical cap and symmetric saddle | Squish reports average and maximum compression/expansion `[A]`; SolidWorks shows a deformation plot `[B]` | 0 inverted triangles; symmetry preserved `<= 1e-6`; per-triangle strain map | MUST-MATCH | V | M4.2 |
| `U-05` | Material bias controls | Squish exposes four stretch/compress weights `[A]` | Five presets (ADR 006) | MUST-MATCH | V | M4.2 |
| `U-06` | Round trip: map a curve from flat pattern back to 3D | Rhino `SquishBack` `[A]` | Position error `<= 0.05 mm` | MUST-MATCH | V | M4.2 |
| `U-07` | Sheet-metal flat length vs bend-allowance closed form | K-factor, BA, BD, bend tables `[B]` | `<= 1e-6 mm` | MUST-MATCH | V | M5.3 |

#### L — Leathercraft

| ID | Metric and method | Competitor baseline | SJ Cad target | Tier | Gate | Slot |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `L-01` | Stitch spacing along arc length; hole count; corner anchoring | Manual sketch patterns `[B]` | Spacing error `<= 0.01 mm`; count exact | BEAT | V | M4.3 |
| `L-02` | Seam-allowance offset accuracy; no self-intersections | Sketch offset fails on self-intersecting cases `[B]` | `<= 1e-3 mm`; 100% clean on 50 cases | BEAT | V | M4.3 |
| `L-03` | Nesting utilization on ESICUP instances, 60 s budget, seeded | Commercial nesters, no public scores `[C]` | `>= 95%` of best-known utilization; bit-identical for same seed | MUST-MATCH | B | M4.3 |
| `L-04` | Hide nesting with defect zones and grain lock | Specialist leather systems `[B]` | 0 parts overlap a defect; grain within +/-1 deg | BEAT | V | M4.3 |
| `L-05` | Gusset perimeter match and stitch-hole 1:1 pairing | None `[C]` | Perimeter `<= 0.05 mm`; counts equal | BEAT | V | M4.3 |

#### A — Assemblies

| ID | Metric and method | Competitor baseline | SJ Cad target | Tier | Gate | Slot |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `A-01` | Mate coverage against §2.2 | SolidWorks ~21 mate types; Fusion 7 joints `[B]` | Planned 11 + tangent, rigid, planar, ball, slot, limits, rack-pinion, screw | MUST-MATCH | R | M5.2 + `G-07` |
| `A-02` | Mate solver residual (linear, angular) | D-Cubed 3D DCM `[B]` | `<= 1e-6 mm`, `<= 1e-6 rad` (horology) | MUST-MATCH | V | M5.2 |
| `A-03` | Capacity: 500 instanced parts, orbit frame rate | Large Design Review opens far larger `[A/B]` | `>= 30 FPS` on `desktop` (owner decision) | MUST-MATCH | B | IB3 / M5.1 |
| `A-04` | Capacity: 2,000 and 10,000 parts | Supported `[B]` | Report only | DECLARED-GAP (wasm memory, §1 finding 5) | R | M5.1 |
| `A-05` | Interference: overlap volume vs closed form; tangent contact not reported as clash | Reports interference volume `[B]` | `<= 1e-5 mm^3`; 0 false clashes at zero clearance | MUST-MATCH | V | M5.2 |
| `A-06` | Mass rollup vs parallel-axis closed form | `[B]` | Relative `<= 1e-6`; ratchet to `1e-8` | MUST-MATCH | V | M5.1 |
| `A-07` | BOM quantities; STEP AP242 hierarchy round trip (names, colours, placements) | Both `[B]` | Exact; placement `<= 1e-6 mm` | MUST-MATCH | V | M5.1 |
| `A-08` | Kinematic sweep: gear-train ratio end to end; cam follower vs lift table | Motion study `[B]` | Ratio `<= 1e-9`; lift `<= 1e-6 mm` | MUST-MATCH | V | M6.3 |
| `A-09` | Dynamics (forces, contact, friction) | SolidWorks Motion `[B]` | None | DECLARED-GAP (not in NORTH-STAR) | R | — |

#### H — Horology

| ID | Metric and method | Competitor baseline | SJ Cad target | Tier | Gate | Slot |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `H-01` | Involute flank deviation from the analytic curve at 50 radii, `m = 0.05–10 mm` | Toolbox gears approximate; GearTrax true involute `[B]` | `<= 1e-5 mm` | BEAT (native); MUST-MATCH (GearTrax) | V | M6.1 |
| `H-02` | NIHS 20-02 wheel and pinion coverage | None native `[B]` | Full table after licensed cross-check (R3 spike) | BEAT | V | M6.1 |
| `H-03` | `m = 0.05 mm` gear pair: valid solids, zero interference over a mesh cycle, STEP round-trip volume | `[C]` | Valid; overlap `0`; volume delta `<= 1e-5 mm^3` | BEAT | V | M6.1 |
| `H-04` | Tolerance stack: worst-case, RSS, Cp, Cpk vs closed form | TolAnalyst: worst-case + RSS `[B]` | `<= 1e-9` | BEAT | V | M6.2 |
| `H-05` | ISO 286 limits for H7, g6, f7, p6 against the normative tables, diameters 1–500 mm | Fit callouts `[B]` | Exact table match | MUST-MATCH | V | M6.2 |
| `H-06` | Sub-threshold feature report: list features below `0.020 mm` on export | PDQ defaults flag them `[A]` | Report generated; count matches fixture | BEAT | V | M6.1 |
| `H-07` | Turning / Swiss-type CAM for arbors, pinions, screws | Fusion turning `[A]` | None | DECLARED-GAP (decide `G-09`) | R | — |

#### X — Interchange

| ID | Metric and method | Competitor baseline | SJ Cad target | Tier | Gate | Slot |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `X-01` | STEP export syntax and schema header valid; re-import by an independent reader | Both `[B]` | 0 errors on 30 exports | MUST-MATCH | V | M3.3 |
| `X-02` | STEP carries geometric validation properties (volume, area, centroid) | CAx-IF practice followed by major vendors `[A]` | Written and self-consistent `<= 1e-6` relative (`occt-wasm` support: spike) | MUST-MATCH | V | M3.3 |
| `X-03` | Import NIST CTC, FTC, STC geometry; compare to embedded validation properties | NIST reference set `[A]` | 100% import valid; volume relative `<= 1e-6` | MUST-MATCH | V | IB2 |
| `X-04` | Semantic PMI / GD&T in AP242 | SolidWorks MBD, Fusion PMI `[A/B]` | Companion setup sheet only | DECLARED-GAP (`occt-wasm` binding) | R | M3.3 |
| `X-05` | ABC sample, 1,000 fixed STEP models: import, validity, tessellation | `[C]` | `>= 99%`; 0 crashes; 0 leaked handles | MUST-MATCH | B | IB2 |
| `X-06` | DXF R12 and R2000 structure, units header, true arcs; third-party audit clean | Both export DXF; splines often land as `SPLINE` `[B]` | 0 audit errors; biarc mode deviation `<=` profile chord tolerance | MUST-MATCH; BEAT (biarc) | V | M3.2 |
| `X-07` | SVG 1:1 scale: `mm` viewBox, closed paths, layer colours | No native SVG `[B]` | Bounds `<= 1e-4 mm`; 100% closed | BEAT | V | M3.2 |
| `X-08` | Kerf compensation: 50 x 30 mm plate with 10 mm hole at 0.20 mm kerf | Fusion cutting kerf `[B]` | `+/-1e-4 mm`; collapse diagnostic fires | MUST-MATCH | V | M3.2 |
| `X-09` | Export -> import -> export idempotence | `[C]` | Geometric equality `<= 1e-6 mm`; bytes stable on second pass | BEAT | V | M3.3 |
| `X-10` | STL / 3MF export honours tolerance; watertight | Both `[B]` | Chord error `<=` setting; 0 open edges | MUST-MATCH | V | `G-05` |
| `X-11` | DXF import to sketch; STEP import as body | Both `[B]` | 20-file corpus imports with geometry `<= 1e-6 mm` | MUST-MATCH | V | `G-05`, `G-06` |
| `X-12` | Proprietary formats (Parasolid, SLDPRT, F3D, CATIA, DWG), IGES | Both `[B]` | None | DECLARED-GAP (licensing) | R | — |
| `X-13` | Profile-scaled quality check: tiny edges, gaps, slivers, self-intersection on every export | VDA 4955 defaults `0.020 mm` `[A]` | 0 violations at `0.020 mm` for machining and leather; at `minFeatureSizeMm` for horology | MUST-MATCH | V | IB2 |
| `X-14` | HPGL: 40 plu/mm scaling; drag-knife tip path reconstruction | None native `[B]` | Scale exact; corner error `<= 0.05 mm` (R4) | BEAT | V | M4.4 |

#### C — CAM

| ID | Metric and method | Competitor baseline | SJ Cad target | Tier | Gate | Slot |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `C-01` | Strategy coverage against §2.2 CAM rows | Fusion core + extension `[A/B]` | All MUST-MATCH rows | MUST-MATCH | R | M7.1–M7.2 |
| `C-02` | Toolpath deviation from true surface on sphere, torus, freeform | Fusion tolerance user-set, commonly `0.01 mm` `[B]` | `<=` operation `toleranceMm` (`1e-3 / 5e-3 mm`) | MUST-MATCH | V | M7.1 |
| `C-03` | True arcs kept as G2/G3 on circular geometry | Both `[B]` | 100% of analytic arcs | MUST-MATCH | V | M7.1 |
| `C-04` | Virtual cut of NAS 979 cone frustum and ISO 10791-7 Annex A S-piece; compare simulated stock to model | Standard machine acceptance parts `[A]` | Deviation `<=` tolerance; axis step `<= 1 deg` | MUST-MATCH | B | M7.2 |
| `C-05` | Gouge check on 10 test parts in stock simulation | Gouge-checked toolpaths `[B]` | 0 gouges beyond tolerance | MUST-MATCH | V | M7.1 |
| `C-06` | Adaptive clearing: maximum engagement angle on a test pocket | Adaptive / Dynamic / iMachining `[B]` | `<=` set angle + 2 deg | MUST-MATCH | V | M7.1 |
| `C-07` | Post correctness: golden files and forward-kinematic back-plot for 8 dialects | Hundreds of posts `[B]` | Tip error `<= 1e-4 / 1e-3 mm` | MUST-MATCH (8 dialects); DECLARED-GAP (breadth) | V | M7.3 |
| `C-08` | Holder and fixture collision detection on 5-axis fixtures | Both; Vericut at G-code level `[B]` | 100% of seeded collisions caught | MUST-MATCH; DECLARED-GAP (machine-level verification) | V | M7.2 |
| `C-09` | Compute time: 3-axis parallel finish, 100 x 100 mm, 0.1 mm stepover | `[C]` | `<= 10 s` on `desktop` (provisional) | MUST-MATCH | B | M7.1 |
| `C-10` | Drag-knife and tangential-knife toolpaths | None native `[B]` | Per `X-14` | BEAT | V | M4.4 |
| `C-11` | Physical cut accuracy on a real machine | Machine-dependent | Owner's shop test | DECLARED-GAP (not CI-testable) | R | — |

#### P — Performance and capacity

No public absolute numbers exist for either competitor `[C]`. All targets are SJ Cad-set and provisional: the first `INFRA-BENCH` run records the baseline and the ratchet rule applies. `desktop` values are the headline; `ci` gates on regression only.

| ID | Metric | SJ Cad target (`desktop`) | Tier | Gate | Slot |
| :--- | :--- | :--- | :--- | :---: | :--- |
| `P-01` | Cached load to first interactive frame | `<= 2.5 s` | BEAT | B | IB3 |
| `P-02` | Kernel WASM initialisation in Worker | `<= 800 ms` | BEAT | B | IB1 |
| `P-03` | Single feature rebuild (extrude + cut on a 100-face body), p95 | `<= 50 ms` | MUST-MATCH | B | IB1 |
| `P-04` | Full rebuild, 100-feature part | `<= 3 s` | MUST-MATCH | B | IB1 |
| `P-05` | Edit last feature with warm cache | `<= 100 ms` | MUST-MATCH | B | IB1 |
| `P-06` | Fillet 50 edges on a 200-face body | `<= 1 s` | MUST-MATCH | B | IB1 |
| `P-07` | Boolean of two ~500-face bodies | `<= 500 ms` | MUST-MATCH | B | IB1 |
| `P-08` | Tessellation throughput | Record, then ratchet | MUST-MATCH | B | IB1 |
| `P-09` | Viewport at 1 M triangles | `>= 60 FPS` | MUST-MATCH | B | IB3 |
| `P-10` | Viewport at 500 parts / 5 M triangles | `>= 30 FPS` | MUST-MATCH | B | IB3 |
| `P-11` | Hover pick latency | `<= 16 ms` | MUST-MATCH | B | IB3 |
| `P-12` | Peak WASM heap, 500-part assembly | `<= 2.5 GB` (4 GB wasm32 cap `[A]`) | MUST-MATCH | B | M5.1 |
| `P-13` | Leaked handles after any suite | `0` | MUST-MATCH | V | IB1 |
| `P-14` | STEP export, 500 parts; STEP import, 50 MB | `<= 20 s`; `<= 60 s` | MUST-MATCH | B | M5.1 |
| `P-15` | Interference check, 500 parts | `<= 10 s` | MUST-MATCH | B | M5.2 |
| `P-16` | Undo / redo with warm cache | `<= 50 ms` | MUST-MATCH | B | IB1 |
| `P-17` | Main-thread long tasks (> 50 ms) during any Worker operation | `0` | BEAT | B | IB3 |
| `P-18` | Initial download (Brotli): app JS + kernel WASM | `<= 0.5 MB` + `<= 5 MB` | BEAT | V | IB1 |

#### D — Drawings, and E — Platform

| ID | Metric and method | Competitor baseline | SJ Cad target | Tier | Gate | Slot |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `D-01` | Orthographic projection with hidden-line removal: edge positions vs model | Both `[B]` | `<= 1e-4 mm` | MUST-MATCH | V | M5.3 |
| `D-02` | Dimensioned drawings, sections, details, title block, BOM table | Both `[B]` | Decide `G-08` | DECLARED-GAP (pending) | R | — |
| `E-01` | Works offline after first load; no account | Neither `[B]` | Full function offline | BEAT | V | IB3 |
| `E-02` | Same results on Linux, macOS, Windows Chromium | SolidWorks is Windows-only `[B]` | `K-08` holds on all three | BEAT | R | IB3 |
| `E-03` | Save/open round trip; autosave; recovery after a killed tab | Both `[B]` | 0 data loss in 50 kill tests | MUST-MATCH | V | `G-04` |
| `E-04` | Document schema versioning and migration | Both `[B]` | Old fixtures open in new builds | MUST-MATCH | V | `G-04` |
| `E-05` | E2E runs with 0 console, page and WebGL errors | `[C]` | 0 (existing invariant) | MUST-MATCH | V | every slice |

---

## 5. Golden Verification Strategy

### 5.1 Test corpora

| Corpus | Source | Size | Used by | Rule |
| :--- | :--- | :--- | :--- | :--- |
| Analytic primitives and the 20-op part | Authored in-repo | ~30 fixtures | `K-*` | Closed-form expected values written beside each fixture |
| Seeded sketch faults and drag paths | Authored in-repo | 230 sketches | `S-*` | Deterministic seeds |
| Fillet, boolean, shell torture sets | Authored in-repo | 40 + 500 + 30 | `F-03`–`F-05` | Each case tagged with expected outcome (`succeed` or `structured-error`) |
| NIST CTC / FTC / STC STEP files | NIST `[A]` | ~17 files | `X-03` | US-government work; confirm terms, then vendor a pinned copy |
| Fusion 360 Gallery reconstruction test split | Autodesk `[A]` | 1,725 designs | `F-02`, `S-07` | Licence `Unverified — needs spike`. Download at bench time; never commit |
| ABC sample | NYU `[B]` | 1,000 pinned IDs | `X-05` | Licence `Unverified — needs spike`. Download at bench time; never commit |
| ESICUP nesting instances | ESICUP `[B]` | ~10 instances | `L-03` | Confirm redistribution terms |
| NAS 979 frustum, ISO 10791-7 S-piece | Modelled from the standards `[A]` | 2 parts | `C-04` | Model in SJ Cad from published dimensions; do not copy standard text |

### 5.2 Method rules

1. Every `verify`-gated metric is a Vitest test whose name starts with its metric ID (for example `K-03 chained known-answer volume`), so the scorecard is generated from test output, not written by hand.
2. Timed metrics take the median of at least 5 runs after one warm-up run, and store all samples.
3. Each profile (`horology`, `machining`, `leather`) is tested separately wherever the target differs.
4. A failed MUST-MATCH blocks the owning milestone. A failed BEAT is reported. A DECLARED-GAP must carry `gapReason`.
5. FPS metrics run in headed Chromium on `desktop` only; `ci` records `N/A (no GPU)`.
6. Corpus-based metrics pin exact file IDs so the pass rate is reproducible.

### 5.3 Scorecard format (generated)

```text
SJ Cad Scorecard — <commit> — <hostClass> — <date>
Parity (MUST-MATCH): <passed> / <total> passed, <n> not yet measured, <n> failed
Lead   (BEAT):       <passed> / <total> passed, <n> not yet measured, <n> failed
Declared gaps:       K-06(>10 m) S-06 A-04 A-09 H-07 X-04 X-12 C-11 D-02 ...
```
(Layout only. Every number comes from a real run.)

---

## 6. Risks, Unknowns & Proposed ADR Outline

### 6.1 Risks and unknowns

| Item | Status | Action |
| :--- | :--- | :--- |
| All `[B]` competitor cells | Reviewer knowledge, not re-verified | Treat as `Unverified — needs spike`; do not quote as measured fact in ADR `011` |
| Fusion-specific kernel tolerance and envelope | Only the ASM/Inventor value is documented `[A]` | Keep `[B]` |
| `occt-wasm` exposure of shape tolerance, adaptive mass properties, STEP validation-property writing | `Unverified — needs spike` | 15-minute spikes at the start of `INFRA-BENCH-1` and `M3.3` |
| Vitest `bench` mode in the installed version | `Unverified — needs spike` | Fall back to a plain timed Vitest suite |
| Dataset licences (Gallery, ABC, ESICUP) | `Unverified — needs spike` | Check before first download; never commit data |
| Performance targets in group `P` | Reviewer estimates | First run sets the baseline; ratchet |
| OCCT fillet behaviour on overflow and setback cases | Expected weaker than Parasolid | Measure with `F-03`; publish the pass rate |
| CI runner has no GPU and variable CPU | Known | Regression-only gate on `ci` |
| Repo state the reviewer could not see | `packages/`, `.agents/`, ADR 002/003, session reports | Planner corrects R6 wherever code already does more or less than stated |

### 6.2 Proposed slices (each sized for one 40–65% session)

| Slice | Type | Scope |
| :--- | :--- | :--- |
| `INFRA-BENCH-1` | kernel-only | Metric registry, report schema, host fingerprint, scorecard generator, `npm run bench`; implement the 27 metrics slotted `IB1`; spikes for `K-04` |
| `INFRA-BENCH-2` | kernel-only | Corpus download scripts with pinned IDs; `F-02`–`F-05`, `S-07`, `X-03`, `X-05`, `X-13` |
| `INFRA-BENCH-3` | UI-touching | Playwright desktop perf: `P-01`, `P-09`–`P-11`, `P-17`, `A-03`, `E-01`, `E-02` |

Queue `INFRA-BENCH-1` directly after `M3.1c-1` so every later slice is measured. `INFRA-BENCH-2` and `-3` can follow `M3.1c-2`.

### 6.3 Owner decisions the planner must ask (multiple choice, recommended first)

| Q | Decision | Recommended |
| :--- | :--- | :--- |
| Q1 | Horology accuracy gate: test at `1e-5 mm` to equal Parasolid's precision, keeping the NORTH-STAR profile value unchanged? | Yes: stricter tests, no charter change |
| Q2 | `G-01`–`G-03` (sketch tools, parameters, hole/draft): add as new slices before `M4`? | Yes, one new `M3.4` milestone |
| Q3 | `G-08` drawings: full dimensioned drawings, or DECLARED-GAP with DXF/SVG projections only? | DECLARED-GAP for now |
| Q4 | `G-09` turning / Swiss-type CAM for watch parts: add `M7.4`, or DECLARED-GAP with STEP handoff? | DECLARED-GAP with STEP handoff |
| Q5 | `G-04` save/open and crash recovery: confirm it exists in code, else schedule immediately | Schedule right after `INFRA-BENCH-1` if missing |
| Q6 | `G-11` (exploded views, configurations, 3D sketch, direct edit): DECLARED-GAP? | Yes |

### 6.4 Proposed ADR 011 outline

- **Title:** ADR 011: Competitive Benchmark Registry, Parity Tiers & Milestone Metric Gates
- **Status:** Proposed
- **Depends on:** ADR 004, 005, 007, 008, 009, 010
- **Decisions to lock**
  1. Tier definitions (MUST-MATCH, BEAT, DECLARED-GAP) and the two published scores.
  2. The metric registry in §4.2 as corrected by the planner's audit, with one owner milestone per metric.
  3. Gate types: accuracy in `npm run verify`; timed metrics in `npm run bench`; 25% `ci` regression gate.
  4. Ratchet rule and "never loosen an existing tolerance".
  5. Host classes and mandatory `HostFingerprint` in every report.
  6. Corpus policy: pinned IDs, licence check, no third-party data in git.
  7. Evidence policy: `[A]/[B]/[C]` tags retained; `[B]` stays `Unverified — needs spike` until checked.
  8. DECLARED-GAP list with reasons, reviewed at every milestone close.

---

## 7. Evidence

### 7.1 Repo documents read for this review

Read in full: `NORTH-STAR.md`, `00-charter.md`, `MASTER-ROADMAP.md`, `CURRENT-STATE.md`, `AGENTS.md`, ADRs `001`, `004`, `005`, `006`, `007`, `008`, `009`, `010`, research `R1`, `R3`, `R4`, prompts `README.md`, `01-researcher-master.md`, `02-planner-master.md`, `03-builder-session-template.md`, `package.json`.

Known only through their ADR summaries (`006`, `010`): research `R2`, `R5`.

Not read or not provided: `packages/` source, `.agents/` rules and skills, ADRs `002` and `003`, session reports, `active-session.md`, queued prompts, `SESSION-REPORT-TEMPLATE.md`, `LIVE-TESTING-GUIDE.md`, lock and tsconfig files.

### 7.2 Web sources (retrieved 2026-11-23)

| Topic | Source |
| :--- | :--- |
| Parasolid default precision `1e-8`, 1 km working area, angular `1e-11` | Bentley MicroStation help, "Advanced Unit Settings": https://docs.bentley.com/LiveContent/web/MicroStation%20Help-v25/en/AdvancedUnitSettings.html |
| ASM tolerance `1e-8 m`, +/-100 m envelope | Autodesk Inventor help, "About Model Size and Data Precision": https://help.autodesk.com/cloudhelp/2017/ENU/Inventor-Help/files/GUID-84623939-38A8-49BF-8D97-BB9DA3697056.htm |
| ACIS precision `1e-6` | Abaqus/CAE guide 10.2.2: https://abaqus-docs.mit.edu/2017/English/SIMACAECAERefMap/simacae-c-impconcprecision.htm ; Cubit "Geometry Accuracy": https://cubit.sandia.gov/files/cubit/17.10/help_manual/WebHelp/geometry/cleanup_and_defeaturing/geometry_accuracy.htm |
| SolidWorks on Parasolid; kernel robustness history | Novedge: https://novedge.com/blogs/design-news/design-software-history-boolean-modeling-in-cad-csg-origins-b-rep-breaking-points-and-robustness-solutions |
| Blend overflow handling in Parasolid | Shapr3D, "What is B-rep": https://www.shapr3d.com/content-library/what-is-b-rep |
| OCCT fillet/boolean reliability reports | https://dev.opencascade.org/content/filleting-and-boolean-reliability ; https://dev.opencascade.org/content/fillet-solid-fails |
| D-Cubed licensees and accuracy statement | Siemens: https://blogs.sw.siemens.com/plm-components/geometric-constraint-solving-1-introduction/ |
| SPECapc for Solidworks metrics and models | https://www.spec.org/products/fairuse/specapc_for_solidworks ; https://spec.org/gwpg/publish/sw2019_rel.html |
| NIST MBE PMI test cases | https://www.nist.gov/el/systems-integration-division-73400/mbe-pmi-validation-and-conformance-testing-project ; https://www.mbx-if.org/home/?p=1310 |
| CAx-IF validation properties v4.6 | https://www.mbx-if.org/documents/rec_prac_gvp_v46.pdf |
| VDA 4955 check defaults (`0.020 mm`) | PTC Creo ModelCheck: https://support.ptc.com/help/creo/creo_pma/usascii/model_analysis/modelcheck/GeomIntegrityCHECK_Configuration_Options_and_The.html |
| SASIG PDQ -> ISO 10303-59 | https://committee.iso.org/standard/43436.html |
| Fusion 360 Gallery dataset | https://arxiv.org/pdf/2010.02392 ; https://www.github.com/AutodeskAILab/Fusion360GalleryDataset |
| Rhino `UnrollSrf`, `Squish` | https://docs.mcneel.com/rhino/8/help/en-us/commands/unrollsrf.htm ; https://docs.mcneel.com/rhino/8/help/en-us/commands/squish.htm ; https://discourse.mcneel.com/t/difference-between-unrollsrfuv-and-squish/158175 |
| SolidWorks image quality "Deviation" | https://help.solidworks.com/2024/English/SWConnected/swdotworks/HIDD_OPTIONS_IMAGE_QUALITY.htm |
| SolidWorks 2026 large-assembly and AI features | https://blogs.solidworks.com/products/solidworks/whats-new-in-solidworks-2026-design ; https://www.solidworks.com/product/solidworks-design/software-embed |
| Fusion 5-axis and Manufacturing Extension | https://www.autodesk.com/solutions/5-axis-machining ; https://www.autodesk.com/products/fusion-360/blog/fusion-360-machining-extension-beyond-5-axis-machining/ |
| Fusion 2026 updates (PMI, turning, Auto Timeline) | https://www.autodesk.com/products/fusion-360/blog/september-2026-major-product-update-whats-new/ ; https://www.autodesk.com/products/fusion-360/blog/top-5-features-october-2026-fusion-update/ |
| ISO 10791-7:2020; NAS 979 | https://www.iso.org/standard/73814.html ; https://daaam.info/Downloads/Pdfs/proceedings/proceedings_2018/023.pdf |
| WebAssembly memory limits | https://v8.dev/blog/4gb-wasm-memory ; https://spidermonkey.dev/blog/2025/01/15/is-memory64-actually-worth-using.html |
