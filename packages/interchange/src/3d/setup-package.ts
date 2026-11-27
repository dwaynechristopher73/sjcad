import {
  extractHoleDroMetadata,
  type BRepKernel,
  type HoleFeatureSpec,
  type ShapeId,
  type StepSchema,
} from '@sjcad/kernel';
import { exportToDxf } from '../2d/dxf-exporter.js';
import {
  generateMultiViewHlrDrawing,
  type MultiViewDrawingOptions,
  type MultiViewDrawingResult,
} from '../2d/hlr-projection.js';
import { exportToSvg } from '../2d/svg-exporter.js';
import type { CaxIfConsistencyReport } from './cax-if-postprocessor.js';
import {
  createManufacturingSetupSheet,
  renderSetupSheetMarkdown,
  serializeSetupSheetJson,
  type DroHoleInput,
  type ManufacturingSetupSheet,
  type ManufacturingSetupSheetInput,
} from './setup-sheet.js';
import { exportStepWithCaxIf } from './step-roundtrip.js';

/** Raw parametric Hole feature descriptor harvested automatically into Bridgeport DRO tables. */
export interface SetupPackageHoleFeatureInput {
  readonly holeId: string;
  readonly spec: HoleFeatureSpec;
  readonly resolvedDepthMm?: number | undefined;
}

/** Input contract for building a deterministic Tier-1 Machining / Bridgeport DRO Setup Package (`OR-04`, `MG-3`). */
export interface MachiningSetupPackageInput {
  readonly shapeId: ShapeId;
  readonly setupSheetInput: ManufacturingSetupSheetInput;
  /** Optional raw HoleFeatureSpec items auto-converted via `extractHoleDroMetadata()` into `manualDro.holes`. */
  readonly holeFeatures?: readonly SetupPackageHoleFeatureInput[] | undefined;
  /** STEP application protocol (default `'AP242'`). */
  readonly stepSchema?: StepSchema | undefined;
  /** Inject & verify CAx-IF GVP v4.6 geometric validation properties (default `true`). */
  readonly includeCaxIfGvp?: boolean | undefined;
  /** Generate aligned 1:1 orthographic HLR DXF & SVG drawings (default `true`). */
  readonly includeHlrDrawing?: boolean | undefined;
  /** Optional HLR multi-view layout overrides. */
  readonly hlrOptions?: Omit<MultiViewDrawingOptions, 'title' | 'precisionProfile'> | undefined;
}

/** Complete deterministic Tier-1 CNC / Bridgeport Series I DRO Setup Package (`OR-04`, `MG-3`, `K-08`). */
export interface MachiningSetupPackage {
  readonly stepFilename: string;
  readonly stepText: string;
  readonly caxIfConsistency: CaxIfConsistencyReport | null;
  readonly setupSheetJsonFilename: string;
  readonly setupSheetJson: string;
  readonly setupSheetMarkdownFilename: string;
  readonly setupSheetMarkdown: string;
  readonly setupSheet: ManufacturingSetupSheet;
  readonly hlrDxfFilename: string | null;
  readonly hlrDxf: string | null;
  readonly hlrSvgFilename: string | null;
  readonly hlrSvg: string | null;
  readonly hlrResult: MultiViewDrawingResult | null;
}

function toFilenameSlug(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug.length > 0 ? slug : 'part';
}

/**
 * Compose a complete, deterministic Tier-1 CNC / Bridgeport Series I DRO Setup Package (`OR-04`, `MG-3`):
 * 1. Auto-harvests `HoleFeatureSpec` items via `extractHoleDroMetadata()` into `manualDro.holes`.
 * 2. Validates and serializes the companion setup sheet (`JSON` + printable `Markdown`, zero CNC G/M-codes in DRO mode).
 * 3. Exports `AP242` STEP + CAx-IF GVP v4.6 (`<= 1e-6` self-consistency).
 * 4. Generates 1:1 mm analytic HLR multi-view `AC1015` DXF & SVG drawings (`D-01 <= 1e-4 mm`).
 * Leaks `0` kernel handles (`P-13 = 0`) and produces byte-identical output across repeated calls (`K-08`).
 */
