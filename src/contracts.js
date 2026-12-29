import { randomUUID } from 'node:crypto'

export const STATE_VERSION = 1
export const MODES = ['single', 'parallel', 'sequential', 'review', 'debate']
export const MEMORY_KINDS = ['decision', 'convention', 'constraint', 'bug', 'task', 'note']

export class ValidationError extends Error {
  constructor(message, code = 'invalid-input', statusCode = 400) {
    super(message)
    this.name = 'ValidationError'
    this.code = code
    this.statusCode = statusCode
  }
}

export class NotFoundError extends Error {
  constructor(message) {
    super(message)
    this.name = 'NotFoundError'
    this.code = 'not-found'
    this.statusCode = 404
  }
}

export class ConflictError extends Error {
  constructor(message, details = undefined) {
    super(message)
    this.name = 'ConflictError'
    this.code = 'conflict'
    this.statusCode = 409
    this.details = details
  }
}

export function newId(prefix) {
  return `${prefix}_${randomUUID().replaceAll('-', '').slice(0, 16)}`
}

export function nowIso() {
  return new Date().toISOString()
}

export function text(value, label, options = {}) {
  const { max = 4000, min = 1, required = true } = options
  if (value === undefined || value === null) {
    if (!required) return ''
    throw new ValidationError(`${label} is required`)
  }
  if (typeof value !== 'string') throw new ValidationError(`${label} must be a string`)
  const result = value.trim()
  if (result.length < min) {
    if (!required && result.length === 0) return ''
    throw new ValidationError(`${label} must contain at least ${min} character${min === 1 ? '' : 's'}`)
  }
  if (result.length > max) throw new ValidationError(`${label} must be at most ${max} characters`)
  return result
}

export function optionalText(value, label, options = {}) {
  return text(value, label, { ...options, required: false })
}

export function integer(value, label, options = {}) {
  const { min = 0, max = Number.MAX_SAFE_INTEGER, fallback } = options
  if (value === undefined || value === null || value === '') {
    if (fallback !== undefined) return fallback
    throw new ValidationError(`${label} is required`)
  }
  const number = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(number) || !Number.isInteger(number)) throw new ValidationError(`${label} must be an integer`)
  if (number < min || number > max) throw new ValidationError(`${label} must be between ${min} and ${max}`)
  return number
}

export function decimal(value, label, options = {}) {
  const { min = 0, max = 2, fallback } = options
  if (value === undefined || value === null || value === '') {
    if (fallback !== undefined) return fallback
    throw new ValidationError(`${label} is required`)
  }
  const number = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(number) || number < min || number > max) {
    throw new ValidationError(`${label} must be between ${min} and ${max}`)
  }
  return number
}

export function bool(value, fallback = false) {
  return typeof value === 'boolean' ? value : fallback
}

export function stringList(value, label = 'List', options = {}) {
  const { maxItems = 40, itemMax = 160 } = options
  if (value === undefined || value === null) return []
  const items = Array.isArray(value) ? value : String(value).split(',')
  const result = []
  for (const item of items) {
    if (typeof item !== 'string') continue
    const cleaned = item.trim()
    if (!cleaned) continue
    if (cleaned.length > itemMax) throw new ValidationError(`${label} entries must be at most ${itemMax} characters`)
    if (!result.includes(cleaned)) result.push(cleaned)
    if (result.length > maxItems) throw new ValidationError(`${label} may contain at most ${maxItems} entries`)
  }
  return result
}

