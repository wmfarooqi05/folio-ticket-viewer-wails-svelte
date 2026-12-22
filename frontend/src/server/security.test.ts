// AC1 and AC4: public local URLs, strict browser checks, and view-only LAN access.
import http from 'node:http'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { start, type Running } from './server'
import { CSP, isLoopbackAddress, REMOTE_API_ALLOWLIST, REMOTE_API_REFUSED, SECURITY_HEADERS } from './security'

let tmp: string
let srv: Running
let lanSrv: Running
let docs: string

interface Res {
  status: number
  headers: http.IncomingHttpHeaders
  body: string
}

/** A request with the headers exactly as given: Node sets Host itself unless it is passed. */
function req(
  p: string,
  headers: Record<string, string> = {},
  method = 'GET',
  body?: string,
  port = srv.port,
  host = '127.0.0.1',
): Promise<Res> {
  return new Promise((ok, fail) => {
    let responseReceived = false
    const r = http.request({ host, port, path: p, method, headers }, (res) => {
      responseReceived = true
      const chunks: Buffer[] = []
      res.on('data', (c: Buffer) => chunks.push(c))
      res.on('end', () => ok({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }))
    })
    r.on('error', (error) => {
      if (!responseReceived) fail(error)
    })
    r.end(body)
  })
}
const lanAddress = Object.values(os.networkInterfaces())
  .flat()
  .find((i) => i && i.family === 'IPv4' && !i.internal)?.address

beforeAll(async () => {
  tmp = mkdtempSync(path.join(os.tmpdir(), 'folio-sec-'))
  const dist = path.join(tmp, 'dist')
  mkdirSync(dist)
  writeFileSync(path.join(dist, 'index.html'), '<!doctype html><title>folio</title>')
  writeFileSync(path.join(tmp, 'secret.txt'), 'top secret')
  docs = path.join(tmp, 'repo', 'docs')
  cpSync(path.join(__dirname, '..', '..', '..', 'fixtures', 'docs'), docs, { recursive: true })
  mkdirSync(path.join(docs, 'modules', 'img'), { recursive: true })
  writeFileSync(path.join(docs, 'modules', 'img', 'a.png'), 'png')
  writeFileSync(path.join(docs, 'modules', 'img', 'CON.png'), 'png')
  srv = await start({ distDir: dist, docs, settingsFile: path.join(tmp, 'settings.json'), cacheDir: path.join(tmp, 'cache') })
  lanSrv = await start({ distDir: dist, docs, settingsFile: path.join(tmp, 'lan-settings.json'), cacheDir: path.join(tmp, 'lan-cache'), lan: true })
})

