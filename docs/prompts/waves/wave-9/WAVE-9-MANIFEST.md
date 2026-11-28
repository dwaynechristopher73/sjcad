# Wave 9 Manifest — `v1.0.0-rc.1` Production Hardening: Immutable `P-18` Reclamation, Metrology & `ShopCalibrationProfile` (`W9-METROLOGY-CALIBRATION`), Progressive FSA / PWA / Docs (`W9-FSA-PWA-DOCS`), and First-Class 9-Tab Ribbon Workbench (`W9-RIBBON-UX-AND-V1-WIRE`)

- **Wave ID:** `wave-9`
- **Architecture Contract:** [ADR 019](../../../decisions/019-v1-production-hardening-p18-reclamation-and-wave-9-architecture.md), [A5](../../../analysis/A5-wave-9-p18-reclamation-calibration-and-v1-packaging.md), [R12](../../../research/R12-wave-9-daily-shop-ux-fsa-pwa-and-v1-release.md), [MEASUREMENT-KIT.md](../../../architecture/MEASUREMENT-KIT.md) (Tests 1–6), [ADR 009](../../../decisions/009-live-browser-and-ci-verification.md), [ADR 011](../../../decisions/011-competitive-benchmarks-and-parity-gates.md), [ADR 012](../../../decisions/012-multi-team-wave-architecture.md), [ADR 013](../../../decisions/013-test-strength-gates.md), [ADR 018](../../../decisions/018-m7-2-5axis-m7-3-posts-and-wave-8-architecture.md), and [`.agents/rules/05-swarm-preference.md`](../../../../.agents/rules/05-swarm-preference.md).
- **Prerequisite Base:** Clean green `main` (`3bfa14d`, `M0`–`M7` `100%` complete, `689/689` Vitest, `27/27` E2E, `58/58` Layer 2 `01`–`12`, `97/112` scorecard `97/97 PASS`, `P-18 = 495,883 B` App JS / `4,620,162 B` WASM), `docs/plan-wave-9` merge, **AND** mandatory Stage 0 Seam Prep PR (`chore/wave-9-seam-prep`) merged green on `main` (**`P-18 <= 475,000 B`** across strictly `3` `.js` assets, **`58/58` Layer 2 `01`–`12` `0.0000%` diff**, zero UX changes, Dual `@jay` + `@hamilton` Brief `H5` PASS) before Phase 9A builder worktrees branch.
- **Default Execution Mode:** **Staged Mode A — Native Mega-Swarm** per ADR `019` §2 & `.agents/rules/05-swarm-preference.md`:
  - **Stage 0 (`chore/wave-9-seam-prep`):** `@washington` executes [pre-wave-9-seam-prep.md](./pre-wave-9-seam-prep.md) -> Dual `@jay` + `@hamilton` Brief `H5` PASS -> merge to `main`.
  - **Phase 9A (Parallel Disjoint Feature Core — `A ∩ B = ∅`):** Spawn `washington-track-a` (`W9-METROLOGY-CALIBRATION`) and `washington-track-b` (`W9-FSA-PWA-DOCS`) concurrently in isolated `workspace: "share"` worktrees off post-Stage-0 `main` -> Dual `@jay` + `@hamilton` Brief `H5` PASS + Layer 3 CI -> merge `Track A -> Track B` onto `main`.
  - **Phase 9B (Sole Ribbon, Wiring & Atomic Layer 2 Re-Baseline Integrator):** Immediately after Phase 9A merges onto `main`, spawn `washington-track-c` (`W9-RIBBON-UX-AND-V1-WIRE`) in `workspace: "share"` off updated `main` -> wires live Track A `CalibrationPanel` + Track B `file-io.ts`, ships 9-tab first-class Ribbon Workbench, updates E2E/hands-on scripts, executes ONE atomic Layer 2 golden re-baseline (`01`–`13`, `PROVED_FAIL`), holds **`P-18 <= 492,000 B`** -> Dual `@jay` + `@hamilton` Brief `H5` PASS + Layer 3 CI -> merge to `main`.
  - **Stage Close (`chore/wave-9-close`):** Coordinator bumps all 8 `package.json` files `0.0.1 -> 1.0.0-rc.1` (+ `package-lock.json`), adds root `"start": "node scripts/serve-dist.mjs"`, cleans 4 minor doc-hygiene items, runs full desktop verification + scorecard + coverage + Layer 2, obtains Dual `@jay` + `@hamilton` Brief `H5` PASS, closes INBOX `#27`, and advances `NEXT-CHAT.md` to Wave 10.
