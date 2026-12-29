# DSH Next — agent command center for DeepSeek Harness

DSH Next is a Cordis extension bundle for DeepSeek Harness `0.3.0-rc.5`.
**Evolution 3.0 (`@local/dsh-next@0.3.0`)** is an in-place upgrade of the
installed bundle. Existing providers, orchestration modes, views, agents,
teams, memory and review safety remain intact. It adds provider-native tool
execution and dedicated external agent runtime adapters.
It adds one cohesive workspace beside the existing DSH sessions: **Next**.
The installed DSH runtime was an npm package tree with no source checkout in
this workspace, so Next extends the running product through its documented
bundle, Host service, authenticated web-route and Client slot seams. It does
not fork, replace or patch the Harness core.

The design goal is practical, not cosmetic: connect more than one real model
backend, give each role its own instructions and context budget, run tasks in
several orchestration modes, inspect every model's output and token use, and
review proposed edits before any file is written.

## What works now

| Area | Implemented capability |
|---|---|
| **Workspace** | Sidebar **Next** entry opens a dark command center with Overview, Agent Hub, **Agent Network**, Teams & tasks, Review, Memory & project and Analytics; the active view survives reload. |
| **Overview 2.0** | An operations deck built from real snapshot/analytics state: live agent activity, active tasks, connection health, model usage, execution history, pending approvals, project health, recent file changes, failed-task alerts and quick actions. An honest first-run onboarding panel offers starter prompts (and fills the real task composer) instead of empty blocks. |
| **Agent Hub 2.0** | Four clearly separated sections: **Agent profiles**, **Model connections**, **Runtime sessions** (real run records, live and historical) and **Provider integrations** (an honest capability catalog). Add/edit/enable/disable/test/delete profiles; eight role templates are seeded on the live default DSH model. |
| **Native tool execution (3.0)** | A provider-native multi-step tool loop for DSH model routes, OpenAI-compatible Chat Completions and Anthropic Messages. Registered project tools: `list_files`, `read_file`, `search_project`, `get_project_memory`, plus `propose_edits` for proposing agents. Schemas and arguments are validated; calls can run in parallel; rounds/calls/timeouts are bounded; cancellation and recoverable error results are supported. A Tool Call Inspector shows tool name, arguments, status, duration, result summary and errors. Profiles have a Tools on/off control. |
| **External agent runtimes (3.0)** | Dedicated subprocess adapters for an installed **Claude Code CLI** (`claude --print --output-format stream-json`, read-only tools) and **Codex CLI** (`codex exec --json`, read-only sandbox). Discovery, CLI-owned authentication status, streaming events, session/thread id, usage, read-only tool history and cancellation are implemented. The runtime uses its own login; Next stores no CLI credentials and grants no workspace-write permission. |
| **Teams 2.0** | Ten team presets now include Full-Stack Engineering, Frontend Development, Backend Engineering, Security Audit, QA and Testing, and Architecture Review. Teams carry an editable execution order and concurrency limit; the limit is copied to new tasks and enforced by the orchestrator. Existing four teams and user edits are preserved. |
| **Providers** | Use every model route already mounted in DSH through `ctx.llm` (the current `qwencloud-token-plan` routes include DeepSeek, Qwen and GLM models). Add unlimited custom profiles from **OpenAI-compatible** and **Anthropic Messages** endpoints. Test saved connections; discovered models can be added to the connection. The integrations catalog marks what is implemented (including the two external runtimes), what is only compatible (Ollama through its OpenAI-compatible endpoint) and what is planned and non-selectable (native Gemini, custom runtime loading). |
| **Orchestration** | Single, Parallel, Sequential, Review and Debate modes. Parallel agent calls respect a concurrency limit. Debate uses a neutral judge, preferring a reviewer outside the participants. Tasks queue within a configurable active-task limit and can be cancelled. |
| **Agent Network + monitor** | A real-data node graph of the orchestrator, focused task, assigned agents and handoff/dependency edges; node state comes from live/recorded runs. Selecting an agent opens a real profile/assignment/usage inspector. The side monitor lists recorded execution steps, tokens, attempts, errors and recorded tool counts; no private reasoning or invented tool calls are displayed. |
| **Context** | Bounded local project scan (file, language, symbol metadata), path/symbol/text search, relevance-scored excerpts with a character budget, memory injection and optional focus-file boost. The whole repository is never put in a prompt. |
| **Reviewable changes** | Propose-only agents can emit a `dsh-next-edits` JSON block or call the `propose_edits` tool with exact search/replace edits. Next validates every path and every unique match, stores original SHA-256 hashes, renders an inline or **side-by-side** diff and requires an explicit **Apply**. No tool writes files. Apply rechecks all hashes/matches and refuses a changed file. Reject leaves files untouched. |
| **Project memory** | Add, edit and delete project-scoped decisions, conventions, constraints, known bugs, tasks and notes. Memory is transparent and immediately removable. |
| **Analytics** | Local, run-derived metrics: task and run success, average/p95 duration, input/output/cache tokens, retries, per-agent comparison, per-provider usage, mode comparison, proposal acceptance, failure patterns and optional cost from user-supplied connection pricing. Measured and estimated values are explicitly labelled. |
| **Command palette** | Global `Ctrl+K` overlay from anywhere in DSH: fuzzy search, grouped results, keyboard navigation, recent commands and real actions (navigate, new task, add agent/connection/team/memory, settings, scan index, toggle sidebar, open conversation). |
| **Settings** | Mode default, agent concurrency, active task slots, context budget. Theme, editor, terminal, Git and permissions stay in DSH Settings. |

