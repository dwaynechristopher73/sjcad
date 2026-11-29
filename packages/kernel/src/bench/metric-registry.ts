import type { PrecisionProfileId } from '../precision/precision-profile.js';

/** Competitive benchmark metric groups defined in ADR 011 §8 and ADR 013 §9. */
export type MetricGroup =
  | 'K'
  | 'S'
  | 'F'
  | 'U'
  | 'L'
  | 'A'
  | 'H'
  | 'X'
  | 'C'
  | 'P'
  | 'D'
  | 'E'
  | 'Q';

/** Parity tier governing milestone gating and scorecard accounting (ADR 011 §1). */
export type MetricTier = 'MUST_MATCH' | 'BEAT' | 'DECLARED_GAP';

/** Execution gate class: deterministic verify, timed bench, or report-only (ADR 011 §2). */
export type MetricGate = 'verify' | 'bench' | 'report_only';

/** Evidence confidence tag from R6 & ADR 011 §5. */
export type SourceConfidence = 'A' | 'B' | 'C';

/** Host class governing execution and regression rules (ADR 011 §4). */
export type HostClass = 'any' | 'desktop' | 'ci';

/** Comparison operator used to evaluate a measured metric against its target. */
export type MetricComparator = 'lte' | 'gte' | 'eq';

/** Canonical specification for a single competitive benchmark metric. */
export interface MetricSpec {
  readonly id: `${MetricGroup}-${string}`;
  readonly title: string;
  readonly unit: string;
  readonly comparator: MetricComparator;
  readonly target: number;
  readonly targetSummary: string;
  readonly tier: MetricTier;
  readonly gate: MetricGate;
  readonly hostClass: HostClass;
  readonly profile?: PrecisionProfileId | undefined;
  readonly competitorBaseline: string;
  readonly source: SourceConfidence;
  readonly milestone: string;
  readonly gapReason?: string | undefined;
}

/** Aggregate counts of metrics in a registry by tier, gate, and group. */
export interface RegistryCounts {
  readonly total: number;
  readonly mustMatch: number;
  readonly beat: number;
  readonly declaredGap: number;
  readonly byGate: Readonly<Record<MetricGate, number>>;
  readonly byGroup: Readonly<Record<MetricGroup, number>>;
}

/**
 * Canonical 112-metric competitive benchmark registry locked in ADR 011 §8, ADR 013 §9, and ADR 020 §3
 * (80 MUST_MATCH | 25 BEAT | 7 DECLARED_GAP; 74 verify | 26 bench | 12 report_only).
 */
