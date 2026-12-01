/**
 * Persisted local Shop Calibration Profile (`ShopCalibrationProfileV1`, `A5` §4).
 *
 * Mirrors `autosave-store.ts` with a synchronous `localStorage` shadow (`sjcad:shop-calibration:v1`)
 * plus asynchronous IndexedDB durable storage, strict bounds validation on load/import/save,
 * canonical IEEE-754 `mm` storage, and `K-08` determinism (metadata `updatedAtIso` is UI-only
 * and never emitted into STEP/DXF/SVG/HPGL/G-code exports).
 *
 * Strictly zero runtime imports from `@sjcad/*` (`P-18` Single-Side Worker Import Guard).
 */

export const SHOP_CALIBRATION_SCHEMA_VERSION = '1.0.0' as const;
export const SHOP_CALIBRATION_STORAGE_KEY = 'sjcad:shop-calibration:v1';
export const SHOP_CALIBRATION_DB_NAME = 'sjcad-shop-calibration-v1';
export const SHOP_CALIBRATION_STORE_NAME = 'profiles';
export const SHOP_CALIBRATION_RECORD_KEY = 'active';
export const SHOP_CALIBRATION_EXPORT_FILENAME = 'sjcad-shop-calibration.json';

export type CalibrationSourceTag = 'reference-default' | 'owner-calibrated';

export type CalibrationCncDialect =
  | 'haas-ngc'
  | 'linuxcnc-pathpilot'
  | 'grbl'
  | 'mach3-4'
  | 'fanuc'
  | 'siemens-sinumerik'
  | 'heidenhain-tnc'
  | 'hpgl-plt';

export type CalibrationHorologyStandardId = 'NIHSG-20-30' | 'AFNOR-NF-S80-525' | 'NIHS-20-02';

export interface LaserKerfCalibrationEntry {
  readonly id: string;
  readonly materialLabel: string;
  readonly thicknessMm: number;
  readonly kerfMm: number;
  readonly measuredDate?: string | undefined;
  readonly sourceTag: CalibrationSourceTag;
}

export interface CastingAlloyScaleEntry {
  readonly sTotal: number;
  readonly lCadMm?: number | undefined;
  readonly lMetalMm?: number | undefined;
  readonly measuredDate?: string | undefined;
  readonly sourceTag: CalibrationSourceTag;
}

export interface LeatherHideCalibrationEntry {
  readonly stretchAlongPct: number;
  readonly stretchAcrossPct: number;
  readonly wetMoldSafeLimitPct: number;
  readonly measuredDate?: string | undefined;
  readonly sourceTag: CalibrationSourceTag;
}

export interface SheetMetalAlloyKFactorEntry {
  readonly kFactor: number;
  readonly vDieWidthMm?: number | undefined;
  readonly measuredDate?: string | undefined;
  readonly sourceTag: CalibrationSourceTag;
}

export type MaterialCompensationCalibrationBehavior = 'shrinkage' | 'expansion' | 'stable';

export interface MaterialCompensationCalibrationEntry {
  /** Measured end-to-end scale factor(s): scalar sTotal OR anisotropic [sx, sy, sz], each in [0.50, 2.00]. */
  readonly scale: number | readonly [number, number, number];
  readonly lCadMm?: number | undefined;
  readonly lMeasuredMm?: number | undefined;
  readonly behavior: MaterialCompensationCalibrationBehavior;
  readonly measuredDate?: string | undefined;
  readonly sourceTag: CalibrationSourceTag;
}

export interface ResolvedMaterialCalibrationOverride {
  readonly scale: readonly [number, number, number];
  readonly behavior: MaterialCompensationCalibrationBehavior;
  readonly sourceTag: CalibrationSourceTag;
  readonly lCadMm?: number | undefined;
  readonly lMeasuredMm?: number | undefined;
}

export interface ShopCalibrationProfileV1 {
  readonly schemaVersion: '1.0.0';
  readonly updatedAtIso: string;
  readonly ownerShopLabel?: string | undefined;

  /** Test 1 — Laser Kerf Entries (OWNER-INPUTS §3.4, OR-07) */
  readonly laser?:
    | {
        readonly machineModel?: string | undefined;
        readonly bedWidthMm?: number | undefined;
        readonly bedDepthMm?: number | undefined;
        readonly kerfEntries: readonly LaserKerfCalibrationEntry[];
      }
    | undefined;

