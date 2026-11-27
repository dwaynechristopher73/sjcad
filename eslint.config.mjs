import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
import { eslintBaselineOverrides } from './eslint.baseline.mjs';

const NODE_GLOBALS = {
  AbortController: 'readonly',
  AbortSignal: 'readonly',
  Blob: 'readonly',
  Buffer: 'readonly',
  TextDecoder: 'readonly',
  TextEncoder: 'readonly',
  URL: 'readonly',
  URLSearchParams: 'readonly',
  clearInterval: 'readonly',
  clearTimeout: 'readonly',
  console: 'readonly',
  crypto: 'readonly',
  fetch: 'readonly',
  performance: 'readonly',
  process: 'readonly',
  setInterval: 'readonly',
  setTimeout: 'readonly',
  structuredClone: 'readonly',
};

const TYPE_AWARE_RULES = {
  '@typescript-eslint/no-floating-promises': 'error',
  '@typescript-eslint/no-misused-promises': 'error',
};

function typeAwareBlock(name, files, project) {
  return {
    name,
    files,
    languageOptions: {
      parserOptions: {
        project,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: TYPE_AWARE_RULES,
  };
}

export default defineConfig(
  {
    name: 'sjcad/ignores',
    ignores: [
      '**/dist/**',
      '**/coverage/**',
      '**/playwright-report/**',
      '**/test-results/**',
      '.corpus-cache/**',
      '.stryker-tmp/**',
      'node_modules/**',
      'packages/app/handson-artifacts/**',
      'packages/app/perf-dist/**',
    ],
  },
  {
    name: 'sjcad/typescript-base',
    files: [
      'packages/*/src/**/*.ts',
      'packages/*/tests/**/*.ts',
      'packages/app/e2e/**/*.ts',
      'packages/app/handson/**/*.ts',
      'packages/app/perf/**/*.ts',
      'packages/app/pwa-sw-plugin.ts',
      'packages/app/occt-wasm-vite-plugin.ts',
      'packages/app/three-browser-vite-plugin.ts',
      'packages/app/vite.perf.config.ts',
    ],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    rules: {
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-constant-condition': ['error', { checkLoops: 'allExceptWhileTrue' }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
    },
  },
  typeAwareBlock(
    'sjcad/type-aware/kernel',
    ['packages/kernel/src/**/*.ts', 'packages/kernel/tests/**/*.ts'],
    './packages/kernel/tsconfig.test.json',
  ),
  typeAwareBlock(
    'sjcad/type-aware/interchange',
    ['packages/interchange/src/**/*.ts', 'packages/interchange/tests/**/*.ts'],
    './packages/interchange/tsconfig.test.json',
  ),
  typeAwareBlock(
    'sjcad/type-aware/leather',
    ['packages/leather/src/**/*.ts', 'packages/leather/tests/**/*.ts'],
    './packages/leather/tsconfig.test.json',
  ),
  typeAwareBlock(
    'sjcad/type-aware/horology',
    ['packages/horology/src/**/*.ts', 'packages/horology/tests/**/*.ts'],
    './packages/horology/tsconfig.test.json',
  ),
  typeAwareBlock(
    'sjcad/type-aware/assembly',
    ['packages/assembly/src/**/*.ts', 'packages/assembly/tests/**/*.ts'],
    './packages/assembly/tsconfig.test.json',
  ),
  typeAwareBlock(
    'sjcad/type-aware/cam',
    ['packages/cam/src/**/*.ts', 'packages/cam/tests/**/*.ts'],
    './packages/cam/tsconfig.test.json',
  ),
  typeAwareBlock(
    'sjcad/type-aware/app-src',
    [
      'packages/app/src/**/*.ts',
      'packages/app/pwa-sw-plugin.ts',
      'packages/app/occt-wasm-vite-plugin.ts',
      'packages/app/three-browser-vite-plugin.ts',
    ],
    './packages/app/tsconfig.json',
  ),
  typeAwareBlock(
    'sjcad/type-aware/app-worker',
    ['packages/app/src/worker/cad.worker.ts'],
    './packages/app/tsconfig.worker.json',
  ),
  typeAwareBlock(
    'sjcad/type-aware/app-tests',
    ['packages/app/tests/**/*.test.ts'],
    './packages/app/tsconfig.test.json',
  ),
  typeAwareBlock(
    'sjcad/type-aware/app-e2e',
    ['packages/app/e2e/**/*.ts'],
    './packages/app/tsconfig.e2e.json',
  ),
  typeAwareBlock(
    'sjcad/type-aware/app-handson',
    ['packages/app/handson/**/*.ts'],
    './packages/app/tsconfig.handson.json',
  ),
  typeAwareBlock(
    'sjcad/type-aware/app-perf',
    ['packages/app/perf/**/*.ts', 'packages/app/vite.perf.config.ts'],
    './packages/app/tsconfig.perf.json',
  ),
  {
    name: 'sjcad/mjs-scripts',
    files: [
      'scripts/**/*.mjs',
      'packages/kernel/scripts/**/*.mjs',
      'eslint.config.mjs',
      'eslint.baseline.mjs',
    ],
    extends: [js.configs.recommended],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: NODE_GLOBALS,
    },
    rules: {
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-constant-condition': ['error', { checkLoops: 'allExceptWhileTrue' }],
      'no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
    },
  },
  ...eslintBaselineOverrides,
);
