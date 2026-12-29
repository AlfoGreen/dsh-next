# DSH Next — verification record

Run date: 2026-12-27 (Asia/Tehran)
Runtime: DSH `0.3.0-rc.5`, profile `web`, `http://127.0.0.1:3080`
Workspace: `C:\Users\user\Desktop\dsh`

## Evolution 3.0 verification (latest — 2026-12-29)

Final commands run from the workspace:

```powershell
npm test
npm run check
node scripts/ui-smoke.mjs
```

- `npm test` — **46 tests, 46 passed, 0 failed, 0 cancelled, 0 skipped**
  (latest runs ~666–735 ms; `node --test tests/*.test.mjs`).
- `npm run check` — **passed**, 24 JavaScript/MJS files syntax-checked plus
  manifest/resources, 3.0 feature markers and the existing security guards.
- `node scripts/ui-smoke.mjs` — **29/29 server-render checks passed with 0 React
  warnings** using temporary React/ReactDOM 19.3.1. New checks include the Tool
  Call Inspector, native project tools control, external runtime inventory,
  and the runtime-backed Agent editor; all prior views/panels were re-rendered.

New automated coverage added in Evolution 3.0 (15 tests over three new test
files):

- JSON-Schema argument validation (required fields, enum, bounds, additional
  properties); read-only project registry (`list_files`, `read_file`,
  `search_project`, `get_project_memory`); path-traversal rejection; unknown
  tool rejection; `propose_edits` enabled only for proposing agents.
- DSH native tool loop via a scripted `ctx.llm.stream`: parallel tool calls,
  tool-call block replay, tool-result messages, multi-call usage aggregation,
  failed argument recovery, pending-tool proposal without file writes,
  `toolAccess=false` legacy path, tool round/call budget behavior and the
  in-memory-only handling of reasoning/replay state. Assertions verify a
  private-reasoning sentinel never appears in run output, snapshot or state.
- Real local HTTP protocol fixtures for OpenAI-compatible streaming
  `tool_calls` deltas + `reasoning_content` replay, and Anthropic `tool_use` /
  `input_json_delta` + thinking signature replay + `tool_result` blocks.
- Runtime inventory cache and authentication status; Codex JSONL event parsing
  (thread id, read-only command tool event, hidden reasoning omission, usage,
  read-only sandbox args); Claude stream-json event parsing (session id,
  `tool_use`/`tool_result`, hidden thinking omission, usage, cost, read-only
  tools/permission flags); missing sign-in refusal; process cancellation;
  runtime-backed agent creation, availability, Test Agent and orchestrator run.

Live environment evidence:

- `RuntimeManager.inventory(true)` executed the real probes:
  **Claude Code CLI `2.1.334 (Claude Code)`** is installed; its
  `claude auth status --json` reported `loggedIn: false`. **Codex CLI
  `codex-cli 0.179.0`** is installed; `codex login status` reported
  `Logged in using ChatGPT`.
- A real Codex CLI run was executed through `RuntimeManager.run()` in a fresh
  temporary project. It exited 0, returned the read-only package-name answer,
  captured a `thread.started` id, recorded one completed
  `codex.command_execution` tool event, and normalized input/cache/output
  usage. No workspace write was requested or granted. A second real probe read
  a project file through Codex's read-only sandbox.
- After implementing 3.0, `plugin_manager set_plugin` on `include:dsh-next`
  with `enabled: true` returned `application: "applied"`, `warnings: []`.
  The linked profile package reports version `0.3.0`.
- Live state after recompose is unchanged: 8 agents, 10 teams, 0 tasks, 0
  runs, 0 proposals, `teamPresetsVersion = 2`. Live sidebar slot shows the
  `dsh-next` occupant active at order 5. The live state contains no test
  private-reasoning sentinel.

Not verified live in 3.0:

- No paid live calls to OpenAI, Anthropic or the DSH model route were made
  while testing 3.0. Those protocol/tool-loop paths are covered by the local
  mock HTTP servers and scripted DSH `ctx.llm` unit tests. Existing Evolution
  2.0 behavior was re-run in the 46-test suite.