  /** Test 2 — Investment Casting Total Scale Factors (OWNER-INPUTS §3.5, OR-03) */
  readonly casting?:
    | {
        readonly resinPrinterModel?: string | undefined;
        readonly xyPixelUm?: number | undefined;
        readonly alloyScaleFactors: Readonly<Record<string, CastingAlloyScaleEntry>>;
      }
    | undefined;

  /** Tests 3 & 4 — Leather Stretch & Wet-Molding Limits (OWNER-INPUTS §3.1, OR-13) */
  readonly leather?:
    | {
        readonly hideOverrides: Readonly<Record<string, LeatherHideCalibrationEntry>>;
      }
    | undefined;

  /** Test 5 — Sheet-Metal Empirical K-Factors (A1 §3.2, M5.3, U-07) */
  readonly sheetMetal?:
    | {
        readonly pressBrakeLabel?: string | undefined;
        readonly alloyKFactors: Readonly<Record<string, SheetMetalAlloyKFactorEntry>>;
      }
    | undefined;

  /** Test 6 — Physical CNC Machine & OR-08 Default Dialect (OWNER-INPUTS §2/OR-08, A4 §4.2, C-11) */
  readonly cnc?:
    | {
        readonly machineModel?: string | undefined;
        readonly preferredDialect?: CalibrationCncDialect | undefined;
        readonly xTravelMm?: number | undefined;
        readonly yTravelMm?: number | undefined;
        readonly zTravelMm?: number | undefined;
        readonly maxSpindleRpm?: number | undefined;
        readonly airCutVerified?: boolean | undefined;
        readonly couponMaxErrorMm?: number | undefined;
        readonly measuredDate?: string | undefined;
        readonly sourceTag: CalibrationSourceTag;
      }
    | undefined;

  /** Horology Standards Provenance (OWNER-INPUTS §4 — zero licensed tables committed to Git!) */
  readonly horology?:
    | {
        readonly gearStandardId?: CalibrationHorologyStandardId | undefined;
        readonly normativelyVerified: boolean;
        readonly jewelPressFitInterferenceMm?: number | undefined;
        readonly customWatchGearTableJson?: string | undefined;
      }
    | undefined;

  /** Wave 13 OR-16 — Bidirectional Material Compensation Overrides (scalar or [sx, sy, sz] in [0.50, 2.00]). */
  readonly materials?:
    | {
        readonly compensationOverrides: Readonly<Record<string, MaterialCompensationCalibrationEntry>>;
      }
    | undefined;
}

export type ShopCalibrationValidationResult =
  | { readonly ok: true; readonly profile: ShopCalibrationProfileV1 }
  | { readonly ok: false; readonly errors: readonly string[] };

export interface ShopCalibrationDomainStatuses {
  readonly laser: CalibrationSourceTag;
  readonly casting: CalibrationSourceTag;
  readonly leather: CalibrationSourceTag;
  readonly sheetMetal: CalibrationSourceTag;
  readonly cnc: CalibrationSourceTag;
  readonly horology: CalibrationSourceTag;
}

export interface ShopCalibrationStore {
  loadSync(): ShopCalibrationProfileV1 | null;
  load(): Promise<ShopCalibrationProfileV1>;
  save(profile: ShopCalibrationProfileV1): Promise<ShopCalibrationValidationResult>;
  importJson(json: string): Promise<ShopCalibrationValidationResult>;
  exportJson(profile: ShopCalibrationProfileV1): string;
  reset(): Promise<ShopCalibrationProfileV1>;
}

const VALID_DIALECTS = new Set<string>([
  'haas-ngc',
  'linuxcnc-pathpilot',
  'grbl',
  'mach3-4',
  'fanuc',
  'siemens-sinumerik',
  'heidenhain-tnc',
  'hpgl-plt',
]);

const VALID_HOROLOGY_STANDARDS = new Set<string>([
  'NIHSG-20-30',
  'AFNOR-NF-S80-525',
  'NIHS-20-02',
]);

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isSourceTag(v: unknown): v is CalibrationSourceTag {
  return v === 'reference-default' || v === 'owner-calibrated';
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function checkOptionalPositive(
  val: unknown,
  label: string,
  errors: string[],
  max?: number,
): void {
  if (val === undefined) return;
  if (!isFiniteNumber(val) || val <= 0 || (max !== undefined && val > max)) {
    errors.push(`${label} must be a finite number in (0${max !== undefined ? `, ${String(max)}]` : ', ∞)'}.`);
  }
}

