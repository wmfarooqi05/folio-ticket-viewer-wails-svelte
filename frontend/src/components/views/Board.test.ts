// @vitest-environment happy-dom
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { flushSync, mount, unmount } from 'svelte'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { live } from '../../lib/live.svelte'
import { buildIndexFromDisk } from '../../lib/parser/node'
import type { Index } from '../../lib/parser'

import Board from './Board.svelte'

const mirror = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'fixtures', 'board-mirror')
let index: Index
let board: ReturnType<typeof mount> | null = null

beforeAll(async () => {
  index = await buildIndexFromDisk(mirror)
})

afterEach(() => {
  if (board) void unmount(board)
  board = null
  live.connected = false
  live.notLive = false
  document.body.innerHTML = ''
})

describe('mirror live status', () => {
  it('tells the board reader to reload after the stream is permanently closed', () => {
    live.notLive = true
    board = mount(Board, {
      target: document.body,
      props: { index, mapPath: 'modules/pay/map.md', onselect: () => {} },
    })
    flushSync()

    expect(document.body.textContent).toContain('Not live: reload the page')
  })
})
