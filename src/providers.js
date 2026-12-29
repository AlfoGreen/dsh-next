import { randomUUID } from 'node:crypto'
import { isAbortError } from './contracts.js'

export class ProviderError extends Error {
  constructor(message, options = {}) {
    super(message)
    this.name = 'ProviderError'
    this.code = options.code || 'provider-error'
    this.status = options.status
    this.retryable = Boolean(options.retryable)
    this.retryAfterMs = options.retryAfterMs
  }
}

function abortError(message = 'The request was cancelled') {
  const error = new Error(message)
  error.name = 'AbortError'
  return error
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError())
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(abortError())
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

function timeoutSignal(signal, timeoutMs) {
  const timeout = AbortSignal.timeout(Math.max(1000, timeoutMs || 120000))
  return signal ? AbortSignal.any([signal, timeout]) : timeout
}

export function normalizeBaseURL(value) {
  let url
  try {
    url = new URL(String(value).trim())
  } catch {
    throw new ProviderError('The connection URL is not a valid URL.', { code: 'invalid-url' })
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new ProviderError('Only http:// and https:// endpoints are supported.', { code: 'invalid-url' })
  }
  if (url.username || url.password) {
    throw new ProviderError('Do not place credentials in the endpoint URL; use the API key field.', { code: 'invalid-url' })
  }
  return url.toString().replace(/\/+$/, '')
}

export function endpointFor(connection, resource) {
  const base = normalizeBaseURL(connection.baseURL)
  if (connection.protocol === 'anthropic') {
    if (resource === 'messages') return base.endsWith('/messages') ? base : `${base.endsWith('/v1') ? base : `${base}/v1`}/messages`
    if (resource === 'models') return base.endsWith('/models') ? base : `${base.endsWith('/v1') ? base : `${base}/v1`}/models`
  }
  if (connection.protocol === 'openai-compatible') {
    const suffix = resource === 'chat' ? '/chat/completions' : '/models'
    if (resource === 'chat' && base.endsWith('/chat/completions')) return base
    if (resource === 'models' && base.endsWith('/models')) return base
    return `${base}${suffix}`
  }
  throw new ProviderError(`Unsupported connection protocol: ${connection.protocol}`, { code: 'invalid-protocol' })
}

function headersFor(connection, apiKey) {
  if (connection.protocol === 'anthropic') {
    return {
      'content-type': 'application/json',
      'anthropic-version': '2023-06-01',
      ...(apiKey ? { 'x-api-key': apiKey } : {}),
    }
  }
  return {
    'content-type': 'application/json',
    accept: 'text/event-stream',
    ...(apiKey ? { authorization: `Bearer ${apiKey}` } : {}),
  }
}

function redact(value, secret) {
  let text = String(value ?? '')
  if (secret) text = text.split(secret).join('[redacted]')
  return text
}

function parseRetryAfter(value) {
  if (!value) return undefined
  const seconds = Number(value)
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(10000, Math.round(seconds * 1000))
  const date = Date.parse(value)
  if (Number.isFinite(date)) return Math.max(0, Math.min(10000, date - Date.now()))
  return undefined
}

async function responseError(response, secret) {
  let detail = ''
  try {
    const raw = await response.text()
    try {
      const parsed = JSON.parse(raw)
      detail = parsed?.error?.message || parsed?.message || raw
    } catch {
      detail = raw
    }
  } catch {
    detail = ''
  }
  detail = redact(detail, secret).replace(/\s+/g, ' ').trim().slice(0, 500)
  const status = response.status
  const retryable = status === 408 || status === 409 || status === 425 || status === 429 || status >= 500
  return new ProviderError(
    detail || `The provider returned HTTP ${status}.`,
    {
      code: `HTTP_${status}`,
      status,
      retryable,
      retryAfterMs: parseRetryAfter(response.headers.get('retry-after')),
    },
  )
}

async function fetchChecked(fetchImpl, url, init, secret) {
  let response
  try {
    response = await fetchImpl(url, init)
  } catch (error) {
    if (init.outerSignal?.aborted) throw abortError()
    if (error?.name === 'TimeoutError') {
      throw new ProviderError('The provider request timed out.', { code: 'timeout', retryable: true })
    }
    if (isAbortError(error)) throw abortError()
    throw new ProviderError(`Could not reach the provider: ${redact(error?.message || error, secret)}`, {
      code: 'network',
      retryable: true,
    })
  }
  if (!response.ok) throw await responseError(response, secret)
  return response
}

