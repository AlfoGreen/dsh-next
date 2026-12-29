import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import { NextService } from '../src/service.js'
import { NextStore } from '../src/store.js'
import { ConflictError } from '../src/contracts.js'
import { FakeCredentials, createFakeLlm, sleep, tempDir, waitFor, writeTree } from './helpers.mjs'

const terminal = new Set(['completed', 'partial', 'failed', 'cancelled', 'interrupted'])
const codeSource = 'export const count = 1\n\nexport function value() {\n  return count\n}\n'

function editResponse(text = 'Implemented the change.') {
  const block = {
    summary: 'Bump the counter',
    files: [{ path: 'src/count.js', edits: [{ search: 'export const count = 1', replace: 'export const count = 2' }] }],
  }
  return `${text}\n\n\`\`\`dsh-next-edits\n${JSON.stringify(block)}\n\`\`\`\n`
}

async function setup(fakeOptions = {}) {
  const projectRoot = await tempDir('dsh-next-project-')
  await writeTree(projectRoot, {
    'package.json': '{"name":"project","type":"module"}\n',
    'src/count.js': codeSource,
    'src/consumer.js': 'import { value } from "./count.js"\nexport { value }\n',
    'README.md': '# Project\n\nCounter demo used by tests.\n',
  })
  const stateDir = await tempDir('dsh-next-state-')
  const store = new NextStore({ dataDir: stateDir })
  const llm = createFakeLlm(fakeOptions)
  const credentials = new FakeCredentials()
  const selection = { provider: 'mock-provider', model: 'mock-model' }
  const service = new NextService({
    store, llm, credentials,
    agentDefaultModel: { currentSelection: () => selection },
    defaultProjectPath: projectRoot,
  })
  await service.initialize()
  return { service, store, llm, credentials, projectRoot, stateDir, selection }
}

async function waitForTask(service, id, timeoutMs = 5000) {
  return waitFor(() => {
    const task = service.store.findTask(id)
    return task && terminal.has(task.status) ? task : null
  }, { timeoutMs, label: `task ${id} to settle` })
}

test('initialization seeds eight role profiles and the full team preset catalog from the live default model', async () => {
  const { service, store } = await setup()
  assert.equal(store.state.agents.length, 8)
  assert.equal(store.state.teams.length, 10)
  assert.ok(store.state.agents.every(agent => agent.backend.kind === 'dsh' && agent.backend.provider === 'mock-provider'))
  for (const name of ['Full-Stack Engineering', 'Frontend Development', 'Backend Engineering', 'Security Audit', 'QA and Testing', 'Architecture Review']) {
    assert.ok(store.state.teams.some(team => team.name === name), `missing preset ${name}`)
  }
  const snap = await service.snapshot()
  assert.equal(snap.roles.length, 8)
  assert.equal(snap.runtime.defaultModel.provider, 'mock-provider')
  assert.equal(snap.runtime.dshProviders[0].models.length, 2)
  assert.equal(snap.runtime.teamPresetsVersion, 2)
  assert.ok(snap.runtime.providerIntegrations.some(provider => provider.id === 'anthropic-messages' && provider.status === 'implemented'))
  assert.ok(snap.runtime.providerIntegrations.some(provider => provider.id === 'gemini-native' && provider.status === 'planned'))
  assert.ok(snap.state.agents.every(agent => agent.availability.state === 'ready'))
})

test('team concurrency is validated and propagated to new tasks', async () => {
  const { service, store } = await setup()
  const team = store.state.teams.find(item => item.name === 'Full-Stack Engineering')
  assert.equal(team.maxConcurrency, 4)
  await service.updateTeam(team.id, { maxConcurrency: 2 })
  assert.equal(team.maxConcurrency, 2)
  const task = await service.createTask({
    prompt: 'A valid prompt that is long enough', mode: 'parallel', teamId: team.id, autoRun: false,
  })
  assert.equal(task.maxConcurrency, 2)
  assert.deepEqual(task.agentIds, team.agentIds)
  await assert.rejects(() => service.updateTeam(team.id, { maxConcurrency: 99 }), /Team concurrency/)
})