function checkOptionalString(val: unknown, label: string, errors: string[]): void {
  if (val !== undefined && typeof val !== 'string') {
    errors.push(`${label} must be a string.`);
  }
}

/** Create a clean default ShopCalibrationProfileV1 reflecting REFERENCE-SPECS.md defaults. */
export function createDefaultShopCalibrationProfile(
  updatedAtIso = new Date().toISOString(),
): ShopCalibrationProfileV1 {
  return {
    schemaVersion: SHOP_CALIBRATION_SCHEMA_VERSION,
    updatedAtIso,
    laser: {
      bedWidthMm: 1016,
      bedDepthMm: 610,
      kerfEntries: [
        {
          id: 'default-leather-veg-tan',
          materialLabel: 'Veg-Tan Leather (Reference Default)',
          thicknessMm: 2.0,
          kerfMm: 0.14,
          sourceTag: 'reference-default',
        },
      ],
    },
    casting: {
      xyPixelUm: 22,
      alloyScaleFactors: {
        C83600: { sTotal: 1.0156, sourceTag: 'reference-default' },
      },
    },
    leather: {
      hideOverrides: {},
    },
    sheetMetal: {
      alloyKFactors: {
        mild_steel_crs: { kFactor: 0.4, sourceTag: 'reference-default' },
        stainless_304: { kFactor: 0.44, sourceTag: 'reference-default' },
        aluminum_5052_h32: { kFactor: 0.4, sourceTag: 'reference-default' },
        aluminum_6061_t6: { kFactor: 0.45, sourceTag: 'reference-default' },
      },
    },
    cnc: {
      preferredDialect: 'haas-ngc',
      airCutVerified: false,
      sourceTag: 'reference-default',
    },
    horology: {
      gearStandardId: 'NIHS-20-02',
      normativelyVerified: false,
      jewelPressFitInterferenceMm: 0.01,
    },
  };
}

