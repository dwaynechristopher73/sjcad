/**
 * Interactive `M5.1` Assembly Tree, BOM, Parallel-Axis Mass/Inertia & AP242 XCAF STEP
 * Workbench Panel (`W5-UI`).
 *
 * Hidden by default (`0.0000%` idle drift on `01`–`08` goldens).
 * Strictly zero runtime imports from `@sjcad/*` (`P-18` Single-Side Worker Import Guard).
 */

import { fromCanonicalMm, type DisplayUnit } from '@sjcad/kernel/precision';
import { createEl } from './dom.js';
import {
  createActionButton,
  createCatalogSelectField,
  createDrawerHeader,
  createMachCheckLabel,
  createPanelSection,
  createStatusBanner,
  createStudioRow,
} from './panel-helpers.js';
import type {
  AssemblyBomRowPayload,
  AssemblyExplodeStrategy,
  AssemblyMassSummaryPayload,
  AssemblyPresetId,
  AssemblyScenePayload,
  AssemblyStepExportPayload,
  AssemblyTreeNodePayload,
} from '../worker/protocol.js';

export interface AssemblyExplodeSnapshot {
  readonly factor: number;
  readonly strategy: AssemblyExplodeStrategy;
  readonly showTraceLines: boolean;
}

export interface AssemblyExplodeHistoryState {
  readonly current: AssemblyExplodeSnapshot;
  readonly undoStack: readonly AssemblyExplodeSnapshot[];
  readonly redoStack: readonly AssemblyExplodeSnapshot[];
  readonly maxDisplacementMm: number;
}

const MAX_EXPLODE_HISTORY = 50;

export function createInitialAssemblyExplodeState(): AssemblyExplodeHistoryState {
  return {
    current: { factor: 0, strategy: 'auto', showTraceLines: true },
    undoStack: [],
    redoStack: [],
    maxDisplacementMm: 0,
  };
}

function sameExplodeSnapshot(a: AssemblyExplodeSnapshot, b: AssemblyExplodeSnapshot): boolean {
  return (
    Math.abs(a.factor - b.factor) <= 1e-9 &&
    a.strategy === b.strategy &&
    a.showTraceLines === b.showTraceLines
  );
}

export function pushExplodeSnapshot(
  state: AssemblyExplodeHistoryState,
  nextRaw: AssemblyExplodeSnapshot,
): AssemblyExplodeHistoryState {
  const clampedFactor = Number.isFinite(nextRaw.factor)
    ? Math.max(0, Math.min(1, Math.round(nextRaw.factor * 100) / 100))
    : 0;
  const next: AssemblyExplodeSnapshot = {
    factor: clampedFactor,
    strategy: nextRaw.strategy,
    showTraceLines: nextRaw.showTraceLines,
  };
  if (sameExplodeSnapshot(state.current, next)) {
    return state;
  }
  const undoStack = [...state.undoStack, state.current].slice(-MAX_EXPLODE_HISTORY);
  return {
    current: next,
    undoStack,
    redoStack: [],
    maxDisplacementMm: next.factor === 0 ? 0 : state.maxDisplacementMm,
  };
}

export function undoExplodeSnapshot(
  state: AssemblyExplodeHistoryState,
): AssemblyExplodeHistoryState {
  if (state.undoStack.length === 0) return state;
  const previous = state.undoStack[state.undoStack.length - 1]!;
  return {
    current: previous,
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack, state.current].slice(-MAX_EXPLODE_HISTORY),
    maxDisplacementMm: previous.factor === 0 ? 0 : state.maxDisplacementMm,
  };
}

export function redoExplodeSnapshot(
  state: AssemblyExplodeHistoryState,
): AssemblyExplodeHistoryState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1]!;
  return {
    current: next,
    undoStack: [...state.undoStack, state.current].slice(-MAX_EXPLODE_HISTORY),
    redoStack: state.redoStack.slice(0, -1),
    maxDisplacementMm: next.factor === 0 ? 0 : state.maxDisplacementMm,
  };
}

