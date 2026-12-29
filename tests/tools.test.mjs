import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import { NextService } from '../src/service.js'
import { NextStore } from '../src/store.js'
import { TOOL_LIMITS, createProjectToolRegistry, runAgentToolLoop, validateToolArguments } from '../src/tools.js'
import { FakeCredentials, createScriptedLlm, sleep, tempDir, waitFor, writeTree } from './helpers.mjs'

const terminal = new Set(['completed', 'partial', 'failed', 'cancelled', 'interrupted'])

async function setup(turns) {
  const projectRoot = await tempDir('dsh-next-tools-project-')
  await writeTree(projectRoot, {
    'package.json': '{"name":"tools-project","type":"module"}\n',
    'src/count.js': 'export const count = 1\n\nexport function value() {\n  return count\n}\n',
    'src/consumer.js': 'import { value } from "./count.js"\nexport { value }\n',
    'README.md': '# Tools project\n\nThe count starts at one.\n',
  })
  const stateDir = await tempDir('dsh-next-tools-state-')
  const store = new NextStore({ dataDir: stateDir })
  const llm = createScriptedLlm(turns)
  const credentials = new FakeCredentials()
  const selection = { provider: 'mock-provider', model: 'mock-model' }
  const service = new NextService({
    store, llm, credentials,
    agentDefaultModel: { currentSelection: () => selection },
    defaultProjectPath: projectRoot,
  })
  await service.initialize()
  return { service, store, llm, projectRoot, stateDir, selection, credentials }
}

async function waitForTask(service, id) {
  return waitFor(() => {
    const task = service.store.findTask(id)
    return task && terminal.has(task.status) ? task : null
  }, { timeoutMs: 5000, label: `task ${id} to settle` })
}

test('tool schemas validate required fields, enums and bounds before dispatch', () => {
  const schema = {
    type: 'object', additionalProperties: false, required: ['path'],
    properties: {
      path: { type: 'string', minLength: 1 },
      mode: { type: 'string', enum: ['read', 'write'] },
      limit: { type: 'integer', minimum: 1, maximum: 5 },
    },
  }
  assert.deepEqual(validateToolArguments(schema, { path: 'src/count.js', mode: 'read', limit: 3 }), [])
  assert.ok(validateToolArguments(schema, {}).some(error => error.includes('path')))
  assert.ok(validateToolArguments(schema, { path: '', mode: 'delete', limit: 9 }).length >= 3)
  assert.ok(validateToolArguments(schema, { path: 'a', extra: true }).some(error => error.includes('not allowed')))
  assert.ok(validateToolArguments(schema, { path: 'a', limit: 1.5 }).some(error => error.includes('integer')))
})

test('project tool registry reads only indexed files, searches and rejects traversal', async () => {
  const { service, projectRoot } = await setup([])
  const index = await service.registry.get(projectRoot)
  assert.ok(index.files.length >= 3)
  const registry = createProjectToolRegistry({ index, projectRoot, memories: [{ kind: 'note', title: 'Counter', content: 'Starts at one.' }] })
  assert.deepEqual(registry.list(), ['list_files', 'read_file', 'search_project', 'get_project_memory'])
  assert.ok(registry.definitions.every(definition => definition.parameters.type === 'object'))

  const listed = await registry.execute('list_files', { path: 'src', limit: 5 })
  assert.equal(listed.ok, true)
  assert.match(listed.content, /src\/count\.js/)
  assert.doesNotMatch(listed.content, /README\.md/)

  const read = await registry.execute('read_file', { path: 'src/count.js', start_line: 1, end_line: 4 })
  assert.match(read.content, /1: export const count = 1/)
  assert.match(read.content, /4:   return count/)
  assert.equal(read.isError, false)

  const search = await registry.execute('search_project', { query: 'value', limit: 5 })
  assert.match(search.content, /src\/count\.js|src\/consumer\.js/)

  const memory = await registry.execute('get_project_memory', { kind: 'note' })
  assert.match(memory.content, /Starts at one/)

  const traversal = await registry.execute('read_file', { path: '../outside.txt' })
  assert.equal(traversal.ok, false)
  assert.match(traversal.error, /outside the selected project/i)
  const invalid = await registry.execute('read_file', {})
  assert.equal(invalid.ok, false)
  assert.match(invalid.error, /path is required/)
  const unknown = await registry.execute('delete_everything', {})
  assert.equal(unknown.ok, false)
  assert.match(unknown.error, /Unknown tool/)
  const notProposal = await registry.execute('propose_edits', { summary: 'x', files: [] })
  assert.equal(notProposal.ok, false)
  assert.match(notProposal.error, /Unknown tool/)
})

