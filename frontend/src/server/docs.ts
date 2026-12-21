// The file-system side, ported from internal/docs (service.go, cache.go, watcher.go): scan,
// read in batches, the stamps, the cache and the watcher. It never parses a ticket and
// never keeps file text.
import { createHash, randomBytes } from 'node:crypto'
import { closeSync, fsyncSync, mkdirSync, openSync, realpathSync, renameSync, unlinkSync, writeFileSync, watch, type FSWatcher } from 'node:fs'
import { lstat, open, readFile, readdir, rm, stat, unlink } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { ERR_EXCLUDED, inScope, isExcludedPath, PathError, resolveMarkdown, skipDir } from './paths'
import { pathReachesNetwork } from './settings'

export const CHANGED_EVENT = 'docs:changed'
const READ_WORKERS = 4
const DEBOUNCE_QUIET = 200 // ms, trailing
const DEBOUNCE_MAX = 1000 // ms, a flush is forced after this long
// The format is shared with the frozen Go app (the contract suite checks it), so it stays 1. Since ticket
// 34 a stamp is [mtime, size, ino]: Go reads the first two and drops the rest. A stamp from an older
// cache has no ino, so that file reads as changed once.
const CACHE_VERSION = 1
/** The per-file cap (L6), the same as Go's docs.MaxFileBytes: a .md over this is not read. */
export const MAX_FILE_BYTES = 5 << 20
const megabytes = (n: number) => `${(n / (1 << 20)).toFixed(1)} MB`
const tooLargeMessage = (size: number) => `file is too large (${megabytes(size)}; the limit is ${megabytes(MAX_FILE_BYTES)})`

/**
 * The file's text, or 'grew' if it passed the stat check and was over the cap by the time it was read.
 * Reads through a handle and stops one byte past the cap, so a file that grew costs at most the cap.
 */
async function readCapped(full: string): Promise<string | 'grew'> {
  const fh = await open(full, 'r')
  try {
    const chunks: Buffer[] = []
    let n = 0
    for (;;) {
      const buf = Buffer.allocUnsafe(Math.min(256 * 1024, MAX_FILE_BYTES + 1 - n))
      const { bytesRead } = await fh.read(buf, 0, buf.length, null)
      if (bytesRead === 0) break
      chunks.push(bytesRead === buf.length ? buf : buf.subarray(0, bytesRead))
      n += bytesRead
      if (n > MAX_FILE_BYTES) return 'grew'
    }
    return stripBom(Buffer.concat(chunks, n).toString('utf8'))
  } finally {
    await fh.close()
  }
}

/** The size of a file that passed the size check and was over the cap when read: a fresh stat. */
async function grownSize(full: string): Promise<number> {
  try {
    const st = await stat(full)
    if (st.size > MAX_FILE_BYTES) return st.size
  } catch {
    /* gone: report the minimum */
  }
  return MAX_FILE_BYTES + 1
}

export interface SourceFile {
  path: string
  text: string
  mtime: number
}
export interface ScanResult {
  changed: string[]
  removed: string[]
  count: number
  walkMs: number
  /** every .md on disk over MAX_FILE_BYTES (not a delta), sorted by path */
  tooLarge: TooLargeFile[]
}
export interface TooLargeFile {
  path: string
  /** bytes */
  size: number
}
export interface BatchResult {
  files: SourceFile[]
  missing: string[]
  failed: string[]
  /** over MAX_FILE_BYTES: stat only, never read */
  tooLarge: TooLargeFile[]
}
export interface ClearResult {
  cacheDir: string
  cacheDeleted: boolean
  /** web mode has no WebView2 profile */
  profileScheduled: boolean
  profileDirs: string[]
}
export interface ChangeSet {
  changed: string[]
  removed: string[]
  rescan: boolean
}
export interface Roots {
  docs: string
  roots: string[]
  excludedFolders: string[]
}

/**
 * What says a file changed. The file ID (ino) is in it because a writer that renames a new file over the
 * old one (the factory's mirror, ticket 34) can leave the same mtime to the millisecond and the same size;
 * the new file still has a new ID. A file system that reports no ID gives 0, and then mtime and size decide.
 */
