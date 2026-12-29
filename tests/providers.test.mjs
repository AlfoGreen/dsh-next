import assert from 'node:assert/strict'
import test from 'node:test'
import {
  endpointFor, streamConnection, testConnection,
} from '../src/providers.js'
import { startMockProvider } from './helpers.mjs'

test('OpenAI-compatible connection probe discovers models and requires bearer auth', async () => {
  const mock = await startMockProvider({ protocol: 'openai' })
  try {
    const connection = { protocol: 'openai-compatible', baseURL: mock.openaiBaseURL }
    const good = await testConnection({ connection, apiKey: mock.apiKey })
    assert.equal(good.ok, true)
    assert.equal(good.models.length, 2)
    const bad = await testConnection({ connection, apiKey: 'wrong-key' })
    assert.equal(bad.ok, false)
    assert.equal(bad.error.code, 'HTTP_401')
    assert.equal(endpointFor(connection, 'chat'), `${mock.openaiBaseURL}/chat/completions`)
  } finally {
    await mock.close()
  }
})

test('OpenAI-compatible stream accumulates text and usage while dropping reasoning_content', async () => {
  const mock = await startMockProvider({ protocol: 'openai' })
  try {
    const connection = { protocol: 'openai-compatible', baseURL: mock.openaiBaseURL }
    const deltas = []
    const result = await streamConnection({
      connection, apiKey: mock.apiKey, model: 'mock-chat', system: 'System', user: 'User',
      temperature: 0.1, maxOutputTokens: 100, onDelta: delta => deltas.push(delta),
    })
    assert.equal(result.text, 'Hello from mock.')
    assert.deepEqual(deltas, ['Hello ', 'from mock.'])
    assert.equal(result.usage.inputTokens, 11)
    assert.equal(result.usage.outputTokens, 7)
    assert.equal(result.usage.cacheReadTokens, 2)
    assert.ok(!JSON.stringify(result).includes('PRIVATE-REASONING'))
    assert.ok(!deltas.join('').includes('PRIVATE-REASONING'))
    assert.equal(mock.state.calls.at(-1).headers.authorization, `Bearer ${mock.apiKey}`)
    assert.equal(mock.state.calls.at(-1).body.stream, true)
  } finally {
    await mock.close()
  }
})

test('Anthropic connection uses native messages protocol and hides thinking deltas', async () => {
  const mock = await startMockProvider({ protocol: 'anthropic' })
  try {
    const connection = { protocol: 'anthropic', baseURL: mock.anthropicBaseURL }
    const probe = await testConnection({ connection, apiKey: mock.apiKey })
    assert.equal(probe.ok, true)
    assert.equal(probe.models[0].id, 'mock-claude')
    const deltas = []
    const result = await streamConnection({
      connection, apiKey: mock.apiKey, model: 'mock-claude', system: 'System', user: 'User',
      temperature: 0.1, maxOutputTokens: 100, onDelta: delta => deltas.push(delta),
    })
    assert.equal(result.text, 'Claude mock.')
    assert.deepEqual(deltas, ['Claude ', 'mock.'])
    assert.equal(result.usage.inputTokens, 13)
    assert.equal(result.usage.outputTokens, 5)
    assert.equal(result.usage.cacheReadTokens, 3)
    assert.ok(!JSON.stringify(result).includes('PRIVATE-THINKING'))
    assert.ok(!deltas.join('').includes('PRIVATE-THINKING'))
    assert.equal(mock.state.calls.at(-1).headers['anthropic-version'], '2023-06-01')
  } finally {
    await mock.close()
  }
})

test('transient HTTP failures retry without duplicating emitted text', async () => {
  const mock = await startMockProvider({ protocol: 'openai', retryFailures: 1 })
  try {
    const connection = { protocol: 'openai-compatible', baseURL: mock.openaiBaseURL }
    const result = await streamConnection({
      connection, apiKey: mock.apiKey, model: 'mock-retry', system: 'System', user: 'User',
      maxOutputTokens: 50, maxRetries: 1, retryBaseDelayMs: 1,
    })
    assert.equal(result.text, 'Hello from mock.')
    assert.equal(result.attempts, 2)
  } finally {
    await mock.close()
  }
})

test('a server that rejects stream_options is retried without it', async () => {
  const mock = await startMockProvider({ protocol: 'openai', rejectStreamOptions: true })
  try {
    const connection = { protocol: 'openai-compatible', baseURL: mock.openaiBaseURL }
    const result = await streamConnection({
      connection, apiKey: mock.apiKey, model: 'mock-chat', system: 'System', user: 'User',
      maxOutputTokens: 50, maxRetries: 1, retryBaseDelayMs: 1,
    })
    assert.equal(result.text, 'Hello from mock.')
    const posts = mock.state.calls.filter(call => call.url.endsWith('/chat/completions'))
    assert.equal(posts.length, 2)
    assert.ok('stream_options' in posts[0].body)
    assert.ok(!('stream_options' in posts[1].body))
  } finally {
    await mock.close()
  }
})

test('cancelling the caller signal aborts a streaming request promptly', async () => {
  const mock = await startMockProvider({ protocol: 'openai' })
  try {
    const connection = { protocol: 'openai-compatible', baseURL: mock.openaiBaseURL }
    const controller = new AbortController()
    const task = streamConnection({
      connection, apiKey: mock.apiKey, model: 'slow', system: 'System', user: 'User',
      maxOutputTokens: 50, signal: controller.signal,
    })
    setTimeout(() => controller.abort(), 20)
    await assert.rejects(task, error => error.name === 'AbortError')
  } finally {
    await mock.close()
  }
})
