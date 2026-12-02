import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import {
  buildLaserKerfCoupon,
  buildOfflineVerificationCertificate,
  buildPrintableReferenceOverlaySvg,
  computeOverallStatus,
  getVirtualMachinePreset,
  hydrateVirtualMachineCatalog,
  listVirtualMachinePresets,
  mergeCalibrationIntoPreset,
  parseSvgGeometry,
  requireVirtualMachinePreset,
  resetVirtualMachineCatalog,
  sha256Hex,
  VIRTUAL_MACHINE_PRESETS_DATA,
  type OfflineAccuracyReportV1,
  type VirtualMachineCatalogV1,
  type VirtualMachineClass,
} from '../../src/verify/index.js';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
function loadVirtualMachineCatalogJson(): VirtualMachineCatalogV1 {
  const directPath = resolve(THIS_DIR, '../../../app/public/knowledge/virtual-machines-v1.json');
  const sandboxPath = resolve(
    THIS_DIR,
    '../../../../../app/public/knowledge/virtual-machines-v1.json',
  );
  const resolvedPath = existsSync(directPath)
    ? directPath
    : existsSync(sandboxPath)
      ? sandboxPath
      : null;
  if (resolvedPath !== null) {
    return JSON.parse(readFileSync(resolvedPath, 'utf8')) as VirtualMachineCatalogV1;
  }
  if ('__stryker__' in globalThis) {
    return { schemaVersion: 1, presets: VIRTUAL_MACHINE_PRESETS_DATA };
  }
  throw new Error(`Missing virtual-machines-v1.json at ${directPath}`);
}

afterEach(() => {
  resetVirtualMachineCatalog();
});