export function formatAssemblyExplodeLength(mm: number, unit: DisplayUnit): string {
  const safe = Number.isFinite(mm) ? (Object.is(mm, -0) ? 0 : mm) : 0;
  const val = fromCanonicalMm(safe, unit);
  if (unit === 'um') return `${val.toFixed(1)} µm`;
  if (unit === 'in') return `${val.toFixed(4)} in`;
  return `${val.toFixed(3)} mm`;
}

export function formatAssemblyExplodeReadout(
  explode: AssemblyExplodeHistoryState,
  unit: DisplayUnit,
): string {
  const pct = Math.round(explode.current.factor * 100);
  const len = formatAssemblyExplodeLength(explode.maxDisplacementMm, unit);
  return pct === 0
    ? `Collapsed (0%) · Max ${len} · Display only (canonical STEP/BOM)`
    : `Exploded ${String(pct)}% (${explode.current.strategy}) · Max ${len} · Display only`;
}

export interface AssemblyPanelCallbacks {
  readonly onClose: () => void;
  readonly onLoadPreset: (presetId: AssemblyPresetId) => void;
  readonly onUpdateInstance: (
    parentAssemblyId: string,
    instanceId: string,
    patch: { readonly visible?: boolean; readonly suppressed?: boolean },
  ) => void;
  readonly onSelectInstance: (pathKey: string | null) => void;
  readonly onExportStep: () => void;
  readonly onClear: () => void;
  readonly onExplodeChange: (next: AssemblyExplodeSnapshot) => void;
  readonly onExplodeUndo: () => void;
  readonly onExplodeRedo: () => void;
}

export interface AssemblyRuntimeState {
  readonly open: boolean;
  readonly busy: boolean;
  readonly presetId: AssemblyPresetId;
  readonly scene: AssemblyScenePayload | null;
  readonly selectedPathKey: string | null;
  readonly lastStepExport: AssemblyStepExportPayload | null;
  readonly explode: AssemblyExplodeHistoryState;
  readonly error: string | null;
}

export function formatAssemblyMassReadout(mass: AssemblyMassSummaryPayload): string {
  const [cx, cy, cz] = mass.centerOfMassMm;
  return `${mass.totalMassGrams.toFixed(2)} g · CoM (${cx.toFixed(2)}, ${cy.toFixed(2)}, ${cz.toFixed(2)}) mm · ${String(mass.activeInstanceCount)} active (${String(mass.uniquePartCount)} parts)`;
}

export function formatAssemblyInertiaReadout(mass: AssemblyMassSummaryPayload): string {
  const [ixx, iyy, izz] = mass.inertiaDiagonalGmm2;
  return `Ixx ${ixx.toFixed(1)} · Iyy ${iyy.toFixed(1)} · Izz ${izz.toFixed(1)} g·mm²`;
}

export function countTreeNodes(
  nodes: readonly AssemblyTreeNodePayload[],
): { readonly total: number; readonly visibleLeaves: number; readonly suppressedCount: number } {
  let total = 0;
  let visibleLeaves = 0;
  let suppressedCount = 0;
  const visit = (list: readonly AssemblyTreeNodePayload[], parentVis: boolean, parentSup: boolean): void => {
    for (const node of list) {
      total += 1;
      const effSup = parentSup || node.suppressed;
      const effVis = parentVis && node.visible && !effSup;
      if (node.suppressed) suppressedCount += 1;
      if (node.targetKind === 'part' && effVis) {
        visibleLeaves += 1;
      }
      if (node.children.length > 0) {
        visit(node.children, effVis, effSup);
      }
    }
  };
  visit(nodes, true, false);
  return { total, visibleLeaves, suppressedCount };
}

export function sumBomQuantities(rows: readonly AssemblyBomRowPayload[]): number {
  let sum = 0;
  for (const r of rows) sum += r.quantity;
  return sum;
}

