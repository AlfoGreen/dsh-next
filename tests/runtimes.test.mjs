import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import test from 'node:test'
import { NextService } from '../src/service.js'
import { NextStore } from '../src/store.js'
import { RuntimeManager } from '../src/runtimes.js'
import { FakeCredentials, createFakeLlm, tempDir, waitFor, writeTree } from './helpers.mjs'

function createFakeChild() {
  const child = new EventEmitter()
  child.stdout = new PassThrough()
  child.stderr = new PassThrough()
  child.stdin = new PassThrough()
  child.killed = false
  child._stdinChunks = []
  child.stdin.on('data', chunk => child._stdinChunks.push(Buffer.from(chunk)))
  child.stdinText = () => Buffer.concat(child._stdinChunks).toString('utf8')
  child.kill = () => { child.killed = true; endFakeChild(child, null) }
  return child
}

function endFakeChild(child, code = 0) {
  if (child._ended) return
  child._ended = true
  child.stdout.end()
  child.stderr.end()
  queueMicrotask(() => child.emit('close', code, code === null ? 'SIGTERM' : null))
}

function writeJsonLine(child, value) {
  child.stdout.write(`${JSON.stringify(value)}\n`)
}

function writeText(child, text) {
  child.stdout.write(text)
}

function makeHarness(handlers = {}) {
  const calls = []
  const spawnImpl = (command, args, options) => {
    const child = createFakeChild()
    const call = { command, args, options, child }
    calls.push(call)
    setImmediate(() => {
      if (args.includes('--version')) {
        child.stdout.write(/claude/i.test(command) ? '2.1.0 (Claude Code)\n' : 'codex-cli 0.200.0\n')
        endFakeChild(child, 0)
        return
      }
      if (args[0] === 'login' && args[1] === 'status') {
        if (handlers.codexAuth === false) {
          child.stderr.write('Not logged in\n')
          endFakeChild(child, 1)
        } else {
          child.stderr.write('Logged in using ChatGPT\n')
          endFakeChild(child, 0)
        }
        return
      }
      if (args[0] === 'auth' && args[1] === 'status') {
        child.stdout.write(JSON.stringify({ loggedIn: handlers.claudeAuth !== false, authMethod: 'claude.ai' }))
        endFakeChild(child, 0)
        return
      }
      if (args[0] === 'exec') {
        if (handlers.codexRun) handlers.codexRun(child, call)
        else endFakeChild(child, 0)
        return
      }
      if (args.includes('-p')) {
        if (handlers.claudeRun) handlers.claudeRun(child, call)
        else endFakeChild(child, 0)
        return
      }
      endFakeChild(child, 1)
    })
    return child
  }
  return { spawnImpl, calls }
}

test('runtime discovery reports installed versions, authentication and uses a short cache', async () => {
  const harness = makeHarness({ claudeAuth: false })
  const manager = new RuntimeManager({ spawnImpl: harness.spawnImpl, env: { ...process.env }, cacheTtlMs: 60000 })
  const first = await manager.inventory()
  const claude = first.find(item => item.id === 'claude-code')
  const codex = first.find(item => item.id === 'codex-cli')
  assert.equal(claude.available, true)
  assert.equal(claude.status, 'unauthenticated')
  assert.equal(claude.version, '2.1.0 (Claude Code)')
  assert.equal(codex.available, true)
  assert.equal(codex.status, 'ready')
  assert.equal(codex.authenticated, true)
  assert.equal(codex.version, 'codex-cli 0.200.0')
  assert.match(codex.authDetail, /Logged in using ChatGPT/)
  assert.ok(harness.calls.length >= 4)
  assert.ok(harness.calls.some(call => call.args[0] === 'auth' && call.args[1] === 'status'))
  assert.ok(harness.calls.some(call => call.args[0] === 'login' && call.args[1] === 'status'))
  const callCount = harness.calls.length
  const second = await manager.inventory()
  assert.equal(harness.calls.length, callCount)
  assert.deepEqual(second, first)
  await manager.inventory(true)
  assert.ok(harness.calls.length > callCount)
})

