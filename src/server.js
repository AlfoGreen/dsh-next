import { ValidationError } from './contracts.js'

const API_PREFIX = '/next-api'
const MAX_BODY_BYTES = 2 * 1024 * 1024

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload)
  res.statusCode = statusCode
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.setHeader('x-content-type-options', 'nosniff')
  res.end(body)
}

function requireSameOrigin(req) {
  const origin = req.headers.origin
  if (!origin) return
  let parsed
  try { parsed = new URL(origin) } catch {
    throw new ValidationError('The request origin is invalid.', 'forbidden', 403)
  }
  const host = req.headers['x-forwarded-host'] || req.headers.host
  if (parsed.host !== host) throw new ValidationError('Cross-origin Next requests are not allowed.', 'forbidden', 403)
}

async function readJson(req) {
  const contentType = String(req.headers['content-type'] || '').toLowerCase()
  if (!contentType.startsWith('application/json')) {
    throw new ValidationError('Requests must use application/json.', 'unsupported-media-type', 415)
  }
  const contentLength = Number(req.headers['content-length'] || 0)
  if (contentLength > MAX_BODY_BYTES) throw new ValidationError('The request body is too large.', 'payload-too-large', 413)
  let size = 0
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) throw new ValidationError('The request body is too large.', 'payload-too-large', 413)
    chunks.push(chunk)
  }
  if (size === 0) return {}
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new ValidationError('The request body must be a JSON object.')
    }
    return parsed
  } catch (error) {
    if (error instanceof ValidationError) throw error
    throw new ValidationError('The request body is not valid JSON.')
  }
}

function actionOf(body) {
  if (typeof body.action !== 'string' || !/^[a-z][a-z-]{1,40}$/.test(body.action)) {
    throw new ValidationError('A valid action is required.')
  }
  return body.action
}

export function createApiHandler(service, options = {}) {
  const onError = options.onError || (() => {})
  return async function nextApiHandler(req, res, peer) {
    try {
      if (!peer) {
        sendJson(res, 401, { error: { code: 'unauthorized', message: 'Authentication is required.' } })
        return
      }
      let url
      try { url = new URL(req.url || '/', 'http://dsh-next.local') } catch {
        throw new ValidationError('The request URL is invalid.')
      }
      if (!url.pathname.startsWith(API_PREFIX)) {
        sendJson(res, 404, { error: { code: 'not-found', message: 'Unknown Next endpoint.' } })
        return
      }
      const path = url.pathname.slice(API_PREFIX.length) || '/'
      const method = String(req.method || 'GET').toUpperCase()
      if (method === 'GET' && path === '/health') {
        sendJson(res, 200, { ok: true, name: '@local/dsh-next' })
        return
      }
      if (method === 'GET' && path === '/snapshot') {
        sendJson(res, 200, await service.snapshot())
        return
      }
      if (method === 'GET' && path === '/project/search') {
        const query = url.searchParams.get('q') || ''
        const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit')) || 20))
        sendJson(res, 200, await service.searchProject(query, limit))
        return
      }
      if (method === 'POST' && ['/health', '/snapshot', '/project/search'].includes(path)) {
        sendJson(res, 405, { error: { code: 'method-not-allowed', message: 'This Next endpoint is read-only.' } })
        return
      }
      if (method !== 'POST') {
        sendJson(res, 405, { error: { code: 'method-not-allowed', message: 'Use POST for this Next endpoint.' } })
        return
      }
      requireSameOrigin(req)
      if (req.headers['x-dsh-next'] !== '1') {
        throw new ValidationError('The Next request header is missing.', 'forbidden', 403)
      }
      const body = await readJson(req)
      let result
      if (path === '/connections') {
        const action = actionOf(body)
        if (action === 'create') result = await service.createConnection(body.input)
        else if (action === 'update') result = await service.updateConnection(body.id, body.input)
        else if (action === 'delete') result = await service.deleteConnection(body.id)
        else if (action === 'test') result = await service.testConnectionById(body.id)
        else throw new ValidationError('Unknown connection action.')
      } else if (path === '/agents') {
        const action = actionOf(body)
        if (action === 'create') result = await service.createAgent(body.input)
        else if (action === 'update') result = await service.updateAgent(body.id, body.input)
        else if (action === 'delete') result = await service.deleteAgent(body.id)
        else if (action === 'test') result = await service.testAgentById(body.id)
        else throw new ValidationError('Unknown agent action.')
      } else if (path === '/teams') {
        const action = actionOf(body)
        if (action === 'create') result = await service.createTeam(body.input)
        else if (action === 'update') result = await service.updateTeam(body.id, body.input)
        else if (action === 'delete') result = await service.deleteTeam(body.id)
        else throw new ValidationError('Unknown team action.')
      } else if (path === '/tasks') {
        const action = actionOf(body)
        if (action === 'create') result = await service.createTask(body.input)
        else if (action === 'run') result = await service.startTask(body.id)
        else if (action === 'cancel') result = await service.cancelTask(body.id)
        else if (action === 'delete') result = await service.deleteTask(body.id)
        else throw new ValidationError('Unknown task action.')
      } else if (path === '/proposals') {
        const action = actionOf(body)
        if (action === 'apply') result = await service.applyProposal(body.id)
        else if (action === 'reject') result = await service.rejectProposal(body.id, body.note)
        else throw new ValidationError('Unknown proposal action.')
      } else if (path === '/memory') {
        const action = actionOf(body)
        if (action === 'create') result = await service.createMemory(body.input)
        else if (action === 'update') result = await service.updateMemory(body.id, body.input)
        else if (action === 'delete') result = await service.deleteMemory(body.id)
        else throw new ValidationError('Unknown memory action.')
      } else if (path === '/settings') {
        const action = actionOf(body)
        if (action !== 'update') throw new ValidationError('Unknown settings action.')
        result = await service.updateSettings(body.patch)
      } else if (path === '/project') {
        const action = actionOf(body)
        if (action === 'setPath') result = await service.setProjectPath(body)
        else if (action === 'scan') result = await service.scanProject(Boolean(body.force))
        else throw new ValidationError('Unknown project action.')
      } else {
        sendJson(res, 404, { error: { code: 'not-found', message: 'Unknown Next endpoint.' } })
        return
      }
      const snapshot = await service.snapshot()
      sendJson(res, 200, { result: result ?? null, snapshot })
    } catch (error) {
      const status = Number.isInteger(error?.statusCode) ? error.statusCode : 500
      if (status >= 500) onError(error)
      const payload = {
        error: {
          code: error?.code || (status >= 500 ? 'internal-error' : 'invalid-input'),
          message: status >= 500 && !error?.statusCode ? 'The Next server could not complete the request.' : String(error?.message || 'Request failed.'),
          ...(error?.details ? { details: error.details } : {}),
        },
        ...(status === 409 && error?.message ? { conflict: true } : {}),
      }
      if (!res.headersSent) sendJson(res, status, payload)
      else try { res.end() } catch {}
    }
  }
}

export { API_PREFIX }
