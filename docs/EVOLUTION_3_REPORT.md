# DSH Next — Evolution 3.0 implementation report

Date: 2026-12-29
Delivered package: `@local/dsh-next@0.3.0` (in-place upgrade of the installed 0.2.0)
Runtime: DSH `0.3.0-rc.5`, profile `web`
Workspace: `C:\Users\user\Desktop\dsh`

## 1. Summary

Evolution 3.0 adds two real capabilities to the existing Next bundle without
rewriting its Host service, storage, authenticated API, orchestrator modes,
review safety or Client slot integration:

1. **Provider-native tool execution loops** for DSH model routes,
   OpenAI-compatible Chat Completions and Anthropic Messages.
2. **External agent runtime adapters** for the installed Claude Code CLI and
   Codex CLI, using each CLI's own authentication and deliberately restricted
   to read-only operation.

It does **not** claim the full autonomous-platform scope. The coding workspace,
autonomous verification command execution, Git worktree isolation, durable
pause/resume/checkpoints and visual workflow builder are not implemented. See
section 6 for the detailed, explicit non-goals. Existing Evolution 2.0 views,
data, agents, teams, connections, memory, review pipeline and modes are
preserved.

## 2. Priority 1 — native provider tool execution

### 2.1 Tool registry and schemas

New `src/tools.js` provides a project-scoped tool registry. Each tool has a
name, description, JSON Schema parameters, read/proposal semantics and a
handler. `validateToolArguments()` validates type, required fields,
additional-property rejection, enum, string length, numeric bounds, array
bounds and nested objects before dispatch.

Five tools are registered per run:

| Tool | Access | Behaviour |
|---|---|---|
| `list_files` | read | Lists indexed text files, optionally under one relative directory, with language and byte size. |
| `read_file` | read | Returns numbered lines from an indexed file. Supports a bounded line range and result-size budget. |
| `search_project` | read | Uses the existing bounded project index for path/symbol/text search and returns snippets with scores. |
| `get_project_memory` | read | Reads saved project-scoped memory, optionally filtered by kind. |
| `propose_edits` | propose only | Sends exact search/replace edits through `prepareProposal()`. It records a pending review proposal and never writes a file. Invalid proposals are returned to the model as an error result and are not stored. |

Files are read from the already scanned project index, not from arbitrary
absolute paths. Path traversal, outside-project paths, unindexed files, unknown
tools and malformed JSON arguments are rejected. No shell, command, network or
file-write tool exists in this release.

### 2.2 Loop, limits, cancellation and recovery

`runAgentToolLoop()` is provider-neutral. A provider session supplies
`next(toolResults, { disableTools })`, and the loop supplies:

- multi-step calls until the model returns a final answer;
- parallel execution of all tool calls in one model turn (concurrency 4),
  with results returned in original call order;
- a maximum of **4 tool rounds** and **24 tool calls** per run
  (`TOOL_LIMITS`); a 20-second per-tool timeout and 12,000-character result
  cap;
- cancellation via the run's `AbortSignal`, checked between steps and passed
  into tool execution;
- recoverable tool errors: unknown tool, validation failure, timeout, or a
  handler rejection become `is_error` tool results so the model can diagnose
  and recover;
- if a budget is reached, the model is asked for one final no-tools answer;
  remaining extra calls are not executed. A warning is recorded in
  `run.toolWarning`;
- usage/attempt aggregation across all model calls in a tool run.

Profiles have an editable **Native project tools** toggle (`agent.toolAccess`,
default true). The runtime path ignores this setting because external runtimes
bring their own tool loop. Judge runs do not get tools.

### 2.3 Provider protocol support

- **DSH model routes (`ctx.llm.stream`)**: new `createDshToolSession()` builds
  canonical user, assistant, tool-call and tool-result messages. Tool schemas
  are sent through the documented `tools` option. The session captures emitted
  blocks, including reasoning blocks and the adapter's `replayState`, and
  returns them to the next request through a canonical assistant message.
  Those fields remain only in the in-memory loop transcript.
