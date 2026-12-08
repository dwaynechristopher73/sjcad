import type {
  DisplayUnit,
  PrecisionProfileId,
  PrimitiveKind,
  StepSchema,
} from '@sjcad/kernel';
import type { GeometricConstraintKind, SketchToolId } from '../sketch/sketch-session.js';
import { createEl, createIcon, type IconName } from './dom.js';
import {
  createActionButton,
  createBadge,
  createCatalogSelectField,
  createDivRow,
  createFieldGroup,
  createLabeledField,
  createMetricBox,
  getUiSelectOptions,
  syncSelectValue,
} from './panel-helpers.js';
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

export interface RibbonButtonSpec {
  readonly key: string;
  readonly icon: IconName;
  readonly label: string;
  readonly testId: string;
  readonly variant?: 'default' | 'accent' | 'success' | 'compact' | undefined;
  readonly title?: string | undefined;
}

export const RIBBON_BUTTON_SPECS: readonly RibbonButtonSpec[] = [
  { key: 'box', icon: 'box', label: 'Box', testId: 'create-box-btn' },
  { key: 'cylinder', icon: 'cylinder', label: 'Cylinder', testId: 'create-cylinder-btn' },
  { key: 'sphere', icon: 'sphere', label: 'Sphere', testId: 'create-sphere-btn' },
  { key: 'extrude', icon: 'extrude', label: 'Extrude', testId: 'create-extrude-btn', variant: 'accent', title: 'Extrude closed 2D sketch profile(s) into a solid feature' },
  { key: 'revolve', icon: 'revolve', label: 'Revolve', testId: 'create-revolve-btn', variant: 'accent', title: 'Revolve closed 2D sketch profile(s) around an axis' },
  { key: 'fillet', icon: 'fillet', label: 'Fillet', testId: 'create-fillet-btn', title: 'Round solid edges with constant or variable fillet radius' },
  { key: 'chamfer', icon: 'chamfer', label: 'Chamfer', testId: 'create-chamfer-btn', title: 'Bevel solid edges (symmetric, two-distance, or distance-angle)' },
  { key: 'shell', icon: 'shell', label: 'Shell', testId: 'create-shell-btn', title: 'Hollow out a solid body with uniform wall thickness' },
  { key: 'boolean', icon: 'boolean', label: 'Boolean', testId: 'create-boolean-btn', title: 'Combine solid bodies with union, subtract, or intersect' },
  { key: 'datumPlane', icon: 'datumPlane', label: 'Datum Plane', testId: 'create-datum-plane-btn', variant: 'compact', title: 'Create analytical construction Datum Plane (offset, 3-point, mid-plane, normal to edge)' },
  { key: 'datumAxis', icon: 'datumAxis', label: 'Datum Axis', testId: 'create-datum-axis-btn', variant: 'compact', title: 'Create analytical construction Datum Axis (2 points, cylinder face, plane intersection)' },
  { key: 'mirror', icon: 'mirror', label: 'Mirror', testId: 'create-mirror-btn', variant: 'compact', title: 'Mirror a solid body across an origin plane, datum plane, or planar face' },
  { key: 'linearPattern', icon: 'linearPattern', label: 'Linear Pattern', testId: 'create-linear-pattern-btn', variant: 'compact', title: 'Array a solid body in 1D or 2D linear directions' },
  { key: 'circularPattern', icon: 'circularPattern', label: 'Circular Pattern', testId: 'create-circular-pattern-btn', variant: 'compact', title: 'Array a solid body around a Datum Axis or explicit 3D axis' },
  { key: 'loft', icon: 'loft', label: 'Loft', testId: 'create-loft-btn', variant: 'compact', title: 'Blend a solid or surface across 2 or more sketch cross-sections' },
  { key: 'sweep', icon: 'sweep', label: 'Sweep', testId: 'create-sweep-btn', variant: 'compact', title: 'Sweep a closed sketch profile along a sketch path or 3D solid edges' },
  { key: 'hole', icon: 'circle', label: 'Hole', testId: 'create-hole-btn', variant: 'compact', title: 'Create parametric simple, counterbore, countersink, or ISO M3–M12 threaded hole' },
  { key: 'draft', icon: 'chamfer', label: 'Draft', testId: 'create-draft-btn', variant: 'compact', title: 'Apply casting/molding draft angle to solid faces (OR-03)' },
  { key: 'rib', icon: 'extrude', label: 'Rib', testId: 'create-rib-btn', variant: 'compact', title: 'Build structural rib from open 2D sketch profile' },
  { key: 'splitBody', icon: 'plane', label: 'Split', testId: 'create-split-body-btn', variant: 'compact', title: 'Split solid body by plane into fragments' },
  { key: 'scaleBody', icon: 'box', label: 'Scale', testId: 'create-scale-body-btn', variant: 'compact', title: 'Uniformly scale solid body about centroid, origin, or custom anchor' },
  { key: 'moveCopyBody', icon: 'mirror', label: 'Move/Copy', testId: 'create-move-copy-body-btn', variant: 'compact', title: 'Translate/rotate or copy solid body' },
  { key: 'moldComp', icon: 'box', label: 'Mold Comp', testId: 'create-mold-comp-btn', variant: 'compact', title: 'Add parametric Mode B mold shrinkage or expansion compensation feature' },
  { key: 'directEdit', icon: 'chamfer', label: 'Direct Edit', testId: 'create-direct-edit-btn', variant: 'compact', title: 'Direct Face Edit: Offset, Move (translate/rotate), or Delete & Heal faces' },
  { key: 'surfaceAnalysis', icon: 'inspect', label: 'Surface QA', testId: 'open-surface-analysis-btn', variant: 'compact', title: 'Open Surface & Analysis (Zebra, Curvature, Comb, Draft OR-03, Deviation) & Instanced Preview' },
  { key: 'assembly', icon: 'box', label: 'Assembly', testId: 'open-assembly-panel-btn', variant: 'accent', title: 'Open Interactive Assembly Tree, BOM, Mass/Inertia & AP242 XCAF STEP Workbench' },
  { key: 'machinery', icon: 'extrude', label: 'Machinery', testId: 'open-machinery-panel-btn', variant: 'accent', title: 'Open Machinery Workbench (3D Mates, B-Rep Clash, Sheet Metal & Orthographic HLR)' },
  { key: 'horology', icon: 'circle', label: 'Horology', testId: 'open-horology-panel-btn', variant: 'accent', title: 'Open Horology Workbench (Watch Gears, Jewels & Fits, Gear-Pair Mesh & H-07 Handoff)' },
  { key: 'cam', icon: 'extrude', label: 'CAM', testId: 'open-cam-panel-btn', variant: 'accent', title: 'Open Multi-Axis CAM Workbench (Toolpaths, Z-Map/Tri-Dexel Sim & OR-08 8-Dialect Posts)' },
  { key: 'ribbonUndo', icon: 'undo', label: 'Undo', testId: 'ribbon-undo-btn' },
  { key: 'ribbonRedo', icon: 'redo', label: 'Redo', testId: 'ribbon-redo-btn' },
  { key: 'sketchNew', icon: 'sketch', label: 'New Sketch', testId: 'sketch-new-btn', variant: 'accent', title: 'Pick a planar face or Origin plane to start a 2D sketch' },
  { key: 'sketchFinish', icon: 'check', label: 'Finish', testId: 'sketch-finish-btn', variant: 'success', title: 'Commit sketch to Feature Tree and return to 3D view' },
  { key: 'sketchCancel', icon: 'close', label: 'Cancel', testId: 'sketch-cancel-btn', variant: 'compact', title: 'Discard sketch edits without mutating the document' },
  { key: 'sketchNormalTo', icon: 'normal-to', label: 'Normal To', testId: 'sketch-normal-to-btn', variant: 'compact', title: 'Align orthographic camera normal to active sketch plane (N)' },
  { key: 'tool:select', icon: 'select', label: 'Select', testId: 'sketch-tool-select', variant: 'compact', title: 'Select & drag vertices (S)' },
  { key: 'tool:line', icon: 'line', label: 'Line', testId: 'sketch-tool-line', variant: 'compact', title: 'Chained line tool (L)' },
  { key: 'tool:rectangle', icon: 'rectangle', label: 'Rect', testId: 'sketch-tool-rectangle', variant: 'compact', title: '2-corner rectangle (R)' },
  { key: 'tool:circle', icon: 'circle', label: 'Circle', testId: 'sketch-tool-circle', variant: 'compact', title: 'Center-radius circle (C)' },
  { key: 'tool:arc', icon: 'arc', label: 'Arc', testId: 'sketch-tool-arc', variant: 'compact', title: '3-point arc (A)' },
  { key: 'tool:point', icon: 'point', label: 'Point', testId: 'sketch-tool-point', variant: 'compact', title: 'Standalone sketch point (P)' },
  { key: 'tool:dimension', icon: 'dimension', label: 'Dim', testId: 'sketch-tool-dimension', variant: 'compact', title: 'Place or edit driving dimension (D)' },
  { key: 'tool:spline-control', icon: 'arc', label: 'CV Spline', testId: 'sketch-tool-spline-control', variant: 'compact', title: 'Control-Point 2D B-Spline (click >=3 points, Enter or double-click to finish)' },
  { key: 'tool:spline-fit', icon: 'arc', label: 'Fit Spline', testId: 'sketch-tool-spline-fit', variant: 'compact', title: 'Fit-Point 2D Interpolating Spline (click >=3 points, Enter or double-click to finish)' },
  { key: 'sketch3d', icon: 'sweep', label: '3D Sketch', testId: 'create-sketch3d-btn', variant: 'compact', title: 'Create parametric 3D Sketch spatial curve (spline, polyline, 3-point arc, line, helix, or curve on face)' },
  { key: 'sketchConstruction', icon: 'construction', label: 'Constr.', testId: 'sketch-toggle-construction', variant: 'compact', title: 'Toggle Construction geometry (X)' },
  { key: 'studioParams', icon: 'dimension', label: 'Params (fx)', testId: 'inspect-open-params-btn', variant: 'compact', title: 'Open Parameters (fx) & Timeline Reorder Studio' },
  { key: 'calibration', icon: 'inspect', label: 'Shop Calibration', testId: 'inspect-open-calibration-btn', variant: 'compact', title: 'Open Shop Calibration Profile (MEASUREMENT-KIT Tests 1–6)' },
  { key: 'verifyMachine', icon: 'inspect', label: 'Verify Machine', testId: 'inspect-verify-machine-btn', variant: 'accent', title: 'Open Offline Virtual Machine Accuracy & Preflight Verifier' },
  { key: 'studioUnroll', icon: 'loft', label: 'Unroll / Squish', testId: 'inspect-open-unroll-btn', variant: 'compact', title: 'Open Surface Unroll, Squish & 3D Strain Heatmap Studio' },
  { key: 'studioLeather', icon: 'plane', label: 'Leather Studio', testId: 'inspect-open-leather-btn', variant: 'accent', title: 'Open Leathercraft Templates & Hide Nesting Studio' },
  { key: 'studioExport2d', icon: 'export', label: 'Tier-1 Export', testId: 'inspect-open-export2d-btn', variant: 'compact', title: 'Open Tier-1 SVG / DXF / Clicker-Die / Tiled / 3D Interchange Studio' },
  { key: 'shopFolder', icon: 'file-open', label: 'Shop Folder', testId: 'file-shop-folder-btn', variant: 'compact', title: 'Select Shop Output Folder for direct file exports' },
  { key: 'exportStep', icon: 'export', label: 'Export STEP', testId: 'export-step-btn', variant: 'accent' },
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
  readonly onStartCreateSketch3D?: () => void;
  readonly onStartCreateHole?: () => void;
  readonly onStartCreateDraft?: () => void;
  readonly onStartCreateRib?: () => void;
  readonly onStartCreateSplitBody?: () => void;
  readonly onStartCreateScaleBody?: () => void;
  readonly onStartCreateMoveCopyBody?: () => void;
  readonly onStartCreateMoldComp?: () => void;
  readonly onStartCreateDirectEdit?: () => void;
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
  readonly onToggleOfflineVerifierPanel?: () => void;
  readonly isOfflineVerifierPanelOpen?: () => boolean;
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

const AUTOSAVE_LABELS: Readonly<Record<AutosaveState, string>> = {
  idle: 'Ready',
  saving: 'Saving…',
  saved: 'Saved',
  recovered: 'Recovered',
  error: 'Autosave error',
};

type RibbonSketchToolId = CoreSketchToolId | 'spline-control' | 'spline-fit';

export class RibbonBar {
  readonly element: HTMLElement;
  readonly #callbacks: RibbonCallbacks;
  readonly #docTitleEl: HTMLSpanElement;
  readonly #fileBtns: readonly HTMLButtonElement[];
  readonly #fileOpenInput: HTMLInputElement;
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

  readonly #solidCreateBtns: readonly HTMLButtonElement[];
  readonly #panelToggleBtns: readonly (readonly [HTMLButtonElement, (() => boolean) | undefined])[];
  readonly #ribbonUndoBtn: HTMLButtonElement;
  readonly #ribbonRedoBtn: HTMLButtonElement;

  // Sketch Ribbon controls
  readonly #sketchNewBtn: HTMLButtonElement;
  readonly #sketchFinishBtn: HTMLButtonElement;
  readonly #sketchCancelBtn: HTMLButtonElement;
  readonly #sketchNormalToBtn: HTMLButtonElement;
  readonly #sketchToolButtons: Record<RibbonSketchToolId, HTMLButtonElement>;
  readonly #sketchConstructionBtn: HTMLButtonElement;
  readonly #sketchConstraintButtons: Record<CoreConstraintKind, HTMLButtonElement>;
  readonly #sketchAdvancedBtn: HTMLButtonElement;
  readonly #sketchG2Btn: HTMLButtonElement;
  readonly #sketch3dBtn: HTMLButtonElement;

  readonly #inspectTotalVolume: HTMLSpanElement;
  readonly #inspectSelectedVolume: HTMLSpanElement;
  readonly #inspectBoundingBoxLabel: HTMLSpanElement;
  readonly #inspectBoundingBox: HTMLSpanElement;
  readonly #inspectMeshStats: HTMLSpanElement;
  readonly #inspectFeatureCount: HTMLSpanElement;
  readonly #studioBtns: readonly (readonly [HTMLButtonElement, () => boolean])[];
  readonly #fileShopFolderBtn: HTMLButtonElement;

  readonly #exportSchemaSelect: HTMLSelectElement;
  readonly #exportScopeSelect: HTMLSelectElement;
  readonly #exportStepBtn: HTMLButtonElement;
  readonly #stepStatusEl: HTMLSpanElement;

  constructor(callbacks: RibbonCallbacks) {
    this.#callbacks = callbacks;
    this.element = createEl('header', { className: 'workbench-header' });

    // 1. Quick-Access Title Bar
    this.#docTitleEl = createBadge('Part1', 'doc-title');
    const brandGroup = createDivRow(
      'header-brand',
      createIcon('part', 18),
      createBadge('SJ Cad', 'brand-name'),
      createBadge('/', 'brand-divider'),
      this.#docTitleEl,
    );

    const mkB = (
      className: string,
      title: string,
      testId: string,
      icon: IconName,
      iconSize: number,
      onClick: () => void,
      label?: string,
      ariaLabel?: string,
    ): HTMLButtonElement => {
      const btn = createEl(
        'button',
        {
          className,
          title,
          testId,
          attrs: ariaLabel !== undefined ? { type: 'button', 'aria-label': ariaLabel } : { type: 'button' },
        },
        createIcon(icon, iconSize),
        ...(label !== undefined ? [createEl('span', { text: label })] : []),
      );
      btn.addEventListener('click', onClick);
      return btn;
    };

    const fileNewBtn = mkB('quick-file-btn', 'New document', 'file-new-btn', 'file-new', 13, () => callbacks.onNewDocument(), 'New');

    this.#fileOpenInput = createEl('input', {
      className: 'visually-hidden-file-input',
      testId: 'file-open-input',
      attrs: { type: 'file', accept: '.sjcad.json,.json,application/json', 'aria-label': 'Open SJ Cad document file' },
    });
    this.#fileOpenInput.addEventListener('change', () => {
      const file = this.#fileOpenInput.files?.[0];
      this.#fileOpenInput.value = '';
      if (file !== undefined) callbacks.onOpenDocumentFile(file);
    });

    const fileOpenBtn = mkB('quick-file-btn', 'Open .sjcad.json document', 'file-open-btn', 'file-open', 13, () => {
      if (callbacks.onOpenDocumentRequest?.() !== true) this.#fileOpenInput.click();
    }, 'Open');

    const fileSaveBtn = mkB('quick-file-btn', 'Save .sjcad.json document (Ctrl+S)', 'file-save-btn', 'file-save', 13, () => callbacks.onSaveDocument(), 'Save');
    this.#fileBtns = [fileNewBtn, fileOpenBtn, fileSaveBtn];

    this.#autosaveStatusEl = createBadge('Ready', 'autosave-status-pill', 'autosave-status');
    this.#autosaveStatusEl.dataset['autosaveState'] = 'idle';

    const headerLeft = createDivRow(
      'header-left-group',
      brandGroup,
      createDivRow('header-file-actions', fileNewBtn, fileOpenBtn, this.#fileOpenInput, fileSaveBtn, this.#autosaveStatusEl),
    );

    this.#precisionSelect = createCatalogSelectField<PrecisionProfileId>({
      className: 'cad-select cad-select-compact',
      testId: 'precision-profile-select',
      title: 'Domain Precision Profile',
      ariaLabel: 'Precision Profile',
      catalogKey: 'ribbon-precision-profile',
      defaultValue: 'machining',
      onChange: (v) => callbacks.onChangePrecisionProfile(v),
    });

    this.#displayUnitSelect = createCatalogSelectField<DisplayUnit>({
      className: 'cad-select cad-select-compact cad-select-unit',
      testId: 'display-unit-select',
      title: 'Presentational Display Unit (canonical kernel remains mm)',
      ariaLabel: 'Display Unit',
      catalogKey: 'ribbon-display-unit',
      defaultValue: 'mm',
      onChange: (v) => callbacks.onChangeDisplayUnit(v),
    });

    this.#quickUndoBtn = mkB('icon-btn', 'Undo (Ctrl+Z)', 'quick-undo-btn', 'undo', 15, () => callbacks.onUndo(), undefined, 'Undo');
    this.#quickRedoBtn = mkB('icon-btn', 'Redo (Ctrl+Y)', 'quick-redo-btn', 'redo', 15, () => callbacks.onRedo(), undefined, 'Redo');
    this.#quickExportBtn = mkB('quick-export-btn', 'Export ISO-10303-21 STEP', 'quick-export-step-btn', 'export', 14, () => callbacks.onQuickExportStep(), 'Export STEP');

    const initialHoverHelp = callbacks.isHoverHelpEnabled?.() ?? true;
    this.#hoverHelpToggleBtn = createActionButton('?', 'hover-help-toggle-btn', () => callbacks.onToggleHoverHelp?.(), 'icon-btn hover-help-toggle-btn');
    this.#hoverHelpToggleBtn.dataset['active'] = String(initialHoverHelp);
    this.#hoverHelpToggleBtn.setAttribute('aria-pressed', String(initialHoverHelp));
    this.#hoverHelpToggleBtn.setAttribute('aria-label', 'Toggle Hover-Help (F1)');

    this.#statusBadgeEl = createBadge('loading', 'status-badge', 'status-badge');
    this.#statusBadgeEl.dataset['status'] = 'loading';

    const quickTools = createDivRow(
      'header-quick-tools',
      createLabeledField('Profile', this.#precisionSelect, 'header-select-field', 'header-select-label'),
      createLabeledField('Units', this.#displayUnitSelect, 'header-select-field', 'header-select-label'),
      createBadge('', 'toolbar-sep'),
      this.#quickUndoBtn,
      this.#quickRedoBtn,
      createBadge('', 'toolbar-sep'),
      this.#quickExportBtn,
      this.#hoverHelpToggleBtn,
      this.#statusBadgeEl,
    );

    const topBar = createDivRow('header-top-bar', headerLeft, quickTools);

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

    // Build all declarative ribbon action buttons from `RIBBON_BUTTON_SPECS` (`W15-R2`).
    const actions: Readonly<Record<string, () => void>> = {
      box: () => callbacks.onStartCreate('box'),
      cylinder: () => callbacks.onStartCreate('cylinder'),
      sphere: () => callbacks.onStartCreate('sphere'),
      extrude: () => callbacks.onStartCreateExtrude(),
      revolve: () => callbacks.onStartCreateRevolve(),
      fillet: () => callbacks.onStartCreateFillet(),
      chamfer: () => callbacks.onStartCreateChamfer(),
      shell: () => callbacks.onStartCreateShell(),
      boolean: () => callbacks.onStartCreateBoolean(),
      datumPlane: () => callbacks.onStartCreateDatumPlane(),
      datumAxis: () => callbacks.onStartCreateDatumAxis(),
      mirror: () => callbacks.onStartCreateMirror(),
      linearPattern: () => callbacks.onStartCreateLinearPattern(),
      circularPattern: () => callbacks.onStartCreateCircularPattern(),
      loft: () => callbacks.onStartCreateLoft(),
      sweep: () => callbacks.onStartCreateSweep(),
      sketch3d: () => callbacks.onStartCreateSketch3D?.(),
      hole: () => callbacks.onStartCreateHole?.(),
      draft: () => callbacks.onStartCreateDraft?.(),
      rib: () => callbacks.onStartCreateRib?.(),
      splitBody: () => callbacks.onStartCreateSplitBody?.(),
      scaleBody: () => callbacks.onStartCreateScaleBody?.(),
      moveCopyBody: () => callbacks.onStartCreateMoveCopyBody?.(),
      moldComp: () => callbacks.onStartCreateMoldComp?.(),
      directEdit: () => callbacks.onStartCreateDirectEdit?.(),
      surfaceAnalysis: () => callbacks.onToggleSurfaceAnalysisPanel?.(),
      assembly: () => callbacks.onToggleAssemblyPanel?.(),
      machinery: () => callbacks.onToggleMachineryPanel?.(),
      horology: () => callbacks.onToggleHorologyPanel?.(),
      cam: () => callbacks.onToggleCamPanel?.(),
      ribbonUndo: () => callbacks.onUndo(),
      ribbonRedo: () => callbacks.onRedo(),
      sketchNew: () => callbacks.onNewSketch(),
      sketchFinish: () => callbacks.onFinishSketch(),
      sketchCancel: () => callbacks.onCancelSketch(),
      sketchNormalTo: () => callbacks.onNormalToSketch(),
      sketchConstruction: () => callbacks.onToggleSketchConstruction(),
      studioParams: () => callbacks.onOpenStudioDrawer?.('params'),
      calibration: () => callbacks.onToggleCalibrationPanel?.(),
      verifyMachine: () => callbacks.onToggleOfflineVerifierPanel?.(),
      studioUnroll: () => callbacks.onOpenStudioDrawer?.('unroll'),
      studioLeather: () => callbacks.onOpenStudioDrawer?.('leather'),
      studioExport2d: () => callbacks.onOpenStudioDrawer?.('export2d'),
      shopFolder: () => callbacks.onSelectShopOutputFolder?.(),
      exportStep: () => callbacks.onExportStep(),
    };
    const btnByKey = new Map<string, HTMLButtonElement>();
    for (const s of RIBBON_BUTTON_SPECS) {
      const v = s.variant ?? 'default';
      const btn = createEl(
        'button',
        {
          className: v === 'default' ? 'ribbon-action' : `ribbon-action ribbon-action-${v}`,
          testId: s.testId,
          ...(s.title !== undefined ? { title: s.title } : {}),
          attrs: { type: 'button' },
        },
        createIcon(s.icon, v === 'compact' ? 15 : 18),
        createEl('span', { className: 'ribbon-action-label', text: s.label }),
      );
      const onClick = s.key.startsWith('tool:')
        ? () => callbacks.onSelectSketchTool(s.key.slice(5) as SketchToolId)
        : actions[s.key]!;
      btn.addEventListener('click', onClick);
      btnByKey.set(s.key, btn);
    }
    const b = (k: string): HTMLButtonElement => btnByKey.get(k)!;
    const bs = (...ks: string[]): HTMLButtonElement[] => ks.map(b);

    this.#solidCreateBtns = bs(
      'box', 'cylinder', 'sphere', 'extrude', 'revolve', 'fillet', 'chamfer', 'shell', 'boolean',
      'datumPlane', 'datumAxis', 'mirror', 'linearPattern', 'circularPattern', 'loft', 'sweep',
      'hole', 'draft', 'rib', 'splitBody', 'scaleBody', 'moveCopyBody', 'moldComp', 'directEdit',
    );
    this.#panelToggleBtns = [
      [b('surfaceAnalysis'), callbacks.isSurfaceAnalysisPanelOpen],
      [b('assembly'), callbacks.isAssemblyPanelOpen],
      [b('machinery'), callbacks.isMachineryPanelOpen],
      [b('horology'), callbacks.isHorologyPanelOpen],
      [b('cam'), callbacks.isCamPanelOpen],
    ];
    this.#ribbonUndoBtn = b('ribbonUndo');
    this.#ribbonRedoBtn = b('ribbonRedo');

    const makeGroup = (
      title: string,
      groupActions: readonly (Node | string | null | undefined)[],
      opts?: { readonly className?: string; readonly testId?: string; readonly bodyClass?: string },
    ): HTMLDivElement =>
      createFieldGroup(
        opts?.className !== undefined ? `ribbon-group ${opts.className}` : 'ribbon-group',
        opts?.testId,
        createDivRow(opts?.bodyClass ?? 'ribbon-group-actions', ...groupActions),
        createDivRow('ribbon-group-title', title),
      );

    const makePanel = (testId: string, ...children: Node[]): HTMLDivElement =>
      createFieldGroup('ribbon-panel', testId, ...children);

    const solidPanel = makePanel(
      'ribbon-panel-solid',
      makeGroup('SKETCH FEATURES', bs('extrude', 'revolve')),
      makeGroup('CREATE PRIMITIVE', bs('box', 'cylinder', 'sphere')),
      makeGroup('MODIFY', bs('fillet', 'chamfer', 'shell', 'boolean')),
      makeGroup('CONSTRUCT', bs('datumPlane', 'datumAxis')),
      makeGroup('PATTERN & MIRROR', bs('mirror', 'linearPattern', 'circularPattern')),
      makeGroup('SWEEP & LOFT', bs('loft', 'sweep')),
      makeGroup('SOLID TOOLS', bs('hole', 'draft', 'rib', 'splitBody', 'scaleBody', 'moveCopyBody', 'moldComp', 'directEdit'), { testId: 'ribbon-group-m34c' }),
      makeGroup('HISTORY', [this.#ribbonUndoBtn, this.#ribbonRedoBtn]),
    );

    // 4. SKETCH Ribbon Panel
    this.#sketchNewBtn = b('sketchNew');
    this.#sketchFinishBtn = b('sketchFinish');
    this.#sketchCancelBtn = b('sketchCancel');
    this.#sketchNormalToBtn = b('sketchNormalTo');

    const sketchSessionGroup = makeGroup('SKETCH SESSION', [
      this.#sketchNewBtn,
      this.#sketchFinishBtn,
      this.#sketchCancelBtn,
      this.#sketchNormalToBtn,
    ]);

    const sketchTools = {} as Record<RibbonSketchToolId, HTMLButtonElement>;
    for (const t of ['select', 'line', 'rectangle', 'circle', 'arc', 'point', 'dimension', 'spline-control', 'spline-fit'] as const) {
      sketchTools[t] = b(`tool:${t}`);
    }
    this.#sketchToolButtons = sketchTools;
    this.#sketchConstructionBtn = b('sketchConstruction');

    const sketchDrawGroup = makeGroup('DRAW', [
      ...bs('tool:select', 'tool:line', 'tool:rectangle', 'tool:circle', 'tool:arc', 'tool:point', 'tool:dimension'),
      this.#sketchConstructionBtn,
    ]);

    const constraintButtonsMap = {} as Record<CoreConstraintKind, HTMLButtonElement>;
    const constraintGrid = createDivRow('sketch-constraint-grid');
    for (const def of getConstraintButtonDefs()) {
      const btn = createActionButton(
        def.glyph,
        `sketch-constraint-${def.kind}`,
        () => callbacks.onApplySketchConstraint(def.kind),
        'sketch-constraint-btn',
        def.title,
      );
      btn.setAttribute('aria-label', def.title);
      constraintButtonsMap[def.kind] = btn;
      constraintGrid.append(btn);
    }
    this.#sketchConstraintButtons = constraintButtonsMap;

    const sketchConstraintGroup = createDivRow(
      'ribbon-group ribbon-group-no-border',
      constraintGrid,
      createDivRow('ribbon-group-title', 'CONSTRAINTS'),
    );

    this.#sketchAdvancedBtn = createActionButton(
      'More ▾',
      'sketch-advanced-tools-btn',
      () => callbacks.onToggleSketchAdvancedPopover(),
      'sketch-advanced-trigger-btn',
      'Advanced Sketch Tools (Ellipse, Slots, Polygon, Project, Text, Modify, Symmetric/Collinear)',
    );
    this.#sketchAdvancedBtn.setAttribute('aria-expanded', 'false');

    const sketchAdvancedWrap = createDivRow('sketch-advanced-trigger-wrap', this.#sketchAdvancedBtn);

    this.#sketchG2Btn = createActionButton(
      'G2',
      'sketch-constraint-g2',
      () => callbacks.onApplySketchConstraint('g2'),
      'sketch-constraint-btn sketch-g2-btn',
      'G2 Curvature Continuity (select spline + spline/arc/line)',
    );
    this.#sketchG2Btn.setAttribute('aria-label', 'G2 Curvature Continuity');

    const sketchSplineGroup = makeGroup(
      'SPLINE & G2',
      [sketchTools['spline-control'], sketchTools['spline-fit'], this.#sketchG2Btn],
      { testId: 'ribbon-group-sketch-spline' },
    );

    this.#sketch3dBtn = b('sketch3d');
    const sketch3dGroup = makeGroup(
      '3D SKETCH',
      [this.#sketch3dBtn],
      { testId: 'ribbon-group-sketch-3d' },
    );

    const sketchPanel = createFieldGroup(
      'ribbon-panel ribbon-panel-sketch-hidden-scroll',
      'ribbon-panel-sketch',
      sketchSessionGroup,
      sketchDrawGroup,
      sketchConstraintGroup,
      sketchAdvancedWrap,
      sketchSplineGroup,
      sketch3dGroup,
    );

    // 5. Studio, Calibration & Vertical Workbench Controls
    const totalVol = createMetricBox('Visible Volume', 'inspect-total-volume');
    const selectedVol = createMetricBox('Selected Volume', 'inspect-selected-volume');
    const bboxMetric = createMetricBox('Bounding Box (mm)', 'inspect-bounding-box');
    const meshMetric = createMetricBox('Tessellation', 'inspect-mesh-stats');
    const featMetric = createMetricBox('Features', 'inspect-feature-count');

    this.#inspectTotalVolume = totalVol.value;
    this.#inspectSelectedVolume = selectedVol.value;
    this.#inspectBoundingBoxLabel = bboxMetric.labelEl;
    this.#inspectBoundingBox = bboxMetric.value;
    this.#inspectMeshStats = meshMetric.value;
    this.#inspectFeatureCount = featMetric.value;

    this.#fileShopFolderBtn = b('shopFolder');
    this.#studioBtns = [
      [b('studioParams'), () => (callbacks.getActiveStudioTab?.() ?? null) === 'params'],
      [b('calibration'), () => callbacks.isCalibrationPanelOpen?.() === true],
      [b('verifyMachine'), () => callbacks.isOfflineVerifierPanelOpen?.() === true],
      [b('studioUnroll'), () => (callbacks.getActiveStudioTab?.() ?? null) === 'unroll'],
      [b('studioLeather'), () => (callbacks.getActiveStudioTab?.() ?? null) === 'leather'],
      [b('studioExport2d'), () => (callbacks.getActiveStudioTab?.() ?? null) === 'export2d'],
    ];

    const leatherPanel = makePanel('ribbon-panel-leather', makeGroup('LEATHERCRAFT & SURFACING', bs('studioLeather', 'studioUnroll'), { testId: 'ribbon-group-leather' }));
    const assemblyPanel = makePanel('ribbon-panel-assembly', makeGroup('MULTI-BODY ASSEMBLY', bs('assembly'), { testId: 'ribbon-group-assembly' }));
    const machineryPanel = makePanel('ribbon-panel-machinery', makeGroup('INDUSTRIAL MACHINERY', bs('machinery'), { testId: 'ribbon-group-machinery' }));
    const horologyPanel = makePanel('ribbon-panel-horology', makeGroup('MECHANICAL HOROLOGY', bs('horology'), { testId: 'ribbon-group-horology' }));
    const camPanel = makePanel('ribbon-panel-cam', makeGroup('MULTI-AXIS CAM', bs('cam'), { testId: 'ribbon-group-cam' }));

    const inspectPanel = makePanel(
      'ribbon-panel-inspect',
      makeGroup('PARAMETERS & CALIBRATION', bs('studioParams', 'surfaceAnalysis', 'calibration', 'verifyMachine'), { testId: 'ribbon-group-inspect-tools' }),
      makeGroup('MASS & B-REP PROPERTIES', [totalVol.box, selectedVol.box, bboxMetric.box, meshMetric.box, featMetric.box], { className: 'ribbon-group-wide', bodyClass: 'inspect-strip' }),
    );

    // 6. EXPORT Ribbon Panel
    this.#exportSchemaSelect = createCatalogSelectField<StepSchema>({
      className: 'cad-select',
      testId: 'export-schema-select',
      ariaLabel: 'STEP Schema',
      catalogKey: 'ribbon-export-schema',
      defaultValue: 'AP214',
      onChange: (v) => callbacks.onChangeExportSchema(v),
    });

    this.#exportScopeSelect = createCatalogSelectField<StepExportScope>({
      className: 'cad-select',
      testId: 'export-scope-select',
      ariaLabel: 'Export Scope',
      catalogKey: 'ribbon-export-scope',
      defaultValue: 'visible',
      onChange: (v) => callbacks.onChangeExportScope(v),
    });

    this.#exportStepBtn = b('exportStep');

    this.#stepStatusEl = createBadge('Ready to export ISO-10303-21 STEP', 'step-status-pill', 'step-status');

    const exportPanel = makePanel(
      'ribbon-panel-export',
      makeGroup(
        'EXACT B-REP INTERCHANGE (ISO-10303-21)',
        [
          createLabeledField('Schema', this.#exportSchemaSelect, 'inline-field', 'inline-field-label'),
          createLabeledField('Scope', this.#exportScopeSelect, 'inline-field', 'inline-field-label'),
          this.#exportStepBtn,
          this.#stepStatusEl,
        ],
        { bodyClass: 'export-controls-row' },
      ),
      makeGroup('PRODUCTION 2D / 3D INTERCHANGE', [b('studioExport2d'), this.#fileShopFolderBtn], { testId: 'ribbon-group-export-production' }),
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

    const ribbonDeck = createDivRow('ribbon-deck', ...RIBBON_TABS.map((tab) => this.#panels[tab]));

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
    this.#autosaveStatusEl.textContent = AUTOSAVE_LABELS[state.autosaveState];

    const ready = state.appStatus === 'ready' && !state.busy;
    const editingSketch = state.sketchMode === 'editing';
    const pickingPlane = state.sketchMode === 'picking-plane';
    const sketchSnap = state.sketchSnapshot;

    const allowFileActions = ready && !editingSketch;
    for (const btn of this.#fileBtns) btn.disabled = !allowFileActions;

    syncSelectValue(this.#precisionSelect, evaluation?.state.precisionProfile ?? 'machining');
    this.#precisionSelect.disabled = !ready;

    syncSelectValue(this.#displayUnitSelect, state.displayUnit);
    this.#displayUnitSelect.disabled = state.appStatus !== 'ready';

    const canUndo = editingSketch ? sketchSnap?.canUndo === true : ready && (evaluation?.canUndo ?? false);
    const canRedo = editingSketch ? sketchSnap?.canRedo === true : ready && (evaluation?.canRedo ?? false);
    this.#quickUndoBtn.disabled = !canUndo;
    this.#quickRedoBtn.disabled = !canRedo;
    this.#ribbonUndoBtn.disabled = !ready || editingSketch || !(evaluation?.canUndo ?? false);
    this.#ribbonRedoBtn.disabled = !ready || editingSketch || !(evaluation?.canRedo ?? false);

    const allowSolidCreate = ready && state.sketchMode === 'inactive';
    for (const btn of this.#solidCreateBtns) btn.disabled = !allowSolidCreate;
    for (const [btn, isOpen] of this.#panelToggleBtns) {
      btn.disabled = !allowSolidCreate;
      btn.classList.toggle('active', isOpen?.() === true);
    }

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

    for (const [tool, btn] of Object.entries(this.#sketchToolButtons) as [RibbonSketchToolId, HTMLButtonElement][]) {
      btn.disabled = !editingSketch;
      const isActiveTool = editingSketch && sketchSnap?.activeTool === tool;
      btn.classList.toggle('active', isActiveTool);
      btn.dataset['active'] = String(isActiveTool);
    }

    const constructionOn = editingSketch && sketchSnap?.constructionMode === true;
    this.#sketchConstructionBtn.disabled = !editingSketch;
    this.#sketchConstructionBtn.classList.toggle('active', constructionOn);
    this.#sketchConstructionBtn.dataset['active'] = String(constructionOn);

    for (const [kind, btn] of Object.entries(this.#sketchConstraintButtons) as [CoreConstraintKind, HTMLButtonElement][]) {
      btn.disabled = !editingSketch || !this.#callbacks.canApplySketchConstraint(kind);
    }

    const advOpen = editingSketch && this.#callbacks.isSketchAdvancedPopoverOpen();
    this.#sketchAdvancedBtn.disabled = !editingSketch;
    this.#sketchAdvancedBtn.classList.toggle('active', advOpen);
    this.#sketchAdvancedBtn.setAttribute('aria-expanded', String(advOpen));

    this.#sketchG2Btn.disabled = !editingSketch;
    this.#sketchG2Btn.dataset['eligible'] = String(editingSketch && this.#callbacks.canApplySketchConstraint('g2'));
    this.#sketch3dBtn.disabled = !ready || state.sketchMode !== 'inactive';

    // Update INSPECT / LEATHER / EXPORT Studio, Calibration & Shop Folder buttons
    const allowStudio = ready && !editingSketch;
    for (const [btn, isActive] of this.#studioBtns) {
      btn.disabled = !allowStudio;
      btn.classList.toggle('active', isActive());
    }
    this.#fileShopFolderBtn.disabled = !allowStudio;
    const shopFolderName = this.#callbacks.getShopOutputFolderName?.() ?? null;
    this.#fileShopFolderBtn.classList.toggle('active', shopFolderName !== null);
    this.#fileShopFolderBtn.dataset['folderName'] = shopFolderName ?? '';
    this.#fileShopFolderBtn.title =
      shopFolderName !== null
        ? `Shop Output Folder: ${shopFolderName} (click to change)`
        : 'Select Shop Output Folder for direct file exports';

    this.#inspectBoundingBoxLabel.textContent = `Bounding Box (${displayUnitLabel(state.displayUnit)})`;
    if (evaluation === null) {
      for (const el of [this.#inspectTotalVolume, this.#inspectSelectedVolume, this.#inspectBoundingBox, this.#inspectMeshStats, this.#inspectFeatureCount]) {
        el.textContent = '—';
      }
    } else {
      this.#inspectTotalVolume.textContent = formatVolume(evaluation.totalVisibleVolume, state.displayUnit);
      const selected = evaluation.features.find((f) => f.id === state.selectedFeatureId);
      this.#inspectSelectedVolume.textContent =
        selected !== undefined ? `${formatVolume(selected.volume, state.displayUnit)} (${selected.name})` : 'None';
      this.#inspectBoundingBox.textContent =
        evaluation.boundingBox === null ? 'Empty' : formatBoundingBoxDimensions(evaluation.boundingBox, state.displayUnit);
      this.#inspectMeshStats.textContent = `${String(evaluation.totalTriangleCount)} tris / ${String(evaluation.totalVertexCount)} verts`;
      this.#inspectFeatureCount.textContent = `${String(evaluation.visibleFeatureCount)} / ${String(evaluation.featureCount)} visible`;
    }

    syncSelectValue(this.#exportSchemaSelect, state.exportSchema);
    syncSelectValue(this.#exportScopeSelect, state.exportScope);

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
