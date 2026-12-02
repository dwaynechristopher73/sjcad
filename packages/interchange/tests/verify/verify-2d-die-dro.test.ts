import { describe, expect, it } from 'vitest';
import type { Vec2 } from '@sjcad/kernel';
import {
  compensateDragKnifeContour,
  createManufacturingSetupSheet,
  exportClickerDie,
  exportTajimaDst,
  exportToDxf,
  exportToHpgl,
  exportToSvg,
  renderSetupSheetMarkdown,
  tonnageFactorTonsPerInchToLbfPerMm,
  type Contour2D,
  type DroHoleInput,
  type Export2DDocument,
} from '../../src/index.js';
import {
  parseDxfCutGeometry,
  parseSvgGeometry,
  verifyClickerDieArtifact,
  verifyKnifePlotterArtifact,
  verifyLaser2DArtifact,
  verifyManualDroArtifact,
  verifyTajimaDstArtifact,
} from '../../src/verify/index.js';

function rectContour(
  id: string,
  role: 'outer' | 'hole',
  x0: number,
  y0: number,
  w: number,
  h: number,
): Contour2D {
  const x1 = x0 + w;
  const y1 = y0 + h;
  const pts: readonly Vec2[] =
    role === 'outer'
      ? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
      : [[x0, y0], [x0, y1], [x1, y1], [x1, y0]];
  return {
    id,
    role,
    nestingDepth: role === 'outer' ? 0 : 1,
    closed: true,
    curves: [
      { kind: 'line', start: pts[0]!, end: pts[1]! },
      { kind: 'line', start: pts[1]!, end: pts[2]! },
      { kind: 'line', start: pts[2]!, end: pts[3]! },
      { kind: 'line', start: pts[3]!, end: pts[0]! },
    ],
  };
}

function makeRectDoc(
  w: number,
  h: number,
  options?: { readonly includeHole?: boolean; readonly secondRectOffsetX?: number },
): Export2DDocument {
  const contours: Contour2D[] = [];
  if (options?.includeHole === true) {
    contours.push(rectContour('hole-1', 'hole', 10, 10, 20, 20));
  }
  contours.push(rectContour('outer-1', 'outer', 0, 0, w, h));
  if (options?.secondRectOffsetX !== undefined) {
    contours.push(rectContour('outer-2', 'outer', options.secondRectOffsetX, 0, 20, h));
  }
  return {
    name: 'test-2d-part',
    units: 'mm',
    precisionProfile: 'leather',
    bounds: { min: [0, 0], max: [options?.secondRectOffsetX !== undefined ? options.secondRectOffsetX + 20 : w, h] },
    layers: [{ name: 'CUT', operation: 'cut', contours }],
  };
}

