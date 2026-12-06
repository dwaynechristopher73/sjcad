import './styles.css';
import type {
  DisplayUnit,
  DocumentCommand,
  DocumentEvaluation,
  EdgeDescriptor,
  FaceDescriptor,
  FeatureId,
  FeatureInput,
  PrecisionProfileId,
  PrimitiveKind,
  SketchPlaneFrame,
  SketchPlaneRef,
  SketchProfileId,
  StepSchema,
  TopologyErrorCode,
} from '@sjcad/kernel';
import { isPerfModeEnabled, recordPerfMark } from './perf-telemetry.js';
import { createAutosaveStore } from './persistence/autosave-store.js';
import {
  attachDocumentDropZone,
  attachLaunchQueueConsumer,
  createLocalFileIoController,
  type FileSystemFileHandleLike,
  type OpenedDocumentFile,
} from './persistence/file-io.js';
import {
  SHOP_CALIBRATION_EXPORT_FILENAME,
  createDefaultShopCalibrationProfile,
  createShopCalibrationStore,
} from './persistence/shop-calibration-store.js';
import { registerServiceWorker } from './pwa/register-sw.js';
import {
  CadViewport,
  resolveOriginPlaneFrame0,
  edgeDescriptorToSelector,
  faceDescriptorToSelector,
  type DisplayMode,
  type SketchBounds2D,
  type TopologyPickConfig,
} from './viewport/viewport.js';
import {
  mapViewportOriginPlaneToKernel,
  type OriginPlaneId,
} from './viewport/reference-geometry.js';
import { CadWorkerClient, CadWorkerError } from './worker/cad-client.js';
import { SketchOverlayLayer } from './sketch/sketch-overlay.js';
import {
  SketchSessionController,
  type GeometricConstraintKind,
  type SketchSessionSnapshot,
  type SketchToolId,
} from './sketch/sketch-session.js';
import { createEl, hydrateUiIcons } from './ui/dom.js';
import { hydrateUiSelectOptions } from './ui/panel-helpers.js';
import { FeatureTreePanel } from './ui/feature-tree.js';
import {
  createHoverHelpController,
  HOVER_HELP_STORAGE_KEY,
  type HoverHelpController,
} from './ui/hover-help.js';
import { PropertyManagerPanel } from './ui/property-manager.js';
import { RibbonBar } from './ui/ribbon.js';
import { SketchAdvancedPopover } from './ui/sketch-advanced-popover.js';
import {
  deliverBatchExportResult,
  StudioDrawer,
  type StudioDrawerRuntimeState,
} from './ui/studio-drawer.js';
import type { StudioDrawerTab } from './ui/studio-state.js';
import {
  SurfaceAnalysisPanel,
  type SurfaceAnalysisRuntimeState,
} from './ui/surface-analysis-panel.js';
import {
  AssemblyWorkbenchPanel,
  createInitialAssemblyExplodeState,
  pushExplodeSnapshot,
  redoExplodeSnapshot,
  undoExplodeSnapshot,
  type AssemblyExplodeHistoryState,
  type AssemblyRuntimeState,
} from './ui/assembly-panel.js';
import {
  MachineryPanel,
  validateHlrViewSelection,
  validateTechnicalDrawingDraft,
  type MachineryRuntimeState,
} from './ui/machinery-panel.js';
import {
  HorologyPanel,
  validateHorologyFitsInput,
  validateHorologyPartInput,
  type HorologyRuntimeState,
} from './ui/horology-panel.js';
import {
  CamPanel,
  validateCamGenerateInput,
  validateCamSimInput,
  type CamRuntimeState,
} from './ui/cam-panel.js';
import {
  CalibrationPanel,
  type CalibrationPanelState,
} from './ui/calibration-panel.js';
import {
  filterOwnerCalibratedOverlay,
  OfflineVerifierPanel,
  type OfflineVerifierPanelState,
} from './ui/offline-verifier-panel.js';
import {
  LeatherDfmPanel,
  type LeatherDfmPanelState,
} from './ui/leather-dfm-panel.js';
import type {
  LeatherDfmEvalRequestParams,
  LeatherPatternRequestParams,
} from './worker/protocol.js';
import type { StrainHeatmapChannel } from './viewport/strain-heatmap.js';
import {
  computeDefaultBooleanDraft,
  computeDefaultChamferDraft,
  computeDefaultCircularPatternDraft,
  computeDefaultDatumAxisDraft,
  computeDefaultDatumPlaneDraft,
  computeDefaultDirectEditDraft,
  computeDefaultDraft,
  computeDefaultDraftFeatureDraft,
  computeDefaultExtrudeDraft,
  computeDefaultFilletDraft,
  computeDefaultHoleDraft,
  computeDefaultLinearPatternDraft,
  computeDefaultLoftDraft,
  computeDefaultMirrorDraft,
  computeDefaultMoldCompensationDraft,
  computeDefaultMoveCopyBodyDraft,
  computeDefaultRevolveDraft,
  computeDefaultRibDraft,
  computeDefaultScaleBodyDraft,
  computeDefaultShellDraft,
  computeDefaultSketch3DDraft,
  computeDefaultSplitBodyDraft,
  computeDefaultSweepDraft,
  convertDirectEditDraftDisplayUnit,
  convertSketch3DDraftDisplayUnit,
  createDraftFromFeature,
  listSketchFeatures,
  reconcileSelectedFeature,
  validateDraft,
  type AutosaveState,
  type ConstructFeatureKind,
  type FeatureDraft,
  type M34cFeatureKind,
  type RibbonTab,
  type StepExportScope,
  type WorkbenchState,
} from './ui/state.js';
import { ParametricTimelineBar } from './ui/timeline.js';
import { ViewCubeGizmo } from './ui/view-cube.js';
import { ViewportControlsBar } from './ui/viewport-controls.js';

const INITIAL_FEATURES: readonly FeatureInput[] = [
  {
    kind: 'box',
    name: 'Box 1',
    params: {
      width: 20,
      depth: 30,
      height: 40,
      origin: [0, 0, 0],
    },
  },
];

let mainCatalogsHydrated = false;

async function ensureMainCatalogsHydrated(): Promise<void> {
  if (mainCatalogsHydrated) return;
  const reg = (
    globalThis as Record<symbol, Record<string, ((data: unknown) => void) | undefined> | undefined>
  )[Symbol.for('sjcad.knowledge.hydrators')];
  const res = await fetch('/knowledge/shop-catalogs-v1.json');
  if (!res.ok) {
    throw new Error(`HTTP ${String(res.status)}`);
  }
  const pack = (await res.json()) as Record<string, unknown>;
  if (Array.isArray(pack['copyTable'])) {
    const tbl = pack['copyTable'] as readonly string[];
    (globalThis as { __sjT?: (i: number) => string }).__sjT = (i: number): string => {
      const s = tbl[i];
      if (s === undefined) throw new RangeError(`copyTable[${String(i)}]`);
      return s;
    };
  }
  if (Array.isArray(pack['shortCopyTable'])) {
    const stbl = pack['shortCopyTable'] as readonly string[];
    (globalThis as { __sjS?: (i: number) => string }).__sjS = (i: number): string => {
      const s = stbl[i];
      if (s === undefined) throw new RangeError(`shortCopyTable[${String(i)}]`);
      return s;
    };
  }
  (globalThis as { __sjA?: readonly string[] }).__sjA = [
    ...(Array.isArray(pack['copyTable']) ? (pack['copyTable'] as string[]) : []),
    ...(Array.isArray(pack['shortCopyTable']) ? (pack['shortCopyTable'] as string[]) : []),
    ...(Array.isArray(pack['tinyCopyTable']) ? (pack['tinyCopyTable'] as string[]) : []),
  ];
  if (reg) {
    for (const [section, hydrate] of Object.entries(reg)) {
      if (hydrate === undefined) continue;
      if (!(section in pack)) {
        throw new Error(`Missing ${section}`);
      }
      hydrate(pack[section]);
    }
  }
  if ('uiSelectOptions' in pack) {
    hydrateUiSelectOptions(pack['uiSelectOptions']);
  }
  if ('uiIcons' in pack) {
    hydrateUiIcons(pack['uiIcons']);
  }
  mainCatalogsHydrated = true;
}

await ensureMainCatalogsHydrated();

const appRoot = document.getElementById('app');
if (appRoot === null) {
  throw new Error('Missing #app root element');
}

const canvas = createEl('canvas', {
  className: 'viewport-canvas',
  testId: 'viewport-canvas',
});

let state: WorkbenchState = {
  appStatus: 'loading',
  busy: false,
  autosaveState: 'idle',
  documentAlert: null,
  activeTab: 'solid',
  displayUnit: 'mm',
  sketchMode: 'inactive',
  planePickHint: 'Select a planar face, Datum Plane, or Origin plane',
  sketchSnapshot: null,
  evaluation: null,
  selectedFeatureId: null,
  leftPanel: { kind: 'tree' },
  originPlanes: { front: false, top: false, right: false },
  displayMode: 'shaded-edges',
  exportSchema: 'AP214',
  exportScope: 'visible',
  stepStatus: {
    state: 'idle',
    message: 'Ready to export ISO-10303-21 STEP',
    bytes: null,
  },
  webglStatus: { ok: true, errorCode: 0, contextLost: false },
};

let pmSessionCounter = 1;
let hasMarkedInitialReadyFrame = false;

let studioState: StudioDrawerRuntimeState = {
  open: false,
  activeTab: 'params',
  busy: false,
  metadata: null,
  paramsAlert: null,
  unrollResult: null,
  heatmapChannel: 'areal',
  unrollError: null,
  leatherPattern: null,
  leatherNesting: null,
  leatherError: null,
  lastSvgExport: null,
  lastDxfExport: null,
  lastClickerExport: null,
  lastTiledExport: null,
  lastHpglExport: null,
  lastBatchReport: null,
  lastBatchConfigExport: null,
  last3DExport: null,
  exportError: null,
};

let surfaceAnalysisState: SurfaceAnalysisRuntimeState = {
  open: false,
  busy: false,
  activeSource: 'active-body',
  activeMode: 'draft',
  nurbsPreview: null,
  analysisResult: null,
  error: null,
  instancedPreviewActive: false,
  instancedSummary: null,
};

let assemblyState: AssemblyRuntimeState = {
  open: false,
  busy: false,
  presetId: 'voron-3level-mini',
  scene: null,
  selectedPathKey: null,
  lastStepExport: null,
  explode: createInitialAssemblyExplodeState(),
  error: null,
};

const autosaveStore = createAutosaveStore();
const calibrationStore = createShopCalibrationStore();
const fileIo = createLocalFileIoController();
const workerClient = new CadWorkerClient();
let viewport: CadViewport | null = null;
let sketchOverlay: SketchOverlayLayer | null = null;
let pendingLaunchFile: OpenedDocumentFile | null = null;

let calibrationState: CalibrationPanelState = {
  open: false,
  profile: calibrationStore.loadSync() ?? createDefaultShopCalibrationProfile(),
  error: null,
  statusMessage: null,
};

let leatherDfmState: LeatherDfmPanelState = {
  open: false,
  busy: false,
  error: null,
  result: null,
  lastExport: null,
  displayUnit: 'mm',
};

interface PersistedLeatherUiSnapshot {
  readonly belt?: LeatherPatternRequestParams | undefined;
  readonly dfm?: LeatherDfmEvalRequestParams | undefined;
}

let leatherStateRev = 0;
let lastAppliedLeatherSnapshotJson: string | null = null;
let currentLeatherSnapshot: PersistedLeatherUiSnapshot = {};

function setLeatherDfmState(
  updater: (prev: LeatherDfmPanelState) => LeatherDfmPanelState,
): void {
  leatherDfmState = updater(leatherDfmState);
  renderAll();
}

function openLeatherDfmPanel(): void {
  closeOtherRightDrawers('leather-dfm');
  setLeatherDfmState((prev) => ({ ...prev, open: true, error: null, displayUnit: state.displayUnit }));
}

function closeLeatherDfmPanel(): void {
  if (!leatherDfmState.open) return;
  viewport?.clearStitchLacePreview();
  setLeatherDfmState((prev) => ({ ...prev, open: false }));
}

function recordLeatherHistorySnapshot(patch: PersistedLeatherUiSnapshot): void {
  currentLeatherSnapshot = { ...currentLeatherSnapshot, ...patch };
  const json = JSON.stringify(currentLeatherSnapshot);
  if (json === lastAppliedLeatherSnapshotJson) return;
  lastAppliedLeatherSnapshotJson = json;
  leatherStateRev += 1;
  dispatchCommand({
    type: 'SET_PARAMETER',
    parameter: {
      name: '_sj_leather_state',
      expression: String(leatherStateRev),
      comment: json,
    },
  });
}

type RightDrawerId =
  | 'studio'
  | 'surface'
  | 'assembly'
  | 'machinery'
  | 'horology'
  | 'cam'
  | 'calibration'
  | 'leather-dfm'
  | 'offline-verifier';

let offlineVerifierState: OfflineVerifierPanelState = {
  open: false,
  busy: false,
  error: null,
  presets: [],
  selectedPresetId: 'elegoo-saturn-4-ultra',
  selectedFormat: 'stl',
  result: null,
  lastCoupon: null,
};

function setOfflineVerifierState(
  updater: (prev: OfflineVerifierPanelState) => OfflineVerifierPanelState,
): void {
  offlineVerifierState = updater(offlineVerifierState);
  renderAll();
}

function isWorkbenchInteractive(): boolean {
  return state.appStatus === 'ready' && state.sketchMode !== 'editing';
}

function toggleOfflineVerifierPanel(): void {
  if (!isWorkbenchInteractive()) return;
  if (offlineVerifierState.open) {
    setOfflineVerifierState((prev) => ({ ...prev, open: false }));
    return;
  }
  closeOtherRightDrawers('offline-verifier');
  setOfflineVerifierState((prev) => ({ ...prev, open: true, error: null }));
  if (offlineVerifierState.presets.length === 0) {
    void workerClient
      .evaluateMaterialCompensation({ includeVirtualMachines: true })
      .then((res) => {
        if (res.virtualMachines !== undefined) {
          setOfflineVerifierState((prev) => ({ ...prev, presets: res.virtualMachines! }));
        }
      })
      .catch(() => {});
  }
}

function closeOtherRightDrawers(except: RightDrawerId | null): void {
  if (except !== 'studio' && studioState.open) {
    studioState = { ...studioState, open: false };
  }
  if (except !== 'leather-dfm' && leatherDfmState.open) {
    leatherDfmState = { ...leatherDfmState, open: false };
  }
  if (except !== 'surface' && surfaceAnalysisState.open) {
    surfaceAnalysisState = { ...surfaceAnalysisState, open: false };
  }
  if (except !== 'assembly' && assemblyState.open) {
    assemblyState = { ...assemblyState, open: false };
  }
  if (except !== 'machinery' && machineryState.open) {
    if (machineryState.sheetMetalPreview !== null) {
      viewport?.clearAssemblyScene();
      void workerClient.clearSheetMetalPreview().catch(() => {});
    }
    machineryState = { ...machineryState, open: false, sheetMetalPreview: null };
  }
  if (except !== 'horology' && horologyState.open) {
    if (horologyState.partPreview !== null || horologyState.hg2Pair !== null) {
      viewport?.clearAssemblyScene();
      void workerClient.clearHorologyPreview().catch(() => {});
    }
    horologyState = { ...horologyState, open: false, partPreview: null, hg2Pair: null };
  }
  if (except !== 'cam' && camState.open) {
    if (camState.toolpath !== null || camState.sim !== null) {
      viewport?.clearCamOverlay();
      void workerClient.clearCamOverlay().catch(() => {});
    }
    camState = { ...camState, open: false, toolpath: null, sim: null, post: null, error: null };
  }
  if (except !== 'calibration' && calibrationState.open) {
    calibrationState = { ...calibrationState, open: false };
  }
  if (except !== 'offline-verifier' && offlineVerifierState.open) {
    offlineVerifierState = { ...offlineVerifierState, open: false };
  }
}