export function buildMachiningSetupPackage(
  kernel: BRepKernel,
  input: MachiningSetupPackageInput,
): MachiningSetupPackage {
  const schema: StepSchema = input.stepSchema ?? 'AP242';
  const includeCaxIfGvp = input.includeCaxIfGvp ?? true;
  const includeHlrDrawing = input.includeHlrDrawing ?? true;

  // 1. Harvest raw HoleFeatureSpec items into DroHoleInput entries
  const harvestedHoles: DroHoleInput[] = (input.holeFeatures ?? []).map((hf) =>
    extractHoleDroMetadata(hf.spec, hf.holeId, hf.resolvedDepthMm),
  );
  const existingHoles = input.setupSheetInput.manualDro?.holes ?? [];
  const combinedHoles: readonly DroHoleInput[] = [...existingHoles, ...harvestedHoles];

  const effectiveManualDro =
    input.setupSheetInput.manualDro !== undefined || harvestedHoles.length > 0
      ? {
          machineClass: input.setupSheetInput.manualDro?.machineClass,
          datumOriginMm: input.setupSheetInput.manualDro?.datumOriginMm,
          datumDescription: input.setupSheetInput.manualDro?.datumDescription,
          rowBucketToleranceMm: input.setupSheetInput.manualDro?.rowBucketToleranceMm,
          groupingMode: input.setupSheetInput.manualDro?.groupingMode,
          holes: combinedHoles,
        }
      : undefined;

  const mergedSheetInput: ManufacturingSetupSheetInput = {
    ...input.setupSheetInput,
    ...(effectiveManualDro !== undefined ? { manualDro: effectiveManualDro } : {}),
  };

  // 2. Build & serialize companion setup sheet (enforces OR-04 zero-CNC-code validation upfront)
  const setupSheet = createManufacturingSetupSheet(mergedSheetInput);
  const setupSheetJson = serializeSetupSheetJson(setupSheet);
  const setupSheetMarkdown = renderSetupSheetMarkdown(setupSheet);

  // 3. Export STEP AP242 + optional CAx-IF GVP v4.6 validation properties
  let stepText: string;
  let caxIfConsistency: CaxIfConsistencyReport | null = null;
  if (includeCaxIfGvp) {
    const stepResult = exportStepWithCaxIf(kernel, input.shapeId, {
      schema,
      bodyName: setupSheet.xcafBodyName,
    });
    stepText = stepResult.stepText;
    caxIfConsistency = stepResult.consistency;
  } else {
    stepText = kernel.exportStep(input.shapeId, { schema });
  }

  // 4. Optional 1:1 mm analytic HLR multi-view DXF & SVG drawing
  const slug = toFilenameSlug(setupSheet.partName);
  let hlrResult: MultiViewDrawingResult | null = null;
  let hlrDxfFilename: string | null = null;
  let hlrDxf: string | null = null;
  let hlrSvgFilename: string | null = null;
  let hlrSvg: string | null = null;

  if (includeHlrDrawing) {
    hlrResult = generateMultiViewHlrDrawing(kernel, input.shapeId, {
      title: setupSheet.partName,
      precisionProfile: setupSheet.precisionProfileId,
      ...input.hlrOptions,
    });
    const dxfOut = exportToDxf(hlrResult.document, {
      version: 'AC1015',
      splineMode: 'native',
      outputUnits: 'mm',
    });
    const svgOut = exportToSvg(hlrResult.document);
    hlrDxfFilename = `${slug}-drawing.dxf`;
    hlrDxf = dxfOut.content;
    hlrSvgFilename = `${slug}-drawing.svg`;
    hlrSvg = svgOut.content;
  }

  return {
    stepFilename: `${slug}.step`,
    stepText,
    caxIfConsistency,
    setupSheetJsonFilename: `${slug}-setup-sheet.json`,
    setupSheetJson,
    setupSheetMarkdownFilename: `${slug}-setup-sheet.md`,
    setupSheetMarkdown,
    setupSheet,
    hlrDxfFilename,
    hlrDxf,
    hlrSvgFilename,
    hlrSvg,
    hlrResult,
  };
}
