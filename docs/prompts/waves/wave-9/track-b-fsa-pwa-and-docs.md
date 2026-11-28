# Wave 9 Phase 9A — Track B (`W9-FSA-PWA-DOCS`, `feat/wave-9-track-b`) — Progressive File System Access API, Hardened PWA, Zero-Dep Loopback Server & `v1.0.0-rc.1` Docs

## Context
Read these files before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; local-first zero-account offline PWA)*
- `docs/architecture/MEASUREMENT-KIT.md` *(Tests 1–6 — cite accurately in `docs/USER-GUIDE.md`)*
- `docs/decisions/019-v1-production-hardening-p18-reclamation-and-wave-9-architecture.md` *(§2 Phase 9A Track B & License Honesty Lock)*
- `docs/research/R12-wave-9-daily-shop-ux-fsa-pwa-and-v1-release.md` *(§3.3A `LocalFileIoController` + `navigator.webdriver` guard; §3.3B `192/512` PNG + `manifest.json` `file_handlers` + `pwa-sw-plugin.ts`; §3.3C `scripts/serve-dist.mjs`; §4.1–§4.2 honest license lock & `README.md`/`CHANGELOG.md`/`docs/USER-GUIDE.md` outlines)*
- `docs/analysis/A5-wave-9-p18-reclamation-calibration-and-v1-packaging.md` *(§5.4 Track C/Packaging Brief `H5` verification gate)*
- `docs/prompts/waves/wave-9/WAVE-9-MANIFEST.md` *(Phase 9A Disjoint File Ownership `A ∩ B = ∅`)*

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-9-track-b` (branched off post-Stage-0 `main` at `<= 475,000 B`, `workspace: "share"`).
- **Slice Class:** `infra/docs` *(zero edits to `main.ts`, `ribbon.ts`, `styles.css`, `worker/*`, `package.json`, or `docs/handson/goldens/**`!)*.
- **Context Budget:** Target `42–55%` context; hard stop & clean WIP handoff at `70%` (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-9-track-b.md`).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/app/src/persistence/file-io.ts` *(new, `<= 1.4 KB` Br11)*
  - `packages/app/public/manifest.json`
  - `packages/app/public/icon-192.png` *(new)*
  - `packages/app/public/icon-512.png` *(new)*
  - `packages/app/pwa-sw-plugin.ts`
  - `scripts/serve-dist.mjs` *(new)*
  - `README.md` *(new)*
  - `CHANGELOG.md` *(new)*
  - `docs/USER-GUIDE.md` *(new)*
  - `packages/app/tests/file-io.test.ts` *(new)*
  - `packages/app/tests/serve-dist.test.ts` *(new)*
  - `packages/app/tests/pwa-sw.test.ts`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-9-track-b.md`
- **Forbidden Files (enforces `A ∩ B = ∅` & Coordinator-only close-out):** `packages/app/src/{main,styles}.*`, `packages/app/src/ui/**`, `packages/app/src/worker/**`, `packages/app/src/persistence/{autosave-store,shop-calibration-store}.ts`, `packages/app/e2e/**`, `packages/app/handson/**`, `docs/handson/**`, root `package.json`, `package-lock.json`, `packages/*/package.json`, `scripts/check-bundle-size.mjs`, `packages/{kernel,interchange,leather,horology,assembly,cam}/**`, `docs/{architecture,decisions,benchmarks,roadmap,prompts}/**`, `docs/handoffs/CURRENT-STATE.md`, `LICENSE*`.

---

## Goal
Based on the architecture, specs, and disjoint file boundaries above, deliver the standalone local-first `v1.0.0-rc.1` distribution & file-I/O stack: `packages/app/src/persistence/file-io.ts` (progressive FSA API + Shop Output Folder + drag-drop + `launchQueue` + `navigator.webdriver` Blob fallback), hardened PWA `manifest.json` (`192×192`/`512×512` PNG + `file_handlers`) & `pwa-sw-plugin.ts` precaching, zero-dependency loopback COOP/COEP server `scripts/serve-dist.mjs`, and honest, jargon-free user documentation (`README.md`, `CHANGELOG.md`, `docs/USER-GUIDE.md`) ready for Track C wiring and Wave 9 Close.

## Technical Specification

1. **Progressive File System Access Controller (`packages/app/src/persistence/file-io.ts`, `R12` §3.3A, `<= 1.4 KB` Br11):**
   - Implement `createLocalFileIoController(deps?)` adhering strictly to `LocalFileIoController` (`R12` §3.3A): feature-detect `showOpenFilePicker`, `showSaveFilePicker`, and `showDirectoryPicker`; remember active `FileSystemFileHandle` for in-place `Ctrl+S` overwrite (`clearActiveFileHandle()` on New Document); support `selectShopOutputFolder()` (`readwrite` permission verification) and `writeExportArtifact(filename, payload, mimeType, filter?)` preserving byte-for-byte `K-08` integrity; export a lean drag-and-drop `.sjcad.json` helper & `attachLaunchQueueConsumer(onFile)` wrapper.
   - **Deterministic Playwright Fallback:** When `navigator.webdriver === true` OR FSA APIs are absent, route `saveDocument`/`writeExportArtifact` transparently to Blob download (`method: 'blob-download'`) so zero native OS dialogs ever hang E2E tests. Handle `AbortError` cleanly (`method: 'cancelled'`, zero throws). Zero `@sjcad/*` runtime imports.

2. **Hardened PWA Manifest, Raster PNG Icons & SW Precache (`packages/app/public/`, `packages/app/pwa-sw-plugin.ts`, `R12` §3.3B):**
   - Generate clean, deterministic `icon-192.png` (`192×192`) and `icon-512.png` (`512×512`) matching `icon.svg` (isometric blue cube on `#13171e` tile; zero extra runtime deps).
   - Update `packages/app/public/manifest.json` (`id: "/"`, `description`, `icon.svg` + `192×192` & `512×512` `any maskable` PNGs, and `file_handlers` accepting `.sjcad.json`).
   - Update `packages/app/pwa-sw-plugin.ts` to add `'/icon-192.png'`, `'/icon-512.png'` to `CORE_PRECACHE_URLS` and `'.png'` to `PRECACHE_EXTENSIONS` (`dist/sw.js < 5,000 B`); update `packages/app/tests/pwa-sw.test.ts` to verify PNG precaching.

3. **Zero-Dependency Local Production Server (`scripts/serve-dist.mjs`, `R12` §3.3C, `+0 B` App JS):**
   - Node `>= 22` built-ins only (`node:http`, `node:fs`, `node:path`, `node:child_process`); CLI `--port` (default `4173`), `--host` (default `127.0.0.1`), `--open`.
   - Enforce strict path-traversal jail (`403 Forbidden` outside `packages/app/dist`), exact MIME map (`.wasm` -> `application/wasm`), mandatory isolation headers on every response (`Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp`, `Cross-Origin-Resource-Policy: same-origin`, `X-Content-Type-Options: nosniff`), immutable cache on `/assets/*` & `no-cache` on `/index.html`/`/sw.js`/`/manifest.json`, Secure Context console warning for non-loopback `--host`, exit `1` if `dist/index.html` is missing, and clean `SIGINT`/`SIGTERM` shutdown.

4. **`v1.0.0-rc.1` User Documentation (`README.md`, `CHANGELOG.md`, `docs/USER-GUIDE.md`, `R12` §4.1–§4.2, `+0 B` App JS):**
   - Author concise, shop-operator-friendly `README.md`, Keep-a-Changelog `CHANGELOG.md` (`[1.0.0-rc.1] - 2026-11-28`), and `docs/USER-GUIDE.md` covering all 9 workbench tabs, precision profiles (`horology`/`machining`/`leather`), Leather/Machinery/Horology/CAM workflows, `MEASUREMENT-KIT.md` Tests 1–6, FSA/PWA/offline usage, and keyboard shortcuts.
   - **License Honesty Lock:** Do NOT create `LICENSE*` or fabricate MIT/Apache/GPL! State explicitly that no public OSS license is declared (all rights reserved to owner) while attributing upstream runtime dependencies (`occt-wasm`/OCCT `LGPL-2.1-only` w/ exception, `Three.js` `MIT`, `clipper2-ts` `BSL-1.0`). Cite only verified metrics (`97/112` scorecard, honest `DECLARED-GAP`s & `reference-default` warnings).

5. **Unit Tests (`packages/app/tests/{file-io,serve-dist}.test.ts`):**
   - `file-io.test.ts`: Mock `window` FSA pickers, in-place handle overwrite, `showDirectoryPicker` write + denied-permission Blob fallback, `AbortError` -> `'cancelled'`, `navigator.webdriver === true` Blob routing, and byte-exact `Uint8Array`/string fidelity.
   - `serve-dist.test.ts`: Spawn `scripts/serve-dist.mjs` on `--port 0`, verify `200 OK` on `/` and `.wasm`, exact `COOP`/`COEP`/`CORP` + `application/wasm` headers, and `403` on `/../package.json`.

## Non-Goals
- Do not modify `main.ts`, `ribbon.ts`, `styles.css`, `package.json`, `package-lock.json`, `scripts/check-bundle-size.mjs`, or any golden PNG.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
node scripts/check-bundle-size.mjs
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-9-track-b.md` (`SESSION-REPORT-TEMPLATE.md`). PR merges ONLY with **BOTH** `@jay` (`CERTIFIED PASS`) AND `@hamilton` (Brief `H5` `A5` §5.4 `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run verify` passes (`0` errors/warnings/skipped, `E-01` offline PWA PASS with `192/512` PNG precache); `file-io.test.ts` and `serve-dist.test.ts` pass 100%; `check-bundle-size.mjs` reports `<= Stage0 + 4,000 B` across `3` `.js` assets and `dist/sw.js < 5,000 B`; and `README.md`/`CHANGELOG.md`/`docs/USER-GUIDE.md` pass honest-metrics & License Honesty Lock audit by **both `@jay` and `@hamilton`**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Track B's Owned Allowlist (`A ∩ B = ∅`, `0` edits to `main.ts`/`ui/**`/`worker/**`/`package.json`/`LICENSE*`).
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `scripts/serve-dist.mjs` rejects `/../package.json` with `403`, exits `1` when `dist/index.html` is absent, and emits a Secure Context warning on `--host 0.0.0.0`; `file-io.ts` cleanly returns `{ method: 'cancelled' }` on `AbortError` and falls back to Blob when directory permission is denied or `navigator.webdriver === true`.