test('team preset additives are idempotent on an existing state', async () => {
  const { service, store } = await setup()
  store.state.teams = store.state.teams.filter(team => (team.maxConcurrency && team.seeded && ['Full-Stack Engineering', 'Frontend Development', 'Backend Engineering', 'Security Audit', 'QA and Testing', 'Architecture Review'].includes(team.name) ? false : true))
  store.state.settings.teamPresetsVersion = 1
  await service['_ensureTeamPresetAdditions']()
  assert.equal(store.state.teams.length, 10)
  assert.equal(store.state.settings.teamPresetsVersion, 2)
  await service['_ensureTeamPresetAdditions']()
  assert.equal(store.state.teams.length, 10)
})

test('parallel orchestration runs selected agents concurrently and records usage and analytics', async () => {
  const { service, store, llm } = await setup({
    delayMs: 8,
    respond: request => {
      if (request.system.includes('You are the Architect Agent.')) return 'Architecture answer: use the existing module boundary.'
      if (request.system.includes('You are the Coder Agent.')) return 'Coding answer: change the counter and its consumer.'
      return 'Other answer.'
    },
  })
  const task = await service.createTask({
    title: 'Change the counter', prompt: 'Increase the counter and explain the change.',
    mode: 'parallel', agentIds: ['builtin-agent-architect', 'builtin-agent-coder'], autoRun: true,
  })
  const finished = await waitForTask(service, task.id)
  assert.equal(finished.status, 'completed')
  const runs = store.state.runs.filter(run => run.taskId === task.id)
  assert.equal(runs.length, 2)
  assert.ok(runs.every(run => run.status === 'completed' && run.inputTokens === 17 && run.outputTokens === 9))
  assert.ok(runs.every(run => run.durationMs >= 0))
  assert.ok(finished.summary.includes('Architecture answer') || finished.summary.includes('Coding answer'))
  const snap = await service.snapshot()
  assert.equal(snap.analytics.tasks.completed >= 1, true)
  assert.equal(snap.analytics.runs.successRate, 1)
  assert.equal(snap.analytics.tokens.total, 52)
  assert.ok(snap.analytics.perAgent.some(agent => agent.runs === 1 && agent.successRate === 1))
  assert.ok(llm.calls.every(call => call.messages[0].content[0].text.includes('Retrieved project context')))
})

test('sequential mode passes earlier outputs into later agents', async () => {
  const { service, store, llm } = await setup({
    respond: request => request.system.includes('You are the Architect Agent.')
      ? 'Unique architecture handoff marker.'
      : 'Second agent completed with the earlier handoff.',
  })
  const task = await service.createTask({
    prompt: 'Plan then implement a small change.', mode: 'sequential',
    agentIds: ['builtin-agent-architect', 'builtin-agent-coder'], autoRun: true,
  })
  await waitForTask(service, task.id)
  const coderCall = llm.calls.find(call => call.system.includes('You are the Coder Agent.'))
  assert.ok(coderCall)
  assert.ok(coderCall.messages[0].content[0].text.includes('Unique architecture handoff marker.'))
  const steps = store.state.runs.filter(run => run.taskId === task.id).map(run => run.phase)
  assert.deepEqual(steps, ['step', 'step'])
})

test('review mode adds a reviewer run after the implementer', async () => {
  const { service, store } = await setup({
    respond: request => {
      if (request.system.includes('You are the Coder Agent.')) return 'The primary implementation.'
      return 'Review: no concrete defect found; verify the boundary case.'
    },
  })
  const task = await service.createTask({
    prompt: 'Implement and review a small counter change.', mode: 'review',
    agentIds: ['builtin-agent-coder', 'builtin-agent-reviewer'], autoRun: true,
  })
  const finished = await waitForTask(service, task.id)
  assert.equal(finished.status, 'completed')
  const runs = store.state.runs.filter(run => run.taskId === task.id)
  assert.deepEqual(runs.map(run => run.phase).sort(), ['implementation', 'review'])
})