function setCalibrationState(
  updater: (prev: CalibrationPanelState) => CalibrationPanelState,
): void {
  calibrationState = updater(calibrationState);
  renderAll();
}

function toggleRightDrawerPanel(
  drawer: RightDrawerId,
  isOpen: boolean,
  onClose: () => void,
  onOpen: () => void,
): void {
  if (!isWorkbenchInteractive()) return;
  if (isOpen) {
    onClose();
    return;
  }
  closeOtherRightDrawers(drawer);
  onOpen();
}

function toggleCalibrationPanel(): void {
  toggleRightDrawerPanel(
    'calibration',
    calibrationState.open,
    () => setCalibrationState((prev) => ({ ...prev, open: false })),
    () => setCalibrationState((prev) => ({ ...prev, open: true, error: null })),
  );
}

function handleSelectTab(tab: RibbonTab): void {
  if (isWorkbenchInteractive()) {
    if (tab === 'leather') {
      if (
        !studioState.open ||
        (studioState.activeTab !== 'leather' && studioState.activeTab !== 'unroll')
      ) {
        closeOtherRightDrawers('studio');
        ensureStudioMetadataLoaded();
        studioState = { ...studioState, open: true, activeTab: 'leather' };
      }
    } else if (tab === 'assembly' && !assemblyState.open) {
      closeOtherRightDrawers('assembly');
      assemblyState = { ...assemblyState, open: true, error: null };
    } else if (tab === 'machinery' && !machineryState.open) {
      closeOtherRightDrawers('machinery');
      machineryState = { ...machineryState, open: true, error: null };
    } else if (tab === 'horology' && !horologyState.open) {
      closeOtherRightDrawers('horology');
      horologyState = { ...horologyState, open: true, error: null };
    } else if (tab === 'cam' && !camState.open) {
      closeOtherRightDrawers('cam');
      camState = { ...camState, open: true, error: null };
    }
  }
  setState((prev) => ({ ...prev, activeTab: tab }));
}

function setAssemblyState(
  updater: (prev: AssemblyRuntimeState) => AssemblyRuntimeState,
): void {
  assemblyState = updater(assemblyState);
  renderAll();
}

function toggleAssemblyPanel(): void {
  toggleRightDrawerPanel(
    'assembly',
    assemblyState.open,
    () => setAssemblyState((prev) => ({ ...prev, open: false })),
    () => setAssemblyState((prev) => ({ ...prev, open: true })),
  );
}

let horologyState: HorologyRuntimeState = {
  open: false,
  activeTab: 'gears',
  busy: false,
  error: null,
  partPreview: null,
  lastStepExport: null,
  fitsResult: null,
  hg2Pair: null,
  hg2MeshResult: null,
  lastHg2Handoff: null,
};

function setHorologyState(
  updater: (prev: HorologyRuntimeState) => HorologyRuntimeState,
): void {
  horologyState = updater(horologyState);
  renderAll();
}

function closeHorologyPanel(): void {
  if (horologyState.partPreview !== null || horologyState.hg2Pair !== null) {
    viewport?.clearAssemblyScene();
    void workerClient.clearHorologyPreview().catch(() => {});
  }
  setHorologyState((prev) => ({
    ...prev,
    open: false,
    partPreview: null,
    hg2Pair: null,
  }));
}

function toggleHorologyPanel(): void {
  toggleRightDrawerPanel(
    'horology',
    horologyState.open,
    closeHorologyPanel,
    () => setHorologyState((prev) => ({ ...prev, open: true, error: null })),
  );
}

let camState: CamRuntimeState = {
  open: false,
  activeTab: 'toolpaths',
  busy: false,
  error: null,
  toolpath: null,
  sim: null,
  showStockPreview: true,
  post: null,
};

function setCamState(updater: (prev: CamRuntimeState) => CamRuntimeState): void {
  camState = updater(camState);
  renderAll();
}

function closeCamPanel(): void {
  if (camState.toolpath !== null || camState.sim !== null) {
    viewport?.clearCamOverlay();
    void workerClient.clearCamOverlay().catch(() => {});
  }
  setCamState((prev) => ({
    ...prev,
    open: false,
    toolpath: null,
    sim: null,
    post: null,
    error: null,
  }));
}

function toggleCamPanel(): void {
  toggleRightDrawerPanel(
    'cam',
    camState.open,
    closeCamPanel,
    () => setCamState((prev) => ({ ...prev, open: true, error: null })),
  );
}

let machineryState: MachineryRuntimeState = {
  open: false,
  activeTab: 'mates-clash',
  busy: false,
  error: null,
  presetId: 'gearbox-subassembly',
  assemblyScene: null,
  mates: [],
  mateResult: null,
  interferenceResult: null,
  highlightedPathKey: null,
  sheetMetalPreview: null,
  lastSheetMetalExport: null,
  hlrPreview: null,
  lastHlrExport: null,
};

function setMachineryState(
  updater: (prev: MachineryRuntimeState) => MachineryRuntimeState,
): void {
  machineryState = updater(machineryState);
  renderAll();
}

function toggleMachineryPanel(): void {
  toggleRightDrawerPanel(
    'machinery',
    machineryState.open,
    () => setMachineryState((prev) => ({ ...prev, open: false })),
    () => setMachineryState((prev) => ({ ...prev, open: true })),
  );
}

function setSurfaceAnalysisState(
  updater: (prev: SurfaceAnalysisRuntimeState) => SurfaceAnalysisRuntimeState,
): void {
  surfaceAnalysisState = updater(surfaceAnalysisState);
  renderAll();
}

function toggleSurfaceAnalysisPanel(): void {
  toggleRightDrawerPanel(
    'surface',
    surfaceAnalysisState.open,
    () => setSurfaceAnalysisState((prev) => ({ ...prev, open: false })),
    () => setSurfaceAnalysisState((prev) => ({ ...prev, open: true })),
  );
}

function setStudioState(
  updater: (prev: StudioDrawerRuntimeState) => StudioDrawerRuntimeState,
): void {
  studioState = updater(studioState);
  renderAll();
}

function ensureStudioMetadataLoaded(): void {
  if (studioState.metadata !== null || state.appStatus !== 'ready') {
    return;
  }
  void workerClient
    .getStudioMetadata()
    .then((metadata) => {
      setStudioState((prev) => ({ ...prev, metadata }));
    })
    .catch((error: unknown) => {
      console.error('Failed to load studio metadata:', error);
    });
}

function openStudioDrawer(tab: StudioDrawerTab): void {
  if (!isWorkbenchInteractive()) return;
  closeOtherRightDrawers('studio');
  ensureStudioMetadataLoaded();
  studioState = { ...studioState, open: true, activeTab: tab };
  const targetTab: RibbonTab =
    tab === 'leather' || tab === 'unroll' ? 'leather' : tab === 'export2d' ? 'export' : 'inspect';
  setState((prev) => ({ ...prev, activeTab: targetTab }));
}

function closeStudioDrawer(): void {
  if (!studioState.open) {
    return;
  }
  setStudioState((prev) => ({ ...prev, open: false }));
}

function activePrecisionProfile(): PrecisionProfileId {
  return state.evaluation?.state.precisionProfile ?? 'machining';
}

function setState(updater: (prev: WorkbenchState) => WorkbenchState): void {
  state = updater(state);
  renderAll();
}

const sketchSession = new SketchSessionController(workerClient, (snapshot: SketchSessionSnapshot) => {
  state = {
    ...state,
    sketchSnapshot: snapshot.active ? snapshot : null,
  };
  sketchOverlay?.render(snapshot);
  ribbon.render(state);
  sketchAdvancedPopover.render(state);
});

function toggleDraftProfileFromViewport(profileId: SketchProfileId): void {
  if (state.leftPanel.kind !== 'property-manager') {
    return;
  }
  const draft = state.leftPanel.draft;
  if (draft.kind !== 'extrude' && draft.kind !== 'revolve') {
    return;
  }
  const sketches = listSketchFeatures(state.evaluation, state.leftPanel.featureId);
  const sketch = sketches.find((s) => s.id === draft.sketchFeatureId);
  const allIds = sketch?.profiles.map((p) => p.id) ?? [];

  let nextIds: SketchProfileId[];
  if (draft.profileIds.length === 0) {
    nextIds = [profileId];
  } else if (draft.profileIds.includes(profileId)) {
    nextIds = draft.profileIds.filter((id) => id !== profileId);
  } else {
    nextIds = [...draft.profileIds, profileId];
    if (allIds.length > 0 && nextIds.length === allIds.length) {
      nextIds = [];
    }
  }
  const nextDraft: FeatureDraft = { ...draft, profileIds: nextIds };
  updatePreviewForDraft(nextDraft, state.leftPanel.featureId);
  setState((prev) => ({
    ...prev,
    leftPanel:
      prev.leftPanel.kind === 'property-manager'
        ? { ...prev.leftPanel, draft: nextDraft, error: null }
        : prev.leftPanel,
  }));
}

function toggleDraftEdgeFromViewport(edge: EdgeDescriptor): void {
  if (state.leftPanel.kind !== 'property-manager') {
    return;
  }
  const draft = state.leftPanel.draft;
  let nextDraft: FeatureDraft | null = null;

  if (draft.kind === 'fillet' || draft.kind === 'chamfer') {
    const exists = draft.edges.some(
      (e) =>
        e.edgeIndex === edge.edgeIndex ||
        (e.topoTag !== undefined && edge.topoTag.length > 0 && e.topoTag === edge.topoTag),
    );
    const nextEdges = exists
      ? draft.edges.filter(
          (e) =>
            e.edgeIndex !== edge.edgeIndex &&
            !(e.topoTag !== undefined && edge.topoTag.length > 0 && e.topoTag === edge.topoTag),
        )
      : [...draft.edges, edgeDescriptorToSelector(edge)];
    nextDraft = { ...draft, edges: nextEdges };
  } else if (draft.kind === 'datumPlane' && draft.mode === 'normalToEdgeAtParam') {
    nextDraft = { ...draft, edge: edgeDescriptorToSelector(edge) };
  } else if (draft.kind === 'sweep' && draft.spineKind === 'solidEdges') {
    const exists = draft.spineEdges.some(
      (e) =>
        e.edgeIndex === edge.edgeIndex ||
        (e.topoTag !== undefined && edge.topoTag.length > 0 && e.topoTag === edge.topoTag),
    );
    const nextEdges = exists
      ? draft.spineEdges.filter(
          (e) =>
            e.edgeIndex !== edge.edgeIndex &&
            !(e.topoTag !== undefined && edge.topoTag.length > 0 && e.topoTag === edge.topoTag),
        )
      : [...draft.spineEdges, edgeDescriptorToSelector(edge)];
    nextDraft = { ...draft, spineEdges: nextEdges };
  }

  if (nextDraft === null) {
    return;
  }
  viewport?.setFaultyEdgeHighlights(null, []);
  updatePreviewForDraft(nextDraft, state.leftPanel.featureId);
  setState((prev) => ({
    ...prev,
    leftPanel:
      prev.leftPanel.kind === 'property-manager'
        ? { ...prev.leftPanel, draft: nextDraft, error: null, errorCode: null }
        : prev.leftPanel,
  }));
}

function toggleDraftFaceFromViewport(face: FaceDescriptor): void {
  if (state.leftPanel.kind !== 'property-manager') {
    return;
  }
  const draft = state.leftPanel.draft;
  let nextDraft: FeatureDraft | null = null;

  if (draft.kind === 'shell') {
    const exists = draft.facesToRemove.some(
      (f) =>
        f.faceIndex === face.faceIndex ||
        (f.topoTag !== undefined && face.topoTag.length > 0 && f.topoTag === face.topoTag),
    );
    const nextFaces = exists
      ? draft.facesToRemove.filter(
          (f) =>
            f.faceIndex !== face.faceIndex &&
            !(f.topoTag !== undefined && face.topoTag.length > 0 && f.topoTag === face.topoTag),
        )
      : [...draft.facesToRemove, faceDescriptorToSelector(face)];
    nextDraft = { ...draft, facesToRemove: nextFaces };
  } else if (draft.kind === 'draft' || draft.kind === 'directEdit') {
    const exists = draft.faces.some(
      (f) =>
        f.faceIndex === face.faceIndex ||
        (f.topoTag !== undefined && face.topoTag.length > 0 && f.topoTag === face.topoTag),
    );
    const nextFaces = exists
      ? draft.faces.filter(
          (f) =>
            f.faceIndex !== face.faceIndex &&
            !(f.topoTag !== undefined && face.topoTag.length > 0 && f.topoTag === face.topoTag),
        )
      : [...draft.faces, faceDescriptorToSelector(face)];
    nextDraft = { ...draft, faces: nextFaces };
  } else if (draft.kind === 'chamfer' && draft.pickingRefFace) {
    nextDraft = {
      ...draft,
      referenceFace: faceDescriptorToSelector(face),
      pickingRefFace: false,
    };
  } else if (draft.kind === 'datumPlane') {
    const selector = faceDescriptorToSelector(face);
    if (draft.mode === 'offsetFromPlane' && draft.basePlaneChoice === 'planarFace') {
      nextDraft = { ...draft, baseFace: selector, pickingFaceSlot: 'none' };
    } else if (draft.mode === 'midPlane') {
      const targetSlot =
        draft.pickingFaceSlot === 'planeB' ||
        (draft.pickingFaceSlot === 'none' &&
          draft.planeBChoice === 'planarFace' &&
          (draft.planeAChoice !== 'planarFace' || draft.planeAFace !== null))
          ? 'planeB'
          : draft.planeAChoice === 'planarFace'
            ? 'planeA'
            : 'none';
      if (targetSlot === 'planeA') {
        nextDraft = { ...draft, planeAFace: selector, pickingFaceSlot: 'none' };
      } else if (targetSlot === 'planeB') {
        nextDraft = { ...draft, planeBFace: selector, pickingFaceSlot: 'none' };
      }
    }
  } else if (draft.kind === 'datumAxis') {
    const selector = faceDescriptorToSelector(face);
    if (draft.mode === 'cylinderFaceAxis') {
      nextDraft = { ...draft, face: selector, pickingFaceSlot: 'none' };
    } else if (draft.mode === 'planeIntersection') {
      const targetSlot =
        draft.pickingFaceSlot === 'planeB' ||
        (draft.pickingFaceSlot === 'none' &&
          draft.planeBChoice === 'planarFace' &&
          (draft.planeAChoice !== 'planarFace' || draft.planeAFace !== null))
          ? 'planeB'
          : draft.planeAChoice === 'planarFace'
            ? 'planeA'
            : 'none';
      if (targetSlot === 'planeA') {
        nextDraft = { ...draft, planeAFace: selector, pickingFaceSlot: 'none' };
      } else if (targetSlot === 'planeB') {
        nextDraft = { ...draft, planeBFace: selector, pickingFaceSlot: 'none' };
      }
    }
  } else if (draft.kind === 'mirror' && draft.planeChoice === 'planarFace') {
    nextDraft = { ...draft, planeFace: faceDescriptorToSelector(face) };
  } else if (
    draft.kind === 'extrude' &&
    (draft.extentKind === 'upToFace' || draft.extentKind === 'offsetFromFace')
  ) {
    nextDraft = { ...draft, extentFace: faceDescriptorToSelector(face) };
  } else if (draft.kind === 'sketch3d' && draft.entityKind === 'curveOnSurface3d') {
    nextDraft = { ...draft, face: faceDescriptorToSelector(face), pickingFace: false };
  }

  if (nextDraft === null) {
    return;
  }

  viewport?.setFaultyEdgeHighlights(null, []);
  updatePreviewForDraft(nextDraft, state.leftPanel.featureId);
  setState((prev) => ({
    ...prev,
    leftPanel:
      prev.leftPanel.kind === 'property-manager'
        ? { ...prev.leftPanel, draft: nextDraft, error: null, errorCode: null }
        : prev.leftPanel,
  }));
}

