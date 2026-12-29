import assert from 'node:assert/strict'
import http from 'node:http'
import test from 'node:test'
import { createAnthropicToolSession, createOpenAiToolSession } from '../src/providers.js'
import { TOOL_LIMITS, runAgentToolLoop } from '../src/tools.js'

const toolDefinitions = [
  {
    name: 'read_file', description: 'Read an indexed project file.',
    parameters: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'], additionalProperties: false },
  },
  {
    name: 'search_project', description: 'Search indexed project files.',
    parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'], additionalProperties: false },
  },
]

async function startServer(handler) {
  const calls = []
  const server = http.createServer(async (req, res) => {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const raw = Buffer.concat(chunks).toString('utf8')
    let body = null
    try { body = JSON.parse(raw) } catch {}
    const call = { method: req.method, url: req.url, headers: req.headers, body }
    calls.push(call)
    await handler(call, res, calls.length - 1)
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  return {
    calls,
    baseURL: `http://127.0.0.1:${address.port}`,
    close: () => new Promise(resolve => server.close(resolve)),
  }
}

function registryWithResults() {
  const calls = []
  return {
    calls,
    async execute(name, rawArguments) {
      calls.push({ name, rawArguments })
      return { ok: true, content: `TOOL_RESULT ${name} ${rawArguments}`, summary: `Executed ${name}.` }
    },
  }
}

test('OpenAI-compatible tool session preserves reasoning_content and parallel tool-call deltas', async () => {
  const server = await startServer(async (call, res, index) => {
    assert.equal(call.headers.authorization, 'Bearer protocol-key')
    res.statusCode = 200
    res.setHeader('content-type', 'text/event-stream; charset=utf-8')
    const send = payload => res.write(`data: ${JSON.stringify(payload)}\n\n`)
    if (index === 0) {
      assert.equal(call.body.tools.length, 2)
      assert.equal(call.body.tools[0].type, 'function')
      send({ choices: [{ delta: { reasoning_content: 'PRIVATE-OPENAI-REASONING' }, finish_reason: null }] })
      send({ choices: [{ delta: { content: 'Inspecting.' }, finish_reason: null }] })
      send({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'call_read', type: 'function', function: { name: 'read_file', arguments: '' } }] }, finish_reason: null }] })
      send({ choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: '{"path":' } }] }, finish_reason: null }] })
      send({ choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: '"src/count.js"}' } }] }, finish_reason: null }] })
      send({ choices: [{ delta: { tool_calls: [{ index: 1, id: 'call_search', type: 'function', function: { name: 'search_project', arguments: '' } }] }, finish_reason: null }] })
      send({ choices: [{ delta: { tool_calls: [{ index: 1, function: { arguments: '{"query":"value"}' } }] }, finish_reason: null }] })
      send({ choices: [{ delta: {}, finish_reason: 'tool_calls' }] })
      send({ choices: [], usage: { prompt_tokens: 20, completion_tokens: 9 } })
    } else {
      const messages = call.body.messages
      const assistant = messages.find(message => message.role === 'assistant')
      assert.equal(assistant.reasoning_content, 'PRIVATE-OPENAI-REASONING')
      assert.equal(assistant.content, 'Inspecting.')
      assert.equal(assistant.tool_calls.length, 2)
      assert.deepEqual(assistant.tool_calls.map(item => item.function.name), ['read_file', 'search_project'])
      assert.equal(assistant.tool_calls[0].function.arguments, '{"path":"src/count.js"}')
      assert.deepEqual(messages.filter(message => message.role === 'tool').map(message => message.tool_call_id), ['call_read', 'call_search'])
      assert.match(messages.find(message => message.role === 'tool').content, /TOOL_RESULT read_file/)
      send({ choices: [{ delta: { content: ' The counter is in src/count.js.' }, finish_reason: null }] })
      send({ choices: [{ delta: {}, finish_reason: 'stop' }] })
      send({ choices: [], usage: { prompt_tokens: 25, completion_tokens: 10 } })
    }
    res.write('data: [DONE]\n\n')
    res.end()
  })
  try {
    const registry = registryWithResults()
    const visible = []
    const connection = { protocol: 'openai-compatible', baseURL: `${server.baseURL}/v1`, apiKeyName: 'test' }
    const session = createOpenAiToolSession({
      connection, apiKey: 'protocol-key', model: 'mock-chat', system: 'You are a test agent.', user: 'Inspect the counter.',
      tools: toolDefinitions, temperature: 0.2, maxOutputTokens: 200, timeoutMs: 10000, maxRetries: 0,
      signal: new AbortController().signal,
      onDelta: async delta => { visible.push(delta) },
    })
    const result = await runAgentToolLoop({ session, registry, signal: new AbortController().signal, limits: TOOL_LIMITS })
    assert.equal(result.toolCallCount, 2)
    assert.equal(result.toolRounds, 1)
    assert.equal(result.modelCalls, 2)
    assert.equal(result.text, 'Inspecting. The counter is in src/count.js.')
    assert.equal(visible.join(''), result.text)
    assert.equal(visible.join('').includes('PRIVATE-OPENAI-REASONING'), false)
    assert.deepEqual(registry.calls, [
      { name: 'read_file', rawArguments: '{"path":"src/count.js"}' },
      { name: 'search_project', rawArguments: '{"query":"value"}' },
    ])
    assert.equal(server.calls.length, 2)
    assert.ok(server.calls[0].body.tools.some(tool => tool.function.name === 'read_file'))
    assert.equal(result.usage.inputTokens, 45)
    assert.equal(result.usage.outputTokens, 19)
  } finally {
    await server.close()
  }
})

