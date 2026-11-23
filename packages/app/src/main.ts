import './styles.css';
import type {
  DocumentCommand,
  DocumentEvaluation,
  FeatureId,
  FeatureInput,
  PrimitiveKind,
  StepSchema,
} from '@sjcad/kernel';
import { CadViewport, type DisplayMode } from './viewport/viewport.js';
import type { OriginPlaneId } from './viewport/reference-geometry.js';
import { CadWorkerClient } from './worker/cad-client.js';
import { createEl } from './ui/dom.js';
import { FeatureTreePanel } from './ui/feature-tree.js';
import { PropertyManagerPanel } from './ui/property-manager.js';
import { RibbonBar } from './ui/ribbon.js';
import {
  computeDefaultDraft,
  createDraftFromFeature,
  reconcileSelectedFeature,
  validateDraft,
  type PrimitiveDraft,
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
  activeTab: 'solid',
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

const workerClient = new CadWorkerClient();
let viewport: CadViewport | null = null;

function setState(updater: (prev: WorkbenchState) => WorkbenchState): void {
  state = updater(state);
  renderAll();
}

function updatePreviewForDraft(draft: PrimitiveDraft | null): void {
  if (viewport === null) {
    return;
  }
  if (draft === null) {
    viewport.setPreviewPrimitive(null);
    return;
  }
  const result = validateDraft(draft);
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
  if (state.appStatus !== 'ready' || state.busy) {
    return;
  }
  const draft = computeDefaultDraft(kind, state.evaluation);
  const sessionKey = `create-${kind}-${String(pmSessionCounter++)}`;
  updatePreviewForDraft(draft);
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

function openEditPropertyManager(featureId: FeatureId): void {
  if (state.appStatus !== 'ready' || state.busy || state.evaluation === null) {
    return;
  }
  const feature = state.evaluation.features.find((f) => f.id === featureId);
  if (feature === undefined) {
    return;
  }
  const draft = createDraftFromFeature(feature);
  if (draft === null) {
    return;
  }
  const sessionKey = `edit-${feature.id}-${String(pmSessionCounter++)}`;
  updatePreviewForDraft(draft);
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
    },
  }));
  viewport?.setSelectedFeature(feature.id);
}

function applyEvaluation(evaluation: DocumentEvaluation): void {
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

  setState((prev) => ({
    ...prev,
    appStatus: 'ready',
    busy: false,
    evaluation,
    selectedFeatureId: nextSelected,
    webglStatus,
  }));
}

async function runWorkerEvaluation(
  operation: () => Promise<DocumentEvaluation>,
  closePmOnSuccess = false,
): Promise<void> {
  if (state.busy) {
    return;
  }
  setState((prev) => ({ ...prev, busy: true }));
  try {
    const evaluation = await operation();
    if (closePmOnSuccess) {
      updatePreviewForDraft(null);
      state = { ...state, leftPanel: { kind: 'tree' } };
    }
    applyEvaluation(evaluation);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    setState((prev) => ({
      ...prev,
      busy: false,
      leftPanel:
        prev.leftPanel.kind === 'property-manager'
          ? { ...prev.leftPanel, error: message }
          : prev.leftPanel,
    }));
    console.error(error);
  }
}

function dispatchCommand(command: DocumentCommand, closePmOnSuccess = false): void {
  void runWorkerEvaluation(() => workerClient.execute(command), closePmOnSuccess);
}