- **Mandatory Dual Build-Gate Sign-Off (`@jay` + `@hamilton` Brief `H5`):** NO Wave 9 PR merges onto `main` without **BOTH** `@jay` (`CERTIFIED PASS`) AND `@hamilton` (Pillar 3 Brief `H5` `METROLOGY & CONVERSION CERTIFIED PASS`, `A5` §5).

---

## 1. Stage & Track Summary and Hard Exit Gates

| Stage / Track | Slice ID | Class | Branch | Primary Scope | Hard `P-18` Cap (Br11) | Key ADR 011 / 019 / Metrology Gates | Target Context | Brief |
| :--- | :--- | :---: | :--- | :--- | :---: | :--- | :---: | :--- |
| **Stage 0** | `PRE-WAVE-9-SEAM-PREP` | `UI-touching` *(refactor-only)* | `chore/wave-9-seam-prep` | `three-browser-vite-plugin.ts` (`Lever 1R`), `panel-helpers.ts` + UI consolidation (`P1`), `cad.worker.ts` dedup + `withActiveDocumentSolidShape` (`P2`) | **`<= 475,000 B`** (`>= 25 KB` reserve, `3` `.js` assets) | `0` edits to `scripts/check-bundle-size.mjs`; `0` WASM rebuild (`4,620,162 B`); `dist/sw.js < 5,000 B`; **`58/58` Layer 2 `01`–`12` at `0.0000%` golden diff**; `P-13 = 0`, `P-17 = 0`, `E-01`/`E-03`/`E-05` PASS; Dual `@jay`+`@hamilton` PASS | `~50–62%` | [pre-wave-9-seam-prep.md](./pre-wave-9-seam-prep.md) |
| **Phase 9A — Track A** | `W9-METROLOGY-CALIBRATION` | `UI-touching` *(panel/worker)* | `feat/wave-9-track-a` | `shop-calibration-store.ts`, `calibration-panel.ts`, `{cam,machinery,horology}-panel.ts`, `worker/{protocol,cad.worker,cad-client}.ts` | **`<= Stage0 + 11,000 B`** (`3` `.js` assets) | All 5 loose ends closed (`cam-panel.ts:38` `'3F Ball'` + 1:1 tool test, `mach-sm-kfactor-override` `U-07 <= 1e-6 mm` + Test 5 badge, silent `1.5 mm` clamp removed w/ 400-pass warning cap, active B-Rep `3d-parallel`/`5-axis-swarf` + optional `geometrySource?` fields & hidden-when-clean badge, Wave 6–8 `mm`/`µm`/`in` sync `<= 1e-12 mm`), `M*` label scrub on `{cam,machinery,horology}-panel.ts`, `ShopCalibrationProfileV1` (`schemaVersion: '1.0.0'`, bounds + `K-08`), `P-13 = 0`, Layer 2 **`01`–`09` (`46/46` untouched `0.0000%` PASS)** + full functional/E2E & full-size PNG check of `10`–`12` (`01`–`13` golden refresh deferred to Track C); Dual `@jay`+`@hamilton` PASS | `~52–62%` | [track-a-metrology-and-calibration.md](./track-a-metrology-and-calibration.md) |
| **Phase 9A — Track B** | `W9-FSA-PWA-DOCS` | `infra/docs` | `feat/wave-9-track-b` | `persistence/file-io.ts`, `public/{manifest.json,icon-192.png,icon-512.png}`, `pwa-sw-plugin.ts`, `scripts/serve-dist.mjs`, `README.md`, `CHANGELOG.md`, `docs/USER-GUIDE.md` | **`<= Stage0 + 4,000 B`** (`+0 B` until 9B; `sw.js < 5,000 B`) | FSA `showOpenFilePicker`/`showSaveFilePicker`/`showDirectoryPicker` + drag-drop + `launchQueue` + `navigator.webdriver` Blob fallback; `192/512` PNG + `file_handlers` precached (`E-01` PASS); zero-dep loopback COOP/COEP server (`403` traversal jail, `application/wasm`); honest license lock (zero fabricated OSS license); Dual `@jay`+`@hamilton` PASS | `~42–55%` | [track-b-fsa-pwa-and-docs.md](./track-b-fsa-pwa-and-docs.md) |
| **Phase 9B — Track C** | `W9-RIBBON-UX-AND-V1-WIRE` | **`UI-touching`** *(sole Ribbon/`main.ts`/Golden owner)* | `feat/wave-9-track-c` | `state.ts`, `ribbon.ts`, `styles.css`, `main.ts`, updated E2E/hands-on + `13-w9-daily-shop-ux`, atomic `01`–`13` goldens | **`<= 492,000 B`** (`>= 8 KB` margin below `500,000 B`, `3` `.js` assets) | First-class 9-tab Ribbon (`SOLID..EXPORT`), all 5 overflow strips & `M*` labels deleted, unique `data-testid`s preserved, live Track A `CalibrationPanel` + global `displayUnit` & Track B `file-io.ts` wired in `main.ts`, atomic Layer 2 golden re-baseline (`01`–`13` PASS + `PROVED_FAIL`, `0` `window.__*` hooks), `E-01`/`E-03`/`E-05`/`P-13 = 0`/`P-17 = 0`; Dual `@jay`+`@hamilton` PASS | `~55–64%` *(clean `9B-a`/`9B-b` valve at `70%`)* | [track-c-ribbon-ux-and-v1-wire.md](./track-c-ribbon-ux-and-v1-wire.md) |