function updatePreviewForDraft(
  draft: FeatureDraft | null,
  editingFeatureId: FeatureId | null = null,
): void {
  if (viewport === null) {
    return;
  }
  if (draft === null) {
    viewport.setPreviewPrimitive(null);
    viewport.setProfilePickConfig(null);
    viewport.setTopologyPickMode(null);
    viewport.setFaultyEdgeHighlights(null, []);
    return;
  }
  if (draft.kind === 'extrude' || draft.kind === 'revolve') {
    viewport.setProfilePickConfig(
      draft.sketchFeatureId.length > 0
        ? {
            sketchFeatureId: draft.sketchFeatureId,
            selectedProfileIds: new Set(draft.profileIds),
            onToggleProfile: (profileId) => toggleDraftProfileFromViewport(profileId),
          }
        : null,
    );
  } else {
    viewport.setProfilePickConfig(null);
  }

  let topoConfig: TopologyPickConfig | null = null;
  if (
    draft.kind === 'extrude' &&
    (draft.extentKind === 'upToFace' || draft.extentKind === 'offsetFromFace')
  ) {
    const faceBodyId = draft.extentFaceSourceFeatureId ?? draft.targetFeatureIds[0] ?? '';
    if (faceBodyId.length > 0) {
      topoConfig = {
        kind: 'face',
        targetFeatureId: faceBodyId,
        multiSelect: false,
        selectedFaceIndices: new Set(
          draft.extentFace !== null && draft.extentFace !== undefined
            ? [draft.extentFace.faceIndex]
            : [],
        ),
        resolveFaces: (featureId) => workerClient.inspectFaces(featureId),
        onToggleFace: (face) => toggleDraftFaceFromViewport(face),
      };
    }
  } else if (draft.kind === 'fillet' && draft.targetFeatureId.length > 0) {
    topoConfig = {
      kind: 'edge',
      targetFeatureId: draft.targetFeatureId,
      selectedEdgeIndices: new Set(draft.edges.map((e) => e.edgeIndex)),
      resolveEdges: (featureId) => workerClient.inspectEdges(featureId),
      onToggleEdge: (edge) => toggleDraftEdgeFromViewport(edge),
    };
  } else if (draft.kind === 'chamfer' && draft.targetFeatureId.length > 0) {
    if (draft.pickingRefFace) {
      topoConfig = {
        kind: 'face',
        targetFeatureId: draft.targetFeatureId,
        multiSelect: false,
        selectedFaceIndices: new Set(
          draft.referenceFace !== null ? [draft.referenceFace.faceIndex] : [],
        ),
        resolveFaces: (featureId) => workerClient.inspectFaces(featureId),
        onToggleFace: (face) => toggleDraftFaceFromViewport(face),
      };
    } else {
      topoConfig = {
        kind: 'edge',
        targetFeatureId: draft.targetFeatureId,
        selectedEdgeIndices: new Set(draft.edges.map((e) => e.edgeIndex)),
        resolveEdges: (featureId) => workerClient.inspectEdges(featureId),
        onToggleEdge: (edge) => toggleDraftEdgeFromViewport(edge),
      };
    }
  } else if (draft.kind === 'shell' && draft.targetFeatureId.length > 0) {
    topoConfig = {
      kind: 'face',
      targetFeatureId: draft.targetFeatureId,
      multiSelect: true,
      selectedFaceIndices: new Set(draft.facesToRemove.map((f) => f.faceIndex)),
      resolveFaces: (featureId) => workerClient.inspectFaces(featureId),
      onToggleFace: (face) => toggleDraftFaceFromViewport(face),
    };
  } else if ((draft.kind === 'draft' || draft.kind === 'directEdit') && draft.targetFeatureId.length > 0) {
    topoConfig = {
      kind: 'face',
      targetFeatureId: draft.targetFeatureId,
      multiSelect: true,
      selectedFaceIndices: new Set(draft.faces.map((f) => f.faceIndex)),
      resolveFaces: (featureId) => workerClient.inspectFaces(featureId),
      onToggleFace: (face) => toggleDraftFaceFromViewport(face),
    };
  } else if (draft.kind === 'datumPlane') {
    if (draft.mode === 'normalToEdgeAtParam' && draft.edgeSourceFeatureId.length > 0) {
      topoConfig = {
        kind: 'edge',
        targetFeatureId: draft.edgeSourceFeatureId,
        selectedEdgeIndices: new Set(draft.edge !== null ? [draft.edge.edgeIndex] : []),
        resolveEdges: (featureId) => workerClient.inspectEdges(featureId),
        onToggleEdge: (edge) => toggleDraftEdgeFromViewport(edge),
      };
    } else if (
      draft.mode === 'offsetFromPlane' &&
      draft.basePlaneChoice === 'planarFace' &&
      draft.baseFaceSourceFeatureId.length > 0
    ) {
      topoConfig = {
        kind: 'face',
        targetFeatureId: draft.baseFaceSourceFeatureId,
        multiSelect: false,
        selectedFaceIndices: new Set(draft.baseFace !== null ? [draft.baseFace.faceIndex] : []),
        resolveFaces: (featureId) => workerClient.inspectFaces(featureId),
        onToggleFace: (face) => toggleDraftFaceFromViewport(face),
      };
    } else if (draft.mode === 'midPlane') {
      const useB =
        draft.pickingFaceSlot === 'planeB' ||
        (draft.pickingFaceSlot === 'none' &&
          draft.planeBChoice === 'planarFace' &&
          (draft.planeAChoice !== 'planarFace' || draft.planeAFace !== null));
      if (useB && draft.planeBChoice === 'planarFace' && draft.planeBFaceSourceFeatureId.length > 0) {
        topoConfig = {
          kind: 'face',
          targetFeatureId: draft.planeBFaceSourceFeatureId,
          multiSelect: false,
          selectedFaceIndices: new Set(
            draft.planeBFace !== null ? [draft.planeBFace.faceIndex] : [],
          ),
          resolveFaces: (featureId) => workerClient.inspectFaces(featureId),
          onToggleFace: (face) => toggleDraftFaceFromViewport(face),
        };
      } else if (
        draft.planeAChoice === 'planarFace' &&
        draft.planeAFaceSourceFeatureId.length > 0
      ) {
        topoConfig = {
          kind: 'face',
          targetFeatureId: draft.planeAFaceSourceFeatureId,
          multiSelect: false,
          selectedFaceIndices: new Set(
            draft.planeAFace !== null ? [draft.planeAFace.faceIndex] : [],
          ),
          resolveFaces: (featureId) => workerClient.inspectFaces(featureId),
          onToggleFace: (face) => toggleDraftFaceFromViewport(face),
        };
      }
    }
  } else if (draft.kind === 'datumAxis') {
    if (draft.mode === 'cylinderFaceAxis' && draft.faceSourceFeatureId.length > 0) {
      topoConfig = {
        kind: 'face',
        targetFeatureId: draft.faceSourceFeatureId,
        multiSelect: false,
        selectedFaceIndices: new Set(draft.face !== null ? [draft.face.faceIndex] : []),
        resolveFaces: (featureId) => workerClient.inspectFaces(featureId),
        onToggleFace: (face) => toggleDraftFaceFromViewport(face),
      };
    } else if (draft.mode === 'planeIntersection') {
      const useB =
        draft.pickingFaceSlot === 'planeB' ||
        (draft.pickingFaceSlot === 'none' &&
          draft.planeBChoice === 'planarFace' &&
          (draft.planeAChoice !== 'planarFace' || draft.planeAFace !== null));
      if (useB && draft.planeBChoice === 'planarFace' && draft.planeBFaceSourceFeatureId.length > 0) {
        topoConfig = {
          kind: 'face',
          targetFeatureId: draft.planeBFaceSourceFeatureId,
          multiSelect: false,
          selectedFaceIndices: new Set(
            draft.planeBFace !== null ? [draft.planeBFace.faceIndex] : [],
          ),
          resolveFaces: (featureId) => workerClient.inspectFaces(featureId),
          onToggleFace: (face) => toggleDraftFaceFromViewport(face),
        };
      } else if (
        draft.planeAChoice === 'planarFace' &&
        draft.planeAFaceSourceFeatureId.length > 0
      ) {
        topoConfig = {
          kind: 'face',
          targetFeatureId: draft.planeAFaceSourceFeatureId,
          multiSelect: false,
          selectedFaceIndices: new Set(
            draft.planeAFace !== null ? [draft.planeAFace.faceIndex] : [],
          ),
          resolveFaces: (featureId) => workerClient.inspectFaces(featureId),
          onToggleFace: (face) => toggleDraftFaceFromViewport(face),
        };
      }
    }
  } else if (
    draft.kind === 'mirror' &&
    draft.planeChoice === 'planarFace' &&
    draft.planeFaceSourceFeatureId.length > 0
  ) {
    topoConfig = {
      kind: 'face',
      targetFeatureId: draft.planeFaceSourceFeatureId,
      multiSelect: false,
      selectedFaceIndices: new Set(draft.planeFace !== null ? [draft.planeFace.faceIndex] : []),
      resolveFaces: (featureId) => workerClient.inspectFaces(featureId),
      onToggleFace: (face) => toggleDraftFaceFromViewport(face),
    };
  } else if (
    draft.kind === 'sweep' &&
    draft.spineKind === 'solidEdges' &&
    draft.spineSourceFeatureId.length > 0
  ) {
    topoConfig = {
      kind: 'edge',
      targetFeatureId: draft.spineSourceFeatureId,
      selectedEdgeIndices: new Set(draft.spineEdges.map((e) => e.edgeIndex)),
      resolveEdges: (featureId) => workerClient.inspectEdges(featureId),
      onToggleEdge: (edge) => toggleDraftEdgeFromViewport(edge),
    };
  } else if (
    draft.kind === 'sketch3d' &&
    draft.entityKind === 'curveOnSurface3d' &&
    draft.targetFeatureId.length > 0 &&
    (draft.pickingFace || draft.face === null)
  ) {
    topoConfig = {
      kind: 'face',
      targetFeatureId: draft.targetFeatureId,
      multiSelect: false,
      selectedFaceIndices: new Set(draft.face !== null ? [draft.face.faceIndex] : []),
      resolveFaces: (featureId) => workerClient.inspectFaces(featureId),
      onToggleFace: (face) => toggleDraftFaceFromViewport(face),
    };
  }
  viewport.setTopologyPickMode(topoConfig);

  const result = validateDraft(draft, state.evaluation, state.displayUnit, editingFeatureId);
  viewport.setPreviewPrimitive(result.ok ? result.preview : null);
}

function closePropertyManager(): void {
  updatePreviewForDraft(null);
  setState((prev) => ({
    ...prev,
    leftPanel: { kind: 'tree' },
  }));
}

function openCreatePropertyManager(kind: PrimitiveKind): void {
  if (state.appStatus !== 'ready' || state.busy || state.sketchMode !== 'inactive') {
    return;
  }
  const draft = computeDefaultDraft(kind, state.evaluation);
  const sessionKey = `create-${kind}-${String(pmSessionCounter++)}`;
  updatePreviewForDraft(draft, null);
  setState((prev) => ({
    ...prev,
    leftPanel: {
      kind: 'property-manager',
      mode: 'create',
      sessionKey,
      featureId: null,
      draft,
      error: null,
    },
  }));
}

function openCreateExtrudePropertyManager(): void {
  if (state.appStatus !== 'ready' || state.busy || state.sketchMode !== 'inactive') {
    return;
  }
  const draft = computeDefaultExtrudeDraft(
    state.evaluation,
    state.selectedFeatureId,
    state.displayUnit,
  );
  const sessionKey = `create-extrude-${String(pmSessionCounter++)}`;
  updatePreviewForDraft(draft, null);
  setState((prev) => ({
    ...prev,
    activeTab: 'solid',
    leftPanel: {
      kind: 'property-manager',
      mode: 'create',
      sessionKey,
      featureId: null,
      draft,
      error: null,
    },
  }));
}

function openCreateDressingPropertyManager(
  kind: 'fillet' | 'chamfer' | 'shell' | 'boolean',
): void {
  if (state.appStatus !== 'ready' || state.busy || state.sketchMode !== 'inactive') {
    return;
  }
  let draft: FeatureDraft;
  switch (kind) {
    case 'fillet':
      draft = computeDefaultFilletDraft(
        state.evaluation,
        state.selectedFeatureId,
        state.displayUnit,
      );
      break;
    case 'chamfer':
      draft = computeDefaultChamferDraft(
        state.evaluation,
        state.selectedFeatureId,
        state.displayUnit,
      );
      break;
    case 'shell':
      draft = computeDefaultShellDraft(
        state.evaluation,
        state.selectedFeatureId,
        state.displayUnit,
      );
      break;
    case 'boolean':
      draft = computeDefaultBooleanDraft(state.evaluation, state.selectedFeatureId);
      break;
  }
  const sessionKey = `create-${kind}-${String(pmSessionCounter++)}`;
  viewport?.setFaultyEdgeHighlights(null, []);
  updatePreviewForDraft(draft, null);
  setState((prev) => ({
    ...prev,
    activeTab: 'solid',
    leftPanel: {
      kind: 'property-manager',
      mode: 'create',
      sessionKey,
      featureId: null,
      draft,
      error: null,
      errorCode: null,
    },
  }));
}

function openCreateConstructPropertyManager(kind: ConstructFeatureKind): void {
  if (state.appStatus !== 'ready' || state.busy || state.sketchMode !== 'inactive') {
    return;
  }
  let draft: FeatureDraft;
  switch (kind) {
    case 'datumPlane':
      draft = computeDefaultDatumPlaneDraft(
        state.evaluation,
        state.selectedFeatureId,
        state.displayUnit,
      );
      break;
    case 'datumAxis':
      draft = computeDefaultDatumAxisDraft(
        state.evaluation,
        state.selectedFeatureId,
        state.displayUnit,
      );
      break;
    case 'mirror':
      draft = computeDefaultMirrorDraft(state.evaluation, state.selectedFeatureId);
      break;
    case 'linearPattern':
      draft = computeDefaultLinearPatternDraft(
        state.evaluation,
        state.selectedFeatureId,
        state.displayUnit,
      );
      break;
    case 'circularPattern':
      draft = computeDefaultCircularPatternDraft(
        state.evaluation,
        state.selectedFeatureId,
        state.displayUnit,
      );
      break;
    case 'loft':
      draft = computeDefaultLoftDraft(state.evaluation, state.selectedFeatureId);
      break;
    case 'sweep':
      draft = computeDefaultSweepDraft(state.evaluation, state.selectedFeatureId);
      break;
    case 'sketch3d':
      draft = computeDefaultSketch3DDraft(
        state.evaluation,
        state.selectedFeatureId,
        state.displayUnit,
      );
      break;
  }
  const sessionKey = `create-${kind}-${String(pmSessionCounter++)}`;
  viewport?.setFaultyEdgeHighlights(null, []);
  updatePreviewForDraft(draft, null);
  setState((prev) => ({
    ...prev,
    activeTab: kind === 'sketch3d' ? 'sketch' : 'solid',
    leftPanel: {
      kind: 'property-manager',
      mode: 'create',
      sessionKey,
      featureId: null,
      draft,
      error: null,
      errorCode: null,
    },
  }));
}

