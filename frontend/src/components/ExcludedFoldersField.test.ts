// @vitest-environment happy-dom
import { flushSync, mount, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'

const getExcludedFolders = vi.fn()
const setExcludedFolders = vi.fn()
vi.mock('../lib/api', () => ({
  getExcludedFolders: (...args: unknown[]) => getExcludedFolders(...args),
  setExcludedFolders: (...args: unknown[]) => setExcludedFolders(...args),
}))

import ExcludedFoldersField from './ExcludedFoldersField.svelte'

let app: ReturnType<typeof mount> | null = null
afterEach(() => {
  if (app) void unmount(app)
  app = null
  document.body.innerHTML = ''
  getExcludedFolders.mockReset()
  setExcludedFolders.mockReset()
})

const tick = async () => {
  await new Promise((resolve) => setTimeout(resolve, 0))
  flushSync()
}
async function render(saved: string[], onchanged = vi.fn()) {
  getExcludedFolders.mockResolvedValue(saved)
  app = mount(ExcludedFoldersField, { target: document.body, props: { onchanged } })
  flushSync()
  await tick()
  return onchanged
}
const input = () => document.body.querySelector<HTMLInputElement>('input[aria-label="Folder name or path"]')!
const button = (label: string) => [...document.body.querySelectorAll('button')].find((item) => item.textContent?.trim() === label)
const type = (text: string) => {
  input().value = text
  input().dispatchEvent(new Event('input', { bubbles: true }))
  flushSync()
}

describe('the Excluded folders field (ticket 49)', () => {
  it('shows saved entries as removable chips', async () => {
    await render(['archive', 'modules/old'])
    expect(document.body.textContent).toContain('archive')
    expect(document.body.textContent).toContain('modules/old')
    expect(document.body.textContent).toContain('every folder with that name')
    expect(document.body.textContent).toContain('Saved on this computer, not in the repo.')
    expect(document.body.querySelector('[aria-label="Remove archive"]')).not.toBeNull()
    expect(document.body.querySelector('[aria-label="Remove modules/old"]')).not.toBeNull()
  })

  it('adds an entry and saves immediately, then tells the dialog to rebuild', async () => {
    const onchanged = await render(['archive'])
    setExcludedFolders.mockResolvedValue(['archive', 'vendor'])
    type(' vendor ')
    button('Add')!.click()
    await tick()
    expect(setExcludedFolders).toHaveBeenCalledWith(['archive', 'vendor'])
    expect(onchanged).toHaveBeenCalledOnce()
    expect(input().value).toBe('')
    expect(document.body.textContent).toContain('vendor')
  })

  it('removes a chip and saves the remaining list immediately', async () => {
    const onchanged = await render(['archive', 'modules/old'])
    setExcludedFolders.mockResolvedValue(['modules/old'])
    document.body.querySelector<HTMLButtonElement>('[aria-label="Remove archive"]')!.click()
    await tick()
    expect(setExcludedFolders).toHaveBeenCalledWith(['modules/old'])
    expect(onchanged).toHaveBeenCalledOnce()
    expect(document.body.querySelector('[aria-label="Remove archive"]')).toBeNull()
  })

  it('shows a validation refusal and does not report a successful change', async () => {
    const onchanged = await render(['archive'])
    setExcludedFolders.mockRejectedValue(new Error('excluded folders: "C:/bad" must be a relative folder inside the docs folder'))
    type('C:/bad')
    button('Add')!.click()
    await tick()
    expect(document.body.querySelector('[role="alert"]')?.textContent).toBe('"C:/bad" must be a relative folder inside the docs folder')
    expect(onchanged).not.toHaveBeenCalled()
    expect(input().value).toBe('C:/bad')
  })

  it('keeps Add and Remove disabled until the saved list has loaded', async () => {
    let finish!: (value: string[]) => void
    getExcludedFolders.mockReturnValue(new Promise<string[]>((resolve) => (finish = resolve)))
    app = mount(ExcludedFoldersField, { target: document.body })
    flushSync()
    expect(button('Add')!.disabled).toBe(true)
    finish(['archive'])
    await tick()
    expect(document.body.querySelector<HTMLButtonElement>('[aria-label="Remove archive"]')!.disabled).toBe(false)
  })

  it('shows load failures and keeps editing disabled', async () => {
    getExcludedFolders.mockRejectedValue(new Error('settings unavailable'))
    app = mount(ExcludedFoldersField, { target: document.body })
    flushSync()
    await tick()
    expect(document.body.querySelector('[role="alert"]')?.textContent).toBe('settings unavailable')
    expect(button('Add')!.disabled).toBe(true)
    expect(input().disabled).toBe(true)
    expect(setExcludedFolders).not.toHaveBeenCalled()
  })

  it('stops only plain Enter and associates the label and hint with the input', async () => {
    await render(['archive'])
    const seen: string[] = []
    document.addEventListener('keydown', (event) => seen.push(`${event.key}:${event.ctrlKey}`))
    input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }))
    input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(seen).toEqual(['Enter:true', 'Escape:false'])
    const field = input()
    expect(document.querySelector(`label[for="${field.id}"]`)).not.toBeNull()
    expect(field.getAttribute('aria-describedby')).toBeTruthy()
    expect(document.getElementById(field.getAttribute('aria-describedby')!)).not.toBeNull()
  })
})
