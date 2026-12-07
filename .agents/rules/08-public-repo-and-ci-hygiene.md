# Public Repository Security & CI Compute Hygiene Rule

> **Never-Commit Rule:** Never commit secrets, API keys, tokens, passwords, `.env`/credential files, personal addresses, phone numbers, personal emails, home-network IP addresses (`10.x`, `192.168.x`, `172.16–31.x`), local machine paths (`/home/<user>`, `/Users/<user>`), SSH/firewall/backup details, private shop/supplier/customer/pricing documents (those belong in the private `dwaynechristopher73/sjcad-private` repository with zero GitHub Actions workflows), or unlicensed third-party code, paid fonts, vendor PDFs, or screenshots into this public repository.

`dwaynechristopher73/sjcad` is a **public GitHub repository** (personal project / All Rights Reserved unless the owner explicitly adds an open-source `LICENSE`). Every autonomous session (`@adams`, `@franklin`, `@hamilton`, `@washington`, `@continental-builder`, `@jay`, `@madison`) MUST uphold both public-repo security invariants and CI compute hygiene invariants.

## 1. Public-Repository Security & Privacy Invariants
1. **Zero Secrets or Credentials Ever Committed:** Never commit API keys, GitHub tokens, `.env` files, private keys, OAuth credentials, or local machine auth state anywhere in the repo, docs, test fixtures, or session handoffs.
2. **No Personal / Private Shop PII:** Do not add personal addresses, phone numbers, private customer files, or proprietary client models/drawings to tracked files (`docs/architecture/OWNER-INPUTS.md` tracks machine classes/models only).
3. **Least-Privilege GitHub Actions Workflows:**
   - Every workflow MUST declare an explicit top-level `permissions:` block. Default to `permissions: contents: read`.
   - Only `workflow_dispatch`-only release workflows (e.g., `build-occt-wasm.yml`) may request `contents: write`.
   - Never use `pull_request_target` with untrusted PR head checkouts or interpolate untrusted PR/issue titles/bodies directly inside `run:` shell commands.
4. **Licensing Discipline:** Do not add, modify, or replace a `LICENSE` file or copyright headers unless explicitly instructed by the owner.

## 2. CI Compute Hygiene & Zero Useless Tasks
Standard GitHub-hosted runners are free on public repositories, **but** wasteful workflow triggers still starve GitHub's 20-job concurrency cap, risk Actions fair-use throttling, and thrash the 10 GB repository cache eviction ceiling.

1. **No Full 93-Shard Mutation Stampedes Mid-Wave:**
   - `.github/workflows/mutation.yml` (~94 parallel jobs / ~2,000 runner-minutes per full run) runs on its weekly Sunday schedule (`0 6 * * 0`) and on-demand via `workflow_dispatch`.
   - During mid-wave development or single-track verification, **NEVER** dispatch a full 93-shard run when verifying one track or one file — pass the targeted `shard` (and optional `mutate`) input, or run Stryker locally (`npm run test:mutation --workspace=<pkg>`).
   - Reserve full 93-shard `workflow_dispatch` runs strictly for Wave Stage Close / release certification (`v*`), and never re-enable automatic `push: tags` or `cancel-in-progress: false`.
2. **No Routine 3-OS (`macos-latest` / `windows-latest`) Runs on Every `main` Push:**
   - `.github/workflows/cross-os-determinism.yml` runs only on `v*` release tags, weekly Sunday schedule (`0 5 * * 0`), manual `workflow_dispatch`, or PRs explicitly labeled `run-e02`.
   - Do not re-add `push: branches: [main]` to `cross-os-determinism.yml`.
3. **Skip Heavy CI on Doc-Only Changes & Cache Browser Binaries:**
   - `.github/workflows/ci.yml` uses `paths-ignore` (`docs/**`, `.agents/**`, `*.md`) so planning, ADR, checkpoint, and handoff-only PRs do not burn ~39-minute Typecheck + Vitest + Build + Playwright E2E + Coverage runs.
   - Keep `~/.cache/ms-playwright` cached on `package-lock.json` hash so `verify` shares the Linux Playwright cache with `cross-os-determinism.yml` instead of downloading Chromium on every run.
   - Never weaken numeric tolerances, skip tests on code PRs, or relax ADR `009`/`011`/`013` gates.
4. **Lean Artifact Retention & Explicit Job Timeouts:**
   - Every `actions/upload-artifact` step MUST declare an explicit short `retention-days` (3–7 days for intermediate/debug/shard artifacts; at most 14 days for aggregated release summaries). Never leave `retention-days` unset (90-day default).
   - Every CI job MUST declare an explicit `timeout-minutes`.
5. **Standard Runners Only:** Never configure paid GitHub "Larger Runners" (`ubuntu-latest-*-cores`, GPU runners) in any workflow without explicit owner approval (Larger Runners are billed even on public repositories).
