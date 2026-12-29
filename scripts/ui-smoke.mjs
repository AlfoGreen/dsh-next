/**
 * Optional component-render smoke check. This is not part of `npm test`
 * because React is supplied by the DSH Web bundle, not by this plugin.
 * Install react@19 and react-dom@19 in a temporary prefix, then set
 * DSH_NEXT_REACT_DIR to that prefix (defaults to
 * %TEMP%/dsh-next-react-test on Windows).
 */
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import vm from 'node:vm'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { NextService, computeAnalytics } from '../src/service.js'
import { NextStore } from '../src/store.js'
import { FakeCredentials, createFakeLlm, tempDir, writeTree } from '../tests/helpers.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const reactDir = process.env.DSH_NEXT_REACT_DIR || path.join(os.tmpdir(), 'dsh-next-react-test')
const req = createRequire(path.join(reactDir, 'package.json'))
let React, renderToStaticMarkup
try {
  React = req('react')
  ;({ renderToStaticMarkup } = req('react-dom/server'))
} catch (error) {
  console.error(`UI smoke check skipped: React is unavailable in ${reactDir}. ${error.message}`)
  process.exit(2)
}

const projectRoot = await tempDir('dsh-next-ui-project-')
await writeTree(projectRoot, {
  'package.json': '{"name":"ui-smoke","scripts":{"test":"node --test"}}\n',
  'src/agent.ts': 'export interface RunOptions { timeoutMs: number }\nexport class AgentLoop {\n  async runTask(input: string) { return input }\n}\n',
  'src/counter.ts': 'export const count = 1\n',
  'README.md': '# UI smoke fixture\n\nA small project used to render the Next views.\n',
})
const store = new NextStore({ dataDir: await tempDir('dsh-next-ui-state-') })
const service = new NextService({
  store, llm: createFakeLlm(), credentials: new FakeCredentials(),
  agentDefaultModel: { currentSelection: () => ({ provider: 'mock-provider', model: 'mock-model' }) },
  defaultProjectPath: projectRoot,
})
await service.initialize()
const snapshot = await service.snapshot()
const emptySnapshot = structuredClone(snapshot)
snapshot.runtime.externalRuntimes = snapshot.runtime.externalRuntimes.map(item => item.id === 'claude-code'
  ? { ...item, status: 'unauthenticated', available: true, authenticated: false, version: '2.1.334 (Claude Code)', authDetail: 'Not signed in' }
  : { ...item, status: 'ready', available: true, authenticated: true, version: 'codex-cli 0.179.0', authDetail: 'Logged in using ChatGPT' })
