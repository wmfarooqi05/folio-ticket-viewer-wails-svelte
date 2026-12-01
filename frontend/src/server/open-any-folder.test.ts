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

describe('hidden folders added by hand', () => {
  const project = () => {
    for (const p of ['README.md', '.factory/a.md', '.factory/.inner/b.md', '.factory/node_modules/n.md', '.other/c.md']) put(path.join('proj', p))
    return path.join(dir, 'proj')
  }
  const save = (docsRoots: string[]) => {
    const file = path.join(dir, 'settings.json')
    new ShellService(file).setConfig({ repoRoot: dir, docsDir: 'proj', docsRoots })
    return file
  }
  const cache = () => path.join(dir, 'Folio', 'cache')
  const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

  it('none is read until it is added, and adding one adds only that one', async () => {
    const sh = new ShellService(path.join(dir, 'settings.json'), project())
    expect((await new DocsService(sh.roots, null, cache()).scan()).changed).toEqual(['README.md'])
    sh.setConfig({ docsRoots: ['.', '.factory'] })
    expect((await new DocsService(sh.roots, null, cache()).scan()).changed).toEqual(['.factory/a.md', 'README.md'])
  })

  it('an added one is kept when its folder is opened again', () => {
    const proj = project()
    const sh = new ShellService(save(['.', '.factory']), proj)
    expect(sh.roots().roots).toEqual(['.', '.factory'])
    expect(sh.checkRoot(proj)).toMatchObject({ found: ['.', '.factory'], suggested: ['.', '.factory'] })
  })

  it('is not carried to a folder that does not have it, and other saved roots are not kept', () => {
    project()
    put('plain/specs/s.md')
    expect(new ShellService(save(['.', '.factory']), path.join(dir, 'plain')).roots().roots).toEqual(['.'])
    expect(inspectRoot(path.join(dir, 'plain'), ['specs', '..', '.factory']).suggested).toEqual(['.'])
  })

  it('is watched beside the whole folder, while other hidden folders are not', async () => {
    const proj = project()
    const sh = new ShellService(save(['.', '.factory']), proj)
    const seen: string[] = []
    const docs = new DocsService(sh.roots, (cs) => seen.push(...cs.changed), cache(), { quiet: 100, max: 500 })
    try {
      await docs.scan()
      await wait(300)
      for (const p of ['.factory/new.md', '.factory/.inner/new.md', '.factory/node_modules/new.md', '.other/new.md', 'new.md']) put(path.join('proj', p))
      for (const t0 = Date.now(); !(seen.includes('new.md') && seen.includes('.factory/new.md')) && Date.now() - t0 < 5000; ) await wait(20)
      await wait(400)
      expect(seen).toContain('.factory/new.md')
      expect(seen).toContain('new.md')
      expect(seen.filter((p) => p.includes('.inner/') || p.includes('node_modules') || p.startsWith('.other'))).toEqual([])
    } finally {
      docs.shutdown()
    }
  })
})
