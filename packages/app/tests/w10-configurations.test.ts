import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  exportConfigurationsToCsv,
  generateBeltSizeFamilyConfigurations,
  parseConfigurationsFromCsv,
  type UserParameterSpec,
} from '@sjcad/kernel';
import {
  createLocalFileIoController,
  type FileSystemDirectoryHandleLike,
  type FileSystemFileHandleLike,
} from '../src/persistence/file-io.js';
import {
  deliverBatchExportResult,
  parseConfigurationOverridesInput,
} from '../src/ui/studio-drawer.js';
import type { BatchExportResultPayload } from '../src/worker/protocol.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const APP_SRC_DIR = resolve(__dirname, '..', 'src');
const INTERCHANGE_SRC_DIR = resolve(__dirname, '..', '..', 'interchange', 'src');

function readAppSrc(relPath: string): string {
  return readFileSync(resolve(APP_SRC_DIR, relPath), 'utf8');
}

describe('Wave 10 Track C (W10-BATCH-EXPORT-UI): Configurations CSV/Belt Preset, FSA vs ZIP Routing & Hygiene Guards', () => {
  it('parses semicolon and comma-separated configuration overrides and rejects malformed input', () => {
    const valid = parseConfigurationOverridesInput('W = 42 mm; H = W * 1.2, draftDeg = 2.5 deg');
    expect(valid).toEqual({
      ok: true,
      overrides: {
        W: '42 mm',
        H: 'W * 1.2',
        draftDeg: '2.5 deg',
      },
    });
    expect(parseConfigurationOverridesInput('   ')).toEqual({ ok: true, overrides: {} });
    expect(parseConfigurationOverridesInput('missingEquals').ok).toBe(false);
    expect(parseConfigurationOverridesInput('=42 mm').ok).toBe(false);
    expect(parseConfigurationOverridesInput('W=').ok).toBe(false);
  });

  it('round-trips the 31-size US/EU Belt Family Preset deterministically through CSV import/export', () => {
    const params: readonly UserParameterSpec[] = [
      { name: 'waistSize', expression: '36 in', unit: 'mm' },
      { name: 'beltWidth', expression: '38.1 mm', unit: 'mm' },
      { name: 'buckleFold', expression: '50.8 mm', unit: 'mm' },
      { name: 'tipLength', expression: '139.7 mm', unit: 'mm' },
    ];
    const table = generateBeltSizeFamilyConfigurations({
      systems: ['US', 'EU'],
      waistSizeParameterName: 'waistSize',
      beltWidthParameterName: 'beltWidth',
      beltWidthMm: 38.1,
      buckleFoldParameterName: 'buckleFold',
      tipLengthParameterName: 'tipLength',
      styleLabel: 'Heavy',
    });
    expect(table.rows).toHaveLength(31);
    expect(table.activeConfigurationId).toBe('us-36');

    const csv1 = exportConfigurationsToCsv(table, params);
    const csv2 = exportConfigurationsToCsv(table, params);
    expect(csv1).toBe(csv2);
    expect(csv1.split('\n')[0]).toBe('id,name,beltWidth,buckleFold,tipLength,waistSize,@suppress,description');

    const parsed = parseConfigurationsFromCsv(csv1, params);
    expect(parsed).toHaveLength(31);
    expect(parsed[0]!.id).toBe('us-26');
    expect(parsed[30]!.id).toBe('eu-130');
  });

  it('routes batch export sequentially to FSA Shop Output Folder when selected (zero ZIP download)', async () => {
    const writtenFiles = new Map<string, Uint8Array | string>();
    const blobDownloads: string[] = [];
    const mockDir: FileSystemDirectoryHandleLike = {
      name: 'ShopOutput',
      queryPermission: async () => 'granted',
      getFileHandle: async (name: string): Promise<FileSystemFileHandleLike> => ({
        name,
        getFile: async () => ({ name, text: async () => '' }),
        createWritable: async () => ({
          write: async (data) => {
            writtenFiles.set(name, data instanceof ArrayBuffer ? new Uint8Array(data) : data);
          },
          close: async () => {},
        }),
      }),
    };

    const fileIo = createLocalFileIoController({
      win: {
        showDirectoryPicker: async () => mockDir,
      },
      nav: { webdriver: false },
      blobDownload: (filename) => {
        blobDownloads.push(filename);
      },
    });

    const folder = await fileIo.selectShopOutputFolder();
    expect(folder).toBe('ShopOutput');

    const a1 = new TextEncoder().encode('<svg id="us-32"/>').buffer;
    const a2 = new TextEncoder().encode('{"schemaVersion":"1.0.0"}').buffer;
    const payload: BatchExportResultPayload = {
      zipFilename: 'belt-batch.zip',
      zipBytes: null,
      manifestJson: '{"schemaVersion":"1.0.0"}',
      manifest: {
        schemaVersion: '1.0.0',
        documentName: 'Belt',
        precisionProfile: 'leather',
        configurationCount: 1,
        artifactCount: 1,
        entries: [],
      },
      artifacts: [
        { filename: 'belt/us-32/belt-us-32.svg', mimeType: 'image/svg+xml', bytes: a1 },
        { filename: 'batch-manifest.json', mimeType: 'application/json;charset=utf-8', bytes: a2 },
      ],
    };

    const delivery = await deliverBatchExportResult(fileIo, payload);
    expect(delivery.mode).toBe('shop-folder');
    expect(delivery.writtenCount).toBe(2);
    expect(delivery.summary).toContain('Shop Folder "ShopOutput"');
    expect(blobDownloads).toEqual([]);
    expect([...writtenFiles.keys()]).toEqual(['belt-us-32-belt-us-32.svg', 'batch-manifest.json']);
  });

  it('falls back to a single deterministic .zip download when Shop Output Folder is not selected', async () => {
    const downloads: { readonly filename: string; readonly bytes: number; readonly mimeType: string }[] = [];
    const fileIo = createLocalFileIoController({
      win: null,
      nav: { webdriver: true },
      blobDownload: (filename, payload, mimeType) => {
        downloads.push({
          filename,
          bytes: typeof payload === 'string' ? payload.length : payload.byteLength,
          mimeType,
        });
      },
    });
    expect(fileIo.getShopOutputFolderName()).toBeNull();

    const zipBytes = new Uint8Array([0x50, 0x4b, 0x05, 0x06, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const payload: BatchExportResultPayload = {
      zipFilename: 'lg-1-belt-batch.zip',
      zipBytes: zipBytes.buffer,
      manifestJson: '{}',
      manifest: {
        schemaVersion: '1.0.0',
        documentName: 'LG-1 Belt',
        precisionProfile: 'leather',
        configurationCount: 31,
        artifactCount: 55,
        entries: [],
      },
    };

    const delivery = await deliverBatchExportResult(fileIo, payload);
    expect(delivery.mode).toBe('zip');
    expect(delivery.writtenCount).toBe(1);
    expect(delivery.summary).toContain('lg-1-belt-batch.zip');
    expect(delivery.summary).toContain('31 configs');
    expect(downloads).toEqual([
      {
        filename: 'lg-1-belt-batch.zip',
        bytes: zipBytes.byteLength,
        mimeType: 'application/zip',
      },
    ]);
  });

  it('preserves required Wave 10 testIds, zero M* labels, Single-Side Worker Guard & acyclic @sjcad/interchange', () => {
    const drawerSrc = readAppSrc('ui/studio-drawer.ts');
    const requiredTestIds = [
      'config-active-select',
      'config-id-input',
      'config-overrides-input',
      'config-save-btn',
      'config-import-csv-btn',
      'config-export-csv-btn',
      'config-belt-preset-btn',
      'config-table',
      'batch-export-format-select',
      'batch-export-run-btn',
      'batch-export-status',
    ];
    for (const id of requiredTestIds) {
      expect(drawerSrc, `Missing required data-testid "${id}" in studio-drawer.ts`).toContain(id);
    }

    // Zero uppercase M* milestone labels in studio-drawer.ts
    const strippedDrawer = drawerSrc.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    const forbiddenMilestonePattern =
      /['"`][^'"`]*(?:\bM3\.4[abc]?\b|\bM4(?:\.[1-4])?\b|\bM5\.[1-3]\b|\bM6\.[1-3]\b|\bM7\.[1-3]\b)[^'"`]*['"`]/g;
    expect([...strippedDrawer.matchAll(forbiddenMilestonePattern)]).toEqual([]);

    // 6-package Single-Side Worker Guard in main.ts
    const mainSrc = readAppSrc('main.ts');
    const forbiddenRuntimeImport =
      /^\s*import\s+(?!type\b)[^;]*['"]@sjcad\/(?:interchange|leather|horology|assembly|cam)['"]/gm;
    expect([...mainSrc.matchAll(forbiddenRuntimeImport)]).toEqual([]);

    // Zero @sjcad/leather imports in packages/interchange/src/batch/configuration-batch-export.ts
    const batchSrc = readFileSync(
      resolve(INTERCHANGE_SRC_DIR, 'batch/configuration-batch-export.ts'),
      'utf8',
    );
    expect(batchSrc).not.toContain('@sjcad/leather');
  });
});