describe('OR-15 Class 1 Laser Verifier (VM-LASER-01..06) & Adversarial Traps', () => {
  it('passes clean SVG and DXF exports with 0.14 mm kerf and inner-before-outer holes', () => {
    const doc = makeRectDoc(80, 50, { includeHole: true });
    const svgRes = exportToSvg(doc, {
      kerf: { kerfWidthMm: 0.14, joinMode: 'miter' },
    });
    const svgReport = verifyLaser2DArtifact({
      format: 'svg',
      artifactText: svgRes.content,
      nominalBoundsMm: { widthMm: 80, heightMm: 50 },
      nominalHoleBoundsMm: { widthMm: 20, heightMm: 20 },
      expectedKerfMm: 0.14,
      machineProfileId: 'trotec-speedy-400',
      plies: [{ plyId: 'p1', materialId: 'veg-tan-bridle', laserCutSafe: true, tannage: 'veg-tan' }],
    });

    expect(svgReport.overallStatus).toBe('PASS');
    expect(svgReport.maxDimensionalErrorMm).toBeLessThanOrEqual(1e-3);
    expect(svgReport.checks.every((c) => c.status === 'PASS')).toBe(true);
    expect(svgReport.artifactSha256).toMatch(/^[0-9a-f]{64}$/);

    // Clean DXF round-trip (zero kerf)
    const dxfRes = exportToDxf(doc, { version: 'AC1015' });
    const dxfReport = verifyLaser2DArtifact({
      format: 'dxf',
      artifactText: dxfRes.content,
      nominalBoundsMm: { widthMm: 80, heightMm: 50 },
      nominalHoleBoundsMm: { widthMm: 20, heightMm: 20 },
      expectedKerfMm: 0,
      machineProfileId: 'co2-desktop-600x400',
    });
    expect(dxfReport.overallStatus).toBe('PASS');
    expect(dxfReport.maxDimensionalErrorMm).toBeLessThanOrEqual(1e-3);
  });

  it('parses SVG arcs, cubics, quadratics, circles, rects, polylines, and rejects non-mm units', () => {
    const richSvg = [
      '<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="100mm" viewBox="0 0 100 100">',
      '  <g id="cut-g" data-operation="cut">',
      '    <path d="M 10 10 H 30 V 30 L 10 30 Z"/>',
      '    <path d="M 40 10 C 45 5 55 5 60 10 Q 65 20 60 30 A 10 10 0 0 1 40 30 Z"/>',
      '    <circle cx="80" cy="20" r="8"/>',
      '    <rect x="10" y="50" width="20" height="15"/>',
      '    <polygon points="40,50 60,50 50,70"/>',
      '    <polyline points="70,50 90,50 90,70"/>',
      '  </g>',
      '</svg>',
    ].join('\n');
    const parsed = parseSvgGeometry(richSvg);
    expect(parsed.parseErrors).toEqual([]);
    expect(parsed.hasMillimeterUnits).toBe(true);
    expect(parsed.loops).toHaveLength(6);

    const badUnitSvg = '<svg width="100px" height="100px" viewBox="0 0 100 100"><rect x="0" y="0" width="50" height="50"/></svg>';
    const badParsed = parseSvgGeometry(badUnitSvg);
    expect(badParsed.hasMillimeterUnits).toBe(false);
    expect(badParsed.parseErrors.length).toBeGreaterThan(0);

    expect(parseSvgGeometry('<not-svg/>').parseErrors.length).toBeGreaterThan(0);

    // DXF ARC, bulge LWPOLYLINE, and all 8 operation layer classifications
    const arcAndLayersDxf = [
      '0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC',
      '0', 'SECTION', '2', 'ENTITIES',
      '0', 'ARC', '8', 'CUT', '10', '20', '20', '20', '40', '10', '50', '0', '51', '180',
      '0', 'LINE', '8', 'CUT', '10', '10', '20', '20', '11', '30', '21', '20',
      '0', 'LWPOLYLINE', '8', 'CUT', '90', '2', '70', '1',
      '10', '50', '20', '10', '42', '1', '10', '70', '20', '10', '42', '1',
      '0', 'LINE', '8', 'STITCH', '10', '0', '20', '0', '11', '10', '21', '0',
      '0', 'LINE', '8', 'SCORE', '10', '0', '20', '5', '11', '10', '21', '5',
      '0', 'LINE', '8', 'ENGRAVE', '10', '0', '20', '10', '11', '10', '21', '10',
      '0', 'LINE', '8', 'CREASE', '10', '0', '20', '15', '11', '10', '21', '15',
      '0', 'LINE', '8', 'PEN', '10', '0', '20', '20', '11', '10', '21', '20',
      '0', 'LINE', '8', 'KNIFE', '10', '0', '20', '25', '11', '10', '21', '25',
      '0', 'LINE', '8', 'CONSTRUCTION', '10', '0', '20', '30', '11', '10', '21', '30',
      '0', 'ENDSEC', '0', 'EOF', '',
    ].join('\n');
    const parsedDxf = parseDxfCutGeometry(arcAndLayersDxf);
    expect(parsedDxf.minBendRadiusMm).toBeCloseTo(10, 4);
    expect(parsedDxf.loops.some((l) => l.operation === 'stitch')).toBe(true);
    expect(parsedDxf.loops.some((l) => l.operation === 'score')).toBe(true);
    expect(parsedDxf.loops.some((l) => l.operation === 'engrave')).toBe(true);
    expect(parsedDxf.loops.some((l) => l.operation === 'crease')).toBe(true);
    expect(parsedDxf.loops.some((l) => l.operation === 'pen')).toBe(true);
    expect(parsedDxf.loops.some((l) => l.operation === 'knife')).toBe(true);
    expect(parsedDxf.loops.some((l) => l.operation === 'construction')).toBe(true);
    expect(parsedDxf.loops.filter((l) => l.operation === 'cut' && l.closed).length).toBeGreaterThanOrEqual(2);
  });

  it('TRAP VM-LASER-01: deterministically FAILs on +0.5% SVG width/height scale tamper and DXF X tamper', () => {
    const doc = makeRectDoc(100, 60);
    const svgRes = exportToSvg(doc);
    // Multiply emitted SVG width & height attributes by 1.005 (+0.5% scale drift)
    const tamperedSvg = svgRes.content.replace(
      /width="([\d.]+)mm" height="([\d.]+)mm"/,
      (_m, w: string, h: string) =>
        `width="${(Number(w) * 1.005).toFixed(4)}mm" height="${(Number(h) * 1.005).toFixed(4)}mm"`,
    );

    const report = verifyLaser2DArtifact({
      format: 'svg',
      artifactText: tamperedSvg,
      nominalBoundsMm: { widthMm: 100, heightMm: 60 },
      expectedKerfMm: 0,
    });
    expect(report.overallStatus).toBe('FAIL');
    const c1 = report.checks.find((c) => c.id === 'VM-LASER-01');
    expect(c1?.status).toBe('FAIL');
    expect(report.maxDimensionalErrorMm).toBeGreaterThan(0.4);

    // DXF X-coordinate tamper by 1.005
    const dxfRes = exportToDxf(doc, { version: 'AC1009' });
    const tamperedDxf = dxfRes.content.replace(/\b100\.0000\b/g, '100.5000');
    const dxfRep = verifyLaser2DArtifact({
      format: 'dxf',
      artifactText: tamperedDxf,
      nominalBoundsMm: { widthMm: 100, heightMm: 60 },
      expectedKerfMm: 0,
    });
    expect(dxfRep.overallStatus).toBe('FAIL');
    expect(dxfRep.checks.find((c) => c.id === 'VM-LASER-01')?.status).toBe('FAIL');
  });

  it('TRAP VM-LASER-02: deterministically FAILs when 0.14 mm kerf offset is stripped from outer loop', () => {
    const doc = makeRectDoc(50, 50);
    // Export WITHOUT kerf, then verify claiming 0.14 mm kerf was expected
    const svgNoKerf = exportToSvg(doc);
    const report = verifyLaser2DArtifact({
      format: 'svg',
      artifactText: svgNoKerf.content,
      nominalBoundsMm: { widthMm: 50, heightMm: 50 },
      expectedKerfMm: 0.14,
    });
    expect(report.overallStatus).toBe('FAIL');
    const c2 = report.checks.find((c) => c.id === 'VM-LASER-02');
    expect(c2?.status).toBe('FAIL');
    expect(c2?.measuredValueMm).toBeCloseTo(0.14, 3);
  });

  it('TRAP VM-LASER-03: deterministically FAILs on 0.05 mm open DXF gap AND duplicate overlapping LINE', () => {
    const openAndDupDxf = [
      '0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC',
      '0', 'SECTION', '2', 'ENTITIES',
      // 4 edges with 0.05 mm open gap at (0, 0.05) vs (0, 0)
      '0', 'LINE', '8', 'CUT', '10', '0', '20', '0', '11', '50', '21', '0',
      '0', 'LINE', '8', 'CUT', '10', '50', '20', '0', '11', '50', '21', '50',
      '0', 'LINE', '8', 'CUT', '10', '50', '20', '50', '11', '0', '21', '50',
      '0', 'LINE', '8', 'CUT', '10', '0', '20', '50', '11', '0', '21', '0.05',
      // Duplicate overlapping LINE on CUT layer (double-burn char hazard)
      '0', 'LINE', '8', 'CUT', '10', '0', '20', '0', '11', '50', '21', '0',
      '0', 'ENDSEC', '0', 'EOF', '',
    ].join('\n');

    const report = verifyLaser2DArtifact({
      format: 'dxf',
      artifactText: openAndDupDxf,
      nominalBoundsMm: { widthMm: 50, heightMm: 50 },
      expectedKerfMm: 0,
    });
    expect(report.overallStatus).toBe('FAIL');
    const c3 = report.checks.find((c) => c.id === 'VM-LASER-03');
    expect(c3?.status).toBe('FAIL');
    expect(c3?.measuredSummary).toMatch(/openGaps=[1-9]/);
    expect(c3?.measuredSummary).toContain('duplicateCutSegments=1');
  });

  it('TRAP VM-LASER-04: deterministically FAILs when adjacent cut loops are 0.10 mm apart (<= 0.14 mm kerf) and WARNs when < 2.5*kerf', () => {
    // Two parallel cut loops spaced 0.10 mm apart (x=0..40 and x=40.10..60.10)
    const thinWebDoc = makeRectDoc(40, 40, { secondRectOffsetX: 40.1 });
    const svgRes = exportToSvg(thinWebDoc);
    const failReport = verifyLaser2DArtifact({
      format: 'svg',
      artifactText: svgRes.content,
      nominalBoundsMm: { widthMm: 60.1, heightMm: 40 },
      expectedKerfMm: 0.14,
    });
    expect(failReport.checks.find((c) => c.id === 'VM-LASER-04')?.status).toBe('FAIL');
    expect(failReport.overallStatus).toBe('FAIL');

    // Spacing 0.25 mm (> 0.14 mm kerf, < 2.5 * 0.14 = 0.35 mm) -> WARN
    const warnDoc = makeRectDoc(40, 40, { secondRectOffsetX: 40.25 });
    const warnReport = verifyLaser2DArtifact({
      format: 'svg',
      artifactText: exportToSvg(warnDoc).content,
      nominalBoundsMm: { widthMm: 60.25, heightMm: 40 },
      expectedKerfMm: 0.14,
    });
    expect(warnReport.checks.find((c) => c.id === 'VM-LASER-04')?.status).toBe('WARN');
  });

  it('TRAP VM-LASER-05: hard FAILs DFM-L04 on Kydex/PVC plies and WARNs on chrome-tan HEPA + reversed cut order', () => {
    const doc = makeRectDoc(60, 40);
    const svg = exportToSvg(doc).content;

    // Hard FAIL on Kydex (PVC-acrylic HCl gas hazard)
    const kydexRep = verifyLaser2DArtifact({
      format: 'svg',
      artifactText: svg,
      nominalBoundsMm: { widthMm: 60, heightMm: 40 },
      expectedKerfMm: 0,
      plies: [{ plyId: 'core-1', materialId: 'kydex', laserCutSafe: false }],
    });
    expect(kydexRep.overallStatus).toBe('FAIL');
    expect(kydexRep.checks.find((c) => c.id === 'VM-LASER-05')?.status).toBe('FAIL');
    expect(kydexRep.checks.find((c) => c.id === 'VM-LASER-05')?.measuredSummary).toContain('DFM-L04');

    // Chrome-tan HEPA + activated-carbon advisory WARN
    const chromeRep = verifyLaser2DArtifact({
      format: 'svg',
      artifactText: svg,
      nominalBoundsMm: { widthMm: 60, heightMm: 40 },
      expectedKerfMm: 0,
      plies: [{ plyId: 'shell', materialId: 'chrome-calf', laserCutSafe: true, tannage: 'chrome-tan' }],
    });
    expect(chromeRep.overallStatus).toBe('WARN');
    expect(chromeRep.checks.find((c) => c.id === 'VM-LASER-05')?.status).toBe('WARN');
    expect(chromeRep.checks.find((c) => c.id === 'VM-LASER-05')?.measuredSummary).toContain('HEPA');

    // Reversed outer-before-inner emit order triggers WARN
    const reversedSvg = [
      '<svg xmlns="http://www.w3.org/2000/svg" width="60mm" height="40mm" viewBox="0 0 60 40">',
      '  <g data-operation="cut">',
      '    <rect id="outer" x="0" y="0" width="60" height="40"/>',
      '    <rect id="inner" x="10" y="10" width="20" height="20"/>',
      '  </g>',
      '</svg>',
    ].join('\n');
    const revRep = verifyLaser2DArtifact({
      format: 'svg',
      artifactText: reversedSvg,
      nominalBoundsMm: { widthMm: 60, heightMm: 40 },
      expectedKerfMm: 0,
    });
    expect(revRep.checks.find((c) => c.id === 'VM-LASER-05')?.status).toBe('WARN');
  });

  it('TRAP VM-LASER-06: deterministically FAILs when 1400x40 mm belt exceeds 1016x610 mm Trotec bed', () => {
    const beltDoc = makeRectDoc(1400, 40);
    const svg = exportToSvg(beltDoc).content;
    const report = verifyLaser2DArtifact({
      format: 'svg',
      artifactText: svg,
      nominalBoundsMm: { widthMm: 1400, heightMm: 40 },
      expectedKerfMm: 0,
      machineProfileId: 'trotec-speedy-400',
    });
    expect(report.overallStatus).toBe('FAIL');
    const c6 = report.checks.find((c) => c.id === 'VM-LASER-06');
    expect(c6?.status).toBe('FAIL');
    expect(c6?.remediation).toContain('OR-10');
  });
});

