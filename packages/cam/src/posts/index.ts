/**
 * Modular 8-Dialect Post-Processor Registry & Independent Back-Plot Entrypoints (`M7.3`, `OR-08`, `C-07`).
 */

import type { CamProgram } from '../ir/cam-ir.js';
import {
  DIALECT_DESCRIPTORS,
  OR08_DEFAULT_OWNER_NOTE,
  OR08_REFERENCE_BANNER,
  POST_DIALECT_ORDER,
  type BackPlotReconstructedPoint,
  type BackPlotVerificationReport,
  type PostDialectId,
  type PostProcessOptions,
  type PostProcessOutput,
  type PostProcessor,
} from './dialects.js';
import { format4dp, runPostProcessor, validateProgramForDialect } from './gcode-core.js';
import { backPlotAndVerifyPostOutput } from './backplot-verifier.js';

export {
  OR08_DEFAULT_OWNER_NOTE,
  OR08_REFERENCE_BANNER,
  POST_DIALECT_ORDER,
  format4dp,
  backPlotAndVerifyPostOutput,
  type BackPlotReconstructedPoint,
  type BackPlotVerificationReport,
  type PostDialectId,
  type PostProcessOptions,
  type PostProcessOutput,
  type PostProcessor,
};

function makePost(dialect: PostDialectId): PostProcessor {
  const d = DIALECT_DESCRIPTORS[dialect];
  return Object.freeze({
    dialect: d.dialect,
    displayName: d.displayName,
    defaultExtension: d.defaultExtension,
    supportedAxisTiers: d.supportedAxisTiers,
    validateProgram: (p: CamProgram, opts: PostProcessOptions): readonly string[] =>
      validateProgramForDialect(p, { ...opts, dialect }),
    postProcess: (p: CamProgram, opts: PostProcessOptions): PostProcessOutput =>
      runPostProcessor(p, { ...opts, dialect }),
  });
}

export const POST_PROCESSORS: Readonly<Record<PostDialectId, PostProcessor>> = Object.freeze({
  'haas-ngc': makePost('haas-ngc'),
  'linuxcnc-pathpilot': makePost('linuxcnc-pathpilot'),
  grbl: makePost('grbl'),
  'mach3-4': makePost('mach3-4'),
  fanuc: makePost('fanuc'),
  'siemens-sinumerik': makePost('siemens-sinumerik'),
  'heidenhain-tnc': makePost('heidenhain-tnc'),
  'hpgl-plt': makePost('hpgl-plt'),
});

export function getPostProcessor(dialect: PostDialectId): PostProcessor {
  return POST_PROCESSORS[dialect];
}

export function postProcessCamProgram(program: CamProgram, options: PostProcessOptions): PostProcessOutput {
  return POST_PROCESSORS[options.dialect].postProcess(program, options);
}
