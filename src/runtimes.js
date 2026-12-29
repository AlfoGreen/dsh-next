import { spawn as nodeSpawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { ProviderError } from './providers.js'
import { RUNTIME_ADAPTERS, nowIso } from './contracts.js'

const MAX_STDERR = 16000

function abortError(message = 'The external runtime was cancelled') {
  const error = new Error(message)
  error.name = 'AbortError'
  return error
}

function clip(value, max) {
  const text = String(value ?? '')
  return text.length <= max ? text : `${text.slice(0, max)}\n… [${text.length - max} characters omitted]`
}

function tail(value, max = MAX_STDERR) {
  const text = String(value ?? '')
  return text.length <= max ? text : `… ${text.slice(-max)}`
}

function summarizeCommand(args) {
  return args.map(value => /\s/.test(value) ? JSON.stringify(value) : value).join(' ')
}

function normalizeCodexUsage(raw) {
  if (!raw || typeof raw !== 'object') return null
  const totalInput = Number(raw.input_tokens ?? 0)
  const cached = Number(raw.cached_input_tokens ?? 0)
  const output = Number(raw.output_tokens ?? 0)
  const usage = {
    inputTokens: Math.max(0, totalInput - cached),
    outputTokens: output,
    cacheReadTokens: cached,
    totalTokens: totalInput + output,
  }
  if (Number.isFinite(raw.cache_write_input_tokens)) usage.cacheWriteTokens = raw.cache_write_input_tokens
  if (Number.isFinite(raw.reasoning_output_tokens)) usage.reasoningTokens = raw.reasoning_output_tokens
  return usage
}

function normalizeClaudeUsage(raw) {
  if (!raw || typeof raw !== 'object') return null
  const usage = {
    inputTokens: Number(raw.input_tokens ?? 0),
    outputTokens: Number(raw.output_tokens ?? 0),
  }
  if (Number.isFinite(raw.cache_read_input_tokens)) usage.cacheReadTokens = raw.cache_read_input_tokens
  if (Number.isFinite(raw.cache_creation_input_tokens)) usage.cacheWriteTokens = raw.cache_creation_input_tokens
  usage.totalTokens = usage.inputTokens + usage.outputTokens
  return usage
}

function errorText(error) {
  if (!error) return ''
  return String(error.message || error)
}

function pushRuntimeTool(state, item, name, argumentsPreview) {
  const id = item.id || `runtime_tool_${++state.toolSequence}`
  if (state.toolRecords.has(id)) return state.toolRecords.get(id)
  const record = {
    localId: `runtime_${state.runtimeId}_${id}`,
    callId: id,
    name,
    argumentsPreview: clip(argumentsPreview, 2400),
    status: 'running',
    startedAt: nowIso(),
    endedAt: null,
    durationMs: null,
    resultSummary: '',
    error: null,
    source: state.runtimeId,
  }
  state.toolRecords.set(id, record)
  state.toolCalls.push(record)
  return record
}

async function finishRuntimeTool(state, record, onToolEvent, { status, summary, error }) {
  if (!record || record.status !== 'running') return
  record.status = status
  record.endedAt = nowIso()
  record.durationMs = Math.max(0, Date.parse(record.endedAt) - Date.parse(record.startedAt))
  record.resultSummary = clip(summary || (status === 'error' ? (error || 'Runtime tool failed.') : 'Completed.'), 600)
  record.error = status === 'error' ? clip(error || 'Runtime tool failed.', 600) : null
  await onToolEvent({ type: 'finish', record })
}

function codexToolName(item) {
  if (item.type === 'command_execution') return 'codex.command_execution'
  if (item.type === 'mcp_tool_call') return 'codex.mcp_tool_call'
  if (item.type === 'web_search') return 'codex.web_search'
  if (item.type === 'file_change') return 'codex.file_change'
  return null
}

function codexToolArguments(item) {
  if (item.type === 'command_execution') return JSON.stringify({ command: item.command || '' })
  if (item.type === 'mcp_tool_call') return JSON.stringify(item.arguments ?? item.input ?? item.tool ?? {})
  if (item.type === 'web_search') return JSON.stringify({ query: item.query ?? '' })
  if (item.type === 'file_change') return JSON.stringify(item.changes ?? item.paths ?? item.path ?? {})
  return '{}'
}

function codexToolSummary(item) {
  if (item.type === 'command_execution') return item.aggregated_output || item.output || `exit code ${item.exit_code}`
  if (item.type === 'file_change') return JSON.stringify(item.changes ?? item.paths ?? item.path ?? item.status ?? '')
  if (item.type === 'web_search') return item.result ?? item.summary ?? item.status ?? ''
  return item.result ?? item.summary ?? item.message ?? item.status ?? ''
}

async function handleCodexEvent(state, payload, onDelta, onToolEvent) {
  if (!payload || typeof payload !== 'object') return
  if (payload.type === 'thread.started') {
    state.sessionId = payload.thread_id || state.sessionId
    return
  }
  if (payload.type === 'turn.completed') {
    state.finished = true
    state.usage = normalizeCodexUsage(payload.usage)
    return
  }
  if (payload.type === 'turn.failed') {
    state.error = payload.error?.message || payload.message || 'Codex reported a failed turn.'
    return
  }
  if (payload.type === 'error') {
    state.error = payload.message || payload.error?.message || 'Codex reported an error.'
    return
  }
  const item = payload.item
  if (!item || typeof item !== 'object') return
  const name = codexToolName(item)
  if (payload.type === 'item.started' && name) {
    const record = pushRuntimeTool(state, item, name, codexToolArguments(item))
    await onToolEvent({ type: 'start', record })
    return
  }
  if (payload.type === 'item.completed') {
    if (item.type === 'agent_message' && typeof item.text === 'string') {
      await appendVisibleText(state, item.text, onDelta)
      return
    }
    if (item.type === 'error') {
      state.error = item.message || 'Codex reported an error item.'
      return
    }
    if (!name) return
    const existed = Boolean(item.id && state.toolRecords.has(item.id))
    const record = pushRuntimeTool(state, item, name, codexToolArguments(item))
    if (!existed && record.status === 'running') await onToolEvent({ type: 'start', record })
    const failed = item.status === 'failed' || item.status === 'error' ||
      (Number.isFinite(item.exit_code) && item.exit_code !== 0) || Boolean(item.error)
    const summary = codexToolSummary(item)
    const error = failed
      ? item.error?.message || item.error || (Number.isFinite(item.exit_code) ? `Exit code ${item.exit_code}` : 'Runtime tool failed.')
      : null
    await finishRuntimeTool(state, record, onToolEvent, { status: failed ? 'error' : 'completed', summary, error })
  }
}

async function appendVisibleText(state, text, onDelta) {
  if (typeof text !== 'string' || !text) return
  const separator = state.text ? '\n\n' : ''
  state.text += separator + text
  await onDelta(separator + text)
}

function markClaudeToolFromBlock(state, block) {
  const record = pushRuntimeTool(state, { id: block.id }, `claude.${block.name || 'tool'}`, JSON.stringify(block.input ?? {}))
  return record
}

function claudeToolResultText(content) {
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content.map(part => typeof part === 'string' ? part : part?.type === 'text' ? part.text || '' : '').join('\n')
  }
  return content ? JSON.stringify(content) : ''
}