test('native DSH tool loop performs parallel reads, preserves hidden reasoning state, and records history', async () => {
  const { service, store, llm, projectRoot } = await setup((request, index) => {
    if (index === 0) {
      return {
        reasoning: 'PRIVATE-TOOL-REASONING-NEVER-EXPOSED',
        text: 'I will inspect the counter and its consumer.',
        toolCalls: [
          { id: 'call_read_1', name: 'read_file', arguments: { path: 'src/count.js', start_line: 1, end_line: 3 } },
          { id: 'call_search_1', name: 'search_project', arguments: { query: 'value', limit: 5 } },
        ],
        replayState: { response: { marker: 'dsh-replay-1' } },
        usage: { inputTokens: 21, outputTokens: 7 },
      }
    }
    return {
      reasoning: 'PRIVATE-TOOL-REASONING-ROUND-2',
      text: 'The counter is defined in src/count.js and exported by src/consumer.js. No files changed.',
      usage: { inputTokens: 30, outputTokens: 11 },
    }
  })
  const task = await service.createTask({
    title: 'Inspect the counter', prompt: 'Find where the counter is defined and how it is exported. Do not edit anything.',
    mode: 'single', agentIds: ['builtin-agent-coder'], autoRun: true,
  })
  const finished = await waitForTask(service, task.id)
  assert.equal(finished.status, 'completed', finished.error || '')
  const run = store.state.runs.find(item => item.taskId === task.id)
  assert.equal(run.status, 'completed')
  assert.equal(run.toolRounds, 1)
  assert.equal(run.modelCalls, 2)
  assert.equal(run.toolCalls.length, 2)
  assert.deepEqual(run.toolCalls.map(item => item.name), ['read_file', 'search_project'])
  assert.ok(run.toolCalls.every(item => item.status === 'completed' && item.durationMs >= 0 && item.resultSummary.length > 0))
  assert.equal(run.inputTokens, 51)
  assert.equal(run.outputTokens, 18)
  assert.equal(run.displayOutput.includes('PRIVATE-TOOL-REASONING'), false)
  assert.equal(run.output.includes('PRIVATE-TOOL-REASONING'), false)
  assert.equal(JSON.stringify(store.state).includes('PRIVATE-TOOL-REASONING'), false)

  assert.equal(llm.calls.length, 2)
  assert.equal(llm.calls[0].tools.length, 5)
  assert.ok(llm.calls[0].tools.some(tool => tool.name === 'propose_edits'))
  const second = llm.calls[1]
  const toolMessages = second.messages.filter(message => message.role === 'tool')
  assert.equal(toolMessages.length, 2)
  assert.ok(toolMessages.some(message => message.toolCallId === 'call_read_1' && message.content[0].text.includes('FILE src/count.js')))
  const assistant = second.messages.find(message => message.role === 'assistant')
  assert.ok(assistant.content.some(block => block.type === 'tool-call' && block.id === 'call_search_1'))
  assert.ok(assistant.content.some(block => block.type === 'reasoning' && block.text === 'PRIVATE-TOOL-REASONING-NEVER-EXPOSED'))
  assert.equal(assistant.source.replayState.response.marker, 'dsh-replay-1')
  assert.equal(second.messages.at(-1).role, 'tool')
  assert.ok(second.messages.at(-1).source.kind === 'tool')

  const snap = await service.snapshot()
  const exposed = snap.state.runs.find(item => item.id === run.id)
  assert.equal(exposed.toolCalls.length, 2)
  assert.equal(JSON.stringify(exposed).includes('PRIVATE-TOOL-REASONING'), false)
  assert.ok(exposed.toolCalls.every(item => item.argumentsPreview.length > 0))
  assert.equal(await fs.readFile(path.join(projectRoot, 'src/count.js'), 'utf8'), 'export const count = 1\n\nexport function value() {\n  return count\n}\n')
})

