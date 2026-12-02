import type {
  DisplayUnit,
  PrecisionProfileId,
  PrimitiveKind,
  StepSchema,
} from '@sjcad/kernel';
import type { GeometricConstraintKind, SketchToolId } from '../sketch/sketch-session.js';
import { createEl, createIcon, type IconName } from './dom.js';
import { getUiSelectOptions } from './panel-helpers.js';
import {
  RIBBON_TABS,
  displayUnitLabel,
  formatBoundingBoxDimensions,
  formatVolume,
  type AutosaveState,
  type RibbonTab,
  type StepExportScope,
  type WorkbenchState,
} from './state.js';

export const RIBBON_TAB_SPECS: readonly { readonly tab: RibbonTab; readonly label: string }[] = [
  { tab: 'solid', label: 'SOLID' },
  { tab: 'sketch', label: 'SKETCH' },
  { tab: 'leather', label: 'LEATHER' },
  { tab: 'assembly', label: 'ASSEMBLY' },
  { tab: 'machinery', label: 'MACHINERY' },
  { tab: 'horology', label: 'HOROLOGY' },
  { tab: 'cam', label: 'CAM' },
  { tab: 'inspect', label: 'INSPECT' },
  { tab: 'export', label: 'EXPORT' },
];

export interface RibbonCallbacks {
  readonly onSelectTab: (tab: RibbonTab) => void;
  readonly onNewDocument: () => void;
  readonly onOpenDocumentFile: (file: File) => void;
  readonly onOpenDocumentRequest?: () => boolean;
  readonly onSaveDocument: () => void;
  readonly onSelectShopOutputFolder?: () => void;
  readonly getShopOutputFolderName?: () => string | null;
  readonly onStartCreate: (kind: PrimitiveKind) => void;
  readonly onStartCreateExtrude: () => void;
  readonly onStartCreateRevolve: () => void;
  readonly onStartCreateFillet: () => void;
  readonly onStartCreateChamfer: () => void;
  readonly onStartCreateShell: () => void;
  readonly onStartCreateBoolean: () => void;
  readonly onStartCreateDatumPlane: () => void;
  readonly onStartCreateDatumAxis: () => void;
  readonly onStartCreateMirror: () => void;
  readonly onStartCreateLinearPattern: () => void;
  readonly onStartCreateCircularPattern: () => void;
  readonly onStartCreateLoft: () => void;
  readonly onStartCreateSweep: () => void;
  readonly onStartCreateHole?: () => void;
  readonly onStartCreateDraft?: () => void;
  readonly onStartCreateRib?: () => void;
  readonly onStartCreateSplitBody?: () => void;
  readonly onStartCreateScaleBody?: () => void;
  readonly onStartCreateMoveCopyBody?: () => void;
  readonly onToggleSurfaceAnalysisPanel?: () => void;
  readonly isSurfaceAnalysisPanelOpen?: () => boolean;
  readonly onToggleAssemblyPanel?: () => void;
  readonly isAssemblyPanelOpen?: () => boolean;
  readonly onToggleMachineryPanel?: () => void;
  readonly isMachineryPanelOpen?: () => boolean;
  readonly onToggleHorologyPanel?: () => void;
  readonly isHorologyPanelOpen?: () => boolean;
  readonly onToggleCamPanel?: () => void;
  readonly isCamPanelOpen?: () => boolean;
  readonly onToggleCalibrationPanel?: () => void;
  readonly isCalibrationPanelOpen?: () => boolean;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
  readonly onExportStep: () => void;
  readonly onQuickExportStep: () => void;
  readonly onChangeExportSchema: (schema: StepSchema) => void;
  readonly onChangeExportScope: (scope: StepExportScope) => void;
  readonly onChangePrecisionProfile: (profile: PrecisionProfileId) => void;
  readonly onChangeDisplayUnit: (unit: DisplayUnit) => void;
  readonly onNewSketch: () => void;
  readonly onFinishSketch: () => void;
  readonly onCancelSketch: () => void;
  readonly onNormalToSketch: () => void;
  readonly onSelectSketchTool: (tool: SketchToolId) => void;
  readonly onToggleSketchConstruction: () => void;
  readonly onApplySketchConstraint: (kind: GeometricConstraintKind) => void;
  readonly canApplySketchConstraint: (kind: GeometricConstraintKind) => boolean;
  readonly onToggleSketchAdvancedPopover: () => void;
  readonly isSketchAdvancedPopoverOpen: () => boolean;
  readonly onOpenStudioDrawer?: (tab: 'params' | 'unroll' | 'leather' | 'export2d') => void;
  readonly getActiveStudioTab?: () => 'params' | 'unroll' | 'leather' | 'export2d' | null;
  readonly onToggleHoverHelp?: () => void;
  readonly isHoverHelpEnabled?: () => boolean;
}

type CoreSketchToolId = 'select' | 'line' | 'rectangle' | 'circle' | 'arc' | 'point' | 'dimension';

type CoreConstraintKind = Exclude<GeometricConstraintKind, 'symmetric' | 'collinear' | 'g2'>;

function getConstraintButtonDefs(): readonly {
  readonly kind: CoreConstraintKind;
  readonly glyph: string;
  readonly title: string;
}[] {
  return getUiSelectOptions<CoreConstraintKind>('ribbon-constraint-defs').map(({ value, label }) => {
    const sep = label.indexOf('|');
    return {
      kind: value,
      glyph: sep === -1 ? label : label.slice(0, sep),
      title: sep === -1 ? label : label.slice(sep + 1),
    };
  });
}

function autosaveStatusLabel(state: AutosaveState): string {
  switch (state) {
    case 'idle':
      return 'Ready';
    case 'saving':
      return 'Saving…';
    case 'saved':
      return 'Saved';
    case 'recovered':
      return 'Recovered';
    case 'error':
      return 'Autosave error';
  }
}

export class RibbonBar {
  readonly element: HTMLElement;
  readonly #callbacks: RibbonCallbacks;
  readonly #docTitleEl: HTMLSpanElement;
  readonly #fileNewBtn: HTMLButtonElement;
  readonly #fileOpenBtn: HTMLButtonElement;
  readonly #fileOpenInput: HTMLInputElement;
  readonly #fileSaveBtn: HTMLButtonElement;
  readonly #autosaveStatusEl: HTMLSpanElement;
  readonly #statusBadgeEl: HTMLSpanElement;
  readonly #precisionSelect: HTMLSelectElement;
  readonly #displayUnitSelect: HTMLSelectElement;
  readonly #quickUndoBtn: HTMLButtonElement;
  readonly #quickRedoBtn: HTMLButtonElement;
  readonly #quickExportBtn: HTMLButtonElement;
  readonly #hoverHelpToggleBtn: HTMLButtonElement;
  readonly #tabButtons: Record<RibbonTab, HTMLButtonElement>;
  readonly #panels: Record<RibbonTab, HTMLDivElement>;

