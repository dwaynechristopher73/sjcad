import {
  createDoglegSketchSolver,
  createOcctWasmKernel,
  CURRENT_DOCUMENT_SCHEMA_VERSION,
  deserializeDocument,
  DocumentMigrationError,
  DocumentSession,
  extractSketchProfiles,
  getPrecisionProfile,
  getValidFeatureReorderRange,
  ParameterError,
  TimelineReorderError,
  TopologyOperationError,
  type BRepKernel,
  type DocumentEvaluation,
  type DocumentStepExportOptions,
  type Vec2,
  type Vec3,
} from '@sjcad/kernel';
import {
  buildBeltPattern,
  buildBeltTiledExport,
  buildGussetPattern,
  buildWalletPatterns,
  buildWatchStrapPatterns,
  computeGrainAlignmentErrorDeg,
  createConeFrustumInput,
  getHideMaterialById,
  leatherPatternToExport2DDocument,
  nestLeatherPatterns,
  OWNER_HIDE_LIBRARY,
  OWNER_TANNERIES,
  project3DPointToFlat,
  resolveHideFlattenPreset,
  squishBackCurve,
  unrollSurface,
  validateStrainAgainstHidePreset,
  type HideDefectZone,
  type LeatherPattern2D,
  type NestablePartInput,
  type NestingResult,
  type NestingSheetSpec,
  type Point2D,
  type RuledSurfaceInput,
  type SquishElasticityPreset,
  type TriangulatedSurfaceMesh,
  type UnrollResult,
  type UnrollSurfaceInput,
} from '@sjcad/leather';
import {
  auditDxf,
  computeDocumentBounds,
  createManufacturingSetupSheet,
  DEFAULT_CLICKER_PRESSES,
  DEFAULT_KERF_PRESETS,
  DEFAULT_LASER_BED_MM,
  exportClickerDie,
  exportStl,
  exportThreeMf,
  exportToDxf,
  exportToSvg,
  polygonToContour2D,
  renderSetupSheetMarkdown,
  serializeSetupSheetJson,
  type Contour2D,
  type Export2DDocument,
  type Layer2D,
} from '@sjcad/interchange';
import type {
  LeatherNestingRequestParams,
  LeatherNestingResultPayload,
  LeatherPatternRequestParams,
  LeatherPatternResultPayload,
  StudioMetadataPayload,
  Tier1Export2DRequestParams,
  Tier1Export2DResultPayload,
  Tier1Export3DRequestParams,
  Tier1Export3DResultPayload,
  UnrollSquishRequestParams,
  UnrollSquishResultPayload,
  UnrollSurfacePreset,
  WorkerMigrationErrorDetails,
  WorkerParameterErrorDetails,
  WorkerRequest,
  WorkerResponse,
  WorkerTimelineReorderErrorDetails,
  WorkerTopologyErrorDetails,
} from './protocol.js';

const workerScope: DedicatedWorkerGlobalScope = self as unknown as DedicatedWorkerGlobalScope;
const sketchSolver = createDoglegSketchSolver();

let kernel: BRepKernel | null = null;
let session: DocumentSession | null = null;
let operationQueue: Promise<void> = Promise.resolve();

// Cached studio patterns & active 2D export document inside the worker (zero main-thread domain imports)
let cachedStudioPatterns: readonly LeatherPattern2D[] = [];
let cachedActive2DDocument: Export2DDocument | null = null;
let cachedActive2DSourceLabel = 'Default Bifold Wallet';
let cachedLastBeltSpec: {
  readonly sizeSystem: 'US' | 'EU';
  readonly sizeValue: number;
  readonly widthMm: number;
  readonly stylePreset: 'dress' | 'heavy-gun';
} = {
  sizeSystem: 'US',
  sizeValue: 38,
  widthMm: 38.1,
  stylePreset: 'dress',
};

function requireSession(): DocumentSession {
  if (session === null) {
    throw new Error('CAD worker session has not been initialized');
  }
  return session;
}

function collectMeshTransferables(evaluation: DocumentEvaluation): Transferable[] {
  const seen = new Set<ArrayBuffer>();
  const transferables: Transferable[] = [];
  for (const feature of evaluation.features) {
    if (feature.mesh === null) {
      continue;
    }
    const buffers: ArrayBufferLike[] = [
      feature.mesh.positions.buffer,
      feature.mesh.normals.buffer,
      feature.mesh.indices.buffer,
    ];
    if (feature.mesh.faceGroups !== undefined) {
      buffers.push(feature.mesh.faceGroups.buffer);
    }
    for (const buffer of buffers) {
      if (buffer instanceof ArrayBuffer && !seen.has(buffer)) {
        seen.add(buffer);
        transferables.push(buffer);
      }
    }
  }
  return transferables;
}

function postEvaluated(
  id: number,
  evaluation: DocumentEvaluation,
  wasmInitMs?: number,
): void {
  const response: WorkerResponse = {
    id,
    ok: true,
    type: 'EVALUATED',
    evaluation,
    ...(wasmInitMs !== undefined ? { wasmInitMs } : {}),
  };
  workerScope.postMessage(response, collectMeshTransferables(evaluation));
}

function handleSketchSolvePreview(
  request: Extract<WorkerRequest, { readonly type: 'SOLVE_SKETCH_PREVIEW' }>,
): void {
  try {
    const startMs = performance.now();
    const profile = getPrecisionProfile(request.precisionProfile);
    const solveResult = sketchSolver.solve(request.entities, request.constraints, {
      profile,
      ...(request.dragTarget !== undefined ? { dragTarget: request.dragTarget } : {}),
    });
    const profiles =
      request.extractProfiles === true
        ? extractSketchProfiles(solveResult.entities, profile.loopWeldToleranceMm)
        : null;
    const durationMs = performance.now() - startMs;
    const response: WorkerResponse = {
      id: request.id,
      ok: true,
      type: 'SKETCH_SOLVED',
      solveResult,
      profiles,
      durationMs,
    };
    workerScope.postMessage(response);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    const response: WorkerResponse = {
      id: request.id,
      ok: false,
      error: message,
    };
    workerScope.postMessage(response);
  }
}

function buildStudioMetadata(): StudioMetadataPayload {
  const squishPresets: readonly SquishElasticityPreset[] = [
    'leather-vegtan',
    'leather-chrome',
    'rigid',
    'stretch-only',
    'compress-only',
    'custom',
  ];
  return {
    hides: OWNER_HIDE_LIBRARY,
    tanneries: OWNER_TANNERIES,
    kerfPresets: DEFAULT_KERF_PRESETS,
    clickerPresses: DEFAULT_CLICKER_PRESSES,
    laserBedMm: {
      widthMm: DEFAULT_LASER_BED_MM.widthMm,
      heightMm: DEFAULT_LASER_BED_MM.heightMm,
    },
    squishPresets,
  };
}

