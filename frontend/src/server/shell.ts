// The app-level calls, ported from internal/shell/service.go: config, the folder checks and the
// vscode:// link. The native dialog, "open external" and "open settings file" have no
// server side: the browser does those itself.
import { existsSync, readdirSync, realpathSync, statSync } from 'node:fs'
import path from 'node:path'
import { vscodeUrl } from '../lib/external'
import { DEFAULT_MAP_FILES } from '../lib/parser'
import type { Roots } from './docs'
import { isExcludedPath, resolveMarkdown, skipDir } from './paths'
import * as S from './settings'

/** The evidence root (ticket 39). `fromCommandLine`: --evidence set it for this run, over Settings. */
export interface EvidenceRoot {
  root: string
  fromCommandLine: boolean
  /** a folder that exists now, from one stat; false for "" */
  reachable: boolean
}

/** The settings.json key for the evidence root: an extra key, written only when set, so a file without
 * one stays byte-for-byte what the frozen Go app writes (Go keeps keys it does not know). */
export const EVIDENCE_KEY = 'evidenceRoot'

/** "" when `p` may be an evidence root, else why not. */
export function evidenceRootError(p: string): string {
  if (p === '') return ''
  if (!path.isAbsolute(p)) return 'the evidence folder must be a full path, for example U:\\Evidence'
  return S.rootShapeError(p)
}

/** settings.json key for the map file names (ticket 47): an extra key, written only when not the default,
 * so a default file stays what the frozen Go app writes. */
export const MAP_FILES_KEY = 'mapFiles'
export const MAX_MAP_FILES = 10
export const MAX_MAP_NAME = 100
export const EXCLUDED_FOLDERS_KEY = 'excludedFolders'
export const MAX_EXCLUDED_FOLDERS = 50
export const MAX_EXCLUDED_FOLDER_LENGTH = 200

/** The names as the setting keeps them: trimmed, a repeat in any case dropped (the first stays). */
export function normaliseMapFiles(names: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const n of names) {
    const t = n.trim()
    if (t === '' || seen.has(t.toLowerCase())) continue
    seen.add(t.toLowerCase())
    out.push(t)
  }
  return out
}