snapshot.state.connections.push({
  id: 'conn_ui_fixture', name: 'Mock provider', protocol: 'openai-compatible',
  baseURL: 'http://127.0.0.1:9999/v1', models: ['mock-chat'], defaultModel: 'mock-chat',
  maxRetries: 1, timeoutMs: 120000, pricing: null, hasKey: true,
  lastTest: { ok: true, at: new Date().toISOString(), latencyMs: 42, message: 'Connected. 1 model(s) discovered.', modelCount: 1 },
  createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
})
const now = Date.now()
const iso = offset => new Date(now - offset).toISOString()
snapshot.state.memories.push({
  id: 'mem_ui_fixture', projectPath: snapshot.state.settings.projectPath, kind: 'convention',
  title: 'Types stay explicit', content: 'Public helpers use explicit return types. **Do not infer** a public API.',
  tags: ['typescript', 'style'], createdAt: iso(3600000), updatedAt: iso(3600000),
})
const coder = snapshot.state.agents.find(agent => agent.role === 'coder')
const reviewer = snapshot.state.agents.find(agent => agent.role === 'reviewer')
snapshot.state.tasks.push({
  id: 'task_ui_done', title: 'Make the counter explicit', prompt: 'Increase the counter and explain the change.',
  mode: 'review', teamId: null, agentIds: [coder.id, reviewer.id], judgeAgentId: null,
  projectPath: snapshot.state.settings.projectPath, currentFile: 'src/counter.ts', status: 'completed',
  createdAt: iso(300000), startedAt: iso(290000), endedAt: iso(240000), error: null, warning: null,
  summary: '## Result\n\nChanged `count` to **2** and verified the surrounding estimate.\n\n- Kept the public helper signatures stable\n- Noted the follow-up test',
  runs: ['run_ui_coder', 'run_ui_reviewer'], contextFiles: [{ path: 'src/counter.ts', startLine: 1, endLine: 1, relevance: 50 }], contextChars: 6400, cancelRequested: false,
})
snapshot.state.runs.push({
  id: 'run_ui_coder', taskId: 'task_ui_done', agentId: coder.id, agentName: coder.name, role: coder.role, phase: 'implementation',
  providerKind: 'dsh', providerLabel: 'Mock provider', model: 'mock-model', status: 'completed', startedAt: iso(290000), endedAt: iso(265000),
  durationMs: 25000, inputTokens: 1800, outputTokens: 420, cacheReadTokens: 100, reasoningTokens: 0, attempts: 1, error: null,
  output: 'Changed the exported count from 1 to 2.\n\n```ts\nexport const count = 2\n```', displayOutput: 'Changed the exported count from 1 to 2.\n\n```ts\nexport const count = 2\n```',
  parseErrors: [], proposalIds: ['prop_ui_fixture'], costUsd: null,
  toolRounds: 1, modelCalls: 2, toolWarning: null,
  toolCalls: [
    { localId: 'tool_ui_1', callId: 'call_ui_read', name: 'read_file', argumentsPreview: '{"path":"src/counter.ts","start_line":1,"end_line":20}', status: 'completed', startedAt: iso(289000), endedAt: iso(288000), durationMs: 120, resultSummary: 'Read src/counter.ts lines 1-1.', error: null },
    { localId: 'tool_ui_2', callId: 'call_ui_search', name: 'search_project', argumentsPreview: '{"query":"count","limit":8}', status: 'error', startedAt: iso(288000), endedAt: iso(287000), durationMs: 300, resultSummary: 'No search hits.', error: 'Search index unavailable.' },
  ],
})
snapshot.state.runs.push({
  id: 'run_ui_reviewer', taskId: 'task_ui_done', agentId: reviewer.id, agentName: reviewer.name, role: reviewer.role, phase: 'review',
  providerKind: 'dsh', providerLabel: 'Mock provider', model: 'mock-model', status: 'completed', startedAt: iso(264000), endedAt: iso(240000),
  durationMs: 24000, inputTokens: 1400, outputTokens: 300, cacheReadTokens: 0, reasoningTokens: 0, attempts: 1, error: null,
  output: 'Review found no correctness issue. One test gap remains.', displayOutput: 'Review found no correctness issue. One test gap remains.',
  parseErrors: [], proposalIds: [], costUsd: null,
})
snapshot.state.proposals.push({
  id: 'prop_ui_fixture', taskId: 'task_ui_done', runId: 'run_ui_coder', agentId: coder.id, agentName: coder.name,
  projectRoot: snapshot.state.settings.projectPath, summary: 'Document the counter change',
  files: [{ path: 'src/counter.ts', originalHash: 'abc', originalBytes: 23, bytesBefore: 23, bytesAfter: 79, edits: [{ search: 'export const count = 1', replace: '// The counter is intentionally explicit.\nexport const count = 2' }] }],
  errors: [], status: 'pending', createdAt: iso(260000), decidedAt: null, appliedFiles: [],
})
const activeTask = {
  id: 'task_ui_live', title: 'Audit error handling', prompt: 'Check the current error path and report evidence.',
  mode: 'parallel', teamId: null, agentIds: [coder.id], judgeAgentId: null,
  projectPath: snapshot.state.settings.projectPath, currentFile: '', status: 'running',
  createdAt: iso(20000), startedAt: iso(15000), endedAt: null, error: null, warning: null, summary: '',
  runs: [], contextFiles: [], contextChars: 0, cancelRequested: false,
}
snapshot.state.tasks.push(activeTask)
snapshot.state.runs.push({
  id: 'run_ui_live', taskId: activeTask.id, agentId: coder.id, agentName: coder.name, role: coder.role, phase: 'parallel',
  providerKind: 'dsh', providerLabel: 'Mock provider', model: 'mock-model', status: 'running', startedAt: iso(15000), endedAt: null,
  durationMs: null, inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, reasoningTokens: 0, attempts: 1, error: null,
  output: 'I am checking the error path; the first read shows a retryable **503**.', displayOutput: '', parseErrors: [], proposalIds: [], costUsd: null,
  toolRounds: 0, modelCalls: 1, toolWarning: null,
  toolCalls: [{ localId: 'tool_ui_live', callId: 'call_ui_live', name: 'search_project', argumentsPreview: '{"query":"retry"}', status: 'running', startedAt: iso(1000), endedAt: null, durationMs: null, resultSummary: '', error: null }],
})
snapshot.runtime.activeTaskIds = [activeTask.id]
snapshot.runtime.queuedTaskIds = []
snapshot.analytics = computeAnalytics(snapshot.state)

