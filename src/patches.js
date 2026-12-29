import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { ConflictError, ValidationError } from './contracts.js'
import { isPathInside } from './project.js'

const EDIT_FENCE = /```[ \t]*dsh-next-edits[^\n]*\n([\s\S]*?)```/gi
const MAX_PROPOSAL_BYTES = 512 * 1024
const MAX_EDIT_SEARCH = 16000
const MAX_EDIT_REPLACE = 24000
const MAX_FILE_BYTES = 1024 * 1024

export function hashText(value) {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex')
}

function normalizeRelativePath(value) {
  if (typeof value !== 'string') throw new ValidationError('A proposed file path must be a string.')
  const cleaned = value.trim().replaceAll('\\', '/')
  if (!cleaned || cleaned.includes('\0')) throw new ValidationError('A proposed file path is empty or invalid.')
  if (cleaned.startsWith('/') || /^[A-Za-z]:/.test(cleaned)) throw new ValidationError(`Absolute paths are not allowed: ${cleaned}`)
  if (cleaned.split('/').some(part => part === '..')) throw new ValidationError(`Path traversal is not allowed: ${cleaned}`)
  const normalized = path.posix.normalize(cleaned)
  if (normalized === '.' || normalized.startsWith('../')) throw new ValidationError(`Invalid proposed path: ${cleaned}`)
  return normalized
}

/** Parse all dsh-next-edits fenced JSON blocks out of a model response. */
export function extractEditBlocks(responseText) {
  const text = String(responseText ?? '')
  const proposals = []
  const errors = []
  let match
  EDIT_FENCE.lastIndex = 0
  while ((match = EDIT_FENCE.exec(text)) !== null) {
    const raw = match[1].trim()
    if (!raw) continue
    if (raw.length > MAX_PROPOSAL_BYTES) {
      errors.push('An edit block was ignored because it exceeded 512 KiB.')
      continue
    }
    try {
      const parsed = JSON.parse(raw)
      if (!parsed || !Array.isArray(parsed.files) || parsed.files.length === 0) {
        errors.push('An edit block did not contain a non-empty files array.')
        continue
      }
      proposals.push(parsed)
    } catch (error) {
      errors.push(`An edit block was not valid JSON: ${error.message}`)
    }
  }
  const displayText = text.replace(EDIT_FENCE, '').replace(/\n{3,}/g, '\n\n').trim()
  EDIT_FENCE.lastIndex = 0
  return { proposals, errors, displayText }
}

function countOccurrences(haystack, needle) {
  if (!needle) return 0
  let count = 0
  let offset = 0
  while (true) {
    const found = haystack.indexOf(needle, offset)
    if (found === -1) break
    count++
    offset = found + needle.length
  }
  return count
}

function sameNewlineStyle(content, value) {
  if (content.includes('\r\n') && !value.includes('\r\n')) return value.replaceAll('\n', '\r\n')
  return value
}

function verifyEdits(content, rawEdits) {
  const edits = []
  let working = content
  if (!Array.isArray(rawEdits) || rawEdits.length === 0) return { ok: false, error: 'No edits were supplied for this file.' }
  if (rawEdits.length > 40) return { ok: false, error: 'A file may contain at most 40 edits in one proposal.' }
  for (let index = 0; index < rawEdits.length; index++) {
    const edit = rawEdits[index]
    if (!edit || typeof edit.search !== 'string' || typeof edit.replace !== 'string') {
      return { ok: false, error: `Edit ${index + 1} must contain string search and replace fields.` }
    }
    if (!edit.search) return { ok: false, error: `Edit ${index + 1} has an empty search string.` }
    if (edit.search.length > MAX_EDIT_SEARCH) return { ok: false, error: `Edit ${index + 1} search text is too large.` }
    if (edit.replace.length > MAX_EDIT_REPLACE) return { ok: false, error: `Edit ${index + 1} replacement text is too large.` }
    if (edit.search === edit.replace) continue
    const search = sameNewlineStyle(content, edit.search)
    const replace = sameNewlineStyle(content, edit.replace)
    const occurrences = countOccurrences(working, search)
    if (occurrences !== 1) {
      return {
        ok: false,
        error: occurrences === 0
          ? `Edit ${index + 1} search text did not match the current file.`
          : `Edit ${index + 1} search text matched ${occurrences} times; make it unique.`,
      }
    }
    working = working.replace(search, () => replace)
    edits.push({ search, replace })
  }
  if (edits.length === 0) return { ok: false, error: 'This proposal contains no effective changes.' }
  return { ok: true, edits, result: working }
}

async function readProjectText(absolute, root) {
  const realRoot = await fs.realpath(root)
  let real
  try {
    real = await fs.realpath(absolute)
  } catch {
    throw new ConflictError(`The file no longer exists: ${path.relative(root, absolute)}`)
  }
  if (real !== realRoot && !isPathInside(realRoot, real)) {
    throw new ConflictError('The proposed path resolves outside the selected project.')
  }
  const stat = await fs.lstat(absolute)
  if (stat.isSymbolicLink()) throw new ConflictError('Symbolic links cannot be edited by a proposal.')
  if (!stat.isFile()) throw new ConflictError(`The proposed path is not a regular file: ${path.relative(root, absolute)}`)
  if (stat.size > MAX_FILE_BYTES) throw new ConflictError('The file is larger than the 1 MiB proposal limit.')
  const content = await fs.readFile(absolute, 'utf8')
  if (content.includes('\0')) throw new ConflictError('Binary files cannot be edited by a proposal.')
  return content
}