afterAll(async () => {
  await srv?.close()
  await lanSrv?.close()
  rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

describe('binding', () => {
  it('listens on 127.0.0.1 without --lan', () => {
    const a = srv.server.address() as net.AddressInfo
    expect(a.address).toBe('127.0.0.1')
    expect(a.family).toBe('IPv4')
  })

  it('does not answer on any other address of this machine', async () => {
    const others = Object.values(os.networkInterfaces())
      .flat()
      .filter((i) => i && i.family === 'IPv4' && !i.internal)
    // all at once: a PC with a VPN or Hyper-V switches has several addresses that drop packets, and
    // one 1.5 s timeout after another would run past the test's 5 s limit
    const codes = await Promise.all(
      others.map(
        (i) =>
          new Promise<[string, string]>((ok) => {
            const s = net.connect({ host: i!.address, port: srv.port, timeout: 1500 })
            s.on('connect', () => (s.destroy(), ok([i!.address, 'connected'])))
            s.on('timeout', () => (s.destroy(), ok([i!.address, 'timeout'])))
            s.on('error', (e: NodeJS.ErrnoException) => ok([i!.address, e.code ?? 'error']))
          }),
      ),
    )
    for (const [address, code] of codes) expect(code, address).not.toBe('connected')
  })

  it('uses a random free port by default and has a token-free URL', () => {
    expect(srv.port).toBeGreaterThan(0)
    expect(srv.url).toBe(`http://127.0.0.1:${srv.port}/`)
  })

  it('refuses a fixed port that already answers on loopback', async () => {
    await expect(
      start({
        distDir: path.join(tmp, 'dist'),
        docs,
        port: srv.port,
        settingsFile: path.join(tmp, 'busy.json'),
        cacheDir: path.join(tmp, 'busy-cache'),
      }),
    ).rejects.toMatchObject({ code: 'EADDRINUSE' })
  })

  it('listens on all IPv4 interfaces with --lan and serves its network URL', async (ctx) => {
    if (!lanAddress) return ctx.skip('no non-internal IPv4 address on this machine')
    const address = lanSrv.server.address() as net.AddressInfo
    expect(address.address).toBe('0.0.0.0')
    expect(lanSrv.lanUrls).toContain(`http://${lanAddress}:${lanSrv.port}/`)
    const page = await req('/', {}, 'GET', undefined, lanSrv.port, lanAddress)
    expect(page.status).toBe(200)
    expect(page.body).toContain('folio')
  })
})

describe('Host header (DNS rebinding)', () => {
  it.each(['evil.example.com', `evil.example.com:${'PORT'}`, 'localhost', '127.0.0.1', '0.0.0.0:PORT', '[::1]:PORT', 'localhost:1', '127.0.0.1.evil.com:PORT'])('rejects Host %j', async (host) => {
    const r = await req('/', { host: host.replace('PORT', String(srv.port)) })
    expect(r.status).toBe(403)
  })

  it.each(['127.0.0.1', 'localhost', 'LOCALHOST'])('accepts %s:<port>', async (h) => {
    const r = await req('/', { host: `${h}:${srv.port}` })
    expect(r.status).toBe(200)
  })

  it('does not accept a network Host without --lan', async () => {
    if (!lanAddress) return
    expect((await req('/', { host: `${lanAddress}:${srv.port}` })).status).toBe(403)
  })

  it('checks Host in LAN mode too', async () => {
    const r = await req('/', { host: 'evil.example.com' }, 'GET', undefined, lanSrv.port)
    expect(r.status).toBe(403)
    if (lanAddress) {
      expect((await req('/', { host: `${lanAddress}:${lanSrv.port}` }, 'GET', undefined, lanSrv.port, lanAddress)).status).toBe(200)
    }
  })
})

describe('open URLs', () => {
  it('serves without a cookie, repeatedly, and ignores old token query links', async () => {
    for (const p of ['/', '/?token=old-bookmark-token', '/?token=anything&keep=1']) {
      const r = await req(p)
      expect(r.status).toBe(200)
      expect(r.body).toContain('folio')
    }
  })

  it('allows cross-site or same-site top-level document navigation', async () => {
    for (const site of ['cross-site', 'same-site']) {
      for (const method of ['GET', 'HEAD']) {
        const r = await req('/', { 'sec-fetch-site': site, 'sec-fetch-mode': 'navigate', 'sec-fetch-dest': 'document' }, method)
        expect(r.status).toBe(200)
      }
    }
  })

  it('keeps cross-site fetches, cross-origin POSTs and wrong Hosts forbidden', async () => {
    expect((await req('/', { 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'cors', 'sec-fetch-dest': 'empty' })).status).toBe(403)
    expect(
      (
        await req(
          '/api/getConfig',
          { 'content-type': 'application/json', origin: 'https://evil.example.com' },
          'POST',
          '[]',
        )
      ).status,
    ).toBe(403)
    expect((await req('/', { host: 'evil.example.com' })).status).toBe(403)
  })

  it('keeps raw backslash and leading double-slash paths refused', async () => {
    for (const p of ['/\\evil.example.com/', '/\\/evil.example.com/', '/a\\b', '//evil.example.com/x']) {
      expect([400, 404], p).toContain((await req(p)).status)
    }
  })
})

describe('cross-site requests', () => {
  it.each(['cross-site', 'same-site'])('rejects Sec-Fetch-Site: %s except for document navigation', async (site) => {
    const fetch = { 'sec-fetch-site': site, 'sec-fetch-mode': 'cors', 'sec-fetch-dest': 'empty' }
    expect((await req('/api/getConfig', { ...fetch, 'content-type': 'application/json' }, 'POST', '[]')).status).toBe(403)
    expect((await req('/api/events', { 'sec-fetch-site': site })).status).toBe(403)
    expect((await req('/doc/modules/img/a.png', fetch)).status).toBe(403)
  })

  it.each(['same-origin', 'none'])('accepts Sec-Fetch-Site: %s', async (site) => {
    expect((await req('/', { 'sec-fetch-site': site })).status).toBe(200)
  })

  it('rejects a foreign Origin on a POST, accepts our own', async () => {
    const json = { 'content-type': 'application/json' }
    expect((await req('/api/getConfig', { ...json, origin: 'https://evil.example.com' }, 'POST', '[]')).status).toBe(403)
    expect((await req('/api/getConfig', { ...json, origin: 'null' }, 'POST', '[]')).status).toBe(403)
    expect((await req('/api/getConfig', { ...json, origin: `http://127.0.0.1:${srv.port}` }, 'POST', '[]')).status).toBe(200)
  })

  it('wants JSON for a call, and POST only', async () => {
    expect((await req('/api/getConfig', { 'content-type': 'text/plain' }, 'POST', '[]')).status).toBe(415)
    expect((await req('/api/getConfig')).status).toBe(405)
    expect((await req('/api/nope', { 'content-type': 'application/json' }, 'POST', '[]')).status).toBe(404)
    expect((await req('/api/constructor', { 'content-type': 'application/json' }, 'POST', '[]')).status).toBe(404)
  })
})

describe('remote API access', () => {
  it('counts remote request bytes against the 4 MiB limit', async (ctx) => {
    if (!lanAddress) return ctx.skip('no non-internal IPv4 address on this machine')
    const body = `["${'x'.repeat((4 << 20) + 1)}"]`
    const remoteHeaders = { 'content-type': 'application/json', host: `${lanAddress}:${lanSrv.port}`, 'transfer-encoding': 'chunked' }
    const status = await req('/api/getConfig', remoteHeaders, 'POST', body, lanSrv.port).then(
      (response) => response.status,
      () => 0,
    )
    expect([0, 413]).toContain(status)
  })

  it('keeps the local request body limit at 64 MiB', async () => {
    const body = `["${'x'.repeat((4 << 20) + 1)}"]`
    const local = await req('/api/getConfig', { 'content-type': 'application/json' }, 'POST', body)
    expect(local.status).toBe(200)
  })

  it('rejects a remote Content-Length over 4 MiB before reading', async (ctx) => {
    if (!lanAddress) return ctx.skip('no non-internal IPv4 address on this machine')
    const remoteHeaders = { 'content-type': 'application/json', host: `${lanAddress}:${lanSrv.port}` }
    const declaredTooLarge = await req(
      '/api/getConfig',
      { ...remoteHeaders, 'content-length': String((4 << 20) + 1) },
      'POST',
      undefined,
      lanSrv.port,
    )
    expect(declaredTooLarge.status).toBe(413)
  })

  it('validates the optional scan page cache map', async () => {
    const json = { 'content-type': 'application/json' }
    for (const body of ['[null]', '[[]]', '[{"path":"not a number"}]', '[{},{}]']) {
      const response = await req('/api/scan', json, 'POST', body)
      expect(response.status, body).toBe(400)
      expect(JSON.parse(response.body)).toHaveProperty('error')
    }
    expect((await req('/api/scan', json, 'POST', '[{"modules/a.md":12}]')).status).toBe(200)
  })

  it('does not let a remote cache read sweep or unlink cache files', async (ctx) => {
    if (!lanAddress) return ctx.skip('no non-internal IPv4 address on this machine')
    const cacheDir = path.join(tmp, 'lan-cache')
    await lanSrv.docs.saveCache('parser', { cached: true })
    const cacheName = readdirSync(cacheDir).find((name) => name.endsWith('.json'))!
    const cachePath = path.join(cacheDir, cacheName)
    const tempPath = `${cachePath}.unfinished.tmp`
    writeFileSync(cachePath, '{')
    writeFileSync(tempPath, 'unfinished')
    const remote = await req(
      '/api/loadCache',
      { 'content-type': 'application/json', host: `${lanAddress}:${lanSrv.port}` },
      'POST',
      '["parser"]',
      lanSrv.port,
    )

    expect(remote.status).toBe(200)
    expect(existsSync(cachePath)).toBe(true)
    expect(existsSync(tempPath)).toBe(true)

    const local = await req(
      '/api/loadCache',
      { 'content-type': 'application/json', host: `127.0.0.1:${lanSrv.port}` },
      'POST',
      '["parser"]',
      lanSrv.port,
    )
    expect(local.status).toBe(200)
    expect(existsSync(cachePath)).toBe(false)
    expect(existsSync(tempPath)).toBe(false)
  })

  it('rejects a third waiting or running scan from one remote address', async (ctx) => {
    if (!lanAddress) return ctx.skip('no non-internal IPv4 address on this machine')
    let release!: () => void
    let entered!: () => void
    const started = new Promise<void>((resolve) => (entered = resolve))
    const hold = new Promise<void>((resolve) => (release = resolve))
    const previous = lanSrv.docs.testHooks.afterRescanReset
    lanSrv.docs.testHooks.afterRescanReset = async () => {
      entered()
      await hold
    }

    try {
      const post = (name: string) =>
        req(
          `/api/${name}`,
          { 'content-type': 'application/json', host: `${lanAddress}:${lanSrv.port}` },
          'POST',
          '[]',
          lanSrv.port,
        )
      const first = post('rescan')
      await started
      const second = post('scan')
      await new Promise((resolve) => setTimeout(resolve, 50))
      const thirdPending = post('rescan')

      release()
      const [firstResult, secondResult, third] = await Promise.all([first, second, thirdPending])
      expect(firstResult.status).toBe(200)
      expect(secondResult.status).toBe(200)
      expect(third.status).toBe(429)
      expect(JSON.parse(third.body)).toHaveProperty('error')
    } finally {
      release()
      lanSrv.docs.testHooks.afterRescanReset = previous
    }
  })

  it('classifies every server call as allowed or refused', async (ctx) => {
    if (!lanAddress) return ctx.skip('no non-internal IPv4 address on this machine')
    const names = new Set<string>(lanSrv.apiCalls)
    const allowed = new Set<string>(REMOTE_API_ALLOWLIST)
    const refused = new Set<string>(REMOTE_API_REFUSED)
    expect(allowed.size + refused.size).toBe(names.size)
    expect(new Set([...allowed, ...refused])).toEqual(names)
    for (const name of allowed) expect(refused.has(name), name).toBe(false)

    for (const name of names) {
      const body = allowed.has(name) ? '[]' : '{'
      const r = await req(`/api/${name}`, { 'content-type': 'application/json' }, 'POST', body, lanSrv.port, lanAddress)
      if (allowed.has(name)) expect(r.status, name).not.toBe(403)
      else {
        expect(r.status, name).toBe(403)
        expect(JSON.parse(r.body)).toMatchObject({ error: 'Settings can be changed only on the PC that runs Folio.' })
      }
    }
  })

  it('uses the socket address for viewOnly and allows remote reads only', async (ctx) => {
    if (!lanAddress) return ctx.skip('no non-internal IPv4 address on this machine')
    const access = await req(
      '/api/access',
      { 'content-type': 'application/json', 'x-forwarded-for': '127.0.0.1' },
      'POST',
      '[]',
      lanSrv.port,
      lanAddress,
    )
    expect(access.status).toBe(200)
    expect(JSON.parse(access.body)).toEqual({ viewOnly: true })
    const config = await req('/api/getConfig', { 'content-type': 'application/json' }, 'POST', '[]', lanSrv.port, lanAddress)
    expect(config.status).toBe(200)
    const denied = await req('/api/setConfig', { 'content-type': 'application/json' }, 'POST', '[{}]', lanSrv.port, lanAddress)
    expect(denied.status).toBe(403)
  })

  it('serves remote docs and images and sends live updates', async (ctx) => {
    if (!lanAddress) return ctx.skip('no non-internal IPv4 address on this machine')
    const json = { 'content-type': 'application/json' }
    const board = await req(
      '/api/readFile',
      json,
      'POST',
      '["modules/cash-handling-workflow/map.md"]',
      lanSrv.port,
      lanAddress,
    )
    expect(board.status).toBe(200)
    expect(JSON.parse(board.body)).toContain('| # | Ticket |')
    expect((await req('/doc/modules/img/a.png', {}, 'GET', undefined, lanSrv.port, lanAddress)).status).toBe(200)
    expect((await req('/api/scan', json, 'POST', '[]', lanSrv.port, lanAddress)).status).toBe(200)

    const file = path.join(docs, 'modules', 'cash-handling-workflow', 'map.md')
    const original = readFileSync(file, 'utf8')
    const update = await new Promise<string>((resolve, reject) => {
      const request = http.get({ host: lanAddress, port: lanSrv.port, path: '/api/events' }, (response) => {
        if (response.statusCode !== 200) {
          response.resume()
          reject(new Error(`event stream returned ${response.statusCode}`))
          return
        }
        response.setEncoding('utf8')
        let received = ''
        const timeout = setTimeout(() => {
          response.destroy()
          reject(new Error('timed out waiting for a remote docs update'))
        }, 3000)
        response.on('data', (chunk: string) => {
          received += chunk
          if (received.includes('event: docs:changed')) {
            clearTimeout(timeout)
            response.destroy()
            resolve(received)
          }
        })
        response.on('error', (error) => {
          clearTimeout(timeout)
          reject(error)
        })
        writeFileSync(file, `${original}\n<!-- remote update -->\n`)
      })
      request.on('error', reject)
    })
    expect(update).toContain('modules/cash-handling-workflow/map.md')
  })

  it('reports the loopback socket as local', async () => {
    const access = await req('/api/access', { 'content-type': 'application/json', 'x-forwarded-for': '192.168.1.2' }, 'POST', '[]')
    expect(access.status).toBe(200)
    expect(JSON.parse(access.body)).toEqual({ viewOnly: false })

    if (!lanAddress) return
    const rebound = await req(
      '/api/access',
      { 'content-type': 'application/json', host: `${lanAddress}:${lanSrv.port}` },
      'POST',
      '[]',
      lanSrv.port,
    )
    expect(rebound.status).toBe(200)
    expect(JSON.parse(rebound.body)).toEqual({ viewOnly: true })
  })
})

describe('socket locality', () => {
  it.each(['127.0.0.1', '127.8.4.2', '::1', '::ffff:127.0.0.1', '::ffff:7f00:1'])('treats %s as local', (address) => {
    expect(isLoopbackAddress(address)).toBe(true)
  })

  it.each(['192.168.1.4', '::ffff:192.168.1.4', '::2', undefined])('treats %s as remote', (address) => {
    expect(isLoopbackAddress(address)).toBe(false)
  })
})

describe('event streams', () => {
  it('closes the oldest stream when a fifth one opens', async () => {
    const open = () =>
      new Promise<http.IncomingMessage>((ok, fail) => {
        const r = http.get({ host: '127.0.0.1', port: srv.port, path: '/api/events' }, ok)
        r.on('error', fail)
      })
    const streams: http.IncomingMessage[] = []
    const closed: boolean[] = []
    let replaced = ''
    for (let i = 0; i < 5; i++) {
      const res = await open()
      const k = i
      res.on('close', () => (closed[k] = true))
      if (i === 0) res.setEncoding('utf8').on('data', (data: string) => (replaced += data))
      res.resume()
      streams.push(res)
    }
    await new Promise((r) => setTimeout(r, 200))
    expect(closed[0]).toBe(true)
    expect(replaced).toContain('event: folio:replaced')
    expect(closed.slice(1).some(Boolean)).toBe(false)
    for (const r of streams) r.destroy()
  })

  it('keeps loopback stream replacement separate from remote streams', async (ctx) => {
    if (!lanAddress) return ctx.skip('no non-internal IPv4 address on this machine')
    const open = (host: string) =>
      new Promise<http.IncomingMessage>((ok, fail) => {
        const r = http.get(
          { host: '127.0.0.1', port: lanSrv.port, path: '/api/events', headers: { host } },
          ok,
        )
        r.on('error', fail)
      })
    const local = await Promise.all(Array.from({ length: 4 }, () => open(`127.0.0.1:${lanSrv.port}`)))
    const remote = await Promise.all(Array.from({ length: 4 }, () => open(`${lanAddress}:${lanSrv.port}`)))
    const closed = new Set<http.IncomingMessage>()
    for (const stream of [...local, ...remote]) {
      stream.on('close', () => closed.add(stream))
      stream.resume()
    }

    const fifthRemote = await open(`${lanAddress}:${lanSrv.port}`)
    fifthRemote.resume()
    await new Promise((resolve) => setTimeout(resolve, 200))

    expect(closed.has(local[0])).toBe(false)
    expect(closed.has(remote[0])).toBe(true)
    for (const stream of [...local, ...remote, fifthRemote]) stream.destroy()
  })

  it('refuses a sixty-first remote stream without evicting existing streams', async (ctx) => {
    if (!lanAddress) return ctx.skip('no non-internal IPv4 address on this machine')
    const streams: http.IncomingMessage[] = []
    const closed = new Set<http.IncomingMessage>()
    const open = (localAddress: string) =>
      new Promise<http.IncomingMessage>((resolve, reject) => {
        const request = http.get(
          {
            host: '127.0.0.1',
            localAddress,
            port: lanSrv.port,
            path: '/api/events',
            headers: { host: `${lanAddress}:${lanSrv.port}` },
          },
          (response) => {
            if (response.statusCode === 200) response.on('close', () => closed.add(response))
            response.resume()
            resolve(response)
          },
        )
        request.on('error', reject)
      })

    try {
      for (let i = 0; i < 60; i++) streams.push(await open(`127.0.0.${2 + Math.floor(i / 4)}`))
    } catch {
      for (const stream of streams) stream.destroy()
      return ctx.skip('this host cannot bind distinct loopback source addresses')
    }

    const refused = await open('127.0.0.17')
    await new Promise((resolve) => setTimeout(resolve, 100))

    expect(streams.every((stream) => stream.statusCode === 200)).toBe(true)
    expect(refused.statusCode).toBe(503)
    expect(closed.size).toBe(0)
    for (const stream of [...streams, refused]) stream.destroy()
  })
})

describe('headers on every response', () => {
  it('sends the CSP and the security headers on pages, errors and API answers', async () => {
    const answers = [
      await req('/'),
      await req('/', { host: 'evil.example.com' }), // 403
      await req('/missing.js'), // 404
      await req('/api/getConfig', { 'content-type': 'application/json' }, 'POST', '[]'),
    ]
    for (const r of answers) {
      for (const [k, v] of Object.entries(SECURITY_HEADERS)) expect(r.headers[k.toLowerCase()], `${r.status} ${k}`).toBe(v)
    }
  })

  it('has the CSP of index.html in its header', () => {
    const html = readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8')
    const meta = /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/.exec(html)![1]
    expect(CSP).toBe(meta)
    expect(SECURITY_HEADERS['Content-Security-Policy'].startsWith(meta)).toBe(true)
  })
})

describe('/doc/ and static paths stay inside their roots', () => {
  it('serves an image and the page, and refuses everything that leaves', async () => {
    expect((await req('/doc/modules/img/a.png')).status).toBe(200)
    const out = [
      '/doc/../secret.txt',
      '/doc/modules/img/../../../../secret.txt',
      '/doc/%2e%2e%2f%2e%2e%2fsecret.txt',
      '/doc/modules/img/a.png::$DATA',
      '/doc/modules/img/CON.png', // a Windows device name
      '/doc/modules/img/%zz.png', // a bad escape
      '/doc/modules/img',
      '/../secret.txt',
      '/%2e%2e/secret.txt',
      '/..%5csecret.txt',
      '/assets/..%2f..%2fsecret.txt',
      '//evil.example.com/x',
    ]
    for (const u of out) {
      const r = await req(u)
      expect([400, 404], u).toContain(r.status)
      expect(r.body, u).not.toContain('top secret')
    }
  })

  it('refuses a symlink that leaves the docs root', async () => {
    try {
      symlinkSync(tmp, path.join(docs, 'modules', 'img', 'out'), 'junction')
    } catch {
      return // no symlinks here: the contract suite covers a real junction on Windows
    }
    writeFileSync(path.join(tmp, 'outside.png'), 'png')
    expect((await req('/doc/modules/img/out/outside.png')).status).toBe(404)
  })

  it('sends the sandbox CSP and nosniff for an SVG', async () => {
    writeFileSync(path.join(docs, 'modules', 'img', 'v.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>')
    const r = await req('/doc/modules/img/v.svg')
    expect(r.status).toBe(200)
    expect(r.headers['content-security-policy']).toBe("default-src 'none'; style-src 'unsafe-inline'; sandbox")
    expect(r.headers['x-content-type-options']).toBe('nosniff')
  })
})