function buildGridSurfaceMesh(
  patternId: string,
  nx: number,
  ny: number,
  evalPoint: (u: number, v: number) => Vec3,
): { readonly mesh: TriangulatedSurfaceMesh; readonly interiorCurve3D: readonly Vec3[] } {
  const verts = new Float64Array((nx + 1) * (ny + 1) * 3);
  let vi = 0;
  for (let iy = 0; iy <= ny; iy += 1) {
    const v = (iy / ny) * 2 - 1;
    for (let ix = 0; ix <= nx; ix += 1) {
      const u = (ix / nx) * 2 - 1;
      const p = evalPoint(u, v);
      verts[vi] = p[0];
      verts[vi + 1] = p[1];
      verts[vi + 2] = p[2];
      vi += 3;
    }
  }
  const triCount = nx * ny * 2;
  const tris = new Uint32Array(triCount * 3);
  let ti = 0;
  const stride = nx + 1;
  for (let iy = 0; iy < ny; iy += 1) {
    for (let ix = 0; ix < nx; ix += 1) {
      const i00 = iy * stride + ix;
      const i10 = i00 + 1;
      const i01 = (iy + 1) * stride + ix;
      const i11 = i01 + 1;
      tris[ti] = i00;
      tris[ti + 1] = i10;
      tris[ti + 2] = i11;
      tris[ti + 3] = i00;
      tris[ti + 4] = i11;
      tris[ti + 5] = i01;
      ti += 6;
    }
  }
  const interiorCurve3D: Vec3[] = [];
  const curveSteps = 8;
  for (let i = 0; i <= curveSteps; i += 1) {
    const t = -0.65 + (1.3 * i) / curveSteps;
    interiorCurve3D.push(evalPoint(t, 0.45 * Math.sin(t * Math.PI)));
  }
  return {
    mesh: {
      kind: 'mesh',
      patternId,
      vertices3D: verts,
      triangles: tris,
      grainDirection3D: [1, 0, 0],
    },
    interiorCurve3D,
  };
}

function createSurfacePresetInput(preset: UnrollSurfacePreset): {
  readonly input: UnrollSurfaceInput;
  readonly testCurve3D: readonly Vec3[];
} {
  switch (preset) {
    case 'dome': {
      // Doubly-curved paraboloid dome positioned clearly beside/above starter solids
      const { mesh, interiorCurve3D } = buildGridSurfaceMesh('unroll-dome', 14, 14, (u, v) => {
        const x = 10 + u * 34;
        const y = 15 + v * 34;
        const r2 = u * u + v * v;
        const z = 54 + Math.max(0, 1 - 0.55 * r2) * 18;
        return [x, y, z];
      });
      return { input: mesh, testCurve3D: interiorCurve3D };
    }
    case 'saddle': {
      // Hyperbolic paraboloid saddle with negative Gaussian curvature
      const { mesh, interiorCurve3D } = buildGridSurfaceMesh('unroll-saddle', 14, 14, (u, v) => {
        const x = 10 + u * 34;
        const y = 15 + v * 34;
        const z = 58 + 14 * (u * u - v * v);
        return [x, y, z];
      });
      return { input: mesh, testCurve3D: interiorCurve3D };
    }
    case 'cone-frustum': {
      const cone = createConeFrustumInput({
        patternId: 'unroll-cone-frustum',
        bottomRadiusMm: 34,
        topRadiusMm: 18,
        heightMm: 46,
        uMin: 0,
        uMax: Math.PI * 1.4,
        frame: {
          origin: [10, 15, 48],
          xAxis: [1, 0, 0],
          yAxis: [0, 1, 0],
          zAxis: [0, 0, 1],
        },
      });
      const testCurve3D: Vec3[] = [];
      const sinA = Math.sin(cone.semiAngleRad);
      const cosA = Math.cos(cone.semiAngleRad);
      for (let i = 0; i <= 8; i += 1) {
        const frac = 0.15 + 0.7 * (i / 8);
        const u = cone.uMin + (cone.uMax - cone.uMin) * frac;
        const v = cone.vMin + (cone.vMax - cone.vMin) * (0.25 + 0.5 * frac);
        const r = cone.refRadius + v * sinA;
        testCurve3D.push([
          10 + r * Math.cos(u),
          15 + r * Math.sin(u),
          48 + v * cosA,
        ]);
      }
      return { input: cone, testCurve3D };
    }
    case 'ruled-loft': {
      const ruled: RuledSurfaceInput = {
        kind: 'ruled',
        patternId: 'unroll-ruled-loft',
        uMin: -1,
        uMax: 1,
        initialSubdivisions: 24,
        railA: (u: number): Vec3 => [10 + u * 32, -16 + 10 * Math.cos(u * 1.1), 50],
        railB: (u: number): Vec3 => [10 + u * 32, 42 + 10 * Math.cos(u * 1.1), 76],
      };
      const testCurve3D: Vec3[] = [];
      for (let i = 0; i <= 8; i += 1) {
        const u = -0.65 + (1.3 * i) / 8;
        const v = 0.25 + 0.5 * (i / 8);
        const a = ruled.railA!(u);
        const b = ruled.railB!(u);
        testCurve3D.push([
          a[0] + (b[0] - a[0]) * v,
          a[1] + (b[1] - a[1]) * v,
          a[2] + (b[2] - a[2]) * v,
        ]);
      }
      return { input: ruled, testCurve3D };
    }
  }
}

function unrollResultToExport2DDocument(
  unroll: UnrollResult,
  squishBackPoints2D: readonly Vec2[],
): Export2DDocument {
  const outerPts: Point2D[] = [];
  for (const edge of unroll.outerBoundary) {
    for (const pt of edge.points) {
      const prev = outerPts[outerPts.length - 1];
      if (prev === undefined || Math.hypot(prev[0] - pt[0], prev[1] - pt[1]) > 1e-6) {
        outerPts.push([pt[0], pt[1]]);
      }
    }
  }
  if (outerPts.length >= 2) {
    const first = outerPts[0]!;
    const last = outerPts[outerPts.length - 1]!;
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) <= 1e-4) {
      outerPts.pop();
    }
  }

  const cutContours: Contour2D[] = [];
  if (outerPts.length >= 3) {
    cutContours.push(polygonToContour2D(`${unroll.patternId}-outer`, outerPts, 'outer', 0));
  }

  const stitchContours: Contour2D[] = [];
  if (squishBackPoints2D.length >= 2) {
    const curves = [];
    for (let i = 1; i < squishBackPoints2D.length; i += 1) {
      curves.push({
        kind: 'line' as const,
        start: squishBackPoints2D[i - 1]!,
        end: squishBackPoints2D[i]!,
      });
    }
    stitchContours.push({
      id: `${unroll.patternId}-squishback-curve`,
      role: 'open',
      closed: false,
      nestingDepth: 0,
      curves,
    });
  }

  const layers: Layer2D[] = [];
  if (cutContours.length > 0) {
    layers.push({ name: 'CUT', operation: 'cut', contours: cutContours });
  }
  if (stitchContours.length > 0) {
    layers.push({ name: 'STITCH', operation: 'stitch', contours: stitchContours });
  }

  const bounds = computeDocumentBounds(layers, 0.05);
  return {
    name: unroll.patternId,
    precisionProfile: 'leather',
    units: 'mm',
    bounds,
    layers,
    sourceFeatureIds: [unroll.patternId],
  };
}