test('invalid model tool arguments become recoverable error results and the agent can finish', async () => {
  const { service, store, llm } = await setup((request, index) => {
    if (index === 0) {
      return {
        text: 'Checking the file.',
        toolCalls: [{ id: 'call_bad_path', name: 'read_file', arguments: { path: '../outside.txt' } }],
      }
    }
    return { text: 'The tool rejected that path, so I used only the permitted project scope.' }
  })
  const task = await service.createTask({
    prompt: 'Read the counter in a safe way and explain what happened.',
    mode: 'single', agentIds: ['builtin-agent-coder'], autoRun: true,
  })
  const finished = await waitForTask(service, task.id)
  assert.equal(finished.status, 'completed', finished.error || '')
  const run = store.state.runs.find(item => item.taskId === task.id)
  assert.equal(run.toolCalls.length, 1)
  assert.equal(run.toolCalls[0].status, 'error')
  assert.match(run.toolCalls[0].error, /outside the selected project/i)
  assert.equal(run.status, 'completed')
  const second = llm.calls[1]
  assert.ok(second.messages.some(message => message.role === 'tool' && message.isError === true && message.content[0].text.includes('outside the selected project')))
})

test('propose_edits creates a pending proposal without changing files', async () => {
  const { service, store, projectRoot } = await setup((request, index) => {
    if (index === 0) {
      return {
        text: 'I have a safe edit to propose.',
        toolCalls: [{
          id: 'call_propose_1', name: 'propose_edits',
          arguments: {
            summary: 'Bump the counter from one to two',
            files: [{ path: 'src/count.js', edits: [{ search: 'export const count = 1', replace: 'export const count = 2' }] }],
          },
        }],
      }
    }
    return { text: 'I proposed the counter edit for review. It has not been applied.' }
  })
  const task = await service.createTask({
    prompt: 'Propose changing the counter from one to two, but do not write the file.',
    mode: 'single', agentIds: ['builtin-agent-coder'], autoRun: true,
  })
  const finished = await waitForTask(service, task.id)
  assert.equal(finished.status, 'completed', finished.error || '')
  const run = store.state.runs.find(item => item.taskId === task.id)
  assert.equal(run.toolCalls.length, 1)
  assert.equal(run.toolCalls[0].name, 'propose_edits')
  assert.equal(run.toolCalls[0].status, 'completed')
  assert.equal(run.proposalIds.length, 1)
  const proposal = store.state.proposals.find(item => item.id === run.proposalIds[0])
  assert.equal(proposal.status, 'pending')
  assert.equal(proposal.summary, 'Bump the counter from one to two')
  assert.equal(await fs.readFile(path.join(projectRoot, 'src/count.js'), 'utf8'), 'export const count = 1\n\nexport function value() {\n  return count\n}\n')
})

