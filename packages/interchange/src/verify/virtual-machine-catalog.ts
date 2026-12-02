/**
 * Virtual Machine Catalog Lookup, Hydration & `ShopCalibrationProfileV1` Overlay
 * (`OR-15`, `ADR 025` §3, `R16` §3.4).
 *
 * Pure headless TypeScript — zero DOM, `node:fs`, or `fetch` imports.
 */

import type {
  ShopCalibrationOverlayInput,
  VirtualMachineCatalogV1,
  VirtualMachineClass,
  VirtualMachinePresetV1,
} from './offline-verifier-types.js';
import { VIRTUAL_MACHINE_PRESETS_DATA } from './virtual-machine-catalog-data.js';

let hydratedCatalogPresets: readonly VirtualMachinePresetV1[] | null = null;

function activePresetList(): readonly VirtualMachinePresetV1[] {
  return hydratedCatalogPresets ?? VIRTUAL_MACHINE_PRESETS_DATA;
}

/** Validate a single `VirtualMachinePresetV1` entry during external JSON hydration. */
function assertValidPreset(preset: VirtualMachinePresetV1): void {
  if (typeof preset.id !== 'string' || preset.id.trim().length === 0) {
    throw new RangeError('VirtualMachinePresetV1.id must be a non-empty string.');
  }
  if (typeof preset.displayName !== 'string' || preset.displayName.trim().length === 0) {
    throw new RangeError(`Preset "${preset.id}" displayName must be a non-empty string.`);
  }
  const [ex, ey, ez] = preset.envelopeMm;
  if (
    !Number.isFinite(ex) ||
    !Number.isFinite(ey) ||
    !Number.isFinite(ez) ||
    ex < 0 ||
    ey < 0 ||
    ez < 0
  ) {
    throw new RangeError(`Preset "${preset.id}" envelopeMm must contain non-negative finite numbers.`);
  }
}

/**
 * Hydrate the in-memory virtual machine catalog from `/knowledge/virtual-machines-v1.json`.
 * Replaces the active preset list atomically after validation.
 */
export function hydrateVirtualMachineCatalog(
  catalog: VirtualMachineCatalogV1 | readonly VirtualMachinePresetV1[],
): readonly VirtualMachinePresetV1[] {
  const list = Array.isArray(catalog) ? catalog : (catalog as VirtualMachineCatalogV1).presets;
  if (!Array.isArray(list) || list.length === 0) {
    throw new RangeError('Virtual machine catalog must contain at least one preset.');
  }
  const seen = new Set<string>();
  const normalized: VirtualMachinePresetV1[] = [];
  for (const preset of list) {
    assertValidPreset(preset);
    if (seen.has(preset.id)) {
      throw new RangeError(`Duplicate virtual machine preset id "${preset.id}".`);
    }
    seen.add(preset.id);
    normalized.push(preset);
  }
  hydratedCatalogPresets = Object.freeze(normalized);
  return hydratedCatalogPresets;
}

/** Reset any runtime hydration override back to the module-level catalog data leaf. */
export function resetVirtualMachineCatalog(): void {
  hydratedCatalogPresets = null;
}

/** List all virtual machine presets, optionally filtered by `machineClass`. */
export function listVirtualMachinePresets(
  machineClass?: VirtualMachineClass,
): readonly VirtualMachinePresetV1[] {
  const all = activePresetList();
  if (machineClass === undefined) {
    return all;
  }
  return all.filter((p) => p.machineClass === machineClass);
}

/** Retrieve a single virtual machine preset by exact ID (`undefined` if not found). */
export function getVirtualMachinePreset(id: string): VirtualMachinePresetV1 | undefined {
  return activePresetList().find((p) => p.id === id);
}

/** Retrieve a single virtual machine preset by exact ID, throwing `RangeError` if unknown. */
export function requireVirtualMachinePreset(id: string): VirtualMachinePresetV1 {
  const preset = getVirtualMachinePreset(id);
  if (preset === undefined) {
    throw new RangeError(`Unknown virtual machine preset "${id}".`);
  }
  return preset;
}

/**
 * Merge optional owner-calibrated `ShopCalibrationProfileV1` overrides onto a virtual
 * machine preset without mutating the base preset. Sets `sourceTag: 'owner-calibrated'`
 * whenever at least one calibrated machine parameter is applied.
 */
