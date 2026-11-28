# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**ALL 7 NORTH STAR MILESTONES `M0`–`M7` `100%` COMPLETE GREEN — Wave 8 PRs #78–#83 Dual Certified `@jay` `CERTIFIED PASS` + `@hamilton` `METROLOGY & CONVERSION CERTIFIED PASS`** — **`689/689`** Vitest across `130` files, **`27/27`** Playwright E2E, **`58/58`** desktop Layer 2 `01`–`12` PASS, **`P-18 = 495,883 B <= 496,000 B`** across strictly `3` `.js` assets [`4,117 B` reserve below immutable `500,000 B`] / `4,620,162 B` WASM / `dist/sw.js = 2,315 B`, V8 headless coverage **`87.67%`** [`@sjcad/cam` `91.92%`], **`97/112` Scorecard `97/97 PASS`** [`72/79` parity, **`24/25` lead**, `regression: PASS`]) | **Base `main`:** clean `main` after `chore/wave-8-close` merge | **Sole Writer:** Primary Coordinator / `@adams` (`@planner`) (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: **Post-Milestone 7 Production Hardening, Owner Hardware Intake & Release v1.0 Planning Review (Founding Fathers Advisory Swarm)**

All 7 milestones (`M0`–`M7`) of `docs/architecture/NORTH-STAR.md` are now **100% implemented, dual-certified, and green on `main`**! Act as the **Post-M7 Review & Planning Coordinator** (`.agents/rules/05-swarm-preference.md`):

1. **Mandatory Startup Reads:**
   - `docs/architecture/NORTH-STAR.md` *(100% immutable!)*, `docs/architecture/OWNER-INPUTS.md`, `docs/architecture/MEASUREMENT-KIT.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md`, `docs/benchmarks/SCORECARD.md` (`97/112` measured), and `docs/handoffs/sessions/2026-11-28-wave-8-close.md`.
2. **Launch Advisory Swarm (`@adams`, `@hamilton`, `@franklin`, `@jay`)** to audit the completed `M0`–`M7` platform and propose a prioritized Post-M7 / v1.0 roadmap for owner sign-off (using `ask_question` with concrete multiple-choice priorities per `.agents/rules/02-interactive-questions.md`):
   - **Owner Physical Shop Calibration Intake (`@hamilton`):** Review all open `TODO-OWNER` items (`OWNER-INPUTS.md` & `MEASUREMENT-KIT.md` Tests 1–5: CO2 laser kerf coupons, DLP resin/casting alloy shrink coupons, Horween/W&C leather stretch & wet-molding coupons, sheet-metal K-factor coupons, `OR-08` purchased CNC model/post verification + `A4` §4.2 CNC air-cut & aluminum test coupon protocol, and FH reply on `NIHSG 20-30` / `AFNOR NF S80-525` horology tables).
   - **Remaining Unmeasured Scorecard & Quality Ratchets (`@jay` + `@hamilton`):** Evaluate closing the remaining non-gap Scorecard metrics:
     - External corpora (`F-02` Fusion 360 Gallery, `X-03` NIST MBE PMI, `X-05` ABC-1000 via `npm run bench:fetch-corpora`),
     - Cross-OS `E-02` determinism artifacts (`darwin` & `win32` alongside existing `linux`),
     - Quality-gate reporting hooks (`Q-01` Phase 2 StrykerJS mutation score, `Q-02` V8 coverage, `Q-04` ESLint, `Q-05` Layer 2 hands-on), and
     - Minor polish items from `docs/prompts/INBOX.md` (e.g., `packages/app/src/ui/cam-panel.ts:38` `'2F Ball' -> '3F Ball'` label sync).
   - **Post-M7 Architecture & v1.0 Packaging (`@adams` + `@franklin`):** Review `G-11` declared gaps (exploded views, design tables/configurations, 3D sketch, direct face edit), `P-18` headroom (`4,117 B` reserve below immutable `500,000 B`), end-to-end 13 Golden Projects (`LG-1..5`, `MG-1..5`, `HG-1..3`) live user-acceptance walkthroughs, and PWA / desktop distribution readiness.
3. **Deliverable:** Present a concise, high-signal executive summary and interactive multiple-choice prioritization (`ask_question`) so the owner selects the exact next workstream before any new code branches start.
