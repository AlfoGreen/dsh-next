# DeepSeek Harness Next — architecture map and delivery roadmap

> Baseline inspected on 2026-12-27. Runtime: DSH `0.3.0-rc.5`, profile `web`,
> installed CLI at `%DSH_INSTALL_DIR%` and served at `http://127.0.0.1:3080`.

> **Evolution 2.0 addendum:** the same bundle now adds a seventh view,
> **Agent Network**, with a real-data execution graph and monitor; an Overview 2.0
> operations deck; four Agent Hub sections (profiles, model connections, runtime
> sessions, provider integrations); 10 team presets with concurrency/order; and
> side-by-side Review. These reuse the same service/store/API/orchestrator seams.
> See [EVOLUTION_2_PLAN.md](EVOLUTION_2_PLAN.md) and
> [EVOLUTION_2_REPORT.md](EVOLUTION_2_REPORT.md) for the delta and honest
> remaining limits. The baseline map below is retained for context.

> **Evolution 3.0 addendum:** `src/tools.js` adds a project-scoped tool registry
> and a shared provider-neutral multi-step loop; `providers.js` adds native tool
> sessions for OpenAI-compatible Chat Completions, Anthropic Messages and DSH
> `ctx.llm`; `src/runtimes.js` adds dedicated read-only Claude Code CLI and
> Codex CLI subprocess adapters plus runtime inventory. The existing service,
> store, API, orchestrator modes and review boundary remain in place. See
> [EVOLUTION_3_REPORT.md](EVOLUTION_3_REPORT.md) for implementation, evidence
> and explicit non-goals.

## 1. What the inspected project actually is

The session workspace (`C:\Users\user\Desktop\dsh`) was empty and was **not** a Git
checkout. The running DeepSeek Harness is the public npm package
`@deepseek-ai/dsh@0.3.0-rc.5`, with its runtime packages in
`node_modules/@deepseek-ai/*`. The npm manifest points at
`github.com/deepseek-ai/deepseek-harness`, but no source checkout is present in
the runtime environment, so changing arbitrary `packages/*` source would not
change the running application.

That makes the supported extension mechanism — a profile-installed Cordis bundle
— the correct integration boundary. Nothing in the installed package or the
user profile is rewritten by hand.

### Existing stack

| Layer | Technology / owner |
|---|---|
| Runtime | Node.js 26, ESM, Cordis 4 plugin tree |
| CLI | `@deepseek-ai/dsh`, profile composition through ordered YAML patch layers |
| Host | TypeScript-compiled JS packages; services on a shared `ctx` |
| Web server | `dsh-host-webserver`, authenticated same-origin routes |
| Browser client | React module-loader factories, slot system, theme tokens |
| Model IO | `ctx.llm` provider-neutral streaming service, adapters for DeepSeek and pi-ai routes |
| Session state | Append-only Session log and projections (source of truth) |
| Model providers currently mounted | `qwencloud-token-plan` via `dsh-llm-pi-ai` (models include DeepSeek, Qwen and GLM) |
| Security | DSH credentials, permissions/sandbox/approval, web admission |
| Extensions | Bundles inserted through `cordis.patch.yml`; Host + optional web Client half |

### Existing capabilities worth preserving (not reimplemented)

- Conversation/agent loop, model selection, reasoning, streaming, context
  compaction, token accounting, tool calls, approvals and sandbox policies.
- Session persistence, workspaces, tabs, file tree, terminals, goals, subagents,
  Agent Teams, plugin manager, settings, search and schedules.
- Provider plumbing: `ctx.llm` handles configured providers, retries at the agent
  layer, reasoning blocks and token usage. Next must use this service rather than
  bypass it for the models DSH already knows.

### Architectural weaknesses found

1. The workspace did not contain a buildable source project, so a source rewrite
   would be neither reproducible nor actually running.
2. Agent management is DSH-session-oriented. There is no single place to define
   reusable, provider-independent agent profiles, custom teams, assign a task to
   several agents and compare their outputs.
