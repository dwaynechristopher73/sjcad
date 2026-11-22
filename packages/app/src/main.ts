import './styles.css';
import type { BoxParams, DocumentEvaluation } from '@sjcad/kernel';
import { CadViewport } from './viewport/viewport.js';
import { CadWorkerClient } from './worker/cad-client.js';

const DEFAULT_BOX: BoxParams = {
  width: 20,
  height: 30,
  depth: 40,
};

function requireElement<T extends HTMLElement>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (el === null) {
    throw new Error(`Missing required DOM element: ${selector}`);
  }
  return el;
}

const canvas = requireElement<HTMLCanvasElement>('[data-testid="viewport-canvas"]');
const statusBadge = requireElement<HTMLSpanElement>('[data-testid="status-badge"]');
const boxDimensionsEl = requireElement<HTMLSpanElement>('[data-testid="box-dimensions"]');
const boxVolumeEl = requireElement<HTMLSpanElement>('[data-testid="box-volume"]');
const meshStatsEl = requireElement<HTMLSpanElement>('[data-testid="mesh-stats"]');
const webglStatusEl = requireElement<HTMLSpanElement>('[data-testid="webgl-status"]');
const exportStepBtn = requireElement<HTMLButtonElement>('[data-testid="export-step-btn"]');
const stepStatusEl = requireElement<HTMLSpanElement>('[data-testid="step-status"]');

const viewport = new CadViewport(canvas);
const workerClient = new CadWorkerClient();

function setStatus(status: 'loading' | 'ready' | 'error', label = status): void {
  statusBadge.dataset['status'] = status;
  statusBadge.textContent = label;
}

function applyEvaluation(evaluation: DocumentEvaluation): void {
  const { width, height, depth } = evaluation.state.box;
  const webglStatus = viewport.setMesh(evaluation.mesh, evaluation.boundingBox);

  boxDimensionsEl.textContent = `${String(width)} × ${String(height)} × ${String(depth)} mm`;
  boxVolumeEl.textContent = `${evaluation.volume.toFixed(2)} mm³`;
  meshStatsEl.textContent = `${String(evaluation.triangleCount)} tris / ${String(evaluation.vertexCount)} verts`;
  webglStatusEl.textContent = webglStatus.ok
    ? `OK (${String(webglStatus.errorCode)})`
    : `ERROR (${String(webglStatus.errorCode)})`;

  if (!webglStatus.ok) {
    throw new Error(
      `WebGL error detected after render: code=${String(webglStatus.errorCode)}, contextLost=${String(webglStatus.contextLost)}`,
    );
  }
}

exportStepBtn.addEventListener('click', () => {
  exportStepBtn.disabled = true;
  stepStatusEl.textContent = 'Exporting STEP...';
  void workerClient
    .exportStep('AP214')
    .then((stepText) => {
      const valid =
        stepText.trimStart().startsWith('ISO-10303-21;') &&
        stepText.trimEnd().endsWith('END-ISO-10303-21;');
      if (!valid) {
        throw new Error('Worker returned invalid ISO-10303-21 STEP output');
      }
      stepStatusEl.dataset['stepValid'] = 'true';
      stepStatusEl.dataset['stepBytes'] = String(stepText.length);
      stepStatusEl.textContent = `ISO-10303-21 valid (${String(stepText.length)} bytes)`;
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      stepStatusEl.dataset['stepValid'] = 'false';
      stepStatusEl.textContent = `STEP error: ${message}`;
      setStatus('error');
      console.error(error);
    })
    .finally(() => {
      exportStepBtn.disabled = false;
    });
});

async function bootstrap(): Promise<void> {
  try {
    setStatus('loading');
    const evaluation = await workerClient.init(DEFAULT_BOX);
    applyEvaluation(evaluation);
    exportStepBtn.disabled = false;
    setStatus('ready');
  } catch (error: unknown) {
    setStatus('error');
    const message = error instanceof Error ? error.message : String(error);
    webglStatusEl.textContent = `ERROR: ${message}`;
    console.error(error);
  }
}

window.addEventListener('beforeunload', () => {
  viewport.dispose();
  void workerClient.dispose();
});

void bootstrap();
