# Chapter 1 — Platform Architecture, Precision Profiles, Units & Persistence

This chapter explains how SJ Cad is structured under the hood, how coordinates and units flow through the headless kernel without rounding drift, how expressions and document history stay deterministic, and how local-first storage, File System Access, and offline PWA packaging work.

---

## 1. Modular 7-Package Topology (ADR 012)

SJ Cad strictly separates pure engineering math from browser UI and WebGL rendering across **6 headless domain packages** and **1 browser workbench application**:

| Package | Workspace Name | Responsibility | Hard Boundary Rule |
| :--- | :--- | :--- | :--- |
| `packages/kernel` | `@sjcad/kernel` | Core B-Rep port & `occt-wasm` adapter, `DocumentSession`, `FeatureExtensionRegistry`, precision profiles, parameter engine, 2D sketcher & solver, NURBS surfacing, persistent topology, PDQ checker, sheet-metal & machinery math, benchmark harness | Zero DOM/Three.js/WebGL/browser-storage imports; **only** `packages/kernel/src/adapter/occt-wasm-kernel.ts` may import `occt-wasm` |
| `packages/interchange` | `@sjcad/interchange` | Tier-1 2D/3D production interchange: 1:1 SVG, DXF (`AC1015`/`AC1009`), HPGL, drag/tangential knife kinematics, kerf library, clicker-die validation, tiled pass-through, HLR, CAx-IF STEP, watertight STL/3MF, setup sheets, Bridgeport DRO | 100% headless Node + Worker safe |
| `packages/leather` | `@sjcad/leather` | 4-tier `UnrollSrf`/`Squish` & `SquishBack`, stitch lines (SPI & pricking irons), hide library, parametric belts/wallets/watch straps/gussets/laminates, **Option A Multi-Ply Specialty Leather Construction Studio & 1:1 Cut-List CAM (`EQ-LEATH-012`/`EQ-LEATH-013`, `Trap L1`–`L4`)**, Clipper2 Minkowski NFP/IFP nesting | 100% headless Node + Worker safe |
| `packages/horology` | `@sjcad/horology` | ISO 53 involute & NIHS-20-02 epicycloidal/ogival watch gears, normative ISO 286 limits/fits, friction jewels, micro-fasteners, 1D/3D WC/RSS/`Cp`/`Cpk` stacks, N-stage gear-train kinematics, 3 escapements, 48-month perpetual calendar, VDA 4955 | 100% headless Node + Worker safe |
| `packages/assembly` | `@sjcad/assembly` | `SO(3)`/`SE(3)` Lie algebra, 19-mate KKT active-set solver, acyclic instance DAG, Steiner parallel-axis mass/CoM/inertia rollup, 3-stage B-Rep interference, deterministic BOM | 100% headless Node + Worker safe |
| `packages/cam` | `@sjcad/cam` | Tool & material library, 2.5D/3-axis/`3+2`/5-axis milling toolpaths, 8-topology rotary kinematics, Z-Map & Tri-Dexel volumetric stock/collision simulation, 8-dialect milling posts + `C-07` FK back-plot, `H-07` Ph. 1 2-axis turning & Swiss-type lathe CAM (`G70`/`G71`/`G75`/`G76`), `H-07` Ph. 2 live-tooling C/Y-axis mill-turn & Swiss sub-spindle CAM (`G112`/`G12.1` polar, axial/radial live drilling, `G17`/`G19` Y-axis slots, `G199`/`M213` sub-spindle transfer, 3 lathe dialects + independent 4-axis+sub `8/8` FK back-plot), and **Option C Multi-Setup Workholding & CNC Probing / Bridgeport Series I Edge-Finder Pickup Cycles (`EQ-CAM-012`/`EQ-CAM-013`, `Trap W1`–`W5`)** | 100% headless Node + Worker safe |
| `packages/app` | `@sjcad/app` | 9-tab Ribbon Workbench UI, dedicated Web Worker (`cad.worker.ts`), Three.js WebGL2 viewport, SVG sketch overlay, crash-safe autosave, FSA file I/O, Shop Calibration store, offline PWA Service Worker | Never runs OCCT on main UI thread; obeys `P-18 <= 500,000 B` JS Brotli & `P-17 = 0` long tasks |

Automated boundary enforcement runs on every `npm run verify` via `packages/kernel/tests/boundaries.test.ts` (verifying zero DOM/Three.js/storage imports in headless packages and single-file `occt-wasm` confinement).