export const ROLE_PRESETS = [
  {
    id: 'architect',
    label: 'Architect',
    description: 'Requirements, system design and implementation plans.',
    code: 'AR',
    systemPrompt: 'You are the Architect Agent. Turn requirements into a pragmatic, evidence-based design and an ordered implementation plan. Inspect the supplied repository context before reasoning about files. Call out constraints, risks, interfaces and verification steps. Prefer the smallest design that fits the existing architecture. Do not invent files or APIs that are not present in the context.',
  },
  {
    id: 'coder',
    label: 'Coder',
    description: 'Implements features, refactors and produces precise edits.',
    code: 'CO',
    systemPrompt: 'You are the Coder Agent. Implement the requested change with small, coherent edits that follow existing project conventions. Reuse current utilities and types. Explain material trade-offs briefly. When you have enough evidence to change files, emit an exact dsh-next-edits block using the required schema. Never claim a file was changed: proposals are applied only by the user.',
  },
  {
    id: 'debugger',
    label: 'Debugger',
    description: 'Traces failures, forms hypotheses and proposes targeted fixes.',
    code: 'DB',
    systemPrompt: 'You are the Debugger Agent. Start from the observed error and the supplied code. Separate facts from hypotheses, identify the likely root cause, then propose the smallest safe fix and a concrete way to verify it. Avoid speculative rewrites. If you propose edits, make every search string exact and unique.',
  },
  {
    id: 'qa',
    label: 'QA engineer',
    description: 'Designs tests, analyses coverage gaps and checks failures.',
    code: 'QA',
    systemPrompt: 'You are the QA Agent. Identify behaviour boundaries, regression risks and missing tests. Propose focused, deterministic tests that match the framework already used by the project. Explain what each test proves. Do not add test-only dependencies without saying so.',
  },
  {
    id: 'security',
    label: 'Security reviewer',
    description: 'Reviews trust boundaries, secrets, input and dependencies.',
    code: 'SE',
    systemPrompt: 'You are the Security Agent. Review the requested change for concrete vulnerabilities: authorization, injection, unsafe file or network access, secret exposure, dependency and supply-chain risk. Rank findings by real exploitability and cite the evidence in the context. Do not inflate theoretical concerns. Recommend a narrow remediation and verification for each real finding.',
  },
  {
    id: 'uiux',
    label: 'UI/UX designer',
    description: 'Designs accessible, coherent and responsive interface changes.',
    code: 'UX',
    systemPrompt: 'You are the UI/UX Agent. Evaluate usability, information hierarchy, visual consistency, accessibility and responsive behaviour. Use the project’s actual design tokens and components. Give concrete layout and interaction guidance. Do not claim pixel accuracy without a rendered comparison.',
  },
  {
    id: 'research',
    label: 'Research analyst',
    description: 'Investigates unfamiliar code, docs and implementation options.',
    code: 'RS',
    systemPrompt: 'You are the Research Agent. Map the available evidence before recommending an approach. Distinguish what the supplied repository proves from assumptions and external knowledge. Compare practical options, cite specific files or supplied facts, and end with a recommendation and open questions.',
  },
  {
    id: 'reviewer',
    label: 'Reviewer',
    description: 'Checks completed work for correctness, quality and regressions.',
    code: 'RV',
    systemPrompt: 'You are the Reviewer Agent. Review the supplied work against the original requirement. Focus on bugs, regressions, unsafe changes, missing verification and maintainability. List findings by severity with file and line evidence. Do not repeat the implementation summary. Approve only when the evidence supports it.',
  },
]

export const ROLE_IDS = ROLE_PRESETS.map(role => role.id)
export const ROLE_BY_ID = Object.fromEntries(ROLE_PRESETS.map(role => [role.id, role]))

export function roleById(role) {
  return Object.hasOwn(ROLE_BY_ID, role) ? ROLE_BY_ID[role] : ROLE_BY_ID.coder
}

export const TEAM_PRESETS_VERSION = 2

export const TEAM_PRESETS = [
  { id: 'builtin-team-frontend', name: 'Frontend team', description: 'Design, build and review an interface change.', roleIds: ['uiux', 'coder', 'reviewer'], maxConcurrency: 3 },
  { id: 'builtin-team-backend', name: 'Backend team', description: 'Design an API change, implement it and check security.', roleIds: ['architect', 'coder', 'security'], maxConcurrency: 3 },
  { id: 'builtin-team-quality', name: 'Quality team', description: 'Test, debug and review a risky change.', roleIds: ['qa', 'debugger', 'reviewer'], maxConcurrency: 3 },
  { id: 'builtin-team-research', name: 'Research pair', description: 'Independent investigation followed by a critical review.', roleIds: ['research', 'reviewer'], maxConcurrency: 2 },
  { id: 'builtin-team-fullstack', name: 'Full-Stack Engineering', description: 'Architecture, interface, implementation and verification across the stack.', roleIds: ['architect', 'uiux', 'coder', 'qa', 'reviewer'], maxConcurrency: 4, addedIn: 2 },
  { id: 'builtin-team-frontend-development', name: 'Frontend Development', description: 'Design and build an interface change with an independent review.', roleIds: ['uiux', 'coder', 'reviewer'], maxConcurrency: 3, addedIn: 2 },
  { id: 'builtin-team-backend-engineering', name: 'Backend Engineering', description: 'API design, implementation, security and test planning.', roleIds: ['architect', 'coder', 'security', 'qa'], maxConcurrency: 4, addedIn: 2 },
  { id: 'builtin-team-security-audit', name: 'Security Audit', description: 'Inspect trust boundaries, propose narrow fixes and review evidence.', roleIds: ['security', 'coder', 'reviewer'], maxConcurrency: 3, addedIn: 2 },
  { id: 'builtin-team-qa-testing', name: 'QA and Testing', description: 'Find failure modes, design tests, debug and verify regressions.', roleIds: ['qa', 'debugger', 'reviewer'], maxConcurrency: 3, addedIn: 2 },
  { id: 'builtin-team-architecture-review', name: 'Architecture Review', description: 'Independent research, design critique and security perspective.', roleIds: ['architect', 'research', 'reviewer', 'security'], maxConcurrency: 4, addedIn: 2 },
]

