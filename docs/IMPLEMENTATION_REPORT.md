# DSH Next — implementation report

> This report records the original 0.1.0 delivery. Evolution 2.0 and Evolution
> 3.0 are documented separately in [EVOLUTION_2_REPORT.md](EVOLUTION_2_REPORT.md)
> and [EVOLUTION_3_REPORT.md](EVOLUTION_3_REPORT.md); current test and render
> counts are in [VERIFICATION.md](VERIFICATION.md) (46 tests, 29 renders).
> Counts below describe the earlier increment and remain as historical evidence.

Date: 2026-12-27 (Asia/Tehran)
Running DSH: `0.3.0-rc.5`, profile `web`
Delivery form: installed Cordis bundle + web Client module

## 1. Baseline and architectural decision

The working directory was empty and was not a Git checkout. The running DSH is
the npm package `@deepseek-ai/dsh@0.3.0-rc.5` under the npx cache, with runtime
packages in `node_modules/@deepseek-ai`. There was therefore no buildable copy
of the Harness source tree to edit safely. Its documented extension seams are:

- a **bundle** with ordered `cordis.patch.yml` rows;
- a **Host Cordis plugin** with services registered as effects;
- an authenticated `ctx.webServer` route;
- a **Client module-loader React factory** registering into existing slots;
- DSH's `ctx.llm`, `ctx.credentials`, `agentDefaultModel` and theme systems.

Next was built as one bundle using those seams. It neither patches nor replaces
existing DSH UI or core modules. The original conversation, sessions, files,
terminal, approvals, permissions, settings, subagents and Agent Teams are
untouched. A side-by-side extension was chosen so that an upgrade/removal of
Next is reversible and does not break DSH's original working functionality.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the full baseline map and boundary
analysis.

## 2. Implemented features

### Foundation and workspace

- New **Next** sidebar entry (order 5, between Plugins and Schedules) and a
  keyed `main` panel with six routed views.
- Design system in `client.js`: token-derived colour variables, OKLCH accent
  hue shifts when supported, surfaces, text/label hierarchy, spacing, radii,
  shadows, buttons, inputs, badges, cards, callouts, modals, empty/loading
  states, reduced-motion handling and breakpoints at 1100/880/620 px.
- The view preserves the active tab in local storage; the workspace reloads
  domain state from the Host and polls only while a task is queued/running.
- Global **Ctrl+K** command palette registered in `shell.overlay`, available
  even when the Next workspace is not open. It has fuzzy search, grouped
  categories, keyboard navigation, recent commands, click actions, empty state
  and a real action registry. Dialogs (including the editor modals) implement
  their own focus trap and Escape handling.

### Providers and multi-agent management

- Agent Hub with reusable agent profiles: display name, role, description,
  system instructions, backend, specialties, permission (propose / read-only),
  temperature, max output, context characters, timeout, retry limit, reasoning
  effort, enabled state and last connectivity check.
- Eight built-in role presets and four starter teams. Initial profiles bind to
  the current live DSH default model (`qwencloud-token-plan/deepseek-v4.1-flash-1214`
  in this session).
- DSH-discovered providers and models are displayed read-only and callable via
  `ctx.llm.stream`; no key copying is needed for routes already configured.
- Native HTTP adapters for OpenAI-compatible Chat Completions and Anthropic
  Messages, including their distinct SSE formats, auth headers, endpoint
  construction, model catalogs, token usage normalisation, cancellation,
  timeouts and bounded retry for transient failures before output was emitted.
- Custom connections hold endpoint, protocol, model list, default model, retry
  limit, timeout and optional USD-per-million estimates. Keys go only to DSH
  credential records and are never returned. Editing a connection resets its
  last test; changing the key and clearing it at the same time is rejected.
- Connection and agent test operations record real latency/error results.
- Provider thinking fields are deliberately not shown or persisted by Next
  (`reasoning_content` in compatible streams, `thinking_delta` in Anthropic
  streams). The DSH `ctx.llm` bridge also ignores reasoning deltas.

### Project intelligence and memory

- Bounded local repository scan: max 4,000 files, 256 KiB per file, 24 M chars
  total, ignored build/dependency directories, no symlink traversal, NUL/binary
  detection.
- Language detection, symbol extraction for TypeScript/JavaScript, Python, Go,
  Rust, Java/Kotlin/C#, C/C++, PHP and Ruby, line metadata and index summary.
- Search over paths, extracted symbols and content with ranked snippets. The
  index is an in-memory cache, explicitly refreshable and invalidated after an
  applied proposal.