function handleRunUnrollSquish(
  params: UnrollSquishRequestParams,
): { readonly payload: UnrollSquishResultPayload; readonly transferables: Transferable[] } {
  const startMs = performance.now();
  const hideProfile = getHideMaterialById(params.hideId) ?? OWNER_HIDE_LIBRARY[0]!;
  const resolvedHide = resolveHideFlattenPreset(
    hideProfile,
    params.measuredStretchOverridePct !== undefined && params.measuredStretchOverridePct !== null
      ? {
          stretchAlongBackbonePct: params.measuredStretchOverridePct,
          stretchAcrossBackbonePct: params.measuredStretchOverridePct,
          wetMoldingStretchLimitPct: params.measuredStretchOverridePct,
        }
      : undefined,
  );

  const { input, testCurve3D } = createSurfacePresetInput(params.surfacePreset);
  const mode =
    params.surfacePreset === 'dome' || params.surfacePreset === 'saddle'
      ? 'squish-lscm-arap'
      : 'auto';

  const unroll = unrollSurface(input, {
    mode,
    precisionProfile: 'leather',
    elasticityPreset: params.elasticityPreset,
    ...(params.elasticityPreset === 'custom' && params.customWeights !== undefined
      ? { customWeights: params.customWeights }
      : {}),
  });

  const hideCheck = validateStrainAgainstHidePreset(unroll.strain, resolvedHide);

  // Run SquishBack round-trip telemetry: 3D curve -> project3DPointToFlat -> squishBackCurve -> 3D error
  const projected2D: Vec2[] = testCurve3D.map(
    (pt) => project3DPointToFlat(unroll.correspondence, pt).point2D,
  );
  const squishBackRes = squishBackCurve(unroll.correspondence, projected2D, {
    clampToNearestBoundary: true,
    boundaryToleranceMm: 0.05,
  });

  let maxRoundTripErrorMm = 0;
  for (let i = 0; i < testCurve3D.length; i += 1) {
    const orig = testCurve3D[i]!;
    // Find closest reconstructed point on the SquishBack curve for honest round-trip error
    let bestDist = Number.POSITIVE_INFINITY;
    for (const mapped of squishBackRes.points3D) {
      const d = Math.hypot(mapped[0] - orig[0], mapped[1] - orig[1], mapped[2] - orig[2]);
      if (d < bestDist) {
        bestDist = d;
      }
    }
    if (bestDist > maxRoundTripErrorMm) {
      maxRoundTripErrorMm = bestDist;
    }
  }

  const exportDoc = unrollResultToExport2DDocument(unroll, projected2D);
  cachedActive2DDocument = exportDoc;
  cachedActive2DSourceLabel = `Unroll: ${params.surfacePreset} (${params.elasticityPreset})`;

  const svgExport = exportToSvg(exportDoc, {
    palette: 'lightburn-default',
    marginMm: 4,
    strokeWidthMm: 0.6,
    includeConstruction: true,
  });

  const vertices3D = new Float32Array(unroll.correspondence.vertices3D);
  const triangles = new Uint32Array(unroll.correspondence.triangles);
  const perTriangleArealStrain = new Float32Array(unroll.strain.perTriangleArealStrain);
  const perTriangleMaxStretch = new Float32Array(unroll.strain.perTriangleMaxStretch);
  const perTriangleMinStretch = new Float32Array(unroll.strain.perTriangleMinStretch);
  const squishBackCurve3D = new Float32Array(squishBackRes.points3D.length * 3);
  for (let i = 0; i < squishBackRes.points3D.length; i += 1) {
    const pt = squishBackRes.points3D[i]!;
    squishBackCurve3D[i * 3] = pt[0];
    squishBackCurve3D[i * 3 + 1] = pt[1];
    squishBackCurve3D[i * 3 + 2] = pt[2];
  }

  const durationMs = performance.now() - startMs;
  const payload: UnrollSquishResultPayload = {
    patternId: unroll.patternId,
    surfacePreset: params.surfacePreset,
    elasticityPreset: params.elasticityPreset,
    developabilityClass: unroll.strain.developabilityClass,
    algorithmUsed: unroll.strain.algorithmUsed,
    area3DMm2: unroll.strain.area3DMm2,
    area2DMm2: unroll.strain.area2DMm2,
    areaDeltaPct: unroll.strain.areaDeltaPct,
    maxBoundaryEdgeErrorMm: unroll.strain.maxBoundaryEdgeErrorMm,
    maxArealStrainPct: unroll.strain.maxArealStrainPct,
    maxLinearStretchPct: unroll.strain.maxLinearStretchPct,
    maxLinearCompressionPct: unroll.strain.maxLinearCompressionPct,
    invertedTriangleCount: unroll.strain.invertedTriangleCount,
    vertexCount: vertices3D.length / 3,
    triangleCount: triangles.length / 3,
    vertices3D,
    triangles,
    perTriangleArealStrain,
    perTriangleMaxStretch,
    perTriangleMinStretch,
    squishBackCurve3D,
    squishBack: {
      sampleCount: squishBackRes.points3D.length,
      maxRoundTripErrorMm,
      allInsideDomain: squishBackRes.allInsideDomain,
      maxBoundaryDistanceMm: squishBackRes.maxBoundaryDistanceMm,
    },
    hideValidation: {
      hideId: hideProfile.id,
      hideName: hideProfile.name,
      tannage: hideProfile.tannage,
      resolvedPreset: resolvedHide.elasticityPreset,
      hasMeasuredStretchLimits: resolvedHide.hasMeasuredStretchLimits,
      withinLimits: hideCheck.withinLimits ?? null,
      diagnostics: [...resolvedHide.diagnostics, ...hideCheck.diagnostics],
    },
    svgPreview: svgExport.content,
    warnings: unroll.warnings,
    durationMs,
  };

  const transferables: Transferable[] = [
    vertices3D.buffer,
    triangles.buffer,
    perTriangleArealStrain.buffer,
    perTriangleMaxStretch.buffer,
    perTriangleMinStretch.buffer,
    squishBackCurve3D.buffer,
  ];
  return { payload, transferables };
}

