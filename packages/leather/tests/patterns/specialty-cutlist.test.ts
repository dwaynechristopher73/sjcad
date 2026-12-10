import { createHash } from 'node:crypto';
import { exportClickerDie, exportToDxf, exportToSvg, signedPolygonArea } from '@sjcad/interchange';
import { describe, expect, it } from 'vitest';
import type { LeatherLayerStackV2 } from '../../src/patterns/multi-layer-physics.js';
import {
  LeatherPatternError,
  leatherPatternToExport2DDocument,
} from '../../src/patterns/pattern-schema.js';
import {
  buildDefaultSpecialtyStack,
  buildSpecialtyLeatherConstruction,
  type SpecialtyLeatherConstructionMode,
} from '../../src/patterns/specialty-construction.js';
import {
  buildSpecialtyCutListReport,
  computePatternCuttingRuleMm,
  computePolygonPerimeterMm,
  convertSpecialtyLengthFromMm,
  convertSpecialtyLengthToMm,
  evaluateMultiPlyClickerTonnage,
  MM2_PER_SQ_FT,
} from '../../src/patterns/specialty-cutlist.js';

const sha256 = (text: string): string => createHash('sha256').update(text, 'utf8').digest('hex');

function makeToxicStack(label: string, id = 'toxic-ply', explicitLaserSafe?: boolean): LeatherLayerStackV2 {
  return {
    id: `stack-${id}`,
    name: `Stack with ${label}`,
    grainOrientation: '0/0',
    attachmentMode: 'full-glue',
    plies: [
      { id: 'face-veg', label: 'W&C Veg-Tan Face', role: 'face', thicknessMm: 1.4, elasticModulusMpa: 60, isSplit: true, laserCutSafe: true },
      { id, label, role: 'liner', thicknessMm: 1.2, elasticModulusMpa: 25, isSplit: true, ...(explicitLaserSafe !== undefined ? { laserCutSafe: explicitLaserSafe } : {}) },
    ],
  };
}

function parseSvgSizeMm(svg: string): { readonly widthMm: number; readonly heightMm: number; readonly vbW: number; readonly vbH: number } {
  const wMatch = /width="([0-9.]+)mm"/.exec(svg);
  const hMatch = /height="([0-9.]+)mm"/.exec(svg);
  const vbMatch = /viewBox="0 0 ([0-9.]+) ([0-9.]+)"/.exec(svg);
  expect(wMatch).not.toBeNull();
  expect(hMatch).not.toBeNull();
  expect(vbMatch).not.toBeNull();
  return {
    widthMm: Number(wMatch![1]),
    heightMm: Number(hMatch![1]),
    vbW: Number(vbMatch![1]),
    vbH: Number(vbMatch![2]),
  };
}

function countDuplicateSvgCutPathSegments(svg: string): number {
  const cutGroupMatch = /<g id="layer-cut"[\s\S]*?<\/g>/.exec(svg);
  if (cutGroupMatch === null) return 0;
  const pathRe = /d="([^"]+)"/g;
  const seen = new Set<string>();
  let duplicates = 0;
  let m: RegExpExecArray | null;
  while ((m = pathRe.exec(cutGroupMatch[0])) !== null) {
    const tokens = m[1]!.match(/[MLZ]|-?\d+(?:\.\d+)?/g) ?? [];
    const pts: (readonly [number, number])[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i]!;
      if (t === 'M' || t === 'L') {
        pts.push([Number(tokens[i + 1]), Number(tokens[i + 2])]);
        i += 2;
      }
    }
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]!;
      const b = pts[(i + 1) % pts.length]!;
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) <= 1e-6) continue;
      const p1 = `${a[0].toFixed(3)},${a[1].toFixed(3)}`;
      const p2 = `${b[0].toFixed(3)},${b[1].toFixed(3)}`;
      const key = p1 < p2 ? `${p1}|${p2}` : `${p2}|${p1}`;
      if (seen.has(key)) duplicates += 1;
      else seen.add(key);
    }
  }
  return duplicates;
}