- Relevance-based context selection with token-ish word matching for task,
  focus file, symbols and content, source/manifest boosts, line-range excerpts
  and a caller-set character budget. The retrieval result is included in the
  run view so users can see what was sent.
- Project scoped memory with add/edit/delete, six kinds, tags, editable content
  and title. Memory is a transparent server-side store, injected with a separate
  cap (latest 24 entries, 1,100 chars each) and marked as untrusted data in
  prompts. The project-evidence character budget is applied separately.
- Prompt-injection warnings mark project files, memory, prior agent outputs and
  provider responses as data, never authority.

### Orchestration

- `TaskOrchestrator` manages a bounded active-task queue (`maxActiveTasks`) and
  bounded per-task parallel agent calls (`maxConcurrency`).
- Five modes:
  - single — one selected agent;
  - parallel — independent concurrent answers;
  - sequential — each selected agent receives prior outputs (stops on failure);
  - review — implementation run followed by concurrent reviewer runs;
  - debate — independent proposals, then a judge run. A reviewer role outside
    the participants is preferred when one is available.
- Each task persists the prompt, mode, team/agent selections, project path,
  focus file, generated context file list/budget, state, error/warning, summary,
  run IDs, timestamps and judge run.
- Each run persists agent identity at run time, phase, provider/model, status,
  duration, attempts, input/output/cache/reasoning tokens, optional estimated
  cost, error, visible output, parse errors and proposal IDs.
- Tasks can be cancelled while queued or running; AbortController reaches both
  native fetch streams and the DSH LLM stream. Partial output remains as
  cancelled-run history only.
- After a Host restart active/queued tasks become `interrupted`; they are never
  falsely shown as still running. Durable resume is not implemented.
- Error handling keeps other run results, marks a task `partial` when some
  selected agents fail, and keeps the task-level error visible.

### Reviewable multi-file edits

- Coder-style agents (permission `propose`) may append one or more fenced
  `dsh-next-edits` JSON blocks: `summary` plus
  `files[].path` / `files[].edits[].search` / `.replace`.
- Parsing validates the block shape and reports malformed blocks.
- Each file is path-normalised and bounded to 24 files, 40 edits/file, 16 K
  search chars, 24 K replacement chars, 1 MiB source text and project-relative
  existing regular files. Realpath must remain in the selected root.
- All searches must match exactly once at proposal creation and again at apply
  time. LF vs CRLF snippets are normalised while preserving CRLF files.
- SHA-256 of the original file is stored. Any later external change rejects the
  entire file proposal; no partial batch is applied.
- Apply preflights all files, writes each through a temp file and rename, and
  makes a best-effort restore across already-written files if a later write
  fails. Symlinks or paths resolving outside the project are rejected at apply.
- UI renders red/green replacement blocks per edit, shows byte deltas, requires
  an explicit confirmation dialog for Apply, offers Reject/Dismiss, and displays
  applied/conflict/invalid history. No auto-apply or auto-push path exists.

### Analytics and operations

- `computeAnalytics` derives metrics only from stored tasks/runs/proposals:
  - task completion/success rate, run success rate, average and p95 run duration;
  - input, output and cache-read token totals; retry count;
  - per-agent and per-provider run counts, success, average duration, tokens,
    retries, optional cost;
  - per-mode task counts and average task duration;
  - seven-day activity buckets; recent failures; proposal application counts,
    conflict count and acceptance rate;
  - cost only when a custom connection has both prices, otherwise “not reported”.
- Recommendations are deterministic, derived from the above measurements, and
  are suggestions only — nothing changes prompts/workflows/source automatically.
- Tool-call analytics explicitly states it is unavailable in this release.

## 3. Files

### New in the workspace (`C:\Users\user\Desktop\dsh`)