function openCreateM34cPropertyManager(kind: M34cFeatureKind): void {
  if (state.appStatus !== 'ready' || state.busy || state.sketchMode !== 'inactive') {
    return;
  }
  let draft: FeatureDraft;
  switch (kind) {
    case 'hole':
      draft = computeDefaultHoleDraft(state.evaluation, state.selectedFeatureId, state.displayUnit);
      break;
    case 'draft':
      draft = computeDefaultDraftFeatureDraft(state.evaluation, state.selectedFeatureId);
      break;
    case 'rib':
      draft = computeDefaultRibDraft(state.evaluation, state.selectedFeatureId, state.displayUnit);
      break;
    case 'splitBody':
      draft = computeDefaultSplitBodyDraft(state.evaluation, state.selectedFeatureId, state.displayUnit);
      break;
    case 'scaleBody':
      draft = computeDefaultScaleBodyDraft(state.evaluation, state.selectedFeatureId, state.displayUnit);
      break;
    case 'moveCopyBody':
      draft = computeDefaultMoveCopyBodyDraft(
        state.evaluation,
        state.selectedFeatureId,
        state.displayUnit,
      );
      break;
    case 'mold_compensation':
      draft = computeDefaultMoldCompensationDraft(state.evaluation, state.selectedFeatureId);
      break;
    case 'directEdit':
      draft = computeDefaultDirectEditDraft(state.evaluation, state.selectedFeatureId, state.displayUnit);
      break;
  }
  const sessionKey = `create-${kind}-${String(pmSessionCounter++)}`;
  viewport?.setFaultyEdgeHighlights(null, []);
  updatePreviewForDraft(draft, null);
  setState((prev) => ({
    ...prev,
    activeTab: 'solid',
    leftPanel: {
      kind: 'property-manager',
      mode: 'create',
      sessionKey,
      featureId: null,
      draft,
      error: null,
      errorCode: null,
    },
  }));
}

function openCreateRevolvePropertyManager(): void {
  if (state.appStatus !== 'ready' || state.busy || state.sketchMode !== 'inactive') {
    return;
  }
  const draft = computeDefaultRevolveDraft(state.evaluation, state.selectedFeatureId);
  const sessionKey = `create-revolve-${String(pmSessionCounter++)}`;
  updatePreviewForDraft(draft, null);
  setState((prev) => ({
    ...prev,
    activeTab: 'solid',
    leftPanel: {
      kind: 'property-manager',
      mode: 'create',
      sessionKey,
      featureId: null,
      draft,
      error: null,
    },
  }));
}

function computeSketchBounds2D(
  entities: readonly {
    readonly id?: string;
    readonly kind: string;
    readonly x?: number;
    readonly y?: number;
    readonly centerPointId?: string;
    readonly radius?: number;
    readonly majorRadius?: number;
    readonly minorRadius?: number;
  }[],
): SketchBounds2D | null {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let found = false;

  const include = (x: number, y: number): void => {
    found = true;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  };

  const points = new Map<string, readonly [number, number]>();
  for (const e of entities) {
    if (e.kind === 'point' && e.x !== undefined && e.y !== undefined) {
      include(e.x, e.y);
      if (e.id !== undefined) {
        points.set(e.id, [e.x, e.y]);
      }
    }
  }
  for (const e of entities) {
    if (
      (e.kind === 'circle' || e.kind === 'arc') &&
      e.centerPointId !== undefined &&
      e.radius !== undefined &&
      e.radius > 0
    ) {
      const ctr = points.get(e.centerPointId);
      if (ctr !== undefined) {
        include(ctr[0] - e.radius, ctr[1] - e.radius);
        include(ctr[0] + e.radius, ctr[1] + e.radius);
      }
    } else if (
      e.kind === 'ellipse' &&
      e.centerPointId !== undefined &&
      e.majorRadius !== undefined &&
      e.minorRadius !== undefined
    ) {
      const ctr = points.get(e.centerPointId);
      const r = Math.max(e.majorRadius, e.minorRadius);
      if (ctr !== undefined && r > 0) {
        include(ctr[0] - r, ctr[1] - r);
        include(ctr[0] + r, ctr[1] + r);
      }
    }
  }
  return found ? { minX, maxX, minY, maxY } : null;
}

function beginSketchOnPlane(planeRef: SketchPlaneRef, frame: SketchPlaneFrame): void {
  if (viewport === null) {
    return;
  }
  const profile = activePrecisionProfile();
  viewport.enterSketchView(frame, profile, null);
  state = {
    ...state,
    activeTab: 'sketch',
    sketchMode: 'editing',
    leftPanel: { kind: 'tree' },
  };
  sketchSession.startNewSketch(planeRef, frame, profile, state.displayUnit);
  renderAll();
}

function startNewSketchFlow(): void {
  if (state.appStatus !== 'ready' || state.busy || state.sketchMode !== 'inactive' || viewport === null) {
    return;
  }
  updatePreviewForDraft(null);
  setState((prev) => ({
    ...prev,
    activeTab: 'sketch',
    sketchMode: 'picking-plane',
    planePickHint: 'Select a planar face, Datum Plane, or Origin plane',
    leftPanel: { kind: 'tree' },
  }));

  viewport.setPlanePickMode(true, {
    resolvePlanarFaces: (featureId: FeatureId) => workerClient.inspectPlanarFaces(featureId),
    onPickPlane: (planeRef: SketchPlaneRef, frame: SketchPlaneFrame) => {
      beginSketchOnPlane(planeRef, frame);
    },
    onHoverChange: (hover) => {
      if (state.sketchMode !== 'picking-plane') {
        return;
      }
      planePickTextEl.textContent = hover.label;
      planePickBanner.dataset['hoverKind'] = hover.kind;
    },
  });
}

function pickOriginPlaneFromTree(plane: OriginPlaneId): void {
  if (state.sketchMode !== 'picking-plane') {
    return;
  }
  const kernelPlane = mapViewportOriginPlaneToKernel(plane);
  const planeRef: SketchPlaneRef = { kind: 'origin', plane: kernelPlane };
  const frame = resolveOriginPlaneFrame0(kernelPlane);
  beginSketchOnPlane(planeRef, frame);
}

function pickDatumPlaneFromTree(featureId: FeatureId): void {
  if (state.sketchMode !== 'picking-plane' || state.evaluation === null) {
    return;
  }
  const feature = state.evaluation.features.find((f) => f.id === featureId);
  if (
    feature === undefined ||
    feature.kind !== 'datumPlane' ||
    feature.suppressed ||
    feature.suppressedByDependency ||
    feature.rolledBack ||
    feature.frame === null
  ) {
    return;
  }
  beginSketchOnPlane({ kind: 'datumPlane', datumFeatureId: feature.id }, feature.frame);
}

async function handleFinishSketch(): Promise<void> {
  if (state.sketchMode !== 'editing' || state.busy || viewport === null) {
    return;
  }
  const editingFeatureId = sketchSession.getSnapshot().editingFeatureId;
  const sketchData = await sketchSession.getFinalSketchData();
  sketchSession.closeSession();
  viewport.setEditingSketchFeatureId(null);
  viewport.exitSketchView();

  setState((prev) => ({
    ...prev,
    sketchMode: 'inactive',
    sketchSnapshot: null,
  }));

  if (sketchData === null) {
    return;
  }

  if (editingFeatureId === null) {
    dispatchCommand({
      type: 'ADD_FEATURE',
      feature: {
        kind: 'sketch',
        params: sketchData,
      },
    });
  } else {
    dispatchCommand({
      type: 'UPDATE_FEATURE',
      featureId: editingFeatureId,
      patch: {
        kind: 'sketch',
        params: sketchData,
      },
    });
  }
}

function handleCancelSketch(): void {
  if (state.sketchMode === 'inactive' || viewport === null) {
    return;
  }
  if (state.sketchMode === 'picking-plane') {
    viewport.setPlanePickMode(false, null);
    setState((prev) => ({
      ...prev,
      sketchMode: 'inactive',
    }));
    return;
  }
  sketchSession.closeSession();
  viewport.setEditingSketchFeatureId(null);
  viewport.exitSketchView();
  setState((prev) => ({
    ...prev,
    sketchMode: 'inactive',
    sketchSnapshot: null,
  }));
}

function openEditPropertyManager(featureId: FeatureId): void {
  if (state.appStatus !== 'ready' || state.busy || state.evaluation === null || state.sketchMode !== 'inactive') {
    return;
  }
  const feature = state.evaluation.features.find((f) => f.id === featureId);
  if (
    feature === undefined ||
    feature.suppressed ||
    feature.suppressedByDependency ||
    feature.rolledBack
  ) {
    return;
  }
  if (feature.kind === 'sketch') {
    if (viewport === null || feature.frame === null || feature.solveResult === null) {
      return;
    }
    const profile = activePrecisionProfile();
    const bounds = computeSketchBounds2D(feature.solveResult.entities);
    viewport.setEditingSketchFeatureId(feature.id);
    viewport.enterSketchView(feature.frame, profile, bounds);
    state = {
      ...state,
      selectedFeatureId: feature.id,
      activeTab: 'sketch',
      sketchMode: 'editing',
      leftPanel: { kind: 'tree' },
    };
    sketchSession.startEditSketch(
      feature.id,
      feature.params,
      feature.frame,
      feature.solveResult,
      feature.profiles,
      profile,
      state.displayUnit,
    );
    renderAll();
    return;
  }
  const draft = createDraftFromFeature(feature, state.displayUnit);
  if (draft === null) {
    return;
  }
  const sessionKey = `edit-${feature.id}-${String(pmSessionCounter++)}`;
  viewport?.setFaultyEdgeHighlights(null, []);
  updatePreviewForDraft(draft, feature.id);
  setState((prev) => ({
    ...prev,
    selectedFeatureId: feature.id,
    leftPanel: {
      kind: 'property-manager',
      mode: 'edit',
      sessionKey,
      featureId: feature.id,
      draft,
      error: null,
      errorCode: null,
    },
  }));
  viewport?.setSelectedFeature(feature.id);
}

interface ApplyEvaluationOptions {
  readonly persist?: boolean | undefined;
  readonly autosaveState?: AutosaveState | undefined;
  readonly clearAlert?: boolean | undefined;
}

function applyEvaluation(
  evaluation: DocumentEvaluation,
  options: ApplyEvaluationOptions = {},
): void {
  const nextSelected = reconcileSelectedFeature(evaluation, state.selectedFeatureId);
  const webglStatus =
    viewport !== null
      ? viewport.setEvaluation(evaluation, nextSelected)
      : { ok: true, errorCode: 0, contextLost: false };

  if (!webglStatus.ok) {
    setState((prev) => ({
      ...prev,
      appStatus: 'error',
      busy: false,
      evaluation,
      selectedFeatureId: nextSelected,
      webglStatus,
    }));
    throw new Error(
      `WebGL error detected after render: code=${String(webglStatus.errorCode)}, contextLost=${String(webglStatus.contextLost)}`,
    );
  }

  sketchSession.setPrecisionAndUnit(evaluation.state.precisionProfile, state.displayUnit);

  const leatherParam = evaluation.state.parameters?.find((p) => p.name === '_sj_leather_state');
  const nextLeatherJson = leatherParam?.comment ?? null;
  if (nextLeatherJson !== lastAppliedLeatherSnapshotJson) {
    lastAppliedLeatherSnapshotJson = nextLeatherJson;
    if (nextLeatherJson === null) {
      currentLeatherSnapshot = {};
      viewport?.clearStitchLacePreview();
      if (studioState.leatherPattern?.kind === 'belt') {
        viewport?.clearAssemblyScene();
        studioState = { ...studioState, leatherPattern: null };
      }
      if (leatherDfmState.result !== null) {
        leatherDfmState = { ...leatherDfmState, result: null, lastExport: null };
      }
    } else {
      try {
        const snap = JSON.parse(nextLeatherJson) as PersistedLeatherUiSnapshot;
        const prevSnap = currentLeatherSnapshot;
        currentLeatherSnapshot = snap;
        if (snap.belt !== undefined && JSON.stringify(snap.belt) !== JSON.stringify(prevSnap.belt)) {
          studioDrawer.syncBeltControls(snap.belt);
          runBuildLeatherPattern(snap.belt, false);
        }
        if (snap.dfm !== undefined && JSON.stringify(snap.dfm) !== JSON.stringify(prevSnap.dfm)) {
          leatherDfmPanel.syncParams(snap.dfm);
          runEvaluateLeatherDfm(snap.dfm, false);
        }
      } catch {
        // Ignore malformed comment payloads cleanly
      }
    }
  }

  const workerExtras = workerClient.getLastEvaluationExtras();
  studioState = {
    ...studioState,
    ...(workerExtras.evaluatedParameters !== undefined
      ? { evaluatedParameters: workerExtras.evaluatedParameters }
      : {}),
    ...(workerExtras.parameterTableError !== undefined
      ? { parameterTableError: workerExtras.parameterTableError }
      : {}),
    ...(workerExtras.reorderRangesByFeature !== undefined
      ? { reorderRangesByFeature: workerExtras.reorderRangesByFeature }
      : {}),
  };

  let nextAutosaveState: AutosaveState = options.autosaveState ?? state.autosaveState;
  if (options.persist === true) {
    try {
      const json = workerExtras.serializedDocumentJson;
      if (json !== undefined && json.length > 0) {
        // Synchronous localStorage shadow writes before setState flips status-badge/autosave-status.
        void autosaveStore.saveSyncAndAsync(json);
        nextAutosaveState = options.autosaveState ?? 'saved';
      } else {
        nextAutosaveState = 'error';
      }
    } catch {
      nextAutosaveState = 'error';
    }
  }

  setState((prev) => ({
    ...prev,
    appStatus: 'ready',
    busy: false,
    autosaveState: nextAutosaveState,
    documentAlert: options.clearAlert === true ? null : prev.documentAlert,
    evaluation,
    selectedFeatureId: nextSelected,
    webglStatus,
  }));

  if (!hasMarkedInitialReadyFrame) {
    hasMarkedInitialReadyFrame = true;
    window.requestAnimationFrame(() => {
      if (isPerfModeEnabled()) {
        recordPerfMark('sjcad:ready-frame');
      }
      ensureHoverHelpMounted();
    });
  }
}