function offsetPatternsForPreview(patterns: readonly LeatherPattern2D[]): readonly LeatherPattern2D[] {
  if (patterns.length <= 1) {
    return patterns;
  }
  const shifted: LeatherPattern2D[] = [];
  let cursorY = 0;
  for (const p of patterns) {
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const [x, y] of p.cutContour) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const dx = -minX;
    const dy = cursorY - minY;
    const shiftPt = (pt: Point2D): Point2D => [pt[0] + dx, pt[1] + dy];
    shifted.push({
      ...p,
      netContour: p.netContour.map(shiftPt),
      cutContour: p.cutContour.map(shiftPt),
      cutHoles: p.cutHoles.map((hole) => hole.map(shiftPt)),
      stitchLines: p.stitchLines.map((sl) => ({
        ...sl,
        stitchLine: {
          ...sl.stitchLine,
          holes: sl.stitchLine.holes.map((h) => ({
            ...h,
            position: shiftPt(h.position),
            contour2D: h.contour2D.map(shiftPt),
          })),
        },
      })),
      skivingZones: p.skivingZones.map((z) => ({
        ...z,
        zonePolygons: z.zonePolygons?.map((poly) => poly.map(shiftPt)),
      })),
      hardwareMarkers: p.hardwareMarkers.map((hw) => ({
        ...hw,
        position: shiftPt(hw.position),
        cutContours: hw.cutContours?.map((c) => c.map(shiftPt)),
        clearanceContours: hw.clearanceContours?.map((c) => c.map(shiftPt)),
      })),
      alignmentNotches: p.alignmentNotches.map((n) => ({
        ...n,
        position: shiftPt(n.position),
      })),
      foldCreases: p.foldCreases?.map((fc) => ({
        ...fc,
        start: shiftPt(fc.start),
        end: shiftPt(fc.end),
      })),
    });
    cursorY += Math.max(10, maxY - minY) + 12;
  }
  return shifted;
}

function handleBuildLeatherPattern(params: LeatherPatternRequestParams): LeatherPatternResultPayload {
  const hideProfile = getHideMaterialById(params.hideId) ?? OWNER_HIDE_LIBRARY[0]!;
  let patterns: readonly LeatherPattern2D[] = [];
  let title = '';
  let tiledInfo: LeatherPatternResultPayload['tiledInfo'] = null;
  const notes: string[] = [];

  switch (params.kind) {
    case 'belt': {
      const sizeSystem = params.beltSizeSystem ?? 'US';
      const sizeValue = params.beltSizeValue ?? (sizeSystem === 'US' ? 38 : 95);
      const widthMm = params.beltWidthMm ?? 38.1;
      const stylePreset = params.beltStyle ?? 'dress';
      cachedLastBeltSpec = { sizeSystem, sizeValue, widthMm, stylePreset };
      const beltRes = buildBeltPattern({
        sizeSystem,
        sizeValue,
        widthMm,
        stylePreset,
        tipShape: 'english-point',
        holeShape: 'oval-teardrop',
      });
      const tiledRes = buildBeltTiledExport({
        sizeSystem,
        sizeValue,
        widthMm,
        stylePreset,
        tipShape: 'english-point',
        holeShape: 'oval-teardrop',
      });
      patterns = beltRes.patterns;
      title = `LG-1 Belt (${sizeSystem} ${String(sizeValue)}, ${widthMm.toFixed(1)} mm ${stylePreset})`;
      tiledInfo = {
        tileCount: tiledRes.tiled.tiles.length,
        bedWidthMm: DEFAULT_LASER_BED_MM.widthMm,
        bedHeightMm: DEFAULT_LASER_BED_MM.heightMm,
        registrationMarkCount: tiledRes.tiled.tiles.reduce(
          (acc, t) => acc + t.registrationPointsGlobalMm.length,
          0,
        ),
      };
      notes.push(
        `Cut length L = ${beltRes.cutLengthMmL.toFixed(1)} mm (${String(beltRes.holeCount)} holes @ ${beltRes.holePitchMm.toFixed(2)} mm pitch)`,
      );
      break;
    }
    case 'wallet': {
      const style = params.walletStyle ?? 'bifold-turned';
      const walletRes = buildWalletPatterns({ style });
      patterns = walletRes.panels;
      title = `LG-2 Wallet (${style})`;
      notes.push(
        `${String(walletRes.panels.length)} panels · Mating stitch sync: ${walletRes.allMatingStitchCountsMatched ? '1:1 MATCHED' : 'MISMATCH'}`,
      );
      break;
    }
    case 'watch-strap': {
      const style = params.watchStrapStyle ?? 'dress-standard';
      const strapRes = buildWatchStrapPatterns({ style });
      patterns = strapRes.patterns;
      title = `LG-5 Watch Strap (${style})`;
      notes.push(
        `Lug/Buckle taper ${String(strapRes.lugWidthMm)}/${String(strapRes.buckleWidthMm)} mm · ${String(strapRes.holePositionsFromLugFoldMm.length)} sizing holes`,
      );
      break;
    }
    case 'gusset': {
      const constructionKind = params.gussetKind ?? 'exterior-flush';
      const depthMm = params.gussetDepthMm ?? 110;
      const gussetRes = buildGussetPattern({
        constructionKind,
        depthMm,
        leatherThicknessMm: 2.0,
        seamAllowanceMm: 4.0,
        parentPoints: [
          [0, 140],
          [0, 20],
          [20, 0],
          [180, 0],
          [200, 20],
          [200, 140],
        ],
        syncStitchSpec: {
          pitch: { kind: 'pricking-iron', pitchMm: 3.85 },
          edgeMarginMm: 3.5,
          holeStyle: 'french-slant',
        },
      });
      patterns = [gussetRes.pattern];
      title = `LG-3 Gusset (${constructionKind}, depth ${String(depthMm)} mm)`;
      notes.push(
        `Length ${gussetRes.gussetLengthMm.toFixed(2)} mm · Perimeter mismatch ${gussetRes.perimeterMismatchMm.toFixed(4)} mm`,
      );
      break;
    }
  }

  cachedStudioPatterns = patterns;
  const previewPatterns = offsetPatternsForPreview(patterns);
  const exportDoc = leatherPatternToExport2DDocument(previewPatterns, {
    name: title,
    precisionProfile: 'leather',
    includeAlignmentNotches: true,
  });
  cachedActive2DDocument = exportDoc;
  cachedActive2DSourceLabel = title;

  const stitchHoleCount = patterns.reduce(
    (sum, p) => sum + p.stitchLines.reduce((s2, sl) => s2 + sl.stitchLine.holes.length, 0),
    0,
  );
  const boundsWidthMm = Math.max(0, exportDoc.bounds.max[0] - exportDoc.bounds.min[0]);
  const boundsHeightMm = Math.max(0, exportDoc.bounds.max[1] - exportDoc.bounds.min[1]);
  const strokeWidthMm = Math.max(0.4, Math.min(2.2, Math.max(boundsWidthMm, boundsHeightMm) * 0.0022));

  const svgExport = exportToSvg(exportDoc, {
    palette: 'lightburn-default',
    marginMm: 6,
    strokeWidthMm,
    includeConstruction: true,
  });

  return {
    kind: params.kind,
    title,
    hideId: hideProfile.id,
    hideName: hideProfile.name,
    patternCount: patterns.length,
    partNames: patterns.map((p) => p.name),
    stitchHoleCount,
    boundsWidthMm,
    boundsHeightMm,
    tiledInfo,
    svgPreview: svgExport.content,
    notes,
  };
}