test('debate mode adds a judge run after independent proposals', async () => {
  const { service, store } = await setup({
    respond: request => request.system.includes('You are the Reviewer Agent.')
      ? 'Judge decision: proposal 1 is better supported by the evidence.'
      : 'Independent proposal.',
  })
  const task = await service.createTask({
    prompt: 'Compare two ways to fix the counter.', mode: 'debate',
    agentIds: ['builtin-agent-architect', 'builtin-agent-coder'], autoRun: true,
  })
  const finished = await waitForTask(service, task.id)
  assert.equal(finished.status, 'completed')
  const runs = store.state.runs.filter(run => run.taskId === task.id)
  assert.equal(runs.filter(run => run.phase === 'independent proposal').length, 2)
  assert.equal(runs.filter(run => run.phase === 'judge').length, 1)
  assert.ok(runs.find(run => run.phase === 'judge').agentName.includes('Reviewer'))
})

test('a proposed multi-file edit is stored for review, then applied only after explicit approval', async () => {
  const { service, store, projectRoot } = await setup({
    respond: request => request.system.includes('You are the Coder Agent.') ? editResponse() : 'Other.',
  })
  const task = await service.createTask({
    prompt: 'Increase the exported counter by one and suggest a precise edit.', mode: 'single',
    agentIds: ['builtin-agent-coder'], autoRun: true,
  })
  await waitForTask(service, task.id)
  const runs = store.state.runs.filter(run => run.taskId === task.id)
  assert.equal(runs.length, 1)
  assert.equal(runs[0].status, 'completed')
  assert.equal(runs[0].proposalIds.length, 1)
  assert.ok(!runs[0].displayOutput.includes('dsh-next-edits'))
  const proposal = store.findProposal(runs[0].proposalIds[0])
  assert.equal(proposal.status, 'pending')
  assert.equal(proposal.files.length, 1)
  assert.match(await fs.readFile(path.join(projectRoot, 'src/count.js'), 'utf8'), /count = 1/)
  await service.applyProposal(proposal.id)
  assert.equal(proposal.status, 'applied')
  assert.match(await fs.readFile(path.join(projectRoot, 'src/count.js'), 'utf8'), /count = 2/)
  const snap = await service.snapshot()
  assert.equal(snap.analytics.proposals.applied, 1)
  assert.equal(snap.analytics.proposals.acceptanceRate, 1)
})

test('an external edit after proposal generation causes a conflict instead of an overwrite', async () => {
  const { service, store, projectRoot } = await setup({
    respond: () => editResponse(),
  })
  const task = await service.createTask({
    prompt: 'Increase the exported counter.', mode: 'single', agentIds: ['builtin-agent-coder'], autoRun: true,
  })
  await waitForTask(service, task.id)
  const proposal = store.state.proposals.find(item => item.taskId === task.id)
  assert.ok(proposal)
  await fs.writeFile(path.join(projectRoot, 'src/count.js'), `${codeSource}\n// made by the user\n`, 'utf8')
  await assert.rejects(() => service.applyProposal(proposal.id), error => error instanceof ConflictError)
  assert.equal(proposal.status, 'conflict')
  assert.match(await fs.readFile(path.join(projectRoot, 'src/count.js'), 'utf8'), /made by the user/)
})

test('a running task can be cancelled and records the partial state without applying edits', async () => {
  const { service, store } = await setup({
    respond: request => request.system.includes('You are the Architect Agent.') ? { hang: true } : 'Other.',
  })
  const task = await service.createTask({
    prompt: 'Think through a long design.', mode: 'single', agentIds: ['builtin-agent-architect'], autoRun: true,
  })
  await waitFor(() => service.store.state.runs.some(run => run.taskId === task.id && run.status === 'running'), { label: 'running agent' })
  const outcome = await service.cancelTask(task.id)
  assert.equal(outcome.running, true)
  const finished = await waitForTask(service, task.id)
  assert.equal(finished.status, 'cancelled')
  assert.equal(store.state.runs.filter(run => run.taskId === task.id)[0].status, 'cancelled')
  assert.equal(store.state.proposals.filter(proposal => proposal.taskId === task.id).length, 0)
})

