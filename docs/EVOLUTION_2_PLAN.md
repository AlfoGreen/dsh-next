# DSH Next Evolution 2.0 — technical implementation plan

> Status: implemented and verified in
> [EVOLUTION_2_REPORT.md](EVOLUTION_2_REPORT.md); remaining items are listed
> there as explicit non-goals for this increment.

Date: 2026-12-27
Starting point: installed `@local/dsh-next@0.1.0` in DSH `0.3.0-rc.5`, web
profile. The existing sources in this workspace are the live linked bundle.
All existing views and services remain in place; this is an incremental
extension, not a rewrite.

## 1. Current state re-check

- `client.js` (~214 KB) registers the Next sidebar entry, a keyed `main` view,
  and the `shell.overlay` command palette. It contains six views: Overview,
  Agent Hub, Teams & tasks, Review, Memory & project, Analytics.
- Host modules: `src/service.js` (validated CRUD, snapshot, analytics),
  `src/orchestrator.js` (bounded queue, five modes, proposals), `src/providers.js`
  (DSH LLM bridge, OpenAI-compatible + Anthropic HTTP adapters), `src/project.js`,
  `src/patches.js`, `src/store.js`, `src/server.js`.
- Existing 29 tests pass. The live plugin row is active; local state has 8
  seeded agents, 4 teams, 0 tasks (fresh install).
- Existing durable truth: tasks/runs/proposals/connections/memory in
  `%DSH_HOME%\next\state.json`; keys in DSH credentials. No new state store is
  needed for this increment.

## 2. Scope for this increment

### P0 — real operational Overview 2.0

Rework `OverviewView` in place into an operations deck that reads only real
snapshot/analytics data:

1. Live Agent Activity (active runs/agents, task assignment, progress).
2. Active Tasks (queued/running task cards, cancel/open).
3. Agent Connection Health (DSH provider + custom connection states).
4. Model Usage (per-provider/model tokens and run counts; explicit "no usage
   recorded" path).
5. Recent Execution History (latest runs with agent, phase, status, duration).
6. Pending Approvals (pending proposals + top-pending link to Review).
7. Project Health (index metadata, last scan, languages, truncated/error state).
8. Recent File Changes (applied proposal files with agent/time, plus conflicts).
9. Failed Task Alerts (failed/partial task queue, warnings/errors).
10. Quick Actions (new task, add agent, add connection, scan project, open
    workspace conversation / command palette).

An honest first-run onboarding panel replaces the old empty blocks. Suggested
prompts are generic starting points only (never shown as prior activity) and
populate the task composer through a real draft state.

### P0 — Agent Hub structure and runtime distinction

Extend `HubView` with four clearly labelled subsections:

- **Agent Profiles** (existing cards, editing and tests preserved).
- **Model Connections** (existing custom connections; discovery/test preserved).
- **Runtime Sessions** (real run records from `state.runs`, live and historical,
  with phase, task, model, status, duration, tokens; link to task).
- **Provider Integrations** (explicit catalog from the Host). Only adapters that
  exist are marked active. Planned items are labelled "planned / not implemented"
  and must never present a working test button. Initial catalog: DSH model
  routes, OpenAI-compatible, Anthropic Messages; Ollama via Ollama's
  OpenAI-compatible endpoint; Gemini native, Claude Code CLI, Codex CLI and
  custom runtimes are honestly not implemented.

Host adds a read-only `providerIntegrations` descriptor to the snapshot; API and
secrets are not exposed.

### P0 — Agent Network and live monitor

Add a seventh navigable view, **Agent Network**, registered in the same `main`
slot via the existing tab registry and palette navigation.

- A real-data SVG node graph: central Orchestrator → selected/current task's
  assigned agents (or all enabled profiles when idle) → current run states, with
  task dependency/phase edges. Nodes carry real names, roles, availability,
  run/task counts and tokens. Edges use real assignment/phase relationships;
  active edges get a subtle animation only while a run is running (no fake
  activity when idle).
- Selecting an agent node opens an inspector built from its actual profile,
  availability, recent runs, tokens, role and current assignment.
- Execution monitor stream: latest/active run steps (phase, duration, status,
  attempts, token usage, error, proposal link). No private reasoning is stored
  or exposed. Honest "tool-loop telemetry not available" note because provider
  tool calling is not implemented in Next.
- Failed/completed task filter and recent network activity derived from tasks.

### P1 — Teams 2.0

- Add six required team presets alongside (not replacing) the four existing
  ones: Full-Stack Engineering, Frontend Development, Backend Engineering,
  Security Audit, QA and Testing, Architecture Review. Existing user teams keep
  their IDs and data. Seeding is versioned so updates are additive.
- Team editor gains explicit execution order (up/down) and a concurrency limit.
  Team concurrency is copied to a new task when it is created and honored by
  the orchestrator's parallel/sequential worker limit. Existing tasks unaffected.
- Keep existing team validation, role membership, editing and deletion.
- Team presets remain reusable across projects (they contain no project path).

### P1 — Agent Hub / palette / micro-interactions

- Add a `Skeleton` loading state for the initial snapshot; retain spinner
  semantics where a metric is refreshing.
- Palette navigation includes Agent Network. Quick Actions/Overview use the same
  real action handlers as the palette and existing buttons.
- Overview uses a task-draft channel so sample prompts fill the real composer.
- Add a subtle glass/indigo visual layer and refined typographic hierarchy in
  CSS without removing existing tokens/colors or the Next identity. Reduced
  motion remains respected.
- Keep existing Ctrl+K, modal focus trap/restore, label associations, etc.

### P1 — Review and Analytics improvements that need no data invention

- Review: add an explicit split/side-by-side diff presentation mode toggle and
  clearer conflict/approval state; preserve exact sniff/hash/server approval and
  the current whole-proposal Apply path.
- Analytics: label measured vs estimated values explicitly, include model usage
  table sourced from `analytics.perProvider`, and no fake trend/confidence
  figures. Existing metrics remain.

### Not implemented in this increment (documented honestly)

- No code editor/terminal/live-preview reimplementation. DSH already owns those
  surfaces; Next will offer an explicit "Open DSH workspace" quick action rather
  than a decorative fake IDE. Do not introduce Monaco/CodeMirror dependency
  without a supported client bundling path.
- No native Gemini adapter, Claude Code CLI/Codex CLI adapter or custom runtime
  plugin system. Provider catalog distinguishes planned from implemented.
- No hunk-level approval, rollback snapshots, inline review comments, durable
  run resume, workflow graph designer, tool-calling loop, file-tree editor,
  test runner, or Git worktree isolation.
- No browser pixel interaction testing if desktop consent remains unavailable.

## 3. Data/API changes (minimal, additive)

- `contracts.js`: enriched `TEAM_PRESETS` (six new entries), team addition
  fields/defaults (`maxConcurrency`, `roleLabels` optional presentation maybe
  omit if unused; don't add unused fields), seeding version constants.
- `service.js`: team input accepts `maxConcurrency` 1..12; snapshot exposes
  `runtime.providerIntegrations` (static descriptors), `runtime.teamPresetsVersion`,
  runtime sessions/recent file changes may be derived client-side from state so
  no redundant payload needed. On initialization, additive team preset seeding
  once (`settings.teamPresetsVersion`). Snapshot returns all existing fields plus
  these new runtime metadata fields only.
- `orchestrator.js`: task-level max concurrency fallback to settings; otherwise
  unchanged. Team preset `maxConcurrency` copied into `task.maxConcurrency`.
- `server.js`: team create/update already generic through service; no new route.
- Client: in-place view refinements, new `NetworkView`, helper components/CSS.
  No new dependency; only baseline `react`.

## 4. Verification plan

- Add unit tests for provider-integration catalog, additive team preset seeding,
  team concurrency validation, task concurrency propagation, and mode regression.
- Re-run the 29 existing tests (must stay green), new tests, static `check.mjs`.
- Expand React server-render smoke to render new Overview, Network with real run
  fixtures, all Hub sections and network graph states; catch warnings.
- Re-install/recompose the linked bundle via plugin_manager; verify active row and
  live slots again. Update version and docs.
- Explicitly report remaining unverified areas: real browser pixel verification,
  live paid provider calls, and features listed under "Not implemented".
