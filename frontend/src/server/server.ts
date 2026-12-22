// The web-mode HTTP server: the built frontend, one JSON endpoint per backend call
// (POST /api/<name>, body = the argument list), Server-Sent Events for docs:changed, and
// /doc/ for images, /evidence/ for a ticket's factory evidence (ticket 39). Node built-ins only.
import { createServer as createHttpServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { createConnection } from 'node:net'
import type { AddressInfo } from 'node:net'
import { readFile, realpath, stat } from 'node:fs/promises'
import path from 'node:path'
import { DOC_PREFIX, serveDocAsset } from './assets'
import { CHANGED_EVENT, DocsService, defaultCacheDir, type ChangeSet } from './docs'
import { EVIDENCE_PREFIX, listEvidence, serveEvidence, type EvidenceDeps } from './evidence'
import { within } from './paths'
import { SECURITY_HEADERS, checkOrigin, isLocalRequest, ipv4Addresses, REMOTE_API_ALLOWLIST } from './security'
import { settingsPath } from './settings'
import { ShellService } from './shell'

export interface Options {
  /** the built frontend (index.html and assets/) */
  distDir: string
  /** a docs folder or repo root, applied in memory only (never written to settings.json) */
  docs?: string
  /** the evidence root, applied in memory only like `docs` (ticket 39) */
  evidence?: string
  /** 0 picks a free port */
  port?: number
  lan?: boolean
  settingsFile?: string
  cacheDir?: string
  /** watcher debounce, for tests */
  timing?: { quiet: number; max: number }
}

export interface Running {
  port: number
  /** the URL to open on this PC */
  url: string
  /** one URL for each non-internal IPv4 interface when --lan is on */
  lanUrls: string[]
  /** the names of the API call table, exposed for allowlist coverage tests */
  apiCalls: string[]
  server: Server
  shell: ShellService
  docs: DocsService
  close(): Promise<void>
}

const MAX_BODY = 64 << 20
const MAX_REMOTE_BODY = 4 << 20

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
}

class BadRequest extends Error {}
class PayloadTooLarge extends Error {
  constructor(message: string, readonly closeConnection = false) {
    super(message)
  }
}