export async function* readSse(response) {
  if (!response.body) throw new ProviderError('The provider returned no response body.', { code: 'empty-response' })
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n')
      let boundary
      while ((boundary = buffer.indexOf('\n\n')) !== -1) {
        const block = buffer.slice(0, boundary)
        buffer = buffer.slice(boundary + 2)
        const data = block.split('\n')
          .filter(line => line.startsWith('data:'))
          .map(line => line.slice(5).trimStart())
          .join('\n')
        if (data) yield data
      }
    }
    buffer += decoder.decode().replace(/\r\n/g, '\n')
    if (buffer.trim()) {
      const data = buffer.split('\n')
        .filter(line => line.startsWith('data:'))
        .map(line => line.slice(5).trimStart())
        .join('\n')
      if (data) yield data
    }
  } finally {
    try { await reader.cancel() } catch {}
  }
}

function normalizeUsage(raw, protocol) {
  if (!raw || typeof raw !== 'object') return null
  if (protocol === 'anthropic') {
    const usage = {
      inputTokens: Number(raw.input_tokens ?? 0),
      outputTokens: Number(raw.output_tokens ?? 0),
    }
    if (Number.isFinite(raw.cache_read_input_tokens)) usage.cacheReadTokens = raw.cache_read_input_tokens
    if (Number.isFinite(raw.cache_creation_input_tokens)) usage.cacheWriteTokens = raw.cache_creation_input_tokens
    usage.totalTokens = usage.inputTokens + usage.outputTokens
    return usage
  }
  const input = Number(raw.prompt_tokens ?? raw.input_tokens ?? 0)
  const output = Number(raw.completion_tokens ?? raw.output_tokens ?? 0)
  const usage = { inputTokens: input, outputTokens: output, totalTokens: Number(raw.total_tokens ?? input + output) }
  const cached = raw.prompt_tokens_details?.cached_tokens ?? raw.prompt_cache_hit_tokens
  if (Number.isFinite(cached)) usage.cacheReadTokens = cached
  if (Number.isFinite(raw.completion_tokens_details?.reasoning_tokens)) {
    usage.reasoningTokens = raw.completion_tokens_details.reasoning_tokens
  }
  return usage
}

async function consumeOpenAiStream(response, onDelta) {
  let text = ''
  let usage = null
  let finishReason = null
  let sawDelta = false
  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    const payload = await response.json()
    if (payload?.error) throw new ProviderError(payload.error.message || 'The provider rejected the request.', { code: 'provider-error' })
    const choice = payload?.choices?.[0]
    const content = choice?.message?.content
    if (typeof content === 'string' && content) {
      text += content
      sawDelta = true
      await onDelta(content)
    }
    return { text, usage: normalizeUsage(payload?.usage, 'openai-compatible'), finishReason: choice?.finish_reason ?? 'stop' }
  }
  for await (const data of readSse(response)) {
    const trimmed = data.trim()
    if (!trimmed) continue
    if (trimmed === '[DONE]') break
    let payload
    try {
      payload = JSON.parse(trimmed)
    } catch {
      throw new ProviderError('The provider sent malformed streaming data.', { code: 'invalid-response' })
    }
    if (payload?.error) {
      throw new ProviderError(payload.error.message || 'The provider reported a streaming error.', {
        code: payload.error.code || 'provider-error',
        retryable: false,
      })
    }
    if (payload.usage) usage = normalizeUsage(payload.usage, 'openai-compatible')
    const choice = payload?.choices?.[0]
    const delta = choice?.delta
    if (typeof delta?.content === 'string' && delta.content.length > 0) {
      text += delta.content
      sawDelta = true
      await onDelta(delta.content)
    }
    if (typeof delta?.reasoning_content === 'string') {
      // Private reasoning is intentionally neither stored nor shown. It is
      // preserved by DSH's own Session log only when DSH drives the tool loop.
    }
    if (choice?.finish_reason) finishReason = choice.finish_reason
  }
  return { text, usage, finishReason: finishReason ?? 'stop', sawDelta }
}

