import type {
  SketchData,
  SketchEntity,
  SketchPlaneRef,
  SketchPointId,
} from '@sjcad/kernel';

const MM_PER_INCH = 25.4;
const MM_PER_FOOT = 304.8;
const MM_PER_CM = 10.0;
const MM_PER_M = 1000.0;

export type DxfDetectedUnits = 'mm' | 'in' | 'ft' | 'cm' | 'm' | 'unitless' | 'unknown';

export type DxfImportDiagnosticCode =
  | 'DXF_UNITLESS_ASSUMED_MM'
  | 'DXF_UNSUPPORTED_INSUNITS'
  | 'DXF_UNSUPPORTED_ENTITY_SKIPPED'
  | 'DXF_MALFORMED_ENTITY_SKIPPED';

export interface DxfImportDiagnostic {
  readonly severity: 'info' | 'warning' | 'error';
  readonly code: DxfImportDiagnosticCode;
  readonly message: string;
}

export interface DxfImportOptions {
  /** Target SketchPlaneRef for the constructed SketchData (default: XY origin plane). */
  readonly plane?: SketchPlaneRef | undefined;
  /** Coincident endpoint welding tolerance in canonical mm (default: 1e-7 mm). */
  readonly weldToleranceMm?: number | undefined;
  /** ID prefix for imported sketch entities (default: 'dxf'). */
  readonly idPrefix?: string | undefined;
  /** Layer names treated as construction geometry (case-insensitive; default: ['CONSTRUCTION']). */
  readonly constructionLayers?: readonly string[] | undefined;
}

export interface DxfImportResult {
  readonly entities: readonly SketchEntity[];
  readonly sketch: SketchData;
  readonly dxfVersion: string | null;
  readonly insunitsCode: number | null;
  readonly detectedUnits: DxfDetectedUnits;
  readonly scaleToMm: number;
  readonly layerNames: readonly string[];
  readonly diagnostics: readonly DxfImportDiagnostic[];
}

interface DxfPair {
  readonly code: number;
  readonly value: string;
}

interface RawPolyVertex {
  readonly x: number;
  readonly y: number;
  readonly bulge: number;
}

function parseDxfPairs(content: string): readonly DxfPair[] {
  const rawLines = content.replace(/\r\n/g, '\n').split('\n');
  while (rawLines.length > 0 && rawLines[rawLines.length - 1] === '') {
    rawLines.pop();
  }
  const pairs: DxfPair[] = [];
  for (let i = 0; i + 1 < rawLines.length; i += 2) {
    const code = Number.parseInt(rawLines[i]!.trim(), 10);
    if (!Number.isInteger(code)) {
      continue;
    }
    pairs.push({ code, value: rawLines[i + 1]!.trim() });
  }
  return pairs;
}

function resolveInsunits(
  insunitsCode: number | null,
  diagnostics: DxfImportDiagnostic[],
): { readonly units: DxfDetectedUnits; readonly scaleToMm: number } {
  if (insunitsCode === null || insunitsCode === 0) {
    diagnostics.push({
      severity: 'warning',
      code: 'DXF_UNITLESS_ASSUMED_MM',
      message:
        insunitsCode === null
          ? 'DXF file did not declare $INSUNITS; assuming millimeters (1:1).'
          : 'DXF file declared $INSUNITS=0 (unitless); assuming millimeters (1:1).',
    });
    return { units: 'unitless', scaleToMm: 1.0 };
  }
  switch (insunitsCode) {
    case 1:
      return { units: 'in', scaleToMm: MM_PER_INCH };
    case 2:
      return { units: 'ft', scaleToMm: MM_PER_FOOT };
    case 4:
      return { units: 'mm', scaleToMm: 1.0 };
    case 5:
      return { units: 'cm', scaleToMm: MM_PER_CM };
    case 6:
      return { units: 'm', scaleToMm: MM_PER_M };
    default:
      diagnostics.push({
        severity: 'warning',
        code: 'DXF_UNSUPPORTED_INSUNITS',
        message: `DXF declared unsupported $INSUNITS=${String(insunitsCode)}; assuming millimeters (1:1).`,
      });
      return { units: 'unknown', scaleToMm: 1.0 };
  }
}

class PointWelder {
  readonly #tolSq: number;
  readonly #prefix: string;
  readonly #points: { id: SketchPointId; x: number; y: number; construction: boolean }[] = [];
  readonly #entities: SketchEntity[];

  constructor(weldTolMm: number, idPrefix: string, entities: SketchEntity[]) {
    this.#tolSq = weldTolMm * weldTolMm;
    this.#prefix = idPrefix;
    this.#entities = entities;
  }