function buildNestingPreviewSvg(
  sheet: NestingSheetSpec,
  nesting: NestingResult,
): string {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const [x, y] of sheet.boundaryPolygon) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  const pad = 16;
  const vbX = minX - pad;
  const vbY = minY - pad;
  const vbW = Math.max(10, maxX - minX + pad * 2);
  const vbH = Math.max(10, maxY - minY + pad * 2);
  const toPoints = (poly: readonly Point2D[]): string =>
    poly.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');

  const partsSvg = nesting.placements
    .filter((pl) => pl.sheetIndex === 0)
    .map((pl, idx) => {
      const palette = ['#4ea1ff', '#38bdf8', '#60a5fa', '#818cf8', '#34d399', '#fbbf24'];
      const stroke = palette[idx % palette.length]!;
      return `<polygon points="${toPoints(pl.placedCutContour)}" fill="${stroke}" fill-opacity="0.22" stroke="${stroke}" stroke-width="1.6"/>`;
    })
    .join('');

  const scarsSvg = sheet.defectZones
    .map(
      (z) =>
        `<polygon points="${toPoints(z.polygon)}" fill="#f87171" fill-opacity="0.30" stroke="#f87171" stroke-width="1.5" stroke-dasharray="6 4"/>`,
    )
    .join('');

  // Grain direction arrow along +X near top-left of hide
  const arrowY = minY + 18;
  const arrowX0 = minX + 24;
  const arrowX1 = Math.min(maxX - 24, arrowX0 + 110);
  const grainArrow = `<g stroke="#fde08a" fill="#fde08a" stroke-width="2">
    <line x1="${arrowX0.toFixed(1)}" y1="${arrowY.toFixed(1)}" x2="${arrowX1.toFixed(1)}" y2="${arrowY.toFixed(1)}"/>
    <polygon points="${arrowX1.toFixed(1)},${arrowY.toFixed(1)} ${(arrowX1 - 10).toFixed(1)},${(arrowY - 5).toFixed(1)} ${(arrowX1 - 10).toFixed(1)},${(arrowY + 5).toFixed(1)}"/>
    <text x="${(arrowX1 + 8).toFixed(1)}" y="${(arrowY + 4).toFixed(1)}" font-size="14" stroke="none" font-family="sans-serif">GRAIN (+X)</text>
  </g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX.toFixed(1)} ${vbY.toFixed(1)} ${vbW.toFixed(1)} ${vbH.toFixed(1)}" width="100%" height="100%">
    <polygon points="${toPoints(sheet.boundaryPolygon)}" fill="#261f1a" stroke="#a67c52" stroke-width="2.2"/>
    ${scarsSvg}
    ${partsSvg}
    ${grainArrow}
  </svg>`;
}

function handleRunLeatherNesting(params: LeatherNestingRequestParams): LeatherNestingResultPayload {
  const hideProfile = getHideMaterialById(params.hideId) ?? OWNER_HIDE_LIBRARY[0]!;

  // Ensure we have patterns ready (default to LG-2 wallet if user clicks Nest directly)
  if (cachedStudioPatterns.length === 0) {
    const fallback = buildWalletPatterns({ style: 'bifold-turned' });
    cachedStudioPatterns = fallback.panels;
  }

  // Clamp sheet dimensions to valid positive ranges and auto-expand if needed for long belts
  let sheetW = Math.max(250, params.sheetWidthMm);
  let sheetH = Math.max(200, params.sheetHeightMm);
  for (const p of cachedStudioPatterns) {
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const [x, y] of p.cutContour) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const w = maxX - minX;
    const h = maxY - minY;
    if (w + 60 > sheetW) sheetW = Math.ceil((w + 80) / 50) * 50;
    if (h + 60 > sheetH) sheetH = Math.ceil((h + 80) / 50) * 50;
  }

  // Natural irregular hide silhouette polygon inside [0..sheetW] x [0..sheetH]
  const boundaryPolygon: readonly Point2D[] = [
    [18, 12],
    [sheetW * 0.45, 0],
    [sheetW - 14, 14],
    [sheetW, sheetH * 0.48],
    [sheetW - 18, sheetH - 12],
    [sheetW * 0.55, sheetH],
    [12, sheetH - 16],
    [0, sheetH * 0.52],
  ];

  const defectZones: readonly HideDefectZone[] = params.includeScars
    ? [
        {
          id: 'scar-brand-1',
          label: 'Shoulder Brand Scar',
          polygon: [
            [sheetW * 0.62, sheetH * 0.16],
            [sheetW * 0.72, sheetH * 0.16],
            [sheetW * 0.74, sheetH * 0.28],
            [sheetW * 0.60, sheetH * 0.27],
          ],
        },
        {
          id: 'scar-nick-2',
          label: 'Belly Defect Zone',
          polygon: [
            [sheetW * 0.22, sheetH * 0.74],
            [sheetW * 0.34, sheetH * 0.73],
            [sheetW * 0.33, sheetH * 0.85],
            [sheetW * 0.21, sheetH * 0.84],
          ],
        },
      ]
    : [];

  const sheet: NestingSheetSpec = {
    id: `hide-sheet-${hideProfile.id}`,
    name: `${hideProfile.name} Hide`,
    kind: 'irregular-hide',
    boundaryPolygon,
    defectZones,
    borderMarginMm: 8,
    partSpacingMm: Math.max(1, params.partSpacingMm),
    laserKerfMm: 0.14,
    hideGrainAngleRad: 0,
    randomSeed: params.randomSeed,
    maxIterations: 40,
    timeBudgetMs: 1200,
  };

  const qty = Math.max(1, Math.min(4, Math.floor(params.quantityMultiplier)));
  const nestInputs: NestablePartInput[] = cachedStudioPatterns.map((pattern) => ({
    patternId: pattern.id,
    pattern,
    quantity: qty,
    grainLock: params.grainLock,
    angleStepDeg: 15,
    allowMirror: false,
  }));

  const nesting = nestLeatherPatterns(sheet, nestInputs);
  let maxGrainErrorDeg = 0;
  for (const pl of nesting.placements) {
    const err = computeGrainAlignmentErrorDeg(
      pl.effectiveGrainAngleRad,
      sheet.hideGrainAngleRad,
      params.grainLock,
    );
    if (err > maxGrainErrorDeg) {
      maxGrainErrorDeg = err;
    }
  }

  // Update cachedActive2DDocument so Tier-1 Export can immediately export the nested sheet!
  const cutContours: Contour2D[] = nesting.placements
    .filter((pl) => pl.sheetIndex === 0)
    .map((pl, idx) =>
      polygonToContour2D(
        `${pl.patternId}-nest-${String(idx)}`,
        pl.placedCutContour,
        'outer',
        0,
      ),
    );
  const constrContours: Contour2D[] = [
    polygonToContour2D('hide-boundary', sheet.boundaryPolygon, 'outer', 0),
    ...sheet.defectZones.map((z) => polygonToContour2D(`defect-${z.id}`, z.polygon, 'outer', 0)),
  ];
  const layers: Layer2D[] = [
    { name: 'CUT', operation: 'cut', contours: cutContours },
    { name: 'CONSTRUCTION', operation: 'construction', contours: constrContours },
  ];
  cachedActive2DDocument = {
    name: `nested-${hideProfile.id}`,
    precisionProfile: 'leather',
    units: 'mm',
    bounds: computeDocumentBounds(layers, 0.05),
    layers,
    sourceFeatureIds: ['leather-nesting'],
  };
  cachedActive2DSourceLabel = `Nested Hide (${hideProfile.name}, ${String(nesting.placements.length)} parts)`;

  return {
    hideId: hideProfile.id,
    hideName: hideProfile.name,
    placedCount: nesting.placements.length,
    unplacedCount: nesting.unplacedPatternIds.length,
    sheetsUsed: nesting.sheetsUsed,
    utilizationPct: nesting.materialUtilization * 100,
    bboxUtilizationPct: nesting.boundingBoxUtilization * 100,
    maxGrainErrorDeg,
    verifiedNonOverlapping: nesting.verifiedNonOverlapping,
    verifiedWithinUsableBounds: nesting.verifiedWithinUsableBounds,
    scarZoneCount: defectZones.length,
    elapsedMs: nesting.elapsedMs,
    svgPreview: buildNestingPreviewSvg(sheet, nesting),
    warnings: nesting.warnings,
  };
}

