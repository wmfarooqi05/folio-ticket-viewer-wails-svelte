// Path rules, ported from internal/docs/paths.go (SafeJoin, ResolveMarkdown, skipDir).
// Zero dependencies: Node built-ins only. The contract tests run the same cases against
// the Go services, so the two cannot drift.
import { lstat, realpath } from 'node:fs/promises'
import { pathReachesNetwork } from './settings'
import path from 'node:path'

export class PathError extends Error {}
export const ERR_ESCAPES_ROOT = 'path escapes the docs root'
export const ERR_NOT_MARKDOWN = 'only .md files can be read'
export const ERR_EXCLUDED = 'file is in an excluded folder'

const escapes = () => new PathError(ERR_ESCAPES_ROOT)

/** Windows device names (CON, NUL, COM1 ...), with or without an extension. Node-only hardening. */
const DEVICE = /^(con|prn|aux|nul|conin\$|conout\$|com[1-9]|lpt[1-9])(\..*)?$/i

/** True when `p` is inside `root` (both already resolved). */
export function within(root: string, p: string): boolean {
  const rel = path.relative(root, p)
  return rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel)
}

const segments = (rel: string) => rel.split(/[/\\]/).filter((s) => s !== '')

/**
 * Whether a docs-relative file or folder is inside an excluded folder. Single-part entries
 * match a folder name anywhere; entries with separators match only from the docs root.
 */
export function isExcludedPath(rel: string, excludedFolders: string[], directory = false): boolean {
  const parts = segments(rel)
  const folders = (directory ? parts : parts.slice(0, -1)).map((part) => part.toLowerCase())
  return excludedFolders.some((entry) => {
    const match = segments(entry).map((part) => part.toLowerCase())
    if (match.length === 0) return false
    if (match.length === 1) return folders.includes(match[0])
    return match.every((part, i) => folders[i] === part) && folders.length >= match.length
  })
}

async function realPathWithMissingTail(full: string): Promise<string> {
  let current = full
  const tail: string[] = []
  for (;;) {
    try {
      return path.join(await realpath(current), ...tail.reverse())
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
      const parent = path.dirname(current)
      if (parent === current) throw e
      tail.push(path.basename(current))
      current = parent
    }
  }
}

/**
 * Resolves a POSIX path relative to root and refuses anything that could leave it:
 * absolute paths, drive letters, UNC and device paths, ".." segments, ":" (NTFS
 * alternate data streams) and symlinks or junctions pointing outside. A path that does not
 * exist yet is fine (the caller finds out when it reads).
 */
export async function safeJoin(root: string, rel: string, excludedFolders: string[] = []): Promise<string> {
  if (!root) throw new PathError('no docs root is configured')
  if (rel === '' || rel.includes('\0') || rel.includes(':')) throw escapes()
  if (rel.startsWith('/') || rel.startsWith('\\') || path.isAbsolute(rel) || path.win32.isAbsolute(rel)) throw escapes()
  const segs = segments(rel)
  if (segs.some((s) => s === '..' || DEVICE.test(s))) throw escapes()
  if (isExcludedPath(rel, excludedFolders)) throw new PathError(ERR_EXCLUDED)
  const full = path.join(root, ...segs)
  if (!within(root, full)) throw escapes()

  // A link anywhere on the way (in the docs folder, in a folder, in a link's target) that leads to
  // \\host\share would make the lstat and realpath below talk SMB with the user's credentials (a
  // hostile cloned repo). Resolve the path by hand first: lstat and readlink only, a part at a time.
  if (pathReachesNetwork(full)) throw escapes()

  // lstat every segment on the way: one that cannot be inspected is refused rather than
  // trusted. A missing one ends the walk (the target does not exist yet).
  let cur = root
  let missing = false
  for (const seg of segs) {
    cur = path.join(cur, seg)
    try {
      await lstat(cur)
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
        missing = true
        break
      }
      throw escapes()
    }
  }
  // Symlinks and junctions are followed here: the real target must be inside the real root.
  let realFull: string
  let realRoot: string
  try {
    realRoot = await realpath(root)
    realFull = await realPathWithMissingTail(full)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return full
    throw escapes()
  }
  const inside = within(realRoot, realFull)
  if (!missing && !inside) throw escapes()
  if (inside && isExcludedPath(path.relative(realRoot, realFull).split(path.sep).join('/'), excludedFolders))
    throw new PathError(ERR_EXCLUDED)
  return full
}

/** safeJoin plus the .md-only rule for reads. */
export async function resolveMarkdown(root: string, rel: string, excludedFolders: string[] = []): Promise<string> {
  const full = await safeJoin(root, rel, excludedFolders)
  if (path.extname(full).toLowerCase() !== '.md') throw new PathError(`${ERR_NOT_MARKDOWN}: ${rel}`)
  return full
}

/** The scope rule shared by the walk and the watcher: node_modules, dot folders and "_" folders. */
export const skipDir = (name: string) => name === 'node_modules' || name.startsWith('.') || name.startsWith('_')

/**
 * True when a path below a configured root (relative to that root) passes through no skipped folder. The root's own
 * parts are not checked: a hidden folder named as a root is read.
 */
export const inScope = (belowRoot: string) => !belowRoot.split(/[/\\]/).some(skipDir)