async function consumeAnthropicStream(response, onDelta) {
  let text = ''
  const usage = { inputTokens: 0, outputTokens: 0 }
  let finishReason = null
  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    const payload = await response.json()
    if (payload?.type === 'error') throw new ProviderError(payload.error?.message || 'The provider rejected the request.', { code: 'provider-error' })
    for (const block of payload?.content ?? []) {
      if (block?.type === 'text' && typeof block.text === 'string') {
        text += block.text
        await onDelta(block.text)
      }
    }
    Object.assign(usage, normalizeUsage(payload?.usage, 'anthropic') || {})
    return { text, usage, finishReason: payload?.stop_reason ?? 'end_turn' }
  }
  for await (const data of readSse(response)) {
    let payload
    try {
      payload = JSON.parse(data)
    } catch {
      throw new ProviderError('The provider sent malformed streaming data.', { code: 'invalid-response' })
    }
    if (payload.type === 'error') {
      throw new ProviderError(payload.error?.message || 'The provider reported a streaming error.', { code: payload.error?.type || 'provider-error' })
    }
    if (payload.type === 'message_start') {
      const startUsage = normalizeUsage(payload.message?.usage, 'anthropic')
      if (startUsage) Object.assign(usage, startUsage)
    }
    if (payload.type === 'content_block_delta') {
      const delta = payload.delta
      if (delta?.type === 'text_delta' && typeof delta.text === 'string') {
        text += delta.text
        await onDelta(delta.text)
      }
      // thinking_delta is deliberately dropped from output and state.
    }
    if (payload.type === 'message_delta') {
      if (payload.delta?.stop_reason) finishReason = payload.delta.stop_reason
      if (payload.usage) {
        if (Number.isFinite(payload.usage.output_tokens)) usage.outputTokens = payload.usage.output_tokens
      }
    }
  }
  usage.totalTokens = (usage.inputTokens || 0) + (usage.outputTokens || 0)
  return { text, usage, finishReason: finishReason ?? 'end_turn' }
}

function openAiBody(options, includeStreamUsage) {
  return {
    model: options.model,
    messages: [
      { role: 'system', content: options.system },
      { role: 'user', content: options.user },
    ],
    temperature: options.temperature,
    max_tokens: options.maxOutputTokens,
    stream: true,
    ...(includeStreamUsage ? { stream_options: { include_usage: true } } : {}),
  }
}

function anthropicBody(options) {
  return {
    model: options.model,
    max_tokens: options.maxOutputTokens,
    temperature: options.temperature,
    system: options.system,
    messages: [{ role: 'user', content: options.user }],
    stream: true,
  }
}

async function openAiAttempt(args) {
  const { connection, apiKey, model, temperature, maxOutputTokens, signal, timeoutMs, fetchImpl, onDelta, includeStreamUsage } = args
  const response = await fetchChecked(fetchImpl, endpointFor(connection, 'chat'), {
    method: 'POST',
    headers: headersFor(connection, apiKey),
    body: JSON.stringify(openAiBody({ model, system: args.system, user: args.user, temperature, maxOutputTokens }, includeStreamUsage)),
    signal: timeoutSignal(signal, timeoutMs),
    outerSignal: signal,
  }, apiKey)
  return consumeOpenAiStream(response, onDelta)
}

async function anthropicAttempt(args) {
  const { connection, apiKey, model, temperature, maxOutputTokens, signal, timeoutMs, fetchImpl, onDelta } = args
  const response = await fetchChecked(fetchImpl, endpointFor(connection, 'messages'), {
    method: 'POST',
    headers: headersFor(connection, apiKey),
    body: JSON.stringify(anthropicBody({ model, system: args.system, user: args.user, temperature, maxOutputTokens })),
    signal: timeoutSignal(signal, timeoutMs),
    outerSignal: signal,
  }, apiKey)
  return consumeAnthropicStream(response, onDelta)
}

function shouldRetry(error) {
  return error instanceof ProviderError && error.retryable && !isAbortError(error)
}

/**
 * Stream one native HTTP connection. Retries occur only before any visible
 * delta was emitted, so output is never duplicated.
 */
export async function streamConnection(options) {
  const {
    connection, apiKey, model, system, user, temperature = 0.2, maxOutputTokens = 2000,
    signal, timeoutMs = 120000, maxRetries = 1, fetchImpl = fetch, onDelta = async () => {},
    retryBaseDelayMs = 300,
  } = options
  let attempts = 0
  let emitted = false
  let includeStreamUsage = true
  const trackedDelta = async delta => { emitted = true; await onDelta(delta) }
  while (true) {
    attempts++
    try {
      const attemptArgs = {
        connection, apiKey, model, system, user, temperature, maxOutputTokens, signal, timeoutMs,
        fetchImpl, onDelta: trackedDelta, includeStreamUsage,
      }
      const result = connection.protocol === 'anthropic'
        ? await anthropicAttempt(attemptArgs)
        : await openAiAttempt(attemptArgs)
      return { ...result, attempts }
    } catch (error) {
      if (isAbortError(error) || signal?.aborted) throw abortError()
      if (error?.name === 'TimeoutError') {
        error = new ProviderError('The provider request timed out.', { code: 'timeout', retryable: true })
      }
      if (!emitted && (error?.status === 400 || error?.status === 422) && /stream_options/i.test(error.message) && includeStreamUsage) {
        includeStreamUsage = false
        attempts--
        continue
      }
      if (!emitted && shouldRetry(error) && attempts <= maxRetries) {
        const backoff = error.retryAfterMs ?? Math.min(5000, retryBaseDelayMs * 2 ** (attempts - 1))
        await sleep(backoff, signal)
        continue
      }
      if (error instanceof ProviderError) error.attempts = attempts
      throw error
    }
  }
}

