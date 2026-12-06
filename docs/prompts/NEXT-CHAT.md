# SJ Cad — Single Canonical Next-Chat Pointer (`docs/prompts/NEXT-CHAT.md`)

> **Rule (`.agents/rules/04-next-chat-prompt.md`):** This file on `main` is the **sole authoritative launch prompt** for the next primary session. Start every new primary chat with:
> `Run docs/prompts/NEXT-CHAT.md on SJ Cad.`

---

## Active Queue Target — **Wave 19 (`v1.8.0`) Planning (`docs/plan-wave-19`)**

- **Base Branch / Verified Tag:** `origin/main` at **`v1.7.0`** (`chore/wave-18-close`, integrated code commit `9922e03`, release commit `c6870ce`, `P-18 = 484,742 B <= 488,000 B` Stretch [`15,258 B` reserve across `3` `.js` assets; `4,625,179 B` WASM `5.18.6-sjcad.2` `+0 B`; `dist/sw.js = 2,717 B`], `1,134/1,134` Vitest [`191` files], `47/47` Playwright E2E, `17/17` `manual:audit` [`62` `EQ-*`, `"1.7.0"`, `349,142 B`], `95/95` Layer 2 [`01`–`21`, `maxDiff = 0.1347%`], `Q-04 = 10.93 s` [`529` files / `6` groups, `0` warnings], `Q-02 = 89.92%` headless / `94.06%` Tier-A, live `91`-shard `Q-01` `47702255220` [`91/91` PASS, `85,292` mutants, `48.05%` combined, `@sjcad/cam 37.77%`, `6/6` floors `60/45/40/33/61/28` PASS], live 3-OS `E-02` `47702260285` [`3/3 OSes` + `matchesNodeKernel: true`], `108/112` Scorecard [`80/82` Parity, `25/25` Lead `100%`, `H-07 = 0.000045 mm PASS` closing `G-09`, `F-02 = 97.91%`, `X-05 = 97.80%`, `P-07 = 450.155 ms <= 475 ms`], `INBOX.md` empty).
- **CRITICAL WORKSPACE ISOLATION RULE:** `/home/dac/projects/sjcad` still holds archival branch `feat/product-realism-belts-buckles-watches`. **NEVER touch `/home/dac/projects/sjcad`.** Execute all Wave 19 planning work inside a clean worktree branched off `origin/main` (e.g., `/tmp/sjcad-w19-plan` on branch `docs/plan-wave-19`).

## Mission & Founding Fathers Advisory Roster

Run the **Wave 19 (`v1.8.0`) Architecture & Planning Session** using the Founding Fathers Advisory Corps (`@franklin`, `@hamilton`, `@adams`, `@jay`):

1. **Startup Ingestion:** Read `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md`, `docs/benchmarks/SCORECARD.md`, and `docs/handoffs/sessions/2026-12-06-wave-18-close.md`.
2. **Research (`@franklin` -> `docs/research/R22-wave-19-v1-8-scope.md`) & Systems/Hardware Analysis (`@hamilton` -> `docs/analysis/A15-wave-19-p18-and-v1-8-metrology.md`):**
   - **`Q-01` Margin & Upward Floor Ratchets (`91 -> 92` Shards):** Plan proactive 2-way split of `cam-turning-core` (`50.15 min -> ~25 min` on 2-vCPU CI, bringing `92/92` shards `<= 38 min`!) and evaluate safe upward floor ratchets (e.g., `@sjcad/cam 28% -> 35%`, `@sjcad/interchange 45% -> 46%`, `@sjcad/leather 40% -> 41%`, holding `@sjcad/horology` at `33%`).
   - **External Corpus Parity (`F-02` `97.91%` & `X-05` `97.80%` -> `>= 98.5%` / `>= 99%`):** Evaluate lean `INFRA-WASM-3` (`occt-wasm` solid-only BBox / untrimmed STEP `Piston` face repair for `X-05` `00000436` under the `5,000,000 B` WASM cap) OR next pure-TS `+0 B` WASM `F-02`/`X-05` remediation clusters (and inspect `S-05` 5-sample p95 noise vs median stability).
   - **`P-18` Headroom Strategy (`484,742 B`, `15,258 B` reserve):** Evaluate whether Wave 19 needs a light pre-wave trim or fits comfortably below `490,000 B` Target (`<= 495,000 B` Hard Cap) without Stage 0 reclamation.
   - **Next High-ROI Daily-Shop Flagship Vertical:** Compare and select the highest-value `v1.8.0` flagship among:
     - Multi-layer leathercraft / stitching & gusset v2 grounded in `docs/knowledge/` (`OWNER-INPUTS.md`),
     - `D-02` GD&T feature-control frames (datum callouts, flatness/perpendicularity/position tolerances) & multi-sheet PDF 1.4 drawings,
     - `H-07` live-tooling C/Y-axis turning + owner physical lathe calibration profile preset,
     - Or remaining `DECLARED-GAP` / `OR-*` shop capabilities.
3. **Architecture & Wave Manifest (`@adams`):**
   - Author **`docs/decisions/031-wave-19-v1-8-architecture.md`**, **`docs/prompts/waves/wave-19/WAVE-19-MANIFEST.md`** (with mathematical pairwise-disjoint file ownership proof), and bounded per-track briefs (`docs/prompts/waves/wave-19/track-*.md`) embedding mandatory Dual `@jay` + `@hamilton` Brief `H15` sign-off and `P-18` caps.
4. **Verification & Merge (`@jay`):**
   - `@jay` audits `R22`, `A15`, `ADR 031`, `WAVE-19-MANIFEST.md`, and all track briefs for zero allowlist overlaps and zero immutable-lock violations -> open PR `docs/plan-wave-19`, verify Layer 3 CI green, merge to `main`, and advance `docs/prompts/NEXT-CHAT.md` to Wave 19 execution!