function getOrCreateActive2DDocument(): { readonly doc: Export2DDocument; readonly label: string } {
  if (cachedActive2DDocument !== null) {
    return { doc: cachedActive2DDocument, label: cachedActive2DSourceLabel };
  }
  const wallet = buildWalletPatterns({ style: 'bifold-turned' });
  const shifted = offsetPatternsForPreview(wallet.panels);
  const doc = leatherPatternToExport2DDocument(shifted, {
    name: 'default-wallet-bifold',
    precisionProfile: 'leather',
  });
  cachedActive2DDocument = doc;
  cachedActive2DSourceLabel = 'Default Bifold Wallet (LG-2)';
  return { doc, label: cachedActive2DSourceLabel };
}

function handleExportTier12D(params: Tier1Export2DRequestParams): Tier1Export2DResultPayload {
  const { doc, label } = getOrCreateActive2DDocument();
  const baseName = doc.name.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'sjcad-pattern';

  switch (params.format) {
    case 'svg': {
      const kerfPreset = DEFAULT_KERF_PRESETS.find((k) => k.id === params.kerfPresetId);
      const kerfWidthMm = kerfPreset?.kerfWidthMm ?? 0;
      const svgRes = exportToSvg(doc, {
        palette: params.svgPalette ?? 'lightburn-default',
        ...(kerfWidthMm > 0
          ? { kerf: { kerfWidthMm, joinMode: 'round' as const } }
          : {}),
      });
      return {
        format: 'svg',
        filename: `${baseName}.svg`,
        mimeType: svgRes.mimeType,
        payloadText: svgRes.content,
        bytes: svgRes.content.length,
        sourceLabel: label,
        contourCount: svgRes.stats.contourCount,
        warnings: svgRes.diagnostics.map((d) => `${d.code}: ${d.message}`),
      };
    }

    case 'dxf': {
      const version = params.dxfVersion ?? 'AC1015';
      const kerfPreset = DEFAULT_KERF_PRESETS.find((k) => k.id === params.kerfPresetId);
      const kerfWidthMm = kerfPreset?.kerfWidthMm ?? 0;
      const dxfRes = exportToDxf(doc, {
        version,
        ...(kerfWidthMm > 0
          ? { kerf: { kerfWidthMm, joinMode: 'round' as const } }
          : {}),
      });
      const audit = auditDxf(dxfRes.content);
      return {
        format: 'dxf',
        filename: `${baseName}-${version.toLowerCase()}.dxf`,
        mimeType: dxfRes.mimeType,
        payloadText: dxfRes.content,
        bytes: dxfRes.content.length,
        sourceLabel: label,
        contourCount: dxfRes.stats.contourCount,
        dxfAudit: audit,
        warnings: dxfRes.diagnostics.map((d) => `${d.code}: ${d.message}`),
      };
    }

    case 'clicker-die': {
      // Strictly Zero-Fabrication: only pass tonnageFactorTonsPerInch when caller explicitly supplied a positive number
      const hasFactor =
        params.tonnageFactorTonsPerInch !== undefined &&
        params.tonnageFactorTonsPerInch !== null &&
        Number.isFinite(params.tonnageFactorTonsPerInch) &&
        params.tonnageFactorTonsPerInch > 0;
      const dieRes = exportClickerDie(doc, {
        dxfVersion: params.dxfVersion ?? 'AC1009',
        presses: DEFAULT_CLICKER_PRESSES,
        ...(hasFactor ? { tonnageFactorTonsPerInch: params.tonnageFactorTonsPerInch! } : {}),
      });
      const dxfPayload = dieRes.dxf?.content ?? '';
      return {
        format: 'clicker-die',
        filename: `${baseName}-clicker-die.dxf`,
        mimeType: 'application/dxf',
        payloadText: dxfPayload,
        bytes: dxfPayload.length,
        sourceLabel: label,
        contourCount: dieRes.report.closedContourCount,
        clickerDieReport: dieRes.report,
        warnings: dieRes.diagnostics.map((d) => `${d.code}: ${d.message}`),
      };
    }

    case 'tiled-belt': {
      const tiledBelt = buildBeltTiledExport({
        sizeSystem: cachedLastBeltSpec.sizeSystem,
        sizeValue: cachedLastBeltSpec.sizeValue,
        widthMm: cachedLastBeltSpec.widthMm,
        stylePreset: cachedLastBeltSpec.stylePreset,
        tipShape: 'english-point',
        holeShape: 'oval-teardrop',
      });
      const firstTile = tiledBelt.tiled.tiles[0];
      const svgFirst =
        firstTile !== undefined
          ? exportToSvg(firstTile.tileDocument, { palette: params.svgPalette ?? 'lightburn-default' })
          : exportToSvg(tiledBelt.document, { palette: params.svgPalette ?? 'lightburn-default' });
      const regMarks = tiledBelt.tiled.tiles.reduce(
        (acc, t) => acc + t.registrationPointsGlobalMm.length,
        0,
      );
      return {
        format: 'tiled-belt',
        filename: `belt-tiled-${String(tiledBelt.tiled.tiles.length)}tiles-tile1.svg`,
        mimeType: 'image/svg+xml',
        payloadText: svgFirst.content,
        bytes: svgFirst.content.length,
        sourceLabel: `Tiled Belt (${cachedLastBeltSpec.sizeSystem} ${String(cachedLastBeltSpec.sizeValue)}, ${String(cachedLastBeltSpec.widthMm)} mm)`,
        contourCount: svgFirst.stats.contourCount,
        tiledSummary: {
          tileCount: tiledBelt.tiled.tiles.length,
          bedWidthMm: DEFAULT_LASER_BED_MM.widthMm,
          bedHeightMm: DEFAULT_LASER_BED_MM.heightMm,
          registrationMarkCount: regMarks,
        },
        warnings: tiledBelt.tiled.diagnostics.map((d) => `${d.code}: ${d.message}`),
      };
    }
  }
}

