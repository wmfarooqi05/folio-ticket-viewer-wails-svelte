// @vitest-environment happy-dom
import { flushSync, mount, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildIndex, fileAt } from '../lib/parser'
import { makeUrls } from '../lib/render/urls'
import HeaderCard from './HeaderCard.svelte'

let app: ReturnType<typeof mount> | null = null
afterEach(() => {
  if (app) void unmount(app)
  app = null
  document.body.innerHTML = ''
})

describe('view-only ticket header', () => {
  it('does not offer Open in VS Code', () => {
    const path = 'modules/pay/issues/05-refund-screen.md'
    const index = buildIndex([{ path, mtime: 1, text: '---\ntype: build\nstatus: open\n---\n# 05 — Refund\n' }], 'repo')
    const rec = fileAt(index, path)!
    app = mount(HeaderCard, {
      target: document.body,
      props: { rec, index, urls: makeUrls(null), onopen: vi.fn(), onexternal: vi.fn(), onvscode: vi.fn(), viewOnly: true },
    })
    flushSync()
    expect(document.body.textContent).not.toContain('Open in VS Code')
  })
})
