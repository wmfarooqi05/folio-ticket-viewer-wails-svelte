// The reactive face of the index engine. Components read `indexStore.index`,
// `indexStore.status` and `indexStore.docVersion`; only the engine writes them.
//
// `index` is $state.raw on purpose (05 D1): one copy of the index, never proxied.
import * as api from './api'
import { createIndexEngine, type IndexEngine, type StartTimings } from './index-engine'
import { live as liveState } from './live.svelte'
import { buildIndex, DEFAULT_MAP_FILES, rootNameFor, updateIndex, type Index } from './parser'

/** The cache key: the parser version and the map file names, so a changed list rebuilds the index (ticket 47). */
export const cacheKey = (version: string, names: readonly string[]) => `${version}+maps=${JSON.stringify(names)}`

export function selectionMissingFromIndex(
  files: Record<string, unknown> | null,
  selected: string | null,
  complete: boolean,
): boolean {
  return complete && !!files && selected !== null && !Object.hasOwn(files, selected)
}

export class IndexStore {
  /** The only index. Replaced, never mutated. */
  index = $state.raw<Index | null>(null)
  /** True only when the latest start has published its complete index. */
  indexComplete = $state(false)
  /** Footer text, and whether a warm start is still reconciling. */
  status = $state.raw({ text: '', checking: false })
  /**
   * Bumps whenever the text of some file changed or vanished. Read it inside an
   * $effect and call `touched(path)` to learn whether your document is affected.
   */
  docVersion = $state(0)
  /** Files on disk and the walk time of the latest scan, for Settings. */
  scanInfo = $state.raw<{ count: number; walkMs: number } | null>(null)
  /** Files over the 5 MB cap (ticket 18): path -> bytes. The tree tags them "too large". */
  tooLarge = $state.raw<Record<string, number>>({})

  #engine: IndexEngine | null = null
  /** The space of the docs folder itself: the repo folder's name (what the parser cannot know). */
  #rootName = ''
  /** The map file names, read when start() runs; rescan() keeps them (ticket 47). */
  #mapFiles: string[] = [...DEFAULT_MAP_FILES]
  #gen = 0 // bumped by every start(); an older engine can no longer write here
  #startRequest = 0
  #unsubscribe: (() => void) | null = null
  #changed = new Set<string>()
  #removed = new Set<string>()

  /** True when `path` changed or was deleted in the most recent docVersion bump. */
  touched(path: string): boolean {
    return this.#changed.has(path) || this.#removed.has(path)
  }
  /** True when `path` was deleted in the most recent docVersion bump. */
  removed(path: string): boolean {
    return this.#removed.has(path)
  }

  /** Warm or cold start, then live refresh. Safe to call again after a root change. */
  async start(): Promise<StartTimings | undefined> {
    this.indexComplete = false
    this.stop(false)
    const request = ++this.#startRequest
    const [rootName, mapFiles] = await Promise.all([this.#readRootName(), this.#readMapFiles()])
    if (request !== this.#startRequest) return
    this.#rootName = rootName
    this.#mapFiles = mapFiles
    return this.#start()
  }

  async #readMapFiles(): Promise<string[]> {
    try {
      return await api.getMapFiles()
    } catch {
      return [...DEFAULT_MAP_FILES]
    }
  }

  async #readRootName(): Promise<string> {
    try {
      const cfg = await api.getConfig()
      return rootNameFor(cfg.repoRoot, cfg.docsDir)
    } catch {
      return ''
    }
  }

  #start(): Promise<StartTimings> {
    this.index = null
    this.tooLarge = {}
    const names = this.#mapFiles
    const gen = ++this.#gen
    const live = () => gen === this.#gen
    this.#engine = createIndexEngine(
      {
        loadCache: api.loadCache,
        saveCache: api.saveCache,
        scan: async (indexMtimes) => normalise(await api.scan(indexMtimes)),
        rescan: async () => normalise(await api.rescan()),
        readBatch: api.readBatch,
        updateIndex,
        emptyIndex: () => buildIndex([], this.#rootName, names),
        parserVersion: cacheKey(__PARSER_VERSION__, names),
        now: () => performance.now(),
        sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
        log: (m) => console.info(m),
        setTimer: (fn, ms) => setTimeout(fn, ms),
        clearTimer: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
      },
      {
        onIndex: (i) => live() && (this.index = i),
        onStatus: (s) => live() && (this.status = s),
        onScan: (i) => live() && (this.scanInfo = i),
        onTooLarge: (f) => live() && (this.tooLarge = f),
        onTouched: (changed, removed) => {
          if (!live()) return
          this.#changed = new Set(changed)
          this.#removed = new Set(removed)
          this.docVersion++
        },
      },
    )
    const engine = this.#engine
    let connectedOnce = false
    let wasConnected = false
    liveState.notLive = false
    this.#unsubscribe = api.onDocsChanged(
      (cs) => {
        if ((cs.changed?.length ?? 0) + (cs.removed?.length ?? 0) > 0) liveState.lastChange = Date.now()
        void engine
          .applyChangeSet({ changed: cs.changed ?? [], removed: cs.removed ?? [], rescan: !!cs.rescan })
          .catch((err) => console.error('docs:changed failed', err))
      },
      (connected, terminal) => {
        if (connected && connectedOnce && !wasConnected) {
          void this.rescan().catch((err) => console.error('reconnect rescan failed', err))
        }
        if (connected) connectedOnce = true
        wasConnected = connected
        liveState.connected = connected
        liveState.notLive = connected ? false : terminal === true
      },
    )
    return engine.start().then((t) => {
      if (live()) this.indexComplete = true
      // The start timings go to the Go log once; nothing else crosses IPC for logging.
      void api
        .logTimings(
          `${t.warm ? 'warm' : 'cold'} start: cache paint ${t.cachePaintMs ?? 'n/a'} ms, scan ${t.scanMs} ms, current ${t.currentMs} ms, ${t.count} files`,
        )
        .catch(() => {})
      return t
    })
  }

  /** Ctrl+R, and a root change in Settings. Rebuilds from every file. */
  async rescan(): Promise<void> {
    this.#rootName = await this.#readRootName() // a new folder is a new root name
    return this.#engine ? this.#engine.rescan() : undefined
  }

  stop(save = true) {
    this.#startRequest++
    this.#gen++ // invalidates the running engine's hooks at once
    this.#unsubscribe?.()
    this.#unsubscribe = null
    void this.#engine?.dispose(save)
    this.#engine = null
  }
}

function normalise(s: api.ScanResult) {
  return { changed: s.changed ?? [], removed: s.removed ?? [], count: s.count, walkMs: s.walkMs, tooLarge: s.tooLarge ?? [] }
}

export const indexStore = new IndexStore()