async function handleClaudeEvent(state, payload, onDelta, onToolEvent) {
  if (!payload || typeof payload !== 'object') return
  if (payload.session_id) state.sessionId = payload.session_id
  if (payload.type === 'system' && payload.subtype === 'init') return
  if (payload.type === 'assistant') {
    for (const block of payload.message?.content || []) {
      if (block?.type === 'text') await appendVisibleText(state, block.text, onDelta)
      if (block?.type === 'tool_use') {
        const existed = Boolean(block.id && state.toolRecords.has(block.id))
        const record = markClaudeToolFromBlock(state, block)
        if (!existed && record.status === 'running') await onToolEvent({ type: 'start', record })
      }
    }
    return
  }
  if (payload.type === 'user') {
    const content = payload.message?.content
    if (!Array.isArray(content)) return
    for (const block of content) {
      if (block?.type !== 'tool_result') continue
      const record = state.toolRecords.get(block.tool_use_id)
      if (!record) continue
      await finishRuntimeTool(state, record, onToolEvent, {
        status: block.is_error ? 'error' : 'completed',
        summary: claudeToolResultText(block.content),
        error: block.is_error ? claudeToolResultText(block.content) || 'Claude Code tool call failed.' : null,
      })
    }
    return
  }
  if (payload.type === 'result') {
    state.finished = true
    state.costUsd = Number.isFinite(payload.total_cost_usd) ? payload.total_cost_usd : null
    state.usage = normalizeClaudeUsage(payload.usage)
    if (payload.is_error || (payload.subtype && payload.subtype !== 'success')) {
      state.error = payload.result || payload.subtype || 'Claude Code reported an error.'
    }
    if (!state.text && typeof payload.result === 'string' && payload.result) await appendVisibleText(state, payload.result, onDelta)
  }
}