- **OpenAI-compatible Chat Completions**: new `createOpenAiToolSession()`
  sends function tools and `tool_choice: 'auto'`, accumulates indexed streamed
  `tool_calls` argument fragments, emits the assistant `tool_calls` message and
  sends `role: 'tool'` results with `tool_call_id`. `reasoning_content` is
  accumulated and echoed on the next assistant message when the endpoint sent
  it, but is never returned as visible text or written to run/state.
- **Anthropic Messages**: new `createAnthropicToolSession()` sends
  `input_schema` tools, accumulates `tool_use` / `input_json_delta`, preserves
  assistant `thinking` blocks and signatures for native continuation, and sends
  `tool_result` blocks in a user message. Thinking content is never returned
  to the UI, run output or state.
- Non-stream JSON responses and streamed SSE responses are handled for both
  native HTTP protocols. Existing retry rules apply only before visible text
  was emitted; the existing `stream_options` compatibility retry is retained.

A mock HTTP suite verifies actual wire request/response shapes for both native
protocols, including parallel calls, tool-result messages, reasoning replay
and thinking signatures. There was no paid live vendor call for OpenAI,
Anthropic or the DSH model route; those paths are covered by protocol and
orchestrator integration tests. Real runtime tests are described in section 4.

### 2.4 Tool execution history and UI

Runs gain:

- `toolCalls`: records with `localId`, provider `callId`, name, truncated
  `argumentsPreview`, status (`running/completed/error/cancelled`), timestamps,
  duration, result summary, error and optional source (`codex-cli` etc.);
- `toolRounds`, `modelCalls`, `toolWarning`, `runtimeSessionId`.

The new **Tool Call Inspector** is a collapsible details panel in every run in
Tasks. It shows tool name, call id, status, duration, arguments preview, result
summary and errors, plus tool-round/model-call counts. Tool calls are also
counted in Agent Network/Live execution monitor and Runtime Sessions. Run
`providerLabel` displays the external runtime name.

In-progress records are marked cancelled/error if the run fails. Tool results
are summarized in history; full model-facing results are not persisted.

## 3. Priority 2 — external agent runtimes

New `src/runtimes.js` provides a dedicated `RuntimeManager` and separate parser
flows for two real CLI protocols. No production path substitutes a mock for a
runtime; tests inject a fake spawn explicitly.

### 3.1 Discovery and authentication

`RuntimeManager.inventory()` probes the commands available on `PATH` (or
`DSH_NEXT_CLAUDE_PATH` / `DSH_NEXT_CODEX_PATH` overrides) with `--version` and
the CLI's own authentication status. Results are cached for 60 seconds for
snapshots. The Provider integrations page shows each runtime's detected
version, permission policy, auth state, and check time. An agent profile using
an external runtime shows `Runtime ready`, `Runtime not signed in`, or
`Runtime not installed` availability.

State observed on this machine at verification time:

| Adapter | Binary | Version | Authentication |
|---|---|---|---|
| Claude Code CLI | `claude` | `2.1.334 (Claude Code)` | Installed; `claude auth status --json` reported `loggedIn: false`. |
| Codex CLI | `codex` | `codex-cli 0.179.0` | Installed; `codex login status` reported `Logged in using ChatGPT`. |

Claude Code is therefore a real adapter but was not executed live here until
the user signs in. Codex was exercised with the real CLI.

### 3.2 Claude Code adapter

Runs `claude -p --output-format stream-json --verbose --permission-mode plan --tools Read,Glob,Grep --session-id <uuid>` (plus optional `--model`). Prompt is sent on stdin. The adapter parses stream JSON events for system/session id, assistant text and `tool_use`, tool results from user messages, final `result`, usage, total cost and errors. Thinking blocks are ignored/excluded from output. The CLI's own authentication is required; no token is copied into Next state.