/** Strict schema & physical bounds validator (`A5` §4.2). Never throws. */
export function validateShopCalibrationProfile(input: unknown): ShopCalibrationValidationResult {
  const errors: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, errors: ['Shop calibration profile must be a JSON object.'] };
  }
  if (input['schemaVersion'] !== SHOP_CALIBRATION_SCHEMA_VERSION) {
    errors.push(
      `Unsupported schemaVersion "${String(input['schemaVersion'])}"; expected "${SHOP_CALIBRATION_SCHEMA_VERSION}".`,
    );
  }
  if (typeof input['updatedAtIso'] !== 'string' || input['updatedAtIso'].trim().length === 0) {
    errors.push('updatedAtIso must be a non-empty ISO timestamp string.');
  }
  checkOptionalString(input['ownerShopLabel'], 'ownerShopLabel', errors);

  // Test 1 — Laser
  const laser = input['laser'];
  if (laser !== undefined) {
    if (!isPlainObject(laser)) {
      errors.push('laser must be an object.');
    } else {
      checkOptionalString(laser['machineModel'], 'laser.machineModel', errors);
      checkOptionalPositive(laser['bedWidthMm'], 'laser.bedWidthMm', errors);
      checkOptionalPositive(laser['bedDepthMm'], 'laser.bedDepthMm', errors);
      const entries = laser['kerfEntries'];
      if (!Array.isArray(entries)) {
        errors.push('laser.kerfEntries must be an array.');
      } else {
        entries.forEach((entry, idx) => {
          const p = `laser.kerfEntries[${String(idx)}]`;
          if (!isPlainObject(entry)) {
            errors.push(`${p} must be an object.`);
            return;
          }
          if (typeof entry['id'] !== 'string' || entry['id'].trim().length === 0) {
            errors.push(`${p}.id must be a non-empty string.`);
          }
          if (typeof entry['materialLabel'] !== 'string' || entry['materialLabel'].trim().length === 0) {
            errors.push(`${p}.materialLabel must be a non-empty string.`);
          }
          if (!isFiniteNumber(entry['thicknessMm']) || entry['thicknessMm'] <= 0) {
            errors.push(`${p}.thicknessMm must be > 0 mm.`);
          }
          if (!isFiniteNumber(entry['kerfMm']) || entry['kerfMm'] <= 0 || entry['kerfMm'] > 2.0) {
            errors.push(`${p}.kerfMm must be in (0, 2.0] mm.`);
          }
          checkOptionalString(entry['measuredDate'], `${p}.measuredDate`, errors);
          if (!isSourceTag(entry['sourceTag'])) {
            errors.push(`${p}.sourceTag must be 'reference-default' or 'owner-calibrated'.`);
          }
        });
      }
    }
  }

  // Test 2 — Casting
  const casting = input['casting'];
  if (casting !== undefined) {
    if (!isPlainObject(casting)) {
      errors.push('casting must be an object.');
    } else {
      checkOptionalString(casting['resinPrinterModel'], 'casting.resinPrinterModel', errors);
      checkOptionalPositive(casting['xyPixelUm'], 'casting.xyPixelUm', errors, 500);
      const factors = casting['alloyScaleFactors'];
      if (!isPlainObject(factors)) {
        errors.push('casting.alloyScaleFactors must be an object map.');
      } else {
        for (const [alloy, rec] of Object.entries(factors)) {
          const p = `casting.alloyScaleFactors.${alloy}`;
          if (!isPlainObject(rec)) {
            errors.push(`${p} must be an object.`);
            continue;
          }
          if (!isFiniteNumber(rec['sTotal']) || rec['sTotal'] < 0.5 || rec['sTotal'] > 2.0) {
            errors.push(`${p}.sTotal must be in [0.5, 2.0].`);
          }
          checkOptionalPositive(rec['lCadMm'], `${p}.lCadMm`, errors);
          checkOptionalPositive(rec['lMetalMm'], `${p}.lMetalMm`, errors);
          checkOptionalString(rec['measuredDate'], `${p}.measuredDate`, errors);
          if (!isSourceTag(rec['sourceTag'])) {
            errors.push(`${p}.sourceTag must be 'reference-default' or 'owner-calibrated'.`);
          }
        }
      }
    }
  }

  // Tests 3 & 4 — Leather
  const leather = input['leather'];
  if (leather !== undefined) {
    if (!isPlainObject(leather)) {
      errors.push('leather must be an object.');
    } else {
      const hides = leather['hideOverrides'];
      if (!isPlainObject(hides)) {
        errors.push('leather.hideOverrides must be an object map.');
      } else {
        for (const [hideId, rec] of Object.entries(hides)) {
          const p = `leather.hideOverrides.${hideId}`;
          if (!isPlainObject(rec)) {
            errors.push(`${p} must be an object.`);
            continue;
          }
          if (
            !isFiniteNumber(rec['stretchAlongPct']) ||
            rec['stretchAlongPct'] < 0 ||
            rec['stretchAlongPct'] > 50
          ) {
            errors.push(`${p}.stretchAlongPct must be in [0, 50].`);
          }
          if (
            !isFiniteNumber(rec['stretchAcrossPct']) ||
            rec['stretchAcrossPct'] < 0 ||
            rec['stretchAcrossPct'] > 50
          ) {
            errors.push(`${p}.stretchAcrossPct must be in [0, 50].`);
          }
          if (
            !isFiniteNumber(rec['wetMoldSafeLimitPct']) ||
            rec['wetMoldSafeLimitPct'] <= 0 ||
            rec['wetMoldSafeLimitPct'] > 80
          ) {
            errors.push(`${p}.wetMoldSafeLimitPct must be in (0, 80].`);
          }
          checkOptionalString(rec['measuredDate'], `${p}.measuredDate`, errors);
          if (!isSourceTag(rec['sourceTag'])) {
            errors.push(`${p}.sourceTag must be 'reference-default' or 'owner-calibrated'.`);
          }
        }
      }
    }
  }

  // Test 5 — Sheet Metal
  const sheetMetal = input['sheetMetal'];
  if (sheetMetal !== undefined) {
    if (!isPlainObject(sheetMetal)) {
      errors.push('sheetMetal must be an object.');
    } else {
      checkOptionalString(sheetMetal['pressBrakeLabel'], 'sheetMetal.pressBrakeLabel', errors);
      const map = sheetMetal['alloyKFactors'];
      if (!isPlainObject(map)) {
        errors.push('sheetMetal.alloyKFactors must be an object map.');
      } else {
        for (const [alloy, rec] of Object.entries(map)) {
          const p = `sheetMetal.alloyKFactors.${alloy}`;
          if (!isPlainObject(rec)) {
            errors.push(`${p} must be an object.`);
            continue;
          }
          if (!isFiniteNumber(rec['kFactor']) || rec['kFactor'] <= 0.05 || rec['kFactor'] > 0.95) {
            errors.push(`${p}.kFactor must be in (0.05, 0.95].`);
          }
          checkOptionalPositive(rec['vDieWidthMm'], `${p}.vDieWidthMm`, errors);
          checkOptionalString(rec['measuredDate'], `${p}.measuredDate`, errors);
          if (!isSourceTag(rec['sourceTag'])) {
            errors.push(`${p}.sourceTag must be 'reference-default' or 'owner-calibrated'.`);
          }
        }
      }
    }
  }

  // Test 6 — CNC Commissioning Safety Gate
  const cnc = input['cnc'];
  if (cnc !== undefined) {
    if (!isPlainObject(cnc)) {
      errors.push('cnc must be an object.');
    } else {
      checkOptionalString(cnc['machineModel'], 'cnc.machineModel', errors);
      if (
        cnc['preferredDialect'] !== undefined &&
        (typeof cnc['preferredDialect'] !== 'string' || !VALID_DIALECTS.has(cnc['preferredDialect']))
      ) {
        errors.push(`cnc.preferredDialect "${String(cnc['preferredDialect'])}" is unsupported.`);
      }
      checkOptionalPositive(cnc['xTravelMm'], 'cnc.xTravelMm', errors);
      checkOptionalPositive(cnc['yTravelMm'], 'cnc.yTravelMm', errors);
      checkOptionalPositive(cnc['zTravelMm'], 'cnc.zTravelMm', errors);
      checkOptionalPositive(cnc['maxSpindleRpm'], 'cnc.maxSpindleRpm', errors);
      if (cnc['airCutVerified'] !== undefined && typeof cnc['airCutVerified'] !== 'boolean') {
        errors.push('cnc.airCutVerified must be a boolean.');
      }
      if (
        cnc['couponMaxErrorMm'] !== undefined &&
        (!isFiniteNumber(cnc['couponMaxErrorMm']) || cnc['couponMaxErrorMm'] < 0)
      ) {
        errors.push('cnc.couponMaxErrorMm must be a non-negative finite number.');
      }
      checkOptionalString(cnc['measuredDate'], 'cnc.measuredDate', errors);
      if (!isSourceTag(cnc['sourceTag'])) {
        errors.push("cnc.sourceTag must be 'reference-default' or 'owner-calibrated'.");
      } else if (cnc['sourceTag'] === 'owner-calibrated') {
        const airOk = cnc['airCutVerified'] === true;
        const errMm = cnc['couponMaxErrorMm'];
        const couponOk = isFiniteNumber(errMm) && errMm >= 0 && errMm <= 0.05;
        if (!airOk || !couponOk) {
          errors.push(
            'cnc.sourceTag "owner-calibrated" requires airCutVerified === true and couponMaxErrorMm <= 0.05 mm (MEASUREMENT-KIT Test 6).',
          );
        }
      }
    }
  }

  // Horology provenance
  const horology = input['horology'];
  if (horology !== undefined) {
    if (!isPlainObject(horology)) {
      errors.push('horology must be an object.');
    } else {
      if (
        horology['gearStandardId'] !== undefined &&
        (typeof horology['gearStandardId'] !== 'string' ||
          !VALID_HOROLOGY_STANDARDS.has(horology['gearStandardId']))
      ) {
        errors.push(`horology.gearStandardId "${String(horology['gearStandardId'])}" is unsupported.`);
      }
      if (typeof horology['normativelyVerified'] !== 'boolean') {
        errors.push('horology.normativelyVerified must be a boolean.');
      }
      if (
        horology['jewelPressFitInterferenceMm'] !== undefined &&
        (!isFiniteNumber(horology['jewelPressFitInterferenceMm']) ||
          horology['jewelPressFitInterferenceMm'] < 0.002 ||
          horology['jewelPressFitInterferenceMm'] > 0.05)
      ) {
        errors.push('horology.jewelPressFitInterferenceMm must be in [0.002, 0.050] mm.');
      }
      checkOptionalString(horology['customWatchGearTableJson'], 'horology.customWatchGearTableJson', errors);
    }
  }

  // Wave 13 OR-16 — Material compensation overrides
  const materials = input['materials'];
  if (materials !== undefined) {
    if (!isPlainObject(materials)) {
      errors.push('materials must be an object.');
    } else {
      const overrides = materials['compensationOverrides'];
      if (!isPlainObject(overrides)) {
        errors.push('materials.compensationOverrides must be an object map.');
      } else {
        for (const [matId, rec] of Object.entries(overrides)) {
          const p = `materials.compensationOverrides.${matId}`;
          if (!isPlainObject(rec)) {
            errors.push(`${p} must be an object.`);
            continue;
          }
          const rawScale = rec['scale'];
          if (typeof rawScale === 'number') {
            if (!isFiniteNumber(rawScale) || rawScale < 0.5 || rawScale > 2.0) {
              errors.push(`${p}.scale must be in [0.5, 2.0].`);
            }
          } else if (Array.isArray(rawScale) && rawScale.length === 3) {
            for (let axis = 0; axis < 3; axis += 1) {
              const v = rawScale[axis];
              if (!isFiniteNumber(v) || v < 0.5 || v > 2.0) {
                errors.push(`${p}.scale[${String(axis)}] must be in [0.5, 2.0].`);
              }
            }
          } else {
            errors.push(`${p}.scale must be a number or 3-element [sx, sy, sz] tuple in [0.5, 2.0].`);
          }
          checkOptionalPositive(rec['lCadMm'], `${p}.lCadMm`, errors);
          checkOptionalPositive(rec['lMeasuredMm'], `${p}.lMeasuredMm`, errors);
          const behavior = rec['behavior'];
          if (behavior !== 'shrinkage' && behavior !== 'expansion' && behavior !== 'stable') {
            errors.push(`${p}.behavior must be 'shrinkage', 'expansion', or 'stable'.`);
          }
          checkOptionalString(rec['measuredDate'], `${p}.measuredDate`, errors);
          if (!isSourceTag(rec['sourceTag'])) {
            errors.push(`${p}.sourceTag must be 'reference-default' or 'owner-calibrated'.`);
          }
        }
      }
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, profile: input as unknown as ShopCalibrationProfileV1 };
}

