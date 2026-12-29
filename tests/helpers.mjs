import fs from 'node:fs/promises'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'

export function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export async function waitFor(check, options = {}) {
  const { timeoutMs = 5000, intervalMs = 5, label = 'condition' } = options
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const value = await check()
    if (value) return value
    await sleep(intervalMs)
  }
  throw new Error(`Timed out waiting for ${label}`)
}

export async function tempDir(prefix = 'dsh-next-test-') {
  return fs.mkdtemp(path.join(os.tmpdir(), prefix))
}

export async function writeTree(root, files) {
  for (const [relative, content] of Object.entries(files)) {
    const target = path.join(root, relative)
    await fs.mkdir(path.dirname(target), { recursive: true })
    await fs.writeFile(target, content, 'utf8')
  }
}

export async function startMockProvider(options = {}) {
  const apiKey = options.apiKey ?? 'test-key'
  const state = { calls: [], retryFailuresRemaining: options.retryFailures ?? 0 }
  const server = http.createServer(async (req, res) => {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const rawBody = Buffer.concat(chunks).toString('utf8')
    let body = null
    try { body = rawBody ? JSON.parse(rawBody) : null } catch {}
    state.calls.push({ method: req.method, url: req.url, headers: req.headers, body })

    const json = (statusCode, payload) => {
      res.statusCode = statusCode
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify(payload))
    }
    const isOpenAi = req.url?.includes('/chat/completions') || req.url?.endsWith('/models') && options.protocol !== 'anthropic'
    const isAnthropic = req.url?.includes('/messages') || req.url?.endsWith('/models') && options.protocol === 'anthropic'
    if (isOpenAi && req.headers.authorization !== `Bearer ${apiKey}`) {
      return json(401, { error: { message: 'missing bearer token' } })
    }
    if (isAnthropic && req.headers['x-api-key'] !== apiKey) {
      return json(401, { error: { message: 'bad anthropic key' } })
    }

    if (req.url?.endsWith('/models') && req.method === 'GET') {
      if (isAnthropic) return json(200, { data: [{ id: 'mock-claude', display_name: 'Mock Claude' }] })
      return json(200, { data: [{ id: 'mock-chat', object: 'model' }, { id: 'mock-retry', object: 'model' }] })
    }

    if (req.url?.endsWith('/chat/completions') && req.method === 'POST') {
      if (req.headers.authorization !== `Bearer ${apiKey}`) return json(401, { error: { message: 'missing bearer token' } })
      if (body?.model === 'mock-retry' && state.retryFailuresRemaining > 0) {
        state.retryFailuresRemaining--
        res.statusCode = 503
        res.setHeader('retry-after', '0')
        res.setHeader('content-type', 'application/json')
        return res.end(JSON.stringify({ error: { message: 'temporarily unavailable' } }))
      }
      const includeUsageRejected = body?.stream_options && options.rejectStreamOptions
      if (includeUsageRejected) return json(400, { error: { message: 'stream_options is not supported by this server' } })
      res.statusCode = 200
      res.setHeader('content-type', 'text/event-stream; charset=utf-8')
      res.setHeader('cache-control', 'no-cache')
      const send = payload => res.write(`data: ${JSON.stringify(payload)}\n\n`)
      send({ choices: [{ delta: { reasoning_content: 'PRIVATE-REASONING-MUST-NOT-LEAK' }, finish_reason: null }] })
      send({ choices: [{ delta: { content: 'Hello ' }, finish_reason: null }] })
      if (body?.model === 'slow') await sleep(300)
      send({ choices: [{ delta: { content: 'from mock.' }, finish_reason: 'stop' }] })
      send({ choices: [], usage: { prompt_tokens: 11, completion_tokens: 7, prompt_tokens_details: { cached_tokens: 2 } } })
      res.write('data: [DONE]\n\n')
      res.end()
      return
    }

    if (req.url?.endsWith('/v1/messages') && req.method === 'POST') {
      if (req.headers['x-api-key'] !== apiKey) return json(401, { error: { message: 'bad anthropic key' } })
      res.statusCode = 200
      res.setHeader('content-type', 'text/event-stream; charset=utf-8')
      const send = payload => res.write(`event: ${payload.type}\ndata: ${JSON.stringify(payload)}\n\n`)
      send({ type: 'message_start', message: { usage: { input_tokens: 13, cache_read_input_tokens: 3 } } })
      send({ type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: 'PRIVATE-THINKING-MUST-NOT-LEAK' } })
      send({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'Claude ' } })
      send({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'mock.' } })
      send({ type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 5 } })
      send({ type: 'message_stop' })
      res.end()
      return
    }
    return json(404, { error: { message: 'not found' } })
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  const baseURL = `http://127.0.0.1:${address.port}${options.protocol === 'anthropic' ? '' : '/v1'}`
  return {
    server, state, baseURL, apiKey,
    openaiBaseURL: `http://127.0.0.1:${address.port}/v1`,
    anthropicBaseURL: `http://127.0.0.1:${address.port}`,
    close: () => new Promise(resolve => server.close(resolve)),
  }
}