## Use it

1. Reload the DSH Web page after the bundle is installed (the live `web` profile
   here is already linked to this directory).
2. Click the **Next** glyph in DSH's left panel rail — between Plugins and
   Schedules.
3. **Agent Hub** → **Add connection** only if you need a backend not already
   configured in DSH. **Test** verifies the saved endpoint and can discover
   models. No API key is required to use existing DSH model routes.
4. **Teams & tasks** → choose a team or pick agents, select a mode, write a
   brief and press **Run task**. Watch live runs on **Overview**, on **Agent
   Network** or in the task accordion.
5. When an agent returns a proposal it appears in **Review**. Switch between
   inline and side-by-side diffs, inspect the replacement blocks, then
   **Apply** or **Reject**.
6. Press **Ctrl+K** anywhere for the palette. **Workspace settings** exposes the
   per-orchestrator limits.

The Review tab is deliberately user-only. Agent output cannot press Apply,
launch shell commands or approve its own tool use. The Host rechecks all
preconditions at Apply time.

## Provider details

- **DSH route** uses `ctx.llm.stream({ provider, model, ... })`. It inherits the
  Host's provider configuration and credentials. Optional `reasoningEffort` is
  passed only when set on the profile.
- **OpenAI-compatible** posts to `<base>/chat/completions` with
  `Authorization: Bearer …`, `stream: true`, and
  `stream_options.include_usage: true`. If a server rejects `stream_options`,
  the request is retried without it before any text was emitted. Typical base
  URLs include the API prefix, for example `https://api.openai.com/v1` or
  `https://api.deepseek.com`; Ollama's OpenAI compatibility endpoint works the
  same way.
- **Anthropic Messages** posts to `<base>/v1/messages` (or
  `<base>/messages` when the base already ends in `/messages`) using
  `x-api-key` and `anthropic-version: 2023-06-01`.
- Both native adapters parse their own SSE protocol, normalize token usage and
  hide reasoning/thinking deltas from visible output and persisted run text.
  Next never displays private chain-of-thought. Tool rounds preserve the
  provider's required conversation state only in the in-memory loop transcript:
  OpenAI-compatible `reasoning_content` is echoed back on the next assistant
  message when the endpoint sent it; Anthropic `thinking` and signature blocks
  are retained in the native assistant content; DSH canonical reasoning blocks
  and adapter `replayState` are replayed through `ctx.llm`. None of these are
  copied into run output, snapshots or state.json.
- **Tool calling** is native per protocol. OpenAI-compatible requests send
  `tools: [{ type: "function", function: { name, description, parameters } }]`,
  stream and reassemble indexed `tool_calls` argument deltas, then send
  `role: "tool"` messages with `tool_call_id`. Anthropic requests send
  `tools: [{ name, description, input_schema }]`, stream `tool_use` /
  `input_json_delta`, and send `tool_result` blocks in a user message. DSH
  requests use `ctx.llm.stream` with canonical `tools`, `tool-call` blocks and
  `role: "tool"` result messages, preserving `replayState`. All adapters run the
  same provider-neutral loop with schema validation, parallel dispatch, round
  and call budgets, cancellation and recoverable error results.
- **External runtimes** use dedicated subprocess adapters rather than model HTTP
  requests. Codex runs `codex exec --json` in the CLI's read-only sandbox with
  the user's existing Codex login. Claude Code runs print mode with
  `--output-format stream-json`, plan permission mode and only
  `Read,Glob,Grep` tools. The runtime blocks appear in Provider integrations;
  the Agent profile Backend selector can choose either runtime. They are never
  granted workspace-write and do not bypass CLI authentication.