/** Parse and validate a JSON string into a ShopCalibrationProfileV1 without throwing. */
export function parseShopCalibrationProfileJson(json: string): ShopCalibrationValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (err: unknown) {
    return {
      ok: false,
      errors: [`Invalid JSON: ${err instanceof Error ? err.message : String(err)}`],
    };
  }
  return validateShopCalibrationProfile(parsed);
}

/** Serialize a validated ShopCalibrationProfileV1 to formatted JSON (throws RangeError if invalid). */
export function serializeShopCalibrationProfile(profile: ShopCalibrationProfileV1): string {
  const checked = validateShopCalibrationProfile(profile);
  if (!checked.ok) {
    throw new RangeError(`Invalid ShopCalibrationProfileV1: ${checked.errors.join(' ')}`);
  }
  return JSON.stringify(checked.profile, null, 2);
}

/** Strictly per-domain provenance status (`A5` §4.2 #4 — calibrating one domain never clears another). */
export function getShopCalibrationDomainStatuses(
  profile: ShopCalibrationProfileV1,
): ShopCalibrationDomainStatuses {
  const laserCal = (profile.laser?.kerfEntries ?? []).some((e) => e.sourceTag === 'owner-calibrated');
  const castingCal = Object.values(profile.casting?.alloyScaleFactors ?? {}).some(
    (e) => e.sourceTag === 'owner-calibrated',
  );
  const leatherCal = Object.values(profile.leather?.hideOverrides ?? {}).some(
    (e) => e.sourceTag === 'owner-calibrated',
  );
  const sheetMetalCal = Object.values(profile.sheetMetal?.alloyKFactors ?? {}).some(
    (e) => e.sourceTag === 'owner-calibrated',
  );
  const cncCal = profile.cnc?.sourceTag === 'owner-calibrated';
  const horologyCal = profile.horology?.normativelyVerified === true;

  return {
    laser: laserCal ? 'owner-calibrated' : 'reference-default',
    casting: castingCal ? 'owner-calibrated' : 'reference-default',
    leather: leatherCal ? 'owner-calibrated' : 'reference-default',
    sheetMetal: sheetMetalCal ? 'owner-calibrated' : 'reference-default',
    cnc: cncCal ? 'owner-calibrated' : 'reference-default',
    horology: horologyCal ? 'owner-calibrated' : 'reference-default',
  };
}