- Claude Code was not executed because this machine's CLI is not signed in.
  Its real binary/version/auth probe was executed; its event parser and
  cancellation path were exercised with an injected child-process fixture.
- Ollama is not installed on this machine, so neither its OpenAI-compatible
  endpoint nor a native protocol was live-tested.
- No browser pixel/click-through capture was possible: the desktop automation
  permission timed out in the earlier session. UI evidence is the installed
  slot registration and the 29 server-render checks, not a fabricated
  screenshot.

The remainder of this file records the earlier Evolution 2.0/1.0 verification
and is retained as history; where counts differ, the Evolution 3.0 section
above is current.

## Automated checks actually run

### 1. Host, provider, API and integration tests

Command:

```powershell
npm test
```

Result after Evolution 2.0: **31 tests, 31 passed, 0 failed, 0 cancelled,
0 skipped** (latest runs 600–950 ms).
`node --test tests/*.test.mjs`.

Covered paths include:

- Seed from the live default-model service: 8 role profiles and all 10 team
  presets (4 original + 6 Evolution 2.0 presets).
- Additive team-preset migration is idempotent on an existing state.
- Team concurrency is validated (1–12) and copied from the selected team into a
  new task; task-level concurrency reaches the orchestrator worker limit.
- The snapshot provider-integration catalog separates implemented adapters
  (`dsh-model-routes`, `openai-compatible`, `anthropic-messages`), Ollama's
  compatible route, and explicitly planned/non-selectable integrations
  (Gemini native, Claude Code CLI, Codex CLI, custom runtimes).
- Parallel agents on the DSH bridge, with per-run usage/token accounting.
- Sequential handoff: the later agent's prompt contains the earlier output.
- Review mode adds a reviewer run after the implementer.
- Debate mode adds an independent judge run; reviewer is preferred as judge.
- Coder proposal stored with `pending` status and not written before Apply;
  explicit Apply changes the file and records the applied file list.
- External edit between proposal and Apply is rejected by SHA-256 conflict
  check; the conflicting file remains unchanged.
- Cancellation during a live run reaches AbortController; no proposal is
  created and the run/task are marked cancelled.
- Memory CRUD and injection into prompt; untrusted-data wording present.
- API key stored in fake DSH credentials; the raw secret is absent from the
  JSON snapshot, state file, agents and run outputs; deleting a connection
  removes its credential record; in-use connection deletion is refused.
- Invalid settings/task input is rejected.
- Single mode rejects extra selected agents; sequential, review and debate reject
  a single enabled agent instead of silently running fewer roles.
- `dsh-next-edits` parsing and malformed JSON reporting.
- Path traversal, absolute paths, duplicate file proposals and ambiguous
  search snippets invalidate the whole edit batch.
- CRLF files accept LF snippets while preserving CRLF.
- Second-file write failure restores the first written file (best effort).
- Bounded scan skips `node_modules`/`dist`, binary data and counts languages,
  symbols and relevant context under the character budget.
- OpenAI-compatible model probe and bearer auth; SSE stream text, usage,
  `reasoning_content` suppression; server rejecting `stream_options` retried
  without it; transient 503 retried; aborting a slow stream.
- Anthropic model probe and `/v1/messages` SSE text, cache-read usage, and
  `thinking_delta` suppression.
- The actual `createApiHandler` behind a real `node:http` server: health,
  snapshot, missing custom header → 403, wrong content type → 415, cross-origin
  → 403, valid memory action → 200 with updated snapshot, invalid input → 400,
  wrong method → 405, unknown path → 404.
- A real service + orchestrator task using a custom OpenAI-compatible connection
  against the local mock HTTP server: completed run, provider attribution,
  model, output, tokens, attempts, and secret-free snapshot/state file.

### 2. Static checks

Command:

```powershell
npm run check
```

Result: **passed**. It checks 19 JS/MJS files with `node --check`, the bundle
manifest, `engines.dsh`, required resources, icon size/SVG shape, locale
metadata, no declared detail document without an image, patch insertion, the
Client's three slot names, the `Ctrl+K` handler, absence of imports of Harness
Client UI packages/CDNs and Host route security markers.

### 3. Client component render smoke

Command:

```powershell
node scripts/ui-smoke.mjs
```