/** Probe a configured connection and return its model catalog. */
export async function testConnection(options) {
  const {
    connection, apiKey, signal, timeoutMs = 20000, fetchImpl = fetch,
  } = options
  const started = Date.now()
  try {
    const response = await fetchChecked(fetchImpl, endpointFor(connection, 'models'), {
      method: 'GET',
      headers: headersFor(connection, apiKey),
      signal: timeoutSignal(signal, timeoutMs),
      outerSignal: signal,
    }, apiKey)
    let payload
    try { payload = await response.json() } catch {
      throw new ProviderError('The endpoint answered, but its model catalog was not valid JSON.', { code: 'invalid-response' })
    }
    const entries = Array.isArray(payload) ? payload : payload?.data ?? payload?.models ?? []
    const models = []
    for (const entry of entries) {
      const id = typeof entry === 'string' ? entry : entry?.id ?? entry?.name ?? entry?.model
      if (typeof id === 'string' && id.trim() && !models.some(model => model.id === id.trim())) {
        models.push({ id: id.trim(), name: typeof entry?.display_name === 'string' ? entry.display_name : undefined })
      }
    }
    return { ok: true, latencyMs: Date.now() - started, models }
  } catch (error) {
    if (isAbortError(error) || signal?.aborted) throw abortError()
    return {
      ok: false,
      latencyMs: Date.now() - started,
      models: [],
      error: {
        code: error?.code || 'probe-failed',
        message: redact(error?.message || 'Connection test failed.', apiKey).slice(0, 500),
      },
    }
  }
}

function retryableDshFailure(failure) {
  const code = String(failure?.code || '')
  return code === 'RATE_LIMIT' || code === 'TIMEOUT' || code === 'OVERLOADED' ||
    code === 'SERVER' || code === 'NETWORK' || code === 'HTTP_429' || /^HTTP_5\d\d$/.test(code)
}

/**
 * Stream through DSH's provider-neutral llm service. This is the default agent
 * backend and inherits DSH's configured credentials, catalogs and adapters.
 */
export async function streamDshCompletion(options) {
  const {
    llm, provider, model, system, user, temperature = 0.2, maxOutputTokens = 2000,
    reasoningEffort, signal, timeoutMs = 120000, maxRetries = 1, onDelta = async () => {}, retryBaseDelayMs = 300,
  } = options
  if (!llm?.stream) throw new ProviderError('DSH model service is unavailable.', { code: 'no-service' })
  let attempts = 0
  let emitted = false
  const trackedDelta = async delta => { emitted = true; await onDelta(delta) }
  while (true) {
    attempts++
    let text = ''
    let usage = null
    let blockText = ''
    try {
      const requestSignal = timeoutSignal(signal, timeoutMs)
      for await (const chunk of llm.stream({
        provider,
        model,
        messages: [{ role: 'user', content: [{ type: 'text', text: user }] }],
        system,
        temperature,
        maxTokens: maxOutputTokens,
        ...(reasoningEffort ? { reasoningEffort } : {}),
        ...(requestSignal ? { signal: requestSignal } : {}),
      })) {
        if (chunk.type === 'text-delta') {
          if (typeof chunk.text === 'string' && chunk.text) {
            text += chunk.text
            await trackedDelta(chunk.text)
          }
        } else if (chunk.type === 'block-end') {
          if (chunk.block?.type === 'text' && typeof chunk.block.text === 'string') blockText += chunk.block.text
          // 'reasoning' blocks are deliberately not displayed or stored.
        } else if (chunk.type === 'usage') {
          usage = chunk.usage ?? usage
        } else if (chunk.type === 'finish') {
          const reason = chunk.reason
          if (reason?.kind === 'error') {
            const failure = reason.failure || {}
            const error = new ProviderError(failure.message || 'The model request failed.', {
              code: failure.code || 'provider-error',
              status: failure.status,
              retryable: retryableDshFailure(failure),
            })
            error.failure = failure
            throw error
          }
          if (reason?.kind === 'aborted') {
            if (signal?.aborted) throw abortError()
            throw new ProviderError('The model request was aborted.', { code: 'aborted' })
          }
          if (!text && blockText) {
            text = blockText
            await trackedDelta(blockText)
          }
          return { text, usage, finishReason: typeof reason?.kind === 'string' ? reason.kind : 'stop', attempts }
        }
      }
      if (!text && blockText) {
        text = blockText
        await trackedDelta(blockText)
      }
      return { text, usage, finishReason: 'stop', attempts }
    } catch (error) {
      if (isAbortError(error) || signal?.aborted) throw abortError()
      if (error?.name === 'TimeoutError') {
        error = new ProviderError('The model request timed out.', { code: 'timeout', retryable: true })
      }
      if (!emitted && error instanceof ProviderError && error.retryable && attempts <= maxRetries) {
        await sleep(Math.min(5000, retryBaseDelayMs * 2 ** (attempts - 1)), signal)
        continue
      }
      if (error instanceof ProviderError) error.attempts = attempts
      throw error
    }
  }
}