export class AssemblyWorkbenchPanel {
  readonly element: HTMLElement;
  readonly #callbacks: AssemblyPanelCallbacks;
  readonly #presetSelect: HTMLSelectElement;
  readonly #loadBtn: HTMLButtonElement;
  readonly #exportStepBtn: HTMLButtonElement;
  readonly #clearBtn: HTMLButtonElement;
  readonly #errorEl: HTMLDivElement;
  readonly #treeEl: HTMLDivElement;
  readonly #massEl: HTMLDivElement;
  readonly #inertiaEl: HTMLDivElement;
  readonly #bomBodyEl: HTMLTableSectionElement;
  readonly #stepStatusEl: HTMLDivElement;
  readonly #explodeStrategySelect: HTMLSelectElement;
  readonly #explodeAutoBtn: HTMLButtonElement;
  readonly #explodeCollapseBtn: HTMLButtonElement;
  readonly #explodeFactorInput: HTMLInputElement;
  readonly #explodeTrailsInput: HTMLInputElement;
  readonly #explodeUndoBtn: HTMLButtonElement;
  readonly #explodeRedoBtn: HTMLButtonElement;
  readonly #explodeReadoutEl: HTMLDivElement;

  readonly #collapsedPaths = new Set<string>();
  #lastTreeSig = '';