| File | Role |
|---|---|
| `package.json` | Bundle manifest, exports, `dsh.client`, `engines.dsh`, scripts |
| `cordis.patch.yml` | Inserts the Host row `id: dsh-next` |
| `index.js` | Host plugin entry, service wiring, authenticated API route, teardown |
| `client.js` | Browser module-loader factory: six views, dialogs, diff review, palette, CSS |
| `icon.svg` | Original Next mark |
| `locale/en.json` | Plugin Manager title/description/limitations |
| `README.md` | User/operator guide |
| `src/contracts.js` | Validation, role/team presets, state defaults and errors |
| `src/store.js` | Atomic JSON state, corrupt-file quarantine, interrupted-run recovery |
| `src/project.js` | Bounded project scanner, symbol extraction, search, context retrieval |
| `src/providers.js` | Native HTTP adapters, SSE parsing, retry/cancel, model probe, DSH bridge |
| `src/patches.js` | Edit-block parsing, path/hash guards, apply/reject conflict logic |
| `src/orchestrator.js` | Queue, five modes, prompt assembly, run/token persistence, cancellation |
| `src/service.js` | Validated CRUD for connections/agents/teams/tasks/proposals/memory/settings, snapshots, analytics |
| `src/server.js` | `/next-api` JSON API, auth/peer check, origin/header/body guards, action mapping |
| `docs/ARCHITECTURE.md` | Baseline architecture, extension design, security model, roadmap |
| `docs/IMPLEMENTATION_REPORT.md` | This report |
| `docs/VERIFICATION.md` | Actual verification commands/results and evidence/limits |
| `scripts/check.mjs` | Static manifest/syntax/security checks |
| `scripts/ui-smoke.mjs` | Optional React server-render smoke for every view/dialog |
| `tests/helpers.mjs` | Mock OpenAI/Anthropic server, fake credentials/LLM, temp tree helpers |
| `tests/providers.test.mjs` | Protocol, usage, reasoning suppression, retry, abort tests |
| `tests/patches.test.mjs` | Proposal parsing, conflict, traversal, CRLF, rollback tests |
| `tests/project.test.mjs` | Scan bounds/ignores, symbols, search, retrieval, cache tests |
| `tests/orchestrator.test.mjs` | Modes, tokens, review/debate, apply, memory, cancellation, key secrecy, validation |
| `tests/server.test.mjs` | Auth surface, header/origin/type constraints, memory action via HTTP |
| `tests/integration.test.mjs` | Custom OpenAI-compatible connection through the real service/orchestrator against local mock HTTP |

### Profile changes made by DSH's own plugin manager (not hand-edited)

- `%DSH_HOME%\profiles\web\package.json` — added
  `"@local/dsh-next": "link:C:/Users/user/Desktop/dsh"` and appended
  `@local/dsh-next` to `dsh.profile.bundles`.
- `%DSH_HOME%\profiles\web\pnpm-lock.yaml` — link dependency lock.
- `%DSH_HOME%\profiles\web\node_modules\@local\dsh-next` — linked workspace.
- `%DSH_HOME%\next\state.json` — created on Host activation; 8 agents, 4 teams,
  default project from DSH's working-directory service.
- No edit was made to the user's `cordis.patch.yml` or to installed Harness
  packages.

`pnpm` was absent from the system, which made the first plugin_manager install
fail with `'pnpm' is not recognized`. I installed `pnpm@10.34.10` with npm and
retried the manager action. The retry returned
`application: "applied", changed: true, warnings: []`.

## 4. Architecture changes

- Added a **plugin-owned domain model** separate from the DSH Session log.
  Session history remains DSH's source of truth for conversation; Next persists
  only its own task/team/memory/analytics state.
- Added a **provider-independent execution boundary** (`src/providers.js`) with
  two native wire adapters and a bridge to DSH's provider-neutral LLM service.
  The orchestrator depends on normalized streaming options, not vendor shapes.
- Added a **review-first edit protocol** (`dsh-next-edits`) with validation,
  hash guards and explicit approval; output text is never directly executed.
- Added a **bounded project retrieval layer** in front of model prompts, and a
  **project-scoped memory** table.
- Added a **Host-only authenticated `next-api`** with a client `fetch` wrapper.
  No new RPC/typert generation was required, which kept integration compatible
  with the installed version's generated Remote contracts.
- Added **Client slot registrations** only: `main` keyed `dsh-next`,
  `sidebar.panellist` id `dsh-next`, and `shell.overlay` id
  `dsh-next.palette`. The existing DSH app root, session components and styles
  are not replaced.

## 5. UI/UX improvements

- Cohesive "command center" shell rather than a collection of separate screens:
  top bar, collapsible (responsive horizontal) nav rail, six workspace views,
  status strip and bottom-left toasts.
- Hand-built token-driven visual system, with restrained violet/indigo/cyan
  accent hue shifts, glass panels, soft elevation, consistent radii and spacing.
- Clear primary actions (`New task`, `Add agent`, `Add connection`), states with
  designed loading, inline errors, empty states and toast feedback.
- Agent cards show role, routed model/provider, permission boundary, health,
  last test and explicit actions; connections show auth state without the key.
- Task composer supports team presets, mode descriptions, per-agent toggles,
  focus path, optional title and judge override.
