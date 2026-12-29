import fs from 'node:fs/promises'
import path from 'node:path'
import {
  ConflictError, MODES, NotFoundError, PROVIDER_INTEGRATIONS, RUNTIME_ADAPTERS, ROLE_BY_ID, ROLE_PRESETS,
  TEAM_PRESETS, TEAM_PRESETS_VERSION, ValidationError,
  bool, createSeedAgents, createSeedTeams, decimal, integer, newId, nowIso,
  optionalText, roleById, sanitizeMemoryInput, stringList, text,
} from './contracts.js'
import {
  ProjectIndexRegistry, assertProjectDirectory,
} from './project.js'
import {
  normalizeBaseURL, testConnection as testHttpConnection,
} from './providers.js'
import {
  applyProposal as applyProposalToDisk,
} from './patches.js'
import { TaskOrchestrator } from './orchestrator.js'

export const CONNECTION_SECRET_SCOPE = 'dsh-next'

export function connectionCredentialKey(connectionId) {
  return `${CONNECTION_SECRET_SCOPE}/${connectionId.replaceAll('_', '-')}`
}

function safeSelectionForProvider(selection, providers) {
  if (!selection?.provider || !selection?.model) return null
  const provider = providers.find(item => item.id === selection.provider)
  if (!provider) return null
  if (provider.models?.length && !provider.models.some(model => model.id === selection.model)) return null
  return { provider: selection.provider, model: selection.model }
}

function fallbackSelection(providers) {
  for (const provider of providers) {
    if (provider.models?.length) return { provider: provider.id, model: provider.models[0].id }
  }
  return null
}

function modelIdList(value) {
  if (!Array.isArray(value)) return []
  const output = []
  for (const item of value) {
    const id = typeof item === 'string' ? item : item?.id
    if (typeof id === 'string' && id.trim() && !output.includes(id.trim())) output.push(id.trim())
  }
  return output
}

