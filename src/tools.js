import path from 'node:path'

export const TOOL_LIMITS = Object.freeze({
  maxRounds: 4,
  maxCalls: 24,
  maxResultChars: 12000,
  toolTimeoutMs: 20000,
  concurrency: 4,
})

export class ToolExecutionError extends Error {
  constructor(message, code = 'tool-error') {
    super(message)
    this.name = 'ToolExecutionError'
    this.code = code
  }
}

/** A small JSON-Schema validator for the intentionally restricted tool schemas. */
export function validateToolArguments(schema, value, location = '$') {
  const errors = []
  if (!schema || typeof schema !== 'object') return errors
  const types = Array.isArray(schema.type) ? schema.type : schema.type ? [schema.type] : []
  if (types.length > 0) {
    const actual = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value
    const matches = types.some(type => {
      if (type === 'integer') return Number.isInteger(value)
      if (type === 'number') return typeof value === 'number' && Number.isFinite(value)
      if (type === 'object') return actual === 'object' && value !== null && !Array.isArray(value)
      return actual === type
    })
    if (!matches) {
      errors.push(`${location} must be ${types.join(' or ')}`)
      return errors
    }
  }
  if (Array.isArray(schema.enum) && !schema.enum.includes(value)) {
    errors.push(`${location} must be one of: ${schema.enum.join(', ')}`)
  }
  if (typeof value === 'string') {
    if (Number.isInteger(schema.minLength) && value.length < schema.minLength) errors.push(`${location} is too short`)
    if (Number.isInteger(schema.maxLength) && value.length > schema.maxLength) errors.push(`${location} is too long`)
  }
  if (typeof value === 'number') {
    if (Number.isFinite(schema.minimum) && value < schema.minimum) errors.push(`${location} must be >= ${schema.minimum}`)
    if (Number.isFinite(schema.maximum) && value > schema.maximum) errors.push(`${location} must be <= ${schema.maximum}`)
  }
  if (Array.isArray(value)) {
    if (Number.isInteger(schema.minItems) && value.length < schema.minItems) errors.push(`${location} needs at least ${schema.minItems} items`)
    if (Number.isInteger(schema.maxItems) && value.length > schema.maxItems) errors.push(`${location} allows at most ${schema.maxItems} items`)
    if (schema.items) {
      value.forEach((item, index) => errors.push(...validateToolArguments(schema.items, item, `${location}[${index}]`)))
    }
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const required of schema.required || []) {
      if (!Object.hasOwn(value, required)) errors.push(`${location}.${required} is required`)
    }
    const properties = schema.properties || {}
    for (const [key, child] of Object.entries(value)) {
      if (Object.hasOwn(properties, key)) {
        errors.push(...validateToolArguments(properties[key], child, `${location}.${key}`))
      } else if (schema.additionalProperties === false) {
        errors.push(`${location}.${key} is not allowed`)
      }
    }
  }
  return errors
}

