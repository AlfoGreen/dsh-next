import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import { applyProposal, extractEditBlocks, hashText, prepareProposal } from '../src/patches.js'
import { tempDir, writeTree } from './helpers.mjs'

const original = 'export const count = 1\n\nexport function value() {\n  return count\n}\n'

function response(editBlock) {
  return `I propose this focused edit.\n\n\`\`\`dsh-next-edits\n${JSON.stringify(editBlock)}\n\`\`\`\n\nThen verify it.`
}

test('extractEditBlocks parses tagged blocks, strips them and reports malformed JSON', () => {
  const parsed = extractEditBlocks(response({
    summary: 'Bump count', files: [{ path: 'src/count.js', edits: [{ search: 'count = 1', replace: 'count = 2' }] }],
  }))
  assert.equal(parsed.proposals.length, 1)
  assert.equal(parsed.errors.length, 0)
  assert.ok(!parsed.displayText.includes('dsh-next-edits'))
  assert.ok(parsed.displayText.includes('I propose'))
  const malformed = extractEditBlocks('x\n```dsh-next-edits\n{not json}\n```\ny')
  assert.equal(malformed.proposals.length, 0)
  assert.equal(malformed.errors.length, 1)
})

test('prepareProposal validates, then applyProposal writes an atomic reviewed change', async () => {
  const root = await tempDir()
  await writeTree(root, { 'src/count.js': original, 'README.md': '# Demo\n' })
  const parsed = {
    summary: 'Bump count', files: [{
      path: 'src/count.js', edits: [{ search: 'export const count = 1', replace: 'export const count = 2' }],
    }],
  }
  const proposal = {
    id: 'prop_test', status: 'pending', projectRoot: root,
    ...(await prepareProposal({ projectRoot: root, parsed, taskId: 'task', runId: 'run', agentId: 'a', agentName: 'Coder' })),
  }
  assert.equal(proposal.errors.length, 0)
  assert.equal(proposal.files.length, 1)
  assert.equal(proposal.files[0].originalHash, hashText(original))
  await applyProposal(proposal)
  assert.equal(proposal.status, 'applied')
  assert.match(await fs.readFile(path.join(root, 'src/count.js'), 'utf8'), /export const count = 2/)
  assert.deepEqual(proposal.appliedFiles, ['src/count.js'])
})

test('an external file change is detected and no conflict file is overwritten', async () => {
  const root = await tempDir()
  await writeTree(root, { 'src/count.js': original })
  const parsed = { files: [{ path: 'src/count.js', edits: [{ search: 'count = 1', replace: 'count = 2' }] }] }
  const proposal = {
    id: 'prop_conflict', status: 'pending', projectRoot: root,
    ...(await prepareProposal({ projectRoot: root, parsed, taskId: 't', runId: 'r', agentId: 'a', agentName: 'Coder' })),
  }
  await fs.writeFile(path.join(root, 'src/count.js'), `${original}\n// user edit\n`, 'utf8')
  await assert.rejects(() => applyProposal(proposal), error => error.code === 'conflict')
  assert.equal(proposal.status, 'pending')
  assert.equal(await fs.readFile(path.join(root, 'src/count.js'), 'utf8'), `${original}\n// user edit\n`)
})

test('ambiguous searches, traversal and duplicate paths invalidate the batch', async () => {
  const root = await tempDir()
  await writeTree(root, { 'src/count.js': 'const x = 1\nconst x = 1\n', 'src/other.js': 'export const other = true\n' })
  const ambiguous = await prepareProposal({
    projectRoot: root, taskId: 't', runId: 'r', agentId: 'a', agentName: 'Coder',
    parsed: { files: [{ path: 'src/count.js', edits: [{ search: 'const x = 1', replace: 'const x = 2' }] }] },
  })
  assert.equal(ambiguous.files.length, 0)
  assert.match(ambiguous.errors[0], /matched 2 times/)
  const traversal = await prepareProposal({
    projectRoot: root, taskId: 't', runId: 'r', agentId: 'a', agentName: 'Coder',
    parsed: { files: [{ path: '../outside.js', edits: [{ search: 'x', replace: 'y' }] }] },
  })
  assert.equal(traversal.files.length, 0)
  assert.match(traversal.errors[0], /traversal/)
  const duplicate = await prepareProposal({
    projectRoot: root, taskId: 't', runId: 'r', agentId: 'a', agentName: 'Coder',
    parsed: { files: [
      { path: 'src/other.js', edits: [{ search: 'other = true', replace: 'other = false' }] },
      { path: 'src/other.js', edits: [{ search: 'other = true', replace: 'other = true' }] },
    ] },
  })
  assert.equal(duplicate.files.length, 0)
  assert.match(duplicate.errors[0], /same file/)
})

test('CRLF files accept LF edit snippets and preserve CRLF', async () => {
  const root = await tempDir()
  const crlf = 'const one = 1\r\nconst two = 2\r\n'
  await writeTree(root, { 'src/crlf.js': crlf })
  const proposal = {
    id: 'p', status: 'pending', projectRoot: root,
    ...(await prepareProposal({
      projectRoot: root, taskId: 't', runId: 'r', agentId: 'a', agentName: 'Coder',
      parsed: { files: [{ path: 'src/crlf.js', edits: [{ search: 'const one = 1\nconst two = 2', replace: 'const one = 4\nconst two = 2' }] }] },
    })),
  }
  assert.equal(proposal.errors.length, 0)
  await applyProposal(proposal)
  assert.equal(await fs.readFile(path.join(root, 'src/crlf.js'), 'utf8'), 'const one = 4\r\nconst two = 2\r\n')
})

test('a failed second write restores the already written first file', async () => {
  const root = await tempDir()
  await writeTree(root, { 'a.txt': 'alpha\n', 'b.txt': 'beta\n' })
  const proposal = {
    id: 'rollback', status: 'pending', projectRoot: root,
    ...(await prepareProposal({
      projectRoot: root, taskId: 't', runId: 'r', agentId: 'a', agentName: 'Coder',
      parsed: { files: [
        { path: 'a.txt', edits: [{ search: 'alpha', replace: 'ALPHA' }] },
        { path: 'b.txt', edits: [{ search: 'beta', replace: 'BETA' }] },
      ] },
    })),
  }
  let writes = 0
  const writeText = async (absolute, content) => {
    writes++
    if (writes === 2) throw new Error('disk refused second write')
    await fs.writeFile(absolute, content, 'utf8')
  }
  // The aborting write counts as attempt 2; rollback calls succeed because only
  // the exact second call is configured to fail.
  await assert.rejects(() => applyProposal(proposal, { writeText }), /restored where possible/)
  assert.equal(await fs.readFile(path.join(root, 'a.txt'), 'utf8'), 'alpha\n')
  assert.equal(await fs.readFile(path.join(root, 'b.txt'), 'utf8'), 'beta\n')
})