  intern(x: number, y: number, construction: boolean): SketchPointId {
    for (const pt of this.#points) {
      const dx = pt.x - x;
      const dy = pt.y - y;
      if (dx * dx + dy * dy <= this.#tolSq) {
        if (!construction && pt.construction) {
          // Promote construction point to non-construction if shared by real geometry
          pt.construction = false;
          const idx = this.#entities.findIndex((e) => e.id === pt.id);
          if (idx >= 0) {
            this.#entities[idx] = {
              id: pt.id,
              kind: 'point',
              x: pt.x,
              y: pt.y,
              construction: false,
            };
          }
        }
        return pt.id;
      }
    }
    const id: SketchPointId = `${this.#prefix}-p${String(this.#points.length)}`;
    const cleanX = Object.is(x, -0) ? 0 : x;
    const cleanY = Object.is(y, -0) ? 0 : y;
    this.#points.push({ id, x: cleanX, y: cleanY, construction });
    this.#entities.push({
      id,
      kind: 'point',
      x: cleanX,
      y: cleanY,
      construction,
    });
    return id;
  }
}

function emitPolylineVertices(
  vertices: readonly RawPolyVertex[],
  closed: boolean,
  construction: boolean,
  scale: number,
  welder: PointWelder,
  entities: SketchEntity[],
  nextGeomId: (kind: string) => string,
): void {
  if (vertices.length < 2) {
    return;
  }
  const segCount = closed ? vertices.length : vertices.length - 1;
  for (let i = 0; i < segCount; i += 1) {
    const v0 = vertices[i]!;
    const v1 = vertices[(i + 1) % vertices.length]!;
    const x1 = v0.x * scale;
    const y1 = v0.y * scale;
    const x2 = v1.x * scale;
    const y2 = v1.y * scale;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const chord = Math.hypot(dx, dy);
    if (chord <= 1e-12) {
      continue;
    }

    const startId = welder.intern(x1, y1, construction);
    const endId = welder.intern(x2, y2, construction);

    const b = v0.bulge;
    if (Math.abs(b) <= 1e-12) {
      entities.push({
        id: nextGeomId('l'),
        kind: 'line',
        startPointId: startId,
        endPointId: endId,
        construction,
      });
    } else {
      // Exact DXF bulge b = tan(sweepAngle / 4) -> circular arc center & radius
      const radius = (chord * (1 + b * b)) / (4 * Math.abs(b));
      const cotHalf = (1 - b * b) / (2 * b);
      const cx = 0.5 * (x1 + x2) - 0.5 * dy * cotHalf;
      const cy = 0.5 * (y1 + y2) + 0.5 * dx * cotHalf;
      const centerId = welder.intern(cx, cy, true);
      entities.push({
        id: nextGeomId('a'),
        kind: 'arc',
        centerPointId: centerId,
        startPointId: startId,
        endPointId: endId,
        radius,
        ccw: b > 0,
        construction,
      });
    }
  }
}

/**
 * Parse an ASCII DXF file (`LINE`, `ARC`, `CIRCLE`, `LWPOLYLINE` with bulges, and R12
 * `POLYLINE`/`VERTEX`/`SEQEND`) respecting `$INSUNITS` scaling into canonical mm
 * `@sjcad/kernel` `SketchEntity[]` & `SketchData` (G-06, X-11).
 */