Test-only dependencies: React/ReactDOM **19.3.1** installed in
`%TEMP%\dsh-next-react-test`, not saved in this bundle's manifest or state.
The script loads `client.js` through a fake `window.__ModuleLoader__.load` in a
Node VM, gets the real component functions via an in-memory test-only injection
of the return statement, renders with `react-dom/server`, and fails on React
errors/warnings or missing expected content.

Result after Evolution 2.0: **28/28 component render checks passed with 0 React
warnings**, including:

- loading workspace shell with skeleton blocks; full workspace with TopBar, nav rail, seven nav items
  and content;
- TopBar and StatusBar;
- Overview 2.0 with live agent activity, active tasks, connection health, model
  usage, execution history, pending approvals, project health, failure alerts,
  recent file changes and quick actions; plus its zero-task onboarding state
  with three starter-prompt cards;
- Agent Network live and idle states, the SVG orchestrator/task/agent graph,
  agent inspector and live execution monitor;
- Agent Hub with eight agents and the model routes section;
- Agent Hub using the model-connections branch with the fixture connection/key
  state, the real runtime-sessions list, and the provider-integration catalog;
- Teams & tasks with composer, teams, task history, active/completed tasks;
- Review queue with pending proposal diff/file, Apply action and a verified
  side-by-side diff presentation;
- Memory & project with project index summary, search UI, memory entry;
- Analytics with KPIs, chart, tables, recommendations;
- completed RunView, expanded completed task, expanded running task;
- Agent, Connection, Team (execution order + concurrency controls), Memory and
  Settings editors, ConfirmDialog;
- Palette closed (null) and open with groups, recent-capable list, command
  items and the new Agent Network navigation entry.

This is **server-rendered component verification**, not an interactive browser
session: React useEffect handlers, focus movement, fetch from a real DSH page,
clipboard, and real pointer/keyboard clicks were not executed by this script.
Those paths are covered by static checks, code review, API tests and Host
integration state, and remain less verified than the pure functions.

## Live DSH integration evidence

### Install

The workspace was empty; the only project present was the installed
`@deepseek-ai/dsh@0.3.0-rc.5` npm package.

1. First `plugin_manager install_bundle` attempt failed because the Host's
   pnpm-backed installer reported `'pnpm' is not recognized`. This was an
   environment prerequisite, not a plugin code failure.
2. Installed `pnpm@10.34.10` using npm (`npm install -g pnpm@10`).
3. Retried the manager install. Result: `stage: "enable"`, `enabled: true`,
   `changed: true`, **`application: "applied"`**, `warnings: []`,
   `version: "0.1.0"`. The profile dependency is
   `"@local/dsh-next": "link:C:/Users/user/Desktop/dsh"`.
4. After the final UI/UX review fixes and final test run, ran `plugin_manager set_plugin` on
   `include:dsh-next` with `enabled: true` to recompose. Result:
   `application: "applied"`, `changed: false`, `warnings: []`.

### Live Host

- Plugin row `include:dsh-next` (`moduleName: @local/dsh-next`, patchId
  `dsh-next`) reports `enabled: true`, `fiberPhase: "active"`.
- `%DSH_HOME%\next\state.json` was initialized from the live DSH default model
  on the first install: 8 agent profiles, 4 teams, 0 tasks, 0 connections,
  0 memories. The seeded backend is
  `qwencloud-token-plan` / `deepseek-v4.1-flash-1214`.
- **Evolution 2.0 live migration:** after recompose, the same live state now has
  **10 teams** (the original 4 preserved plus the 6 new presets), and
  `settings.teamPresetsVersion = 2`. No tasks were present before or after, and
  no user team was removed. Each new preset has its concurrency value, e.g.
  Full-Stack Engineering `4` with 5 members. The linked profile package reports
  version `0.2.0`, and `set_plugin` returned `application: "applied"`.
- The initial default project path was populated from DSH's working-directory
  service (not from the npx package directory).

### Live Client slot inspection via `cordis_inspect` (after recompose)

- `sidebar.panellist` occupants: Plugins (order 0), **`dsh-next` registrant
  `dsh-next` id `dsh-next` order 5 active true**, Schedules (order 10).
