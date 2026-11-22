import type { CameraPose, CameraPreset } from '../viewport/camera-views.js';
import { createEl } from './dom.js';

export interface ViewCubeCallbacks {
  readonly onSelectPreset: (preset: CameraPreset) => void;
}

const CUBE_FACES: readonly {
  readonly preset: CameraPreset;
  readonly label: string;
  readonly className: string;
}[] = [
  { preset: 'front', label: 'FRONT', className: 'cube-face cube-face-front' },
  { preset: 'back', label: 'BACK', className: 'cube-face cube-face-back' },
  { preset: 'right', label: 'RIGHT', className: 'cube-face cube-face-right' },
  { preset: 'left', label: 'LEFT', className: 'cube-face cube-face-left' },
  { preset: 'top', label: 'TOP', className: 'cube-face cube-face-top' },
  { preset: 'bottom', label: 'BOT', className: 'cube-face cube-face-bottom' },
];

const QUICK_VIEWS: readonly {
  readonly preset: CameraPreset;
  readonly label: string;
  readonly testId: string;
}[] = [
  { preset: 'top', label: 'Top', testId: 'viewcube-btn-top' },
  { preset: 'front', label: 'Front', testId: 'viewcube-btn-front' },
  { preset: 'right', label: 'Right', testId: 'viewcube-btn-right' },
  { preset: 'iso', label: 'Iso', testId: 'viewcube-btn-iso' },
];

export class ViewCubeGizmo {
  readonly element: HTMLElement;
  readonly #cubeEl: HTMLDivElement;
  readonly #orientationEl: HTMLDivElement;
  readonly #quickButtons = new Map<CameraPreset, HTMLButtonElement>();

  constructor(callbacks: ViewCubeCallbacks) {
    this.#cubeEl = createEl('div', { className: 'viewcube-cube' });

    for (const face of CUBE_FACES) {
      const btn = createEl('button', {
        className: face.className,
        text: face.label,
        title: `Snap to ${face.label} view`,
        attrs: { type: 'button' },
      });
      btn.addEventListener('click', () => callbacks.onSelectPreset(face.preset));
      this.#cubeEl.append(btn);
    }

    const stage = createEl('div', { className: 'viewcube-stage' }, this.#cubeEl);

    const axisLegend = createEl(
      'div',
      { className: 'viewcube-axes', attrs: { 'aria-label': 'Coordinate axes' } },
      createEl('span', { className: 'axis-tag axis-x', text: 'X' }),
      createEl('span', { className: 'axis-tag axis-y', text: 'Y' }),
      createEl('span', { className: 'axis-tag axis-z', text: 'Z' }),
    );

    this.#orientationEl = createEl('div', {
      className: 'viewcube-orientation',
      text: 'ISO · 45° / 31°',
      testId: 'viewcube-orientation',
      dataset: { preset: 'iso', azimuth: '45', elevation: '31' },
    });

    const quickRow = createEl('div', { className: 'viewcube-quick-row' });
    for (const view of QUICK_VIEWS) {
      const btn = createEl('button', {
        className: 'viewcube-quick-btn',
        text: view.label,
        testId: view.testId,
        attrs: { type: 'button' },
      });
      btn.addEventListener('click', () => callbacks.onSelectPreset(view.preset));
      this.#quickButtons.set(view.preset, btn);
      quickRow.append(btn);
    }

    this.element = createEl(
      'aside',
      { className: 'viewcube-widget', testId: 'viewcube', attrs: { 'aria-label': 'ViewCube camera orientation' } },
      stage,
      axisLegend,
      this.#orientationEl,
      quickRow,
    );
  }

  updatePose(pose: CameraPose): void {
    this.#cubeEl.style.transform = pose.cubeMatrixCss;
    this.#orientationEl.dataset['preset'] = pose.preset;
    this.#orientationEl.dataset['azimuth'] = String(pose.azimuthDeg);
    this.#orientationEl.dataset['elevation'] = String(pose.elevationDeg);
    this.#orientationEl.textContent = `${pose.preset.toUpperCase()} · ${String(pose.azimuthDeg)}° / ${String(pose.elevationDeg)}°`;

    for (const [preset, btn] of this.#quickButtons.entries()) {
      const active = pose.preset === preset;
      btn.classList.toggle('active', active);
      btn.dataset['active'] = String(active);
    }
  }
}