interface Stamp {
  mtime: number
  size: number
  ino: number
}
const same = (a: Stamp, b: Stamp) => a.mtime === b.mtime && a.size === b.size && a.ino === b.ino
const stampOf = (st: { mtimeMs: number; size: number; ino: number | bigint }): Stamp => ({ mtime: Math.floor(st.mtimeMs), size: st.size, ino: Number(st.ino) })
const sameRoots = (a: Roots, b: Roots) =>
  a.docs === b.docs &&
  sameList(a.roots, b.roots) &&
  sameList(a.excludedFolders, b.excludedFolders)

class Superseded extends Error {}

/** Where the cache goes: %LOCALAPPDATA%\Folio\cache, as Go. Never inside the docs root. */
export function defaultCacheDir(): string {
  let base = process.env.LOCALAPPDATA
  if (!base) {
    if (process.platform === 'darwin') base = path.join(os.homedir(), 'Library', 'Caches')
    else base = process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache')
  }
  return path.join(base, 'Folio', 'cache')
}

/** True for <something>/Folio/cache: the only folder clearCache will delete. */
export function isFolioCacheDir(dir: string): boolean {
  const d = path.resolve(dir)
  return path.basename(d).toLowerCase() === 'cache' && path.basename(path.dirname(d)).toLowerCase() === 'folio'
}

/**
 * Fails when the docs folder or a docs root is, or sits behind, a link to a network path: a repo whose docs or
 * docs/modules is a symlink to \\host\share would start SMB on the first stat. Runs before the watcher and the walk.
 */
export function refuseNetworkLinks(r: Roots): void {
  const bases = r.roots.map((root) => path.join(r.docs, root)).filter((base) => !isExcludedRoot(r, base))
  if (bases.length === 0) return
  if (pathReachesNetwork(r.docs)) throw new Error(`the docs folder ${r.docs} leads to a network path through a link`)
  for (const base of bases) {
    if (pathReachesNetwork(base)) throw new Error(`the docs root ${base} leads to a network path through a link`)
  }
}

/** The docs root as the cache sees it: case-insensitive, forward slashes. */
export function normRoot(docs: string): string {
  let n = path.normalize(docs)
  while (n.length > 1 && (n.endsWith('/') || n.endsWith('\\')) && !/^[A-Za-z]:[/\\]$/.test(n)) n = n.slice(0, -1)
  return n.replaceAll('\\', '/').toLowerCase()
}

function isExcludedRoot(r: Roots, base: string): boolean {
  const asked = path.relative(r.docs, base).split(path.sep).join('/')
  if (isExcludedPath(asked, r.excludedFolders, true)) return true
  if (pathReachesNetwork(base) || pathReachesNetwork(r.docs)) return false
  let rel = asked
  try {
    rel = path.relative(realpathSync(r.docs), realpathSync(base))
  } catch {
    /* a missing root is skipped by the caller */
  }
  return isExcludedPath(rel.split(path.sep).join('/'), r.excludedFolders, true)
}

export class DocsService {
  private stamps = new Map<string, Stamp>() // path -> last delivered (or cached) stamp
  private stampsRoots: Roots | null = null
  private seen = new Map<string, Stamp>() // disk state every page has been told about
  private seenRoots: Roots | null = null
  private watcher: Watcher | null = null
  private closed = false
  private gen = 0
  private noSave = false // set by clearCache: nothing is written to the cache again until restart
  private scanChain: Promise<unknown> = Promise.resolve()
  private pendingRescan: Promise<ScanResult> | null = null

  constructor(
    private roots: () => Roots,
    private emit: ((cs: ChangeSet) => void) | null,
    private cacheDir: string = defaultCacheDir(),
    private timing = { quiet: DEBOUNCE_QUIET, max: DEBOUNCE_MAX },
  ) {}

  shutdown(): void {
    this.closed = true
    this.watcher?.close()
    this.watcher = null
  }

  private send(cs: ChangeSet) {
    if (!this.closed && this.emit) this.emit(cs)
  }

  /** Drops the stamps and runs a full scan, so every file is in `changed`. */
  rescan(): Promise<ScanResult> {
    if (this.pendingRescan) return this.pendingRescan
    let run!: Promise<ScanResult>
    run = this.serialScan(async () => {
      if (this.pendingRescan === run) this.pendingRescan = null
      this.stamps = new Map()
      this.stampsRoots = null
      await this.testHooks.afterRescanReset?.()
      return this.scanNow(true)
    })
    this.pendingRescan = run
    void run.then(
      () => {
        if (this.pendingRescan === run) this.pendingRescan = null
      },
      () => {
        if (this.pendingRescan === run) this.pendingRescan = null
      },
    )
    return run
  }

