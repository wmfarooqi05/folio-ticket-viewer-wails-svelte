// The folio command: argument parsing, the browser launch and the shutdown. The bundled
// folio-web.mjs is this file plus the server, with no dependencies.
import { spawn, type SpawnOptions } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { start, type Running } from './server'

export interface Args {
  docs?: string
  /** the folder the factory stages evidence in (ticket 39) */
  evidence?: string
  port: number
  portSpecified: boolean
  lan: boolean
  open: boolean
  /** open an Edge app window (no tabs or address bar) instead of a browser tab; Windows only */
  app: boolean
  help: boolean
  version: boolean
}

export const HELP = `folio: a read-only viewer for Markdown tickets, in your browser

Usage:
  folio [<folder>] [--evidence <folder>] [--port <n>] [--lan] [--app] [--no-open]
  folio --docs <folder> ...      the same, with the folder named by --docs

Examples:
  folio .                     this folder (a repo root, or its docs folder)
  folio ../other-repo --app   another folder, in an Edge app window

Options:
  <folder>, --docs <path>
                  any local folder, read with every folder inside it (node_modules and folders that
                  start with . or _ are skipped; Settings can add a hidden folder). Settings can
                  exclude a folder name at any depth or a path relative to the opened folder.
                  A drive root is refused. A folder's map (board, graph) is its map.md, or its
                  README.md when an issues/ folder of tickets sits beside it; Settings can change
                  the names
  --evidence <folder>
                  the folder agents stage evidence in (screenshots, videos). Folio shows a ticket's
                  evidence files only from inside this folder. For this run only; Settings can save one
  --port <n>      listen on this port (default: 4400, then a random free port if busy)
  --lan           let other devices on this network read these docs
  --app           open Folio in an Edge app window (no tabs or address bar). Windows only: on other
                  systems, or when Edge is not found, the normal browser opens instead
  --no-open       print the URL but do not open the browser (it wins over --app)
  --version       print the version
  --help          show this text

The server listens on 127.0.0.1 unless --lan is set. Anyone on the local network can read the docs in --lan mode.
`

export function parseArgs(argv: string[]): Args {
  const a: Args = { port: 4400, portSpecified: false, lan: false, open: true, app: false, help: false, version: false }
  // ticket 44: `folio .` is `folio --docs .`; the folder may be given once, either way
  const setDocs = (v: string) => {
    if (a.docs !== undefined) throw new Error('give the docs folder once: "folio <folder>" or "--docs <folder>", not both')
    a.docs = v
  }
  const value = (i: number, name: string) => {
    const v = argv[i + 1]
    if (v === undefined || v.startsWith('--')) throw new Error(`${name} needs a value`)
    return v
  }
  for (let i = 0; i < argv.length; i++) {
    const [flag, inline] = argv[i].startsWith('--') && argv[i].includes('=') ? [argv[i].slice(0, argv[i].indexOf('=')), argv[i].slice(argv[i].indexOf('=') + 1)] : [argv[i], undefined]
    const take = () => {
      if (inline !== undefined) return inline
      const v = value(i, flag)
      i++
      return v
    }
    switch (flag) {
      case '--docs':
        setDocs(take())
        break
      case '--evidence':
        a.evidence = take()
        break
      case '--port': {
        const v = take()
        if (!/^\d+$/.test(v) || Number(v) > 65535) throw new Error(`--port must be a number from 0 to 65535, not "${v}"`)
        a.port = Number(v)
        a.portSpecified = true
        break
      }
      case '--lan':
        a.lan = true
        break
      case '--app':
        a.app = true
        break
      case '--no-open':
        a.open = false
        break
      case '--help':
      case '-h':
        a.help = true
        break
      case '--version':
      case '-v':
        a.version = true
        break
      default:
        // a bare word is the docs folder (a folder whose name starts with "-" needs --docs)
        if (inline === undefined && !argv[i].startsWith('-')) setDocs(argv[i])
        else throw new Error(`unknown argument "${argv[i]}"`)
    }
  }
  return a
}

/**
 * Ticket 48: on Windows, a folder typed with a trailing backslash inside quotes ("C:\my folder\", or
 * 'C:\my folder\' through npm) reaches Node as `C:\my folder"`: the backslash escapes the closing quote,
 * and every argument after it is swallowed into the same one (`C:\my folder" --no-open --port 4100`).
 * No Windows path or folio option can hold a `"`, so an argument with one is cut there: the part before
 * is the value, and the rest is split on spaces into the arguments that were typed. Other systems, where
 * `"` is a legal file name character, keep argv as it is.
 */
export function repairArgv(argv: string[], platform: NodeJS.Platform = process.platform): string[] {
  if (platform !== 'win32') return argv
  return argv.flatMap((a) => {
    const i = a.indexOf('"')
    if (i < 0) return [a]
    const rest = a.slice(i).replace(/"/g, ' ').trim()
    return [...(i > 0 ? [a.slice(0, i)] : []), ...(rest ? rest.split(/\s+/) : [])]
  })
}

/** The only URL shape that is ever handed to the OS: loopback and a port. */
export const isSafeUrl = (url: string) => /^http:\/\/127\.0\.0\.1:\d+\/$/.test(url)

/** Opens the default browser. A fixed command and an argument array: no shell string, no user input. */
export function openBrowser(url: string): void {
  // Only the exact loopback URL shape is ever passed to the OS.
  if (!isSafeUrl(url)) return
  const [cmd, args] =
    process.platform === 'win32' ? ['cmd.exe', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]]
  try {
    const child = spawn(cmd, args, { stdio: 'ignore', detached: true, windowsHide: true })
    child.on('error', () => {}) // no browser to open (a server): the printed URL is enough
    child.unref()
  } catch {
    /* same */
  }
}