describe('OR-15 Class 4 Verifiers (VM-DIE-01, VM-PLT-01, VM-DRO-01, VM-DST-01) & Adversarial Traps', () => {
  it('VM-DIE-01 passes clean zero-kerf die DXF with exact <= 1e-9 ton parity, WARNs tight bend < 1.5 mm, and FAILs on kerf or > 40T tonnage', () => {
    const doc = makeRectDoc(120, 60);
    const dieExp = exportClickerDie(doc, { tonnageFactorTonsPerInch: 0.5 });
    expect(dieExp.ok).toBe(true);

    const clean = verifyClickerDieArtifact({
      dxfText: dieExp.dxf!.content,
      nominalBoundsMm: { widthMm: 120, heightMm: 60 },
      tonnageFactorTonsPerInch: 0.5,
      machineProfileId: 'herman-schwabe-40t',
    });
    expect(clean.report.overallStatus).toBe('PASS');
    const expectedLbfPerMm = tonnageFactorTonsPerInchToLbfPerMm(0.5);
    const expectedTons = (360 * expectedLbfPerMm) / 2000;
    expect(Math.abs(clean.requiredTons! - expectedTons)).toBeLessThanOrEqual(1e-9);
    expect(clean.totalRuleLengthMm).toBeCloseTo(360, 4);

    // TRAP VM-DIE-01a: Apply 0.14 mm laser kerf to die DXF -> FAIL
    const kerfedDxf = exportToDxf(doc, {
      version: 'AC1009',
      kerf: { kerfWidthMm: 0.14, joinMode: 'miter' },
    });
    const kerfTrap = verifyClickerDieArtifact({
      dxfText: kerfedDxf.content,
      nominalBoundsMm: { widthMm: 120, heightMm: 60 },
      machineProfileId: 'herman-schwabe-40t',
    });
    expect(kerfTrap.report.overallStatus).toBe('FAIL');
    expect(kerfTrap.report.checks[0]?.status).toBe('FAIL');

    // TRAP VM-DIE-01b: Exceed 40-ton Herman Schwabe press tonnage -> FAIL
    const overloadTrap = verifyClickerDieArtifact({
      dxfText: dieExp.dxf!.content,
      nominalBoundsMm: { widthMm: 120, heightMm: 60 },
      tonnageFactorTonsPerInch: 3.5, // ~49.6 tons > 40 tons
      machineProfileId: 'herman-schwabe-40t',
    });
    expect(overloadTrap.requiredTons!).toBeGreaterThan(40);
    expect(overloadTrap.report.overallStatus).toBe('FAIL');

    // Tight steel-rule bend radius (< 1.5 mm) -> WARN
    const tightCircleDoc: Export2DDocument = {
      name: 'tight-bend',
      units: 'mm',
      precisionProfile: 'leather',
      bounds: { min: [9, 9], max: [11, 11] },
      layers: [
        {
          name: 'CUT',
          operation: 'cut',
          contours: [
            {
              id: 'circle-r1',
              role: 'outer',
              nestingDepth: 0,
              closed: true,
              curves: [{ kind: 'circle', center: [10, 10], radius: 1.0 }],
            },
          ],
        },
      ],
    };
    const tightArcDxf = exportClickerDie(tightCircleDoc).dxf!.content;
    const bendParsed = parseDxfCutGeometry(tightArcDxf);
    expect(bendParsed.minBendRadiusMm).toBeCloseTo(1.0, 6);
    const bendWarn = verifyClickerDieArtifact({
      dxfText: tightArcDxf,
      nominalBoundsMm: { widthMm: 2.0, heightMm: 2.0 },
      machineProfileId: 'clicker-press-20t',
    });
    expect(bendWarn.report.overallStatus).toBe('WARN');
  });

  it('VM-PLT-01 passes clean HPGL & drag-knife simulation and FAILs on +4 plu (+0.10 mm) coordinate tamper', () => {
    const contour = rectContour('strap', 'outer', 10, 10, 80, 30);
    const doc: Export2DDocument = {
      name: 'plotter-strap',
      units: 'mm',
      precisionProfile: 'leather',
      bounds: { min: [10, 10], max: [90, 40] },
      layers: [{ name: 'KNIFE', operation: 'knife', contours: [contour] }],
    };
    const hpgl = exportToHpgl(doc);
    const clean = verifyKnifePlotterArtifact({
      hpglText: hpgl.content,
      targetContours: [contour],
      bladeOffsetMm: 0,
    });
    expect(clean.overallStatus).toBe('PASS');
    expect(clean.maxDimensionalErrorMm).toBeLessThanOrEqual(0.03);

    // Drag-knife compensated path simulation via simulateDragKnifeTip
    const comp = compensateDragKnifeContour(contour, { mode: 'drag', bladeOffsetMm: 0.5 });
    const compContour: Contour2D = {
      id: 'drag-knife-comp-stroke',
      role: 'outer',
      nestingDepth: 0,
      closed: false,
      curves: [{ kind: 'polyline', points: comp.spindlePoints, closed: false }],
    };
    const compDoc: Export2DDocument = {
      name: 'drag-knife-comp',
      units: 'mm',
      precisionProfile: 'leather',
      bounds: { min: [9, 9], max: [91, 41] },
      layers: [{ name: 'KNIFE', operation: 'knife', contours: [compContour] }],
    };
    const compHpgl = exportToHpgl(compDoc);
    const compRep = verifyKnifePlotterArtifact({
      hpglText: compHpgl.content,
      targetContours: [contour],
      bladeOffsetMm: 0.5,
    });
    expect(compRep.checks[0]?.id).toBe('VM-PLT-01');
    expect(compRep.overallStatus).toBe('PASS');
    expect(compRep.maxDimensionalErrorMm).toBeLessThanOrEqual(0.03);

    // TRAP VM-PLT-01: Perturb an HPGL PD coordinate by +4 plu (+0.10 mm) -> FAIL
    const tamperedHpgl = hpgl.content.replace(
      /PD(\d+),(\d+)/,
      (_m, x: string, y: string) => `PD${String(Number(x) + 4)},${y}`,
    );
    const trap = verifyKnifePlotterArtifact({
      hpglText: tamperedHpgl,
      targetContours: [contour],
      bladeOffsetMm: 0,
    });
    expect(trap.overallStatus).toBe('FAIL');
    expect(trap.maxDimensionalErrorMm).toBeGreaterThan(0.03);
  });

  it('VM-DRO-01 passes clean Bridgeport Series I DRO sheet (allowing metric threads) and FAILs on stray G01/M03 tokens', () => {
    const holes: readonly DroHoleInput[] = [
      { holeId: 'H1', worldPositionMm: [20, 15], diameterMm: 5.0, depthMm: 12, through: true, callout: 'Drill Ø5.0 mm + Tap M6x1.0' },
      { holeId: 'H2', worldPositionMm: [80, 45], diameterMm: 6.0, depthMm: 12, through: true, callout: 'Ream Ø6.000 H7' },
    ];
    const sheet = createManufacturingSetupSheet({
      documentTitle: 'Bridgeport Fixture Plate',
      partName: 'Plate-01',
      xcafBodyName: 'PlateBody',
      precisionProfileId: 'machining',
      machineMode: 'manual-knee-mill-dro',
      rawStock: { materialGrade: '6061-T6', stockForm: 'plate', widthMm: 150, depthMm: 100, heightMm: 12 },
      datum: { wcsCode: 'MANUAL-DRO-ZERO', originMm: [0, 0, 0], description: 'Bottom-left edge finder zero', xcafDatumFaceNames: ['DATUM_A'] },
      manualDro: { holes },
    });

    const clean = verifyManualDroArtifact({ setupSheet: sheet, nominalHoles: holes });
    expect(clean.overallStatus).toBe('PASS');
    expect(clean.maxDimensionalErrorMm).toBeLessThanOrEqual(1e-4);

    // TRAP VM-DRO-01a: Inject stray G01 X10.0 F200 into rendered Bridgeport DRO text -> FAIL
    const md = renderSetupSheetMarkdown(sheet);
    const gcodeTrap = verifyManualDroArtifact({
      setupSheet: sheet,
      nominalHoles: holes,
      renderedText: `${md}\nG01 X10.0 F200\n`,
    });
    expect(gcodeTrap.overallStatus).toBe('FAIL');
    expect(gcodeTrap.checks[0]?.measuredSummary).toContain('G01');

    // TRAP VM-DRO-01b: Inject stray M03 S1200 -> FAIL
    const mcodeTrap = verifyManualDroArtifact({
      setupSheet: sheet,
      nominalHoles: holes,
      renderedText: `${md}\nM03 S1200\n`,
    });
    expect(mcodeTrap.overallStatus).toBe('FAIL');
    expect(mcodeTrap.checks[0]?.measuredSummary).toContain('M03');

    // Hole coordinate drift > 1e-4 mm -> FAIL
    const driftedHoles: readonly DroHoleInput[] = [
      { ...holes[0]!, worldPositionMm: [20.01, 15] },
      holes[1]!,
    ];
    const driftTrap = verifyManualDroArtifact({ setupSheet: sheet, nominalHoles: driftedHoles });
    expect(driftTrap.overallStatus).toBe('FAIL');
  });

  it('VM-DST-01 passes clean Tajima .dst binary and FAILs on ternary bit-flip (+0.3 mm jump) and EOF truncation', () => {
    const stitchPts: readonly Vec2[] = [
      [0, 0],
      [3.85, 0],
      [7.7, 0],
      [11.55, 0],
      [15.4, 0],
      [15.4, 3.85],
      [15.4, 7.7],
    ];
    const dst = exportTajimaDst(
      [{ pointsMm: stitchPts, backTackStitches: 0 }],
      { label: 'BELT_STITCH', defaultBackTackStitches: 0 },
    );

    const clean = verifyTajimaDstArtifact({
      dstBytes: dst.bytes,
      nominalStitchPointsMm: stitchPts,
    });
    expect(clean.overallStatus).toBe('PASS');
    expect(clean.maxDimensionalErrorMm).toBeLessThanOrEqual(0.1);

    // TRAP VM-DST-01a: Flip ternary +9 units (+0.9 mm) bit in stitch record #2 -> FAIL
    const bitFlipped = new Uint8Array(dst.bytes);
    // Byte 0 bit 2 (0x04) adds +9 units (+0.9 mm) to X in Tajima balanced ternary
    bitFlipped[512 + 3] = (bitFlipped[512 + 3]! ^ 0x04) & 0xff;
    const flipTrap = verifyTajimaDstArtifact({
      dstBytes: bitFlipped,
      nominalStitchPointsMm: stitchPts,
    });
    expect(flipTrap.overallStatus).toBe('FAIL');
    expect(flipTrap.maxDimensionalErrorMm).toBeGreaterThan(0.1);

    // TRAP VM-DST-01b: Truncate mandatory 0x00 0x00 0xF3 EOF record -> FAIL
    const truncatedEof = dst.bytes.slice(0, dst.bytes.length - 3);
    const eofTrap = verifyTajimaDstArtifact({
      dstBytes: truncatedEof,
      nominalStitchPointsMm: stitchPts,
    });
    expect(eofTrap.overallStatus).toBe('FAIL');
    expect(eofTrap.checks[0]?.measuredSummary).toContain('eofOk=false');

    // Corrupted non-multiple-of-3 byte length -> caught cleanly as FAIL
    const badLenTrap = verifyTajimaDstArtifact({
      dstBytes: dst.bytes.slice(0, dst.bytes.length - 1),
      nominalStitchPointsMm: stitchPts,
    });
    expect(badLenTrap.overallStatus).toBe('FAIL');
  });
});