function normalizeToolPath(input) {
  if (typeof input !== 'string' || !input.trim()) throw new ToolExecutionError('A relative project path is required.')
  const cleaned = input.trim().replaceAll('\\', '/').replace(/^\.?\//, '')
  if (cleaned.includes('\0') || cleaned.startsWith('/') || /^[A-Za-z]:/.test(cleaned)) {
    throw new ToolExecutionError('Use a relative path inside the selected project.')
  }
  const normalized = path.posix.normalize(cleaned).replace(/\/+$/, '')
  if (!normalized || normalized === '.' || normalized === '..' || normalized.startsWith('../')) {
    throw new ToolExecutionError('The requested path is outside the selected project.')
  }
  return normalized
}

function clipped(value, max = 1200) {
  const text = String(value ?? '')
  return text.length <= max ? text : `${text.slice(0, max)}\n… [${text.length - max} characters omitted]`
}

function conciseSummary(text, max = 420) {
  const single = String(text ?? '').replace(/\s+/g, ' ').trim()
  return single.length <= max ? single : `${single.slice(0, max - 1)}…`
}

function result(content, summary, isError = false) {
  return { content: clipped(content, TOOL_LIMITS.maxResultChars), summary: conciseSummary(summary || content), isError }
}

/**
 * A project-scoped tool registry. These are Next's own tools, not DSH's global
 * tool registry: every invocation happens inside a task run and every edit is
 * still only a reviewable proposal.
 */
export function createProjectToolRegistry(options) {
  const {
    index, projectRoot, memories = [], allowProposals = false, proposeEdits = null,
    limits = TOOL_LIMITS,
  } = options
  if (!index) throw new ToolExecutionError('A project index is required before tools can run.')

  const definitions = [
    {
      name: 'list_files',
      description: 'List indexed text files in the selected project. Optional path filters to a directory. Use this before reading a file.',
      parameters: {
        type: 'object', additionalProperties: false,
        properties: {
          path: { type: 'string', description: 'Optional relative directory path.' },
          limit: { type: 'integer', minimum: 1, maximum: 100, description: 'Maximum files to return (default 40).' },
        },
      },
      handler: async args => {
        const prefix = args.path ? normalizeToolPath(args.path) : ''
        const limit = args.limit ?? 40
        const files = index.files.filter(file => !prefix || file.path === prefix || file.path.startsWith(`${prefix}/`))
        if (files.length === 0) return result('No indexed files matched that path.', 'No files matched.')
        const lines = files.slice(0, limit).map(file => `${file.path}\t${file.language}\t${file.size} bytes`)
        const more = files.length > limit ? `\n… ${files.length - limit} more files (raise limit or narrow the path).` : ''
        return result(
          `Indexed files under ${prefix || '.'} (${files.length} total):\n${lines.join('\n')}${more}`,
          `Listed ${Math.min(files.length, limit)} of ${files.length} indexed files.`,
        )
      },
    },
    {
      name: 'read_file',
      description: 'Read numbered lines from one indexed project text file. Use a narrow range for large files.',
      parameters: {
        type: 'object', additionalProperties: false, required: ['path'],
        properties: {
          path: { type: 'string', description: 'Project-relative file path.' },
          start_line: { type: 'integer', minimum: 1, description: 'First 1-based line (default 1).' },
          end_line: { type: 'integer', minimum: 1, description: 'Last 1-based line (inclusive).' },
        },
      },
      handler: async args => {
        const requested = normalizeToolPath(args.path)
        const file = index.files.find(item => item.path === requested)
        if (!file) throw new ToolExecutionError('File is not in the project index. Call list_files or search_project first.')
        const totalLines = file.lines.length
        const start = args.start_line ?? 1
        const end = Math.min(totalLines, args.end_line ?? Math.min(totalLines, start + 239))
        if (start > totalLines) throw new ToolExecutionError(`start_line ${start} is beyond the file's ${totalLines} lines.`)
        if (end < start) throw new ToolExecutionError('end_line must be greater than or equal to start_line.')
        const numbered = []
        let used = 0
        let lastLine = start - 1
        for (let lineNumber = start; lineNumber <= end; lineNumber++) {
          const line = `${lineNumber}: ${file.lines[lineNumber - 1]}`
          if (used + line.length > limits.maxResultChars) break
          numbered.push(line)
          used += line.length + 1
          lastLine = lineNumber
        }
        const more = lastLine < end ? `\n... range truncated at line ${lastLine}; request another range to continue.` : ''
        return result(
          `FILE ${file.path} (${file.language}), lines ${start}-${lastLine} of ${totalLines}\n${numbered.join('\n')}${more}`,
          `Read ${file.path} lines ${start}-${lastLine}.`,
        )
      },
    },
    {
      name: 'search_project',
      description: 'Search indexed file paths, extracted symbols and text. Returns matching lines with relevance scores.',
      parameters: {
        type: 'object', additionalProperties: false, required: ['query'],
        properties: {
          query: { type: 'string', minLength: 1, maxLength: 200 },
          limit: { type: 'integer', minimum: 1, maximum: 30 },
        },
      },
      handler: async args => {
        const hits = index.search(args.query, args.limit ?? 12)
        if (hits.length === 0) return result(`No indexed files matched "${args.query}".`, 'No search hits.')
        const blocks = hits.map(hit => `${hit.path} (${hit.language}, relevance ${hit.score})\n${hit.snippet}`)
        return result(blocks.join('\n\n'), `Found ${hits.length} matching file${hits.length === 1 ? '' : 's'} for "${args.query}".`)
      },
    },
    {
      name: 'get_project_memory',
      description: 'Read project-scoped memory entries saved by the user (decisions, conventions, constraints, known bugs, tasks, notes).',
      parameters: {
        type: 'object', additionalProperties: false,
        properties: {
          kind: { type: 'string', enum: ['decision', 'convention', 'constraint', 'bug', 'task', 'note'] },
        },
      },
      handler: async args => {
        const entries = memories.filter(entry => !args.kind || entry.kind === args.kind).slice(0, 24)
        if (entries.length === 0) return result(args.kind ? `No saved memory of kind ${args.kind}.` : 'No saved project memory.', 'No project memory.')
        const body = entries.map(entry => `[${entry.kind}] ${entry.title}\n${clipped(entry.content, 1200)}`).join('\n\n')
        return result(body, `Read ${entries.length} project memory entr${entries.length === 1 ? 'y' : 'ies'}.`)
      },
    },
  ]

  if (allowProposals && typeof proposeEdits === 'function') {
    definitions.push({
      name: 'propose_edits',
      description: 'Propose exact, reviewable search-and-replace edits to existing project files. This never writes files; the user must explicitly Apply the resulting proposal. Each search must match exactly once.',
      parameters: {
        type: 'object', additionalProperties: false, required: ['summary', 'files'],
        properties: {
          summary: { type: 'string', minLength: 1, maxLength: 600 },
          files: {
            type: 'array', minItems: 1, maxItems: 24,
            items: {
              type: 'object', additionalProperties: false, required: ['path', 'edits'],
              properties: {
                path: { type: 'string', minLength: 1, maxLength: 500 },
                edits: {
                  type: 'array', minItems: 1, maxItems: 40,
                  items: {
                    type: 'object', additionalProperties: false, required: ['search', 'replace'],
                    properties: {
                      search: { type: 'string', minLength: 1, maxLength: 16000 },
                      replace: { type: 'string', maxLength: 24000 },
                    },
                  },
                },
              },
            },
          },
        },
      },
      handler: async args => {
        const outcome = await proposeEdits(args)
        if (outcome.errors?.length) {
          return result(`Proposal was not accepted:\n${outcome.errors.join('\n')}`, 'Edit proposal failed validation.', true)
        }
        return result(
          `Proposal ${outcome.proposalId} accepted for review. No files were written. Files: ${outcome.files.join(', ')}`,
          `Proposed edits to ${outcome.files.length} file${outcome.files.length === 1 ? '' : 's'} (pending approval).`,
        )
      },
    })
  }

  const byName = new Map(definitions.map(definition => [definition.name, definition]))

  async function execute(name, rawArguments, context = {}) {
    const definition = byName.get(name)
    if (!definition) {
      return { ok: false, isError: true, error: `Unknown tool: ${name}`, content: `Unknown tool: ${name}` }
    }
    let args
    if (typeof rawArguments === 'string') {
      try { args = JSON.parse(rawArguments || '{}') } catch {
        return { ok: false, isError: true, error: `Arguments for ${name} are not valid JSON.`, content: 'Invalid JSON arguments. Send a valid JSON object.' }
      }
    } else {
      args = rawArguments ?? {}
    }
    const validation = validateToolArguments(definition.parameters, args)
    if (validation.length > 0) {
      return { ok: false, isError: true, error: validation.join('; '), content: `Invalid tool arguments: ${validation.join('; ')}` }
    }
    if (context.signal?.aborted) return { ok: false, isError: true, error: 'Cancelled', content: 'Tool execution was cancelled.' }
    const controller = new AbortController()
    let timedOut = false
    const timer = setTimeout(() => { timedOut = true; controller.abort() }, limits.toolTimeoutMs)
    const signal = context.signal ? AbortSignal.any([context.signal, controller.signal]) : controller.signal
    try {
      const output = await definition.handler(args, { signal })
      if (signal.aborted) {
        return { ok: false, isError: true, error: timedOut ? `Tool timed out after ${limits.toolTimeoutMs} ms.` : 'Cancelled', content: 'Tool execution was cancelled.' }
      }
      const normalized = typeof output === 'string' ? result(output, output) : output
      return { ok: !normalized.isError, ...normalized }
    } catch (error) {
      const message = error instanceof ToolExecutionError || error?.name === 'AbortError'
        ? error.message
        : `Tool ${name} failed: ${error?.message || error}`
      return { ok: false, isError: true, error: message, content: `Tool error: ${message}` }
    } finally {
      clearTimeout(timer)
    }
  }

  return {
    projectRoot,
    definitions,
    execute,
    list: () => [...byName.keys()],
  }
}

function mergeUsage(total, usage) {
  if (!usage) return
  for (const key of ['inputTokens', 'outputTokens', 'cacheReadTokens', 'cacheWriteTokens', 'reasoningTokens', 'totalTokens']) {
    if (Number.isFinite(usage[key])) total[key] = (total[key] || 0) + usage[key]
  }
}

function argumentsPreview(raw) {
  const text = String(raw ?? '')
  return text.length <= 2400 ? text : `${text.slice(0, 2400)}\n… [${text.length - 2400} characters omitted]`
}

async function executeCalls(calls, registry, options) {
  const { signal, onToolEvent, startSequence } = options
  let sequence = startSequence
  const records = calls.map(call => ({
    localId: `tool_${++sequence}`,
    callId: call.id,
    name: call.name,
    argumentsPreview: argumentsPreview(call.arguments),
    status: 'running',
    startedAt: new Date().toISOString(),
    endedAt: null,
    durationMs: null,
    resultSummary: '',
    error: null,
  }))
  for (const record of records) onToolEvent?.({ type: 'start', record })
  const limit = TOOL_LIMITS.concurrency
  const results = new Array(calls.length)
  let next = 0
  const worker = async () => {
    while (true) {
      const index = next++
      if (index >= calls.length) return
      const call = calls[index]
      const record = records[index]
      const started = Date.now()
      const outcome = await registry.execute(call.name, call.arguments, { signal })
      record.endedAt = new Date().toISOString()
      record.durationMs = Math.max(0, Date.now() - started)
      record.status = outcome.ok ? 'completed' : 'error'
      record.resultSummary = outcome.summary || (outcome.ok ? 'Completed.' : 'Failed.')
      record.error = outcome.ok ? null : (outcome.error || 'Tool execution failed.')
      onToolEvent?.({ type: 'finish', record })
      results[index] = {
        callId: call.id,
        content: outcome.content || outcome.error || 'No result.',
        isError: outcome.isError === true,
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, calls.length) }, () => worker()))
  return { results, sequence }
}