- Connectivity probes use `GET /models` (OpenAI-compatible) or `GET /v1/models`
  (Anthropic). Transient HTTP (408/409/425/429/5xx) and network failures are
  retried with bounded exponential backoff only before text was emitted.
  `AbortController` cancels streaming requests. Timeouts and retry counts are
  bounded per profile.
- The in-app **Provider integrations** catalog is the authoritative status view
  for adapters: implemented, compatible via another protocol, or planned. Planned
  entries have no working controls. Native Gemini and arbitrary custom runtime
  loading are not implemented. Ollama is usable only through its OpenAI-compatible
  endpoint; a native Ollama protocol is not implemented.

## Data and secrets

| What | Where |
|---|---|
| Plugin state (connections minus keys, agents, teams, tasks, runs, proposals, memory, analytics inputs) | `%DSH_HOME%\next\state.json` — pretty-printed, atomically replaced, mode `0600` where supported |
| Connection API keys | DSH credentials, record key `dsh-next/conn-<id>`; never in the state file, snapshot, logs, run records or browser after submit |
| Session history | DSH's own Session log and projections (not duplicated by Next) |
| Browser-only UI preference | `localStorage` key `dsh-next.tab` and recent palette commands |

The Host logs a short warning/error if a state file is corrupt and moves it to
`state.corrupt-<timestamp>.json`; the next fresh state is created. Running or
queued tasks that were interrupted by a Host restart are marked `interrupted`
when state loads — durable resume is not implemented.

## Security boundaries

- Next registers `/next-api` through `ctx.webServer` with its default required
  authentication; every UI action is a same-origin request carrying
  `X-DSH-Next: 1` and `Content-Type: application/json`. Mutating requests reject
  cross-origin `Origin` values. Request bodies are capped at 2 MiB.
- API keys use DSH credential records; the snapshot exposes only `hasKey`.
  Credential records are deleted with their connection.
- Proposed paths must be relative, traverse nowhere, remain inside the selected
  project after `realpath`, be regular files rather than symlinks,
  and fit a 1 MiB text limit. At Apply, hashes and every search match are
  rechecked before the first write. Multiple files are written one at a time
  with a best-effort restore if a later write fails.
- Repository files, memory, prior agent outputs and provider responses are
  labelled untrusted data in the task prompt. Only the Host's user-facing API can
  apply a proposal; there is no model tool that can call Apply.
- No shell command, Git push, network fetch or arbitrary code execution is
  triggered by a model response. No automatic file writes happen after a task.

Turning the bundle off removes the Next UI slots, Host API and its Start
contributions; the local state remains readable. Re-enabling preserves it.

## Architecture

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the baseline repository
map, extension boundaries, data flow, threat model and full roadmap. The key
files are:

The Evolution 2.0 change set, verification and honest not-implemented list are
in [`docs/EVOLUTION_2_REPORT.md`](docs/EVOLUTION_2_REPORT.md); the pre-edit plan
is [`docs/EVOLUTION_2_PLAN.md`](docs/EVOLUTION_2_PLAN.md).
Evolution 3.0 (native tool loops and external runtimes), its verification and
its explicit non-goals are in
[`docs/EVOLUTION_3_REPORT.md`](docs/EVOLUTION_3_REPORT.md).

- `index.js` — Host Cordis row: state/credentials/services wiring and `/next-api`
  registration.
- `src/service.js` — validated state operations and snapshot/analytics assembly.
- `src/orchestrator.js` — bounded task queue, five modes, cancellation, live
  run/token accounting, prompt assembly and proposal collection.
- `src/providers.js` — native protocol adapters, SSE, retry, DSH `ctx.llm`
  bridge, connectivity probe and usage normalization.
- `src/project.js` — bounded index, symbol extraction, search and context
  retrieval.
- `src/patches.js` — proposal parsing, path/hash guards, apply/conflict
  handling.
- `src/store.js` — atomic plugin-local persistence.
- `src/server.js` — authenticated action API and request validation.
- `src/tools.js` — project-scoped tool registry, JSON-Schema argument checks,
  safe read/proposal handlers, provider-neutral tool loop and budgets.
- `src/runtimes.js` — dedicated Claude Code / Codex CLI discovery, auth-status,
  read-only subprocess runners, JSON event parsing and cancellation.
- `client.js` — React module-loader Client: slots, seven views, dialogs,
  Markdown-lite rendering, diff review and the `Ctrl+K` overlay. It imports only
  the browser module table's baseline `react`; it does not import any Harness
  Client package or third-party UI bundle.
- `locale/en.json`, `icon.svg`, `cordis.patch.yml` — Plugin Manager display
  metadata and bundle wiring.

## Develop and verify

