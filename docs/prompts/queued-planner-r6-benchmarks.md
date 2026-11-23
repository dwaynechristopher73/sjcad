# Queued Planner Prompt — R6 Competitive Benchmarks & Parity Gates (`@planner`)

Run this in a fresh Gemini session as `@planner` after committing `docs/research/R6-competitive-benchmarks-and-parity-targets.md`. It follows `02-planner-master.md` and the repo's Gemini calibration (context first, anchor phrase, binary checks). It does not replace `docs/prompts/active-session.md`.

---

## Copy-Ready Prompt

```markdown
## Context
You are operating as the Lead Architecture & Planning Engineer for **SJ Cad** (`@planner`).

Purpose of this cycle: from now on, every slice should ship with hard numbers showing where SJ Cad stands against SolidWorks, Fusion 360 and their strongest add-ons. This cycle turns a research file (R6) into a locked metric registry and the first benchmark-harness slice.

Read these repository files in this order before planning:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/roadmap/MASTER-ROADMAP.md`
3. `docs/handoffs/CURRENT-STATE.md`
4. `.agents/skills/prompt-optimization/SKILL.md`
5. `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`
6. `docs/research/R6-competitive-benchmarks-and-parity-targets.md` (triggering input)
7. `docs/decisions/005`, `007`, `008`, `009`, `010`
8. `docs/prompts/03-builder-session-template.md`
9. Existing tests under `packages/kernel/tests/` and `packages/app/e2e/` (read-only), to see what is already measured

### Where R6 came from
R6 was written on 2026-11-23 by Claude (Anthropic), working as an outside read-only reviewer at the owner's request. It changed nothing in the repo.

- Claude read in full: `NORTH-STAR.md`, `00-charter.md`, `MASTER-ROADMAP.md`, `CURRENT-STATE.md`, `AGENTS.md`, ADRs `001` and `004`–`010`, research `R1`, `R3`, `R4`, the three master prompts and `README.md` in `docs/prompts/`, and `package.json`.
- Claude knew `R2` and `R5` only through ADRs `006` and `010`.
- Claude did not see: `packages/` source, `.agents/`, ADRs `002`–`003`, session reports, `active-session.md`.

Consequence: R6's statements about what SJ Cad has or lacks come from documents alone, and every file path it proposes is a suggestion. You can read the code. Where the code and R6 disagree, the code is right and you correct R6's claim in your audit.

R6 tags competitor facts `[A]` (verified against a vendor or standards document), `[B]` (reviewer knowledge, not re-verified), `[C]` (no public figure; the target is SJ Cad-set).

### Owner decisions already made (treat as settled)
1. Competitor set: SolidWorks and Fusion 360 plus the add-ons and rivals that map to the three verticals (Rhino/ExactFlat, Mastercam/hyperMILL/SolidCAM/CAMWorks, GearTrax/KISSsoft-class, Simulation/Motion).
2. Every metric carries one tier: MUST-MATCH, BEAT, or DECLARED-GAP with a stated reason.
3. Capacity: 500 parts at 30 FPS or better is MUST-MATCH. 2,000 parts and above is DECLARED-GAP.
4. Hardware: the owner's Omarchy desktop gives headline numbers; the GitHub Actions runner gates regressions. Every result records its host.
5. No SolidWorks or Fusion seat is available. Baselines come from published specifications, public test corpora and closed-form math.
6. `NORTH-STAR.md` stays unchanged.
7. Deliverables: ADR `011` plus a benchmark-harness slice queued after `M3.1c-1`.

## Task
Based on the repository context and triggering input above, complete these five steps in order. Finish and save each step's output before starting the next.

1. **Audit R6 against the repo.** Cover every metric in R6 §4.2 (all 107, each one individually) and every gap in R6 §2.3 (`G-01` to `G-11`). Check each against code and tests on `main`, then classify it:
   - `already-measured` (name the test file and assertion)
   - `measurable-now`
   - `blocked-by-milestone` (name the milestone)
   - `R6-wrong` (state what is actually true)

   Where an existing test is stricter than R6's target, the existing value becomes the target. Save the audit as `docs/benchmarks/R6-AUDIT.md`.

   Example audit rows (format only):
   | ID | Class | Evidence | Target after audit |
   | :--- | :--- | :--- | :--- |
   | `S-01` | already-measured | `sketch-solver.test.ts`, `maxResidual <= 1e-6` | unchanged |
   | `K-04` | measurable-now (spike) | no tolerance read-back found in adapter | `1e-5 / 1e-4 / 1e-3 mm` pending Q1 |
   | `G-04` | R6-wrong | document persistence exists in `<file>` | remove from gap list |