function normalizeProjectRelativeFile(value) {
  if (!value) return ''
  return String(value).trim().replaceAll('\\', '/').replace(/^\.?\//, '').slice(0, 500)
}

function taskView(task) {
  return { ...task }
}

function summarizeError(error) {
  return String(error?.message || error || 'Unknown error').slice(0, 1200)
}

export function computeAnalytics(state) {
  const runs = state.runs
  const terminalTasks = state.tasks.filter(task => ['completed', 'partial', 'failed', 'cancelled', 'interrupted'].includes(task.status))
  const completedTasks = terminalTasks.filter(task => task.status === 'completed')
  const completedRuns = runs.filter(run => run.status === 'completed')
  const failedRuns = runs.filter(run => run.status === 'error')
  const finishedRuns = runs.filter(run => Number.isFinite(run.durationMs))
  const finishedTaskRuns = completedRuns.filter(run => Number.isFinite(run.durationMs))
  const totalInputTokens = runs.reduce((sum, run) => sum + (Number(run.inputTokens) || 0), 0)
  const totalOutputTokens = runs.reduce((sum, run) => sum + (Number(run.outputTokens) || 0), 0)
  const totalCacheReadTokens = runs.reduce((sum, run) => sum + (Number(run.cacheReadTokens) || 0), 0)
  const retryCount = runs.reduce((sum, run) => sum + Math.max(0, (Number(run.attempts) || 1) - 1), 0)
  const costRuns = runs.filter(run => Number.isFinite(run.costUsd))
  const proposalStatuses = { pending: 0, applied: 0, rejected: 0, conflict: 0, invalid: 0 }
  for (const proposal of state.proposals) {
    if (Object.hasOwn(proposalStatuses, proposal.status)) proposalStatuses[proposal.status]++
  }
  const decidedProposals = proposalStatuses.applied + proposalStatuses.rejected
  const taskSuccessRate = terminalTasks.length ? completedTasks.length / terminalTasks.length : null
  const runSuccessRate = completedRuns.length + failedRuns.length
    ? completedRuns.length / (completedRuns.length + failedRuns.length)
    : null
  const perAgent = new Map()
  const perProvider = new Map()
  const perMode = new Map()
  for (const run of runs) {
    const agent = perAgent.get(run.agentId) ?? {
      agentId: run.agentId, agentName: run.agentName, role: run.role, runs: 0, completed: 0, failed: 0,
      totalDurationMs: 0, durationSamples: 0, inputTokens: 0, outputTokens: 0, retries: 0, estimatedCostUsd: 0, costSamples: 0,
    }
    agent.agentName = run.agentName || agent.agentName
    agent.role = run.role || agent.role
    agent.runs++
    if (run.status === 'completed') agent.completed++
    if (run.status === 'error') agent.failed++
    if (Number.isFinite(run.durationMs)) { agent.totalDurationMs += run.durationMs; agent.durationSamples++ }
    agent.inputTokens += Number(run.inputTokens) || 0
    agent.outputTokens += Number(run.outputTokens) || 0
    agent.retries += Math.max(0, (Number(run.attempts) || 1) - 1)
    if (Number.isFinite(run.costUsd)) { agent.estimatedCostUsd += run.costUsd; agent.costSamples++ }
    perAgent.set(run.agentId, agent)

    const providerKey = `${run.providerKind || 'unknown'}::${run.providerLabel || ''}::${run.model || ''}`
    const provider = perProvider.get(providerKey) ?? {
      key: providerKey, providerKind: run.providerKind || 'unknown', providerLabel: run.providerLabel || 'Unknown',
      model: run.model || '', runs: 0, completed: 0, failed: 0, totalDurationMs: 0, durationSamples: 0,
      inputTokens: 0, outputTokens: 0, retries: 0, estimatedCostUsd: 0, costSamples: 0,
    }
    provider.runs++
    if (run.status === 'completed') provider.completed++
    if (run.status === 'error') provider.failed++
    if (Number.isFinite(run.durationMs)) { provider.totalDurationMs += run.durationMs; provider.durationSamples++ }
    provider.inputTokens += Number(run.inputTokens) || 0
    provider.outputTokens += Number(run.outputTokens) || 0
    provider.retries += Math.max(0, (Number(run.attempts) || 1) - 1)
    if (Number.isFinite(run.costUsd)) { provider.estimatedCostUsd += run.costUsd; provider.costSamples++ }
    perProvider.set(providerKey, provider)
  }
  for (const task of terminalTasks) {
    const mode = perMode.get(task.mode) ?? { mode: task.mode, tasks: 0, completed: 0, failed: 0, totalDurationMs: 0, durationSamples: 0 }
    mode.tasks++
    if (task.status === 'completed') mode.completed++
    if (task.status === 'failed') mode.failed++
    if (task.startedAt && task.endedAt) {
      const duration = Date.parse(task.endedAt) - Date.parse(task.startedAt)
      if (Number.isFinite(duration) && duration >= 0) { mode.totalDurationMs += duration; mode.durationSamples++ }
    }
    perMode.set(task.mode, mode)
  }
  const agents = [...perAgent.values()].map(agent => ({
    ...agent,
    successRate: agent.completed + agent.failed ? agent.completed / (agent.completed + agent.failed) : null,
    avgDurationMs: agent.durationSamples ? Math.round(agent.totalDurationMs / agent.durationSamples) : null,
    estimatedCostUsd: agent.costSamples ? agent.estimatedCostUsd : null,
  })).sort((a, b) => b.runs - a.runs || String(a.agentName).localeCompare(String(b.agentName)))
  const providers = [...perProvider.values()].map(provider => ({
    ...provider,
    successRate: provider.completed + provider.failed ? provider.completed / (provider.completed + provider.failed) : null,
    avgLatencyMs: provider.durationSamples ? Math.round(provider.totalDurationMs / provider.durationSamples) : null,
    estimatedCostUsd: provider.costSamples ? provider.estimatedCostUsd : null,
  })).sort((a, b) => b.runs - a.runs)
  const modes = [...perMode.values()].map(mode => ({
    ...mode,
    avgTaskDurationMs: mode.durationSamples ? Math.round(mode.totalDurationMs / mode.durationSamples) : null,
  })).sort((a, b) => b.tasks - a.tasks)
  const days = []
  const dayMap = new Map()
  const now = Date.now()
  for (let offset = 6; offset >= 0; offset--) {
    const date = new Date(now - offset * 86400000).toISOString().slice(0, 10)
    const entry = { date, tasks: 0, runs: 0, completedRuns: 0, failedRuns: 0, tokens: 0 }
    dayMap.set(date, entry)
    days.push(entry)
  }
  for (const task of state.tasks) {
    const day = String(task.createdAt || '').slice(0, 10)
    if (dayMap.has(day)) dayMap.get(day).tasks++
  }
  for (const run of runs) {
    const day = String(run.startedAt || '').slice(0, 10)
    const entry = dayMap.get(day)
    if (!entry) continue
    entry.runs++
    if (run.status === 'completed') entry.completedRuns++
    if (run.status === 'error') entry.failedRuns++
    entry.tokens += (Number(run.inputTokens) || 0) + (Number(run.outputTokens) || 0)
  }
  const recentFailures = failedRuns
    .slice()
    .sort((a, b) => String(b.endedAt || b.startedAt).localeCompare(String(a.endedAt || a.startedAt)))
    .slice(0, 8)
    .map(run => ({
      id: run.id, taskId: run.taskId, agentName: run.agentName, phase: run.phase, model: run.model,
      providerLabel: run.providerLabel, error: run.error, endedAt: run.endedAt, attempts: run.attempts,
    }))
  const suggestions = []
  if (failedRuns.length > 0 && (runSuccessRate === null || runSuccessRate < 0.85)) {
    suggestions.push('A meaningful share of agent runs failed. Inspect the failure list and run a connectivity check on the affected provider before retrying.')
  }
  if (retryCount > 0) {
    suggestions.push(`${retryCount} retries were recorded. If they cluster on one provider or model, test that route and consider a different model or a longer timeout in its agent profile.`)
  }
  if (totalInputTokens > 0) {
    suggestions.push('Compare input-token use per mode. Parallel and debate runs deliberately make independent requests, so their higher consumption is expected rather than an error.')
  }
  if (costRuns.length === 0 && runs.length > 0) {
    suggestions.push('No cost estimates are shown because neither DSH nor the connected endpoints reported pricing. Enter optional per-million prices on a custom connection to estimate its runs.')
  }
  if (suggestions.length === 0) suggestions.push('There is not enough run history for a performance recommendation yet. Complete a few tasks, then review success rate, latency and token distribution here.')
  return {
    generatedAt: nowIso(),
    tasks: {
      total: state.tasks.length, terminal: terminalTasks.length, completed: completedTasks.length,
      partial: terminalTasks.filter(task => task.status === 'partial').length,
      failed: terminalTasks.filter(task => task.status === 'failed').length,
      cancelled: terminalTasks.filter(task => task.status === 'cancelled').length,
      successRate: taskSuccessRate,
    },
    runs: {
      total: runs.length, completed: completedRuns.length, failed: failedRuns.length,
      cancelled: runs.filter(run => run.status === 'cancelled').length,
      successRate: runSuccessRate,
      avgDurationMs: finishedTaskRuns.length
        ? Math.round(finishedTaskRuns.reduce((sum, run) => sum + run.durationMs, 0) / finishedTaskRuns.length)
        : null,
      p95DurationMs: finishedRuns.length
        ? [...finishedRuns].map(run => run.durationMs).sort((a, b) => a - b)[Math.min(finishedRuns.length - 1, Math.floor(finishedRuns.length * 0.95))]
        : null,
    },
    tokens: {
      input: totalInputTokens, output: totalOutputTokens, total: totalInputTokens + totalOutputTokens,
      cacheRead: totalCacheReadTokens,
    },
    retries: retryCount,
    cost: {
      estimatedUsd: costRuns.length ? costRuns.reduce((sum, run) => sum + run.costUsd, 0) : null,
      reportedRuns: costRuns.length,
    },
    proposals: {
      ...proposalStatuses,
      acceptanceRate: decidedProposals > 0 ? proposalStatuses.applied / decidedProposals : null,
      total: state.proposals.length,
    },
    toolTelemetry: { available: false, note: 'Provider-native tool-call telemetry is not part of this Next increment.' },
    perAgent: agents,
    perProvider: providers,
    perMode: modes,
    days,
    recentFailures,
    suggestions,
  }
}

export class NextService {
  constructor(options) {
    this.store = options.store
    this.registry = options.registry || new ProjectIndexRegistry()
    this.llm = options.llm
    this.credentials = options.credentials
    this.agentDefaultModel = options.agentDefaultModel
    this.defaultProjectPath = options.defaultProjectPath || process.cwd()
    this.onWarning = options.onWarning || (() => {})
    this.runtimes = options.runtimes || null
    this._providerCache = null
    this._providerPromise = null
    this.orchestrator = options.orchestrator || new TaskOrchestrator({
      store: this.store,
      registry: this.registry,
      llm: this.llm,
      runtimes: this.runtimes,
      resolveConnectionSecret: id => this.resolveConnectionSecret(id),
      onError: error => this.onWarning(`Next task error: ${error?.message || error}`),
    })
  }

  async initialize() {
    await this.store.load()
    if (!this.store.state.settings.projectPath) {
      this.store.state.settings.projectPath = path.resolve(this.defaultProjectPath)
      await this.store.save()
    }
    await this._ensureSeeded()
  }

  async discoverProviders() {
    if (this._providerCache && Date.now() - this._providerCache.at < 30000) return this._providerCache.value
    if (this._providerPromise) return this._providerPromise
    this._providerPromise = (async () => {
      let providers = []
      try {
        providers = this.llm?.listProviders?.() ?? []
      } catch (error) {
        this.onWarning(`Could not list DSH model providers: ${error.message}`)
      }
      const output = []
      for (const provider of providers) {
        const entry = { id: provider.id, name: provider.name || provider.id, models: [] }
        try {
          const models = await this.llm.listModels(provider.id)
          entry.models = (models || []).map(model => ({
            id: model.id, name: model.name || model.id,
            ...(model.contextWindow ? { contextWindow: model.contextWindow } : {}),
          }))
        } catch (error) {
          entry.error = summarizeError(error)
        }
        output.push(entry)
      }
      return output
    })()
    try {
      const value = await this._providerPromise
      this._providerCache = { at: Date.now(), value }
      return value
    } finally {
      this._providerPromise = null
    }
  }

  async _selection(providers) {
    let selection = null
    try { selection = this.agentDefaultModel?.currentSelection?.() ?? null } catch {}
    const valid = safeSelectionForProvider(selection, providers)
    if (valid) return valid
    return fallbackSelection(providers)
  }

  async _ensureSeeded() {
    if (!this.store.state.settings.seededAt) {
      const providers = await this.discoverProviders()
      const selection = await this._selection(providers)
      if (!selection) return
      const when = nowIso()
      if (this.store.state.agents.length === 0) {
        this.store.state.agents = createSeedAgents(selection, when)
      }
      if (this.store.state.teams.length === 0) {
        this.store.state.teams = createSeedTeams(this.store.state.agents, when)
        this.store.state.settings.teamPresetsVersion = TEAM_PRESETS_VERSION
      }
      this.store.state.settings.seededAt = when
      // Keep the fallback profile aligned with the currently selected model on a
      // first seed only. Later edits are always user-controlled.
      await this.store.save()
    }
    await this._ensureTeamPresetAdditions()
  }

  async _ensureTeamPresetAdditions() {
    const currentVersion = Number(this.store.state.settings.teamPresetsVersion) || 0
    if (currentVersion >= TEAM_PRESETS_VERSION) return
    const generated = createSeedTeams(this.store.state.agents, nowIso())
    for (const template of TEAM_PRESETS) {
      if ((template.addedIn || 1) < 2) continue
      if (this.store.state.teams.some(team => team.id === template.id)) continue
      const team = generated.find(item => item.id === template.id)
      if (team) this.store.state.teams.push(team)
    }
    this.store.state.settings.teamPresetsVersion = TEAM_PRESETS_VERSION
    await this.store.save()
  }

  async _hasKey(connection) {
    if (!this.credentials?.describeRecord) return false
    try {
      const info = await this.credentials.describeRecord(connectionCredentialKey(connection.id))
      return Boolean(info?.configured)
    } catch {
      return false
    }
  }

  async resolveConnectionSecret(connectionId) {
    if (!this.credentials?.readRecord) return undefined
    const record = await this.credentials.readRecord(connectionCredentialKey(connectionId))
    return record?.kind === 'api-key' && typeof record.key === 'string' ? record.key : undefined
  }

  async _setConnectionSecret(connectionId, apiKey) {
    if (!this.credentials?.modifyRecord) throw new ValidationError('DSH credential storage is not available.')
    await this.credentials.modifyRecord(connectionCredentialKey(connectionId), async () => ({ kind: 'api-key', key: apiKey }))
  }

  async _clearConnectionSecret(connectionId) {
    if (!this.credentials?.deleteRecord) return
    await this.credentials.deleteRecord(connectionCredentialKey(connectionId))
  }

  async _connectionView(connection) {
    return { ...connection, hasKey: await this._hasKey(connection) }
  }

  async _connectionViews() {
    return Promise.all(this.store.state.connections.map(connection => this._connectionView(connection)))
  }

  _connectionInput(input, existing = null) {
    if (!input || typeof input !== 'object') throw new ValidationError('Connection details are required.')
    const protocol = input.protocol ?? existing?.protocol
    if (protocol !== 'openai-compatible' && protocol !== 'anthropic') {
      throw new ValidationError('Choose the OpenAI-compatible or Anthropic protocol.')
    }
    const name = input.name !== undefined
      ? text(input.name, 'Connection name', { max: 80 })
      : existing?.name ?? text('', 'Connection name')
    const baseURL = normalizeBaseURL(input.baseURL ?? existing?.baseURL)
    const models = input.models !== undefined ? modelIdList(input.models) : (existing?.models ?? [])
    const defaultModel = input.defaultModel !== undefined
      ? optionalText(input.defaultModel, 'Default model', { max: 200 })
      : (existing?.defaultModel ?? '')
    if (models.length === 0 && defaultModel) models.push(defaultModel)
    if (models.length > 100) throw new ValidationError('A connection may list at most 100 models.')
    if (input.defaultModel !== undefined && defaultModel && models.length > 0 && !models.includes(defaultModel)) {
      throw new ValidationError('The default model must also be present in the connection model list.')
    }
    const maxRetries = integer(input.maxRetries, 'Max retries', { min: 0, max: 3, fallback: existing?.maxRetries ?? 1 })
    const timeoutMs = integer(input.timeoutMs, 'Timeout', { min: 5000, max: 600000, fallback: existing?.timeoutMs ?? 120000 })
    let pricing = existing?.pricing ?? null
    if (input.pricing === null) pricing = null
    else if (input.pricing && typeof input.pricing === 'object') {
      const inputPrice = Number(input.pricing.inputPerMillion)
      const outputPrice = Number(input.pricing.outputPerMillion)
      if (!Number.isFinite(inputPrice) || inputPrice < 0 || !Number.isFinite(outputPrice) || outputPrice < 0) {
        throw new ValidationError('Pricing must be two non-negative numbers per million tokens.')
      }
      pricing = { inputPerMillion: inputPrice, outputPerMillion: outputPrice }
    }
    return {
      name, protocol, baseURL, models, defaultModel,
      maxRetries, timeoutMs, pricing,
      ...(existing ? {} : { createdAt: nowIso(), lastTest: null }),
      updatedAt: nowIso(),
    }
  }

  async createConnection(input) {
    const fields = this._connectionInput(input)
    const connection = { id: newId('conn'), ...fields }
    const apiKey = typeof input.apiKey === 'string' ? input.apiKey.trim() : ''
    if (apiKey.length > 4096) throw new ValidationError('The API key is too long.')
    this.store.state.connections.push(connection)
    try {
      if (apiKey) await this._setConnectionSecret(connection.id, apiKey)
      await this.store.save()
    } catch (error) {
      this.store.state.connections = this.store.state.connections.filter(item => item.id !== connection.id)
      await this._clearConnectionSecret(connection.id).catch(() => {})
      throw error
    }
    return this._connectionView(connection)
  }

  async updateConnection(id, input) {
    const connection = this.store.findConnection(id)
    if (!connection) throw new NotFoundError('Connection not found.')
    const before = { ...connection }
    const fields = this._connectionInput(input, connection)
    Object.assign(connection, fields)
    const apiKey = typeof input.apiKey === 'string' ? input.apiKey.trim() : ''
    if (apiKey.length > 4096) throw new ValidationError('The API key is too long.')
    if (input.clearKey === true && apiKey) {
      throw new ValidationError('Choose either a new API key or remove the stored key, not both.')
    }
    try {
      if (input.clearKey === true) await this._clearConnectionSecret(id)
      else if (apiKey) await this._setConnectionSecret(id, apiKey)
      connection.lastTest = null
      await this.store.save()
    } catch (error) {
      Object.assign(connection, before)
      throw error
    }
    return this._connectionView(connection)
  }

  async deleteConnection(id) {
    const connection = this.store.findConnection(id)
    if (!connection) throw new NotFoundError('Connection not found.')
    const users = this.store.state.agents.filter(agent => agent.backend?.kind === 'connection' && agent.backend.connectionId === id)
    if (users.length > 0) {
      throw new ConflictError(`This connection is used by ${users.length} agent(s). Reassign or delete those agents first.`)
    }
    this.store.state.connections = this.store.state.connections.filter(item => item.id !== id)
    await this._clearConnectionSecret(id).catch(() => {})
    await this.store.save()
    return { deleted: true }
  }

  async testConnectionById(id) {
    const connection = this.store.findConnection(id)
    if (!connection) throw new NotFoundError('Connection not found.')
    const apiKey = await this.resolveConnectionSecret(id)
    const result = await testHttpConnection({ connection, apiKey })
    connection.lastTest = {
      ok: result.ok,
      at: nowIso(),
      latencyMs: result.latencyMs,
      message: result.ok ? `Connected. ${result.models.length} model(s) discovered.` : result.error.message,
      modelCount: result.models.length,
    }
    if (result.ok && result.models.length > 0) {
      const merged = [...connection.models]
      for (const model of result.models) if (!merged.includes(model.id)) merged.push(model.id)
      connection.models = merged.slice(0, 100)
      if (!connection.defaultModel) connection.defaultModel = connection.models[0] || ''
    }
    if (result.ok) this._providerCache = null
    await this.store.save()
    return { connection: await this._connectionView(connection), result }
  }

  _agentInput(input, existing = null) {
    if (!input || typeof input !== 'object') throw new ValidationError('Agent details are required.')
    const role = input.role ?? existing?.role ?? 'coder'
    if (!Object.hasOwn(ROLE_BY_ID, role)) throw new ValidationError('Choose a known agent role.')
    const preset = roleById(role)
    const backendInput = input.backend ?? existing?.backend
    if (!backendInput || typeof backendInput !== 'object') throw new ValidationError('Choose a model backend for this agent.')
    let backend
    if (backendInput.kind === 'connection') {
      const connection = this.store.findConnection(backendInput.connectionId)
      if (!connection) throw new ValidationError('Choose an existing provider connection.')
      const model = optionalText(backendInput.model, 'Model', { max: 200 }) || connection.defaultModel
      if (!model) throw new ValidationError('Choose a model for this agent.')
      backend = { kind: 'connection', connectionId: connection.id, model }
    } else if (backendInput.kind === 'dsh') {
      backend = {
        kind: 'dsh',
        provider: text(backendInput.provider, 'Provider', { max: 160 }),
        model: text(backendInput.model, 'Model', { max: 200 }),
      }
    } else if (backendInput.kind === 'runtime') {
      const runtime = text(backendInput.runtime, 'External runtime', { max: 80 })
      if (!RUNTIME_ADAPTERS.some(adapter => adapter.id === runtime)) {
        throw new ValidationError('Choose a supported external runtime.')
      }
      const model = optionalText(backendInput.model, 'Runtime model', { max: 200 })
      backend = { kind: 'runtime', runtime, ...(model ? { model } : {}) }
    } else {
      throw new ValidationError('Choose a DSH model, a custom connection or an external agent runtime.')
    }
    const systemPrompt = input.systemPrompt !== undefined
      ? text(input.systemPrompt, 'System instructions', { max: 20000, min: 20 })
      : (existing?.systemPrompt ?? preset.systemPrompt)
    const permission = input.permission ?? existing?.permission ?? 'propose'
    if (permission !== 'propose' && permission !== 'read-only') throw new ValidationError('Permission must be propose or read-only.')
    return {
      name: input.name !== undefined ? text(input.name, 'Agent name', { max: 80 }) : (existing?.name ?? preset.label),
      role,
      description: input.description !== undefined ? optionalText(input.description, 'Description', { max: 400 }) : (existing?.description ?? preset.description),
      systemPrompt,
      backend,
      specialties: input.specialties !== undefined ? stringList(input.specialties, 'Specialties', { maxItems: 20, itemMax: 50 }) : (existing?.specialties ?? []),
      temperature: decimal(input.temperature, 'Temperature', { min: 0, max: 2, fallback: existing?.temperature ?? 0.2 }),
      maxOutputTokens: integer(input.maxOutputTokens, 'Max output tokens', { min: 128, max: 16384, fallback: existing?.maxOutputTokens ?? 2200 }),
      timeoutMs: integer(input.timeoutMs, 'Timeout', { min: 5000, max: 900000, fallback: existing?.timeoutMs ?? 180000 }),
      contextChars: integer(input.contextChars, 'Context budget', { min: 2000, max: 60000, fallback: existing?.contextChars ?? 14000 }),
      retries: integer(input.retries, 'Retries', { min: 0, max: 3, fallback: existing?.retries ?? 1 }),
      permission,
      toolAccess: bool(input.toolAccess, existing?.toolAccess ?? true),
      enabled: bool(input.enabled, existing?.enabled ?? true),
      reasoningEffort: input.reasoningEffort !== undefined ? (optionalText(input.reasoningEffort, 'Reasoning effort', { max: 80 }) || null) : (existing?.reasoningEffort ?? null),
    }
  }

  async createAgent(input) {
    const fields = this._agentInput(input)
    const when = nowIso()
    const agent = { id: newId('agent'), ...fields, lastCheck: null, createdAt: when, updatedAt: when }
    this.store.state.agents.push(agent)
    await this.store.save()
    return agent
  }

  async updateAgent(id, input) {
    const agent = this.store.findAgent(id)
    if (!agent) throw new NotFoundError('Agent not found.')
    const fields = this._agentInput(input, agent)
    const backendChanged = JSON.stringify(fields.backend) !== JSON.stringify(agent.backend)
    Object.assign(agent, fields, { updatedAt: nowIso(), lastCheck: backendChanged ? null : agent.lastCheck })
    await this.store.save()
    return agent
  }

  async deleteAgent(id) {
    const agent = this.store.findAgent(id)
    if (!agent) throw new NotFoundError('Agent not found.')
    const inFlight = this.store.state.tasks.find(task =>
      ['queued', 'running'].includes(task.status) && task.agentIds?.includes(id))
    if (inFlight) throw new ConflictError('This agent is part of an active or queued task. Cancel that task first.')
    this.store.state.agents = this.store.state.agents.filter(item => item.id !== id)
    for (const team of this.store.state.teams) {
      team.agentIds = team.agentIds.filter(agentId => agentId !== id)
    }
    await this.store.save()
    return { deleted: true }
  }

  async testAgentById(id) {
    const agent = this.store.findAgent(id)
    if (!agent) throw new NotFoundError('Agent not found.')
    const started = Date.now()
    let result
    if (agent.backend?.kind === 'runtime') {
      if (!this.runtimes) {
        result = { ok: false, message: 'External runtime discovery is not configured in this Host.', latencyMs: Date.now() - started }
      } else {
        try {
          const runtime = await this.runtimes.probe(agent.backend.runtime)
          if (!runtime.available) {
            result = { ok: false, message: runtime.error || 'External runtime is not installed.', latencyMs: Date.now() - started }
          } else if (runtime.authenticated === false) {
            result = { ok: false, message: `${runtime.name} is installed (${runtime.version}) but not signed in. ${runtime.authDetail}`, latencyMs: Date.now() - started }
          } else if (runtime.authenticated !== true) {
            result = { ok: false, message: `${runtime.name} is installed (${runtime.version}); authentication could not be confirmed. ${runtime.authDetail}`, latencyMs: Date.now() - started }
          } else {
            result = { ok: true, message: `${runtime.name} ${runtime.version} is ready. ${runtime.authDetail}`, latencyMs: Date.now() - started }
          }
        } catch (error) {
          result = { ok: false, message: summarizeError(error), latencyMs: Date.now() - started }
        }
      }
    } else if (agent.backend?.kind === 'connection') {
      const connection = this.store.findConnection(agent.backend.connectionId)
      if (!connection) throw new ConflictError('This agent’s provider connection no longer exists.')
      const tested = await this.testConnectionById(connection.id)
      result = {
        ok: tested.result.ok,
        message: tested.result.ok ? `Connection healthy; ${tested.result.models.length} model(s) discovered.` : tested.result.error.message,
        latencyMs: tested.result.latencyMs,
      }
    } else {
      try {
        if (this.llm?.resolveModelInfo) {
          const info = await this.llm.resolveModelInfo(agent.backend.provider, agent.backend.model, AbortSignal.timeout(15000))
          result = { ok: true, message: `Model ${info.name || agent.backend.model} is available.`, latencyMs: Date.now() - started }
        } else {
          const models = await this.llm.listModels(agent.backend.provider)
          const found = models.some(model => model.id === agent.backend.model)
          result = { ok: found, message: found ? 'Model is listed by the provider.' : 'Model was not listed by the provider.', latencyMs: Date.now() - started }
        }
      } catch (error) {
        result = { ok: false, message: summarizeError(error), latencyMs: Date.now() - started }
      }
    }
    agent.lastCheck = { ok: result.ok, at: nowIso(), message: result.message, latencyMs: result.latencyMs }
    await this.store.save()
    return { agent, result }
  }

  _teamInput(input, existing = null) {
    if (!input || typeof input !== 'object') throw new ValidationError('Team details are required.')
    const name = input.name !== undefined ? text(input.name, 'Team name', { max: 80 }) : existing?.name ?? text('', 'Team name')
    if (input.agentIds !== undefined && !Array.isArray(input.agentIds)) throw new ValidationError('Team members must be a list of agent ids.')
    const agentIds = input.agentIds !== undefined ? [...new Set(input.agentIds)] : (existing?.agentIds ?? [])
    if (!Array.isArray(agentIds) || agentIds.length === 0) throw new ValidationError('A team needs at least one agent.')
    for (const agentId of agentIds) if (!this.store.findAgent(agentId)) throw new ValidationError('A team can only contain existing agents.')
    return {
      name,
      description: input.description !== undefined ? optionalText(input.description, 'Description', { max: 400 }) : (existing?.description ?? ''),
      agentIds,
      maxConcurrency: integer(input.maxConcurrency, 'Team concurrency', {
        min: 1, max: 12, fallback: existing?.maxConcurrency ?? this.store.state.settings.maxConcurrency ?? 4,
      }),
    }
  }

  async createTeam(input) {
    const fields = this._teamInput(input)
    const when = nowIso()
    const team = { id: newId('team'), ...fields, createdAt: when, updatedAt: when }
    this.store.state.teams.push(team)
    await this.store.save()
    return team
  }

  async updateTeam(id, input) {
    const team = this.store.state.teams.find(item => item.id === id)
    if (!team) throw new NotFoundError('Team not found.')
    Object.assign(team, this._teamInput(input, team), { updatedAt: nowIso() })
    await this.store.save()
    return team
  }

  async deleteTeam(id) {
    const team = this.store.state.teams.find(item => item.id === id)
    if (!team) throw new NotFoundError('Team not found.')
    this.store.state.teams = this.store.state.teams.filter(item => item.id !== id)
    await this.store.save()
    return { deleted: true }
  }

  async createTask(input) {
    if (!input || typeof input !== 'object') throw new ValidationError('Task details are required.')
    const mode = input.mode ?? this.store.state.settings.defaultMode
    if (!MODES.includes(mode)) throw new ValidationError('Choose a supported orchestration mode.')
    let teamId = null
    let agentIds = Array.isArray(input.agentIds) ? [...new Set(input.agentIds)] : []
    if (input.teamId) {
      const team = this.store.state.teams.find(item => item.id === input.teamId)
      if (team) {
        teamId = team.id
        if (agentIds.length === 0) agentIds = [...team.agentIds]
      } else if (agentIds.length === 0) {
        throw new ValidationError('The selected team no longer exists.')
      }
    }
    const selectedTeam = teamId ? this.store.state.teams.find(item => item.id === teamId) : null
    const maxConcurrency = integer(input.maxConcurrency, 'Task concurrency', {
      min: 1, max: 12, fallback: selectedTeam?.maxConcurrency ?? this.store.state.settings.maxConcurrency ?? 4,
    })
    if (agentIds.length === 0) throw new ValidationError('Choose at least one agent or a team.')
    const agents = []
    for (const id of agentIds) {
      const agent = this.store.findAgent(id)
      if (!agent) throw new ValidationError('A selected agent no longer exists.')
      if (agent.enabled) agents.push(agent)
    }
    if (agents.length === 0) throw new ValidationError('None of the selected agents are enabled.')
    agentIds = agents.map(agent => agent.id)
    if (mode === 'single' && agents.length !== 1) {
      throw new ValidationError('Single mode runs exactly one agent. Select one agent or choose another mode.')
    }
    if (['sequential', 'review', 'debate'].includes(mode) && agents.length < 2) {
      const suffix = mode === 'review' ? ' (an implementer and at least one reviewer)' : ''
      throw new ValidationError(`${mode[0].toUpperCase()}${mode.slice(1)} mode needs at least two enabled agents${suffix}.`)
    }
    let projectPath
    try {
      projectPath = await assertProjectDirectory(input.projectPath || this.store.state.settings.projectPath || this.defaultProjectPath)
    } catch (error) {
      throw new ValidationError(`Project path is invalid: ${error.message}`)
    }
    const prompt = text(input.prompt, 'Task prompt', { max: 40000, min: 5 })
    const title = input.title !== undefined && String(input.title).trim()
      ? text(input.title, 'Task title', { max: 160 })
      : prompt.split(/\r?\n/)[0].slice(0, 90) || 'Untitled task'
    let judgeAgentId = null
    if (input.judgeAgentId) {
      const judge = this.store.findAgent(input.judgeAgentId)
      if (!judge) throw new ValidationError('The selected judge agent no longer exists.')
      judgeAgentId = judge.id
    }
    const task = {
      id: newId('task'), title, prompt, mode, teamId, agentIds, judgeAgentId, maxConcurrency,
      projectPath, currentFile: normalizeProjectRelativeFile(input.currentFile),
      status: 'queued', createdAt: nowIso(), startedAt: null, endedAt: null,
      error: null, warning: null, summary: '', runs: [], contextFiles: [], contextChars: 0,
      cancelRequested: false,
    }
    this.store.state.tasks.push(task)
    await this.store.save()
    if (input.autoRun !== false) {
      try { await this.orchestrator.enqueue(task.id) } catch (error) {
        task.error = `Task was saved but could not be queued: ${error.message}`
        await this.store.save()
      }
    }
    return taskView(task)
  }

  async startTask(id) {
    const task = this.store.findTask(id)
    if (!task) throw new NotFoundError('Task not found.')
    await this.orchestrator.enqueue(id)
    return task
  }

  async cancelTask(id) {
    return this.orchestrator.cancel(id)
  }

  async deleteTask(id) {
    const task = this.store.findTask(id)
    if (!task) throw new NotFoundError('Task not found.')
    if (this.orchestrator.isActive(id) || task.status === 'running') throw new ConflictError('Cancel the running task before deleting it.')
    if (task.status === 'queued' && this.orchestrator.queuedTaskIds().includes(id)) {
      await this.orchestrator.cancel(id)
    }
    this.store.state.tasks = this.store.state.tasks.filter(item => item.id !== id)
    this.store.state.runs = this.store.state.runs.filter(run => run.taskId !== id)
    this.store.state.proposals = this.store.state.proposals.filter(proposal => proposal.taskId !== id)
    await this.store.save()
    return { deleted: true }
  }

  async applyProposal(id) {
    const proposal = this.store.findProposal(id)
    if (!proposal) throw new NotFoundError('Proposal not found.')
    if (proposal.status !== 'pending') throw new ConflictError(`This proposal is ${proposal.status} and cannot be applied.`)
    try {
      await applyProposalToDisk(proposal)
      this.registry.invalidate(proposal.projectRoot)
      await this.store.save()
      return { proposal, appliedFiles: proposal.appliedFiles }
    } catch (error) {
      if (error instanceof ConflictError) {
        proposal.status = 'conflict'
        proposal.decidedAt = nowIso()
        proposal.decisionNote = summarizeError(error)
        await this.store.save()
      }
      throw error
    }
  }

  async rejectProposal(id, note = '') {
    const proposal = this.store.findProposal(id)
    if (!proposal) throw new NotFoundError('Proposal not found.')
    if (!['pending', 'invalid', 'conflict'].includes(proposal.status)) {
      throw new ConflictError(`This proposal is ${proposal.status} and cannot be rejected.`)
    }
    proposal.status = 'rejected'
    proposal.decidedAt = nowIso()
    proposal.decisionNote = optionalText(note, 'Decision note', { max: 500 }) || null
    await this.store.save()
    return proposal
  }

  async createMemory(input) {
    const projectPath = path.resolve(input?.projectPath || this.store.state.settings.projectPath || this.defaultProjectPath)
    const when = nowIso()
    const memory = sanitizeMemoryInput(input, projectPath, when)
    this.store.state.memories.push(memory)
    await this.store.save()
    return memory
  }

  async updateMemory(id, input) {
    const memory = this.store.state.memories.find(item => item.id === id)
    if (!memory) throw new NotFoundError('Memory entry not found.')
    const next = sanitizeMemoryInput({ ...memory, ...input }, memory.projectPath, memory.createdAt, memory.id)
    Object.assign(memory, next, { updatedAt: nowIso() })
    await this.store.save()
    return memory
  }

  async deleteMemory(id) {
    const memory = this.store.state.memories.find(item => item.id === id)
    if (!memory) throw new NotFoundError('Memory entry not found.')
    this.store.state.memories = this.store.state.memories.filter(item => item.id !== id)
    await this.store.save()
    return { deleted: true }
  }

  async setProjectPath(input) {
    let projectPath
    try { projectPath = await assertProjectDirectory(input?.projectPath) } catch (error) {
      throw new ValidationError(`Project path is invalid: ${error.message}`)
    }
    this.store.state.settings.projectPath = projectPath
    await this.store.save()
    return { projectPath }
  }

  async _getProjectIndex(force = false) {
    const projectPath = this.store.state.settings.projectPath
    if (!projectPath) throw new ValidationError('Set a project folder first.')
    const index = await this.registry.get(projectPath)
    if (force) {
      index.invalidate()
      await index.scan()
    }
    return index
  }

  async scanProject(force = false) {
    const index = await this._getProjectIndex(force)
    return { ...index.summary(), topLevel: index.topLevel() }
  }

  async searchProject(query, limit = 25) {
    const index = await this._getProjectIndex()
    return { query, results: index.search(query, limit), summary: index.summary() }
  }

  async updateSettings(patch) {
    if (!patch || typeof patch !== 'object') throw new ValidationError('Settings patch is required.')
    const settings = this.store.state.settings
    if (patch.defaultMode !== undefined) {
      if (!MODES.includes(patch.defaultMode)) throw new ValidationError('Choose a supported default mode.')
      settings.defaultMode = patch.defaultMode
    }
    if (patch.maxConcurrency !== undefined) settings.maxConcurrency = integer(patch.maxConcurrency, 'Max concurrency', { min: 1, max: 12 })
    if (patch.maxActiveTasks !== undefined) settings.maxActiveTasks = integer(patch.maxActiveTasks, 'Max active tasks', { min: 1, max: 6 })
    if (patch.contextBudgetChars !== undefined) settings.contextBudgetChars = integer(patch.contextBudgetChars, 'Context budget', { min: 2000, max: 60000 })
    if (patch.historyLimit !== undefined) settings.historyLimit = integer(patch.historyLimit, 'History limit', { min: 10, max: 500 })
    await this.store.save()
    return settings
  }

  _agentAvailability(agent, connectionsById, providers, runtimeById = new Map()) {
    if (!agent.enabled) return { state: 'disabled', label: 'Disabled' }
    if (agent.backend?.kind === 'connection') {
      const connection = connectionsById.get(agent.backend.connectionId)
      if (!connection) return { state: 'error', label: 'Connection removed' }
      if (connection.lastTest && connection.lastTest.ok === false) return { state: 'error', label: 'Connection failing' }
      return { state: 'ready', label: 'Ready' }
    }
    if (agent.backend?.kind === 'runtime') {
      const runtime = runtimeById.get(agent.backend.runtime)
      if (!runtime) return { state: 'error', label: 'Runtime unavailable' }
      if (runtime.available === false) return { state: 'error', label: 'Runtime not installed' }
      if (runtime.authenticated === false) return { state: 'error', label: 'Runtime not signed in' }
      return { state: 'ready', label: runtime.authenticated === true ? 'Runtime ready' : 'Runtime installed' }
    }
    const provider = providers.find(item => item.id === agent.backend?.provider)
    if (!provider) return { state: 'error', label: 'Provider unavailable' }
    if (provider.models?.length && !provider.models.some(model => model.id === agent.backend.model)) {
      return { state: 'error', label: 'Model unavailable' }
    }
    return { state: 'ready', label: 'Ready' }
  }

  async snapshot() {
    await this._ensureSeeded()
    const providers = await this.discoverProviders()
    const selection = await this._selection(providers)
    const state = structuredClone(this.store.state)
    const connectionViews = await this._connectionViews()
    const connectionsById = new Map(connectionViews.map(connection => [connection.id, connection]))
    let externalRuntimes
    if (this.runtimes) {
      try { externalRuntimes = await this.runtimes.inventory() } catch (error) {
        externalRuntimes = RUNTIME_ADAPTERS.map(adapter => ({
          id: adapter.id, name: adapter.name, transport: adapter.transport, permissionPolicy: adapter.permissionPolicy,
          description: adapter.description, command: adapter.command, available: null, authenticated: null,
          status: 'error', version: null, authDetail: '', error: summarizeError(error), checkedAt: nowIso(),
        }))
      }
    } else {
      externalRuntimes = RUNTIME_ADAPTERS.map(adapter => ({
        id: adapter.id, name: adapter.name, transport: adapter.transport, permissionPolicy: adapter.permissionPolicy,
        description: adapter.description, command: adapter.command, available: null, authenticated: null,
        status: 'not-checked', version: null, authDetail: '', error: null, checkedAt: null,
      }))
    }
    const runtimeById = new Map(externalRuntimes.map(runtime => [runtime.id, runtime]))
    state.connections = connectionViews
    state.agents = state.agents.map(agent => ({
      ...agent,
      toolAccess: agent.toolAccess !== false,
      availability: this._agentAvailability(agent, connectionsById, providers, runtimeById),
    }))
    let project = null
    if (state.settings.projectPath) {
      try {
        const index = await this.registry.get(state.settings.projectPath)
        project = { ...index.summary(), topLevel: index.topLevel() }
      } catch (error) {
        project = { path: state.settings.projectPath, error: summarizeError(error), fileCount: 0, languages: [], symbolCount: 0 }
      }
    }
    const analytics = computeAnalytics(this.store.state)
    return {
      state,
      runtime: {
        serverTime: nowIso(),
        defaultModel: selection,
        dshProviders: providers,
        activeTaskIds: this.orchestrator.activeTaskIds(),
        queuedTaskIds: this.orchestrator.queuedTaskIds(),
        project,
        providerIntegrations: PROVIDER_INTEGRATIONS,
        runtimeAdapters: RUNTIME_ADAPTERS,
        externalRuntimes,
        teamPresetsVersion: this.store.state.settings.teamPresetsVersion,
      },
      roles: ROLE_PRESETS,
      analytics,
    }
  }

  async dispose() {
    try { await this.orchestrator.dispose() } catch (error) { this.onWarning(`Next orchestrator shutdown: ${error.message}`) }
    try { await this.store.flush() } catch (error) { this.onWarning(`Next state flush: ${error.message}`) }
  }
}