function handleExportTier13D(
  params: Tier1Export3DRequestParams,
): { readonly payload: Tier1Export3DResultPayload; readonly transferables: Transferable[] } {
  const activeSession = requireSession();
  const evaluation = activeSession.evaluate();
  const docName = evaluation.state.name || 'Part1';
  const baseName = docName.replace(/[^a-zA-Z0-9._-]+/g, '-') || 'Part1';

  const activeSolids = evaluation.features.filter(
    (f) =>
      f.mesh !== null &&
      f.visible &&
      !f.suppressed &&
      !f.suppressedByDependency &&
      !f.rolledBack &&
      (params.featureId === undefined || f.id === params.featureId),
  );
  const primarySolid = activeSolids[0];
  if (primarySolid === undefined || primarySolid.mesh === null) {
    throw new Error('No visible solid body is available for 3D interchange export.');
  }

  switch (params.format) {
    case 'stl': {
      const stl = exportStl(primarySolid.mesh, {
        format: 'binary',
        solidName: primarySolid.name,
        requireWatertight: false,
      });
      const bytes =
        stl.payload instanceof Uint8Array
          ? new Uint8Array(stl.payload)
          : new TextEncoder().encode(stl.payload);
      return {
        payload: {
          format: 'stl',
          filename: `${baseName}.stl`,
          mimeType: 'application/octet-stream',
          payloadBytes: bytes,
          bytes: bytes.byteLength,
          summary: `STL binary (${String(stl.triangleCount)} tris, ${stl.watertightness.isWatertight ? 'watertight' : 'open edges'})`,
          watertight: stl.watertightness.isWatertight,
          triangleCount: stl.triangleCount,
        },
        transferables: [bytes.buffer],
      };
    }

    case '3mf': {
      const threeMf = exportThreeMf(
        activeSolids.map((f) => ({ name: f.name, mesh: f.mesh! })),
        { title: docName, requireWatertight: false },
      );
      const bytes = new Uint8Array(threeMf.payload);
      const allWatertight = threeMf.watertightnessReports.every((r) => r.isWatertight);
      return {
        payload: {
          format: '3mf',
          filename: `${baseName}.3mf`,
          mimeType: threeMf.mimeType,
          payloadBytes: bytes,
          bytes: bytes.byteLength,
          summary: `3MF OPC (${String(threeMf.objectCount)} object(s), ${String(threeMf.totalTriangleCount)} tris)`,
          watertight: allWatertight,
          triangleCount: threeMf.totalTriangleCount,
        },
        transferables: [bytes.buffer],
      };
    }

    case 'setup-sheet-md':
    case 'setup-sheet-json': {
      const bbox = evaluation.boundingBox ?? { min: [0, 0, 0], max: [20, 30, 40] };
      const widthMm = Math.max(1, bbox.max[0] - bbox.min[0]);
      const depthMm = Math.max(1, bbox.max[1] - bbox.min[1]);
      const heightMm = Math.max(1, bbox.max[2] - bbox.min[2]);
      const sheet = createManufacturingSetupSheet({
        documentTitle: docName,
        partName: primarySolid.name,
        xcafBodyName: primarySolid.name,
        precisionProfileId: evaluation.state.precisionProfile,
        machineMode: 'cnc-mill',
        rawStock: {
          materialGrade: '6061-T6 Aluminum',
          stockForm: 'billet',
          widthMm: Number((widthMm + 4).toFixed(2)),
          depthMm: Number((depthMm + 4).toFixed(2)),
          heightMm: Number((heightMm + 2).toFixed(2)),
          stockAllowanceMm: 2.0,
        },
        datum: {
          wcsCode: 'G54',
          originMm: [bbox.min[0], bbox.min[1], bbox.max[2]],
          description: 'Top-Left-Front stock corner datum',
          xcafDatumFaceNames: [`${primarySolid.name}_Top_Z`],
        },
        notes: [
          `Active visible bodies: ${activeSolids.map((s) => s.name).join(', ')}`,
          `Total visible volume: ${evaluation.totalVisibleVolume.toFixed(2)} mm^3`,
        ],
      });
      const text =
        params.format === 'setup-sheet-md'
          ? renderSetupSheetMarkdown(sheet)
          : serializeSetupSheetJson(sheet);
      const ext = params.format === 'setup-sheet-md' ? 'md' : 'json';
      const mimeType =
        params.format === 'setup-sheet-md'
          ? 'text/markdown;charset=utf-8'
          : 'application/json;charset=utf-8';
      return {
        payload: {
          format: params.format,
          filename: `${baseName}-setup-sheet.${ext}`,
          mimeType,
          payloadText: text,
          bytes: text.length,
          summary: `Setup Sheet ${ext.toUpperCase()} (${String(text.length)} bytes, ${evaluation.state.precisionProfile})`,
        },
        transferables: [],
      };
    }
  }
}

