# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 1 100% CLOSED GREEN** on `main` `169f5dc`, PRs #30–#34) | **Base `main`:** clean `main` (`169f5dc` + close-out docs commit) | **Sole Writer:** Primary Coordinator / `@planner` (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: Execute **`INFRA-BENCH-3`** (Lightweight PWA Offline Service Worker & Desktop Viewport/Worker Perf Suite)

Wave 1 Multi-Team Mode is 100% complete and closed on `main` (`169f5dc`, PR #34 CI Run [`45823826948`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45823826948) `SUCCESS`: `coverage` `2m24s` + `verify` `8m16s`, `@verifier` `PASS`; **`51/112` measured**, **Parity `38/79`**, **Lead `12/25`**, `408/408` Vitest, `12/12` Playwright E2E, `P-18` `0.264 MB` JS / `4.739 MB` WASM).

Execute **`INFRA-BENCH-3`** on branch **`feat/infra-bench-3-pwa-and-viewport-perf`** per the full bounded brief in **`docs/prompts/queued-infra-bench-3.md`**:

1. **Mandatory Startup Reads:** `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md`, `docs/prompts/queued-infra-bench-3.md`, `docs/decisions/011-competitive-benchmarks-and-parity-gates.md`, and `docs/decisions/013-test-strength-gates.md`.
2. **Scope Summary (see `docs/prompts/queued-infra-bench-3.md` for exact file ownership & acceptance criteria):**
   - **Zero-Bloat PWA Offline Service Worker (`E-01`):** Minimal `manifest.json` + `icon.svg` + custom build-time Vite SW plugin (`pwa-sw-plugin.ts`, zero new runtime npm deps), `register-sw.ts`, Node unit tests (`pwa-sw.test.ts`), and Playwright offline reload + offline CAD mutation/STEP E2E (`e2e/pwa-offline.spec.ts` titled `E-01`).
   - **Desktop Viewport & Web Worker Perf Suite (`packages/app/perf/`):** Opt-in `?sjcad_perf=1` Web Performance API marks (zero `window.__*` globals) + dedicated zero-bloat `vite.perf.config.ts` viewport stress entry (excluded from `packages/app/dist/`) measuring 1 warm-up + `>= 5` runs for `P-01` (`<= 2,500 ms`; note `<= 1,500 ms` ratchet check), `P-02` Browser Worker (`<= 800 ms`), `P-09` (`>= 60 FPS` at `>= 1M` tris, desktop GPU only), `P-10` & `A-03` (`>= 30 FPS` at 500 instances / `5M` tris synthetic proxy, desktop GPU only), `P-11` (`<= 16 ms` face/edge hover pick), `P-17` (`0` main-thread long tasks `> 50 ms`), and real Linux Chromium-vs-Node SHA-256 artifact for `E-02` (`docs/benchmarks/cross-os/`).
   - **Headless Comparator & Runner Ingestion (`packages/kernel`):** `cross-os-determinism.ts` (`compareCrossOsDeterminismReports`, keeping `E-02` honestly `not yet measured` until macOS & Windows digests join Linux), `run-benchmarks.mjs` ingestion (including `E-01`, `gpuRenderer`/`browser` fingerprint, and strict hardware-GPU vs CI/SwiftShader guard), and `bench-browser-ingest.test.ts`.
3. **Mandatory 3-Layer QA Gate (ADR `009` / `013`):**
   - **Layer 1:** `npm run verify` (`0` ESLint warnings, `P-18 <= 0.5 MB` JS + `<= 5.0 MB` WASM, `E-01` offline E2E pass), desktop `npm run bench` (updating `SCORECARD.md` & `docs/benchmarks/results/`, preserving `P-03 <= 50 ms`, `P-07 <= 1,100 ms`, `S-05 <= 4/16 ms`, `P-13` `0` leaks), plus `npm run bench -- --no-write --host-class=ci --skip-e2e` proving clean CI GPU skip.
   - **Layer 2 (`UI-touching`):** Desktop `npm run test:handson -- --trace` across scripts `01`–`05` confirming **`27/27 PASS` at `0.0000%` diff** with `0` golden modifications and committed report in `docs/handson/reports/`.
   - **Layer 3 & Close-Out:** Independent `@verifier` `PASS`, GitHub Actions CI (`coverage` + `verify`) green on PR & `main`, merge to `main`, update `CURRENT-STATE.md` / `MASTER-ROADMAP.md` / `INBOX.md` / session handoff, and advance `docs/prompts/NEXT-CHAT.md` cleanly to the next queued milestone (`M3.4b` or Wave 2 per `@planner`).