// ---------------------------------------------------------------------------
// Provider-native tool-calling sessions (Evolution 3.0)
//
// A session owns the provider transcript. The shared loop only sees visible
// text, tool calls and usage; reasoning/thinking blocks can remain in the
// session's in-memory transcript for protocol correctness and are never sent to
// the UI or written to state.
// ---------------------------------------------------------------------------

function newDshMessageId() {
  return `msg_${randomUUID()}`
}

function newToolCallId() {
  return `call_${randomUUID().replaceAll('-', '').slice(0, 20)}`
}

function openAiToolMessage(entry) {
  if (entry?.type === 'function' && entry.function) {
    return {
      id: entry.id || newToolCallId(),
      type: 'function',
      function: {
        name: entry.function.name || '',
        arguments: entry.function.arguments || '{}',
      },
    }
  }
  return {
    id: entry.id || newToolCallId(),
    type: 'function',
    function: { name: entry.name || '', arguments: entry.arguments || '{}' },
  }
}

function openAiAssistantMessage(text, reasoning, toolCalls) {
  const message = {
    role: 'assistant',
    content: toolCalls.length > 0 ? (text || null) : text,
  }
  if (reasoning) message.reasoning_content = reasoning
  if (toolCalls.length > 0) message.tool_calls = toolCalls.map(openAiToolMessage)
  return message
}

async function consumeOpenAiToolTurn(response, onDelta) {
  let text = ''
  let reasoning = ''
  let usage = null
  let finishReason = null
  const toolMap = new Map()
  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    const payload = await response.json()
    if (payload?.error) throw new ProviderError(payload.error.message || 'The provider rejected the request.', { code: 'provider-error' })
    const choice = payload?.choices?.[0]
    const message = choice?.message || {}
    if (typeof message.content === 'string') text = message.content
    if (typeof message.reasoning_content === 'string') reasoning = message.reasoning_content
    for (const [index, item] of (message.tool_calls || []).entries()) {
      toolMap.set(index, {
        id: item.id || newToolCallId(),
        name: item.function?.name || '',
        arguments: item.function?.arguments || '{}',
      })
    }
    if (text) await onDelta(text)
    usage = normalizeUsage(payload?.usage, 'openai-compatible')
    finishReason = choice?.finish_reason ?? (toolMap.size > 0 ? 'tool_calls' : 'stop')
    const toolCalls = [...toolMap.values()].map(entry => ({
      id: entry.id || newToolCallId(), name: entry.name || '', arguments: entry.arguments || '{}',
    }))
    return {
      text, usage, finishReason, toolCalls,
      assistantMessage: openAiAssistantMessage(text, reasoning, toolCalls),
    }
  }
  for await (const data of readSse(response)) {
    const trimmed = data.trim()
    if (!trimmed) continue
    if (trimmed === '[DONE]') break
    let payload
    try { payload = JSON.parse(trimmed) } catch {
      throw new ProviderError('The provider sent malformed streaming data.', { code: 'invalid-response' })
    }
    if (payload?.error) {
      throw new ProviderError(payload.error.message || 'The provider reported a streaming error.', {
        code: payload.error.code || 'provider-error',
        retryable: false,
      })
    }
    if (payload.usage) usage = normalizeUsage(payload.usage, 'openai-compatible')
    const choice = payload?.choices?.[0]
    const delta = choice?.delta
    if (typeof delta?.content === 'string' && delta.content.length > 0) {
      text += delta.content
      await onDelta(delta.content)
    }
    if (typeof delta?.reasoning_content === 'string') reasoning += delta.reasoning_content
    for (const [position, part] of (delta?.tool_calls || []).entries()) {
      const index = Number.isInteger(part.index) ? part.index : position
      if (!toolMap.has(index)) toolMap.set(index, { id: '', name: '', arguments: '' })
      const entry = toolMap.get(index)
      if (part.id) entry.id = part.id
      const namePart = part.function?.name
      if (typeof namePart === 'string' && namePart) {
        if (!entry.name) entry.name = namePart
        else if (namePart !== entry.name && !entry.name.endsWith(namePart)) entry.name += namePart
      }
      if (typeof part.function?.arguments === 'string') entry.arguments += part.function.arguments
    }
    if (choice?.finish_reason) finishReason = choice.finish_reason
  }
  for (const entry of toolMap.values()) {
    if (!entry.id) entry.id = newToolCallId()
    if (!entry.arguments) entry.arguments = '{}'
  }
  const toolCalls = [...toolMap.entries()].sort((a, b) => a[0] - b[0]).map(([, entry]) => ({
    id: entry.id || newToolCallId(), name: entry.name || '', arguments: entry.arguments || '{}',
  }))
  return {
    text, usage, finishReason: finishReason ?? (toolCalls.length > 0 ? 'tool_calls' : 'stop'), toolCalls,
    assistantMessage: openAiAssistantMessage(text, reasoning, toolCalls),
  }
}

