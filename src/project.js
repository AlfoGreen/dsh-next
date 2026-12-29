import fs from 'node:fs/promises'
import path from 'node:path'

export const IGNORED_DIRS = new Set([
  '.git', '.hg', '.svn', 'node_modules', 'dist', 'build', 'out', '.next', '.nuxt',
  '.cache', '.turbo', '.parcel-cache', 'coverage', '.nyc_output', 'target', 'vendor',
  '.venv', 'venv', 'env', '__pycache__', '.pytest_cache', '.mypy_cache', '.idea',
  '.dsh', '.vscode', '.angular', '.svelte-kit', '.terraform', 'Pods',
])

export const LANGUAGE_BY_EXT = {
  '.ts': 'TypeScript', '.tsx': 'TypeScript', '.mts': 'TypeScript', '.cts': 'TypeScript',
  '.js': 'JavaScript', '.jsx': 'JavaScript', '.mjs': 'JavaScript', '.cjs': 'JavaScript',
  '.py': 'Python', '.pyi': 'Python', '.go': 'Go', '.rs': 'Rust',
  '.java': 'Java', '.kt': 'Kotlin', '.kts': 'Kotlin', '.cs': 'C#', '.fs': 'F#',
  '.c': 'C', '.h': 'C/C++', '.cc': 'C++', '.cpp': 'C++', '.cxx': 'C++', '.hpp': 'C++',
  '.php': 'PHP', '.rb': 'Ruby', '.swift': 'Swift', '.scala': 'Scala', '.lua': 'Lua',
  '.sh': 'Shell', '.bash': 'Shell', '.zsh': 'Shell', '.ps1': 'PowerShell', '.bat': 'Batch',
  '.sql': 'SQL', '.graphql': 'GraphQL', '.gql': 'GraphQL', '.proto': 'Protocol buffers',
  '.html': 'HTML', '.htm': 'HTML', '.css': 'CSS', '.scss': 'SCSS', '.sass': 'Sass',
  '.less': 'Less', '.vue': 'Vue', '.svelte': 'Svelte', '.astro': 'Astro',
  '.md': 'Markdown', '.mdx': 'MDX', '.rst': 'reStructuredText', '.txt': 'Text',
  '.json': 'JSON', '.jsonc': 'JSON', '.yaml': 'YAML', '.yml': 'YAML', '.toml': 'TOML',
  '.xml': 'XML', '.svg': 'SVG', '.dockerfile': 'Dockerfile',
}
const EXTRA_TEXT_FILES = new Set([
  'Dockerfile', 'Makefile', 'Justfile', 'Procfile', 'Gemfile', 'Rakefile', 'Cargo.toml',
  'package.json', 'README', 'LICENSE', 'NOTICE',
])

const SOURCE_LANGUAGES = new Set([
  'TypeScript', 'JavaScript', 'Python', 'Go', 'Rust', 'Java', 'Kotlin', 'C#', 'C',
  'C/C++', 'C++', 'PHP', 'Ruby', 'Swift', 'Scala', 'Lua', 'Vue', 'Svelte', 'Astro',
])
const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'this', 'that', 'into', 'about', 'please',
  'using', 'make', 'add', 'fix', 'need', 'want', 'should', 'where', 'when', 'what',
  'have', 'will', 'your', 'file', 'files', 'code', 'task', 'change', 'changes', 'update',
  'implement', 'create', 'review', 'check', 'project', 'current', 'feature', 'bug',
])
const METHOD_SKIP = new Set([
  'if', 'for', 'while', 'switch', 'catch', 'return', 'function', 'constructor', 'else',
  'do', 'try', 'with', 'match', 'when', 'using',
])

function languageFor(filePath) {
  const base = path.basename(filePath)
  if (base === 'Dockerfile' || base.endsWith('.dockerfile')) return 'Dockerfile'
  const ext = path.extname(base).toLowerCase()
  return LANGUAGE_BY_EXT[ext] ?? null
}

function shouldScan(filePath) {
  const base = path.basename(filePath)
  return Boolean(languageFor(filePath)) || EXTRA_TEXT_FILES.has(base) || base.startsWith('README')
}