async function runWorkerEvaluation(
  operation: () => Promise<DocumentEvaluation>,
  closePmOnSuccess = false,
): Promise<void> {
  if (state.busy) {
    return;
  }
  const prevAutosaveState = state.autosaveState;
  setState((prev) => ({ ...prev, busy: true, autosaveState: 'saving' }));
  try {
    const evaluation = await operation();
    if (closePmOnSuccess) {
      updatePreviewForDraft(null);
      state = { ...state, leftPanel: { kind: 'tree' } };
    }
    applyEvaluation(evaluation, { persist: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    const topologyError = error instanceof CadWorkerError ? error.topologyError : undefined;
    const parameterError = error instanceof CadWorkerError ? error.parameterError : undefined;
    const timelineReorderError =
      error instanceof CadWorkerError ? error.timelineReorderError : undefined;
    const errorCode: TopologyErrorCode | null = topologyError?.code ?? null;

    if (parameterError !== undefined) {
      const cycleSuffix =
        parameterError.cyclePath !== undefined && parameterError.cyclePath.length > 0
          ? ` [cycle: ${parameterError.cyclePath.join(' -> ')}]`
          : '';
      const diagMessage = `${message}${cycleSuffix}`;
      studioState = {
        ...studioState,
        paramsAlert: { code: parameterError.code, message: diagMessage },
      };
      setState((prev) => ({
        ...prev,
        busy: false,
        autosaveState: prevAutosaveState,
      }));
      return;
    }

    if (timelineReorderError !== undefined) {
      const hasBlockingText = message.includes('blocked by:');
      const blockingSuffix =
        !hasBlockingText &&
        timelineReorderError.blockingFeatureIds !== undefined &&
        timelineReorderError.blockingFeatureIds.length > 0
          ? ` (blocked by: ${timelineReorderError.blockingFeatureIds.join(', ')})`
          : '';
      const diagMessage = `${message}${blockingSuffix}`;
      studioState = {
        ...studioState,
        paramsAlert: { code: timelineReorderError.code, message: diagMessage },
      };
      setState((prev) => ({
        ...prev,
        busy: false,
        autosaveState: prevAutosaveState,
        documentAlert: { code: timelineReorderError.code, message: diagMessage },
      }));
      return;
    }

    if (state.leftPanel.kind === 'property-manager') {
      const draft = state.leftPanel.draft;
      if (draft.kind === 'fillet' || draft.kind === 'chamfer') {
        const faultyIndices =
          topologyError?.faultyEdgeIndices !== undefined &&
          topologyError.faultyEdgeIndices.length > 0
            ? topologyError.faultyEdgeIndices
            : errorCode === 'FAULTY_EDGES' || errorCode === 'INVALID_SOLID_OPERATION'
              ? draft.edges.map((e) => e.edgeIndex)
              : [];
        if (faultyIndices.length > 0 && draft.targetFeatureId.length > 0) {
          viewport?.setFaultyEdgeHighlights(draft.targetFeatureId, faultyIndices, (featureId) =>
            workerClient.inspectEdges(featureId),
          );
        }
      }
      setState((prev) => ({
        ...prev,
        busy: false,
        autosaveState: prevAutosaveState,
        leftPanel:
          prev.leftPanel.kind === 'property-manager'
            ? { ...prev.leftPanel, error: message, errorCode }
            : prev.leftPanel,
      }));
    } else {
      setState((prev) => ({
        ...prev,
        busy: false,
        autosaveState: prevAutosaveState,
      }));
      console.error(error);
    }
  }
}

function dispatchCommand(command: DocumentCommand, closePmOnSuccess = false): void {
  if (
    command.type === 'SET_PARAMETER' ||
    command.type === 'DELETE_PARAMETER' ||
    command.type === 'SET_FEATURE_PARAMETER_BINDING' ||
    command.type === 'CLEAR_FEATURE_PARAMETER_BINDING' ||
    command.type === 'REORDER_FEATURE' ||
    command.type === 'SET_ACTIVE_CONFIGURATION' ||
    command.type === 'UPSERT_CONFIGURATION' ||
    command.type === 'DELETE_CONFIGURATION' ||
    command.type === 'IMPORT_CONFIGURATION_TABLE'
  ) {
    studioState = { ...studioState, paramsAlert: null };
  }
  void runWorkerEvaluation(() => workerClient.execute(command), closePmOnSuccess);
}

function exportArtifact(filename: string, payload: string | Uint8Array, mimeType: string): void {
  void fileIo.writeExportArtifact(filename, payload, mimeType).catch(() => {
    // Non-fatal in constrained contexts.
  });
}

function handleConfirmPropertyManager(): void {
  if (state.leftPanel.kind !== 'property-manager' || state.busy) {
    return;
  }
  const panel = state.leftPanel;
  const validation = validateDraft(
    panel.draft,
    state.evaluation,
    state.displayUnit,
    panel.featureId,
  );
  if (!validation.ok) {
    setState((prev) => ({
      ...prev,
      leftPanel:
        prev.leftPanel.kind === 'property-manager'
          ? { ...prev.leftPanel, error: validation.error, errorCode: null }
          : prev.leftPanel,
    }));
    return;
  }

  if (panel.mode === 'create') {
    dispatchCommand({ type: 'ADD_FEATURE', feature: validation.input }, true);
  } else if (panel.featureId !== null) {
    dispatchCommand(
      {
        type: 'UPDATE_FEATURE',
        featureId: panel.featureId,
        patch: validation.patch,
      },
      true,
    );
  }
}

function sanitizeFilename(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned.length > 0 ? cleaned : 'Part1';
}

function handleSaveDocument(): void {
  if (state.appStatus !== 'ready' || state.busy || state.sketchMode === 'editing') {
    return;
  }
  const prevAutosaveState = state.autosaveState;
  setState((prev) => ({ ...prev, busy: true, autosaveState: 'saving' }));
  void workerClient
    .serializeDocument()
    .then(async ({ json }) => {
      const partName = state.evaluation?.state.name ?? 'Part1';
      const result = await fileIo.saveDocument(`${sanitizeFilename(partName)}.sjcad.json`, json);
      if (result.method === 'cancelled') {
        setState((prev) => ({
          ...prev,
          busy: false,
          autosaveState: prevAutosaveState,
        }));
        return;
      }
      void autosaveStore.saveSyncAndAsync(json);
      setState((prev) => ({
        ...prev,
        busy: false,
        autosaveState: 'saved',
      }));
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      setState((prev) => ({
        ...prev,
        busy: false,
        autosaveState: prevAutosaveState,
        documentAlert: { code: 'SAVE_FAILED', message },
      }));
    });
}

function handleNewDocument(): void {
  if (state.appStatus !== 'ready' || state.busy || state.sketchMode === 'editing') {
    return;
  }
  fileIo.clearActiveFileHandle();
  if (state.sketchMode === 'picking-plane') {
    viewport?.setPlanePickMode(false, null);
  }
  updatePreviewForDraft(null);
  setState((prev) => ({
    ...prev,
    busy: true,
    sketchMode: 'inactive',
    leftPanel: { kind: 'tree' },
    documentAlert: null,
    autosaveState: 'saving',
  }));
  void workerClient
    .init(INITIAL_FEATURES, 'Part1')
    .then((evaluation) => {
      applyEvaluation(evaluation, {
        persist: true,
        autosaveState: 'saved',
        clearAlert: true,
      });
      viewport?.fitAll();
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      setState((prev) => ({
        ...prev,
        busy: false,
        autosaveState: 'error',
        documentAlert: { code: 'NEW_DOCUMENT_FAILED', message },
      }));
    });
}

function loadDocumentFromText(
  jsonText: string,
  handle: FileSystemFileHandleLike | null,
): void {
  if (state.appStatus !== 'ready' || state.busy || state.sketchMode === 'editing') {
    return;
  }
  if (state.sketchMode === 'picking-plane') {
    viewport?.setPlanePickMode(false, null);
  }
  const prevAutosaveState = state.autosaveState;
  setState((prev) => ({
    ...prev,
    busy: true,
    sketchMode: 'inactive',
    autosaveState: 'saving',
  }));

  void workerClient
    .loadDocument(jsonText)
    .then((evaluation) => {
      fileIo.setActiveFileHandle(handle);
      updatePreviewForDraft(null);
      state = { ...state, leftPanel: { kind: 'tree' }, documentAlert: null };
      applyEvaluation(evaluation, {
        persist: true,
        autosaveState: 'saved',
        clearAlert: true,
      });
      viewport?.fitAll();
    })
    .catch((error: unknown) => {
      const code =
        error instanceof CadWorkerError && error.migrationError !== undefined
          ? error.migrationError.code
          : 'OPEN_FAILED';
      const message = error instanceof Error ? error.message : String(error);
      setState((prev) => ({
        ...prev,
        busy: false,
        autosaveState: prevAutosaveState,
        documentAlert: { code, message },
      }));
    });
}

function handleOpenedDocumentFile(opened: OpenedDocumentFile): void {
  if (state.appStatus !== 'ready') {
    pendingLaunchFile = opened;
    return;
  }
  loadDocumentFromText(opened.text, opened.handle);
}

function handleOpenDocumentFile(file: File): void {
  if (state.appStatus !== 'ready' || state.busy || state.sketchMode === 'editing') {
    return;
  }
  void file
    .text()
    .then((jsonText) => loadDocumentFromText(jsonText, null))
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      setState((prev) => ({
        ...prev,
        documentAlert: { code: 'OPEN_FAILED', message },
      }));
    });
}

function handleOpenDocumentRequest(): boolean {
  if (!fileIo.supportsFsaFilePickers) {
    return false;
  }
  if (state.appStatus !== 'ready' || state.busy || state.sketchMode === 'editing') {
    return true;
  }
  void fileIo
    .openDocument()
    .then((opened) => {
      if (opened !== null) {
        loadDocumentFromText(opened.text, opened.handle);
      }
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      setState((prev) => ({
        ...prev,
        documentAlert: { code: 'OPEN_FAILED', message },
      }));
    });
  return true;
}

function handleSelectShopOutputFolder(): void {
  if (state.appStatus !== 'ready' || state.busy || state.sketchMode === 'editing') {
    return;
  }
  if (!fileIo.supportsFsaDirectoryPicker) {
    setState((prev) => ({
      ...prev,
      documentAlert: {
        code: 'FSA_UNAVAILABLE',
        message: 'Shop Output Folder requires Chromium File System Access API; exports use browser downloads.',
      },
    }));
    return;
  }
  void fileIo
    .selectShopOutputFolder()
    .then(() => {
      renderAll();
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      setState((prev) => ({
        ...prev,
        documentAlert: { code: 'SHOP_FOLDER_FAILED', message },
      }));
    });
}

function handleExportStep(switchToExportTab = false): void {
  if (state.appStatus !== 'ready' || state.busy || state.stepStatus.state === 'exporting') {
    return;
  }

  const schema: StepSchema = state.exportSchema;
  const featureId =
    state.exportScope === 'selected' && state.selectedFeatureId !== null
      ? state.selectedFeatureId
      : undefined;

  setState((prev) => ({
    ...prev,
    activeTab: switchToExportTab ? 'export' : prev.activeTab,
    stepStatus: {
      state: 'exporting',
      message: 'Exporting STEP...',
      bytes: null,
    },
  }));

  void workerClient
    .exportStep({
      schema,
      ...(featureId !== undefined ? { featureId } : {}),
    })
    .then((stepText) => {
      const valid =
        stepText.trimStart().startsWith('ISO-10303-21;') &&
        stepText.trimEnd().endsWith('END-ISO-10303-21;');
      if (!valid) {
        throw new Error('Worker returned invalid ISO-10303-21 STEP output');
      }
      const partName = state.evaluation?.state.name ?? 'Part1';
      exportArtifact(`${partName}.step`, stepText, 'application/step;charset=utf-8');
      setState((prev) => ({
        ...prev,
        stepStatus: {
          state: 'valid',
          message: `ISO-10303-21 valid (${String(stepText.length)} bytes)`,
          bytes: stepText.length,
        },
      }));
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      setState((prev) => ({
        ...prev,
        stepStatus: {
          state: 'error',
          message: `STEP error: ${message}`,
          bytes: null,
        },
      }));
    });
}

function selectFeature(featureId: FeatureId | null): void {
  setState((prev) => ({ ...prev, selectedFeatureId: featureId }));
  viewport?.setSelectedFeature(featureId);
}

function toggleOriginPlane(plane: OriginPlaneId): void {
  const nextPlanes = {
    ...state.originPlanes,
    [plane]: !state.originPlanes[plane],
  };
  viewport?.setOriginPlanes(nextPlanes);
  setState((prev) => ({ ...prev, originPlanes: nextPlanes }));
}

function setDisplayMode(mode: DisplayMode): void {
  viewport?.setDisplayMode(mode);
  setState((prev) => ({ ...prev, displayMode: mode }));
}

function handleUndoAction(): void {
  if (state.sketchMode === 'editing') {
    sketchSession.undo();
    return;
  }
  if (state.evaluation?.canUndo && !state.busy) {
    void runWorkerEvaluation(() => workerClient.undo(), true);
  }
}

function handleRedoAction(): void {
  if (state.sketchMode === 'editing') {
    sketchSession.redo();
    return;
  }
  if (state.evaluation?.canRedo && !state.busy) {
    void runWorkerEvaluation(() => workerClient.redo(), true);
  }
}

function handleChangePrecisionProfile(profile: PrecisionProfileId): void {
  if (state.appStatus !== 'ready' || state.busy) {
    return;
  }
  if (state.evaluation?.state.precisionProfile === profile) {
    return;
  }
  sketchSession.setPrecisionAndUnit(profile, state.displayUnit);
  dispatchCommand({ type: 'SET_PRECISION_PROFILE', profile });
}

function handleChangeDisplayUnit(unit: DisplayUnit): void {
  if (state.displayUnit === unit) {
    return;
  }
  const prevUnit = state.displayUnit;
  sketchSession.setPrecisionAndUnit(activePrecisionProfile(), unit);
  sketchOverlay?.setDisplayUnit(unit);
  setState((prev) => ({
    ...prev,
    displayUnit: unit,
    leftPanel:
      prev.leftPanel.kind === 'property-manager' && prev.leftPanel.draft.kind === 'sketch3d'
        ? {
            ...prev.leftPanel,
            draft: convertSketch3DDraftDisplayUnit(prev.leftPanel.draft, prevUnit, unit),
          }
        : prev.leftPanel.kind === 'property-manager' && prev.leftPanel.draft.kind === 'directEdit'
          ? {
              ...prev.leftPanel,
              draft: convertDirectEditDraftDisplayUnit(prev.leftPanel.draft, prevUnit, unit),
            }
          : prev.leftPanel,
  }));
}

// Instantiate UI Components
let hoverHelp: HoverHelpController | null = null;

function readInitialHoverHelpEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(HOVER_HELP_STORAGE_KEY);
    return raw !== '0' && raw !== 'false';
  } catch {
    return true;
  }
}

function ensureHoverHelpMounted(): HoverHelpController {
  if (hoverHelp === null) {
    hoverHelp = createHoverHelpController({
      onEnabledChange: (enabled) => ribbon.setHoverHelpEnabled(enabled),
    });
    ribbon.setHoverHelpEnabled(hoverHelp.isEnabled());
  }
  return hoverHelp;
}

const ribbon = new RibbonBar({
  onSelectTab: (tab: RibbonTab) => handleSelectTab(tab),
  onNewDocument: () => handleNewDocument(),
  onOpenDocumentFile: (file: File) => handleOpenDocumentFile(file),
  onOpenDocumentRequest: () => handleOpenDocumentRequest(),
  onSaveDocument: () => handleSaveDocument(),
  onSelectShopOutputFolder: () => handleSelectShopOutputFolder(),
  getShopOutputFolderName: () => fileIo.getShopOutputFolderName(),
  onStartCreate: (kind: PrimitiveKind) => openCreatePropertyManager(kind),
  onStartCreateExtrude: () => openCreateExtrudePropertyManager(),
  onStartCreateRevolve: () => openCreateRevolvePropertyManager(),
  onStartCreateFillet: () => openCreateDressingPropertyManager('fillet'),
  onStartCreateChamfer: () => openCreateDressingPropertyManager('chamfer'),
  onStartCreateShell: () => openCreateDressingPropertyManager('shell'),
  onStartCreateBoolean: () => openCreateDressingPropertyManager('boolean'),
  onStartCreateDatumPlane: () => openCreateConstructPropertyManager('datumPlane'),
  onStartCreateDatumAxis: () => openCreateConstructPropertyManager('datumAxis'),
  onStartCreateMirror: () => openCreateConstructPropertyManager('mirror'),
  onStartCreateLinearPattern: () => openCreateConstructPropertyManager('linearPattern'),
  onStartCreateCircularPattern: () => openCreateConstructPropertyManager('circularPattern'),
  onStartCreateLoft: () => openCreateConstructPropertyManager('loft'),
  onStartCreateSweep: () => openCreateConstructPropertyManager('sweep'),
  onStartCreateSketch3D: () => openCreateConstructPropertyManager('sketch3d'),
  onStartCreateHole: () => openCreateM34cPropertyManager('hole'),
  onStartCreateDraft: () => openCreateM34cPropertyManager('draft'),
  onStartCreateRib: () => openCreateM34cPropertyManager('rib'),
  onStartCreateSplitBody: () => openCreateM34cPropertyManager('splitBody'),
  onStartCreateScaleBody: () => openCreateM34cPropertyManager('scaleBody'),
  onStartCreateMoveCopyBody: () => openCreateM34cPropertyManager('moveCopyBody'),
  onStartCreateMoldComp: () => openCreateM34cPropertyManager('mold_compensation'),
  onStartCreateDirectEdit: () => openCreateM34cPropertyManager('directEdit'),
  onToggleSurfaceAnalysisPanel: () => toggleSurfaceAnalysisPanel(),
  isSurfaceAnalysisPanelOpen: () => surfaceAnalysisState.open,
  onToggleAssemblyPanel: () => toggleAssemblyPanel(),
  isAssemblyPanelOpen: () => assemblyState.open,
  onToggleMachineryPanel: () => toggleMachineryPanel(),
  isMachineryPanelOpen: () => machineryState.open,
  onToggleHorologyPanel: () => toggleHorologyPanel(),
  isHorologyPanelOpen: () => horologyState.open,
  onToggleCamPanel: () => toggleCamPanel(),
  isCamPanelOpen: () => camState.open,
  onToggleCalibrationPanel: () => toggleCalibrationPanel(),
  isCalibrationPanelOpen: () => calibrationState.open,
  onToggleOfflineVerifierPanel: () => toggleOfflineVerifierPanel(),
  isOfflineVerifierPanelOpen: () => offlineVerifierState.open,
  onUndo: () => handleUndoAction(),
  onRedo: () => handleRedoAction(),
  onExportStep: () => handleExportStep(false),
  onQuickExportStep: () => handleExportStep(true),
  onChangeExportSchema: (exportSchema: StepSchema) =>
    setState((prev) => ({ ...prev, exportSchema })),
  onChangeExportScope: (exportScope: StepExportScope) =>
    setState((prev) => ({ ...prev, exportScope })),
  onChangePrecisionProfile: (profile) => handleChangePrecisionProfile(profile),
  onChangeDisplayUnit: (unit) => handleChangeDisplayUnit(unit),
  onNewSketch: () => startNewSketchFlow(),
  onFinishSketch: () => {
    void handleFinishSketch();
  },
  onCancelSketch: () => handleCancelSketch(),
  onNormalToSketch: () => viewport?.alignNormalToSketch(),
  onSelectSketchTool: (tool: SketchToolId) => sketchSession.setTool(tool),
  onToggleSketchConstruction: () => sketchSession.toggleConstruction(),
  onApplySketchConstraint: (kind: GeometricConstraintKind) => {
    sketchSession.applyConstraint(kind);
  },
  canApplySketchConstraint: (kind: GeometricConstraintKind) =>
    sketchSession.canApplyConstraint(kind),
  onToggleSketchAdvancedPopover: () => {
    if (state.sketchMode !== 'editing') {
      return;
    }
    sketchAdvancedPopover.setOpen(!sketchAdvancedPopover.isOpen());
    renderAll();
  },
  isSketchAdvancedPopoverOpen: () => sketchAdvancedPopover.isOpen(),
  onOpenStudioDrawer: (tab) => openStudioDrawer(tab),
  getActiveStudioTab: () => (studioState.open ? studioState.activeTab : null),
  onToggleHoverHelp: () => {
    ensureHoverHelpMounted().toggle();
  },
  isHoverHelpEnabled: () => hoverHelp?.isEnabled() ?? readInitialHoverHelpEnabled(),
});