  /** Walks the configured roots and diffs against the known stamps and optional page cache; (re)starts the watcher first. */
  scan(indexMtimes?: Record<string, number>): Promise<ScanResult> {
    return this.serialScan(() => this.scanNow(false, indexMtimes))
  }

  private serialScan<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.scanChain.then(() => {
      if (this.closed) throw new Error('docs service is shut down')
      return fn()
    })
    this.scanChain = run.catch(() => undefined)
    return run
  }

  private async scanNow(forceAll = false, indexMtimes?: Record<string, number>): Promise<ScanResult> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.doScan(false, forceAll, indexMtimes)
      } catch (e) {
        if (!(e instanceof Superseded) || attempt >= 3) throw e
      }
    }
  }

  private async doScan(announce: boolean, forceAll = false, indexMtimes?: Record<string, number>): Promise<ScanResult> {
    const r = this.roots()
    if (r.docs === '') throw new Error('no docs root is configured')
    refuseNetworkLinks(r)
    const gen = this.startWatcher(r)
    const start = Date.now()
    const found = await walkMarkdown(r)
    const walkMs = Date.now() - start
    if (this.gen !== gen || !sameRoots(r, this.roots())) throw new Superseded()
    const res: ScanResult = { changed: [], removed: [], count: found.size, walkMs, tooLarge: [] }
    for (const [p, st] of found) if (st.size > MAX_FILE_BYTES) res.tooLarge.push({ path: p, size: st.size })
    res.tooLarge.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
    for (const [p, st] of found) {
      const old = this.stamps.get(p)
      if (forceAll || !old || !same(old, st) || (indexMtimes !== undefined && (!Object.hasOwn(indexMtimes, p) || indexMtimes[p] !== st.mtime))) {
        res.changed.push(p)
      }
    }
    const known = new Set(this.stamps.keys())
    if (indexMtimes !== undefined) for (const p of Object.keys(indexMtimes)) known.add(p)
    for (const p of known) {
      if (!found.has(p)) {
        res.removed.push(p)
        this.stamps.delete(p)
      }
    }
    res.changed.sort()
    res.removed.sort()
    const firstForRoots = !this.seenRoots || !sameRoots(this.seenRoots, r)
    const seenChanged: string[] = []
    const seenRemoved: string[] = []
    if (firstForRoots) {
      this.seen = new Map(found)
    } else {
      for (const [p, st] of found) {
        const old = this.seen.get(p)
        if (!old || !same(old, st)) seenChanged.push(p)
      }
      for (const p of this.seen.keys()) if (!found.has(p)) seenRemoved.push(p)
      this.seen = new Map(found)
    }
    this.seenRoots = copyRoots(r)
    seenChanged.sort()
    seenRemoved.sort()
    if (!firstForRoots && (announce || seenChanged.length > 0 || seenRemoved.length > 0))
      this.send({ changed: seenChanged, removed: seenRemoved, rescan: announce })
    this.stampsRoots = copyRoots(r)
    return res
  }

  /** Reads the files with a bounded pool. It stats before reading and records that stamp as delivered. */
  async readBatch(paths: string[]): Promise<BatchResult> {
    const r = this.roots()
    // Validate every path first, so one bad path fails the whole call before any I/O.
    const fulls: string[] = []
    const excluded = new Set<number>()
    for (let i = 0; i < paths.length; i++) {
      try {
        fulls.push(await resolveMarkdown(r.docs, paths[i], r.excludedFolders))
      } catch (e) {
        if (e instanceof PathError && e.message === ERR_EXCLUDED) {
          fulls.push('')
          excluded.add(i)
        } else throw e
      }
    }
    type Out = { file?: SourceFile; stamp?: Stamp; missing?: boolean; err?: unknown; tooBig?: number }
    const out: Out[] = new Array(paths.length)
    let next = 0
    const worker = async () => {
      for (let i = next++; i < paths.length; i = next++) {
        if (excluded.has(i)) {
          out[i] = { missing: true }
          continue
        }
        try {
          const st = await stat(fulls[i])
          // A FIFO or a device named *.md: opening it could block. Not a document.
          if (!st.isFile()) throw new Error('not a regular file')
          const stamp = stampOf(st)
          if (st.size > MAX_FILE_BYTES) {
            // Over the cap: reported from the stat alone, so a huge file costs no read.
            out[i] = { tooBig: st.size, stamp }
            continue
          }
          const text = await readCapped(fulls[i])
          if (text === 'grew') {
            out[i] = { tooBig: await grownSize(fulls[i]), stamp }
            continue
          }
          out[i] = { stamp, file: { path: paths[i], text, mtime: stamp.mtime } }
        } catch (e) {
          out[i] = (e as NodeJS.ErrnoException).code === 'ENOENT' ? { missing: true } : { err: e }
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(READ_WORKERS, paths.length) }, worker))
    const res: BatchResult = { files: [], missing: [], failed: [], tooLarge: [] }
    paths.forEach((p, i) => {
      const o = out[i]
      if (o.err) {
        // One unreadable file (a sharing violation, say) must not fail the batch.
        res.failed.push(p)
      } else if (o.tooBig !== undefined) {
        // Delivered, as far as the server is concerned: the frontend holds a stub for it, so a later
        // delete is seen by scan and an unchanged file is not read again. scan's tooLarge says why.
        res.tooLarge.push({ path: p, size: o.tooBig })
        this.stamps.set(p, o.stamp!)
      } else if (o.missing) {
        res.missing.push(p)
        this.stamps.delete(p)
      } else {
        res.files.push(o.file!)
        this.stamps.set(p, o.stamp!)
      }
    })
    return res
  }

  /** One file's text for rendering. It does not touch stamps. */
  async readFile(p: string): Promise<string> {
    const r = this.roots()
    const full = await resolveMarkdown(r.docs, p, r.excludedFolders)
    const st = await stat(full)
    if (!st.isFile()) throw new Error('not a regular file')
    if (st.size > MAX_FILE_BYTES) throw new Error(tooLargeMessage(st.size))
    const text = await readCapped(full)
    if (text === 'grew') throw new Error(tooLargeMessage(await grownSize(full)))
    return text
  }

  /**
   * "Clear data" (L5): deletes the cache folder and stops writing it until restart. Only a folder named
   * <something>/Folio/cache is ever deleted, and never through a link.
   */
  clearCache(): Promise<ClearResult> {
    return this.serial(async () => {
      const dir = this.cacheDir
      const res: ClearResult = { cacheDir: dir, cacheDeleted: false, profileScheduled: false, profileDirs: [] }
      if (!isFolioCacheDir(dir)) throw new Error(`refusing to delete ${dir}: it is not a Folio cache folder`)
      this.noSave = true
      // No link anywhere from the folder that holds Folio/ down to the cache: a junction in the
      // middle would make the delete land somewhere else.
      const base = path.dirname(path.dirname(path.resolve(dir)))
      let cur = base
      for (const part of path.relative(base, path.resolve(dir)).split(path.sep)) {
        cur = path.join(cur, part)
        let st
        try {
          st = await lstat(cur)
        } catch (e) {
          if ((e as NodeJS.ErrnoException).code === 'ENOENT') return res
          throw e
        }
        if (st.isSymbolicLink()) throw new Error(`refusing to delete ${dir}: ${cur} is a link`)
        if (cur === path.resolve(dir) && !st.isDirectory()) throw new Error(`refusing to delete ${dir}: it is not a folder`)
      }
      await rm(dir, { recursive: true, force: true })
      res.cacheDeleted = true
      return res
    })
  }

  /** One cache save or clear at a time, so a save in flight cannot re-create what Clear data just deleted. */
  private chain: Promise<unknown> = Promise.resolve()
  private serial<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.chain.then(fn)
    this.chain = run.catch(() => undefined)
    return run
  }
  /** @internal for tests: runs after the envelope is built and before the file is written */
  testHooks: { afterRescanReset?: () => Promise<void>; beforeCacheWrite?: () => Promise<void> } = {}

  // ---- cache (cache.go) --------------------------------------------------------

  private cachePath(r: Roots): string {
    const sum = createHash('sha1').update(normRoot(r.docs)).digest('hex').slice(0, 12)
    return path.join(this.cacheDir, sum + '.json')
  }

  /** The cached index, or null (no cache, corrupt, or another parser or root). A hit also loads the stamps. */
  loadCache(parserVersion: string, local = true): Promise<unknown> {
    return this.serial(async () => {
      const r = this.roots()
      if (r.docs === '') throw new Error('no docs root is configured')
      this.stampsRoots = null
      const file = this.cachePath(r)
      if (local) {
        // A crash between create and rename leaves a temp file behind: sweep them.
        try {
          for (const f of await readdir(this.cacheDir)) {
            if (f.startsWith(path.basename(file) + '.') && f.endsWith('.tmp')) await unlink(path.join(this.cacheDir, f)).catch(() => {})
          }
        } catch {
          /* no cache folder yet */
        }
      }
      let text: string
      try {
        text = await readFile(file, 'utf8')
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null
        throw e
      }
      let env: {
        v?: number
        parserVersion?: string
        docsRoot?: string
        roots?: string[]
        excludedFolders?: string[]
        stamps?: Record<string, [number, number, number]>
        index?: unknown
      }
      try {
        env = JSON.parse(text)
        if (env.v !== CACHE_VERSION || env.index === undefined || env.index === null) throw new Error('bad envelope')
      } catch {
        if (local) await unlink(file).catch(() => {})
        return null
      }
      if (
        env.parserVersion !== parserVersion ||
        env.docsRoot !== normRoot(r.docs) ||
        !sameList(env.roots ?? [], r.roots) ||
        !sameList(env.excludedFolders ?? [], r.excludedFolders)
      ) {
        // a miss: stamps from an earlier start must not make the next scan a diff against an index we do not have
        this.stamps = new Map()
        return null
      }
      this.stamps = new Map(Object.entries(env.stamps ?? {}).map(([p, v]) => [p, { mtime: v[0], size: v[1], ino: v[2] ?? -1 }]))
      this.stampsRoots = copyRoots(r)
      return env.index
    })
  }

  /** Writes {envelope, stamps, index} atomically. */
  saveCache(parserVersion: string, index: unknown): Promise<void> {
    const r = this.roots()
    if (r.docs === '') return Promise.reject(new Error('no docs root is configured'))
    if (index === undefined || index === null) return Promise.reject(new Error('empty index'))
    return this.serial(async () => {
      if (this.noSave) return // "Clear data" ran: the cache stays gone until restart
      if ((this.stampsRoots && !sameRoots(this.stampsRoots, r)) || !sameRoots(r, this.roots())) return
      await this.writeCache(r, parserVersion, index)
    })
  }

  private async writeCache(r: Roots, parserVersion: string, index: unknown): Promise<void> {
    const stamps: Record<string, [number, number, number]> = {}
    for (const p of [...this.stamps.keys()].sort()) {
      const s = this.stamps.get(p)!
      stamps[p] = [s.mtime, s.size, s.ino]
    }
    const env = {
      v: CACHE_VERSION,
      parserVersion,
      docsRoot: normRoot(r.docs),
      roots: r.roots,
      ...(r.excludedFolders.length > 0 ? { excludedFolders: r.excludedFolders } : {}),
      stamps,
      index,
    }
    await this.testHooks.beforeCacheWrite?.()
    if ((this.stampsRoots && !sameRoots(this.stampsRoots, r)) || !sameRoots(r, this.roots())) return
    await writeAtomic(this.cachePath(r), JSON.stringify(env))
  }

  // ---- watcher -----------------------------------------------------------------

  private startWatcher(r: Roots): number {
    const gen = ++this.gen
    if (!this.emit || this.closed) return gen
    const w = new Watcher(r, this, this.timing)
    const old = this.watcher
    this.watcher = w
    old?.close()
    return gen
  }

  /** Paths known by a page or already included in a live update under a directory prefix. */
  knownUnder(dir: string): string[] {
    const prefix = dir + '/'
    return [...this.stamps.keys(), ...this.seen.keys()].filter((p) => p.startsWith(prefix))
  }

  /** Turns touched paths into a ChangeSet by comparing the current disk state with `seen`. */
  async judge(paths: Iterable<string>): Promise<ChangeSet> {
    await this.scanChain
    const cs: ChangeSet = { changed: [], removed: [], rescan: false }
    const current = this.roots()
    const docs = current.docs
    type Probe = { path: string; gone: boolean; cur?: Stamp }
    const probes: Probe[] = []
    for (const p of paths) {
      let full: string
      try {
        full = await resolveMarkdown(docs, p, current.excludedFolders)
      } catch {
        continue
      }
      try {
        const st = await stat(full)
        if (st.isDirectory()) continue
        probes.push({ path: p, gone: false, cur: stampOf(st) })
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'ENOENT') probes.push({ path: p, gone: true })
      }
    }
    for (const pr of probes) {
      const p = pr.path
      if (pr.gone) {
        if (this.seen.has(p)) {
          cs.removed.push(p)
          this.stamps.delete(p)
          this.seen.delete(p)
        }
        continue
      }
      const cur = pr.cur!
      const old = this.seen.get(p)
      if (old && same(old, cur)) continue
      this.seen.set(p, cur)
      cs.changed.push(p)
    }
    cs.changed.sort()
    cs.removed.sort()
    return cs
  }

  /** After a watcher error: a fresh watcher and a full diff, retried with backoff. Sent with rescan set. */
  async rescanAfterError(failing: Watcher, backoff = [1000, 2000, 4000, 8000, 15000]): Promise<void> {
    let expect: Watcher | null = failing
    for (let attempt = 0; ; attempt++) {
      if (this.closed || this.watcher !== expect) return
      try {
        const res = await this.serialScan(() => {
          if (this.closed || this.watcher !== expect) return Promise.resolve(null)
          return this.doScan(true, true)
        })
        if (!res) return
        return
      } catch (e) {
        if (e instanceof Superseded || attempt >= backoff.length) return
        await new Promise((ok) => setTimeout(ok, backoff[attempt]))
        expect = this.watcher // our own failed attempt may have installed a new watcher
      }
    }
  }

  /** @internal for the watcher */
  deliver(cs: ChangeSet) {
    this.send(cs)
  }
}