function wordsFrom(value) {
  return [...new Set((value.toLowerCase().match(/[a-z0-9_$.-]{3,}/g) || []))]
    .filter(word => word.length >= 3 && !STOP_WORDS.has(word))
}

function extractSymbols(content, language) {
  const found = []
  const seen = new Set()
  const lines = content.split(/\r?\n/)
  const add = (name, kind, line) => {
    if (!name || METHOD_SKIP.has(name) || seen.has(name)) return
    if (found.length >= 100) return
    seen.add(name)
    found.push({ name, kind, line })
  }
  const patterns = []
  if (['TypeScript', 'JavaScript', 'Vue', 'Svelte', 'Astro'].includes(language)) {
    patterns.push([/^\s*(?:export\s+)?(?:default\s+)?(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?(?:function\*?|class|interface|type|enum|namespace)\s+([A-Za-z_$][\w$]*)/, 'declaration'])
    patterns.push([/^\s*(?:export\s+)?(?:declare\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/, 'function'])
    patterns.push([/^\s*(?:(?:public|private|protected|static|readonly|async|override|get|set)\s+)*([A-Za-z_$][\w$]*)\s*\([^;]*\)\s*(?::[^{]+)?\{\s*$/, 'method'])
  } else if (language === 'Python') {
    patterns.push([/^\s*(?:async\s+)?def\s+([A-Za-z_]\w*)/, 'function'])
    patterns.push([/^\s*class\s+([A-Za-z_]\w*)/, 'class'])
  } else if (language === 'Go') {
    patterns.push([/^func\s+(?:\([^)]*\)\s*)?([A-Za-z_]\w*)/, 'function'])
    patterns.push([/^type\s+([A-Za-z_]\w*)\s+(?:struct|interface)/, 'type'])
  } else if (language === 'Rust') {
    patterns.push([/^\s*(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?fn\s+([A-Za-z_]\w*)/, 'function'])
    patterns.push([/^\s*(?:pub(?:\([^)]*\))?\s+)?(?:struct|enum|trait)\s+([A-Za-z_]\w*)/, 'type'])
  } else if (['Java', 'Kotlin', 'C#', 'C', 'C/C++', 'C++'].includes(language)) {
    patterns.push([/^\s*(?:(?:public|private|protected|internal|static|final|abstract|sealed|data|async|override|open)\s+)*(?:class|interface|struct|enum|record|fun|func)\s+([A-Za-z_]\w*)/, 'declaration'])
    patterns.push([/^\s*(?:(?:public|private|protected|internal|static|final|abstract|async|override|inline)\s+)*(?:[\w<>\[\],.?]+\s+)+([A-Za-z_]\w*)\s*\([^;]*\)\s*(?:const\s*)?(?:throws[^{]+)?\{\s*$/, 'method'])
  } else if (language === 'PHP') {
    patterns.push([/^\s*(?:(?:public|private|protected|static|final|abstract)\s+)*function\s+([A-Za-z_]\w*)/, 'function'])
    patterns.push([/^\s*(?:class|interface|trait|enum)\s+([A-Za-z_]\w*)/, 'type'])
  } else if (language === 'Ruby') {
    patterns.push([/^\s*def\s+(?:self\.)?([A-Za-z_]\w*[!?=]?)/, 'method'])
    patterns.push([/^\s*(?:class|module)\s+([A-Za-z_]\w*)/, 'type'])
  }
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]
    if (line.length > 220) continue
    for (const [pattern, kind] of patterns) {
      const match = pattern.exec(line)
      if (match) add(match[1], kind, index + 1)
    }
  }
  return found
}

function isBinary(content) {
  if (content.includes('\u0000')) return true
  const sample = content.slice(0, 8000)
  let odd = 0
  for (let index = 0; index < sample.length; index++) {
    const code = sample.charCodeAt(index)
    if (code === 9 || code === 10 || code === 13) continue
    if (code < 32) odd++
  }
  return odd / Math.max(1, sample.length) > 0.05
}

function lineSnippet(lines, hitIndex, context = 2) {
  const start = Math.max(0, hitIndex - context)
  const end = Math.min(lines.length, hitIndex + context + 1)
  return lines.slice(start, end).map((line, index) => `${start + index + 1}: ${line.trimEnd()}`).join('\n')
}

function mergeRanges(ranges) {
  if (ranges.length === 0) return []
  const sorted = [...ranges].sort((a, b) => a[0] - b[0])
  const merged = [sorted[0]]
  for (const range of sorted.slice(1)) {
    const last = merged[merged.length - 1]
    if (range[0] <= last[1] + 1) last[1] = Math.max(last[1], range[1])
    else merged.push(range)
  }
  return merged
}

export class ProjectIndex {
  constructor(root, options = {}) {
    this.root = path.resolve(root)
    this.maxFiles = options.maxFiles ?? 4000
    this.maxFileBytes = options.maxFileBytes ?? 256 * 1024
    this.maxTotalChars = options.maxTotalChars ?? 24 * 1024 * 1024
    this.files = []
    this.scannedAt = null
    this.truncated = false
    this.error = null
    this._scanPromise = null
  }

  async scan() {
    if (this.scannedAt) return this
    if (this._scanPromise) return this._scanPromise
    this._scanPromise = this._doScan().finally(() => { this._scanPromise = null })
    return this._scanPromise
  }

  async _doScan() {
    this.files = []
    this.truncated = false
    this.error = null
    let totalChars = 0
    try {
      const stat = await fs.stat(this.root)
      if (!stat.isDirectory()) throw new Error('Project path is not a directory')
      const stack = [{ absolute: this.root, relative: '' }]
      while (stack.length > 0) {
        const current = stack.pop()
        const entries = await fs.readdir(current.absolute, { withFileTypes: true })
        entries.sort((a, b) => a.name.localeCompare(b.name))
        for (const entry of entries) {
          if (entry.isSymbolicLink()) continue
          const absolute = path.join(current.absolute, entry.name)
          const relative = current.relative ? `${current.relative}/${entry.name}` : entry.name
          if (entry.isDirectory()) {
            if (!IGNORED_DIRS.has(entry.name)) stack.push({ absolute, relative })
            continue
          }
          if (!entry.isFile() || !shouldScan(relative)) continue
          if (this.files.length >= this.maxFiles) {
            this.truncated = true
            break
          }
          let fileStat
          try {
            fileStat = await fs.stat(absolute)
          } catch {
            continue
          }
          if (fileStat.size > this.maxFileBytes) continue
          let content
          try {
            content = await fs.readFile(absolute, 'utf8')
          } catch {
            continue
          }
          if (isBinary(content)) continue
          if (totalChars + content.length > this.maxTotalChars) {
            this.truncated = true
            break
          }
          totalChars += content.length
          const language = languageFor(relative) ?? 'Text'
          this.files.push({
            path: relative,
            absolute,
            size: fileStat.size,
            mtimeMs: fileStat.mtimeMs,
            language,
            content,
            lines: content.split(/\r?\n/),
            symbols: extractSymbols(content, language),
          })
        }
        if (this.truncated) break
      }
      this.scannedAt = new Date().toISOString()
    } catch (error) {
      this.error = error.message
      this.scannedAt = new Date().toISOString()
    }
    return this
  }

  invalidate() {
    this.scannedAt = null
    this.files = []
    this.truncated = false
  }

  summary() {
    const languages = new Map()
    let totalBytes = 0
    for (const file of this.files) {
      totalBytes += file.size
      const current = languages.get(file.language) ?? { language: file.language, files: 0, bytes: 0 }
      current.files++
      current.bytes += file.size
      languages.set(file.language, current)
    }
    return {
      path: this.root,
      scannedAt: this.scannedAt,
      fileCount: this.files.length,
      totalBytes,
      symbolCount: this.files.reduce((sum, file) => sum + file.symbols.length, 0),
      languages: [...languages.values()].sort((a, b) => b.bytes - a.bytes).slice(0, 10),
      truncated: this.truncated,
      error: this.error,
    }
  }

  topLevel() {
    const dirs = new Set()
    const files = []
    for (const file of this.files) {
      const parts = file.path.split('/')
      if (parts.length > 1) dirs.add(parts[0])
      else files.push(parts[0])
    }
    return { directories: [...dirs].sort(), files: files.sort() }
  }

  search(query, limit = 25) {
    const normalized = String(query || '').trim().toLowerCase()
    if (!normalized) {
      return this.files.slice(0, limit).map(file => ({
        path: file.path,
        language: file.language,
        score: 0,
        lines: [],
        snippet: file.lines.slice(0, 3).map((line, index) => `${index + 1}: ${line.trimEnd()}`).join('\n'),
      }))
    }
    const tokens = wordsFrom(normalized)
    const results = []
    for (const file of this.files) {
      const lowerPath = file.path.toLowerCase()
      let score = 0
      if (lowerPath.includes(normalized)) score += 50
      for (const token of tokens) if (lowerPath.includes(token)) score += 10
      const symbolHits = []
      for (const symbol of file.symbols) {
        const name = symbol.name.toLowerCase()
        if (name.includes(normalized)) {
          score += 40
          symbolHits.push(symbol.line)
        } else if (tokens.some(token => name.includes(token))) {
          score += 14
          symbolHits.push(symbol.line)
        }
      }
      const lowerContent = file.content.toLowerCase()
      const firstIndex = lowerContent.indexOf(normalized)
      let contentHits = 0
      if (firstIndex >= 0) score += 25
      for (const token of tokens) {
        const matches = lowerContent.split(token).length - 1
        if (matches > 0) score += Math.min(30, Math.ceil(matches / 2))
        contentHits += matches
      }
      if (score === 0) continue
      const hitLines = new Set(symbolHits.slice(0, 6))
      if (firstIndex >= 0) {
        const before = file.content.slice(0, firstIndex)
        hitLines.add(before.split('\n').length)
      }
      if (hitLines.size === 0 && contentHits > 0) {
        const token = tokens.find(candidate => lowerContent.includes(candidate))
        if (token) hitLines.add(file.content.slice(0, lowerContent.indexOf(token)).split('\n').length)
      }
      const lines = [...hitLines].sort((a, b) => a - b).slice(0, 8)
      const snippet = lines.length > 0
        ? lineSnippet(file.lines, Math.max(0, lines[0] - 1), 2)
        : file.lines.slice(0, 3).map((line, index) => `${index + 1}: ${line.trimEnd()}`).join('\n')
      results.push({ path: file.path, language: file.language, score, lines, snippet })
    }
    results.sort((a, b) => b.score - a.score || a.path.localeCompare(b.path))
    return results.slice(0, Math.max(1, Math.min(limit, 100)))
  }

  _excerpt(file, tokens, maxChars) {
    const hits = []
    const lowerTokens = tokens.filter(Boolean)
    for (let index = 0; index < file.lines.length && hits.length < 10; index++) {
      const line = file.lines[index].toLowerCase()
      if (lowerTokens.some(token => line.includes(token))) hits.push(index)
    }
    if (hits.length === 0) {
      const end = Math.min(file.lines.length, Math.max(12, Math.floor(maxChars / 60)))
      return { startLine: 1, endLine: end, text: file.lines.slice(0, end).join('\n').slice(0, maxChars) }
    }
    const ranges = mergeRanges(hits.slice(0, 5).map(index => [Math.max(0, index - 4), Math.min(file.lines.length - 1, index + 4)]))
    const pieces = []
    let used = 0
    let startLine = 1
    let endLine = 1
    for (const [start, end] of ranges) {
      const header = `... lines ${start + 1}–${end + 1} ...\n`
      const body = file.lines.slice(start, end + 1).join('\n')
      if (used + header.length + body.length > maxChars && pieces.length > 0) break
      if (pieces.length === 0) startLine = start + 1
      pieces.push(header + body.slice(0, Math.max(200, maxChars - used)))
      used += header.length + body.length
      endLine = end + 1
      if (used >= maxChars) break
    }
    return { startLine, endLine, text: pieces.join('\n').slice(0, maxChars) }
  }

  contextFor(task, options = {}) {
    const budgetChars = Math.max(1200, options.budgetChars ?? 16000)
    const currentFile = String(options.currentFile || '').replaceAll('\\', '/').replace(/^\.?\//, '')
    const query = [task, currentFile].join(' ')
    const tokens = wordsFrom(query)
    const ranked = []
    for (const file of this.files) {
      const lowerPath = file.path.toLowerCase()
      let score = 0
      if (currentFile && lowerPath === currentFile.toLowerCase()) score += 120
      if (currentFile && lowerPath.endsWith(`/${currentFile.toLowerCase()}`)) score += 70
      for (const token of tokens) if (lowerPath.includes(token)) score += 7
      for (const symbol of file.symbols) {
        if (tokens.includes(symbol.name.toLowerCase())) score += 16
        else if (tokens.some(token => symbol.name.toLowerCase().includes(token))) score += 5
      }
      const lowerContent = file.content.toLowerCase()
      let contentHits = 0
      for (const token of tokens) contentHits += lowerContent.split(token).length - 1
      score += Math.min(35, contentHits)
      if (/^(readme|package\.json|pyproject\.toml|go\.mod|cargo\.toml|requirements|tsconfig|config)/i.test(path.basename(file.path))) score += 5
      if (SOURCE_LANGUAGES.has(file.language)) score += 2
      if (score > 0) ranked.push({ file, score })
    }
    ranked.sort((a, b) => b.score - a.score || a.file.path.localeCompare(b.file.path))
    const top = this.topLevel()
    const treeLines = [
      top.directories.length ? `Directories: ${top.directories.slice(0, 30).join(', ')}${top.directories.length > 30 ? ', …' : ''}` : '',
      top.files.length ? `Root files: ${top.files.slice(0, 30).join(', ')}${top.files.length > 30 ? ', …' : ''}` : '',
    ].filter(Boolean)
    const header = `Project: ${path.basename(this.root)} (${this.files.length} indexed text files${this.truncated ? ', index truncated' : ''})\n${treeLines.join('\n')}`
    let remaining = budgetChars
    const blocks = [header.slice(0, 1200)]
    remaining -= blocks[0].length
    const included = []
    const maxFiles = Math.min(8, Math.max(1, options.maxFiles ?? 6))
    for (const { file, score } of ranked) {
      if (included.length >= maxFiles) break
      const allowance = Math.max(700, Math.min(4200, Math.floor(remaining / Math.max(1, maxFiles - included.length))))
      if (allowance < 300) break
      const excerpt = this._excerpt(file, tokens, allowance)
      const sourceHeader = `FILE ${file.path} — ${file.language}, ${file.lines.length} lines; excerpt lines ${excerpt.startLine}–${excerpt.endLine} (relevance ${score})\n`
      const block = `${sourceHeader}${excerpt.text.replace(/^... lines .*\n/gm, '')}`
      if (block.length + 2 > remaining) break
      blocks.push(block)
      included.push({ path: file.path, startLine: excerpt.startLine, endLine: excerpt.endLine, relevance: score })
      remaining -= block.length + 2
    }
    return {
      text: blocks.join('\n\n'),
      files: included,
      charsUsed: budgetChars - remaining,
      budgetChars,
      truncated: remaining < 500 || included.length < ranked.length,
    }
  }
}

export class ProjectIndexRegistry {
  constructor() {
    this.indexes = new Map()
  }

  normalize(root) {
    return path.resolve(root)
  }

  async get(root, options = {}) {
    const key = this.normalize(root)
    let index = this.indexes.get(key)
    if (!index) {
      index = new ProjectIndex(key, options)
      this.indexes.set(key, index)
    }
    await index.scan()
    return index
  }

  invalidate(root) {
    if (!root) {
      for (const index of this.indexes.values()) index.invalidate()
      return
    }
    this.indexes.get(this.normalize(root))?.invalidate()
  }

  forget(root) {
    if (root) this.indexes.delete(this.normalize(root))
    else this.indexes.clear()
  }
}

export async function assertProjectDirectory(input) {
  if (typeof input !== 'string' || !input.trim()) throw new Error('Project path is required')
  const resolved = path.resolve(input.trim())
  const stat = await fs.stat(resolved)
  if (!stat.isDirectory()) throw new Error('Project path is not a directory')
  return resolved
}

export function isPathInside(root, absolute) {
  const relative = path.relative(path.resolve(root), path.resolve(absolute))
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative)
}