/** Look up an owner-calibrated Test 5 K-factor for a specific sheet-metal alloy, or null if uncalibrated. */
export function getOwnerCalibratedAlloyKFactor(
  profile: ShopCalibrationProfileV1 | null | undefined,
  materialPresetId: string,
): number | null {
  const entry = profile?.sheetMetal?.alloyKFactors[materialPresetId];
  if (entry === undefined || entry.sourceTag !== 'owner-calibrated') return null;
  return Number.isFinite(entry.kFactor) && entry.kFactor > 0.05 && entry.kFactor <= 0.95
    ? entry.kFactor
    : null;
}

/**
 * Resolve a shop calibration compensation override for `materialId`, checking
 * `materials.compensationOverrides` first and falling back cleanly to legacy
 * `casting.alloyScaleFactors` for `OR-03` alloys (`R16` §4.6).
 */
export function resolveMaterialCalibrationOverride(
  profile: ShopCalibrationProfileV1 | null | undefined,
  materialId: string,
): ResolvedMaterialCalibrationOverride | null {
  const override = profile?.materials?.compensationOverrides[materialId];
  if (override !== undefined) {
    const scale: readonly [number, number, number] =
      typeof override.scale === 'number'
        ? [override.scale, override.scale, override.scale]
        : [override.scale[0], override.scale[1], override.scale[2]];
    if (scale.every((v) => Number.isFinite(v) && v >= 0.5 && v <= 2.0)) {
      return {
        scale,
        behavior: override.behavior,
        sourceTag: override.sourceTag,
        ...(override.lCadMm !== undefined ? { lCadMm: override.lCadMm } : {}),
        ...(override.lMeasuredMm !== undefined ? { lMeasuredMm: override.lMeasuredMm } : {}),
      };
    }
  }

  const legacy = profile?.casting?.alloyScaleFactors[materialId];
  if (
    legacy !== undefined &&
    Number.isFinite(legacy.sTotal) &&
    legacy.sTotal >= 0.5 &&
    legacy.sTotal <= 2.0
  ) {
    const behavior: MaterialCompensationCalibrationBehavior =
      legacy.sTotal > 1 + 1e-12
        ? 'shrinkage'
        : legacy.sTotal < 1 - 1e-12
          ? 'expansion'
          : 'stable';
    return {
      scale: [legacy.sTotal, legacy.sTotal, legacy.sTotal],
      behavior,
      sourceTag: legacy.sourceTag,
      ...(legacy.lCadMm !== undefined ? { lCadMm: legacy.lCadMm } : {}),
      ...(legacy.lMetalMm !== undefined ? { lMeasuredMm: legacy.lMetalMm } : {}),
    };
  }

  return null;
}