const stripBom = (s: string) => (s.charCodeAt(0) === 0xfeff ? s.slice(1) : s)
const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i])
const copyRoots = (r: Roots): Roots => ({ docs: r.docs, roots: [...r.roots], excludedFolders: [...r.excludedFolders] })

/** The stamp of every .md file under the configured roots, keyed by POSIX path relative to the docs root. */
async function walkMarkdown(r: Roots): Promise<Map<string, Stamp>> {
  const found = new Map<string, Stamp>()
  const walk = async (dir: string, top: boolean): Promise<void> => {
    let entries
    try {
      entries = await readdir(dir, { withFileTypes: true })
    } catch (e) {
      if (top) throw e
      return // unreadable subfolder: skip it
    }
    for (const d of entries) {
      const p = path.join(dir, d.name)
      if (d.isDirectory()) {
        const rel = path.relative(r.docs, p).split(path.sep).join('/')
        if (!skipDir(d.name) && !isExcludedPath(rel, r.excludedFolders, true)) await walk(p, false)
      } else if (d.isFile() && d.name.toLowerCase().endsWith('.md')) {
        try {
          found.set(path.relative(r.docs, p).split(path.sep).join('/'), stampOf(await stat(p)))
        } catch {
          /* vanished */
        }
      }
    }
  }
  for (const root of r.roots) {
    const base = path.join(r.docs, root)
    if (isExcludedRoot(r, base)) continue
    try {
      if (pathReachesNetwork(base) || !(await stat(base)).isDirectory()) continue
    } catch {
      continue // a missing root is skipped
    }
    await walk(base, true)
  }
  return found
}

