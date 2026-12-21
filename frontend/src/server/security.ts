// Browser request checks for web mode. The Host check limits DNS rebinding, while
// the fetch metadata and Origin checks stop other sites reading the served files.
import { isIP } from 'node:net'
import os from 'node:os'
import type { IncomingMessage } from 'node:http'

/** The CSP of frontend/src/../index.html (a test keeps them equal), plus the one directive only a header can carry. */
export const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; worker-src 'none'"

/** The headers every response carries, errors and images included. */
export const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': CSP + "; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
}

export const REMOTE_API_ALLOWLIST = [
  'access',
  'getConfig',
  'docsFromCommandLine',
  'getMapFiles',
  'getExcludedFolders',
  'getEvidence',
  'evidenceFiles',
  'scan',
  'rescan',
  'readFile',
  'readBatch',
  'loadCache',
  'logTimings',
] as const

export const REMOTE_API_REFUSED = [
  'setConfig',
  'setMapFiles',
  'setExcludedFolders',
  'setEvidence',
  'setSidebarWidth',
  'setPanelWidth',
  'setSidebarCollapsed',
  'checkRoot',
  'checkDocs',
  'vscodeUrl',
  'saveCache',
  'clearData',
] as const

/** Classifies only the peer's socket address; request headers cannot make a client local. */
export function isLoopbackAddress(address: string | undefined): boolean {
  if (!address) return false
  const clean = address.toLowerCase().split('%')[0]
  if (isIP(clean) === 4) return Number(clean.split('.')[0]) === 127
  if (isIP(clean) !== 6) return false

  const words = ipv6Words(clean)
  if (!words) return false
  if (words.slice(0, 7).every((n) => n === 0) && words[7] === 1) return true
  return words.slice(0, 5).every((n) => n === 0) && words[5] === 0xffff && (words[6] >> 8) === 127
}

/** A loopback peer is local only under the two local URL hosts, never an arbitrary LAN alias. */
export function isLocalRequest(req: IncomingMessage, port: number): boolean {
  if (!isLoopbackAddress(req.socket.remoteAddress)) return false
  const host = (req.headers.host ?? '').toLowerCase()
  return host === `127.0.0.1:${port}` || host === `localhost:${port}`
}

function ipv6Words(address: string): number[] | null {
  let value = address
  const dotted = /(?:^|:)(\d{1,3}(?:\.\d{1,3}){3})$/.exec(value)
  if (dotted) {
    const bytes = dotted[1].split('.').map(Number)
    if (bytes.some((n) => n > 255)) return null
    value = value.slice(0, -dotted[1].length) + ((bytes[0] << 8) | bytes[1]).toString(16) + ':' + ((bytes[2] << 8) | bytes[3]).toString(16)
  }
  const halves = value.split('::')
  if (halves.length > 2) return null
  const left = halves[0] ? halves[0].split(':') : []
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : []
  const fill = halves.length === 2 ? 8 - left.length - right.length : 0
  if (fill < 0 || (halves.length === 1 && left.length !== 8)) return null
  const parts = [...left, ...Array(fill).fill('0'), ...right]
  if (parts.length !== 8 || parts.some((x) => !/^[\da-f]{1,4}$/.test(x))) return null
  return parts.map((x) => Number.parseInt(x, 16))
}

export function ipv4Addresses(): string[] {
  return [
    ...new Set(
      Object.values(os.networkInterfaces())
        .flat()
        .filter((i) => i && i.family === 'IPv4' && !i.internal)
        .map((i) => i!.address),
    ),
  ]
}

/** Without LAN serving, the accepted Host names stay exactly as before. */
export function hostAllowed(host: string | undefined, port: number, lan = false): boolean {
  const value = (host ?? '').toLowerCase()
  if (value === `127.0.0.1:${port}` || value === `localhost:${port}`) return true
  if (!lan) return false
  const names = [os.hostname().toLowerCase(), `${os.hostname().toLowerCase()}.local`]
  return [...ipv4Addresses(), ...names].some((name) => value === `${name.toLowerCase()}:${port}`)
}

export type Verdict = { ok: true } | { ok: false; status: number; message: string }
const no = (status: number, message: string): Verdict => ({ ok: false, status, message })

function isDocumentNavigation(req: IncomingMessage, rawPath: string): boolean {
  return (
    (req.method === 'GET' || req.method === 'HEAD') &&
    req.headers['sec-fetch-mode'] === 'navigate' &&
    req.headers['sec-fetch-dest'] === 'document' &&
    !rawPath.startsWith('/api/') &&
    !rawPath.startsWith('/doc/') &&
    !rawPath.startsWith('/evidence/')
  )
}

/** Host is always checked. Only top-level document navigation may be cross-site. */
export function checkOrigin(req: IncomingMessage, port: number, rawPath = '/', lan = false): Verdict {
  if (!hostAllowed(req.headers.host, port, lan)) return no(403, 'Forbidden: unexpected Host header')
  const navigation = isDocumentNavigation(req, rawPath)
  const site = req.headers['sec-fetch-site']
  if (site !== undefined && site !== 'same-origin' && site !== 'none' && !navigation)
    return no(403, 'Forbidden: cross-site request')
  const origin = req.headers.origin
  if (origin !== undefined && origin !== `http://${req.headers.host}` && !navigation)
    return no(403, 'Forbidden: cross-origin request')
  return { ok: true }
}