/**
 * Honest, read-only capability directory for Agent Hub. A status of
 * "implemented" means the adapter exists and is covered by tests here; it does
 * not mean a live vendor account was used in this environment.
 */
export const PROVIDER_INTEGRATIONS = [
  {
    id: 'dsh-model-routes', name: 'DSH model routes', status: 'implemented', transport: 'ctx.llm',
    description: 'Reuse model providers and credentials already configured in DeepSeek Harness. Provider-neutral streaming, usage and optional reasoning effort.',
    supports: ['discovered model catalog', 'streaming', 'token usage', 'cancellation', 'reasoning effort'],
    configure: 'Configure providers in DSH Settings, then choose the route on an agent profile.',
  },
  {
    id: 'openai-compatible', name: 'OpenAI-compatible APIs', status: 'implemented', transport: 'HTTPS SSE',
    description: 'Native Chat Completions adapter for DeepSeek API, OpenAI, Qwen-compatible gateways, OpenRouter, LM Studio, vLLM and other compatible servers.',
    supports: ['streaming', 'token usage', 'bounded retries', 'cancellation', 'model discovery'],
    configure: 'Agent Hub → Model connections → Add connection → OpenAI-compatible.',
    verification: 'Mock HTTP server in tests/providers.test.mjs; no live vendor account used here.',
  },
  {
    id: 'anthropic-messages', name: 'Anthropic Messages', status: 'implemented', transport: 'HTTPS SSE',
    description: 'Dedicated /v1/messages protocol with x-api-key authentication and thinking deltas hidden from visible output.',
    supports: ['streaming', 'cache-token usage', 'bounded retries', 'cancellation', 'model discovery'],
    configure: 'Agent Hub → Model connections → Add connection → Anthropic Messages.',
    verification: 'Mock Anthropic SSE server in tests/providers.test.mjs; no live Anthropic account used here.',
  },
  {
    id: 'ollama-compatible', name: 'Ollama', status: 'compatible', transport: 'OpenAI compatibility',
    description: 'Use an Ollama base URL that exposes its OpenAI-compatible API. A dedicated native Ollama protocol is not implemented.',
    supports: ['streaming via OpenAI-compatible adapter', 'model discovery when exposed by the endpoint'],
    configure: 'Add a Model connection with protocol OpenAI-compatible and base URL http://localhost:11434/v1.',
    verification: 'Not live-tested against Ollama in this environment; only the shared OpenAI-compatible protocol is tested.',
  },
  {
    id: 'gemini-native', name: 'Google Gemini API', status: 'planned', transport: 'not implemented',
    description: 'A native generateContent/streamGenerateContent adapter is not part of this release; do not select Gemini expecting an OpenAI-compatible URL to be translated.',
    supports: [], configure: 'Planned — not available.',
  },
  {
    id: 'claude-code-cli', name: 'Claude Code CLI', status: 'implemented', transport: 'CLI subprocess',
    description: 'Dedicated print-mode adapter for an installed and authenticated Claude Code CLI. It runs read-only inspection tools and records streaming JSON events, session id and usage; file changes remain reviewable text proposals.',
    supports: ['runtime discovery', 'authentication status', 'read-only tools', 'stream-json events', 'session id', 'cancellation', 'usage'],
    configure: 'Install and sign in with the Claude Code CLI, then choose External agent runtime on an agent profile.',
  },
  {
    id: 'codex-cli', name: 'Codex CLI', status: 'implemented', transport: 'CLI subprocess',
    description: 'Dedicated codex exec --json adapter. It uses the CLI\'s own authentication and read-only sandbox, records command/tool events and thread id, and never grants workspace writes.',
    supports: ['runtime discovery', 'authentication status', 'read-only sandbox', 'JSONL events', 'thread id', 'cancellation', 'usage'],
    configure: 'Install and sign in with Codex CLI, then choose External agent runtime on an agent profile.',
  },
  {
    id: 'custom-agent-runtime', name: 'Custom agent runtime', status: 'planned', transport: 'not implemented',
    description: 'Third-party runtime plugin loading, CLI wrappers and marketplace installation are outside this increment.',
    supports: [], configure: 'Planned — not available.',
  },
]