export class FakeCredentials {
  constructor() {
    this.records = new Map()
  }

  async modifyRecord(key, mutate) {
    const next = await mutate(this.records.get(key))
    if (next !== undefined) this.records.set(key, next)
    return this.records.get(key)
  }

  async readRecord(key) {
    return this.records.get(key)
  }

  async describeRecord(key) {
    return { configured: this.records.has(key), kind: this.records.get(key)?.kind, writable: true }
  }

  async deleteRecord(key) {
    this.records.delete(key)
  }
}

export function createFakeLlm(options = {}) {
  const calls = []
  const llm = {
    calls,
    listProviders() {
      return options.providers ?? [{ id: 'mock-provider', name: 'Mock provider' }]
    },
    async listModels(provider) {
      if (options.modelError) throw new Error(options.modelError)
      return provider === 'mock-provider'
        ? [{ id: 'mock-model', name: 'Mock model' }, { id: 'mock-model-2', name: 'Mock model 2' }]
        : []
    },
    async resolveModelInfo() {
      return { id: 'mock-model', name: 'Mock model' }
    },
    async *stream(request) {
      calls.push({ ...request, messages: structuredClone(request.messages) })
      const response = options.respond?.(request) ?? 'Default mock answer.'
      if (response?.hang) {
        yield { type: 'text-delta', index: 0, text: 'working…' }
        await new Promise((resolve, reject) => {
          const onAbort = () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))
          request.signal?.addEventListener('abort', onAbort, { once: true })
          if (request.signal?.aborted) onAbort()
          setTimeout(resolve, response.hangMs ?? 10000).unref()
        })
        yield { type: 'finish', reason: { kind: 'stop' } }
        return
      }
      if (response?.error) {
        yield { type: 'finish', reason: { kind: 'error', failure: { code: response.error.code || 'SERVER', message: response.error.message || 'Fake failure' } } }
        return
      }
      const split = String(response).match(/.{1,12}/gs) ?? ['']
      for (const piece of split) {
        yield { type: 'text-delta', index: 0, text: piece }
        if (options.delayMs) await sleep(options.delayMs)
      }
      yield { type: 'usage', usage: { inputTokens: 17, outputTokens: 9, cacheReadTokens: 1 } }
      yield { type: 'finish', reason: { kind: 'stop' } }
    },
  }
  return llm
}

/**
 * A deterministic LLM route for tool-loop tests. Each turn can emit normal
 * text, hidden reasoning/replay state, and DSH canonical tool-call blocks.
 */
export function createScriptedLlm(turns) {
  const calls = []
  const llm = {
    calls,
    listProviders() { return [{ id: 'mock-provider', name: 'Mock provider' }] },
    async listModels(provider) {
      return provider === 'mock-provider' ? [{ id: 'mock-model', name: 'Mock model' }] : []
    },
    async resolveModelInfo() { return { id: 'mock-model', name: 'Mock model' } },
    async *stream(request) {
      calls.push({ ...request, messages: structuredClone(request.messages) })
      const turn = typeof turns === 'function' ? turns(request, calls.length - 1) : turns[calls.length - 1]
      if (!turn) throw new Error('The scripted LLM has no response for this call.')
      if (turn.error) {
        yield { type: 'finish', reason: { kind: 'error', failure: { code: turn.error.code || 'SERVER', message: turn.error.message || 'Fake failure' } } }
        return
      }
      let index = 0
      if (turn.reasoning) {
        yield { type: 'reasoning-delta', index, text: turn.reasoning }
        yield { type: 'block-end', index, block: { type: 'reasoning', text: turn.reasoning } }
        index++
      }
      if (turn.text) {
        for (const piece of String(turn.text).match(/.{1,24}/gs) || [String(turn.text)]) {
          yield { type: 'text-delta', index, text: piece }
        }
        yield { type: 'block-end', index, block: { type: 'text', text: String(turn.text) } }
        index++
      }
      for (const call of turn.toolCalls || []) {
        yield {
          type: 'block-end', index,
          block: {
            type: 'tool-call', id: call.id, name: call.name,
            arguments: typeof call.arguments === 'string' ? call.arguments : JSON.stringify(call.arguments ?? {}),
          },
        }
        index++
      }
      yield { type: 'usage', usage: turn.usage || { inputTokens: 10, outputTokens: 4 } }
      yield {
        type: 'finish',
        reason: { kind: turn.toolCalls?.length ? 'tool-calls' : 'stop' },
        ...(turn.replayState !== undefined ? { replayState: turn.replayState } : {}),
      }
    },
  }
  return llm
}
