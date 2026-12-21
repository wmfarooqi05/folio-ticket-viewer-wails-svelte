export async function copyText(text: string): Promise<void> {
  const active = document.activeElement
  const returnFocus = active instanceof HTMLElement || active instanceof SVGElement ? active : null
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return
    }
  } catch {
    // Clipboard permissions are not available on plain HTTP network addresses.
  }

  if (typeof document.execCommand !== 'function') throw new Error('copy is not available here')
  const field = document.createElement('textarea')
  field.value = text
  field.setAttribute('readonly', '')
  field.style.position = 'fixed'
  field.style.opacity = '0'
  const dialog = returnFocus?.closest('[role="dialog"]')
  if (dialog) dialog.append(field)
  else document.body.append(field)
  try {
    field.focus()
    field.select()
    if (!document.execCommand('copy')) throw new Error('copy failed')
  } finally {
    field.remove()
    if (returnFocus?.isConnected) returnFocus.focus()
  }
}
