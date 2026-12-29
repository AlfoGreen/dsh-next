import assert from 'node:assert/strict'
import http from 'node:http'
import test from 'node:test'
import { NextService } from '../src/service.js'
import { NextStore } from '../src/store.js'
import { createApiHandler } from '../src/server.js'
import { FakeCredentials, createFakeLlm, tempDir, writeTree } from './helpers.mjs'

test('the authenticated Next API enforces JSON, custom header and origin checks', async () => {
  const projectRoot = await tempDir('dsh-next-api-project-')
  await writeTree(projectRoot, { 'README.md': '# API test\n' })
  const store = new NextStore({ dataDir: await tempDir('dsh-next-api-state-') })
  const service = new NextService({
    store, llm: createFakeLlm(), credentials: new FakeCredentials(),
    agentDefaultModel: { currentSelection: () => ({ provider: 'mock-provider', model: 'mock-model' }) },
    defaultProjectPath: projectRoot,
  })
  await service.initialize()
  const handler = createApiHandler(service, { onError: () => {} })
  const server = http.createServer((req, res) => { void handler(req, res, { principal: { id: 'test' } }) })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const base = `http://127.0.0.1:${port}/next-api`
  const jsonHeaders = { 'content-type': 'application/json', 'x-dsh-next': '1' }
  try {
    const health = await fetch(`${base}/health`)
    assert.equal(health.status, 200)
    assert.equal((await health.json()).ok, true)

    const snapshot = await fetch(`${base}/snapshot`)
    assert.equal(snapshot.status, 200)
    const initial = await snapshot.json()
    assert.equal(initial.state.agents.length, 8)
    assert.equal(initial.runtime.project.fileCount, 1)

    const noHeader = await fetch(`${base}/memory`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'create', input: { title: 'No', content: 'Header missing' } }),
    })
    assert.equal(noHeader.status, 403)

    const wrongType = await fetch(`${base}/memory`, {
      method: 'POST', headers: { 'x-dsh-next': '1', 'content-type': 'text/plain' },
      body: JSON.stringify({ action: 'create', input: { title: 'No', content: 'Wrong type' } }),
    })
    assert.equal(wrongType.status, 415)

    const crossOrigin = await fetch(`${base}/memory`, {
      method: 'POST', headers: { ...jsonHeaders, origin: 'https://attacker.invalid' },
      body: JSON.stringify({ action: 'create', input: { title: 'No', content: 'Wrong origin' } }),
    })
    assert.equal(crossOrigin.status, 403)

    const memory = await fetch(`${base}/memory`, {
      method: 'POST', headers: jsonHeaders,
      body: JSON.stringify({ action: 'create', input: { kind: 'convention', title: 'API contract', content: 'Test memory content' } }),
    })
    assert.equal(memory.status, 200)
    const created = await memory.json()
    assert.equal(created.result.title, 'API contract')
    assert.equal(created.snapshot.state.memories.length, 1)

    const invalid = await fetch(`${base}/memory`, {
      method: 'POST', headers: jsonHeaders,
      body: JSON.stringify({ action: 'create', input: { title: '', content: '' } }),
    })
    assert.equal(invalid.status, 400)
    assert.equal((await invalid.json()).error.code, 'invalid-input')

    const unknown = await fetch(`${base}/not-a-route`, {
      method: 'POST', headers: jsonHeaders, body: '{}',
    })
    assert.equal(unknown.status, 404)

    const wrongMethod = await fetch(`${base}/snapshot`, { method: 'POST', headers: jsonHeaders, body: '{}' })
    assert.equal(wrongMethod.status, 405)
  } finally {
    await new Promise(resolve => server.close(resolve))
    await service.dispose()
  }
})
