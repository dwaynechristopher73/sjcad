# Queued Prompt — Owner-Inputs Intake (`@researcher`, docs-only)

Run this in a fresh Gemini session in Antigravity, on the owner's desktop, after `docs/architecture/OWNER-INPUTS.md` and `docs/architecture/REFERENCE-SPECS.md` are on `main`. It collects every piece of information the project still lacks. It can run alongside builder slices because it writes only under `docs/`. It does not replace `docs/prompts/active-session.md`.

---

## Copy-Ready Prompt

```markdown
## Context
You are operating as the Principal CAD/CAM Research Engineer for **SJ Cad** (`@researcher`), running an information-intake session.

Purpose: SJ Cad is being built to match or beat SolidWorks and Fusion 360 for the owner's own manufacturing (leather first, then industrial machinery, then horology). Two documents list what the build still does not know about the owner's shop, products and standards. This session closes as many of those gaps as possible and leaves a precise list of what remains.

Read these repository files in this order before doing anything else:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`, `04-next-chat-prompt.md`
4. `docs/architecture/OWNER-INPUTS.md` (every field tagged `TODO-OWNER`, and §8 Open items)
5. `docs/architecture/REFERENCE-SPECS.md` (published defaults; §8 lists what no public source can supply)
6. `docs/benchmarks/R6-AUDIT.md` and `docs/decisions/011-competitive-benchmarks-and-parity-gates.md` (reuse their findings; do not repeat the audit)

Tags used in those two documents: `OWNER` (stated by the owner, authoritative), `REFERENCE` (published by a named maker), `STANDARD`, `DERIVED`, `PROPOSED`, `TODO-OWNER`.

## Task
Based on the repository context above, complete these six steps in order. Save each step's output to the files before starting the next.

1. **Collect what this machine can report by itself.** Run `fastfetch` (fall back to `inxi -Fxz`, then `lscpu`, `free -h`, `lspci | grep -i -E "vga|3d"`). Use the `browser` subagent to open `chrome://gpu` and copy the "Graphics Feature Status" block and the GL renderer string; if that page is unreachable, use `glxinfo -B` or `vulkaninfo --summary`. Fill the "Benchmark desktop" table in `OWNER-INPUTS.md` §8 and tag the values `OWNER (machine-reported, <date>)`.

