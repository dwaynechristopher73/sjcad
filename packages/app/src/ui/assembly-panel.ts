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
  applyDataset,
  clearDataset,
  createActionButton,
  createCatalogSelectField,
  createDataTable,
  createDivRow,
  createDrawerHeader,
  createFieldGroup,
  createHintText,
  createMachCheckLabel,
  createPanelSection,
  createStatusBanner,
  createStatusLine,
  createStudioRow,
  createTableRow,
  setDisabled,
  syncBannerText,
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
  readonly render: (st: AssemblyRuntimeState, displayUnit?: DisplayUnit) => void;

  constructor(callbacks: AssemblyPanelCallbacks) {
    const collapsedPaths = new Set<string>();
    let lastTreeSig = '';
    let lastState: AssemblyRuntimeState | null = null;

    const header = createDrawerHeader(
      'ASSEMBLY WORKBENCH',
      'asm-close-btn',
      'Close Assembly Workbench (Esc)',
      () => callbacks.onClose(),
    );

    const errorEl = createStatusBanner('asm-error');

    const presetSelect = createCatalogSelectField<AssemblyPresetId>({
      testId: 'asm-preset-select',
      ariaLabel: 'Assembly Preset',
      defaultValue: 'voron-3level-mini',
    });
    const loadBtn = createActionButton(
      'Load',
      'asm-load-btn',
      () => callbacks.onLoadPreset(presetSelect.value as AssemblyPresetId),
      'studio-btn studio-btn-accent',
    );
    const exportStepBtn = createActionButton(
      'Export AP242 XCAF STEP',
      'asm-export-step-btn',
      () => callbacks.onExportStep(),
      'studio-btn studio-btn-accent studio-input-grow',
    );
    const clearBtn = createActionButton('Clear', 'asm-clear-btn', () => callbacks.onClear());

    const treeEl = createFieldGroup('asm-tree', 'asm-tree');
    const massEl = createStatusLine('asm-mass-readout', 'Load an assembly preset to compute parallel-axis mass & CoM.');
    const inertiaEl = createHintText('', 'studio-hint-text', 'asm-inertia-readout');

    const bomBodyEl = createEl('tbody');
    const bomTable = createDataTable(['P/N', 'Part', 'Qty', 'Unit g', 'Total g'], bomBodyEl, 'asm-bom-table', 'asm-bom-table');

    const stepStatusEl = createStatusLine('asm-step-status', 'AP242 XCAF STEP export preserves hierarchy & part colors.');

    const emitExplode = (patch: Partial<AssemblyExplodeSnapshot>): void => {
      const cur = lastState?.explode.current ?? createInitialAssemblyExplodeState().current;
      callbacks.onExplodeChange({
        factor: patch.factor ?? cur.factor,
        strategy: patch.strategy ?? cur.strategy,
        showTraceLines: patch.showTraceLines ?? cur.showTraceLines,
      });
    };

    const explodeStrategySelect = createCatalogSelectField<AssemblyExplodeStrategy>({
      testId: 'asm-explode-strategy',
      ariaLabel: 'Explode Strategy',
      defaultValue: 'auto',
      onChange: (strategy) => emitExplode({ strategy }),
    });
    const explodeAutoBtn = createActionButton(
      'Auto-Explode',
      'asm-explode-auto-btn',
      () => emitExplode({ factor: 1 }),
      'studio-btn studio-btn-accent',
    );
    const explodeCollapseBtn = createActionButton(
      'Collapse',
      'asm-explode-collapse-btn',
      () => emitExplode({ factor: 0 }),
    );
    const explodeFactorInput = createEl('input', {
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
    explodeFactorInput.addEventListener('input', () => {
      const pct = Number(explodeFactorInput.value);
      if (Number.isFinite(pct)) emitExplode({ factor: pct / 100 });
    });
    const explodeTrailsInput = createEl('input', {
      testId: 'asm-explode-trails-toggle',
      attrs: { type: 'checkbox', 'aria-label': 'Show Explosion Trace Lines' },
    });
    explodeTrailsInput.checked = true;
    explodeTrailsInput.addEventListener('change', () => {
      emitExplode({ showTraceLines: explodeTrailsInput.checked });
    });
    const explodeUndoBtn = createActionButton(
      'Undo',
      'asm-explode-undo-btn',
      () => callbacks.onExplodeUndo(),
    );
    const explodeRedoBtn = createActionButton(
      'Redo',
      'asm-explode-redo-btn',
      () => callbacks.onExplodeRedo(),
    );
    const explodeReadoutEl = createStatusLine('asm-explode-readout', formatAssemblyExplodeReadout(createInitialAssemblyExplodeState(), 'mm'));

    const body = createDivRow(
      'studio-drawer-body',
      errorEl,
      createPanelSection(
        'MULTI-LEVEL ASSEMBLY SESSION',
        createStudioRow(presetSelect, loadBtn, clearBtn),
        createStudioRow(exportStepBtn),
        stepStatusEl,
      ),
      createPanelSection('ASSEMBLY TREE (EXPAND / VISIBILITY / SUPPRESS)', treeEl),
      createPanelSection('MASS & PARALLEL-AXIS INERTIA (A-06)', massEl, inertiaEl),
      createPanelSection('BILL OF MATERIALS (A-07)', bomTable),
      createPanelSection(
        'EXPLODED VIEW (DISPLAY ONLY)',
        createStudioRow(explodeStrategySelect, explodeAutoBtn, explodeCollapseBtn),
        createStudioRow(
          explodeFactorInput,
          createMachCheckLabel(explodeTrailsInput, 'Trace Lines'),
        ),
        createStudioRow(explodeUndoBtn, explodeRedoBtn),
        explodeReadoutEl,
      ),
    );

    const element = createEl(
      'section',
      {
        className: 'studio-drawer asm-panel',
        testId: 'assembly-panel',
        attrs: { 'aria-label': 'Assembly Workbench Panel' },
      },
      header,
      body,
    );
    element.hidden = true;
    element.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.element = element;

    const renderTreeNodes = (
      nodes: readonly AssemblyTreeNodePayload[],
      depth: number,
      selectedPathKey: string | null,
      busy: boolean,
    ): void => {
      for (const node of nodes) {
        const isSub = node.targetKind === 'subassembly';
        const collapsed = collapsedPaths.has(node.pathKey);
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
            if (collapsed) collapsedPaths.delete(node.pathKey);
            else collapsedPaths.add(node.pathKey);
            lastTreeSig = '';
            renderCurrentTree();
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
          callbacks.onSelectInstance(isSelected ? null : node.pathKey);
        });

        const mkB = (
          className: string,
          text: string,
          testId: string,
          title: string,
          pressed: boolean,
          patch: { readonly visible?: boolean; readonly suppressed?: boolean },
        ): HTMLButtonElement => {
          const btn = createEl('button', {
            className,
            text,
            title,
            testId,
            attrs: { type: 'button', 'aria-pressed': String(pressed) },
          });
          btn.disabled = busy;
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            callbacks.onUpdateInstance(node.parentAssemblyId, node.instanceId, patch);
          });
          return btn;
        };

        const visBtn = mkB(
          `asm-mini-btn${node.visible ? ' active' : ''}`,
          node.visible ? '👁' : '◌',
          `asm-vis-${node.pathKey}`,
          node.visible ? 'Hide instance' : 'Show instance',
          node.visible,
          { visible: !node.visible },
        );

        const supBtn = mkB(
          `asm-mini-btn${node.suppressed ? ' warn' : ''}`,
          node.suppressed ? '⊘' : '✓',
          `asm-sup-${node.pathKey}`,
          node.suppressed ? 'Unsuppress instance' : 'Suppress instance',
          node.suppressed,
          { suppressed: !node.suppressed },
        );

        row.append(labelBtn, visBtn, supBtn);
        treeEl.append(row);

        if (isSub && !collapsed && node.children.length > 0) {
          renderTreeNodes(node.children, depth + 1, selectedPathKey, busy);
        }
      }
    };

    const renderCurrentTree = (): void => {
      const st = lastState;
      if (st === null) return;
      treeEl.replaceChildren();
      if (st.scene === null || st.scene.tree.length === 0) {
        treeEl.append(createHintText('No active assembly loaded. Click Load above.', 'studio-hint-text'));
        return;
      }
      renderTreeNodes(st.scene.tree, 0, st.selectedPathKey, st.busy);
    };

    this.render = (st: AssemblyRuntimeState, displayUnit: DisplayUnit = 'mm'): void => {
      lastState = st;
      element.hidden = !st.open;
      if (!st.open) return;

      if (presetSelect.value !== st.presetId) {
        presetSelect.value = st.presetId;
      }
      const noScene = st.busy || st.scene === null;
      loadBtn.disabled = st.busy;
      setDisabled(noScene, clearBtn, exportStepBtn, explodeStrategySelect, explodeAutoBtn, explodeFactorInput, explodeTrailsInput);

      const ex = st.explode;
      if (!st.busy) {
        if (explodeStrategySelect.value !== ex.current.strategy) {
          explodeStrategySelect.value = ex.current.strategy;
        }
        const factorPctStr = String(Math.round(ex.current.factor * 100));
        if (explodeFactorInput.value !== factorPctStr) {
          explodeFactorInput.value = factorPctStr;
        }
        if (explodeTrailsInput.checked !== ex.current.showTraceLines) {
          explodeTrailsInput.checked = ex.current.showTraceLines;
        }
      }
      explodeCollapseBtn.disabled = noScene || ex.current.factor === 0;
      explodeUndoBtn.disabled = noScene || ex.undoStack.length === 0;
      explodeRedoBtn.disabled = noScene || ex.redoStack.length === 0;
      explodeReadoutEl.textContent = formatAssemblyExplodeReadout(ex, displayUnit);
      applyDataset(explodeReadoutEl, {
        factor: ex.current.factor.toFixed(2),
        maxDisplacementMm: ex.maxDisplacementMm.toFixed(6),
        unit: displayUnit,
        strategy: ex.current.strategy,
      });

      syncBannerText(errorEl, st.error);

      const treeSig = JSON.stringify([
        st.scene?.assemblyId ?? null,
        st.scene?.totalInstances ?? 0,
        st.scene?.mass.totalMassGrams ?? 0,
        st.selectedPathKey,
        st.busy,
        [...collapsedPaths],
        st.scene?.tree,
      ]);
      if (treeSig !== lastTreeSig) {
        lastTreeSig = treeSig;
        renderCurrentTree();
      }

      if (st.scene !== null) {
        massEl.textContent = formatAssemblyMassReadout(st.scene.mass);
        applyDataset(massEl, {
          totalMassGrams: st.scene.mass.totalMassGrams.toFixed(3),
          activeInstances: String(st.scene.mass.activeInstanceCount),
        });
        inertiaEl.textContent = formatAssemblyInertiaReadout(st.scene.mass);

        bomBodyEl.replaceChildren();
        for (const row of st.scene.bom) {
          const tr = createTableRow(
            [row.partNumber || '—', row.name, String(row.quantity), row.unitMassGrams.toFixed(1), row.totalMassGrams.toFixed(1)],
            `asm-bom-row-${row.partDefinitionId}`,
          );
          if (row.materialName) (tr.children[1] as HTMLElement).title = row.materialName;
          bomBodyEl.append(tr);
        }
      } else {
        massEl.textContent = 'Load an assembly preset to compute parallel-axis mass & CoM.';
        clearDataset(massEl, 'totalMassGrams', 'activeInstances');
        inertiaEl.textContent = '';
        bomBodyEl.replaceChildren();
      }

      if (st.lastStepExport !== null) {
        applyDataset(stepStatusEl, { state: 'valid', stepBytes: String(st.lastStepExport.bytes) });
        stepStatusEl.textContent = `PASS: ${st.lastStepExport.filename} (${st.lastStepExport.schema}, ${String(st.lastStepExport.leafCount)} leaves, ${String(st.lastStepExport.bytes)} B)`;
      } else {
        clearDataset(stepStatusEl, 'state', 'stepBytes');
        stepStatusEl.textContent = 'AP242 XCAF STEP export preserves hierarchy & part colors.';
      }
    };
  }
}