export function importDxfToSketch(
  dxfContent: string,
  options?: DxfImportOptions,
): DxfImportResult {
  const plane: SketchPlaneRef = options?.plane ?? { kind: 'origin', plane: 'XY' };
  const weldTolMm = options?.weldToleranceMm ?? 1e-7;
  const idPrefix = options?.idPrefix?.trim() || 'dxf';
  const constructionSet = new Set(
    (options?.constructionLayers ?? ['CONSTRUCTION']).map((name) => name.trim().toUpperCase()),
  );

  const pairs = parseDxfPairs(dxfContent);
  const diagnostics: DxfImportDiagnostic[] = [];

  let dxfVersion: string | null = null;
  let insunitsCode: number | null = null;
  let currentSection: string | null = null;
  let currentHeaderVar: string | null = null;

  // Pass 1: Read HEADER metadata ($ACADVER, $INSUNITS)
  for (let i = 0; i < pairs.length; i += 1) {
    const p = pairs[i]!;
    if (p.code === 0 && p.value === 'SECTION') {
      const next = pairs[i + 1];
      if (next !== undefined && next.code === 2) {
        currentSection = next.value.toUpperCase();
        i += 1;
      }
      continue;
    }
    if (p.code === 0 && p.value === 'ENDSEC') {
      currentSection = null;
      currentHeaderVar = null;
      continue;
    }
    if (currentSection === 'HEADER') {
      if (p.code === 9) {
        currentHeaderVar = p.value.toUpperCase();
      } else if (currentHeaderVar === '$ACADVER' && p.code === 1) {
        dxfVersion = p.value;
      } else if (currentHeaderVar === '$INSUNITS' && p.code === 70) {
        const parsed = Number.parseInt(p.value, 10);
        if (Number.isInteger(parsed)) {
          insunitsCode = parsed;
        }
      }
    }
  }

  const { units: detectedUnits, scaleToMm } = resolveInsunits(insunitsCode, diagnostics);

  const entities: SketchEntity[] = [];
  const welder = new PointWelder(weldTolMm, idPrefix, entities);
  const layerNamesSet = new Set<string>();
  let geomCounter = 0;
  const nextGeomId = (tag: string): string => {
    const id = `${idPrefix}-${tag}${String(geomCounter)}`;
    geomCounter += 1;
    return id;
  };

  // Pass 2: Extract ENTITIES section
  currentSection = null;
  let inEntities = false;

  // Collect entity blocks cleanly
  let idx = 0;
  while (idx < pairs.length) {
    const p = pairs[idx]!;
    if (p.code === 0 && p.value === 'SECTION') {
      const next = pairs[idx + 1];
      if (next !== undefined && next.code === 2) {
        currentSection = next.value.toUpperCase();
        inEntities = currentSection === 'ENTITIES';
        idx += 2;
        continue;
      }
    }
    if (p.code === 0 && p.value === 'ENDSEC') {
      inEntities = false;
      currentSection = null;
      idx += 1;
      continue;
    }
    if (!inEntities || p.code !== 0) {
      idx += 1;
      continue;
    }

    const entityType = p.value.toUpperCase();
    idx += 1;

    // Collect group pairs belonging to this single entity record
    const record: DxfPair[] = [];
    while (idx < pairs.length && pairs[idx]!.code !== 0) {
      record.push(pairs[idx]!);
      idx += 1;
    }

    const getLayer = (recs: readonly DxfPair[]): string => {
      const pair = recs.find((r) => r.code === 8);
      const name = pair?.value.trim() || '0';
      layerNamesSet.add(name);
      return name;
    };

    const getNum = (recs: readonly DxfPair[], code: number): number | undefined => {
      const pair = recs.find((r) => r.code === code);
      if (pair === undefined) return undefined;
      const n = Number(pair.value);
      return Number.isFinite(n) ? n : undefined;
    };

    if (entityType === 'LINE') {
      const layer = getLayer(record);
      const construction = constructionSet.has(layer.toUpperCase());
      const x1 = getNum(record, 10);
      const y1 = getNum(record, 20);
      const x2 = getNum(record, 11);
      const y2 = getNum(record, 21);
      if (x1 === undefined || y1 === undefined || x2 === undefined || y2 === undefined) {
        diagnostics.push({
          severity: 'warning',
          code: 'DXF_MALFORMED_ENTITY_SKIPPED',
          message: 'Skipped malformed LINE entity missing endpoint coordinates.',
        });
        continue;
      }
      const sx = x1 * scaleToMm;
      const sy = y1 * scaleToMm;
      const ex = x2 * scaleToMm;
      const ey = y2 * scaleToMm;
      if (Math.hypot(ex - sx, ey - sy) <= 1e-12) continue;
      const p0 = welder.intern(sx, sy, construction);
      const p1 = welder.intern(ex, ey, construction);
      entities.push({
        id: nextGeomId('l'),
        kind: 'line',
        startPointId: p0,
        endPointId: p1,
        construction,
      });
      continue;
    }

    if (entityType === 'CIRCLE') {
      const layer = getLayer(record);
      const construction = constructionSet.has(layer.toUpperCase());
      const cx = getNum(record, 10);
      const cy = getNum(record, 20);
      const r = getNum(record, 40);
      if (cx === undefined || cy === undefined || r === undefined || r <= 0) {
        diagnostics.push({
          severity: 'warning',
          code: 'DXF_MALFORMED_ENTITY_SKIPPED',
          message: 'Skipped malformed CIRCLE entity missing center or positive radius.',
        });
        continue;
      }
      const centerId = welder.intern(cx * scaleToMm, cy * scaleToMm, true);
      entities.push({
        id: nextGeomId('c'),
        kind: 'circle',
        centerPointId: centerId,
        radius: r * scaleToMm,
        construction,
      });
      continue;
    }

    if (entityType === 'ARC') {
      const layer = getLayer(record);
      const construction = constructionSet.has(layer.toUpperCase());
      const cx = getNum(record, 10);
      const cy = getNum(record, 20);
      const r = getNum(record, 40);
      const startDeg = getNum(record, 50);
      const endDeg = getNum(record, 51);
      if (
        cx === undefined ||
        cy === undefined ||
        r === undefined ||
        r <= 0 ||
        startDeg === undefined ||
        endDeg === undefined
      ) {
        diagnostics.push({
          severity: 'warning',
          code: 'DXF_MALFORMED_ENTITY_SKIPPED',
          message: 'Skipped malformed ARC entity missing geometry fields.',
        });
        continue;
      }
      const centerX = cx * scaleToMm;
      const centerY = cy * scaleToMm;
      const radiusMm = r * scaleToMm;
      const startRad = (startDeg * Math.PI) / 180;
      const endRad = (endDeg * Math.PI) / 180;
      const sx = centerX + radiusMm * Math.cos(startRad);
      const sy = centerY + radiusMm * Math.sin(startRad);
      const ex = centerX + radiusMm * Math.cos(endRad);
      const ey = centerY + radiusMm * Math.sin(endRad);
      const centerId = welder.intern(centerX, centerY, true);
      const startId = welder.intern(sx, sy, construction);
      const endId = welder.intern(ex, ey, construction);
      entities.push({
        id: nextGeomId('a'),
        kind: 'arc',
        centerPointId: centerId,
        startPointId: startId,
        endPointId: endId,
        radius: radiusMm,
        ccw: true,
        construction,
      });
      continue;
    }

    if (entityType === 'LWPOLYLINE') {
      const layer = getLayer(record);
      const construction = constructionSet.has(layer.toUpperCase());
      const flags = getNum(record, 70) ?? 0;
      const closed = (Math.trunc(flags) & 1) !== 0;

      const vertices: RawPolyVertex[] = [];
      let curX: number | null = null;
      let curY: number | null = null;
      let curBulge = 0;

      const flushVertex = (): void => {
        if (curX !== null && curY !== null) {
          vertices.push({ x: curX, y: curY, bulge: curBulge });
        }
        curX = null;
        curY = null;
        curBulge = 0;
      };

      for (const r of record) {
        if (r.code === 10) {
          flushVertex();
          const n = Number(r.value);
          if (Number.isFinite(n)) curX = n;
        } else if (r.code === 20) {
          const n = Number(r.value);
          if (Number.isFinite(n)) curY = n;
        } else if (r.code === 42) {
          const n = Number(r.value);
          if (Number.isFinite(n)) curBulge = n;
        }
      }
      flushVertex();

      emitPolylineVertices(vertices, closed, construction, scaleToMm, welder, entities, nextGeomId);
      continue;
    }

    if (entityType === 'POLYLINE') {
      const layer = getLayer(record);
      const construction = constructionSet.has(layer.toUpperCase());
      const flags = getNum(record, 70) ?? 0;
      const closed = (Math.trunc(flags) & 1) !== 0;
      const vertices: RawPolyVertex[] = [];

      // Consume subsequent VERTEX records until SEQEND
      while (idx < pairs.length) {
        const sub = pairs[idx]!;
        if (sub.code !== 0) {
          idx += 1;
          continue;
        }
        const subType = sub.value.toUpperCase();
        idx += 1;
        const subRecord: DxfPair[] = [];
        while (idx < pairs.length && pairs[idx]!.code !== 0) {
          subRecord.push(pairs[idx]!);
          idx += 1;
        }
        if (subType === 'VERTEX') {
          const vx = getNum(subRecord, 10);
          const vy = getNum(subRecord, 20);
          const vb = getNum(subRecord, 42) ?? 0;
          if (vx !== undefined && vy !== undefined) {
            vertices.push({ x: vx, y: vy, bulge: vb });
          }
        } else if (subType === 'SEQEND') {
          break;
        } else {
          break;
        }
      }

      emitPolylineVertices(vertices, closed, construction, scaleToMm, welder, entities, nextGeomId);
      continue;
    }

    if (entityType !== 'SEQEND' && entityType !== 'VERTEX' && entityType !== 'TEXT') {
      diagnostics.push({
        severity: 'info',
        code: 'DXF_UNSUPPORTED_ENTITY_SKIPPED',
        message: `Skipped unsupported DXF entity type "${entityType}" during sketch import.`,
      });
    }
  }

  const sketch: SketchData = {
    plane,
    entities,
    constraints: [],
  };

  return {
    entities,
    sketch,
    dxfVersion,
    insunitsCode,
    detectedUnits,
    scaleToMm,
    layerNames: Array.from(layerNamesSet).sort((a, b) => a.localeCompare(b)),
    diagnostics,
  };
}