- `main` occupants: conversation, plugins, schedules, **dsh-next key `dsh-next`
  active true**.
- `shell.overlay` occupants include **registrant `dsh-next`, id
  `dsh-next.palette`, order 70, active true**, alongside the shipped overlays.
- These declarations show the Client module executed and registered its
  renderers. They do not by themselves prove that every pixel is visually
  correct.

### Not verified live

- **No live browser screenshot or interactive click-through.** Desktop
  automation consent requests for Chrome and Brave timed out in this
  environment, so the running page's rendered Next view could not be captured.
  Per the verification rules, no mock browser page or substituted screenshot is
  claimed as product verification.
- **No real paid/provider task call was made from the live Host.** The live
  `ctx.llm` route was discovered and seeded, but an actual live model invocation
  would spend quota. Provider adapters were exercised against a local mock
  HTTP server, and the orchestrator/`ctx.llm` bridge against a deterministic
  fake LLM. Real vendor account behavior (quota, live model catalogs, provider
  outages) remains unverified in this session.
- **No live click-driven mutation of Host state through the authenticated web
  route** was made. The actual API handler was tested behind a real HTTP server
  in the unit suite; the live route was registered with required auth (it
  returned 401 for an unauthenticated probe before browser admission, as
  expected for this server).
- **No remote-push, shell, Git, filesystem-apply, or destructive operation was
  performed** by a model during verification. Review-apply was tested only on
  temporary test trees.

## Residual risk / review notes

- Parentheses/structure regressions occurred twice in early Client builds and
  were caught by the server-render smoke (`HubView` connections branch); the
  final script includes content assertions for this branch. The test-only
  `__internals` injection is never written to the shipped bundle.
- The Host's `ctx.llm` API shape is from the installed 0.3.0-rc.5 service
  inspection; a future DSH version change can require compatibility work. The
  bundle declares `engines.dsh: ^0.3.0-rc.5`.
- The state file is plugin-local, not a DSH projection, and active tasks do not
  survive a Host restart.
- No claims are made for Windows-unrelated platforms beyond the adapter's
  standard Node APIs.

## UI/UX expert review and follow-up

An independent read-only UI/UX review subagent inspected the Client source,
Host orchestration rules and rendered markup. It confirmed the Next sidebar
entry, seven-section rail, primary New task CTA and review flow are discoverable,
then raised concrete issues. These were fixed and re-verified by syntax checks,
the then-current test and render suites:

- Mode/selection mismatch: the composer now previews an explicit execution
  plan, supports choosing the review implementer, shows a blocking validation
  message for impossible counts, disables Run task, and displays the planned
  run count. The Host enforces the same single/sequential/review/debate rules.
- Apply conflict stale state: any failed action now triggers a silent snapshot
  refresh, the confirmation closes in all cases, and the fetched snapshot shows
  the conflict status created by the Host.
- Provider onboarding: a successfully created connection now switches Hub to
  the Connections tab and immediately runs its first connectivity test; the
  created profile prompts only when the test result is known.
- One-shot palette intents are consumed on first handling, so they no longer
  replay on the next mount.
- Command palette accessibility: combobox/listbox and active-option semantics,
  Tab containment, Escape handling independent of the focused child, and focus
  restoration to the previously focused element on close.
- Form controls are linked to generated label ids and hint ids (including
  select and textarea controls); modals restore focus on close.
- Added DSH's macOS frame top/leading clearance to the Next topbar.
- Price fields now require both values or neither.
- Silent live-poll failures now show a persistent “live refresh failed” banner
  while retrying instead of leaving stale running data with no warning.
- The selected team's current membership is derived on every render, so editing
  a team immediately updates the composer count, selection and plan.
- “Run again” uses a removed team's explicit agent list safely (the Host now
  tolerates a missing team when explicit agents are supplied), omits a missing
  judge, and is hidden with an explanation when its agents are disabled/deleted.
- Added the missing pencil `edit` icon path and removed the narrow-screen rule
  that hid the oldest analytics day.

No browser-interactive re-test was possible; the follow-up verification is
static + unit/API + server-render smoke, with that limit stated above.