export const METRIC_REGISTRY: readonly MetricSpec[] = [
  // ---------------------------------------------------------------------------
  // Group K — Kernel Precision & Geometric Accuracy (11 metrics)
  // ---------------------------------------------------------------------------
  {
    id: 'K-01',
    title: 'Smallest feature surviving extrude -> cut -> fillet -> STEP round trip',
    unit: 'mm',
    comparator: 'lte',
    target: 1e-5,
    targetSummary:
      'Step 1e-3 / 1e-2 / 5e-2 mm survives; dim error <= 1e-5 / 1e-4 / 1e-3 mm (Q1)',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'Parasolid linear resolution 1e-5 mm; vendors advise staying well above it [A]',
    source: 'A',
    milestone: 'INFRA-BENCH-1a',
  },
  {
    id: 'K-02',
    title:
      'Volume, area, centroid of box, cylinder, cone, sphere, torus at 0.05 / 50 / 5,000 mm vs closed form',
    unit: 'ratio',
    comparator: 'lte',
    target: 1e-10,
    targetSummary:
      'Ratcheted: <= 1e-10 planar / <= 1e-9 curved (>= 50 mm elementary); <= 1e-8 / 1e-7 full sweep',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline: 'No published commercial error figure [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-1a',
  },
  {
    id: 'K-03',
    title:
      '20-op known-answer part (extrudes, cuts, patterns, fillets) vs closed-form volume & dims',
    unit: 'ratio',
    comparator: 'lte',
    target: 1e-7,
    targetSummary: 'Vol rel <= 1e-7; dims <= 1e-5 / 1e-4 / 1e-3 mm (Q1)',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline: 'No published commercial chained-op benchmark [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-1a',
  },
  {
    id: 'K-04',
    title:
      'Tolerance growth: max vertex/edge/face tolerance (toBREP() parser) after 50 chained booleans',
    unit: 'mm',
    comparator: 'lte',
    target: 1e-5,
    targetSummary: '<= 1e-5 / 1e-4 / 1e-3 mm (Q1)',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline: 'Parasolid session precision 1e-5 mm [A]',
    source: 'A',
    milestone: 'INFRA-BENCH-1a',
  },
  {
    id: 'K-05',
    title: 'Angular closure of 360-instance circular pattern; datum axis direction error',
    unit: 'rad',
    comparator: 'lte',
    target: 1e-11,
    targetSummary: '<= 1e-11 rad',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline: 'Parasolid angular resolution 1e-11 rad [A]',
    source: 'A',
    milestone: 'INFRA-BENCH-1a',
  },
  {
    id: 'K-06',
    title: 'Modeling envelope: repeat K-03 translated 0, 1 m, 10 m from origin (>10 m declared gap)',
    unit: 'ratio',
    comparator: 'lte',
    target: 1e-7,
    targetSummary: 'Same pass limits as K-03 out to 10 m',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline: 'Parasolid 1 km modeling box; ASM +/-100 m [A]',
    source: 'A',
    milestone: 'INFRA-BENCH-1a',
  },
  {
    id: 'K-07',
    title:
      'Mixed scale: m = 0.05 mm watch gear & 2,000 mm panel in one doc, both valid, exact interference',
    unit: 'mm',
    comparator: 'lte',
    target: 1e-5,
    targetSummary: 'Both valid; K-01 limits hold',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline: 'Handled by SolidWorks and Fusion kernels [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M6.1',
  },
  {
    id: 'K-08',
    title:
      'Export determinism: canonical STEP (IB1a) & SVG/DXF (M3.2) bytes identical across 3 runs & hosts',
    unit: 'pct',
    comparator: 'eq',
    target: 100,
    targetSummary: '100% byte-identical',
    tier: 'BEAT',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'Byte determinism not claimed by SolidWorks or Fusion [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-1a (STEP) / M3.2 (SVG/DXF)',
  },
  {
    id: 'K-09',
    title: 'Tessellation chordal deviation on sphere, torus, B-spline loft face',
    unit: 'mm',
    comparator: 'lte',
    target: 5e-4,
    targetSummary: 'Measured max chord error <= profile linearDeflectionMm (5e-4 / 1e-2 / 5e-2 mm)',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline: 'SolidWorks Deviation setting defines max chordal deviation [A]',
    source: 'A',
    milestone: 'INFRA-BENCH-1a',
  },
  {
    id: 'K-10',
    title: 'Mass properties: center of mass & inertia tensor vs closed form',
    unit: 'ratio',
    comparator: 'lte',
    target: 1e-6,
    targetSummary: 'Rel error <= 1e-6 (ratchet toward 1e-8)',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'Selectable accuracy, no published commercial error [B] [C] Unverified — needs spike',
    source: 'B',
    milestone: 'INFRA-BENCH-1a',
  },
  {
    id: 'K-11',
    title: 'Solid validity: every feature output across all solid FeatureKinds passes isValidShape',
    unit: 'pct',
    comparator: 'eq',
    target: 100,
    targetSummary: '100% valid',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks Check Entity / Fusion validation tools [B] Unverified — needs spike',
    source: 'B',
    milestone: 'INFRA-BENCH-1a',
  },

  // ---------------------------------------------------------------------------
  // Group S — Sketcher (8 metrics)
  // ---------------------------------------------------------------------------
  {
    id: 'S-01',
    title: 'Solver residual on fully constrained sketches across all 3 profiles',
    unit: 'mm',
    comparator: 'lte',
    target: 1e-6,
    targetSummary: 'Ratcheted: <= 1e-6 / 1e-6 / 1e-4 mm',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline: 'D-Cubed 2D DCM: accuracy bounded by machine resolution [A]',
    source: 'A',
    milestone: 'INFRA-BENCH-1b',
  },
  {
    id: 'S-02',
    title: 'Constraint types supported vs R6 §2.2',
    unit: 'count',
    comparator: 'gte',
    target: 21,
    targetSummary: 'Existing 18 + symmetric, collinear (M3.4a), G2 (M4.1)',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks ~17 relations, Fusion ~12 constraints [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M3.4a / M4.1',
  },
  {
    id: 'S-03',
    title: 'Sketch entity & modify tool coverage vs R6 §2.2',
    unit: 'pct',
    comparator: 'eq',
    target: 100,
    targetSummary:
      'Ellipse, slot, polygon, offset, trim, extend, mirror, pattern, fillet, project, text (M3.4a); splines (M4.1)',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks and Fusion both ship full sketch entity and modify toolsets [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M3.4a / M4.1',
  },
  {
    id: 'S-04',
    title: 'Diagnostics: exact redundant & minimal conflicting constraint IDs on 30 seeded faults',
    unit: 'pct',
    comparator: 'eq',
    target: 100,
    targetSummary: '100% exact IDs',
    tier: 'BEAT',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks SketchXpert / Fusion over-constrained warnings [B] Unverified — needs spike',
    source: 'B',
    milestone: 'INFRA-BENCH-1b',
  },
  {
    id: 'S-05',
    title: 'Drag-solve latency (p95) on 150 and 400 coupled variables',
    unit: 'ms',
    comparator: 'lte',
    target: 16,
    targetSummary: '<= 4 ms at 150; <= 16 ms at 400',
    tier: 'MUST_MATCH',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline: 'No published commercial drag-solve latency [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-1b',
  },
  {
    id: 'S-06',
    title: 'Large sketch: 1,000 coupled variables drag-solve latency (p95, sparse pure-TS LDL^T)',
    unit: 'ms',
    comparator: 'lte',
    target: 50,
    targetSummary: '<= 50 ms (p95) at 1,000 coupled vars, residual <= 1e-6 mm, 0 branch flips',
    tier: 'MUST_MATCH',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline: 'Sparse commercial 2D constraint solver [B] Unverified — needs spike',
    source: 'B',
    milestone: 'Wave 10',
  },
  {
    id: 'S-07',
    title:
      'Convergence from perturbed starts on 200-sketch corpus (incl. Gallery) & 0 drag branch flips',
    unit: 'pct',
    comparator: 'gte',
    target: 99.5,
    targetSummary: '>= 99.5% converge; 0 branch flips',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'No published commercial perturbation convergence score [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-2',
  },
  {
    id: 'S-08',
    title: "DCEL profile detection on 100 nested/intersecting sketches vs Green's theorem area",
    unit: 'mm2',
    comparator: 'lte',
    target: 1e-9,
    targetSummary: '100% regions; area error <= 1e-9 mm^2',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'No published commercial profile extraction tolerance [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-1b',
  },

  // ---------------------------------------------------------------------------
  // Group F — Features & Robustness (10 metrics)
  // ---------------------------------------------------------------------------
  {
    id: 'F-01',
    title:
      'Feature coverage: all MUST-MATCH rows of R6 §2.2 Solid & Param (incl. G-12 timeline controls)',
    unit: 'pct',
    comparator: 'eq',
    target: 100,
    targetSummary: '100% of MUST-MATCH rows',
    tier: 'MUST_MATCH',
    gate: 'report_only',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks and Fusion both ship full solid and parametric feature sets [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M3.4c',
  },
  {
    id: 'F-02',
    title: 'Fusion 360 Gallery test-split replay (1,725 designs): body count & volume vs Fusion STEP',
    unit: 'pct',
    comparator: 'gte',
    target: 99,
    targetSummary: '>= 99% valid; vol rel <= 1e-5',
    tier: 'MUST_MATCH',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline: 'Fusion 360 Gallery reconstruction dataset ground-truth STEP [A]',
    source: 'A',
    milestone: 'INFRA-BENCH-2',
  },
  {
    id: 'F-03',
    title: 'Fillet/chamfer 40-case torture corpus (blend overflow/setback sub-facet declared gap)',
    unit: 'pct',
    comparator: 'gte',
    target: 90,
    targetSummary:
      '>= 90% succeed; 100% failures return FAULTY_EDGES, 0 crashes/invalid solids',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'Parasolid blend overflow handling vs OCCT [A] [B] Unverified — needs spike',
    source: 'B',
    milestone: 'INFRA-BENCH-2',
  },
  {
    id: 'F-04',
    title: 'Boolean robustness on 500 coplanar/tangent/near-coincident/sliver pairs',
    unit: 'pct',
    comparator: 'gte',
    target: 99,
    targetSummary: '>= 99% valid; 0 silent invalid solids',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'No published commercial boolean robustness corpus score [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-2',
  },
  {
    id: 'F-05',
    title: 'Shell/offset 30-case corpus approaching minimum concave radius',
    unit: 'pct',
    comparator: 'gte',
    target: 95,
    targetSummary: '>= 95% succeed; structured error otherwise',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline: 'No published commercial shell torture score [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-2',
  },
  {
    id: 'F-06',
    title: 'Persistent naming stability across 100 scripted upstream edits under downstream fillet',
    unit: 'count',
    comparator: 'eq',
    target: 0,
    targetSummary: '0 silent wrong-face rebinds; rebind or MISSING_TOPOLOGY_REF',
    tier: 'BEAT',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks and Fusion both occasionally rebind to the wrong face [B] Unverified — needs spike',
    source: 'B',
    milestone: 'INFRA-BENCH-1b',
  },
  {
    id: 'F-07',
    title: 'Undo/redo determinism: 1,000 random command sequences, state hash after undo-all + redo-all',
    unit: 'pct',
    comparator: 'eq',
    target: 100,
    targetSummary: '100% equal state hashes',
    tier: 'BEAT',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'No published commercial undo/redo determinism guarantee [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-1b',
  },
  {
    id: 'F-08',
    title: 'Rebuild equivalence: fresh rebuild from scratch equals cached incremental state hash',
    unit: 'pct',
    comparator: 'eq',
    target: 100,
    targetSummary: '100% equal state hashes',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'No published commercial cache-equivalence benchmark [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-1b',
  },
  {
    id: 'F-09',
    title: 'User parameters & equations drive features; cyclic reference detected structurally',
    unit: 'pct',
    comparator: 'eq',
    target: 100,
    targetSummary: 'Implemented; structured cycle error',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks Equations and Fusion User Parameters both supported [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M3.4b',
  },
  {
    id: 'F-10',
    title: 'Loft/sweep validity on 20 cases incl. guide curves (SweepMode.Auxiliary) & twist',
    unit: 'pct',
    comparator: 'gte',
    target: 95,
    targetSummary: '>= 95% valid; closed-form vol rel <= 1e-6',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks and Fusion both support guide curves and twist [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M3.4c',
  },

  // ---------------------------------------------------------------------------
  // Group U — Surfacing & Flattening (7 metrics)
  // ---------------------------------------------------------------------------
  {
    id: 'U-01',
    title: 'Patch continuity at joins (G3/Class-A sub-facet declared gap)',
    unit: 'pct',
    comparator: 'lte',
    target: 1,
    targetSummary: 'G0 <= brep tol; G1 <= 0.05 deg; G2 <= 1%',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'G2 in SolidWorks/Fusion; G3+ in Rhino/Alias [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M4.1',
  },
  {
    id: 'U-02',
    title: 'Surface analysis tools present: zebra, curvature map, comb, draft, deviation',
    unit: 'count',
    comparator: 'eq',
    target: 5,
    targetSummary: 'All 5 tools shipped',
    tier: 'MUST_MATCH',
    gate: 'report_only',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks and Fusion both ship surface analysis tool suites [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M4.1',
  },
  {
    id: 'U-03',
    title: 'Developable unroll (UnrollSrf class) of cylinder, cone, ruled strip vs closed form',
    unit: 'ratio',
    comparator: 'lte',
    target: 1e-6,
    targetSummary: 'Area rel <= 1e-6; edge error <= 5e-3 / 2e-2 / 5e-2 mm; per-edge report',
    tier: 'BEAT',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'Rhino UnrollSrf reports area change only (~0.01% on clean developable unroll) [A]',
    source: 'A',
    milestone: 'M4.2',
  },
  {
    id: 'U-04',
    title: 'Double-curved flatten (Squish class): spherical cap & symmetric saddle',
    unit: 'ratio',
    comparator: 'lte',
    target: 1e-6,
    targetSummary: '0 inverted tris; symmetry <= 1e-6; per-tri strain map',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'Rhino Squish reports avg/max strain [A]; SolidWorks deformation plot [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M4.2',
  },
  {
    id: 'U-05',
    title: 'Material stretch/compress bias controls',
    unit: 'count',
    comparator: 'gte',
    target: 5,
    targetSummary: '5 presets (ADR 006)',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline: 'Rhino Squish exposes four stretch/compress bias weights [A]',
    source: 'A',
    milestone: 'M4.2',
  },
  {
    id: 'U-06',
    title: 'Flat-to-3D curve round trip (SquishBack class)',
    unit: 'mm',
    comparator: 'lte',
    target: 0.05,
    targetSummary: 'Position error <= 0.05 mm',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline: 'Rhino SquishBack flat-to-3D curve mapping [A]',
    source: 'A',
    milestone: 'M4.2',
  },
  {
    id: 'U-07',
    title: 'Sheet-metal flat length vs bend-allowance closed form (K-factor/BA/BD)',
    unit: 'mm',
    comparator: 'lte',
    target: 1e-6,
    targetSummary: '<= 1e-6 mm',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks and Fusion K-factor, BA, BD, and bend tables [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M5.3',
  },

  // ---------------------------------------------------------------------------
  // Group L — Leathercraft (5 metrics)
  // ---------------------------------------------------------------------------
  {
    id: 'L-01',
    title: 'Stitch spacing along arc length, exact hole count & corner anchoring',
    unit: 'mm',
    comparator: 'lte',
    target: 0.01,
    targetSummary: 'Spacing error <= 0.01 mm; exact count',
    tier: 'BEAT',
    gate: 'verify',
    hostClass: 'any',
    profile: 'leather',
    competitorBaseline:
      'Manual sketch curve-driven patterns in general CAD [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M4.3',
  },
  {
    id: 'L-02',
    title: 'Seam-allowance offset accuracy & zero self-intersections on 50 cases',
    unit: 'mm',
    comparator: 'lte',
    target: 1e-3,
    targetSummary: '<= 1e-3 mm; 100% clean',
    tier: 'BEAT',
    gate: 'verify',
    hostClass: 'any',
    profile: 'leather',
    competitorBaseline:
      'General CAD sketch offset fails on self-intersecting corners [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M4.3',
  },
  {
    id: 'L-03',
    title: '2D irregular nesting utilization on ESICUP instances (60 s budget, seeded)',
    unit: 'pct',
    comparator: 'gte',
    target: 95,
    targetSummary: '>= 95% best-known; bit-identical per seed',
    tier: 'MUST_MATCH',
    gate: 'bench',
    hostClass: 'desktop',
    profile: 'leather',
    competitorBaseline:
      'Commercial nesters have no public ESICUP scores [C] Unverified — needs spike',
    source: 'C',
    milestone: 'M4.3',
  },
  {
    id: 'L-04',
    title: 'Hide nesting with defect-zone avoidance & grain-angle lock',
    unit: 'count',
    comparator: 'eq',
    target: 0,
    targetSummary: '0 defect overlaps; grain within +/-1 deg',
    tier: 'BEAT',
    gate: 'verify',
    hostClass: 'any',
    profile: 'leather',
    competitorBaseline:
      'Specialist leather hide nesting systems only [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M4.3',
  },
  {
    id: 'L-05',
    title: 'Gusset perimeter match & 1:1 stitch-hole pairing',
    unit: 'mm',
    comparator: 'lte',
    target: 0.05,
    targetSummary: 'Perimeter <= 0.05 mm; equal hole counts',
    tier: 'BEAT',
    gate: 'verify',
    hostClass: 'any',
    profile: 'leather',
    competitorBaseline:
      'No native gusset-pairing feature in SolidWorks or Fusion [C] Unverified — needs spike',
    source: 'C',
    milestone: 'M4.3',
  },

  // ---------------------------------------------------------------------------
  // Group A — Assemblies (9 metrics)
  // ---------------------------------------------------------------------------
  {
    id: 'A-01',
    title:
      'Mate coverage vs R6 §2.2 (11 core + tangent, rigid, planar, ball, slot, limits, rack-pinion, screw)',
    unit: 'count',
    comparator: 'gte',
    target: 19,
    targetSummary: 'All 19 MUST-MATCH mate types (G-07)',
    tier: 'MUST_MATCH',
    gate: 'report_only',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks ~21 mate types; Fusion 7 joint types [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M5.2',
  },
  {
    id: 'A-02',
    title: '3D SE(3) mate solver linear & angular residual',
    unit: 'mm',
    comparator: 'lte',
    target: 1e-6,
    targetSummary: '<= 1e-6 mm, <= 1e-6 rad (horology)',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    profile: 'horology',
    competitorBaseline: 'D-Cubed 3D DCM assembly solver [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M5.2',
  },
  {
    id: 'A-03',
    title:
      'Capacity: 500 instanced parts orbit frame rate (synthetic proxy in IB3; real instanced in M5.1)',
    unit: 'fps',
    comparator: 'gte',
    target: 30,
    targetSummary: '>= 30 FPS on desktop',
    tier: 'MUST_MATCH',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline:
      'SolidWorks Large Design Review opens larger assemblies [A] [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M5.1 (proxy INFRA-BENCH-3)',
  },
  {
    id: 'A-04',
    title: 'Capacity: 2,000 and 10,000 parts',
    unit: 'count',
    comparator: 'gte',
    target: 2000,
    targetSummary: 'Report only (browser wasm32 4 GB cap)',
    tier: 'DECLARED_GAP',
    gate: 'report_only',
    hostClass: 'desktop',
    competitorBaseline:
      'Desktop CAD supports 2,000–10,000+ parts [B] Unverified — needs spike; browser wasm32 4 GB cap [A]',
    source: 'B',
    milestone: 'M5.1',
    gapReason:
      'Browser wasm32 4 GB memory ceiling [A] and incomplete Safari Memory64 support; owner settled 500 parts >= 30 FPS as MUST-MATCH.',
  },
  {
    id: 'A-05',
    title: 'Exact B-Rep interference overlap volume vs closed form; zero false clashes at tangent contact',
    unit: 'mm3',
    comparator: 'lte',
    target: 1e-5,
    targetSummary: '<= 1e-5 mm^3; 0 false clashes',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks and Fusion report exact interference volume [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M5.2',
  },
  {
    id: 'A-06',
    title: 'Parallel-axis assembly mass/CoM/inertia rollup vs closed form',
    unit: 'ratio',
    comparator: 'lte',
    target: 1e-6,
    targetSummary: 'Rel <= 1e-6 (ratchet to 1e-8)',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks and Fusion compute assembly mass properties [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M5.1',
  },
  {
    id: 'A-07',
    title: 'BOM quantities & XCAF STEP AP242 hierarchy round trip (names, colors, placements)',
    unit: 'mm',
    comparator: 'lte',
    target: 1e-6,
    targetSummary: 'Exact BOM; placement <= 1e-6 mm',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks and Fusion both export hierarchical BOM/STEP assemblies [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M5.1',
  },
  {
    id: 'A-08',
    title: 'Kinematic sweep: gear-train ratio end to end & cam follower vs lift table',
    unit: 'ratio',
    comparator: 'lte',
    target: 1e-9,
    targetSummary: 'Ratio <= 1e-9; lift <= 1e-6 mm',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks / Fusion kinematic motion study [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M6.3',
  },
  {
    id: 'A-09',
    title: 'Rigid-body dynamics (forces, contact, friction, springs)',
    unit: 'count',
    comparator: 'eq',
    target: 0,
    targetSummary: 'None (outside NORTH-STAR.md)',
    tier: 'DECLARED_GAP',
    gate: 'report_only',
    hostClass: 'any',
    competitorBaseline: 'SolidWorks Motion rigid-body dynamics [B] Unverified — needs spike',
    source: 'B',
    milestone: '—',
    gapReason:
      'Outside NORTH-STAR.md mission (kinematic motion + collision verification are covered in M6.3).',
  },

  // ---------------------------------------------------------------------------
  // Group H — Horology (7 metrics)
  // ---------------------------------------------------------------------------
  {
    id: 'H-01',
    title: 'True involute flank deviation from analytic curve at 50 radii (m = 0.05–10 mm)',
    unit: 'mm',
    comparator: 'lte',
    target: 1e-5,
    targetSummary: '<= 1e-5 mm (beats native SW/Fusion; matches GearTrax)',
    tier: 'BEAT',
    gate: 'verify',
    hostClass: 'any',
    profile: 'horology',
    competitorBaseline:
      'Toolbox gears approximate; GearTrax generates true involute [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M6.1',
  },
  {
    id: 'H-02',
    title: 'NIHS 20-02 epicycloidal watch wheel & pinion coverage',
    unit: 'pct',
    comparator: 'eq',
    target: 100,
    targetSummary: 'Full verified table after licensed cross-check (ADR 007 spike)',
    tier: 'BEAT',
    gate: 'verify',
    hostClass: 'any',
    profile: 'horology',
    competitorBaseline:
      'No native NIHS 20-02 watch gear generator in SW or Fusion [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M6.1',
  },
  {
    id: 'H-03',
    title: 'm = 0.05 mm watch gear pair: valid solids, 0 interference across mesh cycle, STEP round trip',
    unit: 'mm3',
    comparator: 'lte',
    target: 1e-5,
    targetSummary: 'Valid; overlap 0; vol delta <= 1e-5 mm^3',
    tier: 'BEAT',
    gate: 'verify',
    hostClass: 'any',
    profile: 'horology',
    competitorBaseline:
      'No published commercial micro-module watch gear pair benchmark [C] Unverified — needs spike',
    source: 'C',
    milestone: 'M6.1',
  },
  {
    id: 'H-04',
    title: 'Tolerance stack-up (worst-case, RSS, Cp, Cpk) vs closed form',
    unit: 'ratio',
    comparator: 'lte',
    target: 1e-9,
    targetSummary: 'Error <= 1e-9',
    tier: 'BEAT',
    gate: 'verify',
    hostClass: 'any',
    profile: 'horology',
    competitorBaseline:
      'SolidWorks TolAnalyst provides worst-case + RSS [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M6.2',
  },
  {
    id: 'H-05',
    title: 'ISO 286 limits/fits (H7, g6, f7, p6) against normative tables (1–500 mm)',
    unit: 'pct',
    comparator: 'eq',
    target: 100,
    targetSummary: '100% exact table match',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    profile: 'horology',
    competitorBaseline:
      'SolidWorks and Fusion ISO fit callout tables [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M6.2',
  },
  {
    id: 'H-06',
    title: 'Sub-threshold feature export warning report (< 0.020 mm VDA 4955 threshold)',
    unit: 'pct',
    comparator: 'eq',
    target: 100,
    targetSummary: 'Report emitted; exact count matches fixture',
    tier: 'BEAT',
    gate: 'verify',
    hostClass: 'any',
    profile: 'horology',
    competitorBaseline: 'VDA 4955 default PDQ threshold flags edges below 0.020 mm [A]',
    source: 'A',
    milestone: 'M6.1',
  },
  {
    id: 'H-07',
    title: 'Turning / Swiss-type CAM for watch arbors, pinions & screws (Q4 / G-09)',
    unit: 'count',
    comparator: 'eq',
    target: 0,
    targetSummary: 'None (Tier-1 STEP AP242 + setup sheet handoff)',
    tier: 'DECLARED_GAP',
    gate: 'report_only',
    hostClass: 'any',
    competitorBaseline: 'Fusion 360 Turning / mill-turn CAM module [A]',
    source: 'A',
    milestone: '—',
    gapReason:
      'Excluded from native CAM scope per Q4 / G-09; watch arbors, pinions, and screws use Tier-1 STEP AP242 + setup sheet handoff.',
  },

  // ---------------------------------------------------------------------------
  // Group X — Interchange (14 metrics)
  // ---------------------------------------------------------------------------
  {
    id: 'X-01',
    title: 'STEP (AP203/AP214/AP242) syntax, schema header & independent reader re-import',
    unit: 'count',
    comparator: 'eq',
    target: 0,
    targetSummary: '0 errors on 30 exports',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks and Fusion both export compliant STEP files [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M3.3',
  },
  {
    id: 'X-02',
    title:
      'STEP AP242 CAx-IF geometric validation properties (volume, area, centroid via TS post-processor, Q8)',
    unit: 'ratio',
    comparator: 'lte',
    target: 1e-6,
    targetSummary: 'Written & self-consistent <= 1e-6 rel',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline: 'CAx-IF Geometric Validation Properties Recommended Practices v4.6 [A]',
    source: 'A',
    milestone: 'M3.3',
  },
  {
    id: 'X-03',
    title: 'Import NIST MBE PMI CTC/FTC/STC geometry & compare to embedded validation properties',
    unit: 'ratio',
    comparator: 'lte',
    target: 1e-6,
    targetSummary: '100% valid import; vol rel <= 1e-6',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline: 'NIST MBE PMI CTC/FTC/STC STEP conformance test set [A]',
    source: 'A',
    milestone: 'INFRA-BENCH-2',
  },
  {
    id: 'X-04',
    title: 'Semantic PMI / GD&T embedded in STEP AP242',
    unit: 'count',
    comparator: 'eq',
    target: 0,
    targetSummary: 'Companion setup sheet only (occt-wasm lacks XCAFDoc_DimTolTool)',
    tier: 'DECLARED_GAP',
    gate: 'report_only',
    hostClass: 'any',
    competitorBaseline:
      'Fusion PMI [A]; SolidWorks MBD semantic PMI [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M3.3',
    gapReason:
      'occt-wasm@5.18.1 does not bind XCAFDoc_DimTolTool; mitigated via companion setup-sheet.json/.md in M3.3.',
  },
  {
    id: 'X-05',
    title: 'ABC dataset sample (1,000 pinned STEP models): import, validity, tessellation, 0 leaks',
    unit: 'pct',
    comparator: 'gte',
    target: 99,
    targetSummary: '>= 99% pass; 0 crashes; 0 leaked handles',
    tier: 'MUST_MATCH',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline:
      'No published commercial ABC dataset pass rate [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-2',
  },
  {
    id: 'X-06',
    title: 'DXF R12/R2000 structure, units header, true arcs, third-party audit (biarc BEAT facet)',
    unit: 'count',
    comparator: 'eq',
    target: 0,
    targetSummary: '0 audit errors; biarc deviation <= profile chord tol',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks and Fusion export DXF; splines often land as SPLINE [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M3.2',
  },
  {
    id: 'X-07',
    title: 'SVG 1:1 true scale: mm viewBox, closed paths, LightBurn semantic layer palette',
    unit: 'mm',
    comparator: 'lte',
    target: 1e-4,
    targetSummary: 'Bounds <= 1e-4 mm; 100% closed',
    tier: 'BEAT',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'No native 1:1 LightBurn-layered SVG export in SolidWorks or Fusion [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M3.2',
  },
  {
    id: 'X-08',
    title: 'Laser kerf compensation (50 x 30 mm plate + 10 mm hole at 0.20 mm kerf + collapse check)',
    unit: 'mm',
    comparator: 'lte',
    target: 1e-4,
    targetSummary: '+/-1e-4 mm; KERF_FEATURE_COLLAPSED fires',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline: 'Fusion 2D cutting kerf compensation [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M3.2',
  },
  {
    id: 'X-09',
    title: 'STEP export -> import -> export idempotence',
    unit: 'mm',
    comparator: 'lte',
    target: 1e-6,
    targetSummary: 'Geometric equality <= 1e-6 mm; bytes stable on 2nd pass',
    tier: 'BEAT',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'No published commercial STEP round-trip byte idempotence [C] Unverified — needs spike',
    source: 'C',
    milestone: 'M3.3',
  },
  {
    id: 'X-10',
    title: 'STL / 3MF export honors chord tolerance & watertightness (G-05)',
    unit: 'count',
    comparator: 'eq',
    target: 0,
    targetSummary: 'Chord error <= setting; 0 open edges',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks and Fusion both export watertight STL and 3MF [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M3.3',
  },
  {
    id: 'X-11',
    title: 'DXF import to sketch (G-06) & STEP import as editable body (G-05)',
    unit: 'mm',
    comparator: 'lte',
    target: 1e-6,
    targetSummary: '20-file corpus geometry error <= 1e-6 mm',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks and Fusion both support DXF-to-sketch and STEP body import [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M3.2 (DXF) / M3.3 (STEP)',
  },
  {
    id: 'X-12',
    title: 'Proprietary formats (Parasolid, SLDPRT, F3D, CATIA, DWG) & legacy IGES',
    unit: 'count',
    comparator: 'eq',
    target: 0,
    targetSummary: 'None (proprietary licensing)',
    tier: 'DECLARED_GAP',
    gate: 'report_only',
    hostClass: 'any',
    competitorBaseline:
      'Commercial CAD suites license proprietary format translators [B] Unverified — needs spike',
    source: 'B',
    milestone: '—',
    gapReason:
      'Parasolid, SLDPRT, F3D, CATIA, NX, and DWG are proprietary/licensed formats; IGES is legacy superseded by STEP AP242.',
  },
  {
    id: 'X-13',
    title: 'Profile-scaled PDQ check (tiny edges, gaps, slivers, self-intersection) on every export',
    unit: 'count',
    comparator: 'eq',
    target: 0,
    targetSummary:
      '0 violations at 0.020 mm (machining/leather), minFeatureSizeMm (horology)',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline: 'VDA 4955 / ISO 10303-59 PDQ default threshold 0.020 mm [A]',
    source: 'A',
    milestone: 'INFRA-BENCH-2',
  },
  {
    id: 'X-14',
    title: 'HPGL/PLT 40 plu/mm scaling & drag-knife tip path reconstruction',
    unit: 'mm',
    comparator: 'lte',
    target: 0.05,
    targetSummary: 'Exact scale; corner error <= 0.05 mm',
    tier: 'BEAT',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'No native HPGL/PLT drag-knife exporter in SolidWorks or Fusion [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M4.4',
  },

  // ---------------------------------------------------------------------------
  // Group C — CAM (11 metrics)
  // ---------------------------------------------------------------------------
  {
    id: 'C-01',
    title: 'CAM strategy coverage vs R6 §2.2 MUST-MATCH rows (incl. G-10 rest, pencil, thread-mill)',
    unit: 'pct',
    comparator: 'eq',
    target: 100,
    targetSummary: '100% of MUST-MATCH rows',
    tier: 'MUST_MATCH',
    gate: 'report_only',
    hostClass: 'any',
    competitorBaseline:
      'Fusion 5-axis [A]; full CAM strategy matrix [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M7.1–M7.2',
  },
  {
    id: 'C-02',
    title: 'Toolpath deviation from true surface on sphere, torus, freeform',
    unit: 'mm',
    comparator: 'lte',
    target: 1e-3,
    targetSummary: '<= op toleranceMm (1e-3 / 5e-3 mm)',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'Fusion toolpath tolerance user-set, commonly 0.01 mm [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M7.1',
  },
  {
    id: 'C-03',
    title: 'True circular arcs preserved as G2/G3 on circular geometry',
    unit: 'pct',
    comparator: 'eq',
    target: 100,
    targetSummary: '100% of analytic arcs',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'Fusion and Mastercam preserve analytic arcs as G2/G3 [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M7.1',
  },
  {
    id: 'C-04',
    title: 'Virtual cut of NAS 979 cone frustum & ISO 10791-7 Annex A S-piece vs model',
    unit: 'deg',
    comparator: 'lte',
    target: 1,
    targetSummary: 'Deviation <= tolerance; axis step <= 1 deg',
    tier: 'MUST_MATCH',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline: 'ISO 10791-7:2020 Annex A & NAS 979 standard machine acceptance parts [A]',
    source: 'A',
    milestone: 'M7.2',
  },
  {
    id: 'C-05',
    title: 'Stock simulation gouge check across 10 test parts',
    unit: 'count',
    comparator: 'eq',
    target: 0,
    targetSummary: '0 gouges beyond tolerance',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'Commercial CAM stock simulation gouge checking [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M7.1',
  },
  {
    id: 'C-06',
    title: 'Adaptive clearing maximum tool engagement angle on test pocket',
    unit: 'deg',
    comparator: 'lte',
    target: 2,
    targetSummary: '<= set angle + 2 deg',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'Fusion Adaptive / Mastercam Dynamic / SolidCAM iMachining [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M7.1',
  },
  {
    id: 'C-07',
    title: 'Post-processor golden files & forward-kinematic back-plot across 8 dialects (breadth declared gap)',
    unit: 'mm',
    comparator: 'lte',
    target: 1e-4,
    targetSummary: 'Tip error <= 1e-4 / 1e-3 mm',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'Commercial CAM ships hundreds of post-processors [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M7.3',
  },
  {
    id: 'C-08',
    title: '5-axis holder & fixture collision detection (G-code Vericut sub-facet declared gap)',
    unit: 'pct',
    comparator: 'eq',
    target: 100,
    targetSummary: '100% of seeded collisions caught',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'Fusion/Mastercam holder checks; Vericut at G-code level [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M7.2',
  },
  {
    id: 'C-09',
    title: 'Compute time: 3-axis parallel finish, 100 x 100 mm, 0.1 mm stepover',
    unit: 'ms',
    comparator: 'lte',
    target: 10000,
    targetSummary: '<= 10 s on desktop (provisional)',
    tier: 'MUST_MATCH',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline:
      'No published commercial 3-axis toolpath compute time [C] Unverified — needs spike',
    source: 'C',
    milestone: 'M7.1',
  },
  {
    id: 'C-10',
    title: 'Drag-knife & tangential-knife CAM toolpaths',
    unit: 'mm',
    comparator: 'lte',
    target: 0.05,
    targetSummary: 'Per X-14 (<= 0.05 mm)',
    tier: 'BEAT',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'No native drag-knife/tangential-knife CAM in SolidWorks or Fusion [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M4.4 / M7.1',
  },
  {
    id: 'C-11',
    title: 'Physical cut accuracy on a real CNC/laser machine',
    unit: 'mm',
    comparator: 'lte',
    target: 0.05,
    targetSummary: 'Owner shop test (not CI-testable)',
    tier: 'DECLARED_GAP',
    gate: 'report_only',
    hostClass: 'any',
    competitorBaseline:
      'Machine, spindle, and fixturing dependent [C] Unverified — needs spike',
    source: 'C',
    milestone: '—',
    gapReason:
      'Machine/spindle/fixturing dependent; verified manually by owner in shop, not CI-testable.',
  },

  // ---------------------------------------------------------------------------
  // Group P — Performance & Capacity (18 metrics)
  // ---------------------------------------------------------------------------
  {
    id: 'P-01',
    title: 'Cached app load to first interactive ready frame',
    unit: 'ms',
    comparator: 'lte',
    target: 1000,
    targetSummary: '<= 1.0 s',
    tier: 'BEAT',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline:
      'No published commercial cold/cached startup figure [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-3',
  },
  {
    id: 'P-02',
    title: 'Kernel WASM init (Node in IB1b; browser Web Worker in IB3)',
    unit: 'ms',
    comparator: 'lte',
    target: 800,
    targetSummary: '<= 800 ms',
    tier: 'BEAT',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline:
      'No published commercial kernel init latency [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-1b (Node) / INFRA-BENCH-3 (Worker)',
  },
  {
    id: 'P-03',
    title: 'Single feature rebuild (extrude + cut on 100-face body), p95',
    unit: 'ms',
    comparator: 'lte',
    target: 50,
    targetSummary: '<= 50 ms',
    tier: 'MUST_MATCH',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline:
      'No published commercial single-feature rebuild figure [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-1b',
  },
  {
    id: 'P-04',
    title: 'Full rebuild of 100-feature parametric part',
    unit: 'ms',
    comparator: 'lte',
    target: 3000,
    targetSummary: '<= 3 s',
    tier: 'MUST_MATCH',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline:
      'No published commercial 100-feature rebuild figure [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-1b',
  },
  {
    id: 'P-05',
    title: 'Edit last feature with warm evaluation cache',
    unit: 'ms',
    comparator: 'lte',
    target: 100,
    targetSummary: '<= 100 ms',
    tier: 'MUST_MATCH',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline:
      'No published commercial warm-cache edit figure [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-1b',
  },
  {
    id: 'P-06',
    title: 'Fillet 50 edges on 200-face solid body',
    unit: 'ms',
    comparator: 'lte',
    target: 1000,
    targetSummary: '<= 1 s',
    tier: 'MUST_MATCH',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline:
      'No published commercial 50-edge fillet latency [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-1b',
  },
  {
    id: 'P-07',
    title: 'Boolean operation between two ~500-face bodies',
    unit: 'ms',
    comparator: 'lte',
    target: 500,
    targetSummary: '<= 500 ms',
    tier: 'MUST_MATCH',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline:
      'No published commercial 500-face boolean latency [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-1b',
  },
  {
    id: 'P-08',
    title: 'Tessellation throughput (triangles/sec)',
    unit: 'tri/s',
    comparator: 'gte',
    target: 1,
    targetSummary: 'Record baseline on first run, then ratchet',
    tier: 'MUST_MATCH',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline:
      'No published commercial tessellation throughput [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-1b',
  },
  {
    id: 'P-09',
    title: 'Viewport orbit frame rate at 1 M triangles',
    unit: 'fps',
    comparator: 'gte',
    target: 60,
    targetSummary: '>= 60 FPS',
    tier: 'MUST_MATCH',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline:
      'No published commercial absolute FPS at 1 M triangles [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-3',
  },
  {
    id: 'P-10',
    title:
      'Viewport orbit frame rate at 500 parts / 5 M triangles (synthetic proxy in IB3; real in M5.1)',
    unit: 'fps',
    comparator: 'gte',
    target: 30,
    targetSummary: '>= 30 FPS',
    tier: 'MUST_MATCH',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline:
      'No published commercial absolute FPS at 500 parts [C] Unverified — needs spike',
    source: 'C',
    milestone: 'M5.1 (proxy INFRA-BENCH-3)',
  },
  {
    id: 'P-11',
    title: 'Viewport hover pick latency (face & edge pickers)',
    unit: 'ms',
    comparator: 'lte',
    target: 16,
    targetSummary: '<= 16 ms',
    tier: 'MUST_MATCH',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline:
      'No published commercial hover pick latency [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-3',
  },
  {
    id: 'P-12',
    title: 'Peak WASM linear heap on 500-part assembly',
    unit: 'GB',
    comparator: 'lte',
    target: 2.5,
    targetSummary: '<= 2.5 GB (4 GB wasm32 cap)',
    tier: 'MUST_MATCH',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline: 'Browser wasm32 linear memory hard limit 4 GB [A]',
    source: 'A',
    milestone: 'M5.1',
  },
  {
    id: 'P-13',
    title: 'Leaked WASM & JS shape handles after any test/bench suite (#handles & occt.shapeCount)',
    unit: 'count',
    comparator: 'eq',
    target: 0,
    targetSummary: '0',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'No published commercial handle-leak invariant [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-1a',
  },
  {
    id: 'P-14',
    title: 'STEP export (500 parts) & STEP import (50 MB) latency',
    unit: 'ms',
    comparator: 'lte',
    target: 60000,
    targetSummary: '<= 20 s export; <= 60 s import',
    tier: 'MUST_MATCH',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline:
      'No published commercial large-STEP latency [C] Unverified — needs spike',
    source: 'C',
    milestone: 'M5.1',
  },
  {
    id: 'P-15',
    title: 'Exact B-Rep interference check across 500-part assembly',
    unit: 'ms',
    comparator: 'lte',
    target: 10000,
    targetSummary: '<= 10 s',
    tier: 'MUST_MATCH',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline:
      'No published commercial 500-part clash check latency [C] Unverified — needs spike',
    source: 'C',
    milestone: 'M5.2',
  },
  {
    id: 'P-16',
    title: 'Undo / redo latency with warm cache',
    unit: 'ms',
    comparator: 'lte',
    target: 50,
    targetSummary: '<= 50 ms',
    tier: 'MUST_MATCH',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline:
      'No published commercial undo/redo latency [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-1b',
  },
  {
    id: 'P-17',
    title: 'Main-thread long tasks (> 50 ms) during any Worker operation',
    unit: 'count',
    comparator: 'eq',
    target: 0,
    targetSummary: '0',
    tier: 'BEAT',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline:
      'No published commercial UI main-thread blocking budget [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-3',
  },
  {
    id: 'P-18',
    title: 'Initial download size (post-build, static Brotli q=11, Q7): app JS + kernel WASM',
    unit: 'MB',
    comparator: 'lte',
    target: 5.5,
    targetSummary: '<= 0.5 MB JS + <= 5 MB WASM',
    tier: 'BEAT',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'Desktop CAD installers are multi-GB; browser budget is SJ Cad-set [C] Unverified — needs spike',
    source: 'C',
    milestone: 'INFRA-BENCH-1b',
  },

  // ---------------------------------------------------------------------------
  // Group D — Drawings (2 metrics)
  // ---------------------------------------------------------------------------
  {
    id: 'D-01',
    title: 'Orthographic HLR projection edge positions vs 3D model',
    unit: 'mm',
    comparator: 'lte',
    target: 1e-4,
    targetSummary: '<= 1e-4 mm',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks and Fusion exact orthographic projection views [B] Unverified — needs spike',
    source: 'B',
    milestone: 'M5.3',
  },
  {
    id: 'D-02',
    title: 'Full dimensioned 2D drawings (sections, details, title blocks, BOM tables; Q3 / G-08)',
    unit: 'count',
    comparator: 'eq',
    target: 0,
    targetSummary: 'Deferred (M5.3 ships HLR DXF/SVG only)',
    tier: 'DECLARED_GAP',
    gate: 'report_only',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks auto-drawing [A]; full dimensioned 2D drawings [B] Unverified — needs spike',
    source: 'B',
    milestone: '—',
    gapReason:
      'Deferred per Q3 / G-08 to keep focus on core 3D/Leather/Horology/CAM verticals; M5.3 ships exact orthographic HLR DXF/SVG (D-01).',
  },

  // ---------------------------------------------------------------------------
  // Group E — Platform (5 metrics)
  // ---------------------------------------------------------------------------
  {
    id: 'E-01',
    title: 'Full offline reload & zero-account execution after first load (PWA Service Worker, Q8)',
    unit: 'pct',
    comparator: 'eq',
    target: 100,
    targetSummary: '100% functional offline after reload',
    tier: 'BEAT',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'Neither SolidWorks nor Fusion offers zero-account browser offline execution [B] Unverified — needs spike',
    source: 'B',
    milestone: 'INFRA-BENCH-3',
  },
  {
    id: 'E-02',
    title: 'Identical deterministic outputs (K-08) on Linux, macOS, and Windows Chromium',
    unit: 'pct',
    comparator: 'eq',
    target: 100,
    targetSummary: 'K-08 holds on all 3 OSes',
    tier: 'BEAT',
    gate: 'report_only',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks is Windows-only; cross-OS bit parity unclaimed [B] Unverified — needs spike',
    source: 'B',
    milestone: 'INFRA-BENCH-3',
  },
  {
    id: 'E-03',
    title: 'Save/open round trip, autosave & crash recovery across 50 killed-tab tests (Q5 / G-04)',
    unit: 'count',
    comparator: 'eq',
    target: 0,
    targetSummary: '0 data loss in 50 kill tests',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks and Fusion both ship autosave and crash recovery [B] Unverified — needs spike',
    source: 'B',
    milestone: 'INFRA-PERSIST-1',
  },
  {
    id: 'E-04',
    title: 'Document schemaVersion versioning & forward migration (Q5 / G-04)',
    unit: 'pct',
    comparator: 'eq',
    target: 100,
    targetSummary: 'All older fixture versions open cleanly',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'SolidWorks and Fusion both maintain forward document version migration [B] Unverified — needs spike',
    source: 'B',
    milestone: 'INFRA-PERSIST-1',
  },
  {
    id: 'E-05',
    title: 'Playwright E2E runs with 0 console, page & WebGL errors',
    unit: 'count',
    comparator: 'eq',
    target: 0,
    targetSummary: '0 errors on every slice',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'SJ Cad zero-error browser invariant [C] Unverified — needs spike',
    source: 'C',
    milestone: 'Every slice (baseline M0)',
  },

  // ---------------------------------------------------------------------------
  // Group Q — Test-Strength & Quality Gates (5 metrics, ADR 013 §9)
  // ---------------------------------------------------------------------------
  {
    id: 'Q-01',
    title: 'Pure-TS kernel mutation score (StrykerJS; Phase 2 adds adapter)',
    unit: 'pct',
    comparator: 'gte',
    target: 58,
    targetSummary:
      'Phase 1 pure-TS kernel >= 58% + Phase 2A 5-pkg floors; 0 runtime errors; ratchet upward only',
    tier: 'MUST_MATCH',
    gate: 'bench',
    hostClass: 'any',
    competitorBaseline:
      'No published commercial CAD kernel mutation score [C] Unverified — needs spike',
    source: 'C',
    milestone: 'HARDEN-1',
  },
  {
    id: 'Q-02',
    title: 'Headless domain + @sjcad/app unit line/branch coverage (V8)',
    unit: 'pct',
    comparator: 'gte',
    target: 87,
    targetSummary:
      'Combined headless >= 87% lines / 76% branches / 95% funcs; @sjcad/app Tier-A >= 93% lines / 86% branches / 88% funcs; ratchet upward only',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'No published commercial CAD unit coverage baseline [C] Unverified — needs spike',
    source: 'C',
    milestone: 'HARDEN-1 / HARDEN-2',
  },
  {
    id: 'Q-03',
    title: 'Fresh-seed property-based invariants (solver + booleans) & permanent regression log',
    unit: 'pct',
    comparator: 'eq',
    target: 100,
    targetSummary: '100% pass on fresh seed every run; 0 unfixed failing seeds',
    tier: 'BEAT',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'No published commercial fresh-seed CAD property test suite [C] Unverified — needs spike',
    source: 'C',
    milestone: 'HARDEN-3',
  },
  {
    id: 'Q-04',
    title: 'Workspace ESLint + typescript-eslint static gate',
    unit: 'count',
    comparator: 'eq',
    target: 0,
    targetSummary: '0 errors, 0 warnings, 0 baseline overrides; < 15 s runtime',
    tier: 'MUST_MATCH',
    gate: 'verify',
    hostClass: 'any',
    competitorBaseline:
      'SJ Cad TypeScript workspace static lint gate [C] Unverified — needs spike',
    source: 'C',
    milestone: 'HARDEN-4',
  },
  {
    id: 'Q-05',
    title:
      'Scripted hands-on visual verification (01..current milestone, zero browser test-hook globals, blank-draw failure-proved)',
    unit: 'pct',
    comparator: 'eq',
    target: 100,
    targetSummary:
      '100% steps PASS within maxDiffPixelRatio <= 0.005 / threshold 0.15; 0 unapproved NEW views',
    tier: 'MUST_MATCH',
    gate: 'bench',
    hostClass: 'desktop',
    competitorBaseline:
      'No published commercial pixel-verified hands-on visual gate [C] Unverified — needs spike',
    source: 'C',
    milestone: 'HANDSON-1a / HANDSON-1b',
  },
] as const;

let cachedMetricById: ReadonlyMap<string, MetricSpec> | null = null;

function getMetricByIdMap(): ReadonlyMap<string, MetricSpec> {
  if (cachedMetricById === null) {
    cachedMetricById = new Map(METRIC_REGISTRY.map((spec) => [spec.id, spec]));
  }
  return cachedMetricById;
}

const ALL_GROUPS: readonly MetricGroup[] = [
  'K',
  'S',
  'F',
  'U',
  'L',
  'A',
  'H',
  'X',
  'C',
  'P',
  'D',
  'E',
  'Q',
];

/** Look up a single competitive benchmark metric specification by ID. */
export function getMetricSpec(id: string): MetricSpec | undefined {
  return getMetricByIdMap().get(id);
}

/** Return all registered metrics belonging to the given metric group in canonical order. */
export function getMetricsByGroup(group: MetricGroup): readonly MetricSpec[] {
  const prefix = `${group}-`;
  return METRIC_REGISTRY.filter((spec) => spec.id.startsWith(prefix));
}

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Return all registered metrics owned by the given milestone token (supports both exact
 * matches and compound owner labels like "INFRA-BENCH-1a (STEP) / M3.2 (SVG/DXF)").
 */
export function getMetricsByMilestone(milestone: string): readonly MetricSpec[] {
  const trimmed = milestone.trim();
  if (trimmed.length === 0) {
    return [];
  }
  const tokenPattern = new RegExp(`(?:^|[\\s/,(–-])${escapeRegExp(trimmed)}(?=$|[\\s/,)–-])`);
  return METRIC_REGISTRY.filter(
    (spec) => spec.milestone === trimmed || tokenPattern.test(spec.milestone),
  );
}

/** Compute canonical tier, gate, and group totals across a metric registry. */
export function getRegistryCounts(
  registry: readonly MetricSpec[] = METRIC_REGISTRY,
): RegistryCounts {
  let mustMatch = 0;
  let beat = 0;
  let declaredGap = 0;
  const byGate: Record<MetricGate, number> = {
    verify: 0,
    bench: 0,
    report_only: 0,
  };
  const byGroup: Record<MetricGroup, number> = {
    K: 0,
    S: 0,
    F: 0,
    U: 0,
    L: 0,
    A: 0,
    H: 0,
    X: 0,
    C: 0,
    P: 0,
    D: 0,
    E: 0,
    Q: 0,
  };

  for (const spec of registry) {
    switch (spec.tier) {
      case 'MUST_MATCH':
        mustMatch += 1;
        break;
      case 'BEAT':
        beat += 1;
        break;
      case 'DECLARED_GAP':
        declaredGap += 1;
        break;
    }

    byGate[spec.gate] += 1;

    const group = spec.id.slice(0, 1) as MetricGroup;
    if (ALL_GROUPS.includes(group)) {
      byGroup[group] += 1;
    }
  }

  return {
    total: registry.length,
    mustMatch,
    beat,
    declaredGap,
    byGate,
    byGroup,
  };
}