---

## 2. Disjoint File Ownership Matrix (Zero Pairwise Overlap Proven: `A ∩ B = ∅`, Phase 9B Runs Post-9A)

Every path below belongs to **at most one** parallel track in Phase 9A (`A ∩ B = ∅`). Any edit outside a track's allowlist fails pre-merge `@jay` audit.

| Track | Owned Source & Asset Allowlist | Owned Test, Docs, Golden & Handoff Allowlist |
| :--- | :--- | :--- |
| **Stage 0** (`PRE-WAVE-9-SEAM-PREP`, before Phase 9A) | `packages/app/three-browser-vite-plugin.ts`<br>`packages/app/src/ui/{panel-helpers,studio-drawer,property-manager,property-manager-construct,property-manager-m34c,ribbon,machinery-panel,horology-panel,surface-analysis-panel,assembly-panel,cam-panel,m3-construct-drafts,m34c-drafts,m3-dressing-drafts}.ts`<br>`packages/app/src/worker/cad.worker.ts`<br>*(optional `P3b` ONLY if needed to hit `<= 475,000 B`: `packages/kernel/src/sketch/sketch-spline.ts` + subpath export)* | `packages/app/tests/w9-seam-prep.test.ts` *(optional)*<br>`docs/handoffs/sessions/*-pre-wave-9-seam-prep.md` |
| **Phase 9A — Track A** (`W9-METROLOGY-CALIBRATION`) | `packages/app/src/persistence/shop-calibration-store.ts` *(new)*<br>`packages/app/src/ui/calibration-panel.ts` *(new)*<br>`packages/app/src/ui/{cam-panel,machinery-panel,horology-panel}.ts`<br>`packages/app/src/worker/{protocol,cad.worker,cad-client}.ts` | `packages/app/tests/w9-metrology-calibration.test.ts` *(new)*<br>`packages/app/e2e/w9-metrology-calibration.spec.ts` *(new)*<br>`docs/handoffs/sessions/*-wave-9-track-a.md` |
| **Phase 9A — Track B** (`W9-FSA-PWA-DOCS`) | `packages/app/src/persistence/file-io.ts` *(new)*<br>`packages/app/public/{manifest.json,icon-192.png,icon-512.png}`<br>`packages/app/pwa-sw-plugin.ts`<br>`scripts/serve-dist.mjs` *(new)* | `README.md` *(new)*, `CHANGELOG.md` *(new)*, `docs/USER-GUIDE.md` *(new)*<br>`packages/app/tests/{file-io,serve-dist}.test.ts` *(new)*<br>`packages/app/tests/pwa-sw.test.ts`<br>`docs/handoffs/sessions/*-wave-9-track-b.md` |
| **Phase 9B — Track C** (`W9-RIBBON-UX-AND-V1-WIRE`, post-9A `main`) | `packages/app/src/ui/{state,ribbon}.ts`<br>`packages/app/src/styles.css`<br>`packages/app/src/main.ts`<br>*(label-only `M*` string scrub only, zero logic changes:)* `packages/app/src/ui/{assembly-panel,studio-drawer,surface-analysis-panel,sketch-advanced-popover}.ts` | `packages/app/tests/{w8-ui,ui-state}.test.ts`, `packages/app/tests/w9-ribbon-ux.test.ts` *(new)*<br>`packages/app/e2e/{w5-ui,w6-ui,w7-ui,w8-ui,m4-ui-2}.spec.ts`, `packages/app/e2e/w9-ribbon-and-fsa.spec.ts` *(new)*<br>`packages/app/handson/scripts/{08-*,09-*,10-*,11-*,12-*}.handson.ts`, `packages/app/handson/scripts/13-w9-daily-shop-ux.handson.ts` *(new)*<br>`docs/handson/scripts/13-w9-daily-shop-ux.md` *(new)*<br>`docs/handson/goldens/{01..13}-*/**` *(atomic commit)*<br>`docs/handson/reports/*-wave-9-track-c-*.md`<br>`docs/handoffs/sessions/*-wave-9-track-c.md` |