/** OpenAI-compatible chat-completions session with native tool calls. */
export function createOpenAiToolSession(options) {
  const {
    connection, apiKey, model, system, user, tools = [], temperature = 0.2, maxOutputTokens = 2000,
    signal, timeoutMs = 120000, maxRetries = 1, fetchImpl = fetch, onDelta = async () => {},
    retryBaseDelayMs = 300,
  } = options
  const messages = []
  if (system) messages.push({ role: 'system', content: system })
  messages.push({ role: 'user', content: user })
  return {
    async next(toolResults, { disableTools = false } = {}) {
      if (Array.isArray(toolResults)) {
        for (const result of toolResults) {
          messages.push({ role: 'tool', tool_call_id: result.callId, content: String(result.content ?? '') })
        }
      }
      let attempts = 0
      let emitted = false
      let includeStreamUsage = true
      const trackedDelta = async delta => { emitted = true; await onDelta(delta) }
      const useTools = !disableTools && tools.length > 0
      while (true) {
        attempts++
        try {
          const body = {
            model, messages, temperature, max_tokens: maxOutputTokens, stream: true,
            ...(includeStreamUsage ? { stream_options: { include_usage: true } } : {}),
            ...(useTools ? {
              tools: tools.map(tool => ({
                type: 'function',
                function: { name: tool.name, description: tool.description, parameters: tool.parameters },
              })),
              tool_choice: 'auto',
            } : {}),
          }
          const response = await fetchChecked(fetchImpl, endpointFor(connection, 'chat'), {
            method: 'POST',
            headers: headersFor(connection, apiKey),
            body: JSON.stringify(body),
            signal: timeoutSignal(signal, timeoutMs),
            outerSignal: signal,
          }, apiKey)
          const turn = await consumeOpenAiToolTurn(response, trackedDelta)
          messages.push(turn.assistantMessage)
          return {
            text: turn.text, toolCalls: turn.toolCalls, usage: turn.usage,
            finishReason: turn.finishReason, attempts,
          }
        } catch (error) {
          if (isAbortError(error) || signal?.aborted) throw abortError()
          if (error?.name === 'TimeoutError') {
            error = new ProviderError('The provider request timed out.', { code: 'timeout', retryable: true })
          }
          if (!emitted && includeStreamUsage && (error?.status === 400 || error?.status === 422) && /stream_options/i.test(error.message)) {
            includeStreamUsage = false
            attempts--
            continue
          }
          if (!emitted && shouldRetry(error) && attempts <= maxRetries) {
            const backoff = error.retryAfterMs ?? Math.min(5000, retryBaseDelayMs * 2 ** (attempts - 1))
            await sleep(backoff, signal)
            continue
          }
          if (error instanceof ProviderError) error.attempts = attempts
          throw error
        }
      }
    },
  }
}

