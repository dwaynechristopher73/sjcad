/**
 * Interactive `M5.1` Assembly Tree, BOM, Parallel-Axis Mass/Inertia & AP242 XCAF STEP
 * Workbench Panel (`W5-UI`).
 *
 * Hidden by default (`0.0000%` idle drift on `01`–`08` goldens).
 * Strictly zero runtime imports from `@sjcad/*` (`P-18` Single-Side Worker Import Guard).
 */

import { createEl } from './dom.js';
import type {
  AssemblyBomRowPayload,
  AssemblyMassSummaryPayload,
  AssemblyPresetId,
  AssemblyScenePayload,
  AssemblyStepExportPayload,
  AssemblyTreeNodePayload,
} from '../worker/protocol.js';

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
}

export interface AssemblyRuntimeState {
  readonly open: boolean;
  readonly busy: boolean;
  readonly presetId: AssemblyPresetId;
  readonly scene: AssemblyScenePayload | null;
  readonly selectedPathKey: string | null;
  readonly lastStepExport: AssemblyStepExportPayload | null;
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

  readonly #collapsedPaths = new Set<string>();
  #lastTreeSig = '';

  constructor(callbacks: AssemblyPanelCallbacks) {
    this.#callbacks = callbacks;

    const closeBtn = createEl('button', {
      className: 'studio-close-btn',
      text: '×',
      title: 'Close Assembly Workbench (Esc)',
      testId: 'asm-close-btn',
      attrs: { type: 'button', 'aria-label': 'Close Assembly Workbench' },
    });
    closeBtn.addEventListener('click', () => callbacks.onClose());

    const header = createEl(
      'div',
      { className: 'studio-drawer-header' },
      createEl('span', { className: 'studio-drawer-title', text: 'ASSEMBLY WORKBENCH (M5.1)' }),
      closeBtn,
    );

    this.#errorEl = createEl('div', {
      className: 'studio-alert',
      testId: 'asm-error',
      attrs: { role: 'alert' },
    });
    this.#errorEl.hidden = true;

    this.#presetSelect = createEl(
      'select',
      {
        className: 'studio-select studio-input-grow',
        testId: 'asm-preset-select',
        attrs: { 'aria-label': 'Assembly Preset' },
      },
      createEl('option', { text: 'Voron 3-Level Subassembly', attrs: { value: 'voron-3level-mini' } }),
      createEl('option', { text: 'Gearbox Subassembly', attrs: { value: 'gearbox-subassembly' } }),
    );
    this.#loadBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent',
      text: 'Load',
      testId: 'asm-load-btn',
      attrs: { type: 'button' },
    });
    this.#loadBtn.addEventListener('click', () => {
      callbacks.onLoadPreset(this.#presetSelect.value as AssemblyPresetId);
    });

    this.#exportStepBtn = createEl('button', {
      className: 'studio-btn studio-btn-accent studio-input-grow',
      text: 'Export AP242 XCAF STEP',
      testId: 'asm-export-step-btn',
      attrs: { type: 'button' },
    });
    this.#exportStepBtn.addEventListener('click', () => callbacks.onExportStep());

    this.#clearBtn = createEl('button', {
      className: 'studio-btn',
      text: 'Clear',
      testId: 'asm-clear-btn',
      attrs: { type: 'button' },
    });
    this.#clearBtn.addEventListener('click', () => callbacks.onClear());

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
          createEl('th', { text: 'P/N' }),
          createEl('th', { text: 'Part' }),
          createEl('th', { text: 'Qty' }),
          createEl('th', { text: 'Unit g' }),
          createEl('th', { text: 'Total g' }),
        ),
      ),
      this.#bomBodyEl,
    );

    this.#stepStatusEl = createEl('div', {
      className: 'studio-status-line',
      text: 'AP242 XCAF STEP export preserves hierarchy & part colors.',
      testId: 'asm-step-status',
    });

    const body = createEl(
      'div',
      { className: 'studio-drawer-body' },
      this.#errorEl,
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'MULTI-LEVEL ASSEMBLY SESSION' }),
        createEl('div', { className: 'studio-row' }, this.#presetSelect, this.#loadBtn, this.#clearBtn),
        createEl('div', { className: 'studio-row' }, this.#exportStepBtn),
        this.#stepStatusEl,
      ),
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'ASSEMBLY TREE (EXPAND / VISIBILITY / SUPPRESS)' }),
        this.#treeEl,
      ),
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'MASS & PARALLEL-AXIS INERTIA (A-06)' }),
        this.#massEl,
        this.#inertiaEl,
      ),
      createEl(
        'section',
        { className: 'studio-section' },
        createEl('div', { className: 'studio-section-title', text: 'BILL OF MATERIALS (A-07)' }),
        bomTable,
      ),
    );

    this.element = createEl(
      'section',
      {
        className: 'studio-drawer asm-panel',
        testId: 'assembly-panel',
        attrs: { 'aria-label': 'M5.1 Assembly Workbench Panel' },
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

  render(st: AssemblyRuntimeState): void {
    this.#lastState = st;
    this.element.hidden = !st.open;
    if (!st.open) return;

    if (this.#presetSelect.value !== st.presetId) {
      this.#presetSelect.value = st.presetId;
    }
    this.#loadBtn.disabled = st.busy;
    this.#clearBtn.disabled = st.busy || st.scene === null;
    this.#exportStepBtn.disabled = st.busy || st.scene === null;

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