test('Anthropic tool session preserves thinking signatures and sends tool_result blocks', async () => {
  const server = await startServer(async (call, res, index) => {
    assert.equal(call.headers['x-api-key'], 'protocol-key')
    res.statusCode = 200
    res.setHeader('content-type', 'text/event-stream; charset=utf-8')
    const send = payload => res.write(`event: ${payload.type}\ndata: ${JSON.stringify(payload)}\n\n`)
    if (index === 0) {
      assert.equal(call.body.tools.length, 2)
      assert.equal(call.body.tools[0].input_schema.properties.path.type, 'string')
      send({ type: 'message_start', message: { usage: { input_tokens: 17, cache_read_input_tokens: 3 } } })
      send({ type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '' } })
      send({ type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: 'PRIVATE-ANTHROPIC-THINKING' } })
      send({ type: 'content_block_delta', index: 0, delta: { type: 'signature_delta', signature: 'SIG-1' } })
      send({ type: 'content_block_stop', index: 0 })
      send({ type: 'content_block_start', index: 1, content_block: { type: 'text', text: '' } })
      send({ type: 'content_block_delta', index: 1, delta: { type: 'text_delta', text: 'Inspecting.' } })
      send({ type: 'content_block_stop', index: 1 })
      send({ type: 'content_block_start', index: 2, content_block: { type: 'tool_use', id: 'toolu_read', name: 'read_file', input: {} } })
      send({ type: 'content_block_delta', index: 2, delta: { type: 'input_json_delta', partial_json: '{"path":"src/count.js"}' } })
      send({ type: 'content_block_stop', index: 2 })
      send({ type: 'content_block_start', index: 3, content_block: { type: 'tool_use', id: 'toolu_search', name: 'search_project', input: {} } })
      send({ type: 'content_block_delta', index: 3, delta: { type: 'input_json_delta', partial_json: '{"query":"value"}' } })
      send({ type: 'content_block_stop', index: 3 })
      send({ type: 'message_delta', delta: { stop_reason: 'tool_use' }, usage: { output_tokens: 8 } })
      send({ type: 'message_stop' })
    } else {
      const assistant = call.body.messages.find(message => message.role === 'assistant')
      assert.ok(Array.isArray(assistant.content))
      const thinking = assistant.content.find(block => block.type === 'thinking')
      assert.equal(thinking.thinking, 'PRIVATE-ANTHROPIC-THINKING')
      assert.equal(thinking.signature, 'SIG-1')
      assert.deepEqual(assistant.content.filter(block => block.type === 'tool_use').map(block => block.name), ['read_file', 'search_project'])
      const toolResultMessage = call.body.messages.at(-1)
      assert.equal(toolResultMessage.role, 'user')
      assert.deepEqual(toolResultMessage.content.map(block => block.type), ['tool_result', 'tool_result'])
      assert.deepEqual(toolResultMessage.content.map(block => block.tool_use_id), ['toolu_read', 'toolu_search'])
      assert.match(toolResultMessage.content[0].content, /TOOL_RESULT read_file/)
      send({ type: 'message_start', message: { usage: { input_tokens: 25 } } })
      send({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } })
      send({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: ' The counter is in src/count.js.' } })
      send({ type: 'content_block_stop', index: 0 })
      send({ type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 10 } })
      send({ type: 'message_stop' })
    }
    res.end()
  })
  try {
    const registry = registryWithResults()
    const visible = []
    const connection = { protocol: 'anthropic', baseURL: server.baseURL, apiKeyName: 'test' }
    const session = createAnthropicToolSession({
      connection, apiKey: 'protocol-key', model: 'mock-claude', system: 'You are a test agent.', user: 'Inspect the counter.',
      tools: toolDefinitions, temperature: 0.2, maxOutputTokens: 200, timeoutMs: 10000, maxRetries: 0,
      signal: new AbortController().signal,
      onDelta: async delta => { visible.push(delta) },
    })
    const result = await runAgentToolLoop({ session, registry, signal: new AbortController().signal, limits: TOOL_LIMITS })
    assert.equal(result.toolCallCount, 2)
    assert.equal(result.modelCalls, 2)
    assert.equal(result.text, 'Inspecting. The counter is in src/count.js.')
    assert.equal(visible.join(''), result.text)
    assert.equal(visible.join('').includes('PRIVATE-ANTHROPIC-THINKING'), false)
    assert.equal(result.usage.inputTokens, 42)
    assert.equal(result.usage.outputTokens, 18)
    assert.equal(result.usage.cacheReadTokens, 3)
    assert.deepEqual(registry.calls.map(call => call.name), ['read_file', 'search_project'])
    assert.equal(server.calls.length, 2)
    assert.ok(server.calls[0].body.tools.some(tool => tool.name === 'search_project'))
  } finally {
    await server.close()
  }
})