  readonly #createBoxBtn: HTMLButtonElement;
  readonly #createCylinderBtn: HTMLButtonElement;
  readonly #createSphereBtn: HTMLButtonElement;
  readonly #createExtrudeBtn: HTMLButtonElement;
  readonly #createRevolveBtn: HTMLButtonElement;
  readonly #createFilletBtn: HTMLButtonElement;
  readonly #createChamferBtn: HTMLButtonElement;
  readonly #createShellBtn: HTMLButtonElement;
  readonly #createBooleanBtn: HTMLButtonElement;
  readonly #createDatumPlaneBtn: HTMLButtonElement;
  readonly #createDatumAxisBtn: HTMLButtonElement;
  readonly #createMirrorBtn: HTMLButtonElement;
  readonly #createLinearPatternBtn: HTMLButtonElement;
  readonly #createCircularPatternBtn: HTMLButtonElement;
  readonly #createLoftBtn: HTMLButtonElement;
  readonly #createSweepBtn: HTMLButtonElement;
  readonly #createHoleBtn: HTMLButtonElement;
  readonly #createDraftBtn: HTMLButtonElement;
  readonly #createRibBtn: HTMLButtonElement;
  readonly #createSplitBodyBtn: HTMLButtonElement;
  readonly #createScaleBodyBtn: HTMLButtonElement;
  readonly #createMoveCopyBodyBtn: HTMLButtonElement;
  readonly #openSurfaceAnalysisBtn: HTMLButtonElement;
  readonly #openAssemblyBtn: HTMLButtonElement;
  readonly #openMachineryBtn: HTMLButtonElement;
  readonly #openHorologyBtn: HTMLButtonElement;
  readonly #openCamBtn: HTMLButtonElement;
  readonly #ribbonUndoBtn: HTMLButtonElement;
  readonly #ribbonRedoBtn: HTMLButtonElement;

  // Sketch Ribbon controls
  readonly #sketchNewBtn: HTMLButtonElement;
  readonly #sketchFinishBtn: HTMLButtonElement;
  readonly #sketchCancelBtn: HTMLButtonElement;
  readonly #sketchNormalToBtn: HTMLButtonElement;
  readonly #sketchToolButtons: Record<CoreSketchToolId, HTMLButtonElement>;
  readonly #sketchConstructionBtn: HTMLButtonElement;
  readonly #sketchConstraintButtons: Record<CoreConstraintKind, HTMLButtonElement>;
  readonly #sketchAdvancedBtn: HTMLButtonElement;
  readonly #sketchSplineControlBtn: HTMLButtonElement;
  readonly #sketchSplineFitBtn: HTMLButtonElement;
  readonly #sketchG2Btn: HTMLButtonElement;

  readonly #inspectTotalVolume: HTMLSpanElement;
  readonly #inspectSelectedVolume: HTMLSpanElement;
  readonly #inspectBoundingBoxLabel: HTMLSpanElement;
  readonly #inspectBoundingBox: HTMLSpanElement;
  readonly #inspectMeshStats: HTMLSpanElement;
  readonly #inspectFeatureCount: HTMLSpanElement;
  readonly #inspectOpenParamsBtn: HTMLButtonElement;
  readonly #inspectOpenCalibrationBtn: HTMLButtonElement;
  readonly #inspectOpenUnrollBtn: HTMLButtonElement;
  readonly #inspectOpenLeatherBtn: HTMLButtonElement;
  readonly #inspectOpenExport2dBtn: HTMLButtonElement;
  readonly #fileShopFolderBtn: HTMLButtonElement;

  readonly #exportSchemaSelect: HTMLSelectElement;
  readonly #exportScopeSelect: HTMLSelectElement;
  readonly #exportStepBtn: HTMLButtonElement;
  readonly #stepStatusEl: HTMLSpanElement;