### 3.3 Codex CLI adapter

Runs `codex exec --json --color never --skip-git-repo-check --sandbox read-only --config approval_policy="never" -C <project> -` (plus optional `--model`). Prompt is sent on stdin. The adapter parses JSONL `thread.started`, `turn.started`, `item.started/item.completed`, `turn.completed` and failure events. It records thread id and usage, maps read-only `command_execution`/`mcp_tool_call`/`web_search`/`file_change` tool events into tool history, ignores `reasoning` items and never adds them to visible output or persisted records.

### 3.4 Process lifecycle, cancellation and output

- CLI child processes are spawned directly with argv arrays (no shell), cwd set
  to the task project and windows hidden. Output is streamed from stdout (JSONL
  or event blocks) and stderr is diagnostic only.
- `AbortSignal` triggers process-tree termination (`taskkill /T /F` on Windows,
  direct kill on POSIX); a timeout does the same. Cancellation rejects the run
  as cancelled rather than completed.
- Non-zero exit, missing binaries, unauthenticated CLIs, malformed/missing final
  events surface as explicit `ProviderError`s; stderr is bounded and clipped.
- New session/thread ids are recorded per run in `runtimeSessionId`.
- External runtimes are **always read-only**: Codex uses its read-only sandbox;
  Claude uses plan permission mode and only Read/Glob/Grep. Next never passes
  `--dangerously-bypass...`, workspace-write sandboxing or write tools. File
  changes can only be returned as `dsh-next-edits` proposals and still require
  the normal Review/Apply step. Runtime agents do not use the DSH-native tool
  registry.

### 3.5 Real CLI verification performed

A real Codex run was invoked through `RuntimeManager.run()` against a fresh
temporary directory containing only a probe `package.json`:

- exit 0 and a final visible answer identifying the package name;
- `thread.started` session id captured;
- read-only `command_execution` recorded as completed with its command and output
  summary, visible only through the runtime's read-only sandbox;
- usage normalization returned input/cache/output counters;
- a second probe confirmed reading a project file via a read-only command.

No file modification was requested or granted. The Claude adapter's probe found
the installed binary and correctly reported not signed in; a fake-spawn parser
test covers its event stream and cancellation without claiming a live Claude
run.

## 4. What was not implemented (honest scope)

The following requested priorities remain unsupported. They are not simulated,
and the UI does not offer fake controls for them.

- **Integrated coding workspace (Priority 3):** no new file explorer, code
  editor, integrated terminal, Problems panel, Test Results, Git Changes,
  live preview or AI assistant sidebar. DSH already owns editor/terminal/session
  surfaces; Overview still opens DSH's workspace conversation instead of
  pretending a decorative IDE works. No supported DSH editor integration was
  found that could be safely reused inside Next's current slot boundary.
- **Autonomous verification (Priority 4):** no execution of configured project
  checks/tests, no failure-diagnosis/retry workflow and no verification runner.
  Next never marks code as verified when tests were not executed. The tool loop
  has no shell/test tool.
- **Safe parallel development (Priority 5):** no Git worktree isolation,
  per-agent working directories, ownership tracking, merge review, conflict
  detection, checkpoints or rollback. Concurrent native tool runs share one
  read-only project index; edits remain whole-proposal reviewed changes and
  are never silently applied.
- **Durable orchestration (Priority 6):** no persistent checkpoints, pause,
  resume, crash recovery/replay, retry policies, dependency graph or
  long-running task manager. Existing state persistence and cancellation are
  retained; active tasks still become interrupted after a Host restart.
- **Visual workflow builder (Priority 7):** no node-based workflow designer,
  workflow templates, condition/approval/test nodes or stored executable
  workflows. The existing five orchestration modes remain the mechanism.
