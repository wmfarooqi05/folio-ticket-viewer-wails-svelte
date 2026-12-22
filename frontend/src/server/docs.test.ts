// What only the Node side needs: the cases the contract suite cannot share with Go (renaming a folder
// that Go's per-directory watcher holds open), and the recovery path after a watcher error.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DocsService, normRoot, type ChangeSet } from './docs'
import { safeJoin } from './paths'

let tmp: string
let docs: string
let svc: DocsService
let events: ChangeSet[]
const ROOTS = ['modules', 'handoffs', 'patterns']

beforeEach(() => {
  tmp = mkdtempSync(path.join(os.tmpdir(), 'folio-docs-'))
  docs = path.join(tmp, 'docs')
  cpSync(path.join(__dirname, '..', '..', '..', 'fixtures', 'docs'), docs, { recursive: true })
  events = []
  svc = new DocsService(
    () => ({ docs, roots: ROOTS, excludedFolders: [] }),
    (cs) => events.push(cs),
    path.join(tmp, 'cache'),
    { quiet: 100, max: 500 },
  )
})
afterEach(() => {
  svc.shutdown()
  rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

const until = async (ok: () => boolean, ms = 3000) => {
  for (const t0 = Date.now(); !ok() && Date.now() - t0 < ms; ) await new Promise((r) => setTimeout(r, 20))
}

// until no change set has arrived for `ms`
const settled = async (ms = 400) => {
  for (let n = -1, t = Date.now(); Date.now() - t < ms; await new Promise((r) => setTimeout(r, 20)))
    if (events.length !== n) (n = events.length), (t = Date.now())
}

describe('watcher', () => {
  it('coalesces rescans that are queued before they start', async () => {
    let release!: () => void
    let entered!: () => void
    let runs = 0
    const started = new Promise<void>((resolve) => (entered = resolve))
    const hold = new Promise<void>((resolve) => (release = resolve))
    svc.testHooks.afterRescanReset = async () => {
      runs++
      if (runs === 1) {
        entered()
        await hold
      }
    }

    const active = svc.rescan()
    await started
    const queued = svc.rescan()
    const duplicate = svc.rescan()
    release()
    await Promise.all([active, queued, duplicate])

    expect(runs).toBe(2)
  })

  it('rejects queued scans instead of starting them after shutdown', async () => {
    let release!: () => void
    let entered!: () => void
    const started = new Promise<void>((resolve) => (entered = resolve))
    const hold = new Promise<void>((resolve) => (release = resolve))
    svc.testHooks.afterRescanReset = async () => {
      entered()
      await hold
    }

    const active = svc.rescan()
    await started
    const queued = svc.scan()
    svc.shutdown()
    release()
    await active

    await expect(queued).rejects.toThrow('shut down')
  })

  it('serializes overlapping scans and rescans without losing the full file list', async () => {
    let release!: () => void
    let reset!: () => void
    const resetStarted = new Promise<void>((resolve) => (reset = resolve))
    const hold = new Promise<void>((resolve) => (release = resolve))
    svc.testHooks.afterRescanReset = async () => {
      reset()
      await hold
    }

    const rescanning = svc.rescan()
    await resetStarted
    const scanning = svc.scan()
    release()
    const [full, next] = await Promise.all([rescanning, scanning])

    expect(full.changed.length).toBe(full.count)
    expect(next.changed.length).toBe(next.count)
  })

  it('reports a renamed folder as removed plus changed', async () => {
    mkdirSync(path.join(docs, 'modules', 'fresh', 'issues'), { recursive: true })
    writeFileSync(path.join(docs, 'modules', 'fresh', 'issues', '01-a.md'), '# a\n')
    const s = await svc.scan()
    await svc.readBatch(s.changed)
    // On a slow runner the OS can still deliver the events for the folder created above after the scan,
    // and they would then show up as a change of modules/fresh/... Let them flush first (quiet is 100 ms).
    await settled()
    events.length = 0
    renameSync(path.join(docs, 'modules', 'fresh'), path.join(docs, 'modules', 'fresher'))
    // the removal and the walk of the new folder may land in one flush or two: look at the union
    const all = () => ({
      removed: [...new Set(events.flatMap((e) => e.removed))],
      changed: [...new Set(events.flatMap((e) => e.changed))],
    })
    await until(() => all().removed.length > 0 && all().changed.includes('modules/fresher/issues/01-a.md'))
    expect(all().removed).toEqual(['modules/fresh/issues/01-a.md'])
    expect(all().changed).toEqual(['modules/fresher/issues/01-a.md'])
  })

  it('broadcasts a scan change and delete after another page reads them', async () => {
    const file = 'modules/one-cash-mover/map.md'
    const full = path.join(docs, 'modules', 'one-cash-mover', 'map.md')
    const first = await svc.scan()
    await svc.readBatch(first.changed)
    await settled()

    events.length = 0
    writeFileSync(full, '# edited before debounce\n')
    const edited = await svc.scan()
    await svc.readBatch(edited.changed)
    expect(edited.changed).toContain(file)
    expect(events.some((event) => event.changed.includes(file))).toBe(true)

    await settled()
    events.length = 0
    rmSync(full)
    const deleted = await svc.scan()
    expect(deleted.removed).toContain(file)
    expect(events.some((event) => event.removed.includes(file))).toBe(true)
  })

  it('returns differences from a warm page cache even after shared stamps are current', async () => {
    const changedPath = 'modules/one-cash-mover/map.md'
    const removedPath = 'modules/one-cash-mover/issues/01-inventory.md'
    const changedFull = path.join(docs, ...changedPath.split('/'))
    const removedFull = path.join(docs, ...removedPath.split('/'))
    const first = await svc.scan()
    const initialBatch = await svc.readBatch(first.changed)
    const cachedMtimes = Object.fromEntries(initialBatch.files.map((file) => [file.path, file.mtime]))
    const oldMtime = cachedMtimes[changedPath]

    writeFileSync(changedFull, '# changed after cache\n')
    const firstPage = await svc.scan()
    expect(firstPage.changed).toEqual([changedPath])
    await svc.readBatch(firstPage.changed)
    rmSync(removedFull)

    const secondPage = await svc.scan({ ...cachedMtimes, [changedPath]: oldMtime - 1 })

    expect(secondPage.changed).toEqual([changedPath])
    expect(secondPage.removed).toContain(removedPath)
  })

  it('treats an event with no file name (events the OS dropped) as an overflow: a full rescan with rescan:true', async () => {
    const s = await svc.scan()
    await svc.readBatch(s.changed)
    writeFileSync(path.join(docs, 'modules', 'one-cash-mover', 'zz-missed.md'), '# z')
    ;(svc as any).watcher.onEvent(path.join(docs, 'modules'), null)
    await until(() => events.some((e) => e.rescan))
    expect(events.find((e) => e.rescan)!.changed).toContain('modules/one-cash-mover/zz-missed.md')
  })

  it('reports every walked file as changed when a read refills stamps during rescan', async () => {
    const first = await svc.scan()
    await svc.readBatch(first.changed)
    let refilled = false
    ;(svc.testHooks as any).afterRescanReset = async () => {
      await svc.readBatch(first.changed)
      refilled = true
    }

    const result = await svc.rescan()

    expect(refilled).toBe(true)
    expect(result.changed).toEqual(first.changed)
    expect(result.removed).toEqual([])
  })

  it('does a full rescan with rescan:true after the watched folder is replaced', async () => {
    const s = await svc.scan()
    await svc.readBatch(s.changed)
    ;(svc as any).watcher.onError() // what an fs.watch error does
    writeFileSync(path.join(docs, 'modules', 'one-cash-mover', 'zz-after-error.md'), '# z\n')
    await until(() => events.some((e) => e.rescan))
    const cs = events.find((e) => e.rescan)!
    expect(cs.changed).toContain('modules/one-cash-mover/zz-after-error.md')
  })

  it('stops reporting after shutdown', async () => {
    await svc.scan()
    svc.shutdown()
    writeFileSync(path.join(docs, 'modules', 'one-cash-mover', 'late.md'), '# late\n')
    await new Promise((r) => setTimeout(r, 400))
    expect(events).toEqual([])
  })
})

describe('cache', () => {
  it('leaves temporary and corrupt cache files untouched for a remote read', async () => {
    const cacheDir = path.join(tmp, 'cache')
    await svc.saveCache('parser', { cached: true })
    const cacheFile = readdirSync(cacheDir).find((name) => name.endsWith('.json'))!
    const cachePath = path.join(cacheDir, cacheFile)
    const tempPath = `${cachePath}.orphan.tmp`
    writeFileSync(cachePath, '{')
    writeFileSync(tempPath, 'unfinished')

    await expect(svc.loadCache('parser', false)).resolves.toBeNull()

    expect(existsSync(cachePath)).toBe(true)
    expect(existsSync(tempPath)).toBe(true)

    await expect(svc.loadCache('parser')).resolves.toBeNull()
    expect(existsSync(cachePath)).toBe(false)
    expect(existsSync(tempPath)).toBe(false)
  })

  it.skipIf(process.platform !== 'win32')('keys the file by the lower-cased, slashed root, like Go', () => {
    expect(normRoot('E:\\Projects\\Docs\\')).toBe('e:/projects/docs')
    expect(normRoot('E:/Projects/Docs')).toBe('e:/projects/docs')
  })
})

describe('safeJoin', () => {
  it('refuses a Windows device name and a segment that cannot be inspected', async () => {
    await expect(safeJoin(docs, 'modules/CON.png')).rejects.toThrow()
    await expect(safeJoin(docs, 'modules/nul')).rejects.toThrow()
    await expect(safeJoin(docs, 'modules/aux.txt')).rejects.toThrow()
  })
  it('allows a path that does not exist yet', async () => {
    await expect(safeJoin(docs, 'modules/not/there.md')).resolves.toBe(path.join(docs, 'modules', 'not', 'there.md'))
  })

  it('allows a missing path under an outside link but checks its real parent for exclusions', async (ctx) => {
    const outside = path.join(tmp, 'outside')
    mkdirSync(path.join(docs, 'modules', 'archive'), { recursive: true })
    mkdirSync(outside, { recursive: true })
    try {
      symlinkSync(outside, path.join(docs, 'modules', 'outside-link'), 'junction')
      symlinkSync(path.join(docs, 'modules', 'archive'), path.join(docs, 'modules', 'archive-link'), 'junction')
    } catch {
      return ctx.skip()
    }

    await expect(safeJoin(docs, 'modules/outside-link/missing.md', ['outside'])).resolves.toBe(
      path.join(docs, 'modules', 'outside-link', 'missing.md'),
    )
    await expect(safeJoin(docs, 'modules/archive-link/missing.md', ['archive'])).rejects.toThrow('excluded folder')
  })
})
