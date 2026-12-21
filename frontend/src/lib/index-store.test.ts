// Ticket 47: the index cache is keyed by the parser version and the map file names.
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { StartTimings } from './index-engine'
import { live } from './live.svelte'
import { buildIndex } from './parser'

const mocks = vi.hoisted(() => ({
  getConfig: vi.fn(),
  getMapFiles: vi.fn(),
  onDocsChanged: vi.fn(),
  logTimings: vi.fn(),
  createIndexEngine: vi.fn(),
}))
vi.mock('./api', () => ({
  getConfig: mocks.getConfig,
  getMapFiles: mocks.getMapFiles,
  onDocsChanged: mocks.onDocsChanged,
  logTimings: mocks.logTimings,
  loadCache: vi.fn(),
  saveCache: vi.fn(),
  scan: vi.fn(),
  rescan: vi.fn(),
  readBatch: vi.fn(),
}))
vi.mock('./index-engine', () => ({ createIndexEngine: mocks.createIndexEngine }))

import { IndexStore, cacheKey, selectionMissingFromIndex } from './index-store.svelte'

afterEach(() => {
  vi.unstubAllGlobals()
  live.connected = false
  live.notLive = false
})

describe('cacheKey', () => {
  it('differs when the names differ, and when their order does', () => {
    const k = (names: string[]) => cacheKey('v1', names)
    expect(k(['map.md', 'README.md'])).not.toBe(k(['map.md', 'index.md']))
    expect(k(['map.md', 'README.md'])).not.toBe(k(['README.md', 'map.md']))
    expect(k(['map.md'])).toBe(k(['map.md']))
    expect(cacheKey('v1', ['map.md'])).not.toBe(cacheKey('v2', ['map.md']))
  })
})

describe('cacheKey collisions', () => {
  it('a name with a comma is not two names', () => {
    expect(cacheKey('v', ['a,b.md'])).not.toBe(cacheKey('v', ['a', 'b.md']))
  })
})

describe('IndexStore.start', () => {
  it('distinguishes terminal stream closure from a reconnecting stream', async () => {
    vi.stubGlobal('__PARSER_VERSION__', 'test')
    let state: ((connected: boolean, terminal?: boolean) => void) | undefined
    mocks.createIndexEngine.mockReturnValue({
      start: vi.fn().mockResolvedValue({ warm: false }),
      dispose: vi.fn(),
      rescan: vi.fn().mockResolvedValue(undefined),
    })
    mocks.onDocsChanged.mockImplementation((_handler, onState) => {
      state = onState
      return vi.fn()
    })
    mocks.getConfig.mockResolvedValue({ repoRoot: 'repo', docsDir: 'docs' })
    mocks.getMapFiles.mockResolvedValue(['map.md'])
    mocks.logTimings.mockResolvedValue(undefined)

    const store = new IndexStore()
    await store.start()

    state?.(false, false)
    expect(live.notLive).toBe(false)
    state?.(false, true)
    expect(live.notLive).toBe(true)
    state?.(true)
    expect(live.connected).toBe(true)
    expect(live.notLive).toBe(false)
    store.stop(false)
  })

  it('does not rescan on the first connection, but fully rescans after reconnect', async () => {
    vi.stubGlobal('__PARSER_VERSION__', 'test')
    let state: ((connected: boolean) => void) | undefined
    const engine = { start: vi.fn().mockResolvedValue({ warm: false }), dispose: vi.fn(), rescan: vi.fn().mockResolvedValue(undefined) }
    mocks.createIndexEngine.mockReturnValue(engine)
    mocks.onDocsChanged.mockImplementation((_handler, onState) => {
      state = onState
      return vi.fn()
    })
    mocks.getConfig.mockResolvedValue({ repoRoot: 'repo', docsDir: 'docs' })
    mocks.getMapFiles.mockResolvedValue(['map.md'])
    mocks.logTimings.mockResolvedValue(undefined)

    const store = new IndexStore()
    await store.start()
    state?.(true)
    await Promise.resolve()
    expect(engine.rescan).not.toHaveBeenCalled()

    state?.(false)
    state?.(true)
    await vi.waitFor(() => expect(engine.rescan).toHaveBeenCalledOnce())
    store.stop(false)
  })

  it('disposes the old engine before awaiting inputs and keeps only the newest overlapping start', async () => {
    vi.stubGlobal('__PARSER_VERSION__', 'test')
    const engines: { start: ReturnType<typeof vi.fn>; dispose: ReturnType<typeof vi.fn> }[] = []
    mocks.createIndexEngine.mockImplementation(() => {
      const engine = { start: vi.fn().mockResolvedValue({ warm: false }), dispose: vi.fn() }
      engines.push(engine)
      return engine
    })
    const unsubscribers: ReturnType<typeof vi.fn>[] = []
    mocks.onDocsChanged.mockImplementation(() => {
      const unsubscribe = vi.fn()
      unsubscribers.push(unsubscribe)
      return unsubscribe
    })
    mocks.getConfig.mockResolvedValue({ repoRoot: 'repo', docsDir: 'docs' })
    mocks.getMapFiles.mockResolvedValue(['map.md'])
    mocks.logTimings.mockResolvedValue(undefined)

    const store = new IndexStore()
    await store.start()
    const oldEngine = engines[0]
    let resolveConfigA!: (value: { repoRoot: string; docsDir: string }) => void
    let resolveConfigB!: (value: { repoRoot: string; docsDir: string }) => void
    let resolveMapsA!: (value: string[]) => void
    let resolveMapsB!: (value: string[]) => void
    mocks.getConfig
      .mockReturnValueOnce(new Promise((resolve) => (resolveConfigA = resolve)))
      .mockReturnValueOnce(new Promise((resolve) => (resolveConfigB = resolve)))
    mocks.getMapFiles
      .mockReturnValueOnce(new Promise((resolve) => (resolveMapsA = resolve)))
      .mockReturnValueOnce(new Promise((resolve) => (resolveMapsB = resolve)))

    const older = store.start()
    expect(oldEngine.dispose).toHaveBeenCalledWith(false)
    expect(unsubscribers[0]).toHaveBeenCalledOnce()
    const newer = store.start()

    resolveConfigB({ repoRoot: 'repo', docsDir: 'docs' })
    await Promise.resolve()
    resolveMapsB(['new-map.md'])
    await newer
    resolveConfigA({ repoRoot: 'repo', docsDir: 'docs' })
    await Promise.resolve()
    resolveMapsA(['old-map.md'])
    await older

    expect(engines).toHaveLength(2)
    expect(engines[1].dispose).not.toHaveBeenCalled()
    expect(unsubscribers).toHaveLength(2)
    store.stop(false)
    expect(unsubscribers[1]).toHaveBeenCalledOnce()
  })
})

