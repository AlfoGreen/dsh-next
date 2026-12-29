import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
assert.equal(manifest.name, '@local/dsh-next')
assert.equal(manifest.type, 'module')
assert.equal(manifest.dsh?.bundle?.patch, './cordis.patch.yml')
assert.equal(manifest.dsh?.client?.platform, 'web')
assert.equal(manifest.dsh?.client?.immediately, true)
assert.equal(manifest.exports?.['./client'], './client.js')
assert.ok(manifest.engines?.dsh, 'engines.dsh must declare compatibility')
for (const required of ['index.js', 'client.js', 'cordis.patch.yml', 'icon.svg', 'locale/en.json', 'README.md', 'src/service.js', 'src/server.js', 'src/tools.js', 'src/runtimes.js']) {
  assert.ok(fs.existsSync(path.join(root, required)), `missing ${required}`)
}
const icon = fs.readFileSync(path.join(root, 'icon.svg'), 'utf8')
assert.ok(icon.includes('<svg') && icon.includes('viewBox="0 0 64 64"'))
assert.ok(Buffer.byteLength(icon) < 256 * 1024)
const locale = JSON.parse(fs.readFileSync(path.join(root, 'locale/en.json'), 'utf8'))
assert.ok(locale.meta?.title && locale.meta?.description)
assert.ok(!locale.meta.detail, 'no preview detail document is declared without a shipped preview image')
const patch = fs.readFileSync(path.join(root, 'cordis.patch.yml'), 'utf8')
assert.ok(patch.includes("name: '@local/dsh-next'"))
assert.ok(patch.includes('id: dsh-next'))

const jsFiles = [
  'index.js', 'client.js',
  ...[...fs.readdirSync(path.join(root, 'src'))].filter(name => name.endsWith('.js')).map(name => `src/${name}`),
  ...[...fs.readdirSync(path.join(root, 'scripts'))].filter(name => name.endsWith('.mjs')).map(name => `scripts/${name}`),
  ...[...fs.readdirSync(path.join(root, 'tests'))].filter(name => name.endsWith('.mjs')).map(name => `tests/${name}`),
]
for (const relative of jsFiles) {
  execFileSync(process.execPath, ['--check', path.join(root, relative)], { stdio: 'pipe' })
}
const client = fs.readFileSync(path.join(root, 'client.js'), 'utf8')
assert.ok(client.includes('window.__ModuleLoader__.load'))
assert.ok(!client.includes('@deepseek-ai/dsh-client-ui-primitives'))
assert.ok(!client.includes('unpkg.com') && !client.includes('cdn.jsdelivr.net') && !client.includes('cdnjs.cloudflare.com'))
assert.ok(client.includes("name: 'sidebar.panellist'") && client.includes("name: 'main'") && client.includes("name: 'shell.overlay'"))
assert.ok(client.includes("String(event.key).toLowerCase() === 'k'"))
const host = fs.readFileSync(path.join(root, 'index.js'), 'utf8')
assert.ok(host.includes("inject = ['webServer', 'llm', 'credentials', 'agentDefaultModel']"))
const contracts = fs.readFileSync(path.join(root, 'src/contracts.js'), 'utf8')
assert.ok(contracts.includes('TEAM_PRESETS_VERSION = 2'))
assert.ok(contracts.includes('PROVIDER_INTEGRATIONS'))
assert.ok(contracts.includes('Full-Stack Engineering'))
assert.ok(contracts.includes('RUNTIME_ADAPTERS') && contracts.includes("id: 'claude-code'") && contracts.includes("id: 'codex-cli'"))
assert.ok(client.includes("id: 'network'") && client.includes("title: 'Live agent activity'"))
assert.ok(client.includes('Provider integrations') && client.includes('Runtime sessions'))
assert.ok(client.includes('nx-side-diff') && client.includes('Side-by-side'))
assert.ok(client.includes('ToolCallInspector') && client.includes('Native project tools') && client.includes('External agent runtimes'))
const tools = fs.readFileSync(path.join(root, 'src/tools.js'), 'utf8')
assert.ok(tools.includes('validateToolArguments') && tools.includes('runAgentToolLoop') && tools.includes('createProjectToolRegistry'))
assert.ok(tools.includes('maxRounds') && tools.includes('maxCalls') && tools.includes('propose_edits'))
const runtimes = fs.readFileSync(path.join(root, 'src/runtimes.js'), 'utf8')
assert.ok(runtimes.includes("'read-only'") && runtimes.includes("'Read,Glob,Grep'") && runtimes.includes("approval_policy"))
assert.ok(!runtimes.includes('dangerously-bypass') && !runtimes.includes('dangerously-skip-permissions'))
const server = fs.readFileSync(path.join(root, 'src/server.js'), 'utf8')
assert.ok(server.includes("req.headers['x-dsh-next'] !== '1'"))
assert.ok(server.includes("requireSameOrigin(req)"))
assert.ok(server.includes('if (!peer)'))
console.log(`Static checks passed: ${jsFiles.length} JavaScript files, manifest, browser bundle and security guards.`)