async function consumeAnthropicToolTurn(response, onDelta) {
  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    const payload = await response.json()
    if (payload?.type === 'error') throw new ProviderError(payload.error?.message || 'The provider rejected the request.', { code: 'provider-error' })
    const blocks = (payload?.content || []).map(block => structuredClone(block))
    let text = ''
    for (const block of blocks) {
      if (block?.type === 'text' && typeof block.text === 'string') {
        text += block.text
        if (block.text) await onDelta(block.text)
      }
    }
    const toolCalls = blocks.filter(block => block?.type === 'tool_use').map(block => ({
      id: block.id || newToolCallId(), name: block.name || '', arguments: JSON.stringify(block.input ?? {}),
    }))
    return {
      text, usage: normalizeUsage(payload?.usage, 'anthropic'),
      finishReason: payload?.stop_reason ?? (toolCalls.length > 0 ? 'tool_use' : 'end_turn'), toolCalls, blocks,
    }
  }
  let text = ''
  let finishReason = null
  const rawUsage = { input_tokens: 0, output_tokens: 0 }
  const blocks = []
  const partialTools = new Map()
  for await (const data of readSse(response)) {
    let payload
    try { payload = JSON.parse(data) } catch {
      throw new ProviderError('The provider sent malformed streaming data.', { code: 'invalid-response' })
    }
    if (payload.type === 'error') {
      throw new ProviderError(payload.error?.message || 'The provider reported a streaming error.', { code: payload.error?.type || 'provider-error' })
    }
    if (payload.type === 'message_start') {
      Object.assign(rawUsage, payload.message?.usage || {})
    }
    if (payload.type === 'content_block_start') {
      const index = Number(payload.index)
      const block = structuredClone(payload.content_block || {})
      blocks[index] = block
      if (block.type === 'tool_use') {
        if (!block.input || typeof block.input !== 'object') block.input = {}
        partialTools.set(index, '')
      }
    }
    if (payload.type === 'content_block_delta') {
      const index = Number(payload.index)
      const block = blocks[index]
      const delta = payload.delta || {}
      if (block && delta.type === 'text_delta' && typeof delta.text === 'string') {
        block.text = (block.text || '') + delta.text
        text += delta.text
        if (delta.text) await onDelta(delta.text)
      }
      if (block && delta.type === 'input_json_delta' && typeof delta.partial_json === 'string') {
        partialTools.set(index, (partialTools.get(index) || '') + delta.partial_json)
      }
      if (block && delta.type === 'thinking_delta' && typeof delta.thinking === 'string') {
        block.thinking = (block.thinking || '') + delta.thinking
      }
      if (block && delta.type === 'signature_delta' && typeof delta.signature === 'string') {
        block.signature = (block.signature || '') + delta.signature
      }
    }
    if (payload.type === 'content_block_stop') {
      const index = Number(payload.index)
      const block = blocks[index]
      if (block?.type === 'tool_use') {
        const json = partialTools.get(index) || ''
        if (json) {
          try {
            const parsed = JSON.parse(json)
            block.input = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
          } catch { block.input = {} }
        }
      }
    }
    if (payload.type === 'message_delta') {
      if (payload.delta?.stop_reason) finishReason = payload.delta.stop_reason
      if (payload.usage) Object.assign(rawUsage, payload.usage)
    }
  }
  const complete = blocks.filter(Boolean)
  const toolCalls = []
  for (let index = 0; index < blocks.length; index++) {
    const block = blocks[index]
    if (block?.type !== 'tool_use') continue
    const raw = partialTools.get(index)
    toolCalls.push({
      id: block.id || newToolCallId(), name: block.name || '',
      arguments: raw || JSON.stringify(block.input ?? {}),
    })
  }
  return {
    text, usage: normalizeUsage(rawUsage, 'anthropic'),
    finishReason: finishReason ?? (toolCalls.length > 0 ? 'tool_use' : 'end_turn'), toolCalls, blocks: complete,
  }
}

/** Anthropic Messages session preserving thinking/signature blocks privately. */
export function createAnthropicToolSession(options) {
  const {
    connection, apiKey, model, system, user, tools = [], temperature = 0.2, maxOutputTokens = 2000,
    signal, timeoutMs = 120000, maxRetries = 1, fetchImpl = fetch, onDelta = async () => {},
    retryBaseDelayMs = 300,
  } = options
  const messages = [{ role: 'user', content: [{ type: 'text', text: user }] }]
  return {
    async next(toolResults, { disableTools = false } = {}) {
      if (Array.isArray(toolResults) && toolResults.length > 0) {
        messages.push({
          role: 'user',
          content: toolResults.map(result => ({
            type: 'tool_result', tool_use_id: result.callId, content: String(result.content ?? ''),
            ...(result.isError ? { is_error: true } : {}),
          })),
        })
      }
      let attempts = 0
      let emitted = false
      const trackedDelta = async delta => { emitted = true; await onDelta(delta) }
      const useTools = !disableTools && tools.length > 0
      while (true) {
        attempts++
        try {
          const body = {
            model, max_tokens: maxOutputTokens, temperature, system, messages, stream: true,
            ...(useTools ? {
              tools: tools.map(tool => ({
                name: tool.name, description: tool.description, input_schema: tool.parameters,
              })),
            } : {}),
          }
          const response = await fetchChecked(fetchImpl, endpointFor(connection, 'messages'), {
            method: 'POST',
            headers: headersFor(connection, apiKey),
            body: JSON.stringify(body),
            signal: timeoutSignal(signal, timeoutMs),
            outerSignal: signal,
          }, apiKey)
          const turn = await consumeAnthropicToolTurn(response, trackedDelta)
          messages.push({ role: 'assistant', content: turn.blocks })
          return {
            text: turn.text, toolCalls: turn.toolCalls, usage: turn.usage,
            finishReason: turn.finishReason, attempts,
          }
        } catch (error) {
          if (isAbortError(error) || signal?.aborted) throw abortError()
          if (error?.name === 'TimeoutError') {
            error = new ProviderError('The provider request timed out.', { code: 'timeout', retryable: true })
          }
          if (!emitted && shouldRetry(error) && attempts <= maxRetries) {
            const backoff = error.retryAfterMs ?? Math.min(5000, retryBaseDelayMs * 2 ** (attempts - 1))
            await sleep(backoff, signal)
            continue
          }
          if (error instanceof ProviderError) error.attempts = attempts
          throw error
        }
      }
    },
  }
}