const errMsg = (e: unknown): string => (e instanceof Error ? e.message : String(e));

function runBuildLeatherPattern(params: LeatherPatternRequestParams, recordHistory: boolean): void {
  setStudioState((prev) => ({ ...prev, busy: true, leatherError: null }));
  void workerClient
    .buildLeatherPattern(params)
    .then((result) => {
      if (result.preview3D !== undefined && result.preview3D.length > 0) {
        viewport?.setAssemblyScene(result.preview3D, true);
      }
      setStudioState((prev) => ({
        ...prev,
        busy: false,
        leatherPattern: result,
        leatherNesting: null,
        leatherError: null,
      }));
      if (recordHistory && params.kind === 'belt') {
        recordLeatherHistorySnapshot({ belt: params });
      }
    })
    .catch((error: unknown) => {
      setStudioState((prev) => ({ ...prev, busy: false, leatherError: errMsg(error) }));
    });
}

function runEvaluateLeatherDfm(params: LeatherDfmEvalRequestParams, recordHistory: boolean): void {
  setLeatherDfmState((prev) => ({ ...prev, busy: true, error: null }));
  void workerClient
    .evaluateLeatherDfm(params)
    .then((result) => {
      if (result.preview3D !== undefined) {
        viewport?.setStitchLacePreview(result.preview3D);
      } else {
        viewport?.clearStitchLacePreview();
      }
      setLeatherDfmState((prev) => ({ ...prev, busy: false, result, error: null }));
      if (recordHistory) recordLeatherHistorySnapshot({ dfm: params });
    })
    .catch((error: unknown) => {
      setLeatherDfmState((prev) => ({ ...prev, busy: false, error: errMsg(error) }));
    });
}

const leatherDfmPanel = new LeatherDfmPanel({
  onClose: () => closeLeatherDfmPanel(),
  onClearPreview: () => viewport?.clearStitchLacePreview(),
  onEvaluate: (params) => {
    if (!leatherDfmState.busy) runEvaluateLeatherDfm(params, true);
  },
  onExportCam: (params) => {
    if (leatherDfmState.busy) return;
    setLeatherDfmState((prev) => ({ ...prev, busy: true, error: null }));
    void workerClient
      .exportLeatherCam(params)
      .then((result) => {
        if (result.ok && result.byteLength > 0) {
          const data =
            result.payloadText !== null
              ? result.payloadText
              : result.payloadBytes !== null
                ? new Uint8Array(result.payloadBytes)
                : null;
          if (data !== null) void fileIo.writeExportArtifact(result.filename, data, result.mimeType);
        }
        setLeatherDfmState((prev) => ({ ...prev, busy: false, lastExport: result, error: null }));
      })
      .catch((error: unknown) => {
        setLeatherDfmState((prev) => ({ ...prev, busy: false, error: errMsg(error) }));
      });
  },
});

function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function runPanelTask<S extends { readonly busy: boolean }, T>(
  getState: () => S,
  setStateFn: (updater: (prev: S) => S) => void,
  work: () => Promise<T>,
  onSuccess: (res: T, prev: S) => Partial<S>,
  startPatch?: Partial<S>,
  errorKey: keyof S = 'error' as keyof S,
): void {
  if (getState().busy) return;
  setStateFn((prev) => ({ ...prev, ...startPatch, busy: true, [errorKey]: null }));
  void work().then(
    (res) => setStateFn((prev) => ({ ...prev, busy: false, [errorKey]: null, ...onSuccess(res, prev) })),
    (err: unknown) => setStateFn((prev) => ({ ...prev, busy: false, [errorKey]: toErrorMessage(err) })),
  );
}

const runStudioTask = <T>(
  errorKey: 'exportError' | 'unrollError' | 'leatherError',
  work: () => Promise<T>,
  onSuccess: (res: T, prev: StudioDrawerRuntimeState) => Partial<StudioDrawerRuntimeState>,
): void => runPanelTask(() => studioState, setStudioState, work, onSuccess, undefined, errorKey);

const runSurfaceTask = <T>(
  work: () => Promise<T>,
  onSuccess: (res: T) => Partial<SurfaceAnalysisRuntimeState>,
  startPatch?: Partial<SurfaceAnalysisRuntimeState>,
): void => runPanelTask(() => surfaceAnalysisState, setSurfaceAnalysisState, work, (r) => onSuccess(r), startPatch);

const runAssemblyTask = <T>(
  work: () => Promise<T>,
  onSuccess: (res: T) => Partial<AssemblyRuntimeState>,
  startPatch?: Partial<AssemblyRuntimeState>,
): void => runPanelTask(() => assemblyState, setAssemblyState, work, (r) => onSuccess(r), startPatch);

const runMachineryTask = <T>(
  work: () => Promise<T>,
  onSuccess: (res: T, prev: MachineryRuntimeState) => Partial<MachineryRuntimeState>,
  startPatch?: Partial<MachineryRuntimeState>,
): void => runPanelTask(() => machineryState, setMachineryState, work, onSuccess, startPatch);

const runHorologyTask = <T>(
  work: () => Promise<T>,
  onSuccess: (res: T) => Partial<HorologyRuntimeState>,
  startPatch?: Partial<HorologyRuntimeState>,
): void => runPanelTask(() => horologyState, setHorologyState, work, (r) => onSuccess(r), startPatch);

function runCamTask<T>(
  work: () => Promise<T>,
  onSuccess: (res: T) => Partial<CamRuntimeState>,
  startPatch?: Partial<CamRuntimeState>,
): void {
  runPanelTask(() => camState, setCamState, work, (r) => onSuccess(r), startPatch);
}

function makeSinglePartScene(
  partId: string,
  mesh: {
    readonly positions: Float32Array;
    readonly normals: Float32Array;
    readonly indices: Uint32Array;
    readonly vertexCount: number;
    readonly triangleCount: number;
  },
  defaultColorHex: string,
) {
  return [
    {
      partId,
      mesh,
      defaultColorHex,
      instances: [{ instanceId: partId, matrix3x4: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0] as const }],
    },
  ];
}

const studioDrawer = new StudioDrawer({
  onClose: () => closeStudioDrawer(),
  onSelectTab: (tab) => {
    ensureStudioMetadataLoaded();
    setStudioState((prev) => ({ ...prev, activeTab: tab }));
  },
  onSetParameter: (name, expression, unit) => {
    dispatchCommand({
      type: 'SET_PARAMETER',
      parameter: { name, expression, unit },
    });
  },
  onDeleteParameter: (name) => {
    dispatchCommand({
      type: 'DELETE_PARAMETER',
      name,
    });
  },
  onSetBinding: (featureId, targetPath, expression) => {
    dispatchCommand({
      type: 'SET_FEATURE_PARAMETER_BINDING',
      binding: { featureId, targetPath, expression },
    });
  },
  onClearBinding: (featureId, targetPath) => {
    dispatchCommand({
      type: 'CLEAR_FEATURE_PARAMETER_BINDING',
      featureId,
      targetPath,
    });
  },
  onReorderFeature: (featureId, targetIndex) => {
    dispatchCommand({
      type: 'REORDER_FEATURE',
      featureId,
      targetIndex,
    });
  },
  onSetActiveConfiguration: (configurationId) => {
    dispatchCommand({ type: 'SET_ACTIVE_CONFIGURATION', configurationId });
  },
  onUpsertConfiguration: (row) => {
    dispatchCommand({ type: 'UPSERT_CONFIGURATION', row });
  },
  onDeleteConfiguration: (configurationId) => {
    dispatchCommand({ type: 'DELETE_CONFIGURATION', configurationId });
  },
  onImportConfigurationCsv: (csvText) => {
    studioState = { ...studioState, paramsAlert: null };
    void runWorkerEvaluation(() => workerClient.importConfigurationCsv({ csvText, mode: 'replace' }));
  },
  onExportConfigurationCsv: () => {
    if (studioState.busy) return;
    setStudioState((prev) => ({ ...prev, busy: true, paramsAlert: null }));
    void workerClient
      .exportConfigurationCsv()
      .then((res) => {
        exportArtifact(res.filename, res.csvText, 'text/csv;charset=utf-8');
        setStudioState((prev) => ({ ...prev, busy: false }));
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        setStudioState((prev) => ({
          ...prev,
          busy: false,
          paramsAlert: { code: 'INVALID_CONFIGURATION_CSV', message },
        }));
      });
  },
  onLoadBeltFamilyPreset: () => {
    studioState = { ...studioState, paramsAlert: null };
    void runWorkerEvaluation(() =>
      workerClient.importConfigurationCsv({ preset: 'belt-family-31' }),
    );
  },
  onBatchExportConfigurations: (format) => {
    if (studioState.busy) return;
    const includeIndividualArtifacts = fileIo.getShopOutputFolderName() !== null;
    setStudioState((prev) => ({ ...prev, busy: true, exportError: null }));
    void workerClient
      .batchExportConfigurations({
        formats: [format],
        includeIndividualArtifacts,
      })
      .then(async (result) => {
        const delivery = await deliverBatchExportResult(fileIo, result);
        setStudioState((prev) => ({
          ...prev,
          busy: false,
          exportError: null,
          lastBatchConfigExport: {
            state: 'valid',
            message: delivery.summary,
            deliveryMode: delivery.mode,
            filename: result.zipFilename,
            artifactCount: result.manifest.artifactCount,
          },
        }));
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        setStudioState((prev) => ({
          ...prev,
          busy: false,
          exportError: message,
          lastBatchConfigExport: { state: 'error', message },
        }));
      });
  },
  onRunUnrollSquish: (params) =>
    runStudioTask('unrollError', () => workerClient.runUnrollSquish(params), (result) => {
      viewport?.setStrainHeatmap(
        {
          vertices3D: result.vertices3D,
          triangles: result.triangles,
          perTriangleArealStrain: result.perTriangleArealStrain,
          perTriangleMaxStretch: result.perTriangleMaxStretch,
          perTriangleMinStretch: result.perTriangleMinStretch,
          squishBackCurve3D: result.squishBackCurve3D,
        },
        studioState.heatmapChannel,
        true,
      );
      return { unrollResult: result };
    }),
  onChangeHeatmapChannel: (channel: StrainHeatmapChannel) => {
    viewport?.setStrainHeatmapChannel(channel);
    setStudioState((prev) => ({ ...prev, heatmapChannel: channel }));
  },
  onClearHeatmap: () => {
    viewport?.clearStrainHeatmap();
    setStudioState((prev) => ({ ...prev, unrollResult: null, unrollError: null }));
  },
  onBuildLeatherPattern: (params) => {
    if (studioState.busy) return;
    runBuildLeatherPattern(params, true);
  },
  onOpenLeatherDfm: () => openLeatherDfmPanel(),
  onRunLeatherNesting: (params) =>
    runStudioTask('leatherError', () => workerClient.runLeatherNesting(params), (result) => ({
      leatherNesting: result,
    })),
  onExportTier12D: (params) =>
    runStudioTask('exportError', () => workerClient.exportTier12D(params), (result) => {
      if (result.payloadText.length > 0) {
        exportArtifact(result.filename, result.payloadText, result.mimeType);
      }
      return {
        ...(result.format === 'svg' ? { lastSvgExport: result } : {}),
        ...(result.format === 'dxf' ? { lastDxfExport: result } : {}),
        ...(result.format === 'clicker-die' ? { lastClickerExport: result } : {}),
        ...(result.format === 'tiled-belt' ? { lastTiledExport: result } : {}),
        ...(result.format === 'hpgl' ? { lastHpglExport: result } : {}),
      };
    }),
  onValidateClickerDieBatch: (params) =>
    runStudioTask('exportError', () => workerClient.validateClickerDieBatch(params), (result) => ({
      lastBatchReport: result,
    })),
  onExportTier13D: (params) =>
    runStudioTask('exportError', () => workerClient.exportTier13D(params), (result) => {
      if (result.payloadBytes !== undefined) {
        exportArtifact(result.filename, result.payloadBytes, result.mimeType);
      } else if (result.payloadText !== undefined) {
        exportArtifact(result.filename, result.payloadText, result.mimeType);
      }
      return { last3DExport: result };
    }),
});

const surfaceAnalysisPanel = new SurfaceAnalysisPanel({
  onClose: () => setSurfaceAnalysisState((prev) => ({ ...prev, open: false })),
  onPreviewNurbs: (preset) =>
    runSurfaceTask(
      () => workerClient.previewNurbsSurface(preset),
      (result) => {
        viewport?.setNurbsPreviewSurface(
          {
            positions: result.positions,
            normals: result.normals,
            indices: result.indices,
            boundingBox: result.boundingBox,
          },
          true,
        );
        return { nurbsPreview: result };
      },
      { activeSource: preset },
    ),
  onRunAnalysis: (params) =>
    runSurfaceTask(
      () => workerClient.runSurfaceAnalysis(params),
      (result) => {
        viewport?.setSurfaceAnalysisOverlay(
          {
            mode: result.mode,
            positions: result.positions,
            normals: result.normals,
            indices: result.indices,
            colors: result.colors,
            combQuillSegments: result.combQuillSegments,
            combEnvelopePoints: result.combEnvelopePoints,
            samplePoints: result.samplePoints,
            samplePointColors: result.samplePointColors,
            pullDirection: result.pullDirection,
            undercutPoints: result.undercutPoints,
            boundingBox: result.boundingBox,
          },
          true,
        );
        return { analysisResult: result };
      },
      { activeMode: params.mode },
    ),
  onClearAnalysis: () => {
    viewport?.clearSurfaceAnalysis();
    setSurfaceAnalysisState((prev) => ({ ...prev, nurbsPreview: null, analysisResult: null, error: null }));
  },
  onToggleInstancedPreview: (enable) => {
    if (!enable) {
      viewport?.clearAssemblyScene();
      setSurfaceAnalysisState((prev) => ({
        ...prev,
        instancedPreviewActive: false,
        instancedSummary: 'Instanced preview cleared.',
        error: null,
      }));
      return;
    }
    runSurfaceTask(
      () => workerClient.buildInstancedPreview(500),
      (result) => {
        const stats = viewport?.setAssemblyScene(result.prototypes, true);
        return {
          instancedPreviewActive: true,
          instancedSummary: `ACTIVE: ${String(stats?.prototypeCount ?? result.prototypes.length)} OCCT prototypes · ${String(stats?.instanceCount ?? result.totalInstances)} instances · ${(stats?.totalTriangleCount ?? result.totalTriangles).toLocaleString()} tris (THREE.InstancedMesh)`,
        };
      },
    );
  },
});

