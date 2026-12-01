export interface ElementOptions {
  readonly className?: string | undefined;
  readonly text?: string | undefined;
  readonly title?: string | undefined;
  readonly testId?: string | undefined;
  readonly attrs?: Readonly<Record<string, string>> | undefined;
  readonly dataset?: Readonly<Record<string, string>> | undefined;
}

export function createEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  options?: ElementOptions,
  ...children: readonly (Node | string | null | undefined)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (options?.className !== undefined) {
    node.className = options.className;
  }
  if (options?.text !== undefined) {
    node.textContent = options.text;
  }
  if (options?.title !== undefined) {
    node.title = options.title;
  }
  if (options?.testId !== undefined) {
    node.dataset['testid'] = options.testId;
  }
  if (options?.attrs !== undefined) {
    for (const [key, value] of Object.entries(options.attrs)) {
      node.setAttribute(key, value);
    }
  }
  if (options?.dataset !== undefined) {
    for (const [key, value] of Object.entries(options.dataset)) {
      node.dataset[key] = value;
    }
  }
  for (const child of children) {
    if (child === null || child === undefined) {
      continue;
    }
    node.append(child);
  }
  return node;
}

export type IconName =
  | 'box'
  | 'cylinder'
  | 'sphere'
  | 'eye'
  | 'eye-off'
  | 'edit'
  | 'trash'
  | 'undo'
  | 'redo'
  | 'export'
  | 'plane'
  | 'fit'
  | 'shaded'
  | 'wireframe'
  | 'check'
  | 'close'
  | 'sketch'
  | 'extrude'
  | 'revolve'
  | 'fillet'
  | 'chamfer'
  | 'shell'
  | 'boolean'
  | 'datumPlane'
  | 'datumAxis'
  | 'mirror'
  | 'linearPattern'
  | 'circularPattern'
  | 'loft'
  | 'sweep'
  | 'inspect'
  | 'part'
  | 'select'
  | 'line'
  | 'rectangle'
  | 'circle'
  | 'arc'
  | 'point'
  | 'construction'
  | 'normal-to'
  | 'dimension'
  | 'file-new'
  | 'file-open'
  | 'file-save'
  | 'suppress'
  | 'rollback-end';

const ICON_PATHS: Partial<Record<IconName, readonly string[]>> = {};

/** Hydrate SVG icon path descriptors from `/knowledge/shop-catalogs-v1.json::uiIcons` (`W13-R1`). */
export function hydrateUiIcons(data: unknown): void {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new Error('Invalid uiIcons section in shop-catalogs-v1.json');
  }
  const entries = Object.entries(data as Record<string, unknown>);
  if (entries.length === 0) {
    throw new Error('Empty uiIcons section in shop-catalogs-v1.json');
  }
  for (const [key, val] of entries) {
    if (!Array.isArray(val) || val.length === 0 || val.some((d) => typeof d !== 'string' || d.length === 0)) {
      throw new Error(`Malformed uiIcons.${key} entry in shop-catalogs-v1.json`);
    }
    ICON_PATHS[key as IconName] = val as readonly string[];
  }
}

export function resolveFeatureIcon(kind: string): IconName {
  return Object.prototype.hasOwnProperty.call(ICON_PATHS, kind) ? (kind as IconName) : 'part';
}

export function createIcon(name: IconName, size = 16): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('cad-icon');

  const paths = ICON_PATHS[name];
  if (paths === undefined) {
    throw new Error(`Missing uiIcons.${name}`);
  }
  for (const d of paths) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}
