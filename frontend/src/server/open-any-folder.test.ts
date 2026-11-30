// Any local folder opens, and every folder inside it is read. The frozen Go app differs.
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DocsService } from './docs'
import { DRIVE_ROOT_MESSAGE, inspectRoot, ShellService } from './shell'
import * as S from './settings'

let dir: string
beforeEach(() => void (dir = mkdtempSync(path.join(os.tmpdir(), 'folio-any-'))))
afterEach(() => rmSync(dir, { recursive: true, force: true }))

const put = (rel: string, text = '# x\n') => {
  const f = path.join(dir, rel)
  mkdirSync(path.dirname(f), { recursive: true })
  writeFileSync(f, text)
}

describe('inspectRoot opens any local folder (ticket 46)', () => {
  const whole = (abs: string) => ({ ok: true, repoRoot: path.dirname(abs), docsDir: path.basename(abs), suggested: ['.'], message: '' })
  it('a folder of plain notes is read whole', () => {
    put('notes/a.md')
    const abs = path.join(dir, 'notes')
    expect(inspectRoot(abs)).toMatchObject({ ...whole(abs), found: ['.'], folders: [] })
    expect(inspectRoot(dir)).toMatchObject({ ...whole(dir), found: ['.'], folders: ['notes'] })
  })
  it('a project is read from its own folder, not from docs/', () => {
    put('docs/modules/x/map.md')
    put('api/README.md')
    expect(inspectRoot(dir)).toMatchObject({ ...whole(dir), found: ['.'], folders: ['api', 'docs'] })
  })
  it('an empty folder opens', () => {
    expect(inspectRoot(dir)).toMatchObject({ ok: true, found: [], suggested: ['.'], folders: [], message: '' })
  })
  it('not a folder is still refused', () => {
    expect(inspectRoot(path.join(dir, 'nope'))).toMatchObject({ ok: false, message: 'that is not a folder' })
  })
  it('a network path is still refused', () => {
    const unc = String.raw`\\server\share`
    expect(inspectRoot(unc)).toMatchObject({ ok: false, message: S.NETWORK_ROOT_MESSAGE })
    expect(S.rootShapeError(unc)).toBe(S.NETWORK_ROOT_MESSAGE)
  })
  it('a drive root is refused', () => {
    expect(inspectRoot(path.parse(process.cwd()).root)).toMatchObject({ ok: false, message: DRIVE_ROOT_MESSAGE })
  })
  it('a junction or symlink to a drive root is refused', (ctx) => {
    const link = path.join(dir, 'to-root')
    try {
      symlinkSync(path.parse(os.tmpdir()).root, link, 'junction')
    } catch {
      return ctx.skip()
    }
    expect(inspectRoot(link)).toMatchObject({ ok: false, message: DRIVE_ROOT_MESSAGE })
  })
  it('--docs reads every folder of a project and skips node_modules, dot and _ folders', async () => {
    for (const p of ['README.md', 'docs/modules/x/map.md', 'api/notes/a.md', 'node_modules/p/n.md', '.claude/c.md', '_templates/t.md']) put(path.join('proj', p))
    const sh = new ShellService(path.join(dir, 'settings.json'), path.join(dir, 'proj'))
    const docs = new DocsService(sh.roots, null, path.join(dir, 'Folio', 'cache'))
    expect((await docs.scan()).changed).toEqual(['README.md', 'api/notes/a.md', 'docs/modules/x/map.md'])
  })
  it('--docs opens a plain folder', () => {
    put('plain/a.md')
    const sh = new ShellService(path.join(dir, 'settings.json'), path.join(dir, 'plain'))
    expect(sh.roots().roots).toEqual(['.'])
    expect(sh.docsFromCommandLine()).toBe(path.join(dir, 'plain'))
  })
})