2. **Build the gap list.** List every `TODO-OWNER` field in `OWNER-INPUTS.md` and every row of `REFERENCE-SPECS.md` §8, each classified as one of:
   - `machine` (answered in step 1)
   - `interview` (only the owner knows)
   - `research` (a public source can answer)
   - `measure` (needs a physical test in the owner's shop)
   Save it as `docs/architecture/OWNER-INPUTS-GAPS.md`.

   Example rows (format only):
   | Field | Location | Class | Default in use | Status |
   | :--- | :--- | :--- | :--- | :--- |
   | Laser make / model / bed | `OWNER-INPUTS.md` §2 | interview | Trotec Speedy 400 envelope | open |
   | Kerf, veg-tan 8–9 oz | `OWNER-INPUTS.md` §3.4 | measure | 0.14 mm | open |

3. **Interview the owner for every `interview` item.** Follow `02-interactive-questions.md`: rounds of at most 4 multiple-choice questions, the option taken from `REFERENCE-SPECS.md` first and marked `(Recommended)`, and a custom answer always available. Group the rounds by topic and run them in this order:
   - Machines: make, model, controller or software, and work envelope for the laser, clicker press, CNC mill or router, resin printer and sewing machine; whether the knee mill has a DRO; casting flask sizes; the die maker and its DXF rules.
   - Belts: hole count and pitch, hole diameter and shape, tip length and tip shape, buckle-fold allowance for each buckle stocked, keeper positions, stitch-line edge margin, stitches per inch for each product.
   - Leather: leathers in use (tannage, temper, weight), accepted thickness tolerance.
   - Small goods and straps: wallet slot and pocket dimensions, strap hole pitch and count, taper and padding.
   - Golden projects: confirm or replace each row of `OWNER-INPUTS.md` §5.
   - Standards and files: which standards the owner already holds; the list of the owner's own DXF, SVG, STEP and STL files for the import corpus.
   Record an answer as `OWNER` with the date. If the owner answers "not decided yet", leave the field `TODO-OWNER` and add `asked <date>`.

4. **Research every `research` item on the web and cite the source URL beside each value.** Cover at least:
   - Patternmaker's shrinkage for C83600, C85700, C95400 and C87300 from the Copper Development Association alloy pages (`alloys.copper.org/alloy/<UNS>`), and published shrink figures for stainless casting grades, sterling silver, pewter and zinc alloys.
   - NIHS 20-02: open `https://www.fhs.swiss/file/34/normes_disponibles.pdf` and read the gear section directly. State whether 20-02 is listed and what NIHSG 20-30 covers. Draft, and do not send, a short email to `nihs@fhs.swiss` for the owner asking whether 20-02 was withdrawn or superseded.
   - Licence terms for the openmovement OM10 files and the Marco Lang files.
   - The two values tagged `STANDARD` in `REFERENCE-SPECS.md` §3.1.
   - Watch-class machine envelopes (jig-borer-accuracy mills, Swiss-type lathes) to complete `REFERENCE-SPECS.md` §4.3.
   - Wallets, gusseted bags and molded holsters taken to the same depth as belts in `REFERENCE-SPECS.md` §1: published construction, dimensions and tolerances from respected makers, with every size they publish.
   Add results to `REFERENCE-SPECS.md` as `REFERENCE` rows. A value you could not confirm from a source is written as `Unverified — needs spike`.

5. **Write a measurement kit for every `measure` item** as `docs/architecture/MEASUREMENT-KIT.md`: one page per test, stating the specimen, the steps, the instrument and its resolution, the formula, and the table the owner fills in. Cover laser kerf per machine, material and thickness (use the coupon method in `OWNER-INPUTS.md` §3.4), total casting scale factor per alloy (test bar from resin print through to finished metal), leather stretch along and across the backbone, and wet-molding stretch limit.

6. **Update the two source documents and report.** Write confirmed values into `OWNER-INPUTS.md` and `REFERENCE-SPECS.md`, keep every tag accurate, update `OWNER-INPUTS-GAPS.md` statuses, and list any new requirement the answers create under `OWNER-INPUTS.md` §7 as `OR-09` onward for `@planner`.

Think through each gap before classifying it; a gap you did not examine is reported as unexamined.

## Constraints & Boundaries
- Write only under `docs/`. Treat `packages/` and `docs/prompts/active-session.md` as read-only.
- `NORTH-STAR.md` stays byte-identical. If an answer conflicts with it, record the conflict in `OWNER-INPUTS.md` §8 for the owner.
- A `TODO-OWNER` field is filled only from the owner's answer, a machine report, or a cited source. With none of those, it stays `TODO-OWNER`.
- A `REFERENCE` value stays `REFERENCE`. Only the owner's own answer becomes `OWNER`.
- Licensed standard text and third-party CAD files stay out of the repository. Record the citation and where to obtain them.
- Sending email, buying standards and creating accounts are the owner's actions. Prepare drafts and links for the owner.
- Work on branch `docs/owner-inputs-intake`, open a PR against `main`, and run the Layer 3 preflight (`command -v gh && gh auth status`) before any `gh` command. Record CI status as it actually is.
- If context approaches 70%, save completed steps, write a checkpoint naming the remaining steps, and stop.

## Definition of Done
- Chat summary of 25 lines or fewer: fields closed in this session by class, fields still open with their owner, each new `OR-` requirement, files written, PR link and CI status.
- `docs/architecture/OWNER-INPUTS-GAPS.md` lists every gap with class, default in use and status.
- `docs/architecture/MEASUREMENT-KIT.md` covers every `measure` item.
- `OWNER-INPUTS.md` and `REFERENCE-SPECS.md` are updated, with a source URL or date beside every value added.
```

---

## Strategic Alignment Brief (Binary Pass/Fail Checks)

- **Check 1 (Coverage):** every `TODO-OWNER` field and every `REFERENCE-SPECS.md` §8 row appears in `OWNER-INPUTS-GAPS.md` with a class and a status; the summary states how many were closed and how many remain.
- **Check 2 (No invention):** every value added in this session carries a source URL, a machine-report note or an owner-answer date; no `REFERENCE` value was relabelled `OWNER`; unanswered fields are still `TODO-OWNER`.
- **Check 3 (No drift):** `git diff` shows changes only under `docs/`; `NORTH-STAR.md` and `active-session.md` are unchanged; no email was sent and no purchase was made.