3. There is no first-class, editable project memory injected into ad-hoc tasks,
   nor a reviewable proposal workflow shared by multiple independent agents.
4. Provider credentials and model catalogs exist inside `ctx.llm`/credentials,
   but there is no external-protocol connection registry for quick agent setup.
5. Web UI has strong primitives and slots but no global command palette for
   combining navigation, creation, execution and settings actions.
6. A user cannot easily inspect local task success, token use and failure
   patterns across agent roles in one place.

## 2. Extension architecture (what this repository adds)

```text
@local/dsh-next  (one bundle: Host + Client)
│
├── cordis.patch.yml          one Host row; Client auto-discovered from dsh.client
├── index.js                  apply(ctx): mounts DshNextService + auth'd HTTP API
├── src/
│   ├── store.js              atomic, locked JSON persistence (DSH_HOME/next)
│   ├── contracts.js          shared defaults, validation and role presets
│   ├── project.js            bounded scanner, symbol index and context retrieval
│   ├── providers.js          protocol adapters + ctx.llm bridge, streaming, retries
│   ├── patches.js            proposal parsing, hash guards, safe apply/reject
│   ├── orchestrator.js       task runner, modes, concurrency, cancellation, events
│   └── server.js             authenticated /next-api JSON resource
├── client.js                 React workspace, Agent Hub, palette overlay, CSS
├── locale/en.json            plugin metadata title/description for Plugin Manager
├── icon.svg                  original Next mark
├── docs/                     architecture, usage, test report, limitations
└── tests/                    node:test unit + local mock-provider integration tests
```

### Data ownership

`%DSH_HOME%/next/state.json` is configuration and analytics for **this plugin**,
not session history and not a replacement for Session projections. It holds
connections (never plaintext keys), agent profiles, teams, tasks, runs, the
reviewable proposals, project memory, workflow presets and local analytics.
Writes go through one serialized queue and temp-file + rename. A malformed file
is quarantined as `state.corrupt-<timestamp>.json` and replaced with a fresh
state so the plugin remains usable.

Secrets are **not** in that file. They are stored through
`ctx.credentials.modifyRecord()` under `dsh-next/connection/<id>`. The API returns
only `hasKey` and never reads a secret back to the browser.

### Provider boundary

- `dsh-llm` backend: uses the configured DSH provider/model and `ctx.llm.stream`,
  inheriting its auth, catalogs, reasoning handling and token usage. No keys are
  copied or re-entered.
- `openai-compatible` backend: `/chat/completions` streaming, bearer auth. Covers
  DeepSeek's OpenAI-compatible endpoint, Qwen/OpenAI compatible gateways, Ollama's
  OpenAI compatibility, vLLM and custom services.
- `anthropic` backend: `/v1/messages` streaming with `x-api-key` and
  `anthropic-version`. Text deltas are surfaced; reasoning/thinking blocks are
  deliberately not exposed or stored as chat content.
- Both native HTTP adapters use abort signals, bounded retries for transient
  failures, response-size limits, normalized token usage and a connectivity probe.
  Integration tests run against a local mock server, not live vendor accounts.

### Orchestration and change control

A task can select several agent profiles and one execution mode: `single`,
`parallel`, `sequential`, `review` or `debate`. The orchestrator bounds
concurrency, streams visible progress into run records, persists structured
outcomes, passes prior outputs for review/sequential modes and cancels provider
requests through AbortControllers.

Coder-like agents may return a fenced `dsh-next-edits` JSON document. Next parses
it, checks every path is relative inside the selected project and verifies every
`search` snippet occurs exactly once. It stores a proposal with the original
file SHA-256. Nothing is written until the user clicks **Apply**. At apply time
the hash and snippets are verified again; external conflicts reject the entire
file proposal. Writes are atomic per file. Reject stores the decision without
modifying the project. We never silently overwrite concurrent user changes.

Context is retrieval-budgeted: a bounded project scan extracts language and
symbol metadata; the task runner selects a handful of relevant excerpts within
the configured character budget. Project memory is capped separately (latest 24
entries, 1,100 chars each) and earlier agent output is capped separately. It
does not send the whole repository.