function safeReadShadow(): string | null {
  try {
    if (typeof window === 'undefined' || !('localStorage' in window)) return null;
    const raw = window.localStorage.getItem(SHOP_CALIBRATION_STORAGE_KEY);
    return typeof raw === 'string' && raw.length > 0 ? raw : null;
  } catch {
    return null;
  }
}

function safeWriteShadow(json: string): boolean {
  try {
    if (typeof window === 'undefined' || !('localStorage' in window)) return false;
    window.localStorage.setItem(SHOP_CALIBRATION_STORAGE_KEY, json);
    return true;
  } catch {
    try {
      window.localStorage.removeItem(SHOP_CALIBRATION_STORAGE_KEY);
    } catch {
      // Ignore cleanup failure when storage is blocked.
    }
    return false;
  }
}

function safeRemoveShadow(): void {
  try {
    if (typeof window === 'undefined' || !('localStorage' in window)) return;
    window.localStorage.removeItem(SHOP_CALIBRATION_STORAGE_KEY);
  } catch {
    // Ignore storage security errors.
  }
}

function getIdbFactory(): IDBFactory | null {
  try {
    return typeof indexedDB === 'undefined' ? null : indexedDB;
  } catch {
    return null;
  }
}

export function createShopCalibrationStore(): ShopCalibrationStore {
  let dbPromise: Promise<IDBDatabase | null> | null = null;

  const openDb = (): Promise<IDBDatabase | null> => {
    if (dbPromise !== null) return dbPromise;
    const factory = getIdbFactory();
    if (factory === null) return Promise.resolve(null);

    let req: IDBOpenDBRequest;
    try {
      req = factory.open(SHOP_CALIBRATION_DB_NAME, 1);
    } catch {
      return Promise.resolve(null);
    }

    dbPromise = new Promise<IDBDatabase | null>((resolve) => {
      req.onupgradeneeded = () => {
        try {
          const db = req.result;
          if (!db.objectStoreNames.contains(SHOP_CALIBRATION_STORE_NAME)) {
            db.createObjectStore(SHOP_CALIBRATION_STORE_NAME);
          }
        } catch {
          // Handled via onerror.
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        db.onclose = () => {
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
      req.onblocked = () => {
        dbPromise = null;
        resolve(null);
      };
    });
    return dbPromise;
  };

  const writeIdb = async (json: string): Promise<void> => {
    const db = await openDb();
    if (db === null) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(SHOP_CALIBRATION_STORE_NAME, 'readwrite');
        tx.objectStore(SHOP_CALIBRATION_STORE_NAME).put(json, SHOP_CALIBRATION_RECORD_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  };

  const readIdb = async (): Promise<string | null> => {
    const db = await openDb();
    if (db === null) return null;
    return new Promise<string | null>((resolve) => {
      try {
        const tx = db.transaction(SHOP_CALIBRATION_STORE_NAME, 'readonly');
        const req = tx.objectStore(SHOP_CALIBRATION_STORE_NAME).get(SHOP_CALIBRATION_RECORD_KEY);
        req.onsuccess = () => {
          const res: unknown = req.result;
          resolve(typeof res === 'string' && res.length > 0 ? res : null);
        };
        req.onerror = () => resolve(null);
        tx.onabort = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  };

  const deleteIdb = async (): Promise<void> => {
    const db = await openDb();
    if (db === null) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(SHOP_CALIBRATION_STORE_NAME, 'readwrite');
        tx.objectStore(SHOP_CALIBRATION_STORE_NAME).delete(SHOP_CALIBRATION_RECORD_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  };

  const persist = async (profile: ShopCalibrationProfileV1): Promise<ShopCalibrationValidationResult> => {
    const checked = validateShopCalibrationProfile(profile);
    if (!checked.ok) return checked;
    const json = JSON.stringify(checked.profile);
    safeWriteShadow(json);
    await writeIdb(json);
    return checked;
  };

  return {
    loadSync(): ShopCalibrationProfileV1 | null {
      const raw = safeReadShadow();
      if (raw === null) return null;
      const parsed = parseShopCalibrationProfileJson(raw);
      return parsed.ok ? parsed.profile : null;
    },

    async load(): Promise<ShopCalibrationProfileV1> {
      const shadow = safeReadShadow();
      if (shadow !== null) {
        const parsed = parseShopCalibrationProfileJson(shadow);
        if (parsed.ok) return parsed.profile;
      }
      const idb = await readIdb();
      if (idb !== null) {
        const parsed = parseShopCalibrationProfileJson(idb);
        if (parsed.ok) return parsed.profile;
      }
      return createDefaultShopCalibrationProfile();
    },

    save(profile: ShopCalibrationProfileV1): Promise<ShopCalibrationValidationResult> {
      return persist(profile);
    },

    async importJson(json: string): Promise<ShopCalibrationValidationResult> {
      const parsed = parseShopCalibrationProfileJson(json);
      if (!parsed.ok) return parsed;
      return persist(parsed.profile);
    },

    exportJson(profile: ShopCalibrationProfileV1): string {
      return serializeShopCalibrationProfile(profile);
    },

    async reset(): Promise<ShopCalibrationProfileV1> {
      safeRemoveShadow();
      await deleteIdb();
      return createDefaultShopCalibrationProfile();
    },
  };
}
