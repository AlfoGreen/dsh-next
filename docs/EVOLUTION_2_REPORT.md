# DSH Next — Evolution 2.0 implementation report

> Historical scope note: Evolution 3.0 later added provider-native tool loops
> and read-only Claude Code CLI / Codex CLI adapters. Its non-goals listed below
> describe what 2.0 did not include; see
> [EVOLUTION_3_REPORT.md](EVOLUTION_3_REPORT.md) for the current capability and
> remaining-limit list. All 2.0 functionality is preserved.

Date: 2026-12-27
Delivered package: `@local/dsh-next@0.2.0` (in-place upgrade of the installed 0.1.0)
Runtime: DSH `0.3.0-rc.5`, profile `web`
Plan: [EVOLUTION_2_PLAN.md](EVOLUTION_2_PLAN.md)

## 1. Approach

The current implementation was inspected first: `client.js` (214 KB module-loader
UI), Host services, state format, provider adapters, orchestrator, tests and the
live profile composition. Evolution 2.0 is additive. Existing providers, seeded
agent identities, task/runtime/run records, proposal hashes, memory, analytics
inputs, commands, API routes and security rules were kept. There was no rewrite
of the workspace or the Cordis integration.

The plan was written before edits and followed in priority order: real-data
Overview 2.0 → clearer Agent Hub / providers / runtime → Agent Network and
monitor → team presets and constraints → Review/Analytics polish → tests and
live recompose.

## 2. Implemented in Evolution 2.0

### Overview 2.0

The Overview route now renders an operations deck from existing snapshot and
analytics data, not placeholders:

- hero status strip (active/idle, enabled agents, default route, project name)
  and six real quick actions;
- **Live Agent Activity** — running agents with real task, phase, elapsed time
  and output-token count, polled from the existing snapshot while work is active;
- **Active Tasks** — queued/running tasks via the existing progress cards;
- **Agent Connection Health** — ready/enabled agent counts, healthy DSH routes,
  healthy custom connections, plus failing/healthy rows from real check state;
- **Model Usage** — tokens, success and retry counts grouped by real
  provider/model run records;
- **Recent Execution History** — latest runs linked to their tasks;
- **Pending Approvals** — pending edit proposals and a path to Review;
- **Project Health** — file/symbol/language/memory counts, last index time,
  truncation/error state and Project tools link;
- **Recent File Changes** — files from successfully applied proposals with agent
  attribution/time (not every updated file is invented);
- **Failed Task Alerts** — failed/partial tasks with their actual error/warning;
- **Onboarding** — when there are zero tasks, a compact starting panel replaces
  empty blocks with three starter prompts and steps. Choosing a prompt fills the
  real task composer; nothing is shown as or claimed to be prior activity.
- Measured vs estimated values and real zero-state paths are explicit.

### Agent Hub 2.0

Agent Hub now has four first-class subsections:

1. **Agent profiles** (existing CRUD, tests, enable/disable; preserved).
2. **Model connections** (existing custom OpenAI-compatible/Anthropic CRUD,
   connection test and discovery; preserved).
3. **Runtime sessions** — real `state.runs` records, live first, showing task,
   agent, phase, provider/model, status, duration, tokens, attempts and time.
   Available from Agent Hub and from the snapshot/network views; no simulated
   session rows.
4. **Provider integrations** — a Host-supplied capability directory that states
   what is implemented, protocol-compatible, or planned. No working test/add
   control is shown for planned entries.

`service.snapshot().runtime.providerIntegrations` is a read-only catalog from
`contracts.js`: DSH model routes, OpenAI-compatible APIs, Anthropic Messages
(implemented); Ollama via its OpenAI-compatible endpoint (compatible, not live
tested here); native Gemini, Claude Code CLI, Codex CLI and custom runtimes
(planned / not implemented). The DSH routes card now shows the actual configured
model catalog. Implemented adapters have real add-connection actions; planned
ones do not. Agent profiles still support multiple independent profiles per
provider/model.

### Agent Network + live execution monitor

New seventh workspace route, **Agent Network**, in the same `main` slot and
command palette navigation:

- an interactive SVG execution map centered on the DSH Next Orchestrator;
- the focused real task node and its assigned agents, plus any judge agent from
  recorded runs;
- edges for real assignment and handoff/dependency: Sequential adjacent steps,
  Review implementer→reviewers, Debate participants→judge. Assignment edges and
  task edge animate only when corresponding runs are actually running;
- node state from live/last run status (running/error/ready/queued/disabled);
- focus task selector; completed, failed, partial and active tasks can be
  inspected by refocusing the map;
- clicking or keyboard-activating an agent node opens a real inspector:
  role/model/permission/context, availability, current running assignment, recent
  runs with usage, Edit profile and Agent Hub links;
- **Live execution monitor**: recorded steps for the focus task with phase,
  status, duration, tokens, attempts and errors; no private reasoning. Tool-call
  telemetry is explicitly documented as unavailable because provider-native
  tool loops are not implemented;
- task queue & history side panel with real statuses and refocus buttons.

### Teams 2.0

- Added six requested presets without replacing the four original presets:
  **Full-Stack Engineering, Frontend Development, Backend Engineering, Security
  Audit, QA and Testing, Architecture Review**. This takes the seeded catalog
  from 4 to 10.
- Migration is additive and versioned (`teamPresetsVersion = 2`): existing teams
  and user changes are preserved; new preset IDs are added once if absent.
- Teams now carry a **concurrency limit** (validated 1–12); it is copied into a
  new task (`task.maxConcurrency`) and used by the orchestrator's worker limit.
- Team editor provides explicit **execution order** controls (move up/down). The
  order drives Sequential handoffs and Review implementer selection; existing
  team membership editing remains.
- Existing team presets/CRUD remain; team counts display member and slot counts.
- Tasks can now override concurrency; rerunning a finished task preserves it.

### Review & Analytics polish

- Review can switch between the existing inline diff and a **side-by-side**
  Current/Proposed presentation. Whole-proposal explicit Apply and the existing
  SHA-256 + exact-snippet conflict checks are unchanged; no file is written
  without Apply.
- Analytics now labels **Measured** vs **Estimated** value classes, promotes
  Agent comparison and Failure patterns headings, and shows the cost caveat
  explicitly. All prior metrics/tests and proposal acceptance logic remain.

### Visual/UX and interaction changes

- Added a soft violet/indigo command deck with restrained glow, a premium
  quick-action strip, calmer secondary panels, consistent spacing/typography,
  outlined network nodes, node/edge state styling and a grid-backed map canvas.
- Added skeleton blocks to the initial loading state.
- Added side-by-side/plain diff presentation classes; responsive layouts for the
  new Overview, network, quick actions, provider cards, team order list and
  side-by-side diff at 1100/880/620 px.
- Reduced-motion rules continue to cover the whole Next surface, including the
  new network-flow animation.
- Existing command palette, keyboard focus, labels, modal restore, macOS
  clearance, form validation and poll-error banner are preserved.

## 3. Files changed in Evolution 2.0

Modified:

- `package.json` — version `0.2.0`.
- `client.js` — Overview 2.0, NetworkView/execution monitor, Hub sections and
  panels, Teams order/concurrency editor, Review side-by-side, Analytics labels,
  skeleton loading, new icons/CSS.
- `src/contracts.js` — expanded team presets, `TEAM_PRESETS_VERSION`,
  `PROVIDER_INTEGRATIONS`, seeded team concurrency, normalized presets version.
- `src/service.js` — additive preset migration, team concurrency validation and
  task propagation, provider catalog/runtimes metadata in snapshot.
- `src/orchestrator.js` — task-level concurrency passed into worker limits.
- `locale/en.json` — updated Plugin Manager description and limitations.
- `README.md` — 2.0 features, usage, provider/integration scope, limitations.
- `scripts/check.mjs` — static feature markers for 2.0.
- `scripts/ui-smoke.mjs` — 28 render checks including Overview onboarding/2.0,
  Network live/idle, all Hub sections, side-by-side Review, team order/concurrency
  and palette's Agent Network entry.
- `tests/orchestrator.test.mjs` — 10-team preset assertion, additive migration,
  team concurrency propagation/validation, provider integration catalog checks.