export async function start(opts: Options): Promise<Running> {
  const MAX_STREAMS = 4
  const MAX_TOTAL_STREAMS = 60
  const shell = new ShellService(opts.settingsFile ?? settingsPath(), opts.docs, opts.evidence)
  const clients = new Set<{ res: ServerResponse; address: string; local: boolean }>()
  const remoteScans = new Map<string, number>()
  const broadcast = (cs: ChangeSet) => {
    const frame = `event: ${CHANGED_EVENT}\ndata: ${JSON.stringify(cs)}\n\n`
    for (const c of clients) c.res.write(frame)
  }
  const docs = new DocsService(shell.roots, broadcast, opts.cacheDir ?? defaultCacheDir(), opts.timing)
  const distRoot = await realpath(opts.distDir)
  let port = 0
  const evidence: EvidenceDeps = {
    root: shell.evidenceRoot,
    docs: () => {
      const c = shell.getConfig()
      return { docs: shell.roots().docs, repoRoot: c.repoRoot, docsDir: c.docsDir }
    },
    readTicket: (rel) => docs.readFile(rel),
  }

  // One entry per call api.ts makes. Arguments arrive as a JSON array.
  const calls: Record<string, (a: any[]) => unknown> = {
    access: ([local]) => ({ viewOnly: local !== true }),
    getConfig: () => shell.getConfig(),
    setConfig: ([p]) => shell.setConfig(p),
    docsFromCommandLine: () => shell.docsFromCommandLine(),
    getMapFiles: () => shell.getMapFiles(),
    setMapFiles: ([n]) => shell.setMapFiles(n),
    getExcludedFolders: () => shell.getExcludedFolders(),
    setExcludedFolders: ([folders]) => shell.setExcludedFolders(folders),
    getEvidence: () => shell.getEvidence(),
    setEvidence: ([p]) => shell.setEvidence(str(p)),
    evidenceFiles: ([p]) => listEvidence(evidence, str(p)),
    setSidebarWidth: ([w]) => shell.setSidebarWidth(num(w)),
    setPanelWidth: ([w]) => shell.setPanelWidth(num(w)),
    setSidebarCollapsed: ([c]) => shell.setSidebarCollapsed(c === true),
    checkRoot: ([p]) => shell.checkRoot(str(p)),
    checkDocs: ([r, d, roots]) => shell.checkDocs(str(r), str(d), strs(roots)),
    vscodeUrl: ([p, line]) => shell.vscodeUrl(str(p), num(line ?? 0)),
    scan: (args) => docs.scan(scanMtimes(args)),
    rescan: () => docs.rescan(),
    readFile: ([p]) => docs.readFile(str(p)),
    readBatch: ([ps]) => docs.readBatch(strs(ps)),
    loadCache: ([v, local]) => docs.loadCache(str(v), local === true),
    saveCache: ([v, index]) => docs.saveCache(str(v), index).then(() => null),
    // Web mode keeps no WebView2 profile: "Clear data" is the cache only.
    clearData: () => docs.clearCache(),
    logTimings: () => null,
  }
  const apiCalls = Object.keys(calls)

  async function api(req: IncomingMessage, res: ServerResponse, name: string) {
    const local = isLocalRequest(req, port)
    if (!local && !(REMOTE_API_ALLOWLIST as readonly string[]).includes(name)) {
      return json(res, 403, { error: 'Settings can be changed only on the PC that runs Folio.' })
    }
    if (req.method !== 'POST') return text(res, 405, 'POST only', { Allow: 'POST' })
    if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) return text(res, 415, 'JSON only')
    const call = Object.hasOwn(calls, name) ? calls[name] : undefined
    if (!call) return text(res, 404, 'unknown call')
    const address = req.socket.remoteAddress ?? ''
    const countedScan = !local && (name === 'scan' || name === 'rescan')
    if (countedScan) {
      const active = remoteScans.get(address) ?? 0
      if (active >= 2) return json(res, 429, { error: 'too many scan requests from this address' })
      remoteScans.set(address, active + 1)
    }
    try {
      const body = await readBody(req, local ? MAX_BODY : MAX_REMOTE_BODY)
      const args = body === '' ? [] : JSON.parse(body)
      if (!Array.isArray(args)) throw new BadRequest('the body must be a list of arguments')
      const callArgs = name === 'access' ? [local] : name === 'loadCache' ? [args[0], local] : args
      const out = await call(callArgs)
      json(res, 200, out === undefined ? null : out)
    } catch (e) {
      if (e instanceof PayloadTooLarge) {
        if (e.closeConnection) res.setHeader('Connection', 'close')
        return json(res, 413, { error: e.message })
      }
      // The message is what the UI shows (for example Go's "invalid settings: ..." sentence).
      json(res, 400, { error: e instanceof Error ? e.message : String(e) })
    } finally {
      if (countedScan) {
        const active = (remoteScans.get(address) ?? 1) - 1
        if (active === 0) remoteScans.delete(address)
        else remoteScans.set(address, active)
      }
    }
  }

  function events(req: IncomingMessage, res: ServerResponse) {
    if (req.method !== 'GET') return text(res, 405, 'GET only', { Allow: 'GET' })
    const address = req.socket.remoteAddress ?? ''
    const local = isLocalRequest(req, port)
    if (!local && [...clients].filter((c) => !c.local).length >= MAX_TOTAL_STREAMS)
      return text(res, 503, 'too many event streams')
    const limitReached = local
      ? [...clients].filter((c) => c.local).length >= MAX_STREAMS
      : [...clients].filter((c) => !c.local && c.address === address).length >= MAX_STREAMS
    if (limitReached) {
      const oldest = [...clients].find((c) => local ? c.local : !c.local && c.address === address)
      if (oldest) {
        clients.delete(oldest)
        oldest.res.write('event: folio:replaced\ndata: {}\n\n')
        oldest.res.end()
      }
    }
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' })
    res.write(': folio\n\n')
    const client = { res, address, local }
    clients.add(client)
    const ping = setInterval(() => res.write(': ping\n\n'), 20_000)
    res.on('close', () => {
      clearInterval(ping)
      clients.delete(client)
    })
  }

  async function serveStatic(req: IncomingMessage, res: ServerResponse, rawPath: string) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return text(res, 405, 'read-only', { Allow: 'GET, HEAD' })
    let rel: string
    try {
      rel = decodeURIComponent(rawPath)
    } catch {
      return text(res, 404, 'not found')
    }
    if (rel.includes('\0') || rel.includes('\\') || rel.includes(':') || rel.split('/').includes('..')) return text(res, 404, 'not found')
    if (rel.endsWith('/')) rel += 'index.html'
    try {
      const full = path.join(distRoot, rel)
      const real = await realpath(full)
      if (!within(distRoot, real) || !(await stat(real)).isFile()) return text(res, 404, 'not found')
      const body = await readFile(real)
      res.writeHead(200, {
        'Content-Type': TYPES[path.extname(real).toLowerCase()] ?? 'application/octet-stream',
        'Content-Length': body.length,
        'Cache-Control': 'no-cache',
      })
      res.end(req.method === 'HEAD' ? undefined : body)
    } catch {
      text(res, 404, 'not found')
    }
  }

  async function handle(req: IncomingMessage, res: ServerResponse) {
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v)
    // Not the parsed URL: it would collapse "/doc/a/../../x" before the path rules see it.
    const target = req.url ?? '/'
    const q = target.indexOf('?')
    const rawPath = q < 0 ? target : target.slice(0, q)
    const origin = checkOrigin(req, port, rawPath, opts.lan)
    if (!origin.ok) return text(res, origin.status, origin.message)

    // A browser normalizes backslashes, but raw paths must never be treated as redirects or paths.
    if (!rawPath.startsWith('/') || rawPath.startsWith('//') || rawPath.includes('\\')) return text(res, 400, 'bad request')

    if (rawPath === '/api/events') return events(req, res)
    if (rawPath.startsWith('/api/')) return api(req, res, rawPath.slice(5))
    if (rawPath.startsWith(DOC_PREFIX))
      return serveDocAsset(req, res, rawPath, shell.roots().docs, shell.getExcludedFolders())
    if (rawPath.startsWith(EVIDENCE_PREFIX)) return serveEvidence(req, res, rawPath, evidence)
    return serveStatic(req, res, rawPath)
  }

  const server = createHttpServer((req, res) => {
    handle(req, res).catch(() => {
      if (!res.headersSent) text(res, 500, 'server error')
      else res.destroy()
    })
  })
  const fixedPort = opts.port
  if (fixedPort !== undefined && fixedPort > 0) await assertPortAvailable(fixedPort)
  await new Promise<void>((ok, fail) => {
    server.once('error', fail)
    server.listen(opts.port ?? 0, opts.lan ? '0.0.0.0' : '127.0.0.1', ok)
  })
  port = (server.address() as AddressInfo).port

  return {
    port,
    url: `http://127.0.0.1:${port}/`,
    lanUrls: opts.lan ? ipv4Addresses().map((address) => `http://${address}:${port}/`) : [],
    apiCalls,
    server,
    shell,
    docs,
    async close() {
      docs.shutdown()
      for (const c of clients) c.res.end()
      clients.clear()
      await new Promise<void>((ok) => {
        server.close(() => ok())
        server.closeAllConnections()
      })
    },
  }
}