### Forbidden Shared Files (Coordinator-Only During Wave 9 Tracks A, B & C)
No Wave 9 builder track (`Stage 0`, `A`, `B`, or `C`) may modify:
- `docs/architecture/NORTH-STAR.md` *(immutable charter)*, `docs/architecture/{OWNER-INPUTS,MEASUREMENT-KIT}.md`
- `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`
- `docs/prompts/{NEXT-CHAT,INBOX,active-session}.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/decisions/**`
- Root `package.json`, `package-lock.json`, `packages/*/package.json` *(Coordinator bumps `0.0.1 -> 1.0.0-rc.1` and wires `"start"` strictly in `chore/wave-9-close`!)*
- `scripts/check-bundle-size.mjs` *(100% immutable `500,000 B` JS / `5,000,000 B` WASM caps!)*, `wasm/**`, `.github/**`, `eslint.config.mjs`, `eslint.baseline.mjs`
- `packages/{kernel,interchange,leather,horology,assembly,cam}/**` *(except optional `P3b` in Stage 0 only)*
- `packages/app/{vite.config.ts,vite.perf.config.ts,occt-wasm-vite-plugin.ts,playwright.config.ts}`, `packages/app/perf/**`, `packages/app/handson/harness.ts`
- `docs/handson/goldens/**` *(strictly forbidden during Stage 0, Track A, and Track B; **solely** owned by Track C in Phase 9B!)*

> **Phase 9A Disjointness Proof (`A ∩ B = ∅`):**
> - Set A (`persistence/shop-calibration-store.ts`, `ui/{calibration,cam,machinery,horology}-panel.ts`, `worker/{protocol,cad.worker,cad-client}.ts`, `tests/w9-metrology-calibration.test.ts`, `e2e/w9-metrology-calibration.spec.ts`, `*-wave-9-track-a.md`)
> - Set B (`persistence/file-io.ts`, `public/{manifest.json,icon-192.png,icon-512.png}`, `pwa-sw-plugin.ts`, `scripts/serve-dist.mjs`, `{README,CHANGELOG}.md`, `docs/USER-GUIDE.md`, `tests/{file-io,serve-dist,pwa-sw}.test.ts`, `*-wave-9-track-b.md`)
> - **Intersections:** **`A ∩ B = ∅`**, **`(A ∪ B) ∩ Forbidden = ∅`**, and **`Track C`** branches sequentially after `A` and `B` merge onto `main`.

---

## 3. Staged Merge Order, CI Rules & Wave 9 Close (`chore/wave-9-close`)