/** "" when `names` may be the map file list, else why not. */
export function mapFilesError(names: unknown): string {
  if (!Array.isArray(names) || !names.every((n) => typeof n === 'string')) return 'must be a list of file names'
  const list = normaliseMapFiles(names as string[])
  if (list.length === 0) return 'list at least one file name'
  if (list.length > MAX_MAP_FILES) return `at most ${MAX_MAP_FILES} names`
  for (const n of list) {
    if (n.length > MAX_MAP_NAME) return `"${n}" is too long`
    if (/[/\\\u0000-\u001f\u007f]/.test(n)) return `"${n}" must be a file name, not a path`
    if (/[,<>:"|?*]/.test(n)) return `"${n}" has a character a file name can't have`
    if (n.startsWith('.')) return `"${n}" must not start with a dot`
    if (!/^.+\.md$/i.test(n)) return `"${n}" must end in .md`
  }
  return ''
}

/** The names and paths as the setting keeps them: forward slashes, without outer separators. */
export function normaliseExcludedFolders(entries: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const entry of entries) {
    let value = entry.trim().replaceAll('\\', '/').replace(/\/+/g, '/')
    while (value.startsWith('./')) value = value.slice(2)
    value = value.replace(/\/+$/, '')
    if (value === '' || seen.has(value.toLowerCase())) continue
    seen.add(value.toLowerCase())
    out.push(value)
  }
  return out
}

/** "" when `entries` may be the excluded folder list, else why not. */
export function excludedFoldersError(entries: unknown): string {
  if (!Array.isArray(entries) || !entries.every((entry) => typeof entry === 'string')) return 'must be a list of folders'
  for (const raw of entries as string[]) {
    if (/[\u0000-\u001f\u007f]/.test(raw)) return `"${raw}" has a control character`
    const slashed = raw.trim().replaceAll('\\', '/').replace(/\/+/g, '/')
    if (slashed === '') return 'a folder entry must not be empty'
    if (slashed === '.' || slashed === './') return `"${raw}" must not be empty or the docs folder itself`
    if (/^[A-Za-z]:/.test(slashed) || slashed.startsWith('/'))
      return `"${raw}" must be a relative folder inside the docs folder`
    const relative = slashed.startsWith('./') ? slashed.slice(2) : slashed
    if (relative.split('/').some((part) => part === '.' || part === '..'))
      return `"${raw}" must not contain . or .. parts`
  }
  const list = normaliseExcludedFolders(entries)
  if (list.length > MAX_EXCLUDED_FOLDERS) return `at most ${MAX_EXCLUDED_FOLDERS} folders`
  for (const entry of list) {
    if (entry.length > MAX_EXCLUDED_FOLDER_LENGTH) return `"${entry}" is too long`
    if (/[<>:"|?*]/.test(entry)) return `"${entry}" has a character a folder name can't have`
  }
  return ''
}

export interface ConfigPatch {
  repoRoot?: string
  docsDir?: string
  docsRoots?: string[]
  adoWorkItemUrl?: string
  adoPrUrl?: string
  theme?: string
  showMemory?: boolean
}

/**
 * Checks the types of a patch before it touches settings.json (Go gets the same from its typed
 * decode). A wrong type in the file would make the desktop app move the whole file aside.
 * null means "not mentioned", as for Go's pointer fields.
 */
export function parsePatch(p: unknown): ConfigPatch {
  if (p === null || typeof p !== 'object' || Array.isArray(p)) throw new Error('the patch must be an object')
  const o = p as Record<string, unknown>
  const out: ConfigPatch = {}
  const bad = (k: string, want: string) => new Error(`${k} must be ${want}`)
  for (const k of ['repoRoot', 'docsDir', 'adoWorkItemUrl', 'adoPrUrl', 'theme'] as const) {
    const v = o[k]
    if (v === undefined || v === null) continue
    if (typeof v !== 'string') throw bad(k, 'a string')
    out[k] = v
  }
  if (o.showMemory !== undefined && o.showMemory !== null) {
    if (typeof o.showMemory !== 'boolean') throw bad('showMemory', 'true or false')
    out.showMemory = o.showMemory
  }
  if (o.docsRoots !== undefined && o.docsRoots !== null) {
    if (!Array.isArray(o.docsRoots) || o.docsRoots.some((r) => typeof r !== 'string')) throw bad('docsRoots', 'a list of strings')
    out.docsRoots = [...(o.docsRoots as string[])]
  }
  return out
}

export interface RootCheck {
  ok: boolean
  repoRoot: string
  docsDir: string
  found: string[]
  missing: string[]
  message: string
  /** the roots to save for a folder that was just opened: "." (the whole of it) and any hidden folder kept. Empty from checkDocs */
  suggested: string[]
  /** the docs folder's top-level folders that hold any .md, sorted: the Settings chips */
  folders: string[]
}

const isDir = (p: string) => {
  if (S.pathReachesNetwork(p)) return false // a link to a share: never stat it
  try {
    return statSync(p).isDirectory()
  } catch {
    return false
  }
}

/** Go's filepath.Clean for the result of a folder pick: no trailing separator. */
const clean = (p: string) => {
  const n = path.normalize(p)
  return n.length > path.parse(n).root.length ? n.replace(/[\\/]+$/, '') : n
}

/** How many entries one markdown search looks at (a folder that runs out counts as having none), as in Go. */
const SCAN_BUDGET = 20000

/** True when dir holds a .md anywhere in scope (not under node_modules, dot folders or "_" folders). */
function hasMarkdownAt(dir: string, excludedFolders: string[], baseRel: string): boolean {
  if (!isDir(dir)) return false
  let seen = 0
  const walk = (d: string, rel: string): boolean => {
    let entries
    try {
      entries = readdirSync(d, { withFileTypes: true })
    } catch {
      return false
    }
    for (const e of entries) {
      if (++seen > SCAN_BUDGET) return false
      if (e.isDirectory()) {
        const childRel = rel ? `${rel}/${e.name}` : e.name
        if (!skipDir(e.name) && !isExcludedPath(childRel, excludedFolders, true) && walk(path.join(d, e.name), childRel))
          return true
      } else if (e.name.toLowerCase().endsWith('.md')) return true
    }
    return false
  }
  return walk(dir, baseRel)
}

function hasMarkdown(dir: string, excludedFolders: string[] = []): boolean {
  return hasMarkdownAt(dir, excludedFolders, '')
}

/** The docs folder's top-level folders that hold any .md, sorted (the same order as Go's byte sort for names in ASCII). */
function topFolders(dir: string, excludedFolders: string[] = []): string[] {
  if (!isDir(dir)) return []
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return []
  }
  return entries
    .filter(
      (e) =>
        e.isDirectory() &&
        !skipDir(e.name) &&
        !isExcludedPath(e.name, excludedFolders, true) &&
        hasMarkdownAt(path.join(dir, e.name), excludedFolders, e.name),
    )
    .map((e) => e.name)
    .sort()
}

/** Splits roots into those that exist under dir and those that do not. "." exists when the docs folder holds any .md. */
const probe = (dir: string, roots: string[], excludedFolders: string[] = []) => {
  const found: string[] = []
  const missing: string[] = []
  for (const r of roots) {
    if (!S.isWholeRoot(r) && isExcludedPath(r, excludedFolders, true)) {
      missing.push(r)
      continue
    }
    const root = S.isWholeRoot(r) ? dir : path.join(dir, r)
    const exists = S.isWholeRoot(r) ? hasMarkdown(dir, excludedFolders) : isDir(root)
    if (exists) found.push(r)
    else missing.push(r)
  }
  return { found, missing }
}

const rootLabel = (r: string) => (S.isWholeRoot(r) ? 'the docs folder itself' : r + '/')
const joinRoots = (roots: string[]) => roots.map(rootLabel).join(' · ')

/** What CheckDocs says when none of the asked-for roots exist (it has no auto-detect). */
export const expectsRootsMessage = (roots: string[]) => 'expects ' + joinRoots(roots) + ' inside the folder'

/** What a drive root (C:\ or /) is told: the walk and the recursive watcher have no total cap (ticket 46). */
export const DRIVE_ROOT_MESSAGE = 'a whole drive is too big to read; pick a folder inside it'

/** A drive root, or a link (junction, symlink) that leads to one. A path that reaches the network is not resolved here. */
function isDriveRoot(abs: string): boolean {
  if (path.parse(abs).root === abs) return true
  if (S.pathReachesNetwork(abs)) return false
  try {
    const real = realpathSync(abs)
    return path.parse(real).root === real
  } catch {
    return false
  }
}

/** A root that goes through a hidden folder. "." never reads one, so it is only saved because the user added it. */
const isHiddenRoot = (r: string) => S.isRootInside(r) && r.split(/[/\\]/).some((p) => p.startsWith('.') && p !== '.' && p !== '..')

/**
 * The pure part of CheckRoot. The folder given is the folder read, with everything inside it ("."), whatever its
 * layout; docs/ is no longer picked out of a project. Only a non-folder, a network path and a drive root are refused.
 * Hidden folders among the saved roots that exist in this folder stay selected, so adding one lasts.
 */
export function inspectRoot(abs: string, saved: string[] = [], excludedFolders: string[] = []): RootCheck {
  // a refusal names the usual roots in `missing`, as the Go app does
  const fail: RootCheck = { ok: false, repoRoot: '', docsDir: '', found: [], missing: [...S.DEFAULT_DOCS_ROOTS], message: '', suggested: [], folders: [] }
  // Web mode has no native folder dialog, so no network folder is ever "picked": always refused,
  // and before any file-system call (a stat on a UNC path starts SMB with the user's credentials).
  const shape = S.rootShapeError(abs)
  if (shape) return { ...fail, message: shape }
  if (!isDir(abs)) return { ...fail, message: 'that is not a folder' }
  abs = clean(abs)
  if (isDriveRoot(abs)) return { ...fail, message: DRIVE_ROOT_MESSAGE }
  const hidden = saved.filter(
    (r) => isHiddenRoot(r) && !isExcludedPath(r, excludedFolders, true) && isDir(path.join(abs, r)),
  )
  const found = [...(hasMarkdown(abs, excludedFolders) ? [S.WHOLE_DOCS_ROOT] : []), ...hidden]
  return {
    ...fail,
    ok: true,
    repoRoot: path.dirname(abs),
    docsDir: path.basename(abs),
    missing: [],
    found,
    suggested: [S.WHOLE_DOCS_ROOT, ...hidden],
    folders: topFolders(abs, excludedFolders),
  }
}

/** The pure part of CheckDocs: which roots exist under repoRoot/docsDir. OK means at least one. */
export function inspectDocs(
  repoRoot: string,
  docsDir: string,
  roots: string[],
  excludedFolders: string[] = [],
): RootCheck {
  if (roots.length === 0) roots = S.DEFAULT_DOCS_ROOTS
  const rc: RootCheck = { ok: false, repoRoot, docsDir, found: [], missing: [...roots], message: '', suggested: [], folders: [] }
  const shape = S.rootShapeError(repoRoot)
  if (shape) return { ...rc, message: shape }
  if (!isDir(repoRoot)) return { ...rc, message: 'that is not a folder' }
  if (docsDir === '') docsDir = S.DEFAULT_DOCS_DIR
  if (!S.isRelativeInside(docsDir)) return { ...rc, message: 'the docs folder must be inside the repo root' }
  if (roots.some((r) => !S.isRootInside(r))) return { ...rc, message: 'the docs roots must be folders inside the docs folder' }
  const docsPath = path.join(repoRoot, docsDir)
  const p = probe(docsPath, roots, excludedFolders)
  rc.found = p.found
  rc.missing = p.missing
  rc.folders = topFolders(docsPath, excludedFolders)
  rc.ok = p.found.length > 0
  if (!rc.ok) rc.message = expectsRootsMessage(roots)
  return rc
}

/** A local folder that exists now. A path that reaches a network share is never stat'ed. */
function isLocalDir(p: string): boolean {
  if (S.pathReachesNetwork(p)) return false
  try {
    return statSync(p).isDirectory()
  } catch {
    return false
  }
}

export class ShellService {
  private saved: S.Settings
  private extra: S.Extra = {}
  private override: { repoRoot: string; docsDir: string; docsRoots?: string[] } | null = null
  /** --evidence: in memory only, never saved, and it wins over the saved one (ticket 39) */
  private evidenceOverride: string | null = null
  /** Set when settings.json was corrupt and moved aside (the first-run screen follows). */
  loadError: string | null = null
  /** One line per settings.json field that was rejected on load and replaced by its default (L2). */
  loadWarnings: string[] = []

  constructor(
    private file: string,
    docsOverride?: string,
    evidenceOverride?: string,
  ) {
    const l = S.load(file)
    this.saved = l.settings
    this.extra = l.extra
    this.loadError = l.corrupt ?? null
    this.loadWarnings = l.rejected.map((r) => `settings: ${file}: ${r.field}: ${r.message}; using the default`)
    if (docsOverride) {
      const rc = inspectRoot(docsOverride, this.saved.docsRoots, this.getExcludedFolders())
      if (!rc.ok) throw new Error(`--docs ${docsOverride}: ${rc.message}`)
      this.override = { repoRoot: rc.repoRoot, docsDir: rc.docsDir, docsRoots: [...rc.suggested] }
    }
    if (evidenceOverride) {
      const abs = path.resolve(evidenceOverride)
      const err = evidenceRootError(abs)
      if (err) throw new Error(`--evidence ${evidenceOverride}: ${err}`)
      this.evidenceOverride = abs
    }
    if (MAP_FILES_KEY in this.extra) {
      const err = mapFilesError(this.extra[MAP_FILES_KEY])
      if (err) this.loadWarnings.push(`settings: ${file}: ${MAP_FILES_KEY}: ${err}; using the default`)
    }
    if (EXCLUDED_FOLDERS_KEY in this.extra) {
      const err = excludedFoldersError(this.extra[EXCLUDED_FOLDERS_KEY])
      if (err) this.loadWarnings.push(`settings: ${file}: ${EXCLUDED_FOLDERS_KEY}: ${err}; using the default`)
    }
  }

  private effective(): S.Settings {
    const cfg = { ...this.saved }
    if (this.override) Object.assign(cfg, this.override)
    return cfg
  }

  /** What DocsService reads on every call. */
  roots = (): Roots => {
    const cfg = this.effective()
    return { docs: S.docsPath(cfg), roots: [...cfg.docsRoots], excludedFolders: this.getExcludedFolders() }
  }

  getConfig(): S.Settings {
    return this.effective()
  }

  /** The folder given with --docs, which wins over the saved one for this session; null without it. */
  docsFromCommandLine(): string | null {
    return this.override ? S.docsPath(this.effective()) : null
  }

  /** The evidence root in effect: --evidence, else the saved one, else "". */
  evidenceRoot = (): string => {
    if (this.evidenceOverride) return this.evidenceOverride
    const v = this.extra[EVIDENCE_KEY]
    return typeof v === 'string' && evidenceRootError(v) === '' ? v : ''
  }

  getEvidence(): EvidenceRoot {
    const root = this.evidenceRoot()
    return { root, fromCommandLine: this.evidenceOverride !== null, reachable: root !== '' && isLocalDir(root) }
  }

  /** Saves the evidence root ("" clears it). --evidence still wins for this run. */
  setEvidence(p: string): EvidenceRoot {
    // checked as typed: resolving first would turn "relative/folder" into a folder under the server's cwd
    const typed = p.trim()
    const err = evidenceRootError(typed)
    if (err) throw new Error(`evidence folder: ${err}`)
    const v = typed === '' ? '' : path.resolve(typed)
    const base = this.fresh(['window', 'sidebarWidth', 'panelWidth', 'sidebarCollapsed'])
    const extra = { ...this.extra }
    if (v === '') delete extra[EVIDENCE_KEY]
    else extra[EVIDENCE_KEY] = v
    S.save(this.file, base, extra)
    this.saved = base
    this.extra = extra
    return this.getEvidence()
  }

  /** The map file names in effect: the saved list, else the default (ticket 47). */
  getMapFiles(): string[] {
    const v = this.extra[MAP_FILES_KEY]
    return mapFilesError(v) === '' ? normaliseMapFiles(v as string[]) : [...DEFAULT_MAP_FILES]
  }

  /** Saves the map file names. The default list is not written: the key is removed instead. */
  setMapFiles(names: unknown): string[] {
    const err = mapFilesError(names)
    if (err) throw new Error(`map files: ${err}`)
    const list = normaliseMapFiles(names as string[])
    const base = this.fresh(['window', 'sidebarWidth', 'panelWidth', 'sidebarCollapsed'])
    const extra = { ...this.extra }
    if (list.length === DEFAULT_MAP_FILES.length && list.every((n, i) => n === DEFAULT_MAP_FILES[i])) delete extra[MAP_FILES_KEY]
    else extra[MAP_FILES_KEY] = list
    S.save(this.file, base, extra)
    this.saved = base
    this.extra = extra
    return this.getMapFiles()
  }

  /** Excluded folder names and relative paths in effect (ticket 49). */
  getExcludedFolders(): string[] {
    const value = this.extra[EXCLUDED_FOLDERS_KEY]
    return excludedFoldersError(value) === '' ? normaliseExcludedFolders(value as string[]) : []
  }

  /** Saves the excluded folder list; an empty list leaves no extra key behind. */
  setExcludedFolders(entries: unknown): string[] {
    const err = excludedFoldersError(entries)
    if (err) throw new Error(`excluded folders: ${err}`)
    const list = normaliseExcludedFolders(entries as string[])
    const base = this.fresh(['window', 'sidebarWidth', 'panelWidth', 'sidebarCollapsed'])
    const extra = { ...this.extra }
    if (list.length === 0) delete extra[EXCLUDED_FOLDERS_KEY]
    else extra[EXCLUDED_FOLDERS_KEY] = list
    S.save(this.file, base, extra)
    this.saved = base
    this.extra = extra
    return this.getExcludedFolders()
  }

  /** Picks up hand edits to settings.json, keeping the UI state held in memory. */
  private fresh(keep: (keyof S.Settings)[]): S.Settings {
    let base = this.saved
    if (existsSync(this.file)) {
      try {
        const l = S.load(this.file)
        if (l.corrupt) throw new Error(l.corrupt)
        const disk = l.settings
        for (const k of keep) (disk as unknown as Record<string, unknown>)[k] = this.saved[k]
        this.extra = l.extra
        base = disk
      } catch {
        /* an unreadable file keeps what is in memory */
      }
    }
    return base
  }

  setConfig(patch: unknown): S.Settings {
    const p = parsePatch(patch)
    const base = this.fresh(['window', 'sidebarWidth', 'panelWidth', 'sidebarCollapsed'])
    const next: S.Settings = { ...base, docsRoots: [...base.docsRoots] }
    if (p.repoRoot !== undefined) next.repoRoot = p.repoRoot
    if (p.docsDir !== undefined) next.docsDir = p.docsDir
    if (p.docsRoots !== undefined) next.docsRoots = [...p.docsRoots]
    if (p.adoWorkItemUrl !== undefined) next.adoWorkItemUrl = p.adoWorkItemUrl
    if (p.adoPrUrl !== undefined) next.adoPrUrl = p.adoPrUrl
    if (p.showMemory !== undefined) next.showMemory = p.showMemory
    if (p.theme !== undefined) next.theme = p.theme
    S.validate(next)
    S.save(this.file, next, this.extra)
    // a folder chosen now (Change folder, Settings) replaces --docs for the rest of the session;
    // roots chosen now replace the ones detected for --docs
    if (this.override && (p.repoRoot !== undefined || p.docsDir !== undefined)) this.override = null
    else if (p.docsRoots !== undefined && this.override) this.override = { repoRoot: this.override.repoRoot, docsDir: this.override.docsDir }
    this.saved = next
    return this.effective()
  }

  private updateUI(change: (s: S.Settings) => void) {
    const base = { ...this.fresh(['window']) }
    change(base)
    S.save(this.file, base, this.extra)
    this.saved = base
  }

  setSidebarWidth(width: number): number {
    const w = S.clampSidebarWidth(Math.trunc(width))
    this.updateUI((c) => (c.sidebarWidth = w))
    return w
  }

  setPanelWidth(width: number): number {
    const w = S.clampPanelWidth(Math.trunc(width))
    this.updateUI((c) => (c.panelWidth = w))
    return w
  }

  setSidebarCollapsed(collapsed: boolean): boolean {
    this.updateUI((c) => (c.sidebarCollapsed = !!collapsed))
    return !!collapsed
  }

  checkRoot(abs: string): RootCheck {
    return inspectRoot(abs, this.saved.docsRoots, this.getExcludedFolders())
  }

  checkDocs(repoRoot: string, docsDir: string, roots: string[]): RootCheck {
    return inspectDocs(repoRoot, docsDir, roots, this.getExcludedFolders())
  }

  /** The vscode:// URL for a ticket (path relative to the docs root). The browser opens it. */
  async vscodeUrl(p: string, line: number): Promise<string> {
    const full = await resolveMarkdown(S.docsPath(this.effective()), p, this.getExcludedFolders())
    return vscodeUrl(path.resolve(full), Math.trunc(line) || 0)
  }
}
