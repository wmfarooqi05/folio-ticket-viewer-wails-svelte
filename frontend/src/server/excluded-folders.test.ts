import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { excludedFoldersError, inspectDocs, inspectRoot, ShellService } from './shell'
import { DocsService, type ChangeSet } from './docs'

let dir: string
let file: string
beforeEach(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), 'folio-excluded-'))
  file = path.join(dir, 'settings.json')
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('excluded folders (ticket 49)', () => {
  it('normalises and deduplicates entries, writes only the extra key, and survives reload', () => {
    const shell = new ShellService(file)
    expect(shell.setExcludedFolders([' archive\\ ', './Modules//old/', 'ARCHIVE', 'modules/OLD'])).toEqual(['archive', 'Modules/old'])
    expect(JSON.parse(readFileSync(file, 'utf8'))).toHaveProperty('excludedFolders', ['archive', 'Modules/old'])
    expect(shell.getConfig()).not.toHaveProperty('excludedFolders')
    shell.setConfig({ theme: 'dark' })
    expect(JSON.parse(readFileSync(file, 'utf8'))).toHaveProperty('excludedFolders', ['archive', 'Modules/old'])
    expect(new ShellService(file).getExcludedFolders()).toEqual(['archive', 'Modules/old'])
  })

  it('allows clearing the setting by removing its extra key', () => {
    const shell = new ShellService(file)
    shell.setExcludedFolders(['archive'])
    expect(shell.setExcludedFolders([])).toEqual([])
    expect(JSON.parse(readFileSync(file, 'utf8'))).not.toHaveProperty('excludedFolders')
  })

  it.each([
    [Array.from({ length: 51 }, (_, i) => `folder${i}`), 'at most 50 folders'],
    [['a'.repeat(201)], `"${'a'.repeat(201)}" is too long`],
    [['/absolute'], '"/absolute" must be a relative folder inside the docs folder'],
    [['C:/absolute'], '"C:/absolute" must be a relative folder inside the docs folder'],
    [['a/./b'], '"a/./b" must not contain . or .. parts'],
    [['a/../b'], '"a/../b" must not contain . or .. parts'],
    [[''], 'a folder entry must not be empty'],
    [['   '], 'a folder entry must not be empty'],
    [['./'], '"./" must not be empty or the docs folder itself'],
    [['.'], '"." must not be empty or the docs folder itself'],
    [['archive\n'], '"archive\n" has a control character'],
    [['\tarchive'], '"\tarchive" has a control character'],
    [['a\u0001b'], '"a\u0001b" has a control character'],
    [['bad?name'], `"bad?name" has a character a folder name can't have`],
    [null, 'must be a list of folders'],
    [['valid', 1], 'must be a list of folders'],
  ])('refuses %j with a clear message and writes nothing', (entries, message) => {
    expect(excludedFoldersError(entries)).toBe(message)
    const shell = new ShellService(file)
    expect(() => shell.setExcludedFolders(entries)).toThrow(`excluded folders: ${message}`)
    expect(existsSync(file)).toBe(false)
  })

  it('loads a bad saved value as empty and reports a warning without rewriting it', () => {
    writeFileSync(file, JSON.stringify({ v: 1, excludedFolders: ['../outside'] }))
    const shell = new ShellService(file)
    expect(shell.getExcludedFolders()).toEqual([])
    expect(shell.loadWarnings.some((warning) => warning.includes('excludedFolders') && warning.includes('. or ..'))).toBe(true)
    expect(JSON.parse(readFileSync(file, 'utf8')).excludedFolders).toEqual(['../outside'])
  })

  it('matches folder names at every depth and paths from the docs folder, but not a file name or similar folder', async () => {
    const docs = path.join(dir, 'docs')
    const files: Record<string, string> = {
      'modules/archive/one.md': '# one',
      'modules/deep/ARCHIVE/two.md': '# two',
      'modules/archiveish/three.md': '# three',
      'modules/old/four.md': '# four',
      'modules/other/modules/old/five.md': '# five',
      'modules/foo.md': '# file name is not a folder',
    }
    for (const [rel, text] of Object.entries(files)) {
      const full = path.join(docs, rel)
      mkdirSync(path.dirname(full), { recursive: true })
      writeFileSync(full, text)
    }
    const service = new DocsService(
      () => ({ docs, roots: ['modules'], excludedFolders: ['archive', 'modules/old', 'foo'] }),
      null,
      path.join(dir, 'cache'),
    )
    try {
      const result = await service.scan()
      expect(result.changed).toEqual(['modules/archiveish/three.md', 'modules/foo.md', 'modules/other/modules/old/five.md'])
    } finally {
      service.shutdown()
    }
  })

  it('omits excluded folders during folder discovery', () => {
    const docs = path.join(dir, 'docs')
    mkdirSync(path.join(docs, 'modules', 'archive'), { recursive: true })
    mkdirSync(path.join(docs, 'modules', 'open'), { recursive: true })
    writeFileSync(path.join(docs, 'modules', 'archive', 'private.md'), '# private')
    writeFileSync(path.join(docs, 'modules', 'open', 'public.md'), '# public')

    expect(inspectRoot(docs, [], ['archive']).folders).toEqual(['modules'])
    expect(inspectDocs(dir, 'docs', ['modules/archive'], ['modules/archive']).found).toEqual([])
    expect(inspectDocs(dir, 'docs', ['.'], ['archive']).folders).toEqual(['modules'])
  })

  it('refuses readFile in an excluded folder and counts it as missing without failing readBatch', async () => {
    const docs = path.join(dir, 'docs')
    mkdirSync(path.join(docs, 'modules', 'archive'), { recursive: true })
    mkdirSync(path.join(docs, 'modules', 'open'), { recursive: true })
    writeFileSync(path.join(docs, 'modules', 'archive', 'private.md'), '# private')
    writeFileSync(path.join(docs, 'modules', 'open', 'public.md'), '# public')
    const service = new DocsService(
      () => ({ docs, roots: ['modules'], excludedFolders: ['archive'] }),
      null,
      path.join(dir, 'cache'),
    )
    try {
      await expect(service.readFile('modules/archive/private.md')).rejects.toThrow('excluded folder')
      await expect(service.readBatch(['modules/archive/private.md', 'modules/open/public.md'])).resolves.toMatchObject({
        missing: ['modules/archive/private.md'],
        files: [{ path: 'modules/open/public.md', text: '# public' }],
        failed: [],
      })
    } finally {
      service.shutdown()
    }
  })

  it('refuses a vscode link to an excluded folder', async () => {
    const docs = path.join(dir, 'docs')
    mkdirSync(path.join(docs, 'modules', 'archive'), { recursive: true })
    writeFileSync(path.join(docs, 'modules', 'archive', 'private.md'), '# private')
    const shell = new ShellService(file)
    shell.setConfig({ repoRoot: dir, docsDir: 'docs', docsRoots: ['.'] })
    shell.setExcludedFolders(['archive'])
    await expect(shell.vscodeUrl('modules/archive/private.md', 2)).rejects.toThrow('excluded folder')
  })

  it('does not walk a docs root that is itself excluded, including a hidden root', async () => {
    const docs = path.join(dir, 'docs')
    mkdirSync(path.join(docs, 'modules', 'archive'), { recursive: true })
    mkdirSync(path.join(docs, '.private'), { recursive: true })
    writeFileSync(path.join(docs, 'modules', 'archive', 'private.md'), '# private')
    writeFileSync(path.join(docs, '.private', 'private.md'), '# hidden')
    const service = new DocsService(
      () => ({ docs, roots: ['modules/archive', '.private'], excludedFolders: ['archive', '.private'] }),
      null,
      path.join(dir, 'cache'),
    )
    try {
      expect((await service.scan()).changed).toEqual([])
    } finally {
      service.shutdown()
    }
  })

  it('checks a link path against the real docs-relative folder before reading', async (ctx) => {
    const docs = path.join(dir, 'docs')
    const excluded = path.join(docs, 'modules', 'archive')
    mkdirSync(excluded, { recursive: true })
    writeFileSync(path.join(excluded, 'private.md'), '# private')
    try {
      symlinkSync(excluded, path.join(docs, 'modules', 'alias'), 'junction')
    } catch {
      return ctx.skip()
    }
    const service = new DocsService(
      () => ({ docs, roots: ['modules'], excludedFolders: ['archive'] }),
      null,
      path.join(dir, 'cache'),
    )
    try {
      await expect(service.readFile('modules/alias/private.md')).rejects.toThrow('excluded folder')
      await expect(service.readBatch(['modules/alias/private.md'])).resolves.toMatchObject({
        missing: ['modules/alias/private.md'],
        failed: [],
      })
    } finally {
      service.shutdown()
    }
    const rootService = new DocsService(
      () => ({ docs, roots: ['modules/alias'], excludedFolders: ['archive'] }),
      null,
      path.join(dir, 'root-cache'),
    )
    try {
      expect((await rootService.scan()).changed).toEqual([])
    } finally {
      rootService.shutdown()
    }
  })

  it('misses the cache when the excluded folder list changes', async () => {
    const docs = path.join(dir, 'docs')
    mkdirSync(path.join(docs, 'modules', 'old'), { recursive: true })
    writeFileSync(path.join(docs, 'modules', 'old', 'ticket.md'), '# ticket')
    const cache = path.join(dir, 'cache')
    const first = new DocsService(() => ({ docs, roots: ['modules'], excludedFolders: ['archive'] }), null, cache)
    const second = new DocsService(() => ({ docs, roots: ['modules'], excludedFolders: ['old'] }), null, cache)
    try {
      const scan = await first.scan()
      await first.readBatch(scan.changed)
      await first.saveCache('parser', { indexed: true })
      const envelope = JSON.parse(readFileSync(path.join(cache, readdirSync(cache)[0]), 'utf8'))
      expect(envelope.excludedFolders).toEqual(['archive'])
      await expect(second.loadCache('parser')).resolves.toBeNull()
    } finally {
      first.shutdown()
      second.shutdown()
    }
  })

  it('does not save stamps and an index under roots different from the completed scan', async () => {
    const docs = path.join(dir, 'docs')
    mkdirSync(path.join(docs, 'modules', 'archive'), { recursive: true })
    writeFileSync(path.join(docs, 'modules', 'archive', 'private.md'), '# private')
    let roots = { docs, roots: ['modules'], excludedFolders: [] as string[] }
    const cache = path.join(dir, 'stale-cache')
    const first = new DocsService(() => roots, null, cache)
    try {
      const scan = await first.scan()
      expect(scan.changed).toContain('modules/archive/private.md')
      await first.readBatch(scan.changed)
      roots = { ...roots, excludedFolders: ['archive'] }
      await first.saveCache('parser', { indexed: true })

      const fresh = new DocsService(() => roots, null, cache)
      try {
        await expect(fresh.loadCache('parser')).resolves.toBeNull()
      } finally {
        fresh.shutdown()
      }
    } finally {
      first.shutdown()
    }
  })

  it('supersedes a scan when its excluded folder list changes mid-walk', async () => {
    const docs = path.join(dir, 'docs')
    mkdirSync(path.join(docs, 'modules', 'archive'), { recursive: true })
    mkdirSync(path.join(docs, 'modules', 'open'), { recursive: true })
    writeFileSync(path.join(docs, 'modules', 'archive', 'private.md'), '# private')
    writeFileSync(path.join(docs, 'modules', 'open', 'public.md'), '# public')
    let roots = { docs, roots: ['modules'], excludedFolders: ['open'] }
    const service = new DocsService(() => roots, null, path.join(dir, 'cache'))
    try {
      const scanning = service.scan()
      roots = { ...roots, excludedFolders: ['archive'] }
      expect((await scanning).changed).toEqual(['modules/open/public.md'])
    } finally {
      service.shutdown()
    }
  })

  it('keeps watcher edits and new folders under exclusions silent', async () => {
    const docs = path.join(dir, 'docs')
    const excluded = path.join(docs, 'modules', 'archive')
    const included = path.join(docs, 'modules', 'open')
    mkdirSync(excluded, { recursive: true })
    mkdirSync(included, { recursive: true })
    writeFileSync(path.join(excluded, 'existing.md'), '# before')
    writeFileSync(path.join(included, 'public.md'), '# before')
    const events: ChangeSet[] = []
    const service = new DocsService(
      () => ({ docs, roots: ['modules'], excludedFolders: ['archive'] }),
      (change) => events.push(change),
      path.join(dir, 'cache'),
      { quiet: 40, max: 150 },
    )
    try {
      await service.scan()
      await new Promise((resolve) => setTimeout(resolve, 250))
      events.length = 0
      writeFileSync(path.join(excluded, 'existing.md'), '# edited')
      mkdirSync(path.join(docs, 'modules', 'ARCHIVE', 'new'), { recursive: true })
      writeFileSync(path.join(docs, 'modules', 'ARCHIVE', 'new', 'created.md'), '# created')
      writeFileSync(path.join(included, 'public.md'), '# edited')
      for (let n = 0; n < 50 && !events.some((event) => event.changed.includes('modules/open/public.md')); n++)
        await new Promise((resolve) => setTimeout(resolve, 20))
      expect(events.flatMap((event) => event.changed)).toEqual(['modules/open/public.md'])
      expect(events.flatMap((event) => event.removed)).toEqual([])
    } finally {
      service.shutdown()
    }
  })
})