function defaultKillTree(child) {
  if (!child?.pid) {
    try { child?.kill?.() } catch {}
    return
  }
  if (process.platform !== 'win32') {
    try { child.kill('SIGTERM') } catch {}
    return
  }
  try {
    const killer = nodeSpawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' })
    killer.on('error', () => { try { child.kill() } catch {} })
  } catch {
    try { child.kill() } catch {}
  }
}

/**
 * Read newline-delimited JSON from a child process. stdout is the protocol;
 * stderr is retained only as a bounded diagnostic. No production code uses a
 * mock runtime: tests inject a spawn implementation explicitly.
 */
async function runJsonlProcess(options) {
  const {
    command, args, stdin, cwd, env, signal, timeoutMs, spawnImpl, killTree, onEvent, state,
  } = options
  if (signal?.aborted) throw abortError()
  let child
  try {
    child = spawnImpl(command, args, { cwd, env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] })
  } catch (error) {
    throw new ProviderError(`Could not start ${command}: ${errorText(error)}`, { code: 'runtime-spawn' })
  }
  let timedOut = false
  let aborted = false
  let spawnError = null
  let stderr = ''
  const closePromise = new Promise(resolve => {
    child.once('error', error => { spawnError = spawnError || error; resolve({ code: null, exitSignal: null }) })
    child.once('close', (code, exitSignal) => resolve({ code, exitSignal }))
  })
  const stderrPromise = (async () => {
    if (!child.stderr) return
    for await (const chunk of child.stderr) {
      if (stderr.length < MAX_STDERR) stderr += chunk.toString()
    }
  })()
  const stdoutPromise = (async () => {
    if (!child.stdout) return
    let buffer = ''
    const processBuffer = async final => {
      let boundary
      while ((boundary = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, boundary).replace(/\r$/, '').trim()
        buffer = buffer.slice(boundary + 1)
        if (!line) continue
        let payload
        try { payload = JSON.parse(line) } catch {
          state.diagnostics.push(clip(line, 800))
          continue
        }
        await onEvent(payload)
      }
      if (final && buffer.trim()) {
        const line = buffer.trim().replace(/\r$/, '')
        try { await onEvent(JSON.parse(line)) } catch { state.diagnostics.push(clip(line, 800)) }
      }
    }
    for await (const chunk of child.stdout) {
      buffer += chunk.toString()
      await processBuffer(false)
    }
    await processBuffer(true)
  })()
  const onAbort = () => {
    aborted = true
    try { killTree(child) } catch { try { child.kill() } catch {} }
  }
  signal?.addEventListener('abort', onAbort, { once: true })
  const timer = setTimeout(() => {
    timedOut = true
    try { killTree(child) } catch { try { child.kill() } catch {} }
  }, Math.max(2000, timeoutMs || 600000))
  let exit = { code: null, exitSignal: null }
  try {
    child.stdin?.on?.('error', () => {})
    if (child.stdin) child.stdin.end(stdin ?? '')
    try {
      await stdoutPromise
      await stderrPromise
      exit = await closePromise
    } catch (error) {
      spawnError = spawnError || error
      try { killTree(child) } catch {}
      await closePromise.catch(() => {})
    }
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
  if (aborted || signal?.aborted) throw abortError()
  if (timedOut) throw new ProviderError('The external runtime timed out and was stopped.', { code: 'runtime-timeout' })
  if (spawnError) {
    const code = spawnError.code || 'runtime-spawn'
    const message = code === 'ENOENT' ? `Executable not found: ${command}` : errorText(spawnError)
    throw new ProviderError(message, { code })
  }
  if (exit.code !== 0) {
    throw new ProviderError(
      `${command} exited with code ${exit.code ?? 'unknown'}${stderr ? `: ${clip(stderr.trim(), 600)}` : ''}`,
      { code: 'runtime-exit' },
    )
  }
  return { stderr: tail(stderr), exitCode: exit.code, exitSignal: exit.exitSignal }
}

function newCodexState(runtimeId) {
  return {
    runtimeId, sessionId: null, text: '', usage: null, toolCalls: [], toolRecords: new Map(),
    toolSequence: 0, finished: false, error: null, diagnostics: [], costUsd: null,
  }
}

function newClaudeState(runtimeId) {
  return {
    runtimeId, sessionId: null, text: '', usage: null, toolCalls: [], toolRecords: new Map(),
    toolSequence: 0, finished: false, error: null, diagnostics: [], costUsd: null,
  }
}