describe('specialty-cutlist (EQ-LEATH-013 — Cut-List, 20T/40T Tonnage, Trap L1/L4 & 1:1 SVG/DXF)', () => {
  it('computes exact polygon perimeter, cutting-rule length, net area after hole/slit cutouts & batch scaling', () => {
    expect(computePolygonPerimeterMm([])).toBe(0);
    expect(computePolygonPerimeterMm([[0, 0]])).toBe(0);
    expect(computePolygonPerimeterMm([[0, 0], [100, 0], [100, 40], [0, 40]])).toBeCloseTo(280, 12);

    const braid = buildSpecialtyLeatherConstruction({
      mode: 'mystery-braid-strap',
      primaryLengthMm: 300,
      finishedWidthMm: 30,
      mysteryBraid: { strandCount: 3, solidEndMm: 30, temper: 'veg-tan', reliefHoleDiameterMm: 1.5 },
    });
    const pat = braid.patterns[0]!;
    const grossArea = 384 * 30;
    const holesArea = pat.cutHoles.reduce((s, h) => s + Math.abs(signedPolygonArea(h)), 0);
    const slitsArea = pat.hardwareMarkers.reduce((s, hw) => s + hw.cutContours!.reduce((a, r) => a + Math.abs(signedPolygonArea(r)), 0), 0);
    const expectedNetArea = grossArea - holesArea - slitsArea;
    const expectedOuter = 2 * (384 + 30);
    const actualRule = computePatternCuttingRuleMm(pat);
    expect(actualRule).toBeGreaterThan(expectedOuter);

    const report1 = buildSpecialtyCutListReport(braid, { cutProcess: 'clicker-die', batchQuantity: 1 });
    const report5 = buildSpecialtyCutListReport(braid, { cutProcess: 'clicker-die', batchQuantity: 5 });

    expect(report1.plyRows[0]!.areaMm2).toBeCloseTo(expectedNetArea, 9);
    expect(report1.plyRows[0]!.areaMm2).toBeLessThan(grossArea);
    expect(report1.plyRows[0]!.areaSqFt).toBeCloseTo(expectedNetArea / MM2_PER_SQ_FT, 12);
    expect(report1.plyRows[0]!.cuttingRuleLengthMm).toBeCloseTo(actualRule, 9);
    expect(report1.plyRows[0]!.cuttingRuleLengthIn).toBeCloseTo(actualRule / 25.4, 9);
    expect(report1.plyRows[0]!.role).toBe('braid-blank');
    expect(report1.plyRows[0]!.label).toBe(pat.name);
    expect(report1.plyRows[0]!.lengthMm).toBeCloseTo(384, 9);
    expect(report1.plyRows[0]!.widthMm).toBeCloseTo(30, 9);
    expect(Math.abs(report1.totalCuttingRuleMm - actualRule)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(report1.totalCuttingRuleIn - actualRule / 25.4)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(report1.totalAreaSqFt - report1.totalAreaMm2 / MM2_PER_SQ_FT)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(report5.totalAreaMm2 - 5 * report1.totalAreaMm2)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(report5.totalCuttingRuleMm - report1.totalCuttingRuleMm)).toBeLessThanOrEqual(1e-9);
    expect(report1.estimatedThreadLengthMm).toBe(0);
    expect(report1.recommendedCobraNeedleNm).toBeGreaterThanOrEqual(110);

    // Stitched batch scaling verifies totalStitchHoles & thread BOM scale cleanly with batchQuantity
    const bombe = buildSpecialtyLeatherConstruction({ mode: 'bombe-strap', primaryLengthMm: 120, finishedWidthMm: 20 });
    const b1 = buildSpecialtyCutListReport(bombe, { cutProcess: 'clicker-die', batchQuantity: 1 });
    const b4 = buildSpecialtyCutListReport(bombe, { cutProcess: 'clicker-die', batchQuantity: 4 });
    expect(b1.totalStitchHoles).toBeGreaterThan(40);
    expect(b4.totalStitchHoles).toBe(4 * b1.totalStitchHoles);
    expect(b4.estimatedThreadLengthMm).toBeCloseTo(4 * b1.estimatedThreadLengthMm, 6);
    // Unknown threadId gracefully falls back to ae-poly-138
    const bFallbackThread = buildSpecialtyCutListReport(bombe, { cutProcess: 'clicker-die', threadId: 'unknown-thread-id' });
    expect(bFallbackThread.estimatedThreadLengthMm).toBeCloseTo(b1.estimatedThreadLengthMm, 9);
  });

  it('Trap L1 (DFM-L04): hard-blocks CO2 laser across ALL 7 toxic/non-laserable families with exact fallbacks & Markdown audit', () => {
    const cases: readonly { readonly name: string; readonly label: string; readonly expectedFallback: string; readonly explicitFalse?: boolean }[] = [
      { name: 'FKM fluoroelastomer', label: 'FKM Fluoroelastomer Backing', expectedFallback: 'clicker-die-hardened' },
      { name: 'PVC/Kydex', label: 'Kydex PVC Stiffener', expectedFallback: 'clicker-die-hardened' },
      { name: 'chrome-tan', label: 'Chrome-Tan Calf Liner', expectedFallback: 'clicker-die-hardened' },
      { name: 'Poron/polyurethane/neoprene', label: 'Neoprene Polyurethane Core', expectedFallback: 'clicker-die-hardened' },
      { name: 'G10/FR4 rigid core', label: 'G10 FR4 Rigid Core', expectedFallback: 'clicker-die-hardened' },
      { name: 'Cryptalloy/Shieldex Faraday foil', label: 'Cryptalloy Faraday Foil', expectedFallback: 'clicker-die-hardened' },
      { name: 'Dyneema UHMWPE', label: 'Dyneema UHMWPE Anti-Cut Liner', expectedFallback: 'knife-shear' },
      { name: 'Kevlar aramid', label: 'Kevlar Aramid Backer', expectedFallback: 'knife-shear' },
      { name: '316L stainless wire', label: '316L Stainless Wire Trim', expectedFallback: 'wire-cut' },
      { name: 'explicit laserCutSafe=false', label: 'Proprietary Coated Liner', expectedFallback: 'clicker-die-hardened', explicitFalse: true },
    ];

    for (const tc of cases) {
      const built = buildSpecialtyLeatherConstruction({
        mode: 'curved-mandrel-strap',
        primaryLengthMm: 130,
        finishedWidthMm: 22,
        stack: makeToxicStack(tc.label, 'toxic-ply', tc.explicitFalse ? false : undefined),
      });
      const laserRep = buildSpecialtyCutListReport(built, { cutProcess: 'co2-laser' });
      expect(laserRep.co2LaserBlocked, tc.name).toBe(true);
      expect(laserRep.co2LaserBlockedPlies.length, tc.name).toBeGreaterThan(0);
      expect(laserRep.safeCuttingFallback, tc.name).toBe(tc.expectedFallback);
      expect(laserRep.blockingErrors[0], tc.name).toContain('DFM-L04 / UNSAFE_LASER_MATERIAL');
      expect(laserRep.blockingErrors[0], tc.name).toContain(tc.expectedFallback);
      expect(laserRep.cutListMarkdown).toContain(`BLOCKED (fallback: ${tc.expectedFallback})`);
      expect(laserRep.cutListMarkdown).toContain('## Blocking Safety Errors\n- DFM-L04');

      const dieRep = buildSpecialtyCutListReport(built, { cutProcess: 'clicker-die' });
      expect(dieRep.co2LaserBlocked).toBe(false);
      expect(dieRep.safeCuttingFallback).toBeNull();
      expect(dieRep.plyRows[1]!.laserSafe).toBe(false);
      expect(dieRep.cutListMarkdown).toContain('CO2 Laser Interlock: `CLEAR`');
      expect(dieRep.cutListMarkdown).not.toContain('## Blocking Safety Errors');
    }

    // ePTFE / Gore-Tex waterproof membrane drop-in liner -> blocked under co2-laser
    const wpBuilt = buildSpecialtyLeatherConstruction({
      mode: 'drop-in-bag-liner',
      primaryLengthMm: 240,
      finishedWidthMm: 180,
      waterproofMembrane: { enabled: true, materialName: 'ePTFE Gore-Tex', seamTapeAllowanceMm: 20, stitchBelowWaterline: false },
    });
    const wpLaser = buildSpecialtyCutListReport(wpBuilt, { cutProcess: 'co2-laser' });
    expect(wpLaser.co2LaserBlocked).toBe(true);
    expect(wpLaser.safeCuttingFallback).toBe('clicker-die-hardened');

    // 316L metallic lace attached to safe veg-tan stack -> blocked under co2-laser with 'wire-cut'
    const wireBuilt = buildSpecialtyLeatherConstruction({
      mode: 'bombe-strap',
      primaryLengthMm: 120,
      finishedWidthMm: 20,
      metallicLace: { material: '316L-stainless-wire', wireDiameterMm: 0.8, minBendRadiusMm: 3.0 },
    });
    const wireLaser = buildSpecialtyCutListReport(wireBuilt, { cutProcess: 'co2-laser' });
    expect(wireLaser.co2LaserBlocked).toBe(true);
    expect(wireLaser.safeCuttingFallback).toBe('wire-cut');
    expect(wireLaser.co2LaserBlockedPlies).toContain('metallic-lace:316L-stainless-wire');

    // Default quilted-panel (Poron XRD polyurethane foam core) MUST hard-block CO2 laser (Trap L1)
    const defaultQuilt = buildSpecialtyLeatherConstruction({
      mode: 'quilted-panel',
      primaryLengthMm: 200,
      finishedWidthMm: 150,
    });
    const quiltLaser = buildSpecialtyCutListReport(defaultQuilt, { cutProcess: 'co2-laser' });
    expect(quiltLaser.co2LaserBlocked).toBe(true);
    expect(quiltLaser.co2LaserBlockedPlies).toEqual(['specialty-quilted-panel-foam-core']);
    expect(quiltLaser.safeCuttingFallback).toBe('clicker-die-hardened');
    expect(quiltLaser.blockingErrors.some((e) => e.includes('DFM-L04'))).toBe(true);

    // Clean veg-tan stack under co2-laser -> CLEAR & complete Markdown sheet assertions
    const cleanBuilt = buildSpecialtyLeatherConstruction({
      mode: 'bombe-strap',
      primaryLengthMm: 120,
      finishedWidthMm: 20,
      stack: buildDefaultSpecialtyStack('bombe-strap'),
    });
    const cleanLaser = buildSpecialtyCutListReport(cleanBuilt, { cutProcess: 'co2-laser', tonnageFactorTonsPerInch: 0.45 });
    expect(cleanLaser.co2LaserBlocked).toBe(false);
    expect(cleanLaser.co2LaserBlockedPlies).toHaveLength(0);
    expect(cleanLaser.safeCuttingFallback).toBeNull();
    expect(cleanLaser.blockingErrors).toHaveLength(0);
    expect(cleanLaser.estimatedThreadLengthMm).toBeGreaterThan(0);

    const mdLines = cleanLaser.cutListMarkdown.split('\n');
    expect(mdLines[0]).toBe('# Specialty Leather Cut-List — Bombe Crown Strap (trapezoidal)');
    expect(mdLines[1]).toBe('');
    expect(mdLines[2]).toBe('- Mode: `bombe-strap` | Cut Process: `co2-laser` | Batch: `1` | Unit: `mm`');
    expect(mdLines[3]).toContain('- Stack: `4.400 mm` (k_eff =');
    expect(mdLines[4]).toContain(`- Cobra Class 4: System 794 Nm \`${String(cleanLaser.recommendedCobraNeedleNm)}\` | Thread BOM: \`${(cleanLaser.estimatedThreadLengthMm / 1000).toFixed(3)} m\``);
    expect(mdLines[5]).toContain(`| Tonnage: \`fits-20t\` (${cleanLaser.requiredTonnageTons!.toFixed(2)} tons)`);
    expect(mdLines[6]).toBe(`- Recommended Press: ${cleanLaser.recommendedPress}`);
    expect(mdLines[7]).toBe('- CO2 Laser Interlock: `CLEAR`');
    expect(mdLines[9]).toBe('| Ply ID | Role | Length | Width | Area (mm^2) | Rule Length | Holes | Laser Safe |');
    expect(mdLines[10]).toBe('| :--- | :--- | ---: | ---: | ---: | ---: | ---: | :---: |');
    expect(mdLines[11]).toContain('| specialty-bombe-strap-face | face | 120.000 mm |');
    expect(mdLines[11]).toContain('| YES |');
    expect(cleanLaser.cutListMarkdown).toContain(`- Total Area (Batch 1): \`${cleanLaser.totalAreaMm2.toFixed(2)} mm^2\` (\`${cleanLaser.totalAreaSqFt.toFixed(4)} ft^2\`)`);
    expect(cleanLaser.cutListMarkdown).toContain(`- Total Stitch Holes (Batch 1): \`${String(cleanLaser.totalStitchHoles)}\``);
    expect(cleanLaser.cutListMarkdown).not.toContain('## Blocking Safety Errors');
  });

  it('Trap L4: Zero-Fabrication clicker tonnage (unknown_factor when omitted/null) & exact 0/20T/40T boundaries', () => {
    const zeroRule = evaluateMultiPlyClickerTonnage(0);
    expect(zeroRule.totalRuleLengthIn).toBe(0);
    expect(zeroRule.tonnageStatus).toBe('unknown_factor');
    expect(zeroRule.requiredTonnageTons).toBeNull();
    expect(zeroRule.recommendedPress).toContain('Unverified');

    const omitted = evaluateMultiPlyClickerTonnage(254);
    expect(omitted.tonnageStatus).toBe('unknown_factor');
    expect(omitted.requiredTonnageTons).toBeNull();
    expect(Math.abs(omitted.totalRuleLengthIn - 10)).toBeLessThanOrEqual(1e-12);

    const explicitNull = evaluateMultiPlyClickerTonnage(254, null);
    expect(explicitNull.tonnageStatus).toBe('unknown_factor');
    expect(explicitNull.requiredTonnageTons).toBeNull();

    // Exact 20.0 T boundary -> fits-20t
    const at20 = evaluateMultiPlyClickerTonnage(25.4 * 40, 0.5);
    expect(at20.tonnageStatus).toBe('fits-20t');
    expect(Math.abs(at20.requiredTonnageTons! - 20.0)).toBeLessThanOrEqual(1e-9);
    expect(at20.recommendedPress).toContain('20-Ton');

    // Just over 20.0 T -> fits-40t-only
    const at25 = evaluateMultiPlyClickerTonnage(25.4 * 50, 0.5);
    expect(at25.tonnageStatus).toBe('fits-40t-only');
    expect(Math.abs(at25.requiredTonnageTons! - 25.0)).toBeLessThanOrEqual(1e-9);
    expect(at25.recommendedPress).toContain('40-Ton');

    // Exact 40.0 T boundary -> fits-40t-only
    const at40 = evaluateMultiPlyClickerTonnage(25.4 * 80, 0.5);
    expect(at40.tonnageStatus).toBe('fits-40t-only');
    expect(Math.abs(at40.requiredTonnageTons! - 40.0)).toBeLessThanOrEqual(1e-9);

    // 45.0 T -> exceeds-40t
    const at45 = evaluateMultiPlyClickerTonnage(25.4 * 90, 0.5);
    expect(at45.tonnageStatus).toBe('exceeds-40t');
    expect(Math.abs(at45.requiredTonnageTons! - 45.0)).toBeLessThanOrEqual(1e-9);
    expect(at45.recommendedPress).toContain('Multi-Hit');
  });

  it('Trap L4 & L2: proves <= 1e-4 mm 1:1 true-scale LightBurn SVG, 0 duplicate cut vectors, Faraday shadow SVG & zero-kerf closed clicker-die DXF across all 5 modes', () => {
    const modes: readonly SpecialtyLeatherConstructionMode[] = [
      'bombe-strap',
      'curved-mandrel-strap',
      'drop-in-bag-liner',
      'quilted-panel',
      'mystery-braid-strap',
    ];

    for (const mode of modes) {
      const built = buildSpecialtyLeatherConstruction({
        mode,
        primaryLengthMm: mode === 'mystery-braid-strap' ? 300 : 200,
        finishedWidthMm: mode === 'mystery-braid-strap' ? 30 : 120,
      });
      const cutList = buildSpecialtyCutListReport(built, {
        cutProcess: 'clicker-die',
        tonnageFactorTonsPerInch: 0.45,
      });

      let summedDieRuleMm = 0;
      for (const pat of built.patterns) {
        const doc = leatherPatternToExport2DDocument([pat], { name: pat.id });
        const svgRes = exportToSvg(doc, { marginMm: 5, palette: 'lightburn-default' });
        const svgDims = parseSvgSizeMm(svgRes.content);
        const expectedW = doc.bounds.max[0] - doc.bounds.min[0] + 10;
        const expectedH = doc.bounds.max[1] - doc.bounds.min[1] + 10;
        expect(Math.abs(svgDims.widthMm - expectedW)).toBeLessThanOrEqual(1e-4);
        expect(Math.abs(svgDims.heightMm - expectedH)).toBeLessThanOrEqual(1e-4);
        expect(Math.abs(svgDims.vbW - expectedW)).toBeLessThanOrEqual(1e-4);
        expect(Math.abs(svgDims.vbH - expectedH)).toBeLessThanOrEqual(1e-4);
        expect(countDuplicateSvgCutPathSegments(svgRes.content)).toBe(0);

        const dieRes = exportClickerDie(doc, {
          dxfVersion: 'AC1015',
          tonnageFactorTonsPerInch: 0.45,
        });
        expect(dieRes.ok, `${mode}:${pat.id}`).toBe(true);
        expect(dieRes.report.kerfEnforcedMm).toBe(0);
        expect(dieRes.report.openContourIds).toHaveLength(0);
        expect(dieRes.dxf!.content).toContain('$INSUNITS\n70\n4');
        summedDieRuleMm += dieRes.report.totalRuleLengthMm;
      }

      expect(Math.abs(summedDieRuleMm - cutList.totalCuttingRuleMm)).toBeLessThanOrEqual(1e-4);
      expect(Math.abs(cutList.requiredTonnageTons! - (cutList.totalCuttingRuleMm / 25.4) * 0.45)).toBeLessThanOrEqual(1e-9);
    }

    const rfidBuilt = buildSpecialtyLeatherConstruction({
      mode: 'quilted-panel',
      primaryLengthMm: 220,
      finishedWidthMm: 100,
      rfidShielding: { enabled: true, shieldMarginMm: 9.0, continuousAcrossSpine: true },
    });
    const shieldPat = rfidBuilt.patterns.find((p) => p.id.endsWith('-rfid-shield'))!;
    const shieldDoc = leatherPatternToExport2DDocument([shieldPat]);
    const shieldSvg = exportToSvg(shieldDoc, { marginMm: 0 });
    const shieldDims = parseSvgSizeMm(shieldSvg.content);
    expect(Math.abs(shieldDims.widthMm - 103.6)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(shieldDims.heightMm - 71.98)).toBeLessThanOrEqual(1e-4);
    const shieldDxf = exportToDxf(shieldDoc, { version: 'AC1015', outputUnits: 'mm' });
    expect(shieldDxf.content).toContain('$INSUNITS\n70\n4');

    // Full 360-deg curved-mandrel jig emits closed annulus (0 duplicate SVG cut segments, ok clicker-die DXF)
    const full360 = buildSpecialtyLeatherConstruction({
      mode: 'curved-mandrel-strap',
      primaryLengthMm: 220,
      finishedWidthMm: 22,
      curvedMandrel: { innerMandrelRadiusMm: 30, bendAngleDeg: 360 },
    });
    const jig360 = full360.patterns[2]!;
    expect(jig360.cutHoles).toHaveLength(1);
    const jigDoc = leatherPatternToExport2DDocument([jig360], { name: jig360.id });
    const jigSvg = exportToSvg(jigDoc, { marginMm: 5 });
    expect(countDuplicateSvgCutPathSegments(jigSvg.content)).toBe(0);
    const jigDie = exportClickerDie(jigDoc, { dxfVersion: 'AC1015', tonnageFactorTonsPerInch: 0.45 });
    expect(jigDie.ok).toBe(true);
    expect(jigDie.report.openContourIds).toHaveLength(0);
    expect(jigDie.report.closedContourCount).toBe(2);
  });

  it('proves 0.000 um mm/in/um parity, propagates construction blocking errors & K-08 3x SHA-256 determinism', () => {
    const sampleMm = 127.385;
    expect(convertSpecialtyLengthFromMm(sampleMm, 'mm')).toBe(sampleMm);
    expect(convertSpecialtyLengthFromMm(sampleMm, 'in')).toBeCloseTo(sampleMm / 25.4, 12);
    expect(convertSpecialtyLengthFromMm(sampleMm, 'um')).toBeCloseTo(sampleMm * 1000, 12);
    for (const unit of ['mm', 'in', 'um'] as const) {
      const converted = convertSpecialtyLengthFromMm(sampleMm, unit);
      const backMm = convertSpecialtyLengthToMm(converted, unit);
      expect(Math.abs(backMm - sampleMm) * 1000).toBeLessThanOrEqual(1e-9);
    }

    const built = buildSpecialtyLeatherConstruction({
      mode: 'drop-in-bag-liner',
      primaryLengthMm: 240,
      finishedWidthMm: 180,
      waterproofMembrane: { enabled: true, materialName: 'TPU', seamTapeAllowanceMm: 20, stitchBelowWaterline: true },
    });
    const repMm = buildSpecialtyCutListReport(built, { cutProcess: 'clicker-die', displayUnit: 'mm', tonnageFactorTonsPerInch: 0.45 });
    const repIn = buildSpecialtyCutListReport(built, { cutProcess: 'clicker-die', displayUnit: 'in', tonnageFactorTonsPerInch: 0.45 });
    const repUm = buildSpecialtyCutListReport(built, { cutProcess: 'clicker-die', displayUnit: 'um', tonnageFactorTonsPerInch: 0.45 });

    expect(repMm.blockingErrors.some((e) => e.includes('DFM-WATERPROOF-STITCH-LEAK'))).toBe(true);
    expect(repMm.cutListMarkdown).toContain('## Blocking Safety Errors\n- DFM-WATERPROOF-STITCH-LEAK');
    expect(repIn.cutListMarkdown).toContain(`${(240 / 25.4).toFixed(6)} in`);
    expect(repUm.cutListMarkdown).toContain(`${(240 * 1000).toFixed(1)} um`);
    for (const md of [repMm.cutListMarkdown, repIn.cutListMarkdown, repUm.cutListMarkdown]) {
      expect(md).not.toContain('\r');
      expect(md).not.toMatch(/202\d-\d\d-\d\d|T\d\d:\d\d/);
    }

    const hashes: string[] = [];
    for (let run = 0; run < 3; run++) {
      const r = buildSpecialtyLeatherConstruction({ mode: 'bombe-strap', primaryLengthMm: 120, finishedWidthMm: 20 });
      const cl = buildSpecialtyCutListReport(r, { cutProcess: 'clicker-die', tonnageFactorTonsPerInch: 0.45 });
      const doc = leatherPatternToExport2DDocument([r.patterns[0]!]);
      const svg = exportToSvg(doc);
      const die = exportClickerDie(doc, { dxfVersion: 'AC1015', tonnageFactorTonsPerInch: 0.45 });
      hashes.push(sha256(`${cl.cutListMarkdown}::${svg.content}::${die.dxf!.content}`));
    }
    expect(hashes[0]).toBe(hashes[1]);
    expect(hashes[1]).toBe(hashes[2]);
  });

  it('throws LeatherPatternError(INVALID_TEMPLATE_PARAMS) with messages on invalid cut-list & unit inputs', () => {
    const expectInvalid = (fn: () => unknown): void => {
      try {
        fn();
        expect.unreachable('Expected LeatherPatternError');
      } catch (err) {
        expect(err).toBeInstanceOf(LeatherPatternError);
        expect((err as LeatherPatternError).code).toBe('INVALID_TEMPLATE_PARAMS');
        expect((err as LeatherPatternError).message.length).toBeGreaterThan(5);
      }
    };

    const built = buildSpecialtyLeatherConstruction({ mode: 'bombe-strap', primaryLengthMm: 120, finishedWidthMm: 20 });
    expectInvalid(() => computePolygonPerimeterMm([[Number.NaN, 0], [1, 1]]));
    expectInvalid(() => computePolygonPerimeterMm([[0, Number.NaN], [1, 1]]));
    expectInvalid(() => computePolygonPerimeterMm([[0, 0], [Number.NaN, 1]]));
    expectInvalid(() => computePolygonPerimeterMm([[0, 0], [1, Number.NaN]]));
    expectInvalid(() => evaluateMultiPlyClickerTonnage(-1));
    expectInvalid(() => evaluateMultiPlyClickerTonnage(Number.NaN));
    expectInvalid(() => evaluateMultiPlyClickerTonnage(100, 0));
    expectInvalid(() => evaluateMultiPlyClickerTonnage(100, -0.5));
    expectInvalid(() => evaluateMultiPlyClickerTonnage(100, Number.POSITIVE_INFINITY));
    expectInvalid(() => buildSpecialtyCutListReport(built, { cutProcess: 'clicker-die', batchQuantity: 0 }));
    expectInvalid(() => buildSpecialtyCutListReport(built, { cutProcess: 'clicker-die', batchQuantity: 1.5 }));
    expectInvalid(() => convertSpecialtyLengthFromMm(Number.NaN, 'mm'));
    expectInvalid(() => convertSpecialtyLengthToMm(Number.POSITIVE_INFINITY, 'in'));
  });
});