test('Codex runtime adapter consumes JSONL, records read-only tool calls and preserves usage', async () => {
  let execCall
  const harness = makeHarness({
    codexRun(child, call) {
      execCall = call
      const events = [
        { type: 'thread.started', thread_id: 'thread_runtime_1' },
        { type: 'turn.started' },
        { type: 'item.completed', item: { id: 'reasoning_0', type: 'reasoning', text: 'PRIVATE-CODEX-REASONING' } },
        { type: 'item.started', item: { id: 'cmd_1', type: 'command_execution', command: 'Get-Content README.md', aggregated_output: '', exit_code: null, status: 'in_progress' } },
        { type: 'item.completed', item: { id: 'cmd_1', type: 'command_execution', command: 'Get-Content README.md', aggregated_output: '# Project\n', exit_code: 0, status: 'completed' } },
        { type: 'item.completed', item: { id: 'msg_1', type: 'agent_message', text: 'The project is documented.', phase: 'final_answer' } },
        { type: 'turn.completed', usage: { input_tokens: 100, cached_input_tokens: 40, output_tokens: 7, reasoning_output_tokens: 2, cache_write_input_tokens: 3 } },
      ]
      for (const event of events) writeJsonLine(child, event)
      endFakeChild(child, 0)
    },
  })
  const manager = new RuntimeManager({ spawnImpl: harness.spawnImpl, env: { ...process.env }, cacheTtlMs: 0 })
  const projectRoot = await tempDir('dsh-next-codex-runtime-')
  const deltas = []
  const events = []
  const result = await manager.run({
    runtimeId: 'codex-cli', projectRoot, prompt: 'Read the README and report.',
    signal: new AbortController().signal, timeoutMs: 10000,
    onDelta: async delta => { deltas.push(delta) },
    onToolEvent: event => { events.push(`${event.type}:${event.record.name}`) },
  })
  assert.ok(execCall)
  assert.equal(execCall.args[0], 'exec')
  assert.ok(execCall.args.includes('--json'))
  assert.ok(execCall.args.includes('--sandbox'))
  assert.equal(execCall.args[execCall.args.indexOf('--sandbox') + 1], 'read-only')
  assert.ok(execCall.args.includes('approval_policy="never"'))
  assert.equal(execCall.args[execCall.args.indexOf('-C') + 1], projectRoot)
  assert.equal(execCall.args.at(-1), '-')
  assert.equal(execCall.child.stdinText(), 'Read the README and report.')
  assert.equal(result.sessionId, 'thread_runtime_1')
  assert.equal(result.text, 'The project is documented.')
  assert.equal(deltas.join(''), result.text)
  assert.equal(result.usage.inputTokens, 60)
  assert.equal(result.usage.cacheReadTokens, 40)
  assert.equal(result.usage.outputTokens, 7)
  assert.equal(result.usage.reasoningTokens, 2)
  assert.equal(result.usage.cacheWriteTokens, 3)
  assert.equal(result.toolCalls.length, 1)
  assert.equal(result.toolCalls[0].name, 'codex.command_execution')
  assert.equal(result.toolCalls[0].source, 'codex-cli')
  assert.equal(result.toolCalls[0].status, 'completed')
  assert.match(result.toolCalls[0].resultSummary, /# Project/)
  assert.match(result.toolCalls[0].argumentsPreview, /Get-Content README.md/)
  assert.deepEqual(events, ['start:codex.command_execution', 'finish:codex.command_execution'])
  assert.equal(JSON.stringify(result).includes('PRIVATE-CODEX-REASONING'), false)
  assert.equal(deltas.join('').includes('PRIVATE-CODEX-REASONING'), false)
})

test('Claude runtime adapter preserves hidden thinking for the CLI output while recording read-only tool events', async () => {
  let execCall
  const harness = makeHarness({
    claudeRun(child, call) {
      execCall = call
      const events = [
        { type: 'system', subtype: 'init', session_id: 'claude_session_1', tools: ['Read', 'Glob', 'Grep'] },
        { type: 'assistant', session_id: 'claude_session_1', message: { content: [
          { type: 'thinking', thinking: 'PRIVATE-CLAUDE-THINKING' },
          { type: 'text', text: 'Checking the README.' },
          { type: 'tool_use', id: 'toolu_read_1', name: 'Read', input: { file_path: 'README.md' } },
        ] } },
        { type: 'user', session_id: 'claude_session_1', message: { content: [
          { type: 'tool_result', tool_use_id: 'toolu_read_1', content: '# Project\n', is_error: false },
        ] } },
        { type: 'assistant', session_id: 'claude_session_1', message: { content: [{ type: 'text', text: 'The README says Project.' }] } },
        { type: 'result', subtype: 'success', is_error: false, session_id: 'claude_session_1', result: 'The README says Project.',
          total_cost_usd: 0.0012, usage: { input_tokens: 10, output_tokens: 4, cache_read_input_tokens: 2 } },
      ]
      for (const event of events) writeJsonLine(child, event)
      endFakeChild(child, 0)
    },
  })
  const manager = new RuntimeManager({ spawnImpl: harness.spawnImpl, env: { ...process.env }, cacheTtlMs: 0 })
  const projectRoot = await tempDir('dsh-next-claude-runtime-')
  const deltas = []
  const events = []
  const result = await manager.run({
    runtimeId: 'claude-code', projectRoot, prompt: 'Read the README and report.',
    signal: new AbortController().signal, timeoutMs: 10000,
    onDelta: async delta => { deltas.push(delta) },
    onToolEvent: event => { events.push(`${event.type}:${event.record.name}:${event.record.status}`) },
  })
  assert.ok(execCall)
  assert.equal(execCall.args[0], '-p')
  assert.equal(execCall.args[execCall.args.indexOf('--output-format') + 1], 'stream-json')
  assert.equal(execCall.args[execCall.args.indexOf('--permission-mode') + 1], 'plan')
  assert.equal(execCall.args[execCall.args.indexOf('--tools') + 1], 'Read,Glob,Grep')
  assert.ok(execCall.args.includes('--session-id'))
  assert.match(execCall.args[execCall.args.indexOf('--session-id') + 1], /^[0-9a-f-]{36}$/)
  assert.equal(execCall.child.stdinText(), 'Read the README and report.')
  assert.equal(result.sessionId, 'claude_session_1')
  assert.equal(result.text, 'Checking the README.\n\nThe README says Project.')
  assert.equal(deltas.join(''), result.text)
  assert.equal(result.usage.inputTokens, 10)
  assert.equal(result.usage.outputTokens, 4)
  assert.equal(result.usage.cacheReadTokens, 2)
  assert.equal(result.costUsd, 0.0012)
  assert.equal(result.toolCalls.length, 1)
  assert.equal(result.toolCalls[0].name, 'claude.Read')
  assert.equal(result.toolCalls[0].status, 'completed')
  assert.match(result.toolCalls[0].resultSummary, /# Project/)
  assert.match(result.toolCalls[0].argumentsPreview, /README.md/)
  assert.deepEqual(events, ['start:claude.Read:running', 'finish:claude.Read:completed'])
  assert.equal(JSON.stringify(result).includes('PRIVATE-CLAUDE-THINKING'), false)
  assert.equal(deltas.join('').includes('PRIVATE-CLAUDE-THINKING'), false)
})

test('claude-code is reported as installed but not runnable without sign-in', async () => {
  const harness = makeHarness({ claudeAuth: false })
  const manager = new RuntimeManager({ spawnImpl: harness.spawnImpl, env: { ...process.env } })
  await assert.rejects(() => manager.run({
    runtimeId: 'claude-code', projectRoot: process.cwd(), prompt: 'Hi', signal: new AbortController().signal, timeoutMs: 1000,
  }), /not authenticated/i)
})

test('cancelling an external runtime kills its process and rejects without pretending completion', async () => {
  let execChild = null
  const harness = makeHarness({
    codexRun(child) {
      execChild = child
      writeJsonLine(child, { type: 'thread.started', thread_id: 'thread_cancel_1' })
      writeJsonLine(child, { type: 'turn.started' })
      writeJsonLine(child, { type: 'item.completed', item: { id: 'msg_1', type: 'agent_message', text: 'Partial visible text.' } })
      // Deliberately leave the process running until the abort kills it.
    },
  })
  let killed = false
  const manager = new RuntimeManager({
    spawnImpl: harness.spawnImpl, env: { ...process.env }, cacheTtlMs: 0,
    killTree: child => { killed = true; child.killed = true; endFakeChild(child, null) },
  })
  const controller = new AbortController()
  const running = manager.run({
    runtimeId: 'codex-cli', projectRoot: await tempDir('dsh-next-runtime-cancel-'), prompt: 'Keep working.',
    signal: controller.signal, timeoutMs: 30000,
  })
  await waitFor(() => execChild, { timeoutMs: 2000, label: 'Codex process to start' })
  controller.abort()
  await assert.rejects(running, error => error.name === 'AbortError')
  assert.equal(killed, true)
  assert.equal(execChild.killed, true)
})

test('runtime agents are editable, availability-aware and run through the orchestrator without DSH tool schemas', async () => {
  const projectRoot = await tempDir('dsh-next-runtime-project-')
  await writeTree(projectRoot, { 'README.md': '# Runtime project\n', 'src/count.js': 'export const count = 1\n' })
  const store = new NextStore({ dataDir: await tempDir('dsh-next-runtime-state-') })
  const runtimeEntry = {
    id: 'codex-cli', name: 'Codex CLI', transport: 'CLI subprocess', permissionPolicy: 'read-only sandbox',
    description: 'Test runtime adapter.', status: 'ready', available: true, authenticated: true,
    version: 'codex-cli 0.200.0', authDetail: 'Logged in using ChatGPT', error: null, checkedAt: new Date().toISOString(),
  }
  const runCalls = []
  const runtimes = {
    async inventory() { return [runtimeEntry] },
    async probe(id) { assert.equal(id, 'codex-cli'); return runtimeEntry },
    async run(options) {
      runCalls.push(options)
      const started = new Date().toISOString()
      const record = {
        localId: 'runtime_codex_1', callId: 'cmd_1', name: 'codex.command_execution', argumentsPreview: '{"command":"cat README.md"}',
        status: 'running', startedAt: started, endedAt: null, durationMs: null, resultSummary: '', error: null, source: 'codex-cli',
      }
      await options.onToolEvent({ type: 'start', record })
      await options.onDelta('The README says runtime project.')
      const finished = { ...record, status: 'completed', endedAt: new Date().toISOString(), durationMs: 4, resultSummary: 'Read the README.' }
      await options.onToolEvent({ type: 'finish', record: finished })
      return {
        text: 'The README says runtime project.', usage: { inputTokens: 6, outputTokens: 3 }, attempts: 1,
        sessionId: 'sess_runtime_1', toolCalls: [finished], exitCode: 0, runtimeId: 'codex-cli',
      }
    },
  }
  const service = new NextService({
    store, llm: createFakeLlm(), credentials: new FakeCredentials(), runtimes,
    agentDefaultModel: { currentSelection: () => ({ provider: 'mock-provider', model: 'mock-model' }) }, defaultProjectPath: projectRoot,
  })
  await service.initialize()
  const coder = store.state.agents.find(agent => agent.role === 'coder')
  const updated = await service.updateAgent(coder.id, { backend: { kind: 'runtime', runtime: 'codex-cli' } })
  assert.deepEqual(updated.backend, { kind: 'runtime', runtime: 'codex-cli' })
  const snapAfterUpdate = await service.snapshot()
  const view = snapAfterUpdate.state.agents.find(agent => agent.id === coder.id)
  assert.equal(view.availability.state, 'ready')
  assert.equal(view.availability.label, 'Runtime ready')
  assert.equal(snapAfterUpdate.runtime.externalRuntimes[0].id, 'codex-cli')
  const tested = await service.testAgentById(coder.id)
  assert.equal(tested.result.ok, true)
  assert.match(tested.result.message, /Codex CLI codex-cli 0\.200\.0 is ready/)
  const task = await service.createTask({
    title: 'Runtime inspection', prompt: 'Read the README and report its heading.', mode: 'single', agentIds: [coder.id], autoRun: true,
  })
  const finished = await waitFor(() => {
    const current = store.findTask(task.id)
    return current && ['completed', 'partial', 'failed', 'cancelled', 'interrupted'].includes(current.status) ? current : null
  }, { timeoutMs: 5000, label: 'runtime task to settle' })
  assert.equal(finished.status, 'completed', finished.error || '')
  assert.equal(runCalls.length, 1)
  assert.equal(runCalls[0].projectRoot, projectRoot)
  assert.match(runCalls[0].prompt, /read-only/i)
  assert.match(runCalls[0].prompt, /dsh-next-edits/)
  const run = store.state.runs.find(item => item.taskId === task.id)
  assert.equal(run.providerKind, 'runtime')
  assert.equal(run.providerLabel, 'Codex CLI')
  assert.equal(run.model, 'CLI default')
  assert.equal(run.runtimeSessionId, 'sess_runtime_1')
  assert.equal(run.inputTokens, 6)
  assert.equal(run.outputTokens, 3)
  assert.equal(run.toolCalls.length, 1)
  assert.equal(run.toolCalls[0].status, 'completed')
  assert.equal(run.status, 'completed')
})