let captured
const sandbox = {
  window: {
    __ModuleLoader__: { load(definition) { captured = definition } },
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
    localStorage: { getItem() { return null }, setItem() {} },
  },
  console, setTimeout, clearTimeout, URL, URLSearchParams, navigator: { clipboard: { writeText: async () => {} } },
  CustomEvent: class CustomEvent { constructor(type, init) { this.type = type; this.detail = init?.detail } },
  document: {},
}
sandbox.globalThis = sandbox
sandbox.self = sandbox
let source = await fs.readFile(path.join(root, 'client.js'), 'utf8')
const needle = "return { name: 'dsh-next', inject: ['slots', 'locale', 'layout'], apply }"
const replacement = "return { name: 'dsh-next', inject: ['slots', 'locale', 'layout'], apply, __internals: { NextWorkspace, OverviewView, NetworkView, HubView, TasksView, ReviewView, MemoryView, AnalyticsView, AgentEditor, ConnectionEditor, TeamEditor, MemoryEditor, SettingsDialog, ConfirmDialog, PaletteOverlay, AppContext, TopBar, StatusBar, RunView, TaskAccordion } }"
if (!source.includes(needle)) throw new Error('Could not expose component internals for the smoke check')
source = source.replace(needle, replacement)
vm.runInNewContext(source, sandbox, { filename: 'client.js' })
const moduleDef = captured.factory(name => {
  if (name === 'react') return React
  throw new Error(`Unexpected client dependency: ${name}`)
})
const views = moduleDef.__internals
const AppContext = views.AppContext
const noop = () => {}
const app = {
  snapshot, analytics: snapshot.analytics, runtime: snapshot.runtime, state: snapshot.state,
  ctx: {
    get: () => undefined, uiWorkspace: undefined,
    layout: { selectPanel() {}, toggleSidebar() {}, closeRightbar() {}, openRightbar() {} },
  },
  t: value => value, tab: 'overview', setTab: noop, working: false,
  act: async () => ({}), refresh: async () => ({}), notify: noop, openDialog: noop, closeDialog: noop,
  confirm: noop, focusTaskId: null, focusTask: noop, focusComposer: 0, dialog: null, setDialog: noop,
}