### Off-Thread Web Worker Protocol & WASM Handle Arena
- **Protocol (`packages/app/src/worker/protocol.ts`):** All geometry, solving, unrolling, assembly, horology, interchange, offline verification, material compensation, and CAM computations run inside `packages/app/src/worker/cad.worker.ts` across **52 strictly typed RPC commands** (unchanged in `v1.13.0`, powered by frozen `occt-wasm@5.18.6-sjcad.3` at `+0 B` WASM with native `XCAFDoc_DimTolTool` semantic PMI, `BRepBndLib::AddOptimal` fallback, and bounded UV trim clamp; all **26** parametric `FeatureKind`s — 3 primitives + 23 feature kinds including `sketch3d` and `directEdit` — flow through existing `EXECUTE` commands; Option A Multi-Ply Specialty Leather Construction Studio & 1:1 Cut-List CAM flows through existing `BUILD_LEATHER_PATTERN` [`'specialty-multi-ply'`] auto-feeding `RUN_LEATHER_NESTING`, `EXPORT_TIER1_2D`, and `VALIDATE_CLICKER_DIE_BATCH`; `D-02` Phase 1 & Phase 2, `X-04` STEP AP242 Semantic PMI, and Interactive 3D PMI Viewport Annotations & Live `H-04` Tolerance Stack-Up Link flow through existing `GENERATE_HLR_PREVIEW`/`EXPORT_HLR_OR_SETUP_PACKAGE` RPCs; and `H-07` Ph. 1 & Ph. 2 turning/mill-turn CAM plus **Option C Multi-Setup Workholding & CNC Probing / Bridgeport Edge-Finder Pickup Cycles** flow through existing `GENERATE_CAM_TOOLPATH`/`RUN_CAM_SIMULATION`/`POST_PROCESS_CAM_PROGRAM` RPCs with `0` edits to `main.ts` or `viewport/**` and `0` extra WebGL draw calls) grouped into 12 domains:
  1. *Lifecycle & Document Session (7):* `INIT`, `EXECUTE`, `UNDO`, `REDO`, `SERIALIZE_DOCUMENT`, `LOAD_DOCUMENT`, `DISPOSE`
  2. *B-Rep Inspection & Timeline (5):* `INSPECT_PLANAR_FACES`, `INSPECT_EDGES`, `INSPECT_FACES`, `GET_VALID_REORDER_RANGE`, `EXPORT_STEP`
  3. *2D Sketch Solver (1):* `SOLVE_SKETCH_PREVIEW`
  4. *Leathercraft & Surfacing Studio (4):* `GET_STUDIO_METADATA`, `RUN_UNROLL_SQUISH`, `BUILD_LEATHER_PATTERN`, `RUN_LEATHER_NESTING`
  5. *Tier-1 2D/3D Interchange (3):* `EXPORT_TIER1_2D`, `EXPORT_TIER1_3D`, `VALIDATE_CLICKER_DIE_BATCH`
  6. *NURBS, Surface QA & Instancing (3):* `PREVIEW_NURBS_SURFACE`, `RUN_SURFACE_ANALYSIS`, `BUILD_INSTANCED_PREVIEW`
  7. *Multi-Body Assembly, Mates & Exploded Views (7):* `LOAD_ASSEMBLY_PRESET`, `UPDATE_ASSEMBLY_INSTANCE`, `EXPORT_ASSEMBLY_STEP`, `CLEAR_ASSEMBLY`, `SOLVE_ASSEMBLY_MATES`, `RUN_ASSEMBLY_INTERFERENCE`, `EVALUATE_ASSEMBLY_EXPLODE`
  8. *Sheet Metal & Orthographic HLR (5):* `BUILD_SHEET_METAL_PREVIEW`, `CLEAR_SHEET_METAL_PREVIEW`, `EXPORT_SHEET_METAL_FLAT`, `GENERATE_HLR_PREVIEW`, `EXPORT_HLR_OR_SETUP_PACKAGE`
  9. *Mechanical Horology & HG-2 Pair (7):* `BUILD_HOROLOGY_PART`, `CLEAR_HOROLOGY_PREVIEW`, `EXPORT_HOROLOGY_STEP`, `EVALUATE_HOROLOGY_FITS`, `BUILD_HG2_PAIR`, `RUN_HG2_MESH_CYCLE`, `EXPORT_HG2_HANDOFF`
  10. *Multi-Axis CAM (4):* `GENERATE_CAM_TOOLPATH`, `RUN_CAM_SIMULATION`, `POST_PROCESS_CAM_PROGRAM`, `CLEAR_CAM_OVERLAY`
  11. *Parametric Configurations & Batch Export (3):* `IMPORT_CONFIGURATION_CSV`, `EXPORT_CONFIGURATION_CSV`, `BATCH_EXPORT_CONFIGURATIONS`
  12. *Offline Virtual Machine Verifier & Bidirectional Material Compensation (3):* `VERIFY_MACHINE_ARTIFACT`, `GENERATE_CALIBRATION_COUPON`, `EVALUATE_MATERIAL_COMPENSATION`
