import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import { ProjectIndex, ProjectIndexRegistry } from '../src/project.js'
import { tempDir, writeTree } from './helpers.mjs'

const tree = {
  'package.json': '{"name":"demo","scripts":{"test":"node --test"}}\n',
  'README.md': '# Demo\n\nA small agent demo.\n',
  'src/agent.ts': 'export interface AgentConfig {\n  model: string\n}\nexport class AgentLoop {\n  async runTask(input: string) {\n    return input\n  }\n}\nexport function buildAgent(config: AgentConfig) {\n  return new AgentLoop()\n}\n',
  'src/helper.js': 'export const helper = (value) => value + 1\n',
  'python/tool.py': 'class ToolBox:\n    def run_tool(self):\n        return "ok"\n',
  'docs/guide.md': '# Guide\n\nThe Agents use the AgentLoop class.\n',
  'node_modules/hidden/index.js': 'export const hidden = true\n',
  'dist/generated.js': 'export const generated = true\n',
  'image.png': '\u0000binary',
}

test('project scan is bounded, skips build/vendor trees and extracts languages and symbols', async () => {
  const root = await tempDir()
  await writeTree(root, tree)
  const index = await new ProjectIndex(root).scan()
  const summary = index.summary()
  assert.equal(summary.error, null)
  assert.equal(summary.fileCount, 6)
  assert.ok(summary.languages.some(language => language.language === 'TypeScript'))
  assert.ok(summary.languages.some(language => language.language === 'Python'))
  assert.ok(summary.symbolCount >= 5)
  const allPaths = index.files.map(file => file.path)
  assert.ok(allPaths.includes('src/agent.ts'))
  assert.ok(!allPaths.some(file => file.startsWith('node_modules/')))
  assert.ok(!allPaths.some(file => file.startsWith('dist/')))
  assert.ok(!allPaths.includes('image.png'))
  const results = index.search('AgentLoop')
  assert.equal(results[0].path, 'src/agent.ts')
  assert.ok(results[0].lines.length > 0)
  assert.ok(results[0].snippet.includes('AgentLoop'))
  const ts = index.files.find(file => file.path === 'src/agent.ts')
  assert.ok(ts.symbols.some(symbol => symbol.name === 'AgentLoop'))
  assert.ok(ts.symbols.some(symbol => symbol.name === 'buildAgent'))
})

test('contextFor selects relevant excerpts, respects the budget and never returns the full ignored tree', async () => {
  const root = await tempDir()
  await writeTree(root, tree)
  const index = await new ProjectIndex(root).scan()
  const context = index.contextFor('Fix the AgentLoop runTask function so it uses the AgentConfig model', {
    budgetChars: 3000, currentFile: 'src/agent.ts', maxFiles: 4,
  })
  assert.ok(context.text.includes('src/agent.ts'))
  assert.ok(context.text.includes('runTask'))
  assert.ok(context.text.length <= 3000)
  assert.ok(context.files.length <= 4)
  assert.ok(context.files.some(file => file.path === 'src/agent.ts'))
  assert.ok(!context.text.includes('node_modules/hidden'))
  assert.ok(context.truncated || context.charsUsed <= context.budgetChars)
})

test('the registry caches and invalidates scans', async () => {
  const root = await tempDir()
  await writeTree(root, { 'a.js': 'export const a = 1\n' })
  const registry = new ProjectIndexRegistry()
  const first = await registry.get(root)
  assert.equal(first.summary().fileCount, 1)
  await fs.writeFile(path.join(root, 'b.js'), 'export const b = 2\n', 'utf8')
  const cached = await registry.get(root)
  assert.equal(cached.summary().fileCount, 1)
  registry.invalidate(root)
  const refreshed = await registry.get(root)
  assert.equal(refreshed.summary().fileCount, 2)
})