describe('selectionMissingFromIndex', () => {
  it('clears only a selected path absent from the rebuilt index', () => {
    const files = { 'modules/open.md': {} }
    expect(selectionMissingFromIndex(files, 'modules/archive.md', true)).toBe(true)
    expect(selectionMissingFromIndex(files, 'modules/open.md', true)).toBe(false)
    expect(selectionMissingFromIndex(files, null, true)).toBe(false)
  })

  it('only treats a selection as missing after all index batches finish', async () => {
    vi.stubGlobal('__PARSER_VERSION__', 'test')
    mocks.getConfig.mockResolvedValue({ repoRoot: 'repo', docsDir: 'docs' })
    mocks.getMapFiles.mockResolvedValue(['map.md'])
    mocks.onDocsChanged.mockReturnValue(vi.fn())
    mocks.logTimings.mockResolvedValue(undefined)

    let hooks!: Parameters<typeof mocks.createIndexEngine>[1]
    let finishStart!: (timings: StartTimings) => void
    mocks.createIndexEngine.mockImplementation((_deps, nextHooks) => {
      hooks = nextHooks
      return {
        start: vi.fn(() => new Promise<StartTimings>((resolve) => (finishStart = resolve))),
        dispose: vi.fn(),
      }
    })

    const store = new IndexStore()
    const starting = store.start()
    await vi.waitFor(() => expect(mocks.createIndexEngine).toHaveBeenCalled())

    const paths = Array.from({ length: 250 }, (_, i) => `modules/file-${i}.md`)
    const keptPath = paths[249]
    const excludedPath = 'archive/removed.md'
    const publish = (included: string[]) =>
      hooks.onIndex(buildIndex(included.map((path) => ({ path, mtime: 0, text: '' })), 'repo', ['map.md']))

    publish(paths.slice(0, 100))
    expect(store.indexComplete).toBe(false)
    expect(selectionMissingFromIndex(store.index?.files ?? null, keptPath, store.indexComplete)).toBe(false)
    expect(selectionMissingFromIndex(store.index?.files ?? null, excludedPath, store.indexComplete)).toBe(false)

    publish(paths.slice(0, 200))
    expect(store.indexComplete).toBe(false)
    expect(selectionMissingFromIndex(store.index?.files ?? null, keptPath, store.indexComplete)).toBe(false)
    expect(selectionMissingFromIndex(store.index?.files ?? null, excludedPath, store.indexComplete)).toBe(false)

    publish(paths)
    expect(store.indexComplete).toBe(false)
    finishStart({ cachePaintMs: null, scanMs: 0, currentMs: 0, warm: false, count: paths.length, walkMs: 0 })
    await starting

    expect(store.indexComplete).toBe(true)
    expect(selectionMissingFromIndex(store.index?.files ?? null, keptPath, store.indexComplete)).toBe(false)
    expect(selectionMissingFromIndex(store.index?.files ?? null, excludedPath, store.indexComplete)).toBe(true)
    store.stop(false)
  })
})