- **Zero-Copy Transfer & Leak-Free Arena (`P-13 = 0`):** Tessellation arrays (`Float32Array` positions/normals, `Uint32Array` indices) and `sketch3d` wireframe segment buffers (`primarySegmentsMm`, `constructionSegmentsMm`) are copied out of WASM linear memory into standalone `ArrayBuffer`s before zero-copy Worker `Transferable` transfer so WASM memory is never detached. Temporary OCCT handles execute inside `checkpoint()` / `releaseSince(mark)` / `withTempShapes()` wrappers enforcing `getActiveShapeCount() === 0` and `getWasmShapeCount() === 0` after teardown.

### 5 SW-Precached External Knowledge Packs (`/knowledge/*-v1.json`, `+0 B` `P-18` JS)
To keep heavy domain tables, shop catalogs, and help copy strictly outside `dist/assets/*.js` (`+0 B` `P-18` JS) while running 100% offline under `COOP`/`COEP`, `packages/app/public/knowledge/` ships **5 deterministic JSON knowledge packs** automatically precached by `packages/app/pwa-sw-plugin.ts`:
1. `/knowledge/shop-catalogs-v1.json` — UI copy tables (`copyTable`, `shortCopyTable`), `uiIcons`, `uiSelectOptions`, and static machinery/horology/CAM starter catalogs hydrated post-ready.
2. `/knowledge/leather-knowledge-v1.json` — Wave 12 `OR-17` multi-layer leather physics, global belt sizing tables, stitching/lacing catalogs, and 8-layer leather CAM descriptors.
3. `/knowledge/hover-help-v1.json` — Wave 13–24 `OR-14` Universal Hover-Help catalog (`716` exact entries + `33` prefixes = `749` keys, `100%` static + live-DOM control coverage).
4. `/knowledge/virtual-machines-v1.json` — Wave 13 `OR-15` Offline Virtual Machine catalog (`15` presets across `11` shop machine classes including Elegoo Saturn 4 Ultra `0.019 mm`, Trotec Speedy 400, Herman Schwabe `20T`/`40T`, Bridgeport Series I, Tajima `.DST`, and CNC mills).
5. `/knowledge/material-compensation-v1.json` — Wave 13 `OR-16` Bidirectional Material Compensation catalog (`9` families, `60` presets: `42` shrinkage, `8` expansion, `10` stable).

---

## 2. Canonical Coordinate System & Exact Unit Conversions (`EQ-CORE-001`)

- **Provenance:** `exact-analytical`
- **Source:** `packages/kernel/src/precision/precision-profile.ts` (`fromCanonicalMm`, `toCanonicalMm`, `formatLength`)
- **Coordinate Frame:** Right-handed **Z-up** (`+X` Right, `+Y` Back, `+Z` Up).
- **Canonical Storage:** Every geometric coordinate, tolerance, dimension, mass property, and persisted `.sjcad.json` value is stored in **IEEE-754 double-precision millimeters (`mm`)** (53 bits of significand $\approx 15.95$ decimal digits; at $1000\text{ mm}$ scale, 1 ULP $\approx 1.14 \times 10^{-13}\text{ mm}$, seven orders of magnitude finer than the `horology` solver tolerance).
- **Exact Conversions:**
  $$1\text{ in} \equiv 25.4\text{ mm (exact)}, \qquad 1\text{ mm} \equiv 1000\text{ }\mu\text{m (exact)}$$
  $$v_{\mu\text{m}} = 1000\,v_{\text{mm}}, \qquad v_{\text{in}} = \frac{v_{\text{mm}}}{25.4}, \qquad v_{\text{mm}} = 25.4\,v_{\text{in}} = \frac{v_{\mu\text{m}}}{1000}$$