0. **Merge 0 — Stage 0 Seam Prep (`chore/wave-9-seam-prep`):** `Lever 1R` + P1 + P2 hitting **`P-18 <= 475,000 B`** (`3` `.js` assets), **`58/58` Layer 2 `01`–`12` `0.0000%` diff**, Dual `@jay` + `@hamilton` Brief `H5` PASS.
1. **Merge 1 — Phase 9A Track A (`feat/wave-9-track-a`, `W9-METROLOGY-CALIBRATION`):** All 5 metrology/unit/stepover/active-B-Rep fixes + `ShopCalibrationProfileV1` store & `CalibrationPanel`, `P-13 = 0`, `<= Stage0 + 11,000 B`, Dual `@jay` + `@hamilton` Brief `H5` PASS.
2. **Merge 2 — Phase 9A Track B (`feat/wave-9-track-b`, `W9-FSA-PWA-DOCS`):** `file-io.ts`, `192/512` PNG + `manifest.json` + `pwa-sw-plugin.ts` (`sw.js < 5,000 B`), `scripts/serve-dist.mjs`, `README.md`/`CHANGELOG.md`/`docs/USER-GUIDE.md` (License Honesty Lock), Dual `@jay` + `@hamilton` Brief `H5` PASS.
3. **Merge 3 — Phase 9B Track C (`feat/wave-9-track-c`, `W9-RIBBON-UX-AND-V1-WIRE`):** Branched off post-Merge-2 `main`; promotes 9-tab Ribbon Workbench, deletes all 5 overflow strips & `M*` labels, wires live Track A `CalibrationPanel` + global `displayUnit` and Track B `file-io.ts` in `main.ts`, updates affected E2E/hands-on scripts + adds Script `13-w9-daily-shop-ux`, executes atomic Layer 2 golden re-baseline (`01`–`13` PASS + `PROVED_FAIL`), holds **`P-18 <= 492,000 B`** (`3` `.js` assets), Dual `@jay` + `@hamilton` Brief `H5` PASS.
4. **Merge 4 — Coordinator Wave 9 Close (`chore/wave-9-close`):**
   - Bump all 8 `package.json` manifests `0.0.1 -> 1.0.0-rc.1` + `npm install --package-lock-only`; add `"start": "node scripts/serve-dist.mjs"` to root `package.json`.
   - Clean 4 doc-hygiene items (`MASTER-ROADMAP.md:82`, `CURRENT-STATE.md` commit SHA, `OWNER-INPUTS.md` §8 "Blocks" -> Post-M7 Shop Calibration, `ADR 011` §8 lifted `P-07` waiver & `occt-wasm@5.18.6-sjcad.1`).
   - Verify `npm run verify`, `npm run test:coverage`, desktop `npm run bench -- --check-regression`, desktop `npm run test:handson` (`01`–`13` PASS), and `node scripts/serve-dist.mjs` smoke; obtain Dual `@jay` + `@hamilton` Brief `H5` PASS (`P-18 <= 492,000 B`).
   - Close INBOX `#27` under `Processed Injected Notes`, refresh `SCORECARD.md`/`CURRENT-STATE.md`/`MASTER-ROADMAP.md`, and advance `docs/prompts/NEXT-CHAT.md` to **Wave 10**.

---

## 4. Staged Mode A Mega-Swarm Launch Plan

- **Stage 0:** Spawn `washington` (`workspace: "share"`) on `chore/wave-9-seam-prep` executing `pre-wave-9-seam-prep.md`, gated by `jay-verifier` + `hamilton-analyst` -> merge to `main`.
- **Phase 9A (`Track A || Track B`):** Spawn `washington-track-a` (`track-a-metrology-and-calibration.md`) and `washington-track-b` (`track-b-fsa-pwa-and-docs.md`) concurrently in `workspace: "share"` off post-Stage-0 `main` -> Dual `jay-verifier` + `hamilton-analyst` -> merge `A -> B`.
- **Phase 9B (`Track C`):** Spawn `washington-track-c` (`track-c-ribbon-ux-and-v1-wire.md`) in `workspace: "share"` off post-9A `main` -> Dual `jay-verifier` + `hamilton-analyst` -> merge `C` -> Coordinator runs `chore/wave-9-close`.

### Optional Mode B (`npm run wave:worktrees`)
```bash
# Phase 9A (after chore/wave-9-seam-prep merges):
npm run wave:worktrees create wave-9 track-a --base main
npm run wave:worktrees create wave-9 track-b --base main
# Phase 9B (after Phase 9A merges):
npm run wave:worktrees create wave-9 track-c --base main
npm run wave:worktrees status
```
