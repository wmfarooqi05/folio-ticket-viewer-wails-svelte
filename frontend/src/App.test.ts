// @vitest-environment happy-dom
import { flushSync, mount, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  access: vi.fn(),
  getConfig: vi.fn(),
  onBench: vi.fn(),
}))
vi.mock('./lib/api', () => ({
  isWeb: true,
  access: mocks.access,
  getConfig: mocks.getConfig,
  onBench: mocks.onBench,
}))

import App from './App.svelte'

let app: ReturnType<typeof mount> | null = null
afterEach(() => {
  if (app) void unmount(app)
  app = null
  document.body.innerHTML = ''
  vi.resetAllMocks()
})

describe('view-only access', () => {
  it('waits for access before loading config and never shows folder or settings controls remotely', async () => {
    let resolveAccess!: (value: { viewOnly: boolean }) => void
    const calls: string[] = []
    mocks.access.mockImplementation(() => {
      calls.push('access')
      return new Promise((resolve) => (resolveAccess = resolve))
    })
    mocks.getConfig.mockImplementation(async () => {
      calls.push('config')
      return { repoRoot: '', docsDir: 'docs', theme: 'system', sidebarWidth: 0, panelWidth: 0, sidebarCollapsed: false }
    })
    mocks.onBench.mockReturnValue(vi.fn())

    app = mount(App, { target: document.body, props: { initial: null } })
    flushSync()
    expect(calls).toEqual(['access'])
    expect(document.querySelector('[aria-label="Settings"]')).toBeNull()
    expect(document.body.textContent).not.toContain('Change folder')

    resolveAccess({ viewOnly: true })
    await vi.waitFor(() => expect(document.body.textContent).toContain('Choose a folder on the PC that runs Folio.'))
    flushSync()

    expect(calls).toEqual(['access', 'config'])
    expect(document.querySelector('[aria-label="Settings"]')).toBeNull()
    expect(document.querySelector('input')).toBeNull()
    expect(document.body.textContent).not.toContain('Change folder')
  })
})