- **Display Formatting Defaults (`formatLength`):** `mm` -> `3` decimals, `um` (`µm`) -> `1` decimal, `in` -> `4` decimals; negative zero (`-0`) is normalized to `0`; non-finite inputs throw `RangeError`.
- **UI Unit Sync Safety:** Switching the top-bar unit selector (`mm` / `µm` / `in`) converts only presentation values without rewriting canonical `mm` state (round-trip drift `<= 1e-12 mm`). **Exception by design:** CAM Tab 3 output units (`G21 mm` / `G20 in`) remain an explicit, independent machine-controller switch so changing viewport display units can never silently post inch G-code to a metric controller.

---

## 3. Domain Precision Profiles (`EQ-CORE-002`)

- **Provenance:** `normative` (locked in `docs/architecture/NORTH-STAR.md` §2)
- **Source:** `packages/kernel/src/precision/precision-profile.ts` (`PRECISION_PROFILES`, `getPrecisionProfile`)

Every parameter in `PRECISION_PROFILES` is immutable and scales B-Rep, solver, boolean, shell, sweep, healing, unroll, and tessellation bounds consistently:

| Tolerance / Parameter | `horology` (Watchmaking) | `machining` (Industrial CNC) | `leather` (Surfacing & Goods) |
| :--- | :---: | :---: | :---: |
| `brepToleranceMm` | `1e-4 mm` (`0.1 µm`) | `1e-3 mm` (`1 µm`) | `5e-2 mm` (`0.05 mm`) |
| `solverToleranceMm` | `1e-6 mm` | `1e-5 mm` | `1e-4 mm` |
| `solverInternalStopMm` (`0.01 × solverTol`) | `1e-8 mm` | `1e-7 mm` | `1e-6 mm` |
| `booleanFuzzyToleranceMm` | `1e-5 mm` | `1e-4 mm` | `1e-3 mm` |
| `booleanSimplifyAngularTolRad` | `1e-4 rad` | `1e-4 rad` | `5e-4 rad` |
| `shellToleranceMm` | `1e-5 mm` | `1e-4 mm` | `1e-3 mm` |
| `sweepTol3dMm` / `sweepBoundTolMm` | `1e-5 mm` | `1e-4 mm` | `1e-2 mm` |
| `sweepTolAngularRad` | `1e-3 rad` | `1e-2 rad` | `2e-2 rad` |
| `wireHealingToleranceMm` | `1e-5 mm` | `1e-4 mm` | `1e-3 mm` |
| `loopWeldToleranceMm` | `1e-5 mm` | `1e-4 mm` | `5e-3 mm` |
| `minFeatureSizeMm` | `1e-3 mm` (`1 µm`) | `1e-2 mm` (`10 µm`) | `5e-2 mm` (`50 µm`) |
| `unrollMaxEdgeErrorMm` | `5e-3 mm` | `2e-2 mm` | `5e-2 mm` |
| `defaultTessellation.linearDeflectionMm` | `5e-4 mm` | `1e-2 mm` | `5e-2 mm` |
| `defaultTessellation.angularDeflectionRad` | `0.15 rad` | `0.25 rad` | `0.35 rad` |
| `defaultDisplayUnit` / `Decimals` | `mm` / `4` | `mm` / `3` | `mm` / `2` |

> **Why `solverInternalStopMm = 0.01 × solverToleranceMm`:** Stopping Newton/Dogleg iterations 100× tighter than the user-facing solver tolerance ensures constraint residuals remain cleanly below `solverToleranceMm` even after downstream B-Rep projection, coincidence cluster snapping, or floating-point re-serialization.

---

## 4. Parameter Expression Engine & DAG Evaluator (`EQ-CORE-003`)

