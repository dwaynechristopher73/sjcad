---
name: prompt-optimization
description: Transform rough prompts, coding instructions, or underperforming prompts into lean, strategically aligned prompts engineered for exact, high-value outputs. Deploy anytime during chat or code sessions when the user asks to optimize, rewrite, sharpen, architect, or debug a prompt, system prompt, or agent instruction, or invokes /prompt-optimization.
---

# Prompt Optimization

Convert rough requests, coding briefs, or failing prompts into concise, strategically aligned instruction contracts grounded in context engineering and evidence-driven refinement. Designed for rapid deployment inside any chat or coding session.

## When to Use

- The user invokes `/prompt-optimization` or asks to optimize, rewrite, sharpen, or structure a prompt before running it.
- The user pastes an existing prompt alongside a weak, verbose, off-target, or hallucinated output and wants it debugged and fixed.
- The user needs a high-precision prompt for a coding agent, system instruction, research task, or multi-step workflow without introducing prompt bloat.

## Core Principles

- **Right Altitude:** Keep instructions specific enough to guide behavior with clear heuristics, yet flexible enough to avoid brittle micromanagement. Every token in the context window must earn its keep.
- **Cut Before You Add:** Bloated prompts degrade modern models and inflate cost. Always prune redundant rules and legacy prompt hacks before adding new structure.
- **Goal and Definition of Done Over Micromanagement:** On frontier reasoning models, specifying the target outcome, constraints, and acceptance criteria outperforms rigid step-by-step recipes unless execution order is strictly fragile.
- **Evidence Over Intuition:** In post-execution debugging, treat prompt editing as targeted error analysis rather than blind rewriting to prevent regressions on working cases.

## Workflow

### Step 1: Triage Mode, Surface, and Complexity Tier

Classify the request across three dimensions before touching the prompt:

1. **Operating Mode:**
   - **Mode 1 - Architect (Pre-Execution):** The user supplies a rough idea, goal, or draft prompt to transform into a copy-ready strategic prompt.
   - **Mode 2 - Diagnose and Patch (Post-Execution):** The user supplies an existing prompt plus a mediocre output, error trace, or observed failure mode to fix surgically.

2. **Session Surface:**
   - **Chat Session:** Optimize for audience alignment, deliverable format, reasoning clarity, depth calibration, and hallucination resistance.
   - **Code Session:** Anchor the prompt to concrete files, interfaces, or contracts; include explicit anti-scope-drift bounds (do not refactor unrelated code or add unrequested features/styling); and require runnable verification commands or test assertions as the Definition of Done.

3. **Complexity Tier Router:**
   - **Light:** Quick, single-purpose tasks. Keep output brief (3 to 8 lines). Do not add heavy XML scaffolding or examples.
   - **Standard:** Multi-constraint analysis, writing, or scoped coding tasks. Include clear context, goal, output contract, and motivation for key rules.
   - **Deep or Agentic:** High-stakes, multi-stage, or autonomous workflows. Include explicit scope boundaries, structured delimiters, calibrated few-shot examples (if format or judgment is subtle), uncertainty handling, and decomposition guidance.

### Step 2: Run the Ambiguity Triage Gate

Check whether enough context exists to optimize accurately:

- If intent and deliverable shape are clear, skip straight to Step 3 and state any minor assumptions briefly at the end.
- If 2 or more high-leverage variables are missing (target audience, exact deliverable format, hard constraints, success criteria, or codebase boundaries), pause and ask 2 to 5 crisp clarifying questions using the **Multiple-Choice + Best-Option Recommendation Strategy**:
  - Use the `ask_question` tool whenever available (or structured numbered multiple-choice lists in plain chat).
  - Present the strongest concrete options for each question, placing the single best engineering choice first and tagging it `(Recommended)` with a brief rationale.
  - Always ensure the user can provide a custom response ("Other") when none of the preset options fit.

### Step 3: Execute the Pruning Pass

Before adding structure, audit the input prompt and strip legacy patterns that degrade modern models:

- **Remove duplicates:** State each rule once in its most logical section.
- **Delete manual Chain-of-Thought prose:** Strip "think step by step" when targeting models with native reasoning; let model effort settings handle reasoning depth.
- **Soften coercive emphasis:** Replace ALL-CAPS shouting ("MUST", "ALWAYS", "CRITICAL") with plain, direct conditional statements so the model does not over-trigger rules or tools.
- **Cut redundant self-verification loops:** Remove generic "double-check everything twice" instructions unless tied to an explicit, concrete check (like running a test suite or validating JSON schema).
- **Flip bare negative rules:** Convert "Do not do X" into positive behavioral guidance ("Write in concise paragraphs" instead of "Do not use bullet lists"), keeping prohibitions only for hard safety or scope boundaries.

### Step 4: Architect (Mode 1) or Surgically Patch (Mode 2)

#### In Mode 1 (Architect)

Apply only the structural levers earned by the Complexity Tier:

- **New Colleague Clarity Test:** Ensure a capable specialist with zero prior context could execute the task without guessing the deliverable.
- **Goal, Definition of Done, and Non-Goals:** State what success looks like and explicitly fence off out-of-scope work to prevent scope drift.
- **Attach "The Why":** Add a short rationale to non-obvious constraints so the model generalizes cleanly to edge cases you did not enumerate.
- **Context-First Ordering and Consistent Delimiters:** Place background documents, code, or data at the top, bridge with an anchor phrase ("Based on the information above..."), and put instructions last. Use one consistent delimiter style throughout (either semantic XML tags like `<context>`, `<task>`, `<constraints>`, `<examples>` or clean Markdown headers, never a messy mix).
- **Explicit Output Contract:** Lock the exact structure, length bounds, tone, and required sections. Match the formatting style of the prompt to the desired output style.
- **Uncertainty and Flipped Interaction:** Explicitly grant permission to state "I don't know" or flag missing inputs instead of fabricating an answer. For large ambiguous builds, instruct the downstream model to ask clarifying questions before executing.
- **Decomposition Check:** If the prompt forces conflicting roles or sequential stages into one pass (for example, broad creative generation plus strict adversarial auditing), split it into a clean chained or parallel prompt sequence instead of one kitchen-sink mega-prompt.

#### In Mode 2 (Diagnose and Patch)

Operate as a **Critic**, not a blind rewriter:

1. Inspect the failing output or execution trace and isolate each distinct failure mode in plain language (for example: missed constraint, hallucinated API, drifted scope, wrong tone).
2. Map each failure mode to one targeted edit (modifying a rule, adding rationale, tightening the output contract, or inserting a clarifying example).
3. Keep all working parts of the original prompt intact so fixes do not introduce silent regressions on other inputs.
4. Note explicitly what the revised prompt should stop doing compared to the original.

#### Few-Shot Example Audit (When Examples Are Included)

Include 3 to 5 examples only when format, classification, or nuance is easier to show than describe. Verify all six exemplar controls:

- **Quantity:** 3 to 5 high-signal examples rather than bloated lists.
- **Order:** Alternate classes or patterns to prevent recency bias.
- **Distribution:** Balance edge cases and positive/negative cases cleanly.
- **Quality:** Scrub every unintended quirk or formatting artifact, because models mimic incidental flaws literally.
- **Format Consistency:** Mirror the exact target output schema across every example.
- **Similarity:** Match the real domain and complexity of production inputs.

### Step 5: Apply Target Model Calibration

Keep the prompt model-agnostic unless the user names a target model or ecosystem. When a target is specified, apply these calibrations:

- **Claude (Chat, Code, Cowork):** Favor Goal + Definition of Done, semantic XML tags for hierarchical context/examples, plain conditional rules paired with rationale, and zero coercive caps or forced verification loops.
- **Gemini:** Keep wording concise and direct without persuasive fluff; enforce strict context-first ordering with an explicit anchor phrase; explicitly request depth or comprehensiveness when needed, since defaults lean concise.
- **GPT and Reasoning Models:** Include explicit length clamps and output section headers; state every rule once; enforce strict anti-scope-drift instructions on code and UI tasks; rely on reasoning effort controls rather than manual CoT phrasing.

### Step 6: Deliver the Output Package

Return two clean parts in this exact order:

1. **Copy-Ready Optimized Prompt:** Inside a single fenced code block so the user can copy and deploy it immediately into their chat or coding session.
2. **Strategic Alignment Brief:** Keep this compact and scannable:
   - **What Changed and Why:** 3 to 5 bullets summarizing key prunes, structural upgrades, or surgical patches (plus any stated assumptions).
   - **Binary Pass/Fail Verification Checks:** Exactly 3 objective pass/fail checks the user can run mentally or programmatically against the downstream output:
     - Check 1 (Contract and Accuracy): Verifies the core deliverable matches constraints and facts.
     - Check 2 (Failure-Mode Guard): Verifies the main predicted failure or scope-drift risk did not occur.
     - Check 3 (Edge or Unanswerable Trap): Verifies the model flags missing data or handles a boundary case honestly rather than fabricating a polished answer.

## Gotchas

- **Over-scaffolding simple prompts:** Turning a quick 2-line query into a 400-word XML template wastes tokens and slows down the session. Respect the Light tier.
- **Blindly rewriting working prompts:** In Mode 2, rewriting from scratch throws away hard-won alignment and risks regressions. Patch only what failed.
- **Scoring with vague scales:** Never output 1-to-5 quality rubrics for downstream checks; binary pass/fail assertions force concrete, testable criteria.
- **Mixing delimiter systems:** Do not combine random XML tags, triple quotes, and nested Markdown headers inconsistently inside the same prompt.
- **Leaving code prompts ungrounded:** In a code session, a prompt without explicit scope boundaries and a concrete verification step (test command, typecheck, or expected diff) invites silent scope drift.
