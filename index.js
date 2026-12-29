import path from 'node:path'
import { NextStore, defaultDataDir } from './src/store.js'
import { NextService } from './src/service.js'
import { RuntimeManager } from './src/runtimes.js'
import { createApiHandler, API_PREFIX } from './src/server.js'

export const name = 'dsh-next'
export const inject = ['webServer', 'llm', 'credentials', 'agentDefaultModel']

function resolveDataDir(config) {
  if (config?.dataDir && typeof config.dataDir === 'string') {
    // A relative data directory is resolved against DSH_HOME, never against the
    // current workspace, so profile-wide state cannot be project-local by accident.
    return path.isAbsolute(config.dataDir)
      ? config.dataDir
      : path.join(process.env.DSH_HOME || path.join(process.env.USERPROFILE || '~', '.dsh'), config.dataDir)
  }
  return defaultDataDir()
}

/**
 * Mount the Host half of DSH Next. It owns no session-log event types; its
 * durable state is plugin-local, and its only network surface is the
 * authenticated Next API registered below.
 */
export function apply(ctx, config = {}) {
  const logger = ctx.logger
  const onWarning = message => {
    try { logger?.warn?.(`[dsh-next] ${message}`) } catch {}
  }
  const onError = error => {
    try { logger?.error?.('[dsh-next] %s', error?.stack || error?.message || String(error)) } catch {}
  }
  const store = new NextStore({ dataDir: resolveDataDir(config), onWarning })
  const runtimes = new RuntimeManager()
  const service = new NextService({
    store,
    registry: undefined,
    llm: ctx.llm,
    credentials: ctx.credentials,
    agentDefaultModel: ctx.agentDefaultModel,
    defaultProjectPath: ctx.get?.('workingDirectory')?.defaultDirectory || process.cwd(),
    runtimes,
    onWarning,
  })
  const ready = (async () => {
    await service.initialize()
    logger?.info?.(`[dsh-next] ready — API ${API_PREFIX}, ${store.state.agents.length} agent profile(s)`)
  })()
  ready.catch(error => onError(error))
  const api = createApiHandler(service, { onError })

  ctx.effect(() => {
    const disposeRoute = ctx.webServer.register({
      kind: 'prefix',
      path: API_PREFIX,
      handler: async (req, res, peer) => {
        try {
          await ready
        } catch (error) {
          if (!res.headersSent) {
            res.statusCode = 503
            res.setHeader('content-type', 'application/json; charset=utf-8')
            res.end(JSON.stringify({ error: { code: 'not-ready', message: 'DSH Next is not ready. Check the DSH logs for details.' } }))
          }
          return
        }
        await api(req, res, peer)
      },
    })
    return async () => {
      try { disposeRoute() } catch {}
      await service.dispose()
    }
  })
}