test('toolAccess=false keeps the legacy single-call backend and sends no tool schemas', async () => {
  const { service, store, llm } = await setup([{ text: 'A plain answer without tools.' }])
  const agent = store.state.agents.find(item => item.id === 'builtin-agent-coder')
  await service.updateAgent(agent.id, { toolAccess: false })
  assert.equal(store.state.agents.find(item => item.id === agent.id).toolAccess, false)
  const task = await service.createTask({
    prompt: 'Answer without using project tools.', mode: 'single', agentIds: [agent.id], autoRun: true,
  })
  const finished = await waitForTask(service, task.id)
  assert.equal(finished.status, 'completed')
  assert.equal(llm.calls[0].tools, undefined)
  const run = store.state.runs.find(item => item.taskId === task.id)
  assert.equal(run.toolCalls.length, 0)
  assert.equal(run.modelCalls, 1)
})

test('the tool loop executes parallel calls together and enforces round and call budgets', async () => {
  let active = 0
  let maxActive = 0
  const registry = {
    async execute(name, rawArguments) {
      active++
      maxActive = Math.max(maxActive, active)
      await sleep(25)
      active--
      return { ok: true, content: `RESULT ${name} ${rawArguments}`, summary: `Executed ${name}.` }
    },
  }
  const parallelSession = {
    async next(results, { disableTools = false } = {}) {
      if (results) return { text: 'Both tools completed.', toolCalls: [], usage: { inputTokens: 5 }, attempts: 1, finishReason: 'stop' }
      assert.equal(disableTools, false)
      return {
        text: '', usage: { inputTokens: 2 }, attempts: 1, finishReason: 'tool-calls',
        toolCalls: [
          { id: 'a', name: 'one', arguments: '{ "value": 1 }' },
          { id: 'b', name: 'two', arguments: '{ "value": 2 }' },
        ],
      }
    },
  }
  const parallel = await runAgentToolLoop({ session: parallelSession, registry, signal: new AbortController().signal, limits: TOOL_LIMITS })
  assert.equal(maxActive, 2)
  assert.equal(parallel.toolCallCount, 2)
  assert.equal(parallel.text, 'Both tools completed.')
  assert.equal(parallel.attempts, 2)

  let turns = 0
  const alwaysTools = {
    async next(_results, { disableTools = false } = {}) {
      turns++
      if (disableTools) return { text: 'Final answer after the budget.', toolCalls: [], usage: { outputTokens: 3 }, attempts: 1, finishReason: 'stop' }
      return { text: '', toolCalls: [{ id: `call-${turns}`, name: 'read', arguments: '{}' }], usage: { inputTokens: 4 }, attempts: 1, finishReason: 'tool-calls' }
    },
  }
  const roundBudget = await runAgentToolLoop({
    session: alwaysTools, registry, signal: new AbortController().signal,
    limits: { ...TOOL_LIMITS, maxRounds: 2, maxCalls: 10 },
  })
  assert.equal(roundBudget.toolRounds, 2)
  assert.equal(roundBudget.toolCallCount, 2)
  assert.equal(roundBudget.modelCalls, 3)
  assert.equal(roundBudget.limitReached, true)
  assert.match(roundBudget.warning, /round limit \(2\)/i)

  let callTurns = 0
  const manyCalls = {
    async next(_results, { disableTools = false } = {}) {
      callTurns++
      if (disableTools) return { text: 'Stopped at the call budget.', toolCalls: [], usage: {}, attempts: 1, finishReason: 'stop' }
      return {
        text: '', usage: {}, attempts: 1, finishReason: 'tool-calls',
        toolCalls: [
          { id: `a-${callTurns}`, name: 'read', arguments: '{}' },
          { id: `b-${callTurns}`, name: 'read', arguments: '{}' },
        ],
      }
    },
  }
  const callBudget = await runAgentToolLoop({
    session: manyCalls, registry, signal: new AbortController().signal,
    limits: { ...TOOL_LIMITS, maxRounds: 10, maxCalls: 3 },
  })
  assert.equal(callBudget.toolCallCount, 2)
  assert.equal(callBudget.limitReached, true)
  assert.match(callBudget.warning, /call budget \(3\)/i)
  assert.equal(callTurns, 3)
})