const applyAssemblyExplode = (nextExplode: AssemblyExplodeHistoryState): void => {
  if (assemblyState.scene === null || nextExplode === assemblyState.explode) return;
  const cur = nextExplode.current;
  runAssemblyTask(
    () =>
      workerClient.evaluateAssemblyExplode({
        factor: cur.factor,
        strategy: cur.strategy,
        showTraceLines: cur.showTraceLines,
      }),
    (res) => {
      if (cur.factor <= 0) {
        viewport?.resetAssemblyExplodedView();
      } else {
        viewport?.applyAssemblyExplodedView(res.poses, res.traceSegmentsMm);
      }
      return { explode: { ...nextExplode, maxDisplacementMm: res.maxDisplacementMm } };
    },
  );
};

const assemblyPanel = new AssemblyWorkbenchPanel({
  onClose: () => setAssemblyState((prev) => ({ ...prev, open: false })),
  onLoadPreset: (presetId) =>
    runAssemblyTask(
      () => workerClient.loadAssemblyPreset(presetId),
      (scene) => {
        viewport?.setAssemblyScene(scene.prototypes, true);
        return { scene, selectedPathKey: null, explode: createInitialAssemblyExplodeState() };
      },
      { presetId, lastStepExport: null, explode: createInitialAssemblyExplodeState() },
    ),
  onUpdateInstance: (parentAssemblyId, instanceId, patch) =>
    runAssemblyTask(
      () => workerClient.updateAssemblyInstance(parentAssemblyId, instanceId, patch),
      (scene) => {
        viewport?.setAssemblyScene(scene.prototypes, false);
        if (assemblyState.selectedPathKey !== null) {
          viewport?.setAssemblyInstanceHighlight(assemblyState.selectedPathKey);
        }
        return { scene, explode: createInitialAssemblyExplodeState() };
      },
    ),
  onSelectInstance: (pathKey) => {
    viewport?.setAssemblyInstanceHighlight(pathKey);
    setAssemblyState((prev) => ({ ...prev, selectedPathKey: pathKey }));
  },
  onExportStep: () => {
    if (assemblyState.scene === null) return;
    runAssemblyTask(
      () => workerClient.exportAssemblyStep('AP242'),
      (res) => {
        exportArtifact(res.filename, res.stepText, 'application/step');
        return { lastStepExport: res };
      },
    );
  },
  onClear: () =>
    runAssemblyTask(
      () => workerClient.clearAssembly(),
      () => {
        viewport?.clearAssemblyScene();
        return {
          scene: null,
          selectedPathKey: null,
          lastStepExport: null,
          explode: createInitialAssemblyExplodeState(),
        };
      },
    ),
  onExplodeChange: (next) => applyAssemblyExplode(pushExplodeSnapshot(assemblyState.explode, next)),
  onExplodeUndo: () => applyAssemblyExplode(undoExplodeSnapshot(assemblyState.explode)),
  onExplodeRedo: () => applyAssemblyExplode(redoExplodeSnapshot(assemblyState.explode)),
});

const machineryPanel = new MachineryPanel({
  onClose: () => {
    if (machineryState.sheetMetalPreview !== null) {
      viewport?.clearAssemblyScene();
      void workerClient.clearSheetMetalPreview().catch(() => {});
    }
    setMachineryState((prev) => ({ ...prev, open: false, sheetMetalPreview: null }));
  },
  onSelectTab: (tab) => setMachineryState((prev) => ({ ...prev, activeTab: tab, error: null })),
  onLoadAssembly: (presetId) =>
    runMachineryTask(
      () => workerClient.loadAssemblyPreset(presetId),
      (scene) => {
        viewport?.setAssemblyScene(scene.prototypes, true);
        assemblyState = {
          ...assemblyState,
          presetId,
          scene,
          selectedPathKey: null,
          explode: createInitialAssemblyExplodeState(),
        };
        return { assemblyScene: scene, sheetMetalPreview: null };
      },
      { presetId, mateResult: null, interferenceResult: null, highlightedPathKey: null, mates: [] },
    ),
  onClearAssembly: () =>
    runMachineryTask(
      () => workerClient.clearAssembly(),
      () => {
        viewport?.clearAssemblyScene();
        assemblyState = {
          ...assemblyState,
          scene: null,
          selectedPathKey: null,
          explode: createInitialAssemblyExplodeState(),
        };
        return { assemblyScene: null, mates: [], mateResult: null, interferenceResult: null, highlightedPathKey: null };
      },
    ),
  onSolveMates: (mates) =>
    runMachineryTask(
      () => workerClient.solveAssemblyMates({ mates, applySolvedPoses: true }),
      ({ result, scene }, prev) => {
        if (scene !== null) {
          viewport?.setAssemblyScene(scene.prototypes, false);
          assemblyState = { ...assemblyState, scene };
        }
        return { assemblyScene: scene ?? prev.assemblyScene, mates: result.mates, mateResult: result };
      },
    ),
  onRunInterference: ({ clearanceLimitMm, seedDemoClash }) =>
    runMachineryTask(
      () => workerClient.runAssemblyInterference({ clearanceLimitMm, seedDemoClash }),
      (result) => ({ interferenceResult: result, highlightedPathKey: null }),
    ),
  onHighlightClashInstance: (pathKey) => {
    viewport?.setAssemblyInstanceHighlight(pathKey);
    setMachineryState((prev) => ({ ...prev, highlightedPathKey: pathKey }));
  },
  onBuildSheetMetal: (params) =>
    runMachineryTask(
      () => workerClient.buildSheetMetalPreview(params),
      (result) => {
        viewport?.setAssemblyScene(makeSinglePartScene(result.partId, result, '#8fa9c9'), true);
        return { sheetMetalPreview: result };
      },
      { lastSheetMetalExport: null },
    ),
  onClearSheetMetal: () =>
    runMachineryTask(
      () => workerClient.clearSheetMetalPreview(),
      () => {
        viewport?.clearAssemblyScene();
        return { sheetMetalPreview: null, lastSheetMetalExport: null };
      },
    ),
  onExportSheetMetalFlat: (format) =>
    runMachineryTask(
      () => workerClient.exportSheetMetalFlat(format, { includeBendTangents: true, includeBendCallouts: true }),
      (res) => {
        exportArtifact(res.filename, res.payloadText, res.mimeType);
        return { lastSheetMetalExport: res };
      },
    ),
  onGenerateHlr: (params) => {
    const valid = validateHlrViewSelection(params.views);
    if (!valid.ok) {
      setMachineryState((prev) => ({ ...prev, error: valid.error }));
      return;
    }
    if (params.drawingSheet?.enabled) {
      const dsValid = validateTechnicalDrawingDraft(params.drawingSheet);
      if (!dsValid.ok) {
        setMachineryState((prev) => ({ ...prev, error: dsValid.error }));
        return;
      }
    }
    runMachineryTask(
      () => workerClient.generateHlrPreview(params),
      (result) => ({ hlrPreview: result }),
    );
  },
  onExportHlrOrPackage: (format, params) => {
    const valid = validateHlrViewSelection(params.views);
    if (!valid.ok) {
      setMachineryState((prev) => ({ ...prev, error: valid.error }));
      return;
    }
    if (params.drawingSheet?.enabled) {
      const dsValid = validateTechnicalDrawingDraft(params.drawingSheet);
      if (!dsValid.ok) {
        setMachineryState((prev) => ({ ...prev, error: dsValid.error }));
        return;
      }
    }
    runMachineryTask(
      () => workerClient.exportHlrOrSetupPackage(format, params),
      (res) => {
        exportArtifact(res.filename, res.payloadBytes ?? res.payloadText, res.mimeType);
        return { lastHlrExport: res };
      },
    );
  },
});

const horologyPanel = new HorologyPanel({
  onClose: () => closeHorologyPanel(),
  onSelectTab: (tab) => setHorologyState((prev) => ({ ...prev, activeTab: tab, error: null })),
  onBuildPart: (params) => {
    const valid = validateHorologyPartInput(params);
    if (!valid.ok) {
      setHorologyState((prev) => ({ ...prev, error: valid.error }));
      return;
    }
    runHorologyTask(
      () => workerClient.buildHorologyPart(params),
      (result) => {
        viewport?.setAssemblyScene(
          result.prototypes !== undefined && result.prototypes.length > 0
            ? result.prototypes
            : makeSinglePartScene(result.partId, result, result.colorHex),
          true,
        );
        return { partPreview: result, hg2Pair: null, hg2MeshResult: null };
      },
      { lastStepExport: null },
    );
  },
  onClearPreview: () =>
    runHorologyTask(
      () => workerClient.clearHorologyPreview(),
      () => {
        viewport?.clearAssemblyScene();
        viewport?.fitAll();
        return { partPreview: null, hg2Pair: null, hg2MeshResult: null };
      },
    ),
  onExportStep: () =>
    runHorologyTask(
      () => workerClient.exportHorologyStep('AP242'),
      (res) => {
        exportArtifact(res.filename, res.stepText, res.mimeType);
        return { lastStepExport: res };
      },
    ),
  onEvaluateFits: (params) => {
    const valid = validateHorologyFitsInput(params);
    if (!valid.ok) {
      setHorologyState((prev) => ({ ...prev, error: valid.error }));
      return;
    }
    runHorologyTask(
      () => workerClient.evaluateHorologyFits(params),
      (res) => ({ fitsResult: res }),
    );
  },
  onBuildHg2Pair: () =>
    runHorologyTask(
      () => workerClient.buildHg2Pair({ moduleMm: 0.05, wheelTeeth: 60, pinionTeeth: 10, toothMode: 'epicycloid' }),
      (res) => {
        viewport?.setAssemblyScene(res.prototypes, true);
        return { partPreview: null, hg2Pair: res };
      },
      { hg2MeshResult: null, lastHg2Handoff: null },
    ),
  onRunHg2MeshCycle: () =>
    runHorologyTask(
      () => workerClient.runHg2MeshCycle(12),
      (res) => ({ hg2MeshResult: res }),
    ),
  onExportHg2Handoff: () =>
    runHorologyTask(
      () => workerClient.exportHg2Handoff('AP242'),
      (res) => {
        exportArtifact(res.bundleFilename, res.bundleJson, 'application/json;charset=utf-8');
        return { lastHg2Handoff: res };
      },
    ),
});

const camPanel = new CamPanel({
  onClose: () => closeCamPanel(),
  onSelectTab: (tab) => setCamState((prev) => ({ ...prev, activeTab: tab, error: null })),
  onGenerateToolpath: (params) => {
    const valid = validateCamGenerateInput(params);
    if (!valid.ok) {
      setCamState((prev) => ({ ...prev, error: valid.error }));
      return;
    }
    runCamTask(
      () => workerClient.generateCamToolpath(params),
      (res) => {
        viewport?.setCamStockPreview(null);
        viewport?.setCamToolpathOverlay(res.overlay, true);
        return { toolpath: res };
      },
      { sim: null, post: null },
    );
  },
  onRunSimulation: (params) => {
    const valid = validateCamSimInput(params);
    if (!valid.ok) {
      setCamState((prev) => ({ ...prev, error: valid.error }));
      return;
    }
    runCamTask(
      () => workerClient.runCamSimulation(params),
      (res) => {
        viewport?.setCamCollisionPoints(res.collisionPoints.length >= 3 ? res.collisionPoints : null);
        viewport?.setCamStockPreview(params.includeStockPreview ? res.stockPreview : null);
        return { sim: res, showStockPreview: params.includeStockPreview };
      },
    );
  },
  onToggleStockPreviewVisible: (visible) => {
    viewport?.setCamStockPreview(visible ? (camState.sim?.stockPreview ?? null) : null);
    setCamState((prev) => ({ ...prev, showStockPreview: visible }));
  },
  onPostProcess: (params) =>
    runCamTask(
      () => workerClient.postProcessCamProgram(params),
      (res) => ({ post: res }),
    ),
  onDownloadPost: () => {
    const p = camState.post;
    if (p !== null) exportArtifact(p.filename, p.code, 'text/plain;charset=utf-8');
  },
  onClearOverlay: () =>
    runCamTask(
      () => workerClient.clearCamOverlay(),
      () => {
        viewport?.clearCamOverlay();
        return { toolpath: null, sim: null, post: null };
      },
    ),
});

const calibrationPanel = new CalibrationPanel({
  onClose: () => setCalibrationState((prev) => ({ ...prev, open: false })),
  onSaveProfile: (profile) => {
    void calibrationStore.save(profile).then((res) => {
      if (!res.ok) {
        setCalibrationState((prev) => ({ ...prev, error: res.errors.join(' ') }));
        return;
      }
      setCalibrationState((prev) => ({
        ...prev,
        profile: res.profile,
        error: null,
        statusMessage: 'Saved shop calibration profile locally.',
      }));
    });
  },
  onExportProfile: (profile) => {
    try {
      const json = calibrationStore.exportJson(profile);
      exportArtifact(SHOP_CALIBRATION_EXPORT_FILENAME, json, 'application/json;charset=utf-8');
      setCalibrationState((prev) => ({
        ...prev,
        error: null,
        statusMessage: `Exported ${SHOP_CALIBRATION_EXPORT_FILENAME}.`,
      }));
    } catch (error: unknown) {
      setCalibrationState((prev) => ({
        ...prev,
        error: error instanceof Error ? error.message : String(error),
      }));
    }
  },
  onImportProfileJson: (json) => {
    void calibrationStore.importJson(json).then((res) => {
      if (!res.ok) {
        setCalibrationState((prev) => ({ ...prev, error: res.errors.join(' ') }));
        return;
      }
      setCalibrationState((prev) => ({
        ...prev,
        profile: res.profile,
        error: null,
        statusMessage: 'Imported shop calibration profile.',
      }));
    });
  },
  onResetProfile: () => {
    void calibrationStore.reset().then((profile) => {
      setCalibrationState((prev) => ({
        ...prev,
        profile,
        error: null,
        statusMessage: 'Reset shop calibration profile to reference defaults.',
      }));
    });
  },
});

const runOfflineVerifierTask = <T>(
  work: () => Promise<T>,
  onSuccess: (res: T) => Partial<OfflineVerifierPanelState>,
  startPatch?: Partial<OfflineVerifierPanelState>,
): void =>
  runPanelTask(() => offlineVerifierState, setOfflineVerifierState, work, (r) => onSuccess(r), startPatch);

const offlineVerifierPanel = new OfflineVerifierPanel({
  onClose: () => setOfflineVerifierState((prev) => ({ ...prev, open: false })),
  onRunVerify: (machinePresetId, format) =>
    runOfflineVerifierTask(
      () =>
        workerClient.verifyMachineArtifact({
          machinePresetId,
          format,
          calibration: filterOwnerCalibratedOverlay(calibrationState.profile),
          includeOverlaySvg: true,
        }),
      (result) => ({ result }),
      { selectedPresetId: machinePresetId, selectedFormat: format, result: null },
    ),
  onDownloadCertificate: (kind) => {
    const res = offlineVerifierState.result;
    if (res === null) return;
    const base = `sjcad-verify-${res.report.machineProfileId}`;
    const meta =
      kind === 'json'
        ? ([`${base}.json`, res.certificate.json, 'application/json;charset=utf-8'] as const)
        : kind === 'md'
          ? ([`${base}.md`, res.certificate.markdown, 'text/markdown;charset=utf-8'] as const)
          : ([`${base}.html`, res.certificate.html, 'text/html;charset=utf-8'] as const);
    exportArtifact(meta[0], meta[1], meta[2]);
  },
  onDownloadOverlaySvg: () => {
    const res = offlineVerifierState.result;
    if (res?.overlaySvg !== null && res?.overlaySvg !== undefined) {
      exportArtifact(`sjcad-overlay-${res.report.machineProfileId}.svg`, res.overlaySvg, 'image/svg+xml;charset=utf-8');
    }
  },
  onGenerateCoupon: (couponId) =>
    runOfflineVerifierTask(
      () => workerClient.generateCalibrationCoupon({ couponId }),
      (coupon) => {
        exportArtifact(coupon.filename, coupon.payloadBytes ?? coupon.payloadText ?? '', coupon.mimeType);
        return { lastCoupon: coupon };
      },
    ),
});