describe('OR-15 FIPS-180-4 SHA-256, K-08 Certificate & 1:1 Reference Overlay SVG', () => {
  it('matches official NIST FIPS-180-4 SHA-256 test vectors for string and binary inputs', () => {
    expect(sha256Hex('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    );
    expect(sha256Hex(new Uint8Array([0x61, 0x62, 0x63]))).toBe(sha256Hex('abc'));
    // Multi-block (> 64 bytes) determinism
    const repeated = 'a'.repeat(1000);
    expect(sha256Hex(repeated)).toBe(
      '41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3',
    );
  });

  it('computes overall status with strict FAIL > WARN > PASS precedence', () => {
    expect(
      computeOverallStatus([
        { id: 'A', label: 'A', status: 'PASS', measuredSummary: 'ok' },
      ]),
    ).toBe('PASS');
    expect(
      computeOverallStatus([
        { id: 'A', label: 'A', status: 'PASS', measuredSummary: 'ok' },
        { id: 'B', label: 'B', status: 'WARN', measuredSummary: 'warn' },
      ]),
    ).toBe('WARN');
    expect(
      computeOverallStatus([
        { id: 'A', label: 'A', status: 'WARN', measuredSummary: 'warn' },
        { id: 'B', label: 'B', status: 'FAIL', measuredSummary: 'fail' },
      ]),
    ).toBe('FAIL');
  });

  it('emits K-08 byte-identical zero-timestamp LF-only JSON, Markdown, and escaped HTML certificates', () => {
    const report: OfflineAccuracyReportV1 = {
      schemaVersion: '1.0.0',
      machineClass: 'printer-dlp',
      machineProfileId: 'elegoo-saturn-4-ultra',
      machineDisplayName: 'Elegoo Saturn 4 Ultra <19um & "MSLA">',
      calibrationProvenance: 'virtual-reference-default',
      precisionProfile: 'machining',
      artifactFormat: '3mf',
      overallStatus: 'PASS',
      maxDimensionalErrorMm: 0.00004,
      compensationApplied: {
        materialId: 'C83600',
        scale: [1.0156, 1.0156, 1.0156],
        mode: 'shrinkage',
        source: 'export-mode-a',
      },
      dimensions: [
        {
          axis: 'X',
          nominalCadValue: 50,
          expectedOutputValue: 50.78,
          reconstructedOutputValue: 50.78004,
          absoluteError: 0.00004,
          tolerance: 0.0001,
          passed: true,
        },
      ],
      checks: [
        {
          id: 'VM-3DP-01',
          label: 'Watertight 2-Manifold',
          status: 'PASS',
          measuredValueMm: 0,
          toleranceMm: 0,
          measuredSummary: 'Watertight 2-manifold, 0 open edges.',
        },
      ],
      artifactSha256: sha256Hex('deterministic-3mf-payload'),
    };

    const certA = buildOfflineVerificationCertificate(report);
    const certB = buildOfflineVerificationCertificate(report);

    expect(certA.schemaVersion).toBe('1.0.0');
    expect(certA.json).toBe(certB.json);
    expect(certA.markdown).toBe(certB.markdown);
    expect(certA.html).toBe(certB.html);
    expect(certA.json.includes('\r')).toBe(false);
    expect(certA.markdown.includes('\r')).toBe(false);
    expect(certA.html.includes('\r')).toBe(false);
    expect(certA.json.endsWith('\n')).toBe(true);

    // Zero wall-clock timestamps
    expect(certA.json).not.toMatch(/20\d\d-\d\d-\d\dT/);
    expect(certA.markdown).toContain('C83600');
    expect(certA.markdown).toContain(report.artifactSha256);
    expect(certA.markdown).toContain('| X | 50.0000 | 50.7800 |');
    // HTML properly escapes special characters
    expect(certA.html).toContain('&lt;19um &amp; &quot;MSLA&quot;&gt;');
    expect(certA.html).toContain('class="st-pass"');

    // Empty dimensions branch renders cleanly
    const emptyCert = buildOfflineVerificationCertificate({
      ...report,
      overallStatus: 'FAIL',
      maxDimensionalErrorMm: Number.POSITIVE_INFINITY,
      compensationApplied: undefined,
      dimensions: [],
      checks: [
        {
          id: 'VM-3DP-01',
          label: 'Parse',
          status: 'FAIL',
          measuredSummary: 'Failed',
          remediation: 'Fix mesh',
        },
      ],
    });
    expect(emptyCert.markdown).toContain('_No dimensional axes recorded._');
    expect(emptyCert.markdown).toContain('Infinity');
    expect(emptyCert.html).toContain('Fix mesh');
    expect(emptyCert.html).toContain('class="st-fail"');
  });

  it('builds 1:1 printable reference overlay SVG with exact 50.00 mm and 100.00 mm X/Y calibration bars (<= 1e-4 mm)', () => {
    const coupon = buildLaserKerfCoupon();
    const svg = buildPrintableReferenceOverlaySvg(coupon.document2D!, {
      marginMm: 15,
      title: 'Test 1 Reference Sheet',
    });

    const parsed = parseSvgGeometry(svg);
    expect(parsed.parseErrors).toEqual([]);
    expect(parsed.hasMillimeterUnits).toBe(true);
    expect(Math.abs(parsed.scaleX - 1)).toBeLessThanOrEqual(1e-6);
    expect(Math.abs(parsed.scaleY - 1)).toBeLessThanOrEqual(1e-6);

    const findBarLen = (id: string): number => {
      const loop = parsed.loops.find((l) => l.id === id);
      expect(loop, `missing calibration bar ${id}`).toBeDefined();
      const [a, b] = [loop!.points[0]!, loop!.points[1]!];
      return Math.hypot(b[0] - a[0], b[1] - a[1]);
    };

    expect(Math.abs(findBarLen('cal-bar-x-50mm') - 50)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(findBarLen('cal-bar-x-100mm') - 100)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(findBarLen('cal-bar-y-50mm') - 50)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(findBarLen('cal-bar-y-100mm') - 100)).toBeLessThanOrEqual(1e-4);
    expect(svg).toContain('stroke-width="0.15"');
    expect(svg).toContain('Test 1 Reference Sheet');

    expect(() =>
      buildPrintableReferenceOverlaySvg(coupon.document2D!, { marginMm: 2 }),
    ).toThrow(RangeError);
  });
});

describe('OR-15 Virtual Machine Catalog 1:1 JSON Parity, Hydration & Shop Calibration Overlay', () => {
  it('maintains 1:1 parity between virtual-machines-v1.json and VIRTUAL_MACHINE_PRESETS_DATA across all 15 presets & 11 classes', () => {
    const jsonCatalog = loadVirtualMachineCatalogJson();
    expect(jsonCatalog.schemaVersion).toBe(1);
    expect(jsonCatalog.presets).toHaveLength(15);
    expect(VIRTUAL_MACHINE_PRESETS_DATA).toHaveLength(15);
    expect(jsonCatalog.presets).toEqual(VIRTUAL_MACHINE_PRESETS_DATA);

    const expectedClasses: readonly VirtualMachineClass[] = [
      'laser-engraver',
      'cnc-3axis',
      'cnc-4axis',
      'cnc-5axis',
      'printer-dlp',
      'printer-fdm',
      'printer-sls',
      'clicker-die',
      'knife-plotter',
      'manual-dro',
      'embroidery-dst',
    ];
    for (const cls of expectedClasses) {
      const matching = listVirtualMachinePresets(cls);
      expect(matching.length, `machineClass ${cls}`).toBeGreaterThanOrEqual(1);
    }

    expect(listVirtualMachinePresets()).toHaveLength(15);
    expect(getVirtualMachinePreset('trotec-speedy-400')?.envelopeMm).toEqual([1016, 610, 0]);
    expect(getVirtualMachinePreset('nonexistent-id')).toBeUndefined();
    expect(() => requireVirtualMachinePreset('nonexistent-id')).toThrow(RangeError);
  });

  it('hydrates external JSON catalog safely and rejects malformed or duplicate presets', () => {
    const jsonCatalog = loadVirtualMachineCatalogJson();
    const hydrated = hydrateVirtualMachineCatalog(jsonCatalog);
    expect(hydrated).toHaveLength(15);
    expect(requireVirtualMachinePreset('elegoo-saturn-4-ultra').xyResolutionMm).toBe(0.019);

    expect(() => hydrateVirtualMachineCatalog([])).toThrow(RangeError);
    expect(() =>
      hydrateVirtualMachineCatalog([
        { ...jsonCatalog.presets[0]!, id: '' },
      ]),
    ).toThrow(RangeError);
    expect(() =>
      hydrateVirtualMachineCatalog([
        { ...jsonCatalog.presets[0]!, displayName: '   ' },
      ]),
    ).toThrow(RangeError);
    expect(() =>
      hydrateVirtualMachineCatalog([
        { ...jsonCatalog.presets[0]!, envelopeMm: [-10, 100, 0] },
      ]),
    ).toThrow(RangeError);
    expect(() =>
      hydrateVirtualMachineCatalog([jsonCatalog.presets[0]!, jsonCatalog.presets[0]!]),
    ).toThrow(RangeError);
  });

  it('overlays ShopCalibrationProfileV1 laser, CNC, DLP, and clicker overrides without mutating defaults', () => {
    const laserBase = requireVirtualMachinePreset('trotec-speedy-400');
    expect(mergeCalibrationIntoPreset(laserBase, null)).toBe(laserBase);

    const laserCal = mergeCalibrationIntoPreset(laserBase, {
      laser: {
        machineModel: 'Shop Trotec 400 Calibrated',
        bedWidthMm: 1000,
        bedDepthMm: 600,
        kerfEntries: [{ kerfMm: 0.16, sourceTag: 'owner-calibrated' }],
      },
    });
    expect(laserCal.sourceTag).toBe('owner-calibrated');
    expect(laserCal.displayName).toBe('Shop Trotec 400 Calibrated');
    expect(laserCal.envelopeMm).toEqual([1000, 600, 0]);
    expect(laserCal.defaultKerfMm).toBe(0.16);
    expect(laserBase.defaultKerfMm).toBe(0.14);

    const cncCal = mergeCalibrationIntoPreset(requireVirtualMachinePreset('haas-mini-mill'), {
      cnc: {
        machineModel: 'Shop Haas Mini Mill',
        preferredDialect: 'linuxcnc-pathpilot',
        xTravelMm: 400,
        yTravelMm: 350,
        zTravelMm: 380,
        maxSpindleRpm: 8000,
        maxFeedMmPerMin: 12000,
        airCutVerified: true,
        sourceTag: 'owner-calibrated',
      },
    });
    expect(cncCal.sourceTag).toBe('owner-calibrated');
    expect(cncCal.envelopeMm).toEqual([400, 350, 380]);
    expect(cncCal.maxSpindleRpm).toBe(8000);
    expect(cncCal.maxFeedMmPerMin).toBe(12000);
    expect(cncCal.defaultDialect).toBe('linuxcnc-pathpilot');

    const dlpCal = mergeCalibrationIntoPreset(requireVirtualMachinePreset('formlabs-form-4'), {
      casting: {
        resinPrinterModel: 'Shop Form 4',
        xyPixelUm: 25,
      },
    });
    expect(dlpCal.sourceTag).toBe('owner-calibrated');
    expect(dlpCal.xyResolutionMm).toBeCloseTo(0.025, 9);
    expect(dlpCal.displayName).toBe('Shop Form 4');

    const dieCal = mergeCalibrationIntoPreset(requireVirtualMachinePreset('herman-schwabe-40t'), {
      clicker: {
        bedWidthMm: 1200,
        bedHeightMm: 600,
        capacityTons: 38,
        sourceTag: 'owner-calibrated',
      },
    });
    expect(dieCal.sourceTag).toBe('owner-calibrated');
    expect(dieCal.envelopeMm).toEqual([1200, 600, 0]);
    expect(dieCal.pressCapacityTons).toBe(38);
  });
});
