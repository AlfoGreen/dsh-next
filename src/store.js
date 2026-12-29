import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createInitialState, normalizeState, nowIso } from './contracts.js'

export function defaultDataDir(env = process.env) {
  const home = env.DSH_HOME || path.join(os.homedir(), '.dsh')
  return path.join(home, 'next')
}

function markInterrupted(state) {
  let changed = false
  const now = nowIso()
  for (const task of state.tasks) {
    if (task.status === 'running' || task.status === 'queued') {
      task.status = 'interrupted'
      task.error = task.error || 'The Host restarted before this task completed.'
      task.endedAt = task.endedAt || now
      changed = true
    }
  }
  for (const run of state.runs) {
    if (run.status === 'running' || run.status === 'waiting') {
      run.status = 'interrupted'
      run.error = run.error || 'The Host restarted while this run was active.'
      run.endedAt = run.endedAt || now
      if (run.startedAt && !run.durationMs) {
        const elapsed = Date.parse(now) - Date.parse(run.startedAt)
        if (Number.isFinite(elapsed) && elapsed >= 0) run.durationMs = elapsed
      }
      changed = true
    }
  }
  return changed
}

/**
 * Serialized, inspectable local state for the Next plugin. This is not Session
 * history: the Session log remains DSH's source of truth for agent work.
 */
export class NextStore {
  constructor(options = {}) {
    const dataDir = options.dataDir || defaultDataDir()
    this.dataDir = dataDir
    this.filePath = options.filePath || path.join(dataDir, 'state.json')
    this.state = createInitialState()
    this._writeChain = Promise.resolve()
    this._loaded = false
    this._onWarning = options.onWarning || (() => {})
  }

  async load() {
    if (this._loaded) return this.state
    await fs.mkdir(path.dirname(this.filePath), { recursive: true, mode: 0o700 })
    let raw
    try {
      raw = await fs.readFile(this.filePath, 'utf8')
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error
      this.state = createInitialState()
      this._loaded = true
      return this.state
    }
    try {
      const parsed = JSON.parse(raw)
      this.state = normalizeState(parsed)
      if (markInterrupted(this.state)) await this.save()
    } catch (error) {
      const backup = path.join(
        path.dirname(this.filePath),
        `state.corrupt-${new Date().toISOString().replace(/[:.]/g, '-')}.json`,
      )
      try {
        await fs.rename(this.filePath, backup)
        this._onWarning(`Next state was unreadable and was moved to ${backup}: ${error.message}`)
      } catch (backupError) {
        this._onWarning(`Next state was unreadable and could not be moved aside: ${backupError.message}`)
      }
      this.state = createInitialState()
    }
    this._loaded = true
    return this.state
  }

  async _write(snapshot) {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true, mode: 0o700 })
    const temp = `${this.filePath}.${process.pid}.${Date.now()}.tmp`
    await fs.writeFile(temp, snapshot, { encoding: 'utf8', mode: 0o600 })
    try {
      await fs.rename(temp, this.filePath)
    } catch (error) {
      // Some tools briefly hold the destination on Windows. One bounded retry
      // is safer than truncating the live file.
      if (error?.code === 'EPERM' || error?.code === 'EBUSY') {
        await new Promise(resolve => setTimeout(resolve, 25))
        await fs.rename(temp, this.filePath)
      } else {
        await fs.rm(temp, { force: true }).catch(() => {})
        throw error
      }
    }
  }

  save() {
    this.state.updatedAt = nowIso()
    const snapshot = JSON.stringify(this.state, null, 2)
    const operation = this._writeChain.then(() => this._write(snapshot))
    this._writeChain = operation.catch(() => {})
    return operation
  }

  async flush() {
    await this._writeChain
  }

  findTask(id) {
    return this.state.tasks.find(task => task.id === id)
  }

  findAgent(id) {
    return this.state.agents.find(agent => agent.id === id)
  }

  findConnection(id) {
    return this.state.connections.find(connection => connection.id === id)
  }

  findProposal(id) {
    return this.state.proposals.find(proposal => proposal.id === id)
  }
}