/** Where Edge lives on Windows: both Program Files folders, then a per-user install. A base that is not a full drive path (C:...) is ignored, so a relative variable cannot pick up an msedge.exe from the working folder. */
export function edgePaths(env: NodeJS.ProcessEnv): string[] {
  const tail = ['Microsoft', 'Edge', 'Application', 'msedge.exe']
  return [env['ProgramFiles(x86)'], env.ProgramFiles, env.LOCALAPPDATA].filter((b): b is string => !!b && /^[A-Za-z]:[\\/]/.test(b)).map((b) => path.win32.join(b, ...tail))
}

/** What openApp needs from the machine, so a test can stand in for all of it. */
export interface AppDeps {
  platform: NodeJS.Platform
  env: NodeJS.ProcessEnv
  exists: (file: string) => boolean
  spawn: (cmd: string, args: string[], opts: SpawnOptions) => { on(ev: 'error', cb: () => void): unknown; unref(): void }
  /** the normal browser opener, used as the fallback */
  openBrowser: (url: string) => void
  note: (line: string) => void
}

const realDeps: AppDeps = { platform: process.platform, env: process.env, exists: existsSync, spawn, openBrowser, note: (l) => console.error(l) }

export async function startWithFallback<T>(
  startAtPort: (port: number) => Promise<T>,
  port: number,
  portSpecified: boolean,
  note: (line: string) => void = (line) => console.error(line),
): Promise<T> {
  try {
    return await startAtPort(port)
  } catch (e) {
    const err = e as NodeJS.ErrnoException
    if (portSpecified || port !== 4400 || (err.code !== 'EADDRINUSE' && err.code !== 'EACCES')) throw e
    note('folio: port 4400 is unavailable; using a random free port.')
    return startAtPort(0)
  }
}

/**
 * `--app`: opens `msedge.exe --app=<url>` (a window with no tabs or address bar). The exe is found at its
 * usual install paths, never through a shell or `where`, and the only argument is the exact loopback URL
 * the server built. On any failure (not Windows, no Edge, a refused URL, a failed start) it falls back to
 * the normal browser opener and prints one line saying so. Returns what it tried first.
 */
export function openApp(url: string, deps: AppDeps = realDeps): 'edge' | 'browser' {
  const fallback = (why: string): 'browser' => {
    deps.note(`folio: ${why}; opening the browser instead.`)
    deps.openBrowser(url)
    return 'browser'
  }
  if (!isSafeUrl(url)) return fallback('the link is not a loopback address')
  if (deps.platform !== 'win32') return fallback('--app works on Windows only')
  const exe = edgePaths(deps.env).find((p) => deps.exists(p))
  if (!exe) return fallback('Microsoft Edge was not found')
  try {
    const child = deps.spawn(exe, ['--app=' + url], { detached: true, stdio: 'ignore', shell: false })
    child.on('error', () => fallback('Edge could not be started'))
    child.unref()
    return 'edge'
  } catch {
    return fallback('Edge could not be started')
  }
}

export async function main(argv: string[], version = ''): Promise<void> {
  let args: Args
  try {
    args = parseArgs(repairArgv(argv))
  } catch (e) {
    console.error(`folio: ${(e as Error).message}\n\n${HELP}`)
    process.exit(2)
  }
  if (args.help) return void console.log(HELP)
  if (args.version) return void console.log(version || 'dev')
  if (Number(process.versions.node.split('.')[0]) < 22) {
    console.error(`folio needs Node 22 or newer (this is ${process.version}).`)
    process.exit(1)
  }

  const here = path.dirname(fileURLToPath(import.meta.url))
  const distDir = process.env.FOLIO_DIST || path.join(here, 'dist')
  if (!existsSync(path.join(distDir, 'index.html'))) {
    console.error(`folio: the built frontend is missing (${distDir}). Run "npm run build:web" first.`)
    process.exit(1)
  }

  let running: Running
  try {
    running = await startWithFallback(
      (port) =>
        start({
          distDir,
          docs: args.docs ? path.resolve(args.docs) : undefined,
          evidence: args.evidence ? path.resolve(args.evidence) : undefined,
          port,
          lan: args.lan,
        }),
      args.port,
      args.portSpecified,
    )
  } catch (e) {
    const err = e as NodeJS.ErrnoException
    console.error(err.code === 'EADDRINUSE' ? `folio: port ${args.port} is already in use` : `folio: ${err.message}`)
    process.exit(1)
  }
  if (running.shell.loadError) console.error(`folio: ${running.shell.loadError}`)
  for (const w of running.shell.loadWarnings) console.error(`folio: ${w}`)
  console.log(`Folio is running:\n\n  ${running.url}`)
  if (args.lan) {
    for (const url of running.lanUrls) console.log(`  ${url}`)
    console.log('Anyone on your network can read these docs.')
    console.log('Windows Firewall may ask once.')
  }
  console.log('\nPress Ctrl+C to stop.')
  if (args.open) {
    if (args.app) openApp(running.url)
    else openBrowser(running.url)
  }

  const stop = () => {
    void running.close().then(() => process.exit(0))
    setTimeout(() => process.exit(0), 2000).unref()
  }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
}
