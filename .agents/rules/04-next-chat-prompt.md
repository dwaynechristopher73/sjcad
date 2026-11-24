---
trigger: always_on
---
# Single Canonical Prompt Stream & Side-Track Non-Fork Rule

SJ Cad runs from **one single Git-backed prompt stream** so injected research, doc edits, or ad-hoc changes never fork competing prompt streams.

## 1. The Single Canonical Queue Pointer (`docs/prompts/NEXT-CHAT.md`)
- **`docs/prompts/NEXT-CHAT.md` on `main`** is the **sole authoritative launch prompt** for the next primary build, wave, or planning session.
- The user starts every new primary session with one unchanging 1-line bookmark:
  ```markdown
  Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
  ```
- **Sole Writers:** ONLY a **Primary Session** (the active Build/Wave Coordinator finishing or checkpointing at 70% context, or `@planner` explicitly advancing the primary queue) may edit `docs/prompts/NEXT-CHAT.md`.
- **Single Next Step Only:** Write ONE concrete next execution path in `docs/prompts/NEXT-CHAT.md` (never fork parallel Option A / Option B streams unless the user explicitly asks for choices).

## 2. Injected / Side-Track Session Non-Fork Rule
Any chat NOT launched from `docs/prompts/NEXT-CHAT.md` — such as an injected research deep dive, ADR/doc amendment, quick review, or ad-hoc user request — is a **Side-Track Session**.

A Side-Track Session **MUST NEVER**:
1. Modify or overwrite `docs/prompts/NEXT-CHAT.md`, OR
2. Emit a `## Next Chat Prompt (Copy & Paste)` block targeting a build slice.

Instead, when a Side-Track Session makes durable repo changes or produces a spec/finding:
1. Commit/merge its scoped work cleanly on its own branch/PR (never colliding with in-flight build slices).
2. Append a concise 1-line entry to **`docs/prompts/INBOX.md`** under `## Pending Injected Notes` (date, commit/PR, touched files, and action tag: `informational`, `absorb in next slice`, or `needs @planner triage`).
3. End its final reply with this exact status footer (no competing prompt block):
   > **Side-Track Complete — Main Prompt Stream Unchanged.** Continue any active primary chat, or start the next queued build anytime with:
   > ```markdown
   > Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
   > ```

## 3. Primary Session Startup & Close-Out Contract
1. **Startup (Inbox Ingestion):** Every primary session launched via `docs/prompts/NEXT-CHAT.md` MUST read `docs/prompts/INBOX.md` alongside `docs/architecture/NORTH-STAR.md` and `docs/handoffs/CURRENT-STATE.md`, absorb any relevant `Pending Injected Notes` from `main` (without derailing scope), and move handled entries to `## Processed Injected Notes` at close-out.
2. **Close-Out (Advance the Single Stream):** When a primary session finishes (or checkpoints cleanly at the 70% hard ceiling), the Primary Coordinator updates:
   - `docs/handoffs/CURRENT-STATE.md` & `docs/handoffs/sessions/<YYYY-MM-DD>-<slice>.md`,
   - `docs/prompts/INBOX.md` (marking ingested notes processed, and logging any newly discovered defects), and
   - **`docs/prompts/NEXT-CHAT.md`** (pointing to the exact next verified base `main` SHA, branch, brief, file bounds, and verification gates).
3. **Primary Final Reply Footer:** Conclude with a concise `## Next Chat Prompt (Copy & Paste)` block containing the fixed 1-line launcher (plus the 1-line summary of what `NEXT-CHAT.md` now points to):
   ```markdown
   Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
   ```
4. **Zero Drift / Zero Fabrication:** Cite only verified commit SHAs, branch names, file paths, and CI statuses from the current session. Point cleanly to Git-tracked briefs rather than duplicating 150-line specs verbatim (per `.agents/skills/prompt-optimization/SKILL.md`).