- Expandable task history shows task timeline, context files, run phases,
  streaming-stage output, token/latency/attempt data, profile-derived identity
  and review links.
- Review queue puts pending changes first and provides real red/green diffs,
  byte deltas, conflict/invalid explanation, explicit Apply confirmation and
  Reject/Dismiss.
- Project tab combines repo path selection, index summary, language mix, search
  results, memory CRUD and a clear data-use explanation.
- Analytics uses simple CSS bar chart and accessible tables; no charting library
  or third-party UI dependency.
- Responsive breakpoints cover narrow side panels and small windows; the palette
  works globally from the DSH frame overlay; reduced-motion preference disables
  animation.

## 6. Security and reliability

- Authenticated route registration through the DSH web server; handler requires
  a live Peer. Mutating actions require `X-DSH-Next: 1`, JSON content type and a
  same-host `Origin` when present. Body limit 2 MiB.
- API keys stored only in DSH credential records; snapshot exposes only boolean
  `hasKey`; tests prove the secret does not appear in JSON snapshot or state
  file. Delete connection removes the record; in-use connections cannot be
  deleted until agents are reassigned/deleted.
- Path traversal, absolute paths, symlink targets outside the project, symlinks
  introduced before Apply, oversized/binary sources and duplicate/ambiguous
  search strings are rejected. Hash conflict prevents overwriting external edits.
- Generated model output never automatically writes or executes. File writes
  happen only after an explicit Apply API call from the user, with reference
  checks and best-effort rollback.
- Request timeouts start at 5 s up to 10 min; retry limits 0–3; active task slots
  1–6; per-task agent concurrency 1–12; context budget 2 K–60 K chars. Running
  tasks have cancellation through AbortController. Queue concurrency is bounded.
- Local state uses atomic rename and quarantines unreadable JSON. After restart
  in-flight tasks are marked interrupted instead of being resumed incorrectly.
- No shell/Git/network side effects originate from model text. Next uses no
  third-party browser UI module or CDN script.
- The prompt explicitly labels repository data, memory, previous outputs and
  provider output as untrusted data and state that they cannot grant permissions.

## 7. Test and verification results

Run on 2026-12-27 from the workspace:

- `npm test` — **29 tests, 29 pass, 0 fail**; includes mock HTTP protocol tests,
  patch conflict/rollback tests, sequential/review/debate tests, cancellation,
  credential non-disclosure, real API security through Node's HTTP server and a
  full custom-connection agent run.
- `npm run check` — **passed**: 19 JavaScript files syntax-checked; manifest,
  resource, sidebar/main/overlay registration markers, palette shortcut and
  security guards validated.
- `node scripts/ui-smoke.mjs` — **22 component render checks passed**, 0 React
  warnings, after installing React 19.3.1 in a temporary test-only prefix. It
  server-renders all six views, complete shell, bar/empty states, live/completed
  run rows, editors, confirmation, closed/open palette, connections branch.
- Live Host registration (plugin_manager `application: applied`), live state
  seeded to 8 agents/4 teams, live `sidebar.panellist`, `main` and
  `shell.overlay` occupants confirmed via `cordis_inspect`. Details and
  limitations are in [VERIFICATION.md](VERIFICATION.md).

## 8. Known limitations and remaining roadmap

Not implemented and not claimed: provider-native tool loops/structured outputs,
visual graph workflow designer, external CLI agents, Git worktree isolation,
verification-command runner, auto test/coverage execution, durable run resume,
cross-provider cost catalogues, pause/resume of in-flight provider calls,
Frontend Intelligence Studio features (screenshot-to-code, visual regression),
browser pixel verification in this environment.

The ordered next steps are in [ARCHITECTURE.md](ARCHITECTURE.md#3-roadmap-and-this-increment)
and [README.md](../README.md#next-roadmap): read-only provider tool loop with a
Tool Call Inspector, durable checkpoints, visual executable workflows,
approval-gated verification commands, Git worktree isolation, external agent
adapters, routing/cost budgets.

An independent UI/UX review was run before delivery and produced concrete
fixes now included: explicit execution-plan validation, safe rerun behaviour,
conflict-state refresh after failed actions, first-run connection testing,
one-shot intent consumption, accessible palette/form semantics and focus
restoration, DSH macOS frame clearance, paired price validation, visible poll
failure state, live team-membership sync, the Edit pencil glyph, and no hidden
analytics day at narrow widths. See `docs/VERIFICATION.md` for the audit trail;
browser-level click/visual re-verification remains the open limit.
