/**
 * `@sjcad/interchange/verify` subpath barrel — `OR-15` Offline Virtual Machine Verifier
 * (`ADR 025` §3, Phase 13A subpath seam).
 */

export {
  computeOverallStatus,
  type OfflineAccuracyCheck,
  type OfflineAccuracyReportV1,
  type OfflineArtifactFormat,
  type OfflineCheckStatus,
  type OfflineCompensationSummary,
  type OfflineDimensionComparison,
  type OfflineVerificationCertificateV1,
  type ShopCalibrationOverlayInput,
  type VirtualMachineCatalogV1,
  type VirtualMachineClass,
  type VirtualMachinePresetV1,
  type VirtualMachineRotaryLimitsDeg,
} from './offline-verifier-types.js';

export { VIRTUAL_MACHINE_PRESETS_DATA } from './virtual-machine-catalog-data.js';

export {
  getVirtualMachinePreset,
  hydrateVirtualMachineCatalog,
  listVirtualMachinePresets,
  mergeCalibrationIntoPreset,
  requireVirtualMachinePreset,
  resetVirtualMachineCatalog,
} from './virtual-machine-catalog.js';

export {
  buildOfflineVerificationCertificate,
  buildPrintableReferenceOverlaySvg,
  sha256Hex,
  type PrintableReferenceOverlayOptions,
} from './certificate.js';

export {
  ALL_CALIBRATION_COUPON_IDS,
  buildCncPocketBossCoupon,
  buildLaserKerfCoupon,
  buildMoldCastBarCoupon,
  buildPrinterXyzCubeCoupon,
  generateCalibrationCoupon,
  type CalibrationCouponId,
  type CalibrationCouponSpec,
} from './coupon-generator.js';

export {
  parseDxfCutGeometry,
  parseSvgGeometry,
  verifyLaser2DArtifact,
  type Parsed2DLoop,
  type ParsedSvgGeometry,
  type VerifyLaser2DInput,
} from './laser-2d-verifier.js';

export {
  MAX_VERIFY_TRIANGLES,
  parseStlBytes,
  parseThreeMfBytes,
  verifyMesh3dpArtifact,
  type ParsedMeshArtifact,
  type VerifyMesh3dpInput,
} from './mesh-3dp-verifier.js';

export {
  verifyClickerDieArtifact,
  verifyKnifePlotterArtifact,
  verifyManualDroArtifact,
  verifyTajimaDstArtifact,
  type ClickerDieVerificationResult,
  type VerifyClickerDieInput,
  type VerifyKnifePlotterInput,
  type VerifyManualDroInput,
  type VerifyTajimaDstInput,
} from './die-plotter-dro-dst-verifier.js';