- **Other non-goals:** native Gemini, native Ollama protocol, arbitrary custom
  runtime loading, provider-native write tools, autonomous direct file edits,
  hunk-level approval/rollback, automatic Git branch/commit/push, Frontend
  Intelligence Studio, team review-policy automation and provider benchmark
  routing.
- **Cost:** OpenAI/Anthropic/DSH live calls were not exercised in this session;
  local mock protocol tests and fake-LLM orchestration tests cover them. Only
  the Codex CLI was exercised against a real account. Claude Code requires
  sign-in before it can run, and Ollama was not installed for a live test.

## 5. Files and verification

New files:

- `src/tools.js` — tool registry, argument validator, safe handlers and
  provider-neutral loop.
- `src/runtimes.js` — RuntimeManager and external runtime adapter/event parsing.
- `tests/tools.test.mjs` — schema validation, project registry security,
  multi-step/parallel loop, reasoning-state non-leak, recovery, propose tool,
  toolAccess off, budget enforcement.
- `tests/tool-protocols.test.mjs` — real local HTTP protocol agreement tests for
  OpenAI-compatible and Anthropic Messages tool streams.
- `tests/runtimes.test.mjs` — discovery/cache/auth, Codex and Claude event
  parsing, read-only policy flags, cancellation, service/orchestrator runtime
  integration.
- `docs/EVOLUTION_3_REPORT.md` — this report.

Modified:

- `src/providers.js` — three provider tool sessions and stream consumers.
- `src/orchestrator.js` — tool loop dispatch, proposal tool, runtime backend
  path, tool history/usage, read-only runtime prompt.
- `src/service.js` — tool access and runtime backend validation, runtime
  availability, runtime inventory in snapshot, runtime agent tests.
- `src/contracts.js` — runtime adapter catalog, implemented runtime integration
  entries and tool access seed flag.
- `index.js` — pass `RuntimeManager` to NextService.
- `client.js` — tool inspector, agent tools toggle, runtime backend editor,
  provider runtime status, runtime/tool counts, version 0.3.
- `tests/helpers.mjs` — scripted DSH LLM test helper and request snapshots.
- `scripts/check.mjs` — 0.3 feature/safety markers.
- `scripts/ui-smoke.mjs` — 29 component-render checks.
- `package.json`, `locale/en.json`, `README.md`, `docs/ARCHITECTURE.md`,
  `docs/VERIFICATION.md` — version, scope and verification updates.

Verification results after Evolution 3.0:

- `npm test` → **46 tests, 46 passed, 0 failed**.
- `npm run check` → **passed**, 24 JavaScript/MJS files syntax-checked plus
  manifest, resource, feature-marker and security-guard checks.
- `node scripts/ui-smoke.mjs` → **29/29 component render checks passed**, zero
  React warnings/errors, including Tool Call Inspector, Tools toggle, external
  runtime inventory, runtime Agent editor and 2.0 views/panels.
- Live DSH plugin recompose verified with `plugin_manager set_plugin` on
  `include:dsh-next`; see `docs/VERIFICATION.md` for the live state evidence.
- Live `RuntimeManager.inventory(true)` discovered real Claude Code 2.1.334
  (unauthenticated) and Codex CLI 0.179.0 (logged in).
- Real Codex CLI end-to-end run succeeded in a temporary directory with only
  read-only tools, as described in section 3.5.

## 6. Recommended next increment

1. Approval-controlled verification tools (allowlisted test/lint/typecheck
   commands with captured results) and explicit verified/unverified status.
2. Durable checkpoints, pause/resume and recovery for tool loops/runtime
   processes.
3. Hunk/file-level review, rollback snapshots and per-task ownership labels.
4. Git worktree isolation plus merge review and conflict detection.
5. A focused coding workspace via supported DSH editor/terminal surfaces.
6. Executable visual workflows with approval/test nodes and templates.
7. Native Gemini/Ollama adapters and more external runtimes, each with an
   honest capability/auth status.