function text(res: ServerResponse, status: number, body: string, extra: Record<string, string> = {}) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...extra })
  res.end(body)
}

function assertPortAvailable(port: number): Promise<void> {
  return new Promise((ok, fail) => {
    const socket = createConnection({ host: '127.0.0.1', port })
    const occupied = () => {
      socket.destroy()
      fail(Object.assign(new Error(`port ${port} is already in use`), { code: 'EADDRINUSE' }))
    }
    socket.once('connect', occupied)
    socket.once('error', (err: NodeJS.ErrnoException) => {
      socket.destroy()
      if (err.code === 'ECONNREFUSED') ok()
      else fail(err)
    })
    socket.setTimeout(500, occupied)
  })
}

function json(res: ServerResponse, status: number, value: unknown) {
  const body = JSON.stringify(value)
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body), 'Cache-Control': 'no-store' })
  res.end(body)
}

function readBody(req: IncomingMessage, maxBody: number): Promise<string> {
  const contentLength = req.headers['content-length']
  if (contentLength !== undefined && Number(contentLength) > maxBody) throw new PayloadTooLarge('request too large', true)
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let n = 0
    let tooLarge = false
    req.on('data', (chunk: Buffer) => {
      if (tooLarge) return
      n += chunk.length
      if (n > maxBody) {
        tooLarge = true
        chunks.length = 0
        reject(new PayloadTooLarge('request too large', true))
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (!tooLarge) resolve(Buffer.concat(chunks, n).toString('utf8'))
    })
    req.on('error', (error) => {
      if (!tooLarge) reject(error)
    })
    req.on('aborted', () => {
      if (!tooLarge) reject(new Error('request aborted'))
    })
  })
}

const num = (v: unknown) => {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new BadRequest('expected a number')
  return v
}
const str = (v: unknown) => {
  if (typeof v !== 'string') throw new BadRequest('expected a string')
  return v
}
const strs = (v: unknown) => {
  if (!Array.isArray(v) || v.some((x) => typeof x !== 'string')) throw new BadRequest('expected a list of strings')
  return v as string[]
}
const scanMtimes = (args: unknown[]): Record<string, number> | undefined => {
  if (args.length === 0) return undefined
  const value = args[0]
  if (args.length !== 1 || !value || typeof value !== 'object' || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype)
    throw new BadRequest('expected a plain object of finite mtimes')
  const mtimes: Record<string, number> = {}
  for (const [p, mtime] of Object.entries(value)) {
    if (typeof mtime !== 'number' || !Number.isFinite(mtime)) throw new BadRequest('expected a plain object of finite mtimes')
    mtimes[p] = mtime
  }
  return mtimes
}
