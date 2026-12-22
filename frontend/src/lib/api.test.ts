import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  access: vi.fn(),
  saveCache: vi.fn(),
}))
vi.mock('./backend', () => ({ backend: mocks, isWeb: true }))

import { access, isViewOnly, saveCache } from './api'

beforeEach(() => {
  mocks.access.mockReset()
  mocks.saveCache.mockReset().mockResolvedValue(undefined)
})

describe('access mode', () => {
  it('does not send cache writes for a view-only client', async () => {
    mocks.access.mockResolvedValue({ viewOnly: true })
    expect(await access()).toEqual({ viewOnly: true })
    expect(isViewOnly()).toBe(true)
    await saveCache('v1', { files: {} })
    expect(mocks.saveCache).not.toHaveBeenCalled()
  })

  it('treats a failed access check as view-only', async () => {
    mocks.access.mockRejectedValue(new Error('offline'))
    await expect(access()).rejects.toThrow('offline')
    expect(isViewOnly()).toBe(true)
    await saveCache('v1', { files: {} })
    expect(mocks.saveCache).not.toHaveBeenCalled()
  })

  it('allows the desktop backend to save its cache', async () => {
    mocks.access.mockResolvedValue({ viewOnly: false })
    await access()
    await saveCache('v1', { files: {} })
    expect(mocks.saveCache).toHaveBeenCalledOnce()
  })
})
