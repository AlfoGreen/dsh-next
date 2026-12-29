import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import test from 'node:test'
import { NextService } from '../src/service.js'
import { NextStore } from '../src/store.js'
import {
  FakeCredentials, createFakeLlm, startMockProvider, tempDir, waitFor, writeTree,
} from './helpers.mjs'

test('an agent on a custom HTTP connection runs end to end and never exposes its key', async () => {
  const secret = 'sk-integration-SECRET-0987654321'
  const mock = await startMockProvider({ protocol: 'openai', apiKey: secret })
  const projectRoot = await tempDir('dsh-next-integration-project-')
  await writeTree(projectRoot, {
    'package.json': '{"name":"integration-project","type":"module"}\n',
    'src/index.js': 'export const message = "hello"\n',
  })
  const store = new NextStore({ dataDir: await tempDir('dsh-next-integration-state-') })
  const credentials = new FakeCredentials()
  const service = new NextService({
    store, llm: createFakeLlm(), credentials,
    agentDefaultModel: { currentSelection: () => ({ provider: 'mock-provider', model: 'mock-model' }) },
    defaultProjectPath: projectRoot,
  })
  await service.initialize()
  try {
    const connection = await service.createConnection({
      name: 'Mock OpenAI', protocol: 'openai-compatible', baseURL: mock.openaiBaseURL,
      models: ['mock-chat'], defaultModel: 'mock-chat', apiKey: secret,
    })
    assert.equal(connection.hasKey, true)
    const agent = await service.createAgent({
      name: 'External coder', role: 'coder',
      backend: { kind: 'connection', connectionId: connection.id, model: 'mock-chat' },
      permission: 'propose', contextChars: 8000, maxOutputTokens: 200,
    })
    const task = await service.createTask({
      title: 'External connection smoke test', prompt: 'Say hello using the existing project context.',
      mode: 'single', agentIds: [agent.id], autoRun: true,
    })
    const finished = await waitFor(() => {
      const current = store.findTask(task.id)
      return current && ['completed', 'partial', 'failed', 'cancelled'].includes(current.status) ? current : null
    }, { timeoutMs: 5000, label: 'external task' })
    assert.equal(finished.status, 'completed')
    const run = store.state.runs.find(item => item.taskId === task.id)
    assert.ok(run)
    assert.equal(run.status, 'completed')
    assert.equal(run.providerKind, 'connection')
    assert.equal(run.providerLabel, 'Mock OpenAI')
    assert.equal(run.model, 'mock-chat')
    assert.equal(run.output, 'Hello from mock.')
    assert.equal(run.inputTokens, 11)
    assert.equal(run.outputTokens, 7)
    assert.equal(run.attempts, 1)
    assert.ok(mock.state.calls.some(call => call.url === '/v1/chat/completions'))

    const snapshotJson = JSON.stringify(await service.snapshot())
    assert.ok(!snapshotJson.includes(secret))
    await store.flush()
    assert.ok(!(await fs.readFile(store.filePath, 'utf8')).includes(secret))
  } finally {
    await service.dispose()
    await mock.close()
  }
})
