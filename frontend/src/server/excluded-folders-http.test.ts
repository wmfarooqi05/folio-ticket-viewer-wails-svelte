import http from 'node:http'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { start, type Running } from './server'

let tmp: string
let srv: Running
let docs: string

beforeEach(async () => {
  tmp = mkdtempSync(path.join(os.tmpdir(), 'folio-excluded-http-'))
  const dist = path.join(tmp, 'dist')
  docs = path.join(tmp, 'docs')
  mkdirSync(dist)
  mkdirSync(path.join(docs, 'archive'), { recursive: true })
  mkdirSync(path.join(docs, 'open'), { recursive: true })
  writeFileSync(path.join(dist, 'index.html'), '<title>folio</title>')
  writeFileSync(path.join(docs, 'archive', 'image.png'), 'hidden')
  writeFileSync(path.join(docs, 'open', 'image.png'), 'visible')
  writeFileSync(path.join(docs, 'archive', 'private.md'), '# private')
  srv = await start({
    distDir: dist,
    docs,
    settingsFile: path.join(tmp, 'settings.json'),
    cacheDir: path.join(tmp, 'cache'),
  })
})

afterEach(async () => {
  await srv.close()
  rmSync(tmp, { recursive: true, force: true })
})

function request(url: string, method = 'GET', body?: unknown): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port: srv.port,
        path: url,
        method,
        headers: {
          cookie: `folio_session_${srv.port}=${srv.session}`,
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        },
      },
      (res) => {
        const chunks: Buffer[] = []
        res.on('data', (chunk: Buffer) => chunks.push(chunk))
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8') }))
      },
    )
    req.on('error', reject)
    req.end(body === undefined ? undefined : JSON.stringify(body))
  })
}

describe('excluded folders over HTTP', () => {
  it('serves open images but treats an excluded /doc/ image as missing', async () => {
    expect((await request('/doc/open/image.png')).status).toBe(200)
    const saved = await request('/api/setExcludedFolders', 'POST', [['archive']])
    expect(saved).toMatchObject({ status: 200, body: '["archive"]' })
    expect((await request('/doc/archive/image.png')).status).toBe(404)
    expect((await request('/doc/open/image.png')).status).toBe(200)
  })

  it('exposes settings calls separately from config and returns validation errors', async () => {
    expect(await request('/api/getExcludedFolders', 'POST', [])).toMatchObject({ status: 200, body: '[]' })
    expect((await request('/api/setExcludedFolders', 'POST', [['archive']])).body).toBe('["archive"]')
    expect(await request('/api/getExcludedFolders', 'POST', [])).toMatchObject({ status: 200, body: '["archive"]' })
    expect(JSON.parse((await request('/api/getConfig', 'POST', [])).body)).not.toHaveProperty('excludedFolders')
    const invalid = await request('/api/setExcludedFolders', 'POST', [['../outside']])
    expect(invalid.status).toBe(400)
    expect(JSON.parse(invalid.body).error).toContain('excluded folders:')
  })
})