2. **Ask the owner the six decisions in R6 §6.3 (Q1–Q6)** in one round, using multiple-choice options per `02-interactive-questions.md`: best engineering choice first marked `(Recommended)`, plus a custom option. Add any decision your audit uncovered. Wait for the answers before step 3.

3. **Write `docs/decisions/011-competitive-benchmarks-and-parity-gates.md`** following R6 §6.4. Include the corrected metric registry as a table.

   Example registry row (format only):
   | ID | Metric | Target (`horology / machining / leather`) | Tier | Gate | Host | Owner milestone | Evidence |
   | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
   | `K-03` | 20-op known-answer part, volume relative error | `<= 1e-7` all profiles | MUST-MATCH | verify | any | `INFRA-BENCH-1` | `[C]` |

4. **Update the roadmap and state.**
   - `MASTER-ROADMAP.md`: add `INFRA-BENCH-1` directly after `M3.1c-1`; add `INFRA-BENCH-2` and `INFRA-BENCH-3` after `M3.1c-2`; list the metric IDs that gate each of `M3.2` through `M7.3`; add slices or DECLARED-GAP entries for `G-01`–`G-11` according to the owner's answers.
   - `CURRENT-STATE.md`: add queue entries. `M3.1c-1` stays Active Next.

5. **Write the builder prompt for `INFRA-BENCH-1`** to `docs/prompts/queued-infra-bench-1.md`, instantiating `03-builder-session-template.md` as a `kernel-only` slice and applying the prompt-optimization skill. `docs/prompts/active-session.md` keeps its current `M3.1c-1` content. If `M3.1c-1` has already merged to `main` when you run this, write the `INFRA-BENCH-1` prompt to `active-session.md` instead and say so in your summary.

### Scope to plan for `INFRA-BENCH-1`
- In scope: the metric registry module, report schema, host fingerprint, scorecard generator, an `npm run bench` script, the metrics R6 slots as `IB1` that your audit classed `measurable-now`, and two 15-minute spikes (shape-tolerance read-back for `K-04`; Vitest `bench` mode in the installed version).
- Non-goals: corpus downloads (`INFRA-BENCH-2`), Playwright frame-rate metrics (`INFRA-BENCH-3`), new modeling features, changes to existing tolerances, new runtime dependencies.
- If the `IB1` list will not fit 40–65% context, split it into `INFRA-BENCH-1a` (registry, report, group K) and `INFRA-BENCH-1b` (groups S, F, P), and queue both.

Think through each metric against the actual code before classifying it; a metric you have not checked is reported as unchecked.

## Constraints & Boundaries
- Your outputs live under `docs/`. Treat `packages/` as read-only.
- `NORTH-STAR.md` stays byte-identical. A target stricter than a NORTH-STAR promise is implemented as a test gate; a true conflict is recorded as an open decision for the owner.
- Existing tolerances and tests stay at least as strict as they are today. Targets move only tighter (R6 ratchet rule).
- Record `[B]` and `[C]` competitor values in ADR `011` with their tag and the label `Unverified — needs spike`. State only `[A]` values as fact.
- Benchmark results come from real runs. The scorecard is generated from test output; unmeasured metrics are listed as `not yet measured`.
- Third-party datasets are fetched at bench time by pinned ID after a licence check and stay out of git.
- If context approaches 70%, save completed steps, write a checkpoint naming the remaining steps, and stop so a follow-up planner session can continue.

## Definition of Done
- Chat summary of 25 lines or fewer: audit counts per class, each R6 correction, the owner's answers, files written, the three largest risks.
- `docs/benchmarks/R6-AUDIT.md` covers all 107 metrics and all 11 gaps.
- ADR `011` is written and contains the full registry.
- `MASTER-ROADMAP.md` and `CURRENT-STATE.md` are updated with `M3.1c-1` still Active Next.
- `docs/prompts/queued-infra-bench-1.md` is self-contained, copy-ready, and ends with `npm run verify` plus 3 binary pass/fail checks.
```

---

## Strategic Alignment Brief (Binary Pass/Fail Checks)

- **Check 1 (Registry integrity):** every metric in ADR `011` has a unique ID, one tier, a gate type, a host class, an owner milestone and an evidence tag; every DECLARED-GAP has a reason; the ADR states the total count.
- **Check 2 (No drift):** `git diff` shows changes only under `docs/`; `NORTH-STAR.md` is unchanged; `active-session.md` is unchanged unless `M3.1c-1` had already merged; no existing tolerance is looser.
- **Check 3 (Honesty):** the audit either lists every place R6 was wrong or states that none was found; no `[B]` or `[C]` value appears as verified fact; no benchmark number appears without a recorded run.