- **Provenance:** `exact-analytical`
- **Source:** `packages/kernel/src/parameters/{parameter-types,expression-parser,parameter-evaluator}.ts` (`PARAMETER_UNIT_DEFINITIONS`, `parseParameterExpression`, `evaluateParameterExpression`, `evaluateParameterTable`)
- **Zero-`eval` Recursive-Descent Grammar:** Hard caps `MAX_EXPRESSION_LENGTH = 4096` chars, `MAX_PARSE_DEPTH = 128`. Operator precedence (lowest to highest): `+`/`-` (left-assoc) -> `*`/`/` (left-assoc) -> unary `+`/`-` -> `^` (**right-assoc**, so `2^3^2 = 2^(3^2) = 512`) -> primary (`number[unit]`, `identifier`, `func(...)`, `(expr)[unitCast]`).
- **Built-in Constants & Functions:** `pi` ($\pi$), `e` ($e$); 14 math functions: `abs`, `min`, `max`, `sqrt`, `sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `atan2`, `floor`, `ceil`, `round`.
- **Supported Units & Canonical Scales:**
  - Length (`(L=1, A=0)` -> `mm`): `mm = 1`, `cm = 10`, `m = 1000`, `in = 25.4`, `um = 0.001`
  - Angle (`(L=0, A=1)` -> `rad`): `rad = 1`, `deg = pi / 180`
  - Scalar (`(L=0, A=0)`): `scalar = 1`
- **Dimensional Exponent Algebra:** Every AST node tracks integer exponents `(lengthExp, angleExp)`:
  - `+`, `-`, `min`, `max`, `atan2` require identical exponents (preventing silent `mm + deg` or `mm + scalar` bugs).
  - `*` adds exponents: `(L_1, A_1) * (L_2, A_2) = (L_1 + L_2, A_1 + A_2)`.
  - `/` subtracts exponents and throws `DIVIDE_BY_ZERO` if divisor is `0`.
  - `sqrt` requires even `(L, A)` and value `>= 0`; `^` requires dimensionless exponent (and integer exponent for dimensional bases).
  - `sin`/`cos`/`tan` accept angle or scalar and return scalar; `asin`/`acos`/`atan` accept scalar (`[-1, 1]` for `asin`/`acos`) and return angle.
  - Final top-level result must reduce to `scalar (0,0)`, `length (1,0)`, or `angle (0,1)` (else `UNIT_MISMATCH`).
- **Cycle Rejection:** `evaluateParameterTable()` runs a 3-color structural DFS (`0=unvisited`, `1=visiting`, `2=visited`) before evaluating any numbers, throwing `ParameterError('CYCLIC_REFERENCE')` with the exact `cyclePath` loop if cyclic, otherwise evaluating in strict post-order topological order.

### Parametric Configuration Tables & RFC 4180 CSV Families (`EQ-CORE-006`)
- **Provenance:** `exact-analytical` (`G-11` #1, `OR-05`, `F-09`, `K-08`)
- **Source:** `packages/kernel/src/parameters/configurations.ts` (`DocumentConfigurationTable`, `resolveConfigurationParameters`, `exportConfigurationsToCsv`, `parseConfigurationsFromCsv`, `generateBeltSizeFamilyConfigurations`)
- **Override Resolution & Feature Suppression:** Every named configuration row carries a strict slug ID (`/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/`), ordered parameter expression overrides, and optional suppressed feature IDs. Active parameter resolution applies:
  $$p_{\text{eff}}(k) = \begin{cases} \text{row.parameterOverrides}[k] & \text{if } k \in \text{row.parameterOverrides} \\ p_{\text{base}}(k) & \text{otherwise} \end{cases}$$
  before evaluating the full DAG (`evaluateParameterTable`), guaranteeing zero cycle bypasses or dimensional mismatches across configurations.
- **Deterministic RFC 4180 CSV & 31-Row Belt Size Family:** `exportConfigurationsToCsv` and `parseConfigurationsFromCsv` enforce LF-only (`\n`) RFC 4180 quoting/escaping for `K-08` byte-for-byte determinism (`0` timestamps). `generateBeltSizeFamilyConfigurations()` generates the canonical **31-size belt family**: `18` US sizes (`26–60 in` in `2 in` increments) + `13` EU sizes (`70–130 cm` in `5 cm` increments) for one-click batch export via `BATCH_EXPORT_CONFIGURATIONS`.

---

## 5. Product Data Quality (PDQ) & Spherical Tessellation Guard (`EQ-CORE-004`, `EQ-CORE-005`)

### A. Profile-Scaled PDQ Checker (`EQ-CORE-004`)
- **Provenance:** `normative` (VDA 4955 + horology micro-scale floor)
- **Source:** `packages/kernel/src/quality/pdq-checker.ts` (`VDA_4955_DEFAULT_THRESHOLD_MM = 0.02`, `getPdqThresholdMm`, `getPdqToleranceLimitMm`, `checkShapePdq`)
- **Exact Checks:**
  1. `INVALID_SHAPE`: `kernel.isValidShape(shape)` must return `true`.
  2. `TOLERANCE_VIOLATION`: Max vertex/edge/face/shape B-Rep tolerance must satisfy $\text{tol}_{\max} \le \min(\text{brepToleranceMm}, 0.020\text{ mm})$ (`1e-4` horology, `1e-3` machining, `0.020` leather).
  3. `SLIVER_FACE`: Every face must have finite centroid, normal norm `>= 1e-6`, and area $A \ge L_{\min}^2$, where $L_{\min} = 0.001\text{ mm}$ (`horology`) or `0.020 mm` (`machining`/`leather`).
  4. `TINY_EDGE`: Every non-pole edge must have length $L \ge L_{\min}$ (analytic UV pole/apex edges with $L \le 10^{-12}\text{ mm}$ on a single `'sphere'`/`'cone'` face are exempt).

### B. Spherical Face Tessellation Chord Compensation (`EQ-CORE-005`)
- **Provenance:** `exact-analytical` (ADR 011 `K-09`)
- **Source:** `packages/kernel/src/adapter/occt-wasm-kernel.ts` (`createOcctWasmKernel` -> `#resolveOcctTessellationOptions`)
- **Why It Exists:** OCCT's `BRepMesh_SphereRangeSplitter` computes UV tessellation steps along meridians/parallels whose diagonal chord across a quad overshoots the requested `linearDeflection` by `~2.1×` on spherical faces. SJ Cad inspects the cached spherical-face flag and passes:
  $$\delta_{\text{occt}} = \begin{cases} 0.4\,\delta_{\text{requested}} & \text{if shape has a spherical face} \\ \delta_{\text{requested}} & \text{otherwise} \end{cases}$$
  guaranteeing actual mesh chord deviation strictly `<= linearDeflection` across all primitives and booleans without slowing down planar/cylindrical tessellation.

