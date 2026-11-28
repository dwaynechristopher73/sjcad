import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createOcctWasmKernel, DocumentSession } from '@sjcad/kernel';
import { transformThreeCoreSource } from '../three-browser-vite-plugin.js';
import {
  formatByteCount,
  parseDisplayLengthMm,
  parseFiniteNumber,
  parseNonNegativeNumber,
  parsePositiveLengthMm,
  parsePositiveNumber,
} from '../src/ui/panel-helpers.js';
import { withActiveDocumentSolidShape, withTempShapes } from '../src/worker/cad.worker.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const THREE_CORE_PATH = resolve(__dirname, '../../../node_modules/three/build/three.core.js');

describe('W9-STAGE0-SEAM-PREP: Lever 1R Assertions, Worker Solid Seam & Panel Helpers', () => {
  it('Lever 1R stubs all 7 unused three.core.js classes and throws loudly on match-count or size mismatch', () => {
    const rawThreeCore = readFileSync(THREE_CORE_PATH, 'utf8');
    const transformed = transformThreeCoreSource(rawThreeCore);

    expect(transformed.length).toBeLessThan(rawThreeCore.length - 60_000);
    expect(transformed).toContain('this.isBatchedMesh = true;');
    expect(transformed).toContain('this.isSkinnedMesh = true;');

    const lever1RHeaders = [
      'class BatchedMesh extends Mesh {',
      'class SkinnedMesh extends Mesh {',
      'class Data3DTexture extends Texture {',
      'class DepthTexture extends Texture {',
      'class DataTexture extends Texture {',
      'class VideoTexture extends Texture {',
      'class CubeTexture extends Texture {',
    ];

    for (const header of lever1RHeaders) {
      const missingClass = rawThreeCore.replace(header, `// removed: ${header}`);
      expect(() => transformThreeCoreSource(missingClass)).toThrow(/Expected exactly 1 match/);

      const duplicatedClass = `${rawThreeCore}\n${header}\n}\n`;
      expect(() => transformThreeCoreSource(duplicatedClass)).toThrow(/Expected exactly 1 match/);
    }

    // Shrinking a target Lever 1R class (CubeTexture) below minOriginalChars also fails loudly.
    const cubeIdx = rawThreeCore.indexOf('class CubeTexture extends Texture {');
    const nextClassIdx = rawThreeCore.indexOf('\nclass ', cubeIdx + 10);
    const shrunkCube = `${rawThreeCore.slice(0, cubeIdx)}class CubeTexture extends Texture { constructor() { super(); } }\n${rawThreeCore.slice(nextClassIdx)}`;
    expect(() => transformThreeCoreSource(shrunkCube)).toThrow(/unexpectedly small/);
  });

  it('withTempShapes & withActiveDocumentSolidShape release OCCT handles cleanly even when callbacks throw (P-13 = 0)', async () => {
    const kernel = await createOcctWasmKernel();
    const session = new DocumentSession(kernel, [
      {
        kind: 'box',
        name: 'Seam Prep Test Box',
        params: { width: 24, depth: 16, height: 10, origin: [0, 0, 0] },
      },
    ]);

    try {
      const initialEval = session.evaluate();
      const boxFeatureId = initialEval.features[0]!.id;
      const baselineCount = kernel.getActiveShapeCount();

      // 1. withTempShapes releases LIFO handles on normal return and on throw.
      const normalSum = withTempShapes(kernel, (track) => {
        const a = track(kernel.createBox({ width: 4, depth: 4, height: 4 }));
        const b = track(kernel.createCylinder({ radius: 2, height: 6 }));
        expect(kernel.getActiveShapeCount()).toBe(baselineCount + 2);
        return kernel.getBoundingBox(a).max[0] + kernel.getBoundingBox(b).max[2];
      });
      expect(normalSum).toBeGreaterThan(0);
      expect(kernel.getActiveShapeCount()).toBe(baselineCount);

      expect(() =>
        withTempShapes(kernel, (track) => {
          track(kernel.createBox({ width: 5, depth: 5, height: 5 }));
          expect(kernel.getActiveShapeCount()).toBe(baselineCount + 1);
          throw new Error('simulated temp shape failure');
        }),
      ).toThrow('simulated temp shape failure');
      expect(kernel.getActiveShapeCount()).toBe(baselineCount);

      // 2. withActiveDocumentSolidShape returns extracted target on normal path & releases temp handle.
      const extracted = withActiveDocumentSolidShape(
        (target) => {
          expect(target.featureId).toBe(boxFeatureId);
          expect(target.title).toBe('Seam Prep Test Box');
          expect(target.bbox.max[0] - target.bbox.min[0]).toBeCloseTo(24, 3);
          return target.kernel.getBoundingBox(target.shapeId);
        },
        { kernel, session },
      );
      expect(extracted).not.toBeNull();
      expect(kernel.getActiveShapeCount()).toBe(baselineCount);

      // 3. withActiveDocumentSolidShape releases its temporary STEP-imported handle when callback throws.
      expect(() =>
        withActiveDocumentSolidShape(
          (target) => {
            expect(target.shapeId.length).toBeGreaterThan(0);
            throw new Error('simulated consumer failure');
          },
          { kernel, session },
        ),
      ).toThrow('simulated consumer failure');
      expect(kernel.getActiveShapeCount()).toBe(baselineCount);

      // 4. Returns null cleanly when no session/kernel is active.
      expect(withActiveDocumentSolidShape(() => 'never')).toBeNull();
    } finally {
      session.dispose(true);
    }
  }, 30_000);

  it('panel-helpers pure numeric & display-length validators enforce exact canonical bounds', () => {
    expect(parseFiniteNumber('12.5', 'Width')).toEqual({ ok: true, value: 12.5 });
    expect(parseFiniteNumber('  ', 'Width').ok).toBe(false);
    expect(parseFiniteNumber('NaN', 'Width').ok).toBe(false);

    expect(parsePositiveNumber('Width', '0.001')).toBeCloseTo(0.001, 9);
    expect(typeof parsePositiveNumber('Width', '0')).toBe('string');
    expect(typeof parsePositiveNumber('Width', '-3')).toBe('string');

    expect(parseNonNegativeNumber('Offset', '0')).toBe(0);
    expect(typeof parseNonNegativeNumber('Offset', '-0.1')).toBe('string');

    const mmRes = parsePositiveLengthMm('25.4', 'Length', 'mm');
    expect(mmRes.ok && mmRes.mm).toBeCloseTo(25.4, 9);
    const inRes = parsePositiveLengthMm('1', 'Length', 'in');
    expect(inRes.ok && inRes.mm).toBeCloseTo(25.4, 9);
    expect(parsePositiveLengthMm('0', 'Length', 'in').ok).toBe(false);

    const zeroRes = parseDisplayLengthMm('0', 'in', 'Offset', false);
    expect(zeroRes).toEqual({ ok: true, mm: 0 });
    const negRes = parseDisplayLengthMm('-2', 'mm', 'Offset', false);
    expect(negRes.ok && negRes.mm).toBeCloseTo(-2, 9);
    expect(parseDisplayLengthMm('abc', 'mm', 'Offset', false).ok).toBe(false);

    expect(formatByteCount(512)).toBe('512 B');
    expect(formatByteCount(2048)).toBe('2.0 KB');
  });
});