const sketchAdvancedPopover = new SketchAdvancedPopover({
  onClose: () => {
    sketchAdvancedPopover.setOpen(false);
    renderAll();
  },
  onSelectTool: (tool: SketchToolId) => {
    sketchSession.setTool(tool);
  },
  onChangePolygonOptions: (sides, mode) => {
    sketchSession.setPolygonOptions(sides, mode);
  },
  onChangeFilletRadius: (radiusMm) => {
    sketchSession.setFilletRadiusMm(radiusMm);
  },
  onApplyFillet: (radiusMm) => {
    sketchSession.applyFilletSelected(radiusMm);
  },
  onApplyOffset: (distanceMm) => {
    sketchSession.applyOffset(distanceMm);
  },
  onApplyMirror: () => {
    sketchSession.applyMirror();
  },
  onApplyLinearPattern: ({ count, spacingMm, dx, dy }) => {
    sketchSession.applyLinearPattern({
      count,
      spacingMm,
      direction: [dx, dy],
    });
  },
  onApplyCircularPattern: ({ count, cx, cy }) => {
    sketchSession.applyCircularPattern({
      count,
      center: [cx, cy],
    });
  },
  onProjectBodyEdges: (featureId) => {
    if (state.sketchMode !== 'editing' || featureId === null) {
      return;
    }
    void workerClient
      .inspectEdges(featureId)
      .then((edges) => {
        sketchSession.projectEdges(edges);
      })
      .catch((error: unknown) => {
        console.error('Project 3D edges failed:', error);
      });
  },
  onAddVectorText: ({ text, heightMm, originX, originY, mode }) => {
    sketchSession.addVectorText({
      text,
      heightMm,
      origin: [originX, originY],
      mode,
    });
  },
  onApplyConstraint: (kind) => {
    sketchSession.applyConstraint(kind);
  },
  canApplyConstraint: (kind) => sketchSession.canApplyConstraint(kind),
});

const featureTree = new FeatureTreePanel({
  onSelectFeature: (id) => selectFeature(id),
  onEditFeature: (id) => openEditPropertyManager(id),
  onDeleteFeature: (id) => dispatchCommand({ type: 'DELETE_FEATURE', featureId: id }),
  onToggleFeatureVisibility: (id) =>
    dispatchCommand({ type: 'TOGGLE_FEATURE_VISIBILITY', featureId: id }),
  onToggleFeatureSuppressed: (id) =>
    dispatchCommand({ type: 'SET_FEATURE_SUPPRESSED', featureId: id }),
  onToggleOriginPlane: (plane) => toggleOriginPlane(plane),
  onPickOriginPlane: (plane) => pickOriginPlaneFromTree(plane),
  onPickDatumPlane: (featureId) => pickDatumPlaneFromTree(featureId),
});

const propertyManager = new PropertyManagerPanel({
  onDraftChange: (draft) => {
    const editingId =
      state.leftPanel.kind === 'property-manager' ? state.leftPanel.featureId : null;
    viewport?.setFaultyEdgeHighlights(null, []);
    updatePreviewForDraft(draft, editingId);
    setState((prev) => ({
      ...prev,
      leftPanel:
        prev.leftPanel.kind === 'property-manager'
          ? { ...prev.leftPanel, draft, error: null, errorCode: null }
          : prev.leftPanel,
    }));
  },
  onConfirm: () => handleConfirmPropertyManager(),
  onCancel: () => closePropertyManager(),
});

const timeline = new ParametricTimelineBar({
  onSelectFeature: (id) => selectFeature(id),
  onEditFeature: (id) => openEditPropertyManager(id),
  onSetRollback: (featureId) => dispatchCommand({ type: 'SET_ROLLBACK', featureId }, true),
  onReorderFeature: (featureId, targetIndex) =>
    dispatchCommand({ type: 'REORDER_FEATURE', featureId, targetIndex }),
});

const viewCube = new ViewCubeGizmo({
  onSelectPreset: (preset) => viewport?.setPresetView(preset),
});

const viewportControls = new ViewportControlsBar({
  onFitAll: () => viewport?.fitAll(),
  onSetDisplayMode: (mode) => setDisplayMode(mode),
});

// Plane/Face Pick Mode banner
const planePickTextEl = createEl('span', {
  className: 'sketch-pick-banner-text',
  text: 'Select a planar face, Datum Plane, or Origin plane',
});
const planePickCancelBtn = createEl('button', {
  className: 'sketch-pick-banner-cancel',
  text: 'Cancel',
  testId: 'sketch-pick-banner-cancel-btn',
  attrs: { type: 'button' },
});
planePickCancelBtn.addEventListener('click', () => handleCancelSketch());

const planePickBanner = createEl(
  'div',
  {
    className: 'sketch-pick-banner',
    testId: 'sketch-pick-banner',
    dataset: { hoverKind: 'none' },
  },
  createEl('span', { className: 'sketch-pick-banner-tag', text: 'PICK PLANE' }),
  planePickTextEl,
  planePickCancelBtn,
);
planePickBanner.hidden = true;

// Non-crashing Document Alert Banner (invalid/future-version open or corrupt autosave recovery)
const documentAlertCodeEl = createEl('span', { className: 'document-alert-code' });
const documentAlertTextEl = createEl('span', { className: 'document-alert-text' });
const documentAlertDismissBtn = createEl('button', {
  className: 'document-alert-dismiss',
  text: 'Dismiss',
  testId: 'document-alert-dismiss',
  attrs: { type: 'button', 'aria-label': 'Dismiss document alert' },
});
documentAlertDismissBtn.addEventListener('click', () => {
  setState((prev) => ({ ...prev, documentAlert: null }));
});

const documentAlertBanner = createEl(
  'div',
  {
    className: 'document-alert-banner',
    testId: 'document-alert-banner',
    attrs: { role: 'alert' },
  },
  documentAlertCodeEl,
  documentAlertTextEl,
  documentAlertDismissBtn,
);
documentAlertBanner.hidden = true;

// Assemble DOM Shell
const sidebar = createEl(
  'aside',
  { className: 'workbench-sidebar', attrs: { 'aria-label': 'FeatureManager and PropertyManager' } },
  featureTree.element,
  propertyManager.element,
);

const viewportStage = createEl(
  'main',
  { className: 'viewport-stage' },
  canvas,
  documentAlertBanner,
  planePickBanner,
  viewCube.element,
  viewportControls.element,
);

appRoot.append(ribbon.element, sidebar, viewportStage, timeline.element);

// Initialize Three.js Viewport after canvas is mounted in layout
viewport = new CadViewport(canvas);
sketchOverlay = new SketchOverlayLayer(viewport, sketchSession);
// Mount SVG & sibling dimension layer directly above canvas (below ViewCube and ViewportControls in DOM stacking)
canvas.insertAdjacentElement('afterend', sketchOverlay.svgElement);
sketchOverlay.svgElement.insertAdjacentElement('afterend', sketchOverlay.dimensionLayerElement);
viewportStage.append(
  sketchOverlay.dofBadgeElement,
  sketchOverlay.cursorReadoutElement,
  sketchOverlay.statusToastElement,
  sketchAdvancedPopover.element,
  studioDrawer.element,
  surfaceAnalysisPanel.element,
  assemblyPanel.element,
  machineryPanel.element,
  horologyPanel.element,
  camPanel.element,
  calibrationPanel.element,
  offlineVerifierPanel.element,
  leatherDfmPanel.element,
);

const detachDropZone = attachDocumentDropZone(viewportStage, {
  onFile: (opened) => handleOpenedDocumentFile(opened),
  onInvalidFile: (_filename, reason) => {
    setState((prev) => ({
      ...prev,
      documentAlert: { code: 'UNSUPPORTED_DROP_FILE', message: reason },
    }));
  },
});
attachLaunchQueueConsumer((opened) => handleOpenedDocumentFile(opened));

viewport.onCameraChange((pose) => viewCube.updatePose(pose));
viewport.onSketchViewChange(() => sketchOverlay?.refreshProjection());
viewport.onFeatureSelect((featureId) => {
  if (featureId !== null) {
    selectFeature(featureId);
  }
});
viewport.onAssemblyInstanceSelect((instanceId) => {
  setAssemblyState((prev) => ({ ...prev, selectedPathKey: instanceId }));
});

function renderAll(): void {
  ribbon.render(state);
  sketchAdvancedPopover.render(state);
  studioDrawer.render(state, studioState);
  surfaceAnalysisPanel.render(state, surfaceAnalysisState);
  assemblyPanel.render(assemblyState, state.displayUnit);
  machineryPanel.render(
    {
      ...machineryState,
      calibratedAlloyKFactors: calibrationState.profile.sheetMetal?.alloyKFactors,
    },
    state.displayUnit,
  );
  horologyPanel.render(horologyState, state.displayUnit);
  camPanel.render(camState, state.displayUnit);
  calibrationPanel.render(calibrationState, state.displayUnit);
  offlineVerifierPanel.render({ ...offlineVerifierState, displayUnit: state.displayUnit });
  leatherDfmPanel.render({ ...leatherDfmState, displayUnit: state.displayUnit });
  const showingPm = state.leftPanel.kind === 'property-manager';
  featureTree.element.hidden = showingPm;
  propertyManager.element.hidden = !showingPm;
  if (showingPm) {
    propertyManager.render(state.leftPanel, state.busy, state.evaluation, state.displayUnit);
  } else {
    featureTree.render(state);
  }
  timeline.render(state);
  viewportControls.render(state);
  planePickBanner.hidden = state.sketchMode !== 'picking-plane';
  if (state.documentAlert === null) {
    documentAlertBanner.hidden = true;
    delete documentAlertBanner.dataset['errorCode'];
  } else {
    documentAlertBanner.hidden = false;
    documentAlertBanner.dataset['errorCode'] = state.documentAlert.code;
    documentAlertCodeEl.textContent = state.documentAlert.code;
    documentAlertTextEl.textContent = state.documentAlert.message;
  }
}

// Global CAD Keyboard Shortcuts
window.addEventListener('keydown', (event: KeyboardEvent) => {
  const target = event.target as HTMLElement | null;
  const inInput =
    target !== null &&
    (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');

  const mod = event.ctrlKey || event.metaKey;
  const key = event.key.toLowerCase();

  if (mod && key === 's') {
    event.preventDefault();
    handleSaveDocument();
    return;
  }

  if (event.key === 'Escape') {
    const closeHandlers: readonly [boolean, () => void][] = [
      [leatherDfmState.open, closeLeatherDfmPanel],
      [offlineVerifierState.open, () => setOfflineVerifierState((p) => ({ ...p, open: false }))],
      [calibrationState.open, () => setCalibrationState((p) => ({ ...p, open: false }))],
      [camState.open, closeCamPanel],
      [horologyState.open, closeHorologyPanel],
      [
        machineryState.open,
        () => {
          if (machineryState.sheetMetalPreview !== null) {
            viewport?.clearAssemblyScene();
            void workerClient.clearSheetMetalPreview().catch(() => {});
          }
          setMachineryState((p) => ({ ...p, open: false, sheetMetalPreview: null }));
        },
      ],
      [assemblyState.open, () => setAssemblyState((p) => ({ ...p, open: false }))],
      [surfaceAnalysisState.open, () => setSurfaceAnalysisState((p) => ({ ...p, open: false }))],
      [studioState.open, closeStudioDrawer],
      [state.leftPanel.kind === 'property-manager', closePropertyManager],
      [state.sketchMode === 'picking-plane', handleCancelSketch],
    ];
    for (const [isOpen, close] of closeHandlers) {
      if (isOpen) {
        event.preventDefault();
        close();
        return;
      }
    }
    if (state.sketchMode === 'editing') {
      event.preventDefault();
      if (sketchAdvancedPopover.isOpen()) {
        sketchAdvancedPopover.setOpen(false);
        renderAll();
        return;
      }
      sketchSession.handleEscape();
      return;
    }
  }

  if (inInput) {
    return;
  }

  if (mod) {
    if (key === 'z' && !event.shiftKey) {
      event.preventDefault();
      handleUndoAction();
      return;
    }
    if (key === 'y' || (key === 'z' && event.shiftKey)) {
      event.preventDefault();
      handleRedoAction();
      return;
    }
    return;
  }

  if (state.sketchMode === 'editing') {
    if (event.key === 'Enter') {
      if (sketchSession.commitActiveSpline()) {
        event.preventDefault();
        return;
      }
    }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      sketchSession.deleteSelected();
      return;
    }
    const toolKeyMap: Record<string, SketchToolId> = {
      s: 'select',
      l: 'line',
      r: 'rectangle',
      c: 'circle',
      a: 'arc',
      p: 'point',
      d: 'dimension',
    };
    const mappedTool = toolKeyMap[key];
    if (mappedTool !== undefined) sketchSession.setTool(mappedTool);
    else if (key === 'x') sketchSession.toggleConstruction();
    else if (key === 'n') viewport?.alignNormalToSketch();
  }
});

async function bootstrap(): Promise<void> {
  renderAll();
  const catalogHydrationPromise = ensureMainCatalogsHydrated();
  void calibrationStore
    .load()
    .then((profile) => {
      calibrationState = { ...calibrationState, profile };
      renderAll();
    })
    .catch(() => {
      // Keep default calibration profile if IndexedDB is unavailable.
    });
  try {
    const savedJson = await autosaveStore.load();
    if (savedJson !== null) {
      try {
        const [evaluation] = await Promise.all([
          workerClient.init([], undefined, undefined, savedJson),
          catalogHydrationPromise,
        ]);
        applyEvaluation(evaluation, { persist: false, autosaveState: 'recovered' });
        if (pendingLaunchFile !== null) {
          const queued = pendingLaunchFile;
          pendingLaunchFile = null;
          loadDocumentFromText(queued.text, queued.handle);
        }
        return;
      } catch (recoveryError: unknown) {
        await autosaveStore.clear();
        const detail =
          recoveryError instanceof Error ? recoveryError.message : String(recoveryError);
        const [evaluation] = await Promise.all([
          workerClient.init(INITIAL_FEATURES, 'Part1'),
          catalogHydrationPromise,
        ]);
        state = {
          ...state,
          documentAlert: {
            code: 'AUTOSAVE_RECOVERY_FAILED',
            message: `Autosave recovery failed (${detail}). Loaded a clean default document.`,
          },
        };
        applyEvaluation(evaluation, { persist: false, autosaveState: 'idle' });
        return;
      }
    }

    const [evaluation] = await Promise.all([
      workerClient.init(INITIAL_FEATURES, 'Part1'),
      catalogHydrationPromise,
    ]);
    applyEvaluation(evaluation, { persist: false, autosaveState: 'idle' });
    if (pendingLaunchFile !== null) {
      const queued = pendingLaunchFile;
      pendingLaunchFile = null;
      loadDocumentFromText(queued.text, queued.handle);
    }
  } catch (error: unknown) {
    const webglStatus = viewport?.getWebGlStatus() ?? {
      ok: false,
      errorCode: -1,
      contextLost: false,
    };
    setState((prev) => ({
      ...prev,
      appStatus: 'error',
      busy: false,
      webglStatus,
    }));
    console.error(error);
  }
}

window.addEventListener('beforeunload', () => {
  detachDropZone();
  hoverHelp?.dispose();
  sketchOverlay?.dispose();
  viewport?.dispose();
  void workerClient.dispose();
});

void bootstrap();
void registerServiceWorker();