- `docs/VERIFICATION.md` — current 2.0 results and live migration evidence.

New:

- `docs/EVOLUTION_2_PLAN.md` — pre-implementation plan.
- `docs/EVOLUTION_2_REPORT.md` — this report.

Removed: no prior source features were removed. A temporary parenthesis-scan
script used during development was deleted.

## 4. Architecture effect

No new storage medium, RPC framework, package dependency or third-party UI
library was added. The snapshot gains two static runtime metadata fields
(`providerIntegrations`, `teamPresetsVersion`); tasks gain `maxConcurrency`;
teams gain `maxConcurrency`. The existing `/next-api` actions already carried
team/task input generically, so no new endpoint was necessary. The orchestrator
reads the same task/run/memory/store services as before. Live polling continues
to rely on existing snapshot state; no fake activity is generated.

## 5. Verification after Evolution 2.0

- `npm test` — **31 tests, 31 passed, 0 failed** (node:test).
- `npm run check` — **passed**: 19 JS/MJS files syntax-checked; manifest version,
  resources, new feature markers and existing security guards.
- `node scripts/ui-smoke.mjs` — **28/28 component render checks passed, 0 React
  warnings** using temporary React 19.3.1.
- Live live-profile recompose after edits — `plugin_manager set_plugin` returned
  `application: "applied"`, `warnings: []`; linked package version `0.2.0`.
- Live state migration confirmed: 10 teams, `teamPresetsVersion=2`; original
  agents and no-task/zero-run state remained intact.
- Live `main` slot still shows `dsh-next` active with key `dsh-next`; sidebar
  and overlay registrations were not removed or renamed.

Not verified live (same environmental constraints plus this increment's limits):
no browser pixel/click-through screenshot (desktop consent timed out earlier),
no live paid provider call, and no live authenticated API mutation. The actual
API handler and protocol adapters remain covered in Node tests with a real local
HTTP server and mock vendors. Browser-interactive behavior remains less verified
than the server-rendered markup and Host state.

## 6. Not implemented in Evolution 2.0

- **Coding Workspace** with integrated editor/terminal/preview/Problems/Tests/Git
  UI. DSH retains its existing conversation, file, terminal and session surfaces;
  Overview has a real quick action to open the DSH workspace conversation. No
  decorative editor was added.
- Native Gemini adapter; Claude Code CLI / Codex CLI / custom-runtime plugin
  loading. Provider catalog marks them planned.
- Provider-native tool-calling loop, structured-output enforcement, tool call
  inspector data (tool telemetry is explicitly unavailable rather than faked).
- Visual workflow designer, checkpoints/durable resume, pause/resume, automatic
  verification/test execution, coverage, Git worktree isolation or conflict
  ownership locking beyond existing per-task/agent hash-guarded proposals.
- Hunk-level approval, inline review comments, file-level individual approval,
  rollback snapshots/patch reversal, before/after rendered previews. Review
  side-by-side diff exists; whole-proposal Apply/Reject with SHA-256 protection
  remains the safe unit.
- Per-team review-policy automation, per-member team role labels, template
  import/export/registry and agent delegation messages. Existing task modes,
  judge selection and structured prompts remain the collaboration mechanism.
- Frontend Intelligence Studio, model cost catalogues beyond user-supplied
  connection prices, and automatic routing by cost/complexity.

## 7. Next roadmap

1. Provider-native read-only tool loop + real Tool Call Inspector rows from
   committed records; include thinking-mode reasoning-field correctness.
2. Durable checkpoints/resume and explicit pause/resume.
3. Validation-gated Coding Workspace using DSH-owned editor/terminal seams
   (avoid a separate IDE until a supported bundling path exists).
4. Hunk/file review decisions, rollback snapshots and audit export.
5. Team review policies, per-member role labels and membership/delegation
   protocols with file ownership locks or worktree isolation.
6. Native Gemini and external CLI/custom-runtime adapters with per-adapter tests
   and honest provider catalog statuses.
7. Workflow builder, automated tests/preview integration, cost budgets and
   routing policies; frontend studio later.