Run from this folder:

```powershell
npm test          # node:test: host/protocol/tool-loop/runtime-adapter + API security
npm run check     # syntax, manifest, package resources and security-guard checks
```

`node scripts/ui-smoke.mjs` is an optional component-render smoke check. It is
not part of `npm test` because React belongs to the DSH Web bundle. To run it,
install `react@19` and `react-dom@19` in a temporary prefix and point
`DSH_NEXT_REACT_DIR` at that prefix (the script defaults to
`%TEMP%\dsh-next-react-test` on Windows). It server-renders all seven views
(including Overview onboarding and Agent Network live/idle states), the complete
workspace shell, five dialogs, a live and completed run with the Tool Call
Inspector, all four Agent Hub sections including external runtime status,
the runtime-backed Agent editor, side-by-side Review, and the open palette, and
fails on React warnings or missing expected content. The current run has 29
render checks; see the verification record for exact counts.

The precise current run results and the live-installation evidence are in
[`docs/VERIFICATION.md`](docs/VERIFICATION.md).

## Known limitations (not implemented — do not mistake for supported)

- Native tool execution is limited to the five registered project tools and
  three provider protocols. It does not offer arbitrary tool/plugin registration
  from the UI, a shell/test-command tool, structured-output enforcement beyond
  JSON-Schema validation of tool arguments, or an infinite agent loop. Limits
  are four tool rounds and 24 tool calls per run, with bounded per-tool timeout
  and result size. External runtimes use their own read-only tools instead of
  this loop.
- No autonomous verification feature: agents cannot run tests, lint/typecheck,
  start a server or watch previews through Next. Next never claims a change was
  verified; the task output only reports what its model/runtime actually did.
- No new code editor, in-app terminal, live-preview or file-tree workspace UI.
  DSH already owns conversation, file, terminal and session surfaces; Overview's
  quick action opens the DSH workspace conversation instead of pretending a
  decorative editor works. Use DSH for those workflows.
- No visual graph workflow designer, conditional/parallel workflow nodes,
  manual-approval gates, checkpoints or automatic retry workflows. The five task
  modes are the orchestration primitive in this release.
- External runtimes are limited to the dedicated Claude Code CLI and Codex CLI
  adapters and are intentionally read-only. There is no workspace-write,
  auto-approval or arbitrary runtime/plugin loading mode. Ollama is available
  only through its OpenAI-compatible endpoint; native Gemini API, ACP/Agent
  Teams bridging, and a runtime marketplace are not implemented.
- No automatic test/debug command verification, coverage reporting, Git worktree
  isolation, per-agent working directories, branch/ownership tracking, merge
  review, conflict detection or automatic Git integration. Use DSH's existing
  terminal, tasks, Git permissions and Session tools for those.
- No durable resume of queued/running tasks after a Host restart. State is
  preserved; an active task becomes `interrupted`.
- No pause/resume or durable checkpoint of an in-flight provider/tool/runtime
  call. The supported controls are cancel, run a queued task, and duplicate/run
  a finished task's brief again. A Host restart still interrupts active tasks.
- No Frontend Intelligence Studio (screenshot-to-code, component library,
  visual-regression comparison) and no visual workflow/graph editor in this
  increment.
- Teams do not yet have per-team review-policy automation, per-member role
  labels, template import/export or a registry. Their current collaboration
  controls are executable order, concurrency and the five task modes; the
  Review unit remains the whole proposal.
- No per-connection tool-loop cost telemetry. A cost estimate appears only when
  both prices are entered for that custom connection.
- Review remains at whole-proposal approval with hash/conflict checks. There is
  no hunk-level approval, inline review comment, rollback snapshot or patch
  reversal history in this increment; applied-file history is shown read-only.
- No live browser pixel verification in this environment: the desktop
  automation permission timed out, so visual review relies on the installed
  slot declarations, complete component-render smoke output, CSS token checks and
  honest reporting rather than fabricated screenshots.

## Next roadmap

1. Approval-controlled verification tools (test/lint/typecheck commands) with
   explicit command policy, captured results and no unverified claims.
2. Durable task checkpoints, pause/resume and resume of long tool/runtime calls.
3. Editable file proposals/hunk review and rollback snapshots with per-file
   ownership.
4. Git worktree isolation for parallel agents, merge review and conflict
   detection.
5. A focused coding workspace using supported DSH editor/terminal surfaces with
   file explorer, Problems, Test Results, Git Changes and live preview.
6. Executable visual workflows (agent/tool/condition/approval/test nodes,
   sequential/parallel, failure handling, reusable templates).
7. Native Gemini, native Ollama protocol and further external runtimes.