function finalizeToolRecords(state, onToolEvent) {
  const results = []
  for (const record of state.toolCalls) {
    if (record.status === 'running') {
      record.status = 'error'
      record.endedAt = nowIso()
      record.durationMs = Math.max(0, Date.parse(record.endedAt) - Date.parse(record.startedAt))
      record.error = 'The runtime ended before reporting completion.'
      record.resultSummary = record.error
    }
    results.push(record)
  }
  return results
}

/**
 * RuntimeManager discovers CLI executables through the same PATH the user's
 * shell uses (or a documented environment override) and keeps a short cache
 * for snapshots. Probe commands are --version and the CLI's own auth status.
 */
export class RuntimeManager {
  constructor(options = {}) {
    this.spawnImpl = options.spawnImpl || nodeSpawn
    this.env = options.env || process.env
    this.cacheTtlMs = options.cacheTtlMs ?? 60000
    this.killTree = options.killTree || (options.spawnImpl ? child => child.kill() : defaultKillTree)
    this._cache = null
    this._cacheAt = 0
    this._pending = null
  }

  _command(adapter) {
    return this.env[adapter.commandEnv] || adapter.command
  }

  _probeCommand(command, args, timeoutMs = 6000) {
    return new Promise(resolve => {
      let child
      try {
        child = this.spawnImpl(command, args, { env: this.env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
      } catch (error) {
        resolve({ ok: false, code: null, stdout: '', stderr: '', error })
        return
      }
      let stdout = ''
      let stderr = ''
      let settled = false
      const finish = value => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve(value)
      }
      child.once('error', error => finish({ ok: false, code: null, stdout, stderr, error }))
      child.stdout?.on?.('data', chunk => { if (stdout.length < 50000) stdout += chunk.toString() })
      child.stderr?.on?.('data', chunk => { if (stderr.length < 50000) stderr += chunk.toString() })
      child.once('close', code => finish({ ok: code === 0, code, stdout, stderr }))
      const timer = setTimeout(() => {
        try { this.killTree(child) } catch { try { child.kill() } catch {} }
        finish({ ok: false, code: null, stdout, stderr, timedOut: true })
      }, timeoutMs)
    })
  }

  async _probe(adapter) {
    const command = this._command(adapter)
    const checkedAt = nowIso()
    const versionResult = await this._probeCommand(command, ['--version'])
    if (!versionResult.ok) {
      const missing = versionResult.error?.code === 'ENOENT'
      return {
        id: adapter.id, name: adapter.name, transport: adapter.transport, permissionPolicy: adapter.permissionPolicy,
        description: adapter.description, command, available: false, authenticated: null,
        status: missing ? 'missing' : 'error', version: null, authDetail: '',
        error: missing ? `Executable not found on PATH: ${adapter.command}` : versionResult.timedOut ? 'Version check timed out.' : clip(versionResult.stderr || versionResult.error?.message || 'Version check failed.', 300),
        checkedAt,
      }
    }
    const version = (versionResult.stdout || versionResult.stderr).split(/\r?\n/).map(line => line.trim()).find(Boolean) || 'installed'
    let authenticated = null
    let authDetail = ''
    if (adapter.id === 'codex-cli') {
      const result = await this._probeCommand(command, ['login', 'status'])
      const text = `${result.stdout}\n${result.stderr}`.trim()
      authenticated = result.ok && /logged in|authenticated|api key/i.test(text)
      authDetail = text.split(/\r?\n/).map(line => line.trim()).find(Boolean) || (result.ok ? 'Signed in' : 'Not signed in')
    } else if (adapter.id === 'claude-code') {
      const result = await this._probeCommand(command, ['auth', 'status', '--json'])
      let parsed = null
      try {
        const start = result.stdout.indexOf('{')
        if (start >= 0) parsed = JSON.parse(result.stdout.slice(start))
      } catch {}
      if (parsed) {
        authenticated = parsed.loggedIn === true
        authDetail = authenticated ? `Signed in (${parsed.authMethod || 'Claude account'})` : 'Not signed in'
      } else {
        authDetail = result.ok ? 'Authentication status unavailable' : 'Authentication check failed'
      }
    }
    const status = authenticated === false ? 'unauthenticated' : authenticated === true ? 'ready' : 'unknown'
    return {
      id: adapter.id, name: adapter.name, transport: adapter.transport, permissionPolicy: adapter.permissionPolicy,
      description: adapter.description, command, available: true, authenticated,
      status, version, authDetail, error: null, checkedAt,
    }
  }

  async inventory(force = false) {
    const fresh = this._cache && Date.now() - this._cacheAt < this.cacheTtlMs
    if (!force && fresh) return structuredClone(this._cache)
    if (this._pending) return this._pending
    this._pending = (async () => {
      const entries = await Promise.all(RUNTIME_ADAPTERS.map(adapter => this._probe(adapter)))
      this._cache = entries
      this._cacheAt = Date.now()
      return structuredClone(entries)
    })()
    try { return await this._pending } finally { this._pending = null }
  }

  async probe(runtimeId) {
    const adapter = RUNTIME_ADAPTERS.find(item => item.id === runtimeId)
    if (!adapter) throw new ProviderError(`Unknown external runtime: ${runtimeId}`, { code: 'runtime-unknown' })
    return this._probe(adapter)
  }

  async run(options) {
    const {
      runtimeId, projectRoot, prompt, model, signal, timeoutMs = 600000, onDelta = async () => {},
      onToolEvent = async () => {},
    } = options
    const adapter = RUNTIME_ADAPTERS.find(item => item.id === runtimeId)
    if (!adapter) throw new ProviderError(`Unknown external runtime: ${runtimeId}`, { code: 'runtime-unknown' })
    const discovery = await this._probe(adapter)
    if (!discovery.available) {
      throw new ProviderError(discovery.error || `${adapter.name} is not installed or not on PATH.`, { code: 'runtime-unavailable' })
    }
    if (discovery.authenticated === false) {
      throw new ProviderError(`${adapter.name} is not authenticated on this machine. Sign in with the CLI, then test the agent again.`, { code: 'runtime-unauthenticated' })
    }
    const command = this._command(adapter)
    const state = adapter.id === 'codex-cli' ? newCodexState(adapter.id) : newClaudeState(adapter.id)
    const env = { ...this.env }
    if (adapter.id === 'codex-cli') {
      const args = [
        'exec', '--json', '--color', 'never', '--skip-git-repo-check',
        '--sandbox', 'read-only', '-C', projectRoot, '-',
      ]
      // approval_policy="never" lets read-only inspected commands run without a
      // human answer; the sandbox still denies every write.
      const argsWithConfig = [...args.slice(0, 2), '--config', 'approval_policy="never"', ...args.slice(2)]
      if (model) argsWithConfig.splice(argsWithConfig.indexOf('exec') + 1, 0, '--model', model)
      const result = await runJsonlProcess({
        command, args: argsWithConfig, stdin: prompt, cwd: projectRoot, env, signal, timeoutMs,
        spawnImpl: this.spawnImpl, killTree: this.killTree, state,
        onEvent: payload => handleCodexEvent(state, payload, onDelta, onToolEvent),
      })
      if (state.error) throw new ProviderError(state.error, { code: 'runtime-failed' })
      if (!state.finished) throw new ProviderError('Codex exited without reporting a completed turn.', { code: 'runtime-no-result' })
      const toolCalls = finalizeToolRecords(state, onToolEvent)
      return {
        text: state.text, usage: state.usage, attempts: 1, sessionId: state.sessionId,
        toolCalls, exitCode: result.exitCode, diagnostics: state.diagnostics,
        stderr: result.stderr, runtimeId: adapter.id,
      }
    }
    const args = ['-p', '--output-format', 'stream-json', '--verbose', '--permission-mode', 'plan', '--tools', 'Read,Glob,Grep', '--session-id', randomUUID()]
    if (model) args.push('--model', model)
    const result = await runJsonlProcess({
      command, args, stdin: prompt, cwd: projectRoot, env, signal, timeoutMs,
      spawnImpl: this.spawnImpl, killTree: this.killTree, state,
      onEvent: payload => handleClaudeEvent(state, payload, onDelta, onToolEvent),
    })
    if (state.error) throw new ProviderError(state.error, { code: 'runtime-failed' })
    if (!state.finished) throw new ProviderError('Claude Code exited without reporting a final result.', { code: 'runtime-no-result' })
    const toolCalls = finalizeToolRecords(state, onToolEvent)
    return {
      text: state.text, usage: state.usage, attempts: 1, sessionId: state.sessionId,
      costUsd: state.costUsd, toolCalls, exitCode: result.exitCode, diagnostics: state.diagnostics,
      stderr: result.stderr, runtimeId: adapter.id,
    }
  }
}

export function formatRuntimeCommand(runtimeId, command, args) {
  return `${runtimeId}: ${summarizeCommand([command, ...args])}`
}