/**
 * Validate every proposed file and turn it into a stored reviewable proposal.
 * Any invalid file invalidates the whole batch so partial change sets can
 * never be applied accidentally.
 */
export async function prepareProposal(options) {
  const {
    projectRoot, parsed, taskId, runId, agentId, agentName, when = new Date().toISOString(),
  } = options
  const root = path.resolve(projectRoot)
  const errors = []
  const files = []
  if (!parsed || !Array.isArray(parsed.files)) {
    return { files: [], errors: ['The proposal did not include a files array.'], summary: '' }
  }
  if (parsed.files.length > 24) errors.push('A proposal may touch at most 24 files.')
  const seenPaths = new Set()
  for (const file of parsed.files.slice(0, 24)) {
    try {
      if (!file || typeof file !== 'object') throw new ValidationError('A proposed file entry must be an object.')
      const relative = normalizeRelativePath(file.path)
      if (seenPaths.has(relative)) throw new ValidationError(`The same file was proposed twice: ${relative}`)
      seenPaths.add(relative)
      const absolute = path.resolve(root, relative)
      if (!isPathInside(root, absolute)) throw new ValidationError(`The proposed path is outside the project: ${relative}`)
      const original = await readProjectText(absolute, root)
      const checked = verifyEdits(original, file.edits)
      if (!checked.ok) throw new ValidationError(checked.error)
      files.push({
        path: relative,
        originalHash: hashText(original),
        edits: checked.edits,
        bytesBefore: Buffer.byteLength(original, 'utf8'),
        bytesAfter: Buffer.byteLength(checked.result, 'utf8'),
      })
    } catch (error) {
      errors.push(`${file?.path ?? 'A file'}: ${error.message}`)
    }
  }
  const summary = typeof parsed.summary === 'string' && parsed.summary.trim()
    ? parsed.summary.trim().slice(0, 600)
    : `Proposes ${files.reduce((sum, file) => sum + file.edits.length, 0)} edit(s) across ${files.length} file(s).`
  return {
    taskId: taskId ?? null,
    runId: runId ?? null,
    agentId: agentId ?? null,
    agentName: agentName ?? '',
    projectRoot: root,
    summary,
    files: errors.length === 0 ? files : [],
    errors,
    createdAt: when,
  }
}

async function atomicWrite(filePath, content) {
  const temp = `${filePath}.dsh-next-${process.pid}-${Date.now()}.tmp`
  await fs.writeFile(temp, content, 'utf8')
  try {
    await fs.rename(temp, filePath)
  } catch (error) {
    await fs.rm(temp, { force: true }).catch(() => {})
    throw error
  }
}

/**
 * Apply a pending proposal with preflight hash checks and a best-effort
 * rollback across files. The caller must persist the updated proposal.
 */
export async function applyProposal(proposal, options = {}) {
  const {
    readText = async absolute => fs.readFile(absolute, 'utf8'),
    writeText = atomicWrite,
    stat = async absolute => fs.stat(absolute),
    lstat = async absolute => fs.lstat(absolute),
    realpath = async absolute => fs.realpath(absolute),
    when = new Date().toISOString(),
  } = options
  if (!proposal || proposal.status !== 'pending') throw new ConflictError('This proposal is no longer pending.')
  if (!proposal.files?.length) throw new ConflictError('This proposal has no valid file edits.')
  const root = path.resolve(proposal.projectRoot)
  const prepared = []
  try {
    const realRoot = await realpath(root)
    for (const file of proposal.files) {
      const relative = normalizeRelativePath(file.path)
      const absolute = path.resolve(root, relative)
      if (!isPathInside(root, absolute)) throw new ConflictError(`The proposed path is outside the project: ${relative}`)
      const real = await realpath(absolute)
      if (real !== realRoot && !isPathInside(realRoot, real)) throw new ConflictError('The proposed path resolves outside the selected project.')
      const info = await stat(absolute)
      if (!info.isFile()) throw new ConflictError(`The proposed path is not a regular file: ${relative}`)
      const linkInfo = await lstat(absolute)
      if (linkInfo.isSymbolicLink()) throw new ConflictError(`The proposed path became a symbolic link: ${relative}`)
      const original = await readText(absolute)
      if (hashText(original) !== file.originalHash) {
        throw new ConflictError(`The file changed after this proposal was created: ${relative}`)
      }
      const checked = verifyEdits(original, file.edits)
      if (!checked.ok) throw new ConflictError(`The proposed edit no longer applies to ${relative}: ${checked.error}`)
      prepared.push({ file, absolute, original, result: checked.result })
    }
  } catch (error) {
    if (error instanceof ConflictError) throw error
    throw new ConflictError(`The proposal could not be applied: ${error.message}`)
  }

  const written = []
  try {
    for (const item of prepared) {
      await writeText(item.absolute, item.result)
      written.push(item)
    }
  } catch (error) {
    for (const item of written.reverse()) {
      try { await writeText(item.absolute, item.original) } catch {}
    }
    throw new ConflictError(`Writing the change set failed and completed files were restored where possible: ${error.message}`)
  }
  proposal.status = 'applied'
  proposal.decidedAt = when
  proposal.appliedFiles = prepared.map(item => item.file.path)
  return { proposal, appliedFiles: proposal.appliedFiles }
}