export function mergeCalibrationIntoPreset(
  preset: VirtualMachinePresetV1,
  calibration?: ShopCalibrationOverlayInput | null,
): VirtualMachinePresetV1 {
  if (calibration === undefined || calibration === null) {
    return preset;
  }

  let [ex, ey, ez] = preset.envelopeMm;
  let sourceTag: 'reference-default' | 'owner-calibrated' = preset.sourceTag;
  let displayName = preset.displayName;
  let defaultKerfMm = preset.defaultKerfMm;
  let xyResolutionMm = preset.xyResolutionMm;
  let maxSpindleRpm = preset.maxSpindleRpm;
  let maxFeedMmPerMin = preset.maxFeedMmPerMin;
  let defaultDialect = preset.defaultDialect;
  let pressCapacityTons = preset.pressCapacityTons;

  if (preset.machineClass === 'laser-engraver' && calibration.laser !== undefined) {
    const l = calibration.laser;
    if (l.bedWidthMm !== undefined && Number.isFinite(l.bedWidthMm) && l.bedWidthMm > 0) {
      ex = l.bedWidthMm;
      sourceTag = 'owner-calibrated';
    }
    if (l.bedDepthMm !== undefined && Number.isFinite(l.bedDepthMm) && l.bedDepthMm > 0) {
      ey = l.bedDepthMm;
      sourceTag = 'owner-calibrated';
    }
    if (l.machineModel !== undefined && l.machineModel.trim().length > 0) {
      displayName = l.machineModel.trim();
    }
    const calKerf = l.kerfEntries?.find(
      (e) => e.sourceTag === 'owner-calibrated' && Number.isFinite(e.kerfMm) && e.kerfMm >= 0,
    );
    if (calKerf !== undefined) {
      defaultKerfMm = calKerf.kerfMm;
      sourceTag = 'owner-calibrated';
    }
  } else if (
    (preset.machineClass === 'cnc-3axis' ||
      preset.machineClass === 'cnc-4axis' ||
      preset.machineClass === 'cnc-5axis') &&
    calibration.cnc !== undefined
  ) {
    const c = calibration.cnc;
    if (c.xTravelMm !== undefined && Number.isFinite(c.xTravelMm) && c.xTravelMm > 0) {
      ex = c.xTravelMm;
    }
    if (c.yTravelMm !== undefined && Number.isFinite(c.yTravelMm) && c.yTravelMm > 0) {
      ey = c.yTravelMm;
    }
    if (c.zTravelMm !== undefined && Number.isFinite(c.zTravelMm) && c.zTravelMm > 0) {
      ez = c.zTravelMm;
    }
    if (c.maxSpindleRpm !== undefined && Number.isFinite(c.maxSpindleRpm) && c.maxSpindleRpm > 0) {
      maxSpindleRpm = c.maxSpindleRpm;
    }
    if (c.maxFeedMmPerMin !== undefined && Number.isFinite(c.maxFeedMmPerMin) && c.maxFeedMmPerMin > 0) {
      maxFeedMmPerMin = c.maxFeedMmPerMin;
    }
    if (c.preferredDialect !== undefined && c.preferredDialect.trim().length > 0) {
      defaultDialect = c.preferredDialect.trim();
    }
    if (c.machineModel !== undefined && c.machineModel.trim().length > 0) {
      displayName = c.machineModel.trim();
    }
    if (c.sourceTag === 'owner-calibrated') {
      sourceTag = 'owner-calibrated';
    }
  } else if (preset.machineClass === 'printer-dlp' && calibration.casting !== undefined) {
    const k = calibration.casting;
    if (k.xyPixelUm !== undefined && Number.isFinite(k.xyPixelUm) && k.xyPixelUm > 0) {
      xyResolutionMm = k.xyPixelUm / 1000;
      sourceTag = 'owner-calibrated';
    }
    if (k.resinPrinterModel !== undefined && k.resinPrinterModel.trim().length > 0) {
      displayName = k.resinPrinterModel.trim();
    }
  } else if (preset.machineClass === 'clicker-die' && calibration.clicker !== undefined) {
    const cl = calibration.clicker;
    if (cl.bedWidthMm !== undefined && Number.isFinite(cl.bedWidthMm) && cl.bedWidthMm > 0) {
      ex = cl.bedWidthMm;
      sourceTag = cl.sourceTag ?? 'owner-calibrated';
    }
    if (cl.bedHeightMm !== undefined && Number.isFinite(cl.bedHeightMm) && cl.bedHeightMm > 0) {
      ey = cl.bedHeightMm;
      sourceTag = cl.sourceTag ?? 'owner-calibrated';
    }
    if (cl.capacityTons !== undefined && Number.isFinite(cl.capacityTons) && cl.capacityTons > 0) {
      pressCapacityTons = cl.capacityTons;
      sourceTag = cl.sourceTag ?? 'owner-calibrated';
    }
  }

  return {
    ...preset,
    displayName,
    sourceTag,
    envelopeMm: [ex, ey, ez],
    defaultKerfMm,
    xyResolutionMm,
    maxSpindleRpm,
    maxFeedMmPerMin,
    defaultDialect,
    pressCapacityTons,
  };
}