  constructor(callbacks: RibbonCallbacks) {
    this.#callbacks = callbacks;
    this.element = createEl('header', { className: 'workbench-header' });

    // 1. Quick-Access Title Bar
    const brandGroup = createEl(
      'div',
      { className: 'header-brand' },
      createIcon('part', 18),
      createEl('span', { className: 'brand-name', text: 'SJ Cad' }),
      createEl('span', { className: 'brand-divider', text: '/' }),
    );
    this.#docTitleEl = createEl('span', { className: 'doc-title', text: 'Part1' });
    brandGroup.append(this.#docTitleEl);

    this.#fileNewBtn = createEl(
      'button',
      {
        className: 'quick-file-btn',
        title: 'New document',
        testId: 'file-new-btn',
        attrs: { type: 'button' },
      },
      createIcon('file-new', 13),
      createEl('span', { text: 'New' }),
    );
    this.#fileNewBtn.addEventListener('click', () => callbacks.onNewDocument());

    this.#fileOpenInput = createEl('input', {
      className: 'visually-hidden-file-input',
      testId: 'file-open-input',
      attrs: {
        type: 'file',
        accept: '.sjcad.json,.json,application/json',
        'aria-label': 'Open SJ Cad document file',
      },
    });
    this.#fileOpenInput.addEventListener('change', () => {
      const file = this.#fileOpenInput.files?.[0];
      this.#fileOpenInput.value = '';
      if (file !== undefined) {
        callbacks.onOpenDocumentFile(file);
      }
    });

    this.#fileOpenBtn = createEl(
      'button',
      {
        className: 'quick-file-btn',
        title: 'Open .sjcad.json document',
        testId: 'file-open-btn',
        attrs: { type: 'button' },
      },
      createIcon('file-open', 13),
      createEl('span', { text: 'Open' }),
    );
    this.#fileOpenBtn.addEventListener('click', () => {
      if (callbacks.onOpenDocumentRequest?.() !== true) {
        this.#fileOpenInput.click();
      }
    });

    this.#fileSaveBtn = createEl(
      'button',
      {
        className: 'quick-file-btn',
        title: 'Save .sjcad.json document (Ctrl+S)',
        testId: 'file-save-btn',
        attrs: { type: 'button' },
      },
      createIcon('file-save', 13),
      createEl('span', { text: 'Save' }),
    );
    this.#fileSaveBtn.addEventListener('click', () => callbacks.onSaveDocument());

    this.#autosaveStatusEl = createEl('span', {
      className: 'autosave-status-pill',
      text: 'Ready',
      testId: 'autosave-status',
      dataset: { autosaveState: 'idle' },
    });

    const fileGroup = createEl(
      'div',
      { className: 'header-file-actions' },
      this.#fileNewBtn,
      this.#fileOpenBtn,
      this.#fileOpenInput,
      this.#fileSaveBtn,
      this.#autosaveStatusEl,
    );

    const headerLeft = createEl('div', { className: 'header-left-group' }, brandGroup, fileGroup);

    this.#precisionSelect = createEl(
      'select',
      {
        className: 'cad-select cad-select-compact',
        testId: 'precision-profile-select',
        title: 'Domain Precision Profile',
        attrs: { 'aria-label': 'Precision Profile' },
      },
      createEl('option', { text: 'Machining (1 µm)', attrs: { value: 'machining' } }),
      createEl('option', { text: 'Horology (0.1 µm)', attrs: { value: 'horology' } }),
      createEl('option', { text: 'Leather (0.05 mm)', attrs: { value: 'leather' } }),
    );
    this.#precisionSelect.addEventListener('change', () => {
      callbacks.onChangePrecisionProfile(this.#precisionSelect.value as PrecisionProfileId);
    });

    this.#displayUnitSelect = createEl(
      'select',
      {
        className: 'cad-select cad-select-compact cad-select-unit',
        testId: 'display-unit-select',
        title: 'Presentational Display Unit (canonical kernel remains mm)',
        attrs: { 'aria-label': 'Display Unit' },
      },
      createEl('option', { text: 'mm', attrs: { value: 'mm' } }),
      createEl('option', { text: 'µm', attrs: { value: 'um' } }),
      createEl('option', { text: 'in', attrs: { value: 'in' } }),
    );
    this.#displayUnitSelect.addEventListener('change', () => {
      callbacks.onChangeDisplayUnit(this.#displayUnitSelect.value as DisplayUnit);
    });

    this.#quickUndoBtn = createEl(
      'button',
      {
        className: 'icon-btn',
        title: 'Undo (Ctrl+Z)',
        testId: 'quick-undo-btn',
        attrs: { type: 'button', 'aria-label': 'Undo' },
      },
      createIcon('undo', 15),
    );
    this.#quickUndoBtn.addEventListener('click', () => callbacks.onUndo());

    this.#quickRedoBtn = createEl(
      'button',
      {
        className: 'icon-btn',
        title: 'Redo (Ctrl+Y)',
        testId: 'quick-redo-btn',
        attrs: { type: 'button', 'aria-label': 'Redo' },
      },
      createIcon('redo', 15),
    );
    this.#quickRedoBtn.addEventListener('click', () => callbacks.onRedo());

    this.#quickExportBtn = createEl(
      'button',
      {
        className: 'quick-export-btn',
        title: 'Export ISO-10303-21 STEP',
        testId: 'quick-export-step-btn',
        attrs: { type: 'button' },
      },
      createIcon('export', 14),
      createEl('span', { text: 'Export STEP' }),
    );
    this.#quickExportBtn.addEventListener('click', () => callbacks.onQuickExportStep());

    const initialHoverHelp = callbacks.isHoverHelpEnabled?.() ?? true;
    this.#hoverHelpToggleBtn = createEl('button', {
      className: 'icon-btn hover-help-toggle-btn',
      text: '?',
      testId: 'hover-help-toggle-btn',
      dataset: { active: String(initialHoverHelp) },
      attrs: {
        type: 'button',
        'aria-pressed': String(initialHoverHelp),
        'aria-label': 'Toggle Hover-Help (F1)',
      },
    });
    this.#hoverHelpToggleBtn.addEventListener('click', () => callbacks.onToggleHoverHelp?.());

    this.#statusBadgeEl = createEl('span', {
      className: 'status-badge',
      text: 'loading',
      testId: 'status-badge',
      dataset: { status: 'loading' },
    });

    const quickTools = createEl(
      'div',
      { className: 'header-quick-tools' },
      createEl(
        'label',
        { className: 'header-select-field' },
        createEl('span', { className: 'header-select-label', text: 'Profile' }),
        this.#precisionSelect,
      ),
      createEl(
        'label',
        { className: 'header-select-field' },
        createEl('span', { className: 'header-select-label', text: 'Units' }),
        this.#displayUnitSelect,
      ),
      createEl('span', { className: 'toolbar-sep' }),
      this.#quickUndoBtn,
      this.#quickRedoBtn,
      createEl('span', { className: 'toolbar-sep' }),
      this.#quickExportBtn,
      this.#hoverHelpToggleBtn,
      this.#statusBadgeEl,
    );

    const topBar = createEl('div', { className: 'header-top-bar' }, headerLeft, quickTools);

    // 2. First-Class 9-Tab Workbench Strip
    const tabButtons = {} as Record<RibbonTab, HTMLButtonElement>;
    const tabBar = createEl('nav', {
      className: 'ribbon-tabs',
      attrs: { role: 'tablist', 'aria-label': 'Workbench tabs' },
    });
    for (const spec of RIBBON_TAB_SPECS) {
      const btn = createEl('button', {
        className: 'ribbon-tab',
        text: spec.label,
        testId: `ribbon-tab-${spec.tab}`,
        attrs: { type: 'button', role: 'tab' },
      });
      btn.addEventListener('click', () => callbacks.onSelectTab(spec.tab));
      tabButtons[spec.tab] = btn;
      tabBar.append(btn);
    }
    this.#tabButtons = tabButtons;

    // Helper for ribbon buttons
    const makeRibbonBtn = (
      icon: IconName,
      label: string,
      testId: string,
      onClick: () => void,
      variant: 'default' | 'accent' | 'success' | 'compact' = 'default',
      title?: string,
    ): HTMLButtonElement => {
      const cls =
        variant === 'accent'
          ? 'ribbon-action ribbon-action-accent'
          : variant === 'success'
            ? 'ribbon-action ribbon-action-success'
            : variant === 'compact'
              ? 'ribbon-action ribbon-action-compact'
              : 'ribbon-action';
      const btn = createEl(
        'button',
        {
          className: cls,
          testId,
          ...(title !== undefined ? { title } : {}),
          attrs: { type: 'button' },
        },
        createIcon(icon, variant === 'compact' ? 15 : 18),
        createEl('span', { className: 'ribbon-action-label', text: label }),
      );
      btn.addEventListener('click', onClick);
      return btn;
    };

    // 3. SOLID Ribbon Panel
    this.#createBoxBtn = makeRibbonBtn('box', 'Box', 'create-box-btn', () =>
      callbacks.onStartCreate('box'),
    );
    this.#createCylinderBtn = makeRibbonBtn('cylinder', 'Cylinder', 'create-cylinder-btn', () =>
      callbacks.onStartCreate('cylinder'),
    );
    this.#createSphereBtn = makeRibbonBtn('sphere', 'Sphere', 'create-sphere-btn', () =>
      callbacks.onStartCreate('sphere'),
    );
    this.#createExtrudeBtn = makeRibbonBtn(
      'extrude',
      'Extrude',
      'create-extrude-btn',
      () => callbacks.onStartCreateExtrude(),
      'accent',
      'Extrude closed 2D sketch profile(s) into a solid feature',
    );
    this.#createRevolveBtn = makeRibbonBtn(
      'revolve',
      'Revolve',
      'create-revolve-btn',
      () => callbacks.onStartCreateRevolve(),
      'accent',
      'Revolve closed 2D sketch profile(s) around an axis',
    );
    this.#createFilletBtn = makeRibbonBtn(
      'fillet',
      'Fillet',
      'create-fillet-btn',
      () => callbacks.onStartCreateFillet(),
      'default',
      'Round solid edges with constant or variable fillet radius',
    );
    this.#createChamferBtn = makeRibbonBtn(
      'chamfer',
      'Chamfer',
      'create-chamfer-btn',
      () => callbacks.onStartCreateChamfer(),
      'default',
      'Bevel solid edges (symmetric, two-distance, or distance-angle)',
    );
    this.#createShellBtn = makeRibbonBtn(
      'shell',
      'Shell',
      'create-shell-btn',
      () => callbacks.onStartCreateShell(),
      'default',
      'Hollow out a solid body with uniform wall thickness',
    );
    this.#createBooleanBtn = makeRibbonBtn(
      'boolean',
      'Boolean',
      'create-boolean-btn',
      () => callbacks.onStartCreateBoolean(),
      'default',
      'Combine solid bodies with union, subtract, or intersect',
    );
    this.#createDatumPlaneBtn = makeRibbonBtn(
      'datumPlane',
      'Datum Plane',
      'create-datum-plane-btn',
      () => callbacks.onStartCreateDatumPlane(),
      'compact',
      'Create analytical construction Datum Plane (offset, 3-point, mid-plane, normal to edge)',
    );
    this.#createDatumAxisBtn = makeRibbonBtn(
      'datumAxis',
      'Datum Axis',
      'create-datum-axis-btn',
      () => callbacks.onStartCreateDatumAxis(),
      'compact',
      'Create analytical construction Datum Axis (2 points, cylinder face, plane intersection)',
    );
    this.#createMirrorBtn = makeRibbonBtn(
      'mirror',
      'Mirror',
      'create-mirror-btn',
      () => callbacks.onStartCreateMirror(),
      'compact',
      'Mirror a solid body across an origin plane, datum plane, or planar face',
    );
    this.#createLinearPatternBtn = makeRibbonBtn(
      'linearPattern',
      'Linear Pattern',
      'create-linear-pattern-btn',
      () => callbacks.onStartCreateLinearPattern(),
      'compact',
      'Array a solid body in 1D or 2D linear directions',
    );
    this.#createCircularPatternBtn = makeRibbonBtn(
      'circularPattern',
      'Circular Pattern',
      'create-circular-pattern-btn',
      () => callbacks.onStartCreateCircularPattern(),
      'compact',
      'Array a solid body around a Datum Axis or explicit 3D axis',
    );
    this.#createLoftBtn = makeRibbonBtn(
      'loft',
      'Loft',
      'create-loft-btn',
      () => callbacks.onStartCreateLoft(),
      'compact',
      'Blend a solid or surface across 2 or more sketch cross-sections',
    );
    this.#createSweepBtn = makeRibbonBtn(
      'sweep',
      'Sweep',
      'create-sweep-btn',
      () => callbacks.onStartCreateSweep(),
      'compact',
      'Sweep a closed sketch profile along a sketch path or 3D solid edges',
    );
    this.#createHoleBtn = makeRibbonBtn(
      'circle',
      'Hole',
      'create-hole-btn',
      () => callbacks.onStartCreateHole?.(),
      'compact',
      'Create parametric simple, counterbore, countersink, or ISO M3–M12 threaded hole',
    );
    this.#createDraftBtn = makeRibbonBtn(
      'chamfer',
      'Draft',
      'create-draft-btn',
      () => callbacks.onStartCreateDraft?.(),
      'compact',
      'Apply casting/molding draft angle to solid faces (OR-03)',
    );
    this.#createRibBtn = makeRibbonBtn(
      'extrude',
      'Rib',
      'create-rib-btn',
      () => callbacks.onStartCreateRib?.(),
      'compact',
      'Build structural rib from open 2D sketch profile',
    );
    this.#createSplitBodyBtn = makeRibbonBtn(
      'plane',
      'Split',
      'create-split-body-btn',
      () => callbacks.onStartCreateSplitBody?.(),
      'compact',
      'Split solid body by plane into fragments',
    );
    this.#createScaleBodyBtn = makeRibbonBtn(
      'box',
      'Scale',
      'create-scale-body-btn',
      () => callbacks.onStartCreateScaleBody?.(),
      'compact',
      'Uniformly scale solid body about centroid, origin, or custom anchor',
    );
    this.#createMoveCopyBodyBtn = makeRibbonBtn(
      'mirror',
      'Move/Copy',
      'create-move-copy-body-btn',
      () => callbacks.onStartCreateMoveCopyBody?.(),
      'compact',
      'Translate/rotate or copy solid body',
    );
    this.#openSurfaceAnalysisBtn = makeRibbonBtn(
      'inspect',
      'Surface QA',
      'open-surface-analysis-btn',
      () => callbacks.onToggleSurfaceAnalysisPanel?.(),
      'compact',
      'Open Surface & Analysis (Zebra, Curvature, Comb, Draft OR-03, Deviation) & Instanced Preview',
    );
    this.#openAssemblyBtn = makeRibbonBtn(
      'box',
      'Assembly',
      'open-assembly-panel-btn',
      () => callbacks.onToggleAssemblyPanel?.(),
      'accent',
      'Open Interactive Assembly Tree, BOM, Mass/Inertia & AP242 XCAF STEP Workbench',
    );
    this.#openMachineryBtn = makeRibbonBtn(
      'extrude',
      'Machinery',
      'open-machinery-panel-btn',
      () => callbacks.onToggleMachineryPanel?.(),
      'accent',
      'Open Machinery Workbench (3D Mates, B-Rep Clash, Sheet Metal & Orthographic HLR)',
    );
    this.#openHorologyBtn = makeRibbonBtn(
      'circle',
      'Horology',
      'open-horology-panel-btn',
      () => callbacks.onToggleHorologyPanel?.(),
      'accent',
      'Open Horology Workbench (Watch Gears, Jewels & Fits, Gear-Pair Mesh & H-07 Handoff)',
    );
    this.#openCamBtn = makeRibbonBtn(
      'extrude',
      'CAM',
      'open-cam-panel-btn',
      () => callbacks.onToggleCamPanel?.(),
      'accent',
      'Open Multi-Axis CAM Workbench (Toolpaths, Z-Map/Tri-Dexel Sim & OR-08 8-Dialect Posts)',
    );
    this.#ribbonUndoBtn = makeRibbonBtn('undo', 'Undo', 'ribbon-undo-btn', () =>
      callbacks.onUndo(),
    );
    this.#ribbonRedoBtn = makeRibbonBtn('redo', 'Redo', 'ribbon-redo-btn', () =>
      callbacks.onRedo(),
    );

    const makeGroup = (
      title: string,
      actions: readonly (Node | string | null | undefined)[],
      opts?: { readonly className?: string; readonly testId?: string },
    ): HTMLDivElement =>
      createEl(
        'div',
        {
          className: opts?.className !== undefined ? `ribbon-group ${opts.className}` : 'ribbon-group',
          ...(opts?.testId !== undefined ? { testId: opts.testId } : {}),
        },
        createEl('div', { className: 'ribbon-group-actions' }, ...actions),
        createEl('div', { className: 'ribbon-group-title', text: title }),
      );

    const sketchFeatureGroup = makeGroup('SKETCH FEATURES', [this.#createExtrudeBtn, this.#createRevolveBtn]);
    const createGroup = makeGroup('CREATE PRIMITIVE', [this.#createBoxBtn, this.#createCylinderBtn, this.#createSphereBtn]);
    const modifyGroup = makeGroup('MODIFY', [this.#createFilletBtn, this.#createChamferBtn, this.#createShellBtn, this.#createBooleanBtn]);
    const constructGroup = makeGroup('CONSTRUCT', [this.#createDatumPlaneBtn, this.#createDatumAxisBtn]);
    const patternMirrorGroup = makeGroup('PATTERN & MIRROR', [this.#createMirrorBtn, this.#createLinearPatternBtn, this.#createCircularPatternBtn]);
    const sweepLoftGroup = makeGroup('SWEEP & LOFT', [this.#createLoftBtn, this.#createSweepBtn]);
    const historyGroup = makeGroup('HISTORY', [this.#ribbonUndoBtn, this.#ribbonRedoBtn]);
    const solidToolsGroup = makeGroup(
      'SOLID TOOLS',
      [this.#createHoleBtn, this.#createDraftBtn, this.#createRibBtn, this.#createSplitBodyBtn, this.#createScaleBodyBtn, this.#createMoveCopyBodyBtn],
      { testId: 'ribbon-group-m34c' },
    );

    const solidPanel = createEl(
      'div',
      { className: 'ribbon-panel', testId: 'ribbon-panel-solid' },
      sketchFeatureGroup,
      createGroup,
      modifyGroup,
      constructGroup,
      patternMirrorGroup,
      sweepLoftGroup,
      solidToolsGroup,
      historyGroup,
    );

    // 4. SKETCH Ribbon Panel
    this.#sketchNewBtn = makeRibbonBtn(
      'sketch',
      'New Sketch',
      'sketch-new-btn',
      () => callbacks.onNewSketch(),
      'accent',
      'Pick a planar face or Origin plane to start a 2D sketch',
    );
    this.#sketchFinishBtn = makeRibbonBtn(
      'check',
      'Finish',
      'sketch-finish-btn',
      () => callbacks.onFinishSketch(),
      'success',
      'Commit sketch to Feature Tree and return to 3D view',
    );
    this.#sketchCancelBtn = makeRibbonBtn(
      'close',
      'Cancel',
      'sketch-cancel-btn',
      () => callbacks.onCancelSketch(),
      'compact',
      'Discard sketch edits without mutating the document',
    );
    this.#sketchNormalToBtn = makeRibbonBtn(
      'normal-to',
      'Normal To',
      'sketch-normal-to-btn',
      () => callbacks.onNormalToSketch(),
      'compact',
      'Align orthographic camera normal to active sketch plane (N)',
    );

    const sketchSessionGroup = createEl(
      'div',
      { className: 'ribbon-group' },
      createEl(
        'div',
        { className: 'ribbon-group-actions' },
        this.#sketchNewBtn,
        this.#sketchFinishBtn,
        this.#sketchCancelBtn,
        this.#sketchNormalToBtn,
      ),
      createEl('div', { className: 'ribbon-group-title', text: 'SKETCH SESSION' }),
    );

    this.#sketchToolButtons = {
      select: makeRibbonBtn(
        'select',
        'Select',
        'sketch-tool-select',
        () => callbacks.onSelectSketchTool('select'),
        'compact',
        'Select & drag vertices (S)',
      ),
      line: makeRibbonBtn(
        'line',
        'Line',
        'sketch-tool-line',
        () => callbacks.onSelectSketchTool('line'),
        'compact',
        'Chained line tool (L)',
      ),
      rectangle: makeRibbonBtn(
        'rectangle',
        'Rect',
        'sketch-tool-rectangle',
        () => callbacks.onSelectSketchTool('rectangle'),
        'compact',
        '2-corner rectangle (R)',
      ),
      circle: makeRibbonBtn(
        'circle',
        'Circle',
        'sketch-tool-circle',
        () => callbacks.onSelectSketchTool('circle'),
        'compact',
        'Center-radius circle (C)',
      ),
      arc: makeRibbonBtn(
        'arc',
        'Arc',
        'sketch-tool-arc',
        () => callbacks.onSelectSketchTool('arc'),
        'compact',
        '3-point arc (A)',
      ),
      point: makeRibbonBtn(
        'point',
        'Point',
        'sketch-tool-point',
        () => callbacks.onSelectSketchTool('point'),
        'compact',
        'Standalone sketch point (P)',
      ),
      dimension: makeRibbonBtn(
        'dimension',
        'Dim',
        'sketch-tool-dimension',
        () => callbacks.onSelectSketchTool('dimension'),
        'compact',
        'Place or edit driving dimension (D)',
      ),
    };

    this.#sketchConstructionBtn = makeRibbonBtn(
      'construction',
      'Constr.',
      'sketch-toggle-construction',
      () => callbacks.onToggleSketchConstruction(),
      'compact',
      'Toggle Construction geometry (X)',
    );

    const sketchDrawGroup = createEl(
      'div',
      { className: 'ribbon-group' },
      createEl(
        'div',
        { className: 'ribbon-group-actions' },
        this.#sketchToolButtons.select,
        this.#sketchToolButtons.line,
        this.#sketchToolButtons.rectangle,
        this.#sketchToolButtons.circle,
        this.#sketchToolButtons.arc,
        this.#sketchToolButtons.point,
        this.#sketchToolButtons.dimension,
        this.#sketchConstructionBtn,
      ),
      createEl('div', { className: 'ribbon-group-title', text: 'DRAW' }),
    );

    const constraintButtonsMap = {} as Record<CoreConstraintKind, HTMLButtonElement>;
    const constraintGrid = createEl('div', { className: 'sketch-constraint-grid' });
    for (const def of getConstraintButtonDefs()) {
      const btn = createEl('button', {
        className: 'sketch-constraint-btn',
        text: def.glyph,
        title: def.title,
        testId: `sketch-constraint-${def.kind}`,
        attrs: { type: 'button', 'aria-label': def.title },
      });
      btn.addEventListener('click', () => callbacks.onApplySketchConstraint(def.kind));
      constraintButtonsMap[def.kind] = btn;
      constraintGrid.append(btn);
    }
    this.#sketchConstraintButtons = constraintButtonsMap;

    const sketchConstraintGroup = createEl(
      'div',
      { className: 'ribbon-group ribbon-group-no-border' },
      constraintGrid,
      createEl('div', { className: 'ribbon-group-title', text: 'CONSTRAINTS' }),
    );

    this.#sketchAdvancedBtn = createEl('button', {
      className: 'sketch-advanced-trigger-btn',
      text: 'More ▾',
      title: 'Advanced Sketch Tools (Ellipse, Slots, Polygon, Project, Text, Modify, Symmetric/Collinear)',
      testId: 'sketch-advanced-tools-btn',
      attrs: { type: 'button', 'aria-expanded': 'false' },
    });
    this.#sketchAdvancedBtn.addEventListener('click', () =>
      callbacks.onToggleSketchAdvancedPopover(),
    );

    const sketchAdvancedWrap = createEl(
      'div',
      { className: 'sketch-advanced-trigger-wrap' },
      this.#sketchAdvancedBtn,
    );

    this.#sketchSplineControlBtn = makeRibbonBtn(
      'arc',
      'CV Spline',
      'sketch-tool-spline-control',
      () => callbacks.onSelectSketchTool('spline-control'),
      'compact',
      'Control-Point 2D B-Spline (click >=3 points, Enter or double-click to finish)',
    );
    this.#sketchSplineFitBtn = makeRibbonBtn(
      'arc',
      'Fit Spline',
      'sketch-tool-spline-fit',
      () => callbacks.onSelectSketchTool('spline-fit'),
      'compact',
      'Fit-Point 2D Interpolating Spline (click >=3 points, Enter or double-click to finish)',
    );
    this.#sketchG2Btn = createEl('button', {
      className: 'sketch-constraint-btn sketch-g2-btn',
      text: 'G2',
      title: 'G2 Curvature Continuity (select spline + spline/arc/line)',
      testId: 'sketch-constraint-g2',
      attrs: { type: 'button', 'aria-label': 'G2 Curvature Continuity' },
    });
    this.#sketchG2Btn.addEventListener('click', () => callbacks.onApplySketchConstraint('g2'));

    const sketchSplineGroup = makeGroup(
      'SPLINE & G2',
      [this.#sketchSplineControlBtn, this.#sketchSplineFitBtn, this.#sketchG2Btn],
      { testId: 'ribbon-group-sketch-spline' },
    );

    const sketchPanel = createEl(
      'div',
      { className: 'ribbon-panel ribbon-panel-sketch-hidden-scroll', testId: 'ribbon-panel-sketch' },
      sketchSessionGroup,
      sketchDrawGroup,
      sketchConstraintGroup,
      sketchAdvancedWrap,
      sketchSplineGroup,
    );

    // 5. Studio, Calibration & Vertical Workbench Controls
    const makeMetric = (
      label: string,
      testId: string,
    ): { box: HTMLElement; labelEl: HTMLSpanElement; value: HTMLSpanElement } => {
      const labelEl = createEl('span', { className: 'metric-label', text: label });
      const value = createEl('span', { className: 'metric-value', text: '—', testId });
      const box = createEl('div', { className: 'inspect-metric' }, labelEl, value);
      return { box, labelEl, value };
    };

    const totalVol = makeMetric('Visible Volume', 'inspect-total-volume');
    const selectedVol = makeMetric('Selected Volume', 'inspect-selected-volume');
    const bboxMetric = makeMetric('Bounding Box (mm)', 'inspect-bounding-box');
    const meshMetric = makeMetric('Tessellation', 'inspect-mesh-stats');
    const featMetric = makeMetric('Features', 'inspect-feature-count');

    this.#inspectTotalVolume = totalVol.value;
    this.#inspectSelectedVolume = selectedVol.value;
    this.#inspectBoundingBoxLabel = bboxMetric.labelEl;
    this.#inspectBoundingBox = bboxMetric.value;
    this.#inspectMeshStats = meshMetric.value;
    this.#inspectFeatureCount = featMetric.value;

    this.#inspectOpenParamsBtn = makeRibbonBtn(
      'dimension',
      'Params (fx)',
      'inspect-open-params-btn',
      () => callbacks.onOpenStudioDrawer?.('params'),
      'compact',
      'Open Parameters (fx) & Timeline Reorder Studio',
    );
    this.#inspectOpenCalibrationBtn = makeRibbonBtn(
      'inspect',
      'Shop Calibration',
      'inspect-open-calibration-btn',
      () => callbacks.onToggleCalibrationPanel?.(),
      'compact',
      'Open Shop Calibration Profile (MEASUREMENT-KIT Tests 1–6)',
    );
    this.#inspectOpenUnrollBtn = makeRibbonBtn(
      'loft',
      'Unroll / Squish',
      'inspect-open-unroll-btn',
      () => callbacks.onOpenStudioDrawer?.('unroll'),
      'compact',
      'Open Surface Unroll, Squish & 3D Strain Heatmap Studio',
    );
    this.#inspectOpenLeatherBtn = makeRibbonBtn(
      'plane',
      'Leather Studio',
      'inspect-open-leather-btn',
      () => callbacks.onOpenStudioDrawer?.('leather'),
      'accent',
      'Open Leathercraft Templates & Hide Nesting Studio',
    );
    this.#inspectOpenExport2dBtn = makeRibbonBtn(
      'export',
      'Tier-1 Export',
      'inspect-open-export2d-btn',
      () => callbacks.onOpenStudioDrawer?.('export2d'),
      'compact',
      'Open Tier-1 SVG / DXF / Clicker-Die / Tiled / 3D Interchange Studio',
    );
    this.#fileShopFolderBtn = makeRibbonBtn(
      'file-open',
      'Shop Folder',
      'file-shop-folder-btn',
      () => callbacks.onSelectShopOutputFolder?.(),
      'compact',
      'Select Shop Output Folder for direct file exports',
    );

    const leatherPanel = createEl(
      'div',
      { className: 'ribbon-panel', testId: 'ribbon-panel-leather' },
      makeGroup(
        'LEATHERCRAFT & SURFACING',
        [this.#inspectOpenLeatherBtn, this.#inspectOpenUnrollBtn],
        { testId: 'ribbon-group-leather' },
      ),
    );
    const assemblyPanel = createEl(
      'div',
      { className: 'ribbon-panel', testId: 'ribbon-panel-assembly' },
      makeGroup('MULTI-BODY ASSEMBLY', [this.#openAssemblyBtn], {
        testId: 'ribbon-group-assembly',
      }),
    );
    const machineryPanel = createEl(
      'div',
      { className: 'ribbon-panel', testId: 'ribbon-panel-machinery' },
      makeGroup('INDUSTRIAL MACHINERY', [this.#openMachineryBtn], {
        testId: 'ribbon-group-machinery',
      }),
    );
    const horologyPanel = createEl(
      'div',
      { className: 'ribbon-panel', testId: 'ribbon-panel-horology' },
      makeGroup('MECHANICAL HOROLOGY', [this.#openHorologyBtn], {
        testId: 'ribbon-group-horology',
      }),
    );
    const camPanel = createEl(
      'div',
      { className: 'ribbon-panel', testId: 'ribbon-panel-cam' },
      makeGroup('MULTI-AXIS CAM', [this.#openCamBtn], { testId: 'ribbon-group-cam' }),
    );

    const inspectPanel = createEl(
      'div',
      { className: 'ribbon-panel', testId: 'ribbon-panel-inspect' },
      makeGroup(
        'PARAMETERS & CALIBRATION',
        [this.#inspectOpenParamsBtn, this.#openSurfaceAnalysisBtn, this.#inspectOpenCalibrationBtn],
        { testId: 'ribbon-group-inspect-tools' },
      ),
      createEl(
        'div',
        { className: 'ribbon-group ribbon-group-wide' },
        createEl(
          'div',
          { className: 'inspect-strip' },
          totalVol.box,
          selectedVol.box,
          bboxMetric.box,
          meshMetric.box,
          featMetric.box,
        ),
        createEl('div', { className: 'ribbon-group-title', text: 'MASS & B-REP PROPERTIES' }),
      ),
    );

    // 6. EXPORT Ribbon Panel
    this.#exportSchemaSelect = createEl(
      'select',
      { className: 'cad-select', testId: 'export-schema-select', attrs: { 'aria-label': 'STEP Schema' } },
      createEl('option', { text: 'AP214 (Automotive)', attrs: { value: 'AP214' } }),
      createEl('option', { text: 'AP242 (Managed Model)', attrs: { value: 'AP242' } }),
      createEl('option', { text: 'AP203 (Config Control)', attrs: { value: 'AP203' } }),
    );
    this.#exportSchemaSelect.addEventListener('change', () => {
      callbacks.onChangeExportSchema(this.#exportSchemaSelect.value as StepSchema);
    });

    this.#exportScopeSelect = createEl(
      'select',
      { className: 'cad-select', testId: 'export-scope-select', attrs: { 'aria-label': 'Export Scope' } },
      createEl('option', { text: 'All Visible Solids', attrs: { value: 'visible' } }),
      createEl('option', { text: 'Selected Solid Only', attrs: { value: 'selected' } }),
    );
    this.#exportScopeSelect.addEventListener('change', () => {
      callbacks.onChangeExportScope(this.#exportScopeSelect.value as StepExportScope);
    });

    this.#exportStepBtn = makeRibbonBtn(
      'export',
      'Export STEP',
      'export-step-btn',
      () => callbacks.onExportStep(),
      'accent',
    );

    this.#stepStatusEl = createEl('span', {
      className: 'step-status-pill',
      text: 'Ready to export ISO-10303-21 STEP',
      testId: 'step-status',
    });

    const exportPanel = createEl(
      'div',
      { className: 'ribbon-panel', testId: 'ribbon-panel-export' },
      createEl(
        'div',
        { className: 'ribbon-group' },
        createEl(
          'div',
          { className: 'export-controls-row' },
          createEl(
            'label',
            { className: 'inline-field' },
            createEl('span', { className: 'inline-field-label', text: 'Schema' }),
            this.#exportSchemaSelect,
          ),
          createEl(
            'label',
            { className: 'inline-field' },
            createEl('span', { className: 'inline-field-label', text: 'Scope' }),
            this.#exportScopeSelect,
          ),
          this.#exportStepBtn,
          this.#stepStatusEl,
        ),
        createEl('div', { className: 'ribbon-group-title', text: 'EXACT B-REP INTERCHANGE (ISO-10303-21)' }),
      ),
      makeGroup(
        'PRODUCTION 2D / 3D INTERCHANGE',
        [this.#inspectOpenExport2dBtn, this.#fileShopFolderBtn],
        { testId: 'ribbon-group-export-production' },
      ),
    );

    this.#panels = {
      solid: solidPanel,
      sketch: sketchPanel,
      leather: leatherPanel,
      assembly: assemblyPanel,
      machinery: machineryPanel,
      horology: horologyPanel,
      cam: camPanel,
      inspect: inspectPanel,
      export: exportPanel,
    };

    const ribbonDeck = createEl(
      'div',
      { className: 'ribbon-deck' },
      ...RIBBON_TABS.map((tab) => this.#panels[tab]),
    );

    this.element.append(topBar, tabBar, ribbonDeck);
  }

  setHoverHelpEnabled(enabled: boolean): void {
    const val = String(enabled);
    this.#hoverHelpToggleBtn.setAttribute('aria-pressed', val);
    this.#hoverHelpToggleBtn.dataset['active'] = val;
  }

  render(state: WorkbenchState): void {
    if (this.#callbacks.isHoverHelpEnabled !== undefined) {
      this.setHoverHelpEnabled(this.#callbacks.isHoverHelpEnabled());
    }
    const evaluation = state.evaluation;
    this.#docTitleEl.textContent = evaluation?.state.name ?? 'Part1';

    this.#statusBadgeEl.dataset['status'] = state.appStatus;
    this.#statusBadgeEl.textContent = state.appStatus;

    this.#autosaveStatusEl.dataset['autosaveState'] = state.autosaveState;
    this.#autosaveStatusEl.textContent = autosaveStatusLabel(state.autosaveState);

    const ready = state.appStatus === 'ready' && !state.busy;
    const editingSketch = state.sketchMode === 'editing';
    const pickingPlane = state.sketchMode === 'picking-plane';
    const sketchSnap = state.sketchSnapshot;

    const allowFileActions = ready && !editingSketch;
    this.#fileNewBtn.disabled = !allowFileActions;
    this.#fileOpenBtn.disabled = !allowFileActions;
    this.#fileSaveBtn.disabled = !allowFileActions;

    const activeProfile = evaluation?.state.precisionProfile ?? 'machining';
    if (this.#precisionSelect.value !== activeProfile) {
      this.#precisionSelect.value = activeProfile;
    }
    this.#precisionSelect.disabled = !ready;

    if (this.#displayUnitSelect.value !== state.displayUnit) {
      this.#displayUnitSelect.value = state.displayUnit;
    }
    this.#displayUnitSelect.disabled = state.appStatus !== 'ready';

    const canUndo = editingSketch
      ? sketchSnap?.canUndo === true
      : ready && (evaluation?.canUndo ?? false);
    const canRedo = editingSketch
      ? sketchSnap?.canRedo === true
      : ready && (evaluation?.canRedo ?? false);

    this.#quickUndoBtn.disabled = !canUndo;
    this.#quickRedoBtn.disabled = !canRedo;
    this.#ribbonUndoBtn.disabled = !ready || editingSketch || !(evaluation?.canUndo ?? false);
    this.#ribbonRedoBtn.disabled = !ready || editingSketch || !(evaluation?.canRedo ?? false);

    const allowSolidCreate = ready && state.sketchMode === 'inactive';
    this.#createBoxBtn.disabled = !allowSolidCreate;
    this.#createCylinderBtn.disabled = !allowSolidCreate;
    this.#createSphereBtn.disabled = !allowSolidCreate;
    this.#createExtrudeBtn.disabled = !allowSolidCreate;
    this.#createRevolveBtn.disabled = !allowSolidCreate;
    this.#createFilletBtn.disabled = !allowSolidCreate;
    this.#createChamferBtn.disabled = !allowSolidCreate;
    this.#createShellBtn.disabled = !allowSolidCreate;
    this.#createBooleanBtn.disabled = !allowSolidCreate;
    this.#createDatumPlaneBtn.disabled = !allowSolidCreate;
    this.#createDatumAxisBtn.disabled = !allowSolidCreate;
    this.#createMirrorBtn.disabled = !allowSolidCreate;
    this.#createLinearPatternBtn.disabled = !allowSolidCreate;
    this.#createCircularPatternBtn.disabled = !allowSolidCreate;
    this.#createLoftBtn.disabled = !allowSolidCreate;
    this.#createSweepBtn.disabled = !allowSolidCreate;
    this.#createHoleBtn.disabled = !allowSolidCreate;
    this.#createDraftBtn.disabled = !allowSolidCreate;
    this.#createRibBtn.disabled = !allowSolidCreate;
    this.#createSplitBodyBtn.disabled = !allowSolidCreate;
    this.#createScaleBodyBtn.disabled = !allowSolidCreate;
    this.#createMoveCopyBodyBtn.disabled = !allowSolidCreate;
    const saOpen = this.#callbacks.isSurfaceAnalysisPanelOpen?.() === true;
    this.#openSurfaceAnalysisBtn.disabled = !allowSolidCreate;
    this.#openSurfaceAnalysisBtn.classList.toggle('active', saOpen);
    const asmOpen = this.#callbacks.isAssemblyPanelOpen?.() === true;
    this.#openAssemblyBtn.disabled = !allowSolidCreate;
    this.#openAssemblyBtn.classList.toggle('active', asmOpen);
    const machOpen = this.#callbacks.isMachineryPanelOpen?.() === true;
    this.#openMachineryBtn.disabled = !allowSolidCreate;
    this.#openMachineryBtn.classList.toggle('active', machOpen);
    const horoOpen = this.#callbacks.isHorologyPanelOpen?.() === true;
    this.#openHorologyBtn.disabled = !allowSolidCreate;
    this.#openHorologyBtn.classList.toggle('active', horoOpen);
    const camOpen = this.#callbacks.isCamPanelOpen?.() === true;
    this.#openCamBtn.disabled = !allowSolidCreate;
    this.#openCamBtn.classList.toggle('active', camOpen);

    const exporting = state.stepStatus.state === 'exporting';
    this.#quickExportBtn.disabled = !ready || exporting || editingSketch;
    this.#exportStepBtn.disabled = !ready || exporting || editingSketch;

    for (const tab of RIBBON_TABS) {
      const btn = this.#tabButtons[tab];
      const active = state.activeTab === tab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
      this.#panels[tab].hidden = !active;
    }

    // Update SKETCH panel button states
    this.#sketchNewBtn.disabled = !ready || state.sketchMode !== 'inactive';
    this.#sketchFinishBtn.disabled = !ready || !editingSketch;
    this.#sketchCancelBtn.disabled = !ready || (!editingSketch && !pickingPlane);
    this.#sketchNormalToBtn.disabled = !editingSketch;

    for (const tool of ['select', 'line', 'rectangle', 'circle', 'arc', 'point', 'dimension'] as const) {
      const btn = this.#sketchToolButtons[tool];
      btn.disabled = !editingSketch;
      const isActiveTool = editingSketch && sketchSnap?.activeTool === tool;
      btn.classList.toggle('active', isActiveTool);
      btn.dataset['active'] = String(isActiveTool);
    }

    const constructionOn = editingSketch && sketchSnap?.constructionMode === true;
    this.#sketchConstructionBtn.disabled = !editingSketch;
    this.#sketchConstructionBtn.classList.toggle('active', constructionOn);
    this.#sketchConstructionBtn.dataset['active'] = String(constructionOn);

    for (const [kind, btn] of Object.entries(this.#sketchConstraintButtons) as [
      CoreConstraintKind,
      HTMLButtonElement,
    ][]) {
      btn.disabled = !editingSketch || !this.#callbacks.canApplySketchConstraint(kind);
    }

    const advOpen = editingSketch && this.#callbacks.isSketchAdvancedPopoverOpen();
    this.#sketchAdvancedBtn.disabled = !editingSketch;
    this.#sketchAdvancedBtn.classList.toggle('active', advOpen);
    this.#sketchAdvancedBtn.setAttribute('aria-expanded', String(advOpen));

    const ctrlSplineActive = editingSketch && sketchSnap?.activeTool === 'spline-control';
    this.#sketchSplineControlBtn.disabled = !editingSketch;
    this.#sketchSplineControlBtn.classList.toggle('active', ctrlSplineActive);
    this.#sketchSplineControlBtn.dataset['active'] = String(ctrlSplineActive);

    const fitSplineActive = editingSketch && sketchSnap?.activeTool === 'spline-fit';
    this.#sketchSplineFitBtn.disabled = !editingSketch;
    this.#sketchSplineFitBtn.classList.toggle('active', fitSplineActive);
    this.#sketchSplineFitBtn.dataset['active'] = String(fitSplineActive);

    // Keep G2 clickable during editing so incompatible selections emit an explicit non-crashing diagnostic
    this.#sketchG2Btn.disabled = !editingSketch;
    this.#sketchG2Btn.dataset['eligible'] = String(
      editingSketch && this.#callbacks.canApplySketchConstraint('g2'),
    );

    // Update INSPECT / LEATHER / EXPORT Studio, Calibration & Shop Folder buttons
    const allowStudio = ready && !editingSketch;
    const activeStudioTab = this.#callbacks.getActiveStudioTab?.() ?? null;
    this.#inspectOpenParamsBtn.disabled = !allowStudio;
    this.#inspectOpenCalibrationBtn.disabled = !allowStudio;
    this.#inspectOpenUnrollBtn.disabled = !allowStudio;
    this.#inspectOpenLeatherBtn.disabled = !allowStudio;
    this.#inspectOpenExport2dBtn.disabled = !allowStudio;
    this.#fileShopFolderBtn.disabled = !allowStudio;
    this.#inspectOpenParamsBtn.classList.toggle('active', activeStudioTab === 'params');
    this.#inspectOpenCalibrationBtn.classList.toggle(
      'active',
      this.#callbacks.isCalibrationPanelOpen?.() === true,
    );
    this.#inspectOpenUnrollBtn.classList.toggle('active', activeStudioTab === 'unroll');
    this.#inspectOpenLeatherBtn.classList.toggle('active', activeStudioTab === 'leather');
    this.#inspectOpenExport2dBtn.classList.toggle('active', activeStudioTab === 'export2d');
    const shopFolderName = this.#callbacks.getShopOutputFolderName?.() ?? null;
    this.#fileShopFolderBtn.classList.toggle('active', shopFolderName !== null);
    this.#fileShopFolderBtn.dataset['folderName'] = shopFolderName ?? '';
    this.#fileShopFolderBtn.title =
      shopFolderName !== null
        ? `Shop Output Folder: ${shopFolderName} (click to change)`
        : 'Select Shop Output Folder for direct file exports';

    this.#inspectBoundingBoxLabel.textContent = `Bounding Box (${displayUnitLabel(state.displayUnit)})`;
    if (evaluation === null) {
      this.#inspectTotalVolume.textContent = '—';
      this.#inspectSelectedVolume.textContent = '—';
      this.#inspectBoundingBox.textContent = '—';
      this.#inspectMeshStats.textContent = '—';
      this.#inspectFeatureCount.textContent = '—';
    } else {
      this.#inspectTotalVolume.textContent = formatVolume(
        evaluation.totalVisibleVolume,
        state.displayUnit,
      );
      const selected = evaluation.features.find((f) => f.id === state.selectedFeatureId);
      this.#inspectSelectedVolume.textContent =
        selected !== undefined
          ? `${formatVolume(selected.volume, state.displayUnit)} (${selected.name})`
          : 'None';
      if (evaluation.boundingBox === null) {
        this.#inspectBoundingBox.textContent = 'Empty';
      } else {
        this.#inspectBoundingBox.textContent = formatBoundingBoxDimensions(
          evaluation.boundingBox,
          state.displayUnit,
        );
      }
      this.#inspectMeshStats.textContent = `${String(evaluation.totalTriangleCount)} tris / ${String(evaluation.totalVertexCount)} verts`;
      this.#inspectFeatureCount.textContent = `${String(evaluation.visibleFeatureCount)} / ${String(evaluation.featureCount)} visible`;
    }

    // Update EXPORT controls & status
    if (this.#exportSchemaSelect.value !== state.exportSchema) {
      this.#exportSchemaSelect.value = state.exportSchema;
    }
    if (this.#exportScopeSelect.value !== state.exportScope) {
      this.#exportScopeSelect.value = state.exportScope;
    }

    this.#stepStatusEl.textContent = state.stepStatus.message;
    this.#stepStatusEl.dataset['state'] = state.stepStatus.state;
    if (state.stepStatus.state === 'valid') {
      this.#stepStatusEl.dataset['stepValid'] = 'true';
      if (state.stepStatus.bytes !== null) {
        this.#stepStatusEl.dataset['stepBytes'] = String(state.stepStatus.bytes);
      }
    } else if (state.stepStatus.state === 'error') {
      this.#stepStatusEl.dataset['stepValid'] = 'false';
      delete this.#stepStatusEl.dataset['stepBytes'];
    } else {
      delete this.#stepStatusEl.dataset['stepValid'];
      delete this.#stepStatusEl.dataset['stepBytes'];
    }
  }
}