/**
 * Provider-neutral loop. Each session supplies next(toolResults, {disableTools})
 * and preserves its own provider transcript (including provider replay state).
 */
export async function runAgentToolLoop(options) {
  const {
    session, registry, signal, limits = TOOL_LIMITS, onToolEvent,
  } = options
  let pendingResults = null
  let toolRoundsUsed = 0
  let totalCalls = 0
  let modelCalls = 0
  let attempts = 0
  let toolSequence = 0
  let forceNoTools = false
  let limitReached = false
  let warning = ''
  let finishReason = 'stop'
  let text = ''
  const usage = {}
  while (true) {
    if (signal?.aborted) {
      const error = new Error('The request was cancelled')
      error.name = 'AbortError'
      throw error
    }
    const disableTools = forceNoTools || toolRoundsUsed >= limits.maxRounds
    const turn = await session.next(pendingResults, { disableTools })
    pendingResults = null
    modelCalls++
    attempts += turn.attempts || 1
    if (turn.finishReason) finishReason = turn.finishReason
    mergeUsage(usage, turn.usage)
    text += turn.text || ''
    if (!turn.toolCalls || turn.toolCalls.length === 0) {
      return { text, usage, attempts, modelCalls, toolRounds: toolRoundsUsed, toolCallCount: totalCalls, finishReason, limitReached, warning }
    }
    if (disableTools) {
      limitReached = true
      warning = `Tool round limit (${limits.maxRounds}) reached; the model's extra tool calls were not executed.`
      return { text, usage, attempts, modelCalls, toolRounds: toolRoundsUsed, toolCallCount: totalCalls, finishReason, limitReached, warning }
    }
    let calls = turn.toolCalls
    if (totalCalls + calls.length > limits.maxCalls) {
      limitReached = true
      warning = `Tool call budget (${limits.maxCalls}) reached; no further tool calls were executed.`
      pendingResults = calls.map(call => ({
        callId: call.id,
        content: `Tool call budget reached (${limits.maxCalls}); no further tools are available for this run. Provide a concise final answer from the evidence already gathered.`,
        isError: true,
      }))
      forceNoTools = true
      continue
    }
    const batch = await executeCalls(calls, registry, { signal, onToolEvent, startSequence: toolSequence })
    toolSequence = batch.sequence
    pendingResults = batch.results
    totalCalls += calls.length
    toolRoundsUsed++
    if (toolRoundsUsed >= limits.maxRounds) {
      forceNoTools = true
      limitReached = true
      warning = `Tool round limit (${limits.maxRounds}) reached; requested a final answer without tools.`
    }
  }
}