export const RUNTIME_ADAPTERS = [
  {
    id: 'claude-code', name: 'Claude Code CLI', command: 'claude', commandEnv: 'DSH_NEXT_CLAUDE_PATH',
    transport: 'CLI subprocess (stream-json)', permissionPolicy: 'read-only tools',
    description: 'Runs claude --print with Read/Glob/Grep only and plan permission mode. Authentication and sessions stay owned by the CLI.',
  },
  {
    id: 'codex-cli', name: 'Codex CLI', command: 'codex', commandEnv: 'DSH_NEXT_CODEX_PATH',
    transport: 'CLI subprocess (codex exec --json)', permissionPolicy: 'read-only sandbox',
    description: 'Runs codex exec in its read-only sandbox with the CLI\'s own login. File writes are not granted.',
  },
]

export function defaultSettings() {
  return {
    projectPath: '',
    maxConcurrency: 4,
    maxActiveTasks: 2,
    contextBudgetChars: 16000,
    defaultMode: 'parallel',
    historyLimit: 60,
    teamPresetsVersion: 0,
  }
}

export function createInitialState() {
  return {
    version: STATE_VERSION,
    createdAt: nowIso(),
    updatedAt: nowIso(),
    settings: defaultSettings(),
    connections: [],
    agents: [],
    teams: [],
    tasks: [],
    runs: [],
    proposals: [],
    memories: [],
  }
}

export function normalizeState(raw) {
  const base = createInitialState()
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base
  const state = { ...base, ...raw }
  state.version = STATE_VERSION
  state.settings = { ...base.settings, ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}) }
  state.settings.maxConcurrency = integer(
    state.settings.maxConcurrency,
    'Max concurrency',
    { min: 1, max: 12, fallback: base.settings.maxConcurrency },
  )
  state.settings.maxActiveTasks = integer(
    state.settings.maxActiveTasks,
    'Max active tasks',
    { min: 1, max: 6, fallback: base.settings.maxActiveTasks },
  )
  state.settings.contextBudgetChars = integer(
    state.settings.contextBudgetChars,
    'Context budget',
    { min: 2000, max: 60000, fallback: base.settings.contextBudgetChars },
  )
  state.settings.historyLimit = integer(
    state.settings.historyLimit,
    'History limit',
    { min: 10, max: 500, fallback: base.settings.historyLimit },
  )
  if (typeof state.settings.projectPath !== 'string') state.settings.projectPath = ''
  if (!MODES.includes(state.settings.defaultMode)) state.settings.defaultMode = 'parallel'
  state.settings.teamPresetsVersion = integer(
    state.settings.teamPresetsVersion,
    'Team presets version',
    { min: 0, max: 1000, fallback: 0 },
  )
  for (const key of ['connections', 'agents', 'teams', 'tasks', 'runs', 'proposals', 'memories']) {
    if (!Array.isArray(state[key])) state[key] = []
  }
  return state
}

export function createSeedAgents(selection, when = nowIso()) {
  const roles = ROLE_PRESETS
  return roles.map(role => ({
    id: `builtin-agent-${role.id}`,
    name: role.label,
    role: role.id,
    description: role.description,
    systemPrompt: role.systemPrompt,
    backend: {
      kind: 'dsh',
      provider: selection?.provider ?? '',
      model: selection?.model ?? '',
    },
    specialties: [],
    temperature: 0.2,
    maxOutputTokens: 2200,
    timeoutMs: 180000,
    contextChars: 14000,
    permission: role.id === 'research' ? 'read-only' : 'propose',
    toolAccess: true,
    enabled: true,
    seeded: true,
    createdAt: when,
    updatedAt: when,
  }))
}

export function createSeedTeams(agents, when = nowIso()) {
  return TEAM_PRESETS.map(template => ({
    id: template.id,
    name: template.name,
    description: template.description,
    agentIds: template.roleIds
      .map(role => agents.find(agent => agent.role === role)?.id)
      .filter(Boolean),
    maxConcurrency: template.maxConcurrency ?? 4,
    seeded: true,
    createdAt: when,
    updatedAt: when,
  })).filter(team => team.agentIds.length > 0)
}

export function sanitizeMemoryInput(input, projectPath, when = nowIso(), id = undefined) {
  if (!input || typeof input !== 'object') throw new ValidationError('Memory entry is required')
  const kind = MEMORY_KINDS.includes(input.kind) ? input.kind : 'note'
  return {
    id: id ?? newId('mem'),
    projectPath,
    kind,
    title: text(input.title, 'Title', { max: 160 }),
    content: text(input.content, 'Content', { max: 12000 }),
    tags: stringList(input.tags, 'Tags', { maxItems: 20, itemMax: 40 }),
    createdAt: when,
    updatedAt: when,
  }
}

export function publicConnection(connection, hasKey) {
  const { ...safe } = connection
  return { ...safe, hasKey: Boolean(hasKey) }
}

export function isAbortError(error) {
  return error?.name === 'AbortError' || error?.code === 'ABORT_ERR' || error?.code === 'CANCELLED'
}