const warnings = []
const originalError = console.error
console.error = (...args) => { warnings.push(args.map(String).join(' ')) }
let checked = 0
function render(label, element, options = {}) {
  try {
    const html = renderToStaticMarkup(element)
    if (options.expectEmpty) {
      if (html !== '') throw new Error(`expected empty HTML, got ${html.slice(0, 120)}`)
      checked++
      console.log(`PASS  ${label}  (empty as designed)`)
      return
    }
    if (!html || html.length < 20) throw new Error('empty HTML')
    if (process.env.DSH_NEXT_UI_DUMP === label) console.log(html)
    for (const needle of options.mustInclude || []) {
      if (!html.includes(needle)) throw new Error(`rendered HTML did not contain expected text: ${needle}`)
    }
    checked++
    console.log(`PASS  ${label}  (${html.length} bytes)`)
  } catch (error) {
    console.log(`FAIL  ${label}: ${error.stack}`)
    process.exitCode = 1
  }
}
const provider = element => React.createElement(AppContext.Provider, { value: app }, element)
render('NextWorkspace loading state', React.createElement(views.NextWorkspace, { ctx: app.ctx, t: app.t }), { mustInclude: ['Opening your command center'] })
render('NextWorkspace full workspace', React.createElement(views.NextWorkspace, { ctx: app.ctx, t: app.t, initialSnapshot: snapshot }), { mustInclude: ['Your engineering room, in motion.', 'class="nx-rail"', 'Agent Network', 'Recent execution history'] })
render('TopBar', provider(React.createElement(views.TopBar)), { mustInclude: ['DSH Next', 'Ctrl K', 'Mock provider'] })
render('StatusBar', provider(React.createElement(views.StatusBar)))
render('OverviewView', provider(React.createElement(views.OverviewView)), { mustInclude: ['Your engineering room, in motion.', 'Live agent activity', 'Agent connection health', 'Pending approvals', 'Project health', 'Recent execution history', 'Model usage', 'Failed task alerts', 'Recent file changes'] })
const emptyApp = { ...app, snapshot: emptySnapshot, analytics: emptySnapshot.analytics, runtime: emptySnapshot.runtime, state: emptySnapshot.state }
render('OverviewView onboarding', React.createElement(AppContext.Provider, { value: emptyApp }, React.createElement(views.OverviewView)), { mustInclude: ['First task', 'Map this codebase', 'Find a correctness risk', 'Run a security pass'] })
render('NetworkView', provider(React.createElement(views.NetworkView)), { mustInclude: ['See the work move.', 'DSH Next Orchestrator', 'Live execution monitor', 'Agent inspector', 'Audit error handling'] })
render('NetworkView idle', React.createElement(AppContext.Provider, { value: emptyApp }, React.createElement(views.NetworkView)), { mustInclude: ['No task selected', 'No task has run yet'] })
render('HubView', provider(React.createElement(views.HubView)), { mustInclude: ['Your agent bench.', 'Architect', 'Coder', 'Proposes edits', 'Native tools'] })
render('HubView connections', provider(React.createElement(views.HubView, { initialSection: 'connections' })), { mustInclude: ['Mock provider', 'Key stored securely', 'Connected. 1 model(s) discovered.'] })
render('HubView runtime sessions', provider(React.createElement(views.HubView, { initialSection: 'sessions' })), { mustInclude: ['Runtime sessions', 'Coder · Make the counter explicit', 'Native tool calls are recorded per run'] })
render('HubView provider integrations', provider(React.createElement(views.HubView, { initialSection: 'providers' })), { mustInclude: ['Provider integrations', 'OpenAI-compatible APIs', 'Google Gemini API', 'Planned', 'DSH model routes', 'External agent runtimes', 'Sign-in required', 'Logged in using ChatGPT'] })
render('TasksView', provider(React.createElement(views.TasksView)), { mustInclude: ['Give a team a clear brief.', 'Task history', 'Audit error handling'] })
render('ReviewView', provider(React.createElement(views.ReviewView)), { mustInclude: ['Nothing lands without your say-so.', 'Document the counter change', 'src/counter.ts', 'Apply'] })
render('ReviewView side-by-side', provider(React.createElement(views.ReviewView, { initialDiffMode: 'split' })), { mustInclude: ['Current', 'Proposed', 'Side-by-side'] })
render('MemoryView', provider(React.createElement(views.MemoryView)), { mustInclude: ['Project context, on your terms.', 'Types stay explicit', 'Search the project'] })
render('AnalyticsView', provider(React.createElement(views.AnalyticsView)), { mustInclude: ['Observe the system, not the vibes.', 'Agent comparison', 'Estimated · cost', 'Controlled recommendations'] })
render('RunView', provider(React.createElement(views.RunView, { run: snapshot.state.runs[0] })), { mustInclude: ['Coder', 'Show output', 'Tool calls · 2', 'read_file', 'Search index unavailable.', 'read_file'] })
render('TaskAccordion expanded', provider(React.createElement(views.TaskAccordion, { task: snapshot.state.tasks[0], expanded: true, onToggle: noop, registerRef: noop })), { mustInclude: ['Show output', 'Delete task', 'Result'] })
render('TaskAccordion running', provider(React.createElement(views.TaskAccordion, { task: activeTask, expanded: true, onToggle: noop, registerRef: noop })), { mustInclude: ['Coder working', 'Cancel', 'first read shows'] })
render('AgentEditor', provider(React.createElement(views.AgentEditor, { agent: coder, onClose: noop })), { mustInclude: ['Edit Coder', 'System instructions', 'Native project tools', 'Tools enabled'] })
render('AgentEditor external runtime', provider(React.createElement(views.AgentEditor, { agent: { ...coder, id: 'agent_ui_runtime', name: 'Codex operator', backend: { kind: 'runtime', runtime: 'codex-cli' } }, onClose: noop })), { mustInclude: ['Edit Codex operator', 'External runtime', 'Runtime permission policy', 'read-only sandbox', 'Codex CLI · ready'] })
render('ConnectionEditor', provider(React.createElement(views.ConnectionEditor, { connection: snapshot.state.connections[0], onClose: noop })), { mustInclude: ['Edit Mock provider', 'API key'] })
render('TeamEditor', provider(React.createElement(views.TeamEditor, { team: snapshot.state.teams[0], onClose: noop })), { mustInclude: ['Edit Frontend team', 'Members', 'Concurrency limit', 'Execution order'] })
render('MemoryEditor', provider(React.createElement(views.MemoryEditor, { memory: snapshot.state.memories[0], onClose: noop })), { mustInclude: ['Edit project memory', 'Types stay explicit'] })
render('SettingsDialog', provider(React.createElement(views.SettingsDialog, { onClose: noop })), { mustInclude: ['Workspace settings', 'Default mode'] })
render('ConfirmDialog', provider(React.createElement(views.ConfirmDialog, { title: 'Confirm?', message: 'Test confirm', onConfirm: async () => {}, onClose: noop })), { mustInclude: ['Confirm?', 'Test confirm'] })
render('PaletteOverlay closed', React.createElement(views.PaletteOverlay, { ctx: app.ctx, t: app.t }), { expectEmpty: true })
render('PaletteOverlay open', React.createElement(views.PaletteOverlay, { ctx: app.ctx, t: app.t, defaultOpen: true }), { mustInclude: ['Search commands', 'New task', 'Workspace settings', 'Harness', 'Agent Network'] })
console.error = originalError
if (warnings.length > 0) {
  console.log(`React warnings/errors (${warnings.length}):`)
  for (const warning of [...new Set(warnings)]) console.log('  - ' + warning.slice(0, 2000))
  process.exitCode = 1
}
console.log(`\n${checked} component render(s) passed${process.exitCode ? ' with issues' : ''}.`)
await service.dispose()