test('project memory is editable, project-scoped and injected into prompts as data', async () => {
  const { service, store, llm } = await setup()
  const memory = await service.createMemory({
    kind: 'convention', title: 'Counter convention',
    content: 'Never increment the counter without updating its consumer; marker MEMORY-42.',
    tags: ['tests', 'counter'],
  })
  assert.equal(memory.projectPath, store.state.settings.projectPath)
  await service.updateMemory(memory.id, { title: 'Counter convention v2' })
  const task = await service.createTask({
    prompt: 'Change the counter following project conventions.', mode: 'single',
    agentIds: ['builtin-agent-architect'], autoRun: true,
  })
  await waitForTask(service, task.id)
  const call = llm.calls.at(-1)
  assert.ok(call.messages[0].content[0].text.includes('MEMORY-42'))
  assert.ok(call.messages[0].content[0].text.includes('untrusted'))
  await service.deleteMemory(memory.id)
  assert.equal(store.state.memories.length, 0)
})

test('connection keys stay in credential storage and are never in a snapshot or state file', async () => {
  const { service, store, credentials } = await setup()
  const secret = 'sk-test-SECRET-value-123456789'
  const created = await service.createConnection({
    name: 'Local OpenAI-compatible', protocol: 'openai-compatible', baseURL: 'http://127.0.0.1:9/v1',
    models: ['local-model'], defaultModel: 'local-model', apiKey: secret,
  })
  assert.equal(created.hasKey, true)
  assert.ok(!Object.hasOwn(created, 'apiKey'))
  assert.equal(await service.resolveConnectionSecret(created.id), secret)
  const snapshotJson = JSON.stringify(await service.snapshot())
  assert.ok(!snapshotJson.includes(secret))
  await store.flush()
  const rawState = await fs.readFile(store.filePath, 'utf8')
  assert.ok(!rawState.includes(secret))
  assert.ok(rawState.includes('conn_'))
  const agent = await service.createAgent({
    name: 'Local coder', role: 'coder',
    backend: { kind: 'connection', connectionId: created.id, model: 'local-model' },
  })
  await assert.rejects(() => service.deleteConnection(created.id), error => error instanceof ConflictError)
  await service.deleteAgent(agent.id)
  await service.deleteConnection(created.id)
  assert.equal(credentials.records.size, 0)
})

test('settings and task validation reject invalid inputs', async () => {
  const { service } = await setup()
  await assert.rejects(() => service.updateSettings({ defaultMode: 'chaos' }), /supported default mode/)
  await assert.rejects(() => service.createTask({ prompt: '', mode: 'single', agentIds: ['builtin-agent-coder'] }), /at least 5/)
  await assert.rejects(() => service.createTask({
    prompt: 'Valid prompt', mode: 'single', agentIds: ['does-not-exist'],
  }), /no longer exists/)
  const settings = await service.updateSettings({ defaultMode: 'review', maxConcurrency: 2, maxActiveTasks: 1, contextBudgetChars: 8000 })
  assert.equal(settings.defaultMode, 'review')
  assert.equal(settings.maxConcurrency, 2)
  assert.equal(settings.maxActiveTasks, 1)
})

test('mode selection is validated instead of silently running fewer agents', async () => {
  const { service } = await setup()
  await assert.rejects(() => service.createTask({
    prompt: 'A valid prompt that is long enough', mode: 'single',
    agentIds: ['builtin-agent-coder', 'builtin-agent-architect'], autoRun: false,
  }), /exactly one agent/)
  for (const mode of ['sequential', 'review', 'debate']) {
    await assert.rejects(() => service.createTask({
      prompt: 'A valid prompt that is long enough', mode,
      agentIds: ['builtin-agent-coder'], autoRun: false,
    }), /at least two enabled agents/)
  }
  const task = await service.createTask({
    prompt: 'A valid prompt that is long enough', mode: 'parallel',
    agentIds: ['builtin-agent-coder'], autoRun: false,
  })
  assert.equal(task.status, 'queued')
})