### Client integration

- `main` keyed slot registers the `dsh-next`workspace; `sidebar.panellist` adds
  its sidebar entry using the same id.
- `shell.overlay` registers the global command palette; `Ctrl+K` is captured
  with a keydown listener installed inside `ctx.effect` and removed on teardown.
- Client code is a plain React module-loader factory. It imports no Harness
  client package and no third-party UI bundle. Styling uses DSH theme tokens and
  color-mix derivations so it follows light/dark changes. Data calls are
  same-origin `fetch` requests to the authenticated `/next-api` route with an
  explicit non-simple header; credentials stay in HttpOnly/ambient auth.
- Ephemeral UI state (active tab, filters, form drafts) stays in the browser.
  Domain state is reloaded from the Host on mount and after mutations.

### Security model

- Every API route is registered through the DSH web server with its default
  authenticated policy. No anonymous route exists.
- Mutating requests require JSON content type and `X-DSH-Next: 1`; origin is
  checked when present. Bodies are bounded and fields are validated.
- API keys never enter state files, logs, run records or responses.
- Project paths are canonicalized and every proposed edit path is validated
  against the selected root; path traversal and symlink escapes are rejected.
- Editing is proposal-first and explicitly user-approved. There are no implicit
  shell commands or network calls from agent output. Next does not auto-push.
- Prompt context treats repository content and memory as untrusted data and
  labels it with delimiters. Provider output cannot approve proposals or change
  policies; those actions remain Host-enforced user-only API calls.
- Retry counts, request timeouts and concurrency are bounded. Runs can be
  cancelled; partial outputs are retained only as history, never as applied edits.

## 3. Roadmap and this increment

### This increment (implemented and tested here)

- Bundle foundation, display metadata, icon, atomic state and secret handling.
- Next workspace visual system and 6 views: Overview, Agents, Teams & tasks,
  Review, Memory & project, Analytics.
- Agent Hub: multi-profile CRUD, DSH-discovered model routes, custom
  OpenAI-compatible and Anthropic connections, key-safe editing, connectivity
  test, enable/disable, health state.
- Teams and five orchestration modes, live status/usage, cancel, history.
- Multi-file search/replace proposals with diff preview, conflict-safe
  apply/reject.
- Bounded project index: file counts, language mix, symbol/file/content search,
  context selection.
- Editable project memory with categories and project scoping.
- Analytics from real runs: success, durations, tokens, failures, retries, per
  agent and per provider views; no invented cost.
- Global fuzzy command palette with recents and real actions.
- Automated tests and local mock HTTP provider integration.

### Next planned increments (not claimed as implemented)

- Durable restart-resume for queued/running tasks and checkpoints.
- Tool-calling loop that calls the bounded read/search tools with provider-native
  function schemas and records inspectable tool calls.
- Visual node-based workflow builder with conditions, approval gates and retry
  branches (the current increment has orchestration modes, not a graph editor).
- Optional verification-command runner with explicit user approval and captured
  test results.
- Git worktree isolation per coder agent, patch integration and rollback.
- Import/export of team templates, MCP/plugin registry extensions and external
  CLI agent adapters (Claude Code/Codex are not implemented or claimed).
- Live cost tables and budgets per provider; availability checks for streaming
  structured output; broader accessible keyboard testing and screenshots.
- Pause/resume for in-flight provider calls and a Frontend Intelligence Studio
  (screenshot-to-code, component discovery, visual-regression comparison).

## 4. Verification standard

`npm test` (node:test) exercises the pure functions and orchestration with a
local mock OpenAI-compatible/Anthropic server, including parallel task
completion, patch conflict rejection and credential non-disclosure. Syntax
checks run on every shipped JS file and manifest validation checks paths and
icons. Live installation is verified through the plugin manager application
result, live slot inspection and the initialized live state file. The actual API
handler is exercised behind a local HTTP server in `tests/server.test.mjs`.
Browser pixel verification is recorded separately in `docs/VERIFICATION.md` and
is not asserted when no browser control is available.