/**
 * DSH model-route session. DSH gives us provider-neutral Message/StreamChunk
 * shapes; this session builds the canonical messages and keeps provider
 * replayState and reasoning blocks only in memory for the next model call.
 */
export function createDshToolSession(options) {
  const {
    llm, provider, model, system, user, tools = [], temperature = 0.2, maxOutputTokens = 2000,
    reasoningEffort, signal, timeoutMs = 120000, maxRetries = 1, onDelta = async () => {},
    retryBaseDelayMs = 300,
  } = options
  if (!llm?.stream) throw new ProviderError('DSH model service is unavailable.', { code: 'no-service' })
  const messages = [{
    role: 'user', id: newDshMessageId(), source: { kind: 'user' }, content: [{ type: 'text', text: user }],
  }]
  return {
    async next(toolResults, { disableTools = false } = {}) {
      if (Array.isArray(toolResults)) {
        for (const result of toolResults) {
          messages.push({
            role: 'tool', id: newDshMessageId(), source: { kind: 'tool', callId: result.callId },
            toolCallId: result.callId, content: [{ type: 'text', text: String(result.content ?? '') }],
            isError: result.isError === true,
          })
        }
      }
      let attempts = 0
      let emitted = false
      const trackedDelta = async delta => { emitted = true; await onDelta(delta) }
      const useTools = !disableTools && tools.length > 0
      while (true) {
        attempts++
        let text = ''
        let usage = null
        let finishReason = 'stop'
        let replayState
        const blocks = new Map()
        try {
          const requestSignal = timeoutSignal(signal, timeoutMs)
          for await (const chunk of llm.stream({
            provider, model, messages, system, temperature, maxTokens: maxOutputTokens,
            ...(reasoningEffort ? { reasoningEffort } : {}),
            ...(useTools ? { tools } : {}),
            signal: requestSignal,
          })) {
            if (chunk.type === 'text-delta') {
              if (typeof chunk.text === 'string' && chunk.text) {
                text += chunk.text
                await trackedDelta(chunk.text)
              }
            } else if (chunk.type === 'block-end') {
              blocks.set(chunk.index, chunk.block)
            } else if (chunk.type === 'usage') {
              usage = chunk.usage ?? usage
            } else if (chunk.type === 'finish') {
              const reason = chunk.reason
              if (reason?.kind === 'error') {
                const failure = reason.failure || {}
                const error = new ProviderError(failure.message || 'The model request failed.', {
                  code: failure.code || 'provider-error',
                  status: failure.status,
                  retryable: retryableDshFailure(failure),
                })
                error.failure = failure
                throw error
              }
              if (reason?.kind === 'aborted') {
                if (signal?.aborted) throw abortError()
                throw new ProviderError('The model request was aborted.', { code: 'aborted' })
              }
              if (typeof reason?.kind === 'string') finishReason = reason.kind
              if (chunk.replayState !== undefined) replayState = chunk.replayState
            }
          }
          let content = [...blocks.entries()].sort((a, b) => a[0] - b[0]).map(([, block]) => block).filter(Boolean)
          if (content.length === 0 && text) content = [{ type: 'text', text }]
          const toolCalls = content.filter(block => block?.type === 'tool-call').map(block => ({
            id: block.id, name: block.name, arguments: block.arguments,
          }))
          messages.push({
            role: 'assistant', id: newDshMessageId(),
            source: {
              kind: 'model', provider, model,
              ...(replayState !== undefined ? { replayState } : {}),
            },
            content,
          })
          return { text, toolCalls, usage, finishReason, attempts }
        } catch (error) {
          if (isAbortError(error) || signal?.aborted) throw abortError()
          if (error?.name === 'TimeoutError') {
            error = new ProviderError('The model request timed out.', { code: 'timeout', retryable: true })
          }
          if (!emitted && error instanceof ProviderError && error.retryable && attempts <= maxRetries) {
            await sleep(Math.min(5000, retryBaseDelayMs * 2 ** (attempts - 1)), signal)
            continue
          }
          if (error instanceof ProviderError) error.attempts = attempts
          throw error
        }
      }
    },
  }
}