async function handleRequest(request: WorkerRequest): Promise<void> {
  try {
    switch (request.type) {
      case 'INIT': {
        if (session !== null) {
          session.dispose(false);
          session = null;
        }
        let wasmInitMs: number | undefined;
        if (kernel === null) {
          const wasmStartMs = performance.now();
          kernel = await createOcctWasmKernel();
          wasmInitMs = performance.now() - wasmStartMs;
        }
        if (request.initialDocumentJson !== undefined) {
          session = DocumentSession.fromJSON(kernel, request.initialDocumentJson);
        } else {
          session = new DocumentSession(kernel, request.initialFeatures ?? [], {
            ...(request.documentName !== undefined ? { documentName: request.documentName } : {}),
            ...(request.precisionProfile !== undefined
              ? { precisionProfile: request.precisionProfile }
              : {}),
          });
        }
        const evaluation = session.evaluate();
        postEvaluated(request.id, evaluation, wasmInitMs);
        return;
      }

      case 'EXECUTE': {
        const evaluation = requireSession().execute(request.command);
        postEvaluated(request.id, evaluation);
        return;
      }

      case 'UNDO': {
        const evaluation = requireSession().undo();
        postEvaluated(request.id, evaluation);
        return;
      }

      case 'REDO': {
        const evaluation = requireSession().redo();
        postEvaluated(request.id, evaluation);
        return;
      }

      case 'SERIALIZE_DOCUMENT': {
        const json = requireSession().toJSON();
        const response: WorkerResponse = {
          id: request.id,
          ok: true,
          type: 'DOCUMENT_SERIALIZED',
          json,
          schemaVersion: CURRENT_DOCUMENT_SCHEMA_VERSION,
        };
        workerScope.postMessage(response);
        return;
      }

      case 'LOAD_DOCUMENT': {
        const state = deserializeDocument(request.json);
        const evaluation = requireSession().loadState(state);
        postEvaluated(request.id, evaluation);
        return;
      }

      case 'EXPORT_STEP': {
        const exportOptions: DocumentStepExportOptions = {
          ...(request.featureId !== undefined ? { featureId: request.featureId } : {}),
          ...(request.schema !== undefined ? { schema: request.schema } : {}),
        };
        const stepText = requireSession().exportStep(exportOptions);
        const response: WorkerResponse = {
          id: request.id,
          ok: true,
          type: 'STEP_EXPORTED',
          stepText,
        };
        workerScope.postMessage(response);
        return;
      }

      case 'INSPECT_PLANAR_FACES': {
        const faces = requireSession().getFeaturePlanarFaces(request.featureId);
        const response: WorkerResponse = {
          id: request.id,
          ok: true,
          type: 'PLANAR_FACES_INSPECTED',
          featureId: request.featureId,
          faces,
        };
        workerScope.postMessage(response);
        return;
      }

      case 'INSPECT_EDGES': {
        const edges = requireSession().getFeatureEdges(request.featureId, {
          includeSamples: true,
        });
        const response: WorkerResponse = {
          id: request.id,
          ok: true,
          type: 'EDGES_INSPECTED',
          featureId: request.featureId,
          edges,
        };
        workerScope.postMessage(response);
        return;
      }

      case 'INSPECT_FACES': {
        const faces = requireSession().getFeatureFaces(request.featureId);
        const response: WorkerResponse = {
          id: request.id,
          ok: true,
          type: 'FACES_INSPECTED',
          featureId: request.featureId,
          faces,
        };
        workerScope.postMessage(response);
        return;
      }

      case 'SOLVE_SKETCH_PREVIEW': {
        handleSketchSolvePreview(request);
        return;
      }

      case 'GET_STUDIO_METADATA': {
        const response: WorkerResponse = {
          id: request.id,
          ok: true,
          type: 'STUDIO_METADATA',
          metadata: buildStudioMetadata(),
        };
        workerScope.postMessage(response);
        return;
      }

      case 'GET_VALID_REORDER_RANGE': {
        const docState = requireSession().evaluate().state;
        const currentIndex = docState.features.findIndex((f) => f.id === request.featureId);
        const [minTargetIndex, maxTargetIndex] = getValidFeatureReorderRange(
          docState.features,
          request.featureId,
        );
        const response: WorkerResponse = {
          id: request.id,
          ok: true,
          type: 'VALID_REORDER_RANGE',
          featureId: request.featureId,
          currentIndex,
          minTargetIndex,
          maxTargetIndex,
        };
        workerScope.postMessage(response);
        return;
      }

      case 'RUN_UNROLL_SQUISH': {
        const { payload, transferables } = handleRunUnrollSquish(request.params);
        const response: WorkerResponse = {
          id: request.id,
          ok: true,
          type: 'UNROLL_SQUISH_RESULT',
          result: payload,
        };
        workerScope.postMessage(response, transferables);
        return;
      }

      case 'BUILD_LEATHER_PATTERN': {
        const result = handleBuildLeatherPattern(request.params);
        const response: WorkerResponse = {
          id: request.id,
          ok: true,
          type: 'LEATHER_PATTERN_BUILT',
          result,
        };
        workerScope.postMessage(response);
        return;
      }

      case 'RUN_LEATHER_NESTING': {
        const result = handleRunLeatherNesting(request.params);
        const response: WorkerResponse = {
          id: request.id,
          ok: true,
          type: 'LEATHER_NESTING_RESULT',
          result,
        };
        workerScope.postMessage(response);
        return;
      }

      case 'EXPORT_TIER1_2D': {
        const result = handleExportTier12D(request.params);
        const response: WorkerResponse = {
          id: request.id,
          ok: true,
          type: 'TIER1_2D_EXPORTED',
          result,
        };
        workerScope.postMessage(response);
        return;
      }

      case 'EXPORT_TIER1_3D': {
        const { payload, transferables } = handleExportTier13D(request.params);
        const response: WorkerResponse = {
          id: request.id,
          ok: true,
          type: 'TIER1_3D_EXPORTED',
          result: payload,
        };
        workerScope.postMessage(response, transferables);
        return;
      }

      case 'DISPOSE': {
        if (session !== null) {
          session.dispose(true);
          session = null;
          kernel = null;
        } else if (kernel !== null) {
          kernel.dispose();
          kernel = null;
        }
        const response: WorkerResponse = {
          id: request.id,
          ok: true,
          type: 'DISPOSED',
        };
        workerScope.postMessage(response);
        return;
      }
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    let topologyError: WorkerTopologyErrorDetails | undefined;
    if (error instanceof TopologyOperationError) {
      topologyError = {
        code: error.code,
        ...(error.faultyEdgeIndices !== undefined
          ? { faultyEdgeIndices: [...error.faultyEdgeIndices] }
          : {}),
        ...(error.faultyEdgeTags !== undefined
          ? { faultyEdgeTags: [...error.faultyEdgeTags] }
          : {}),
        ...(error.featureId !== undefined ? { featureId: error.featureId } : {}),
      };
    }
    let migrationError: WorkerMigrationErrorDetails | undefined;
    if (error instanceof DocumentMigrationError) {
      migrationError = {
        code: error.code,
        ...(error.sourceVersion !== undefined ? { sourceVersion: error.sourceVersion } : {}),
        ...(error.targetVersion !== undefined ? { targetVersion: error.targetVersion } : {}),
      };
    }
    let parameterError: WorkerParameterErrorDetails | undefined;
    if (error instanceof ParameterError) {
      parameterError = {
        code: error.code,
        ...(error.parameterName !== undefined ? { parameterName: error.parameterName } : {}),
        ...(error.cyclePath !== undefined ? { cyclePath: [...error.cyclePath] } : {}),
        ...(error.referencingItems !== undefined
          ? { referencingItems: [...error.referencingItems] }
          : {}),
      };
    }
    let timelineReorderError: WorkerTimelineReorderErrorDetails | undefined;
    if (error instanceof TimelineReorderError) {
      timelineReorderError = {
        code: error.code,
        ...(error.featureId !== undefined ? { featureId: error.featureId } : {}),
        ...(error.targetIndex !== undefined ? { targetIndex: error.targetIndex } : {}),
        ...(error.blockingFeatureIds.length > 0
          ? { blockingFeatureIds: [...error.blockingFeatureIds] }
          : {}),
        ...(error.validRange !== undefined ? { validRange: error.validRange } : {}),
      };
    }
    const response: WorkerResponse = {
      id: request.id,
      ok: false,
      error: message,
      ...(topologyError !== undefined ? { topologyError } : {}),
      ...(migrationError !== undefined ? { migrationError } : {}),
      ...(parameterError !== undefined ? { parameterError } : {}),
      ...(timelineReorderError !== undefined ? { timelineReorderError } : {}),
    };
    workerScope.postMessage(response);
  }
}

workerScope.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  if (request.type === 'SOLVE_SKETCH_PREVIEW') {
    // Fast path: pure-TS stateless sketch solve never touches OCCT or DocumentSession.
    handleSketchSolvePreview(request);
    return;
  }
  operationQueue = operationQueue.then(() => handleRequest(request));
});