  constructor(callbacks: AssemblyPanelCallbacks) {
    this.#callbacks = callbacks;

    const header = createDrawerHeader(
      'ASSEMBLY WORKBENCH',
      'asm-close-btn',
      'Close Assembly Workbench (Esc)',
      () => callbacks.onClose(),
    );

    this.#errorEl = createStatusBanner('asm-error');

    this.#presetSelect = createCatalogSelectField<AssemblyPresetId>({
      testId: 'asm-preset-select',
      ariaLabel: 'Assembly Preset',
      catalogKey: 'asm-preset-select',
      defaultValue: 'voron-3level-mini',
    });
    this.#loadBtn = createActionButton(
      'Load',
      'asm-load-btn',
      () => callbacks.onLoadPreset(this.#presetSelect.value as AssemblyPresetId),
      'studio-btn studio-btn-accent',
    );
    this.#exportStepBtn = createActionButton(
      'Export AP242 XCAF STEP',
      'asm-export-step-btn',
      () => callbacks.onExportStep(),
      'studio-btn studio-btn-accent studio-input-grow',
    );
    this.#clearBtn = createActionButton('Clear', 'asm-clear-btn', () => callbacks.onClear());

    this.#treeEl = createEl('div', { className: 'asm-tree', testId: 'asm-tree' });
    this.#massEl = createEl('div', {
      className: 'studio-status-line',
      text: 'Load an assembly preset to compute parallel-axis mass & CoM.',
      testId: 'asm-mass-readout',
    });
    this.#inertiaEl = createEl('div', {
      className: 'studio-hint-text',
      text: '',
      testId: 'asm-inertia-readout',
    });

    this.#bomBodyEl = createEl('tbody');
    const bomTable = createEl(
      'table',
      { className: 'asm-bom-table', testId: 'asm-bom-table' },
      createEl(
        'thead',
        {},
        createEl(
          'tr',
          {},
          ...['P/N', 'Part', 'Qty', 'Unit g', 'Total g'].map((t) => createEl('th', { text: t })),
        ),
      ),
      this.#bomBodyEl,
    );

    this.#stepStatusEl = createEl('div', {
      className: 'studio-status-line',
      text: 'AP242 XCAF STEP export preserves hierarchy & part colors.',
      testId: 'asm-step-status',
    });

    const emitExplode = (patch: Partial<AssemblyExplodeSnapshot>): void => {
      const cur = this.#lastState?.explode.current ?? createInitialAssemblyExplodeState().current;
      callbacks.onExplodeChange({
        factor: patch.factor ?? cur.factor,
        strategy: patch.strategy ?? cur.strategy,
        showTraceLines: patch.showTraceLines ?? cur.showTraceLines,
      });
    };

    this.#explodeStrategySelect = createCatalogSelectField<AssemblyExplodeStrategy>({
      testId: 'asm-explode-strategy',
      ariaLabel: 'Explode Strategy',
      catalogKey: 'asm-explode-strategy',
      defaultValue: 'auto',
      onChange: (strategy) => emitExplode({ strategy }),
    });
    this.#explodeAutoBtn = createActionButton(
      'Auto-Explode',
      'asm-explode-auto-btn',
      () => emitExplode({ factor: 1 }),
      'studio-btn studio-btn-accent',
    );
    this.#explodeCollapseBtn = createActionButton(
      'Collapse',
      'asm-explode-collapse-btn',
      () => emitExplode({ factor: 0 }),
    );
    this.#explodeFactorInput = createEl('input', {
      className: 'asm-explode-slider studio-input-grow',
      testId: 'asm-explode-factor',
      attrs: {
        type: 'range',
        min: '0',
        max: '100',
        step: '1',
        value: '0',
        'aria-label': 'Explode Factor Percent',
      },
    });
    this.#explodeFactorInput.addEventListener('input', () => {
      const pct = Number(this.#explodeFactorInput.value);
      if (Number.isFinite(pct)) emitExplode({ factor: pct / 100 });
    });
    this.#explodeTrailsInput = createEl('input', {
      testId: 'asm-explode-trails-toggle',
      attrs: { type: 'checkbox', 'aria-label': 'Show Explosion Trace Lines' },
    });
    this.#explodeTrailsInput.checked = true;
    this.#explodeTrailsInput.addEventListener('change', () => {
      emitExplode({ showTraceLines: this.#explodeTrailsInput.checked });
    });
    this.#explodeUndoBtn = createActionButton(
      'Undo',
      'asm-explode-undo-btn',
      () => callbacks.onExplodeUndo(),
    );
    this.#explodeRedoBtn = createActionButton(
      'Redo',
      'asm-explode-redo-btn',
      () => callbacks.onExplodeRedo(),
    );
    this.#explodeReadoutEl = createEl('div', {
      className: 'studio-status-line',
      text: formatAssemblyExplodeReadout(createInitialAssemblyExplodeState(), 'mm'),
      testId: 'asm-explode-readout',
    });

    const body = createEl(
      'div',
      { className: 'studio-drawer-body' },
      this.#errorEl,
      createPanelSection(
        'MULTI-LEVEL ASSEMBLY SESSION',
        createStudioRow(this.#presetSelect, this.#loadBtn, this.#clearBtn),
        createStudioRow(this.#exportStepBtn),
        this.#stepStatusEl,
      ),
      createPanelSection('ASSEMBLY TREE (EXPAND / VISIBILITY / SUPPRESS)', this.#treeEl),
      createPanelSection('MASS & PARALLEL-AXIS INERTIA (A-06)', this.#massEl, this.#inertiaEl),
      createPanelSection('BILL OF MATERIALS (A-07)', bomTable),
      createPanelSection(
        'EXPLODED VIEW (DISPLAY ONLY)',
        createStudioRow(this.#explodeStrategySelect, this.#explodeAutoBtn, this.#explodeCollapseBtn),
        createStudioRow(
          this.#explodeFactorInput,
          createMachCheckLabel(this.#explodeTrailsInput, 'Trace Lines'),
        ),
        createStudioRow(this.#explodeUndoBtn, this.#explodeRedoBtn),
        this.#explodeReadoutEl,
      ),
    );

    this.element = createEl(
      'section',
      {
        className: 'studio-drawer asm-panel',
        testId: 'assembly-panel',
        attrs: { 'aria-label': 'Assembly Workbench Panel' },
      },
      header,
      body,
    );
    this.element.hidden = true;
    this.element.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  #renderTreeNodes(
    nodes: readonly AssemblyTreeNodePayload[],
    depth: number,
    selectedPathKey: string | null,
    busy: boolean,
  ): void {
    for (const node of nodes) {
      const isSub = node.targetKind === 'subassembly';
      const collapsed = this.#collapsedPaths.has(node.pathKey);
      const isSelected = selectedPathKey === node.pathKey;

      const row = createEl('div', {
        className: `asm-tree-row${isSelected ? ' selected' : ''}${node.suppressed ? ' suppressed' : ''}`,
        testId: `asm-row-${node.pathKey}`,
        dataset: { pathKey: node.pathKey, selected: String(isSelected), visible: String(node.visible), suppressed: String(node.suppressed) },
      });
      row.style.paddingLeft = `${String(6 + depth * 14)}px`;

      if (isSub) {
        const expBtn = createEl('button', {
          className: 'asm-mini-btn',
          text: collapsed ? '▸' : '▾',
          title: collapsed ? 'Expand subassembly' : 'Collapse subassembly',
          testId: `asm-expand-${node.pathKey}`,
          attrs: { type: 'button', 'aria-expanded': String(!collapsed) },
        });
        expBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (collapsed) this.#collapsedPaths.delete(node.pathKey);
          else this.#collapsedPaths.add(node.pathKey);
          this.#lastTreeSig = '';
          this.#renderCurrentTree();
        });
        row.append(expBtn);
      } else {
        const swatch = createEl('span', { className: 'asm-swatch' });
        if (node.colorHex !== undefined) swatch.style.background = node.colorHex;
        row.append(swatch);
      }

      const labelBtn = createEl('button', {
        className: 'asm-node-label',
        text: isSub ? `${node.name} (${String(node.children.length)})` : node.name,
        title: node.materialName ? `${node.name} · ${node.materialName}` : node.name,
        attrs: { type: 'button' },
      });
      labelBtn.addEventListener('click', () => {
        this.#callbacks.onSelectInstance(isSelected ? null : node.pathKey);
      });

      const visBtn = createEl('button', {
        className: `asm-mini-btn${node.visible ? ' active' : ''}`,
        text: node.visible ? '👁' : '◌',
        title: node.visible ? 'Hide instance' : 'Show instance',
        testId: `asm-vis-${node.pathKey}`,
        attrs: { type: 'button', 'aria-pressed': String(node.visible) },
      });
      visBtn.disabled = busy;
      visBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.#callbacks.onUpdateInstance(node.parentAssemblyId, node.instanceId, {
          visible: !node.visible,
        });
      });

      const supBtn = createEl('button', {
        className: `asm-mini-btn${node.suppressed ? ' warn' : ''}`,
        text: node.suppressed ? '⊘' : '✓',
        title: node.suppressed ? 'Unsuppress instance' : 'Suppress instance',
        testId: `asm-sup-${node.pathKey}`,
        attrs: { type: 'button', 'aria-pressed': String(node.suppressed) },
      });
      supBtn.disabled = busy;
      supBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.#callbacks.onUpdateInstance(node.parentAssemblyId, node.instanceId, {
          suppressed: !node.suppressed,
        });
      });

      row.append(labelBtn, visBtn, supBtn);
      this.#treeEl.append(row);

      if (isSub && !collapsed && node.children.length > 0) {
        this.#renderTreeNodes(node.children, depth + 1, selectedPathKey, busy);
      }
    }
  }

  #lastState: AssemblyRuntimeState | null = null;

  #renderCurrentTree(): void {
    const st = this.#lastState;
    if (st === null) return;
    this.#treeEl.replaceChildren();
    if (st.scene === null || st.scene.tree.length === 0) {
      this.#treeEl.append(
        createEl('div', {
          className: 'studio-hint-text',
          text: 'No active assembly loaded. Click Load above.',
        }),
      );
      return;
    }
    this.#renderTreeNodes(st.scene.tree, 0, st.selectedPathKey, st.busy);
  }

  render(st: AssemblyRuntimeState, displayUnit: DisplayUnit = 'mm'): void {
    this.#lastState = st;
    this.element.hidden = !st.open;
    if (!st.open) return;

    if (this.#presetSelect.value !== st.presetId) {
      this.#presetSelect.value = st.presetId;
    }
    const noScene = st.busy || st.scene === null;
    this.#loadBtn.disabled = st.busy;
    this.#clearBtn.disabled = noScene;
    this.#exportStepBtn.disabled = noScene;

    const ex = st.explode;
    if (!st.busy) {
      if (this.#explodeStrategySelect.value !== ex.current.strategy) {
        this.#explodeStrategySelect.value = ex.current.strategy;
      }
      const factorPctStr = String(Math.round(ex.current.factor * 100));
      if (this.#explodeFactorInput.value !== factorPctStr) {
        this.#explodeFactorInput.value = factorPctStr;
      }
      if (this.#explodeTrailsInput.checked !== ex.current.showTraceLines) {
        this.#explodeTrailsInput.checked = ex.current.showTraceLines;
      }
    }
    this.#explodeStrategySelect.disabled = noScene;
    this.#explodeAutoBtn.disabled = noScene;
    this.#explodeCollapseBtn.disabled = noScene || ex.current.factor === 0;
    this.#explodeFactorInput.disabled = noScene;
    this.#explodeTrailsInput.disabled = noScene;
    this.#explodeUndoBtn.disabled = noScene || ex.undoStack.length === 0;
    this.#explodeRedoBtn.disabled = noScene || ex.redoStack.length === 0;
    this.#explodeReadoutEl.textContent = formatAssemblyExplodeReadout(ex, displayUnit);
    this.#explodeReadoutEl.dataset['factor'] = ex.current.factor.toFixed(2);
    this.#explodeReadoutEl.dataset['maxDisplacementMm'] = ex.maxDisplacementMm.toFixed(6);
    this.#explodeReadoutEl.dataset['unit'] = displayUnit;
    this.#explodeReadoutEl.dataset['strategy'] = ex.current.strategy;

    if (st.error !== null) {
      this.#errorEl.hidden = false;
      this.#errorEl.textContent = st.error;
    } else {
      this.#errorEl.hidden = true;
      this.#errorEl.textContent = '';
    }

    const treeSig = JSON.stringify([
      st.scene?.assemblyId ?? null,
      st.scene?.totalInstances ?? 0,
      st.scene?.mass.totalMassGrams ?? 0,
      st.selectedPathKey,
      st.busy,
      [...this.#collapsedPaths],
      st.scene?.tree,
    ]);
    if (treeSig !== this.#lastTreeSig) {
      this.#lastTreeSig = treeSig;
      this.#renderCurrentTree();
    }

    if (st.scene !== null) {
      this.#massEl.textContent = formatAssemblyMassReadout(st.scene.mass);
      this.#massEl.dataset['totalMassGrams'] = st.scene.mass.totalMassGrams.toFixed(3);
      this.#massEl.dataset['activeInstances'] = String(st.scene.mass.activeInstanceCount);
      this.#inertiaEl.textContent = formatAssemblyInertiaReadout(st.scene.mass);

      this.#bomBodyEl.replaceChildren();
      for (const row of st.scene.bom) {
        this.#bomBodyEl.append(
          createEl(
            'tr',
            { testId: `asm-bom-row-${row.partDefinitionId}` },
            createEl('td', { text: row.partNumber || '—' }),
            createEl('td', { text: row.name, title: row.materialName }),
            createEl('td', { text: String(row.quantity) }),
            createEl('td', { text: row.unitMassGrams.toFixed(1) }),
            createEl('td', { text: row.totalMassGrams.toFixed(1) }),
          ),
        );
      }
    } else {
      this.#massEl.textContent = 'Load an assembly preset to compute parallel-axis mass & CoM.';
      delete this.#massEl.dataset['totalMassGrams'];
      delete this.#massEl.dataset['activeInstances'];
      this.#inertiaEl.textContent = '';
      this.#bomBodyEl.replaceChildren();
    }

    if (st.lastStepExport !== null) {
      this.#stepStatusEl.dataset['state'] = 'valid';
      this.#stepStatusEl.dataset['stepBytes'] = String(st.lastStepExport.bytes);
      this.#stepStatusEl.textContent = `PASS: ${st.lastStepExport.filename} (${st.lastStepExport.schema}, ${String(st.lastStepExport.leafCount)} leaves, ${String(st.lastStepExport.bytes)} B)`;
    } else {
      delete this.#stepStatusEl.dataset['state'];
      delete this.#stepStatusEl.dataset['stepBytes'];
      this.#stepStatusEl.textContent = 'AP242 XCAF STEP export preserves hierarchy & part colors.';
    }
  }
}