---

## 6. Document Persistence, Local Files, Offline PWA & Bundle Hygiene

- **Deterministic `.sjcad.json` Persistence (`packages/kernel/src/document/document-persistence.ts`):** `CURRENT_DOCUMENT_SCHEMA_VERSION = 1`. Produces timestamp-free deterministic JSON (`K-08`) with transactional `loadState`, version migration (`v0 -> v1` + custom multi-hop), feature suppression cascade (`SET_FEATURE_SUPPRESSED`), and interactive Timeline Rollback (`SET_ROLLBACK`).
- **Crash-Safe Dual Autosave (`packages/app/src/persistence/autosave-store.ts`):** Writes a synchronous `localStorage` shadow (`sjcad:autosave:v1:active`) before any microtask yield plus asynchronous IndexedDB (`sjcad-autosave-v1`), proven across `50/50` killed-tab crash-recovery cycles (`E-03`) with zero data loss.
- **Native File System Access (`packages/app/src/persistence/file-io.ts`):** Remembers `FileSystemFileHandle` for in-place `Ctrl+S` saves and `FileSystemDirectoryHandle` for direct **Shop Output Folder** exports; supports drag-and-drop and PWA OS `launchQueue` file opening; automatically falls back to standard `Blob` downloads on Firefox/Safari or Playwright (`navigator.webdriver`).
- **Offline Loopback Server & PWA (`scripts/serve-dist.mjs`, `packages/app/pwa-sw-plugin.ts`):**
  - Requires a Secure Context (`http://127.0.0.1:4173`, `localhost`, or `https://`) sending `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` for `SharedArrayBuffer` / `occt-wasm` pthreads and Service Worker registration.
  - Content-addressed precache (`sjcad-precache-<sha256_8>`, `dist/sw.js < 5,000 B`) caches `/`, `/index.html`, `/manual.html`, `/manifest.json`, icons, JS, CSS, Worker, and WASM so both the CAD workbench and this complete manual run **100% offline**.
- **Immutable `P-18` Bundle Gate (`scripts/check-bundle-size.mjs`):** Static Brotli `q=11` limits `<= 500,000 B` across `packages/app/dist/assets/*.js` and `<= 5,000,000 B` across `*.wasm`. Because `/manual.html` is emitted outside `dist/assets/*.js`, this manual contributes **`+0 B`** to `P-18`.
