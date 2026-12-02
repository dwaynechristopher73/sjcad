# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 13 Stage 0 `#120` `385c71a` + Phase 13A `#122`/`#121`/`#123` `03dba81` + Phase 13B Track D `#125` `8f231f9` `100%` COMPLETE GREEN ON `main`** — `998/998` Vitest [`176` files], `37/37` E2E, `75/75` Layer 2 `01`–`16` [`6/6 PROVED_FAIL` on Script `16`], `Q-02` PASS, `Q-04` `4` lint groups `0` warnings, **`P-18 = 492,729 B <= 495,000 B`** [`7,271 B` reserve below `500,000 B`, `3` `.js` assets, `4,620,162 B` WASM `+0 B`, `dist/sw.js = 2,717 B`], `INBOX` empty) | **Base `main`:** clean `main` post-`chore/wave-13-13b-checkpoint` merge (atop `8f231f9`) | **Sole Writer:** Primary Coordinator / `@adams` (`@planner`) (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: **Execute Wave 13 Stage Close (`chore/wave-13-close` -> release tag `v1.2.0`)**

Act as the **Wave 13 Stage Close Coordinator** following [`AGENTS.md`](../../AGENTS.md), [ADR 025](../decisions/025-wave-13-v1-2-architecture.md), [`WAVE-13-MANIFEST.md`](./waves/wave-13/WAVE-13-MANIFEST.md) §3.1 Merge 6, [A9](../analysis/A9-wave-13-p18-headroom-and-v1-2-metrology.md) (**Brief `H9` `H9-T7`**), [ADR 011](../decisions/011-competitive-benchmark-architecture.md), [ADR 013](../decisions/013-test-strength-gates.md), and [`.agents/rules/05-swarm-preference.md`](../../.agents/rules/05-swarm-preference.md):

1. **Mandatory Startup Reads & Worktree Isolation:**
   - Read `docs/architecture/NORTH-STAR.md` *(100% immutable!)*, `docs/handoffs/CURRENT-STATE.md`, `docs/handoffs/sessions/2026-12-02-wave-13-track-d.md`, `docs/prompts/INBOX.md`, and `docs/prompts/waves/wave-13/WAVE-13-MANIFEST.md` §3.1 Merge 6.
   - **Workspace Isolation:** Verify `/home/dac/projects/sjcad` branch state before editing; if archival branch `feat/product-realism-belts-buckles-watches` is still checked out there, create a clean isolated worktree under `/tmp/` branched off `main` (`git worktree add -B chore/wave-13-close /tmp/sjcad-w13-close origin/main`). Never touch `/home/dac/projects/sjcad`.
   - **Immutable Locks:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs` (`500,000 B` JS / `5,000,000 B` WASM), `packages/app/handson/harness.ts` (`0.15` / `0.005`), `packages/app/pwa-sw-plugin.ts`, `wasm/**` (`occt-wasm@5.18.6-sjcad.1`), and `179e171`'s perf-only `{ trackRenderInfo?: boolean }` contract in `three-browser-vite-plugin.ts`.

2. **Execute Wave 13 Stage Close (`chore/wave-13-close` -> tag `v1.2.0`):**
   - **Uncontended Desktop Verification:** Run `npm run verify` (`7/7` TS, `0` lint warnings `< 15 s`, `998/998` Vitest, `P-18 <= 495,000 B` [`3` `.js` assets, `4,620,162 B` WASM `+0 B`, `dist/sw.js <= 2,900 B < 5,000 B`], `37/37` E2E) and `npm run test:coverage` (`Q-02` PASS above all locked floors).
   - **Live `19`-Shard `Q-01` StrykerJS Mutation Run:** Trigger `.github/workflows/mutation.yml` (or run all `19` shards / `79` pure-TS modules) against integrated `main` (`0` runtime errors, all `6` locked floors PASS, `@sjcad/cam` lifted above `25.35%` via `>= 60%` on `cnc-offline-verifier.ts`, `@sjcad/interchange` `>= 55%` on new verify/comp modules) and commit `docs/benchmarks/mutation/<date>-<sha>-summary.json`.
   - **Live 3-OS `E-02` Cross-OS Determinism Run:** Trigger & verify `.github/workflows/cross-os-determinism.yml` (`ubuntu`/`macos`/`windows` `100%` byte-identical `AP214`/`AP242`/`SVG`/`DXF`) and commit `docs/benchmarks/cross-os/e02-summary-<shortSha>.json`.
   - **Desktop Layer 2 (`01`–`16`) & Competitive Benchmark Regression Check:** Run `npm run test:handson` (`75/75 PASS`, `0` hooks, `maxDiff <= 0.005`, commit `docs/handson/reports/latest-handson-summary.json`) and uncontended `npm run bench -- --check-regression` vs `v1.1.0` (`179e171`, `0` regressions, `P-01 <= 1.0 s`, `S-06 <= 50 ms`, `P-17 = 0`).
   - **Uniform `1.1.0 -> 1.2.0` Release Bump & Docs:** Bump root + `7` workspaces `package.json` + `package-lock.json` (`npm install --package-lock-only`, `0` dep changes), update `CHANGELOG.md`, `README.md`, `docs/USER-GUIDE.md`, `docs/benchmarks/SCORECARD.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/handoffs/sessions/2026-12-02-wave-13-close.md`, and advance `docs/prompts/NEXT-CHAT.md` to the next post-`v1.2.0` milestone.
   - **Mandatory Dual Sign-Off (`@jay` + `@hamilton` `H9-T7`) & Release Tag:** Obtain independent **`@jay`** (`CERTIFIED PASS`) AND **`@hamilton`** Brief `H9` **`H9-T7`** (`METROLOGY & CONVERSION CERTIFIED PASS`) Sign-Off, open & merge `chore/wave-13-close` after Layer 3 CI green, and cut/push annotated release tag **`v1.2.0`**.
