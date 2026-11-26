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

const ICON_PATHS: Record<IconName, readonly string[]> = {
  box: [
    'M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z',
    'M12 12l8-4.5M12 12v9M12 12L4 7.5',
  ],
  cylinder: [
    'M5 7c0-1.66 3.13-3 7-3s7 1.34 7 3-3.13 3-7 3-7-1.34-7-3z',
    'M5 7v10c0 1.66 3.13 3 7 3s7-1.34 7-3V7',
  ],
  sphere: [
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
    'M3.5 12c2.5 2 14.5 2 17 0',
    'M12 3c2.8 2.4 2.8 15.6 0 18',
  ],
  eye: [
    'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z',
    'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  ],
  'eye-off': [
    'M3 3l18 18',
    'M10.6 6.2A9.9 9.9 0 0 1 12 6c6.5 0 10 6 10 6a17.6 17.6 0 0 1-3.2 4.1',
    'M6.6 6.7C4 8.4 2 12 2 12s3.5 6 10 6c1.5 0 2.9-.3 4.2-.9',
  ],
  edit: [
    'M4 20h4l10.5-10.5a2 2 0 0 0-2.8-2.8L5.2 17.2 4 20z',
    'M13.5 6.5l4 4',
  ],
  trash: [
    'M4 7h16',
    'M10 4h4',
    'M6 7l1 13h10l1-13',
    'M10 11v6M14 11v6',
  ],
  undo: [
    'M9 7L4 12l5 5',
    'M4 12h11a5 5 0 1 1 0 10h-2',
  ],
  redo: [
    'M15 7l5 5-5 5',
    'M20 12H9a5 5 0 1 0 0 10h2',
  ],
  export: [
    'M12 3v12',
    'M8 11l4 4 4-4',
    'M4 17v3h16v-3',
  ],
  plane: [
    'M4 8l8-4 8 4-8 4-8-4z',
    'M4 16l8 4 8-4',
  ],
  fit: [
    'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
    'M9 9h6v6H9z',
  ],
  shaded: [
    'M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z',
    'M12 12v9M12 12l8-4.5',
  ],
  wireframe: [
    'M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z',
    'M12 3v18M4 7.5l16 9M20 7.5l-16 9',
  ],
  check: ['M5 13l4 4L19 7'],
  close: ['M6 6l12 12M18 6L6 18'],
  sketch: [
    'M4 19h16',
    'M6 15l5-10 7 4-5 10',
  ],
  extrude: [
    'M5 17l7 4 7-4V9l-7-4-7 4v8z',
    'M12 5v8M9 8l3-3 3 3',
  ],
  revolve: [
    'M12 3v18',
    'M16 7a6 6 0 1 1-8 0',
    'M14 5l2 2-2 2',
  ],
  fillet: [
    'M4 20V11a7 7 0 0 1 7-7h9',
    'M4 20h16',
  ],
  chamfer: [
    'M4 20V11l7-7h9',
    'M4 20h16',
  ],
  shell: [
    'M4 6h16v12H4z',
    'M8 10h8v4H8z',
  ],
  boolean: [
    'M4 5h10v10H4z',
    'M10 9h10v10H10z',
  ],
  datumPlane: [
    'M3 10l9-5 9 5-9 5-9-5z',
    'M12 5v14',
  ],
  datumAxis: [
    'M4 20L20 4',
    'M15 4h5v5',
  ],
  mirror: [
    'M12 3v18',
    'M4 8l5 4-5 4V8z',
    'M20 8l-5 4 5 4V8z',
  ],
  linearPattern: [
    'M4 5h5v5H4z',
    'M10 10h5v5h-5z',
    'M16 15h5v5h-5z',
  ],
  circularPattern: [
    'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z',
    'M12 3v3M12 18v3M3 12h3M18 12h3',
  ],
  loft: [
    'M5 6h14',
    'M7 18h10',
    'M5 6l2 12M19 6l-2 12',
  ],
  sweep: [
    'M5 18c0-8 6-12 14-12',
    'M5 18a2 2 0 1 0 0.01 0',
    'M19 6a2 2 0 1 0 0.01 0',
  ],
  inspect: [
    'M4 16L16 4l4 4L8 20H4v-4z',
    'M12 8l2 2M9 11l2 2',
  ],
  part: [
    'M12 2l9 5v10l-9 5-9-5V7l9-5z',
    'M12 12l9-5M12 12v10M12 12L3 7',
  ],
  select: [
    'M5 4l6 16 2.5-6.5L20 11 5 4z',
  ],
  line: [
    'M5 19L19 5',
    'M5 19a1.5 1.5 0 1 0 0.01 0',
    'M19 5a1.5 1.5 0 1 0 0.01 0',
  ],
  rectangle: [
    'M4 6h16v12H4z',
  ],
  circle: [
    'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z',
    'M12 11.5a0.5 0.5 0 1 0 0.01 0',
  ],
  arc: [
    'M5 17A10 10 0 0 1 19 7',
    'M5 17a1 1 0 1 0 0.01 0',
    'M19 7a1 1 0 1 0 0.01 0',
  ],
  point: [
    'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    'M12 4v3M12 17v3M4 12h3M17 12h3',
  ],
  construction: [
    'M4 12h4M10 12h4M16 12h4',
  ],
  'normal-to': [
    'M5 5h14v14H5z',
    'M12 9v6M9 12h6',
  ],
  dimension: [
    'M4 18V6M20 18V6',
    'M4 12h16',
    'M7 9l-3 3 3 3M17 9l3 3-3 3',
  ],
  'file-new': [
    'M6 3h8l4 4v14H6V3z',
    'M14 3v4h4',
    'M12 11v6M9 14h6',
  ],
  'file-open': [
    'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v1H3V7z',
    'M3 10h18l-2 9H5l-2-9z',
  ],
  'file-save': [
    'M5 4h11l3 3v13H5V4z',
    'M8 4v5h8V4',
    'M8 20v-6h8v6',
  ],
  suppress: [
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
    'M5.6 5.6l12.8 12.8',
  ],
  'rollback-end': [
    'M5 6l8 6-8 6V6z',
    'M17 6v12',
  ],
};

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

  for (const d of ICON_PATHS[name]) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}