function handleConfirmPropertyManager(): void {
  if (state.leftPanel.kind !== 'property-manager' || state.busy) {
    return;
  }
  const panel = state.leftPanel;
  const validation = validateDraft(panel.draft);
  if (!validation.ok) {
    setState((prev) => ({
      ...prev,
      leftPanel:
        prev.leftPanel.kind === 'property-manager'
          ? { ...prev.leftPanel, error: validation.error }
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

function triggerStepDownload(filename: string, stepText: string): void {
  try {
    const blob = new Blob([stepText], { type: 'application/step;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    // Non-fatal in constrained contexts; verification status still updates.
  }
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
      triggerStepDownload(`${partName}.step`, stepText);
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

// Instantiate UI Components
const ribbon = new RibbonBar({
  onSelectTab: (tab: RibbonTab) => setState((prev) => ({ ...prev, activeTab: tab })),
  onStartCreate: (kind: PrimitiveKind) => openCreatePropertyManager(kind),
  onUndo: () => {
    if (state.evaluation?.canUndo && !state.busy) {
      void runWorkerEvaluation(() => workerClient.undo(), true);
    }
  },
  onRedo: () => {
    if (state.evaluation?.canRedo && !state.busy) {
      void runWorkerEvaluation(() => workerClient.redo(), true);
    }
  },
  onExportStep: () => handleExportStep(false),
  onQuickExportStep: () => handleExportStep(true),
  onChangeExportSchema: (exportSchema: StepSchema) =>
    setState((prev) => ({ ...prev, exportSchema })),
  onChangeExportScope: (exportScope: StepExportScope) =>
    setState((prev) => ({ ...prev, exportScope })),
});

const featureTree = new FeatureTreePanel({
  onSelectFeature: (id) => selectFeature(id),
  onEditFeature: (id) => openEditPropertyManager(id),
  onDeleteFeature: (id) => dispatchCommand({ type: 'DELETE_FEATURE', featureId: id }),
  onToggleFeatureVisibility: (id) =>
    dispatchCommand({ type: 'TOGGLE_FEATURE_VISIBILITY', featureId: id }),
  onToggleOriginPlane: (plane) => toggleOriginPlane(plane),
});

const propertyManager = new PropertyManagerPanel({
  onDraftChange: (draft) => {
    updatePreviewForDraft(draft);
    setState((prev) => ({
      ...prev,
      leftPanel:
        prev.leftPanel.kind === 'property-manager'
          ? { ...prev.leftPanel, draft, error: null }
          : prev.leftPanel,
    }));
  },
  onConfirm: () => handleConfirmPropertyManager(),
  onCancel: () => closePropertyManager(),
});

const timeline = new ParametricTimelineBar({
  onSelectFeature: (id) => selectFeature(id),
  onEditFeature: (id) => openEditPropertyManager(id),
});

const viewCube = new ViewCubeGizmo({
  onSelectPreset: (preset) => viewport?.setPresetView(preset),
});

const viewportControls = new ViewportControlsBar({
  onFitAll: () => viewport?.fitAll(),
  onSetDisplayMode: (mode) => setDisplayMode(mode),
});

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
  viewCube.element,
  viewportControls.element,
);

appRoot.append(ribbon.element, sidebar, viewportStage, timeline.element);

// Initialize Three.js Viewport after canvas is mounted in layout
viewport = new CadViewport(canvas);
viewport.onCameraChange((pose) => viewCube.updatePose(pose));
viewport.onFeatureSelect((featureId) => {
  if (featureId !== null) {
    selectFeature(featureId);
  }
});

function renderAll(): void {
  ribbon.render(state);
  const showingPm = state.leftPanel.kind === 'property-manager';
  featureTree.element.hidden = showingPm;
  propertyManager.element.hidden = !showingPm;
  if (showingPm) {
    propertyManager.render(state.leftPanel, state.busy);
  } else {
    featureTree.render(state);
  }
  timeline.render(state);
  viewportControls.render(state);
}

// Global CAD Keyboard Shortcuts (Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z / Escape)
window.addEventListener('keydown', (event: KeyboardEvent) => {
  const target = event.target as HTMLElement | null;
  const inInput =
    target !== null &&
    (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');

  if (event.key === 'Escape' && state.leftPanel.kind === 'property-manager') {
    event.preventDefault();
    closePropertyManager();
    return;
  }

  if (inInput) {
    return;
  }

  const mod = event.ctrlKey || event.metaKey;
  if (!mod) {
    return;
  }

  const key = event.key.toLowerCase();
  if (key === 'z' && !event.shiftKey) {
    if (state.evaluation?.canUndo && !state.busy) {
      event.preventDefault();
      void runWorkerEvaluation(() => workerClient.undo(), true);
    }
  } else if (key === 'y' || (key === 'z' && event.shiftKey)) {
    if (state.evaluation?.canRedo && !state.busy) {
      event.preventDefault();
      void runWorkerEvaluation(() => workerClient.redo(), true);
    }
  }
});

async function bootstrap(): Promise<void> {
  renderAll();
  try {
    const evaluation = await workerClient.init(INITIAL_FEATURES, 'Part1');
    applyEvaluation(evaluation);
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
  viewport?.dispose();
  void workerClient.dispose();
});

void bootstrap();
