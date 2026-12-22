import { afterEach, describe, expect, it, vi } from 'vitest'
import { backend } from './backend-http'

class FakeEventSource {
  static CONNECTING = 0
  static OPEN = 1
  static CLOSED = 2
  static instances: FakeEventSource[] = []

  readyState = FakeEventSource.CONNECTING
  closed = false
  listeners = new Map<string, ((event: unknown) => void)[]>()

  constructor() {
    FakeEventSource.instances.push(this)
  }

  addEventListener(type: string, listener: (event: unknown) => void) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener])
  }

  close() {
    this.closed = true
    this.readyState = FakeEventSource.CLOSED
  }

  dispatch(type: string, event: unknown = {}) {
    for (const listener of this.listeners.get(type) ?? []) listener(event)
  }
}

afterEach(() => {
  FakeEventSource.instances = []
  vi.unstubAllGlobals()
})

describe('backend event stream state', () => {
  it('marks a replaced stream as permanently closed', () => {
    vi.stubGlobal('EventSource', FakeEventSource)
    const state = vi.fn()
    backend.onDocsChanged(() => {}, state)
    const stream = FakeEventSource.instances[0]

    stream.dispatch('open')
    stream.dispatch('folio:replaced')

    expect(stream.closed).toBe(true)
    expect(state.mock.calls).toEqual([[true], [false, true]])
  })

  it('marks an HTTP-refused stream as permanently closed, not a reconnect', () => {
    vi.stubGlobal('EventSource', FakeEventSource)
    const state = vi.fn()
    backend.onDocsChanged(() => {}, state)
    const stream = FakeEventSource.instances[0]
    stream.readyState = FakeEventSource.CLOSED

    stream.dispatch('error')

    expect(stream.closed).toBe(true)
    expect(state).toHaveBeenCalledWith(false, true)
  })

  it('keeps a transient stream failure reconnectable', () => {
    vi.stubGlobal('EventSource', FakeEventSource)
    const state = vi.fn()
    backend.onDocsChanged(() => {}, state)
    const stream = FakeEventSource.instances[0]
    stream.dispatch('error')

    expect(stream.closed).toBe(false)
    expect(state).toHaveBeenCalledWith(false, false)
  })
})