async function writeAtomic(file: string, data: string): Promise<void> {
  mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.${randomBytes(6).toString('hex')}.tmp`
  const fd = openSync(tmp, 'w')
  try {
    writeFileSync(fd, data)
    fsyncSync(fd)
  } catch (e) {
    closeSync(fd)
    try {
      unlinkSync(tmp)
    } catch {
      /* gone */
    }
    throw e
  }
  closeSync(fd)
  // Antivirus and indexers briefly hold files on Windows: retry the rename a few times.
  let last: unknown
  for (let i = 0; i < 5; i++) {
    try {
      renameSync(tmp, file)
      return
    } catch (e) {
      last = e
      await new Promise((ok) => setTimeout(ok, (i + 1) * 20))
    }
  }
  try {
    unlinkSync(tmp)
  } catch {
    /* gone */
  }
  throw last
}

/**
 * One recursive fs.watch per configured root, with the ticket 09 rules: events only collect paths;
 * a flush stats them against the stamps (200 ms trailing, 1 s maximum); a directory that vanished
 * sweeps the known paths beneath it; a new directory is walked for the files already in it; a
 * watcher error ends in a full rescan.
 */
class Watcher {
  private fws: FSWatcher[] = []
  private pending = new Set<string>()
  private gone: string[] = []
  private quiet: ReturnType<typeof setTimeout> | null = null
  private forced: ReturnType<typeof setTimeout> | null = null
  private done = false
  /** directory events still being stat'ed or walked: a flush waits for them, so a rename is one event */
  private busy = 0
  constructor(
    private r: Roots,
    private svc: DocsService,
    private timing: { quiet: number; max: number },
  ) {
    for (const root of r.roots) {
      const base = path.join(r.docs, root)
      if (isExcludedRoot(r, base)) continue
      try {
        const fw = watch(base, { recursive: true }, (_type, name) => this.onEvent(base, name))
        fw.on('error', () => this.onError())
        this.fws.push(fw)
      } catch {
        /* a root that is missing or unwatchable: the scan already skips it */
      }
    }
  }

  close() {
    if (this.done) return
    this.done = true
    if (this.quiet) clearTimeout(this.quiet)
    if (this.forced) clearTimeout(this.forced)
    for (const fw of this.fws) {
      try {
        fw.close()
      } catch {
        /* already closed */
      }
    }
    this.fws = []
  }

  private arm() {
    if (this.quiet) clearTimeout(this.quiet)
    this.quiet = setTimeout(() => void this.flush(), this.timing.quiet)
    this.forced ??= setTimeout(() => void this.flush(), this.timing.max)
  }

  private onEvent(base: string, name: string | Buffer | null) {
    if (this.done) return
    // A null name is what libuv reports when the OS dropped events (a buffer overflow on Windows):
    // no 'error' event comes with it. The pending set cannot be trusted, so diff the whole tree.
    if (name === null) return this.onError()
    const below = name.toString()
    const abs = path.join(base, below)
    const rel = path.relative(this.r.docs, abs).split(path.sep).join('/')
    if (rel === '' || rel.startsWith('..') || !inScope(below)) return
    if (isExcludedPath(rel, this.r.excludedFolders, true)) return
    if (rel.toLowerCase().endsWith('.md')) {
      this.pending.add(rel)
      this.arm()
      return
    }
    // No .md extension: a new directory (walk it for files made before the watch saw it), or one
    // deleted or renamed away (the event names only the directory, so sweep what is known beneath it).
    this.busy++
    ;(pathReachesNetwork(abs) ? Promise.reject(Object.assign(new Error('link to a network path'), { code: 'ELINK' })) : stat(abs)).then(
      (st) => {
        if (
          st.isDirectory() &&
          !skipDir(path.basename(abs)) &&
          !isExcludedPath(rel, this.r.excludedFolders, true)
        )
          void this.walkNew(abs).finally(() => this.busy--)
        else this.busy--
      },
      (e: NodeJS.ErrnoException) => {
        this.busy--
        if (e.code === 'ENOENT' && !this.done) {
          this.gone.push(rel)
          this.arm()
        }
      },
    )
  }

  private async walkNew(dir: string) {
    const relDir = path.relative(this.r.docs, dir).split(path.sep).join('/')
    if (isExcludedPath(relDir, this.r.excludedFolders, true)) return
    const walk = async (d: string): Promise<void> => {
      let entries
      try {
        entries = await readdir(d, { withFileTypes: true })
      } catch {
        return
      }
      for (const e of entries) {
        const p = path.join(d, e.name)
        if (e.isDirectory()) {
          const rel = path.relative(this.r.docs, p).split(path.sep).join('/')
          if (!skipDir(e.name) && !isExcludedPath(rel, this.r.excludedFolders, true)) await walk(p)
        } else if (e.name.toLowerCase().endsWith('.md')) this.pending.add(path.relative(this.r.docs, p).split(path.sep).join('/'))
      }
    }
    await walk(dir)
    if (!this.done && this.pending.size > 0) this.arm()
  }

  private async flush() {
    if (this.quiet) clearTimeout(this.quiet)
    if (this.forced) clearTimeout(this.forced)
    this.quiet = this.forced = null
    if (this.done) return
    if (this.busy > 0) {
      // directory events are still being resolved: look again shortly (they finish in milliseconds)
      this.quiet = setTimeout(() => void this.flush(), 20)
      return
    }
    for (const dir of this.gone) for (const p of this.svc.knownUnder(dir)) this.pending.add(p)
    this.gone = []
    const paths = this.pending
    this.pending = new Set()
    const cs = await this.svc.judge(paths)
    if (!this.done && (cs.changed.length > 0 || cs.removed.length > 0)) this.svc.deliver(cs)
  }

  private onError() {
    if (this.done) return
    this.close()
    void this.svc.rescanAfterError(this)
  }
}
