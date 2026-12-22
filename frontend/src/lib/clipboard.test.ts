// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { copyText } from './clipboard'

const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
const execCommand = Object.getOwnPropertyDescriptor(document, 'execCommand')

afterEach(() => {
  if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard)
  else Reflect.deleteProperty(navigator, 'clipboard')
  if (execCommand) Object.defineProperty(document, 'execCommand', execCommand)
  else Reflect.deleteProperty(document, 'execCommand')
  document.body.innerHTML = ''
})

describe('copyText', () => {
  it('copies through execCommand when clipboard is missing or refuses', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('insecure context'))
    const exec = vi.fn(() => true)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    Object.defineProperty(document, 'execCommand', { configurable: true, value: exec })

    await expect(copyText('pay 05')).resolves.toBeUndefined()

    expect(writeText).toHaveBeenCalledWith('pay 05')
    expect(exec).toHaveBeenCalledWith('copy')
    expect(document.querySelector('textarea')).toBeNull()
  })

  it('uses the active dialog for fallback and restores focus', async () => {
    const outer = document.createElement('div')
    outer.setAttribute('role', 'dialog')
    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    const button = document.createElement('button')
    dialog.append(button)
    outer.append(dialog)
    document.body.append(outer)
    button.focus()
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('insecure context')) },
    })
    const exec = vi.fn(() => {
      const field = document.querySelector('textarea')
      expect(field?.parentElement).toBe(dialog)
      expect(document.activeElement).toBe(field)
      return true
    })
    Object.defineProperty(document, 'execCommand', { configurable: true, value: exec })

    await expect(copyText('in dialog')).resolves.toBeUndefined()

    expect(document.activeElement).toBe(button)
  })
})
