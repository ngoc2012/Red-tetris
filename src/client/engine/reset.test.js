import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockDispatch = vi.fn()
const streams = vi.hoisted(() => ({ next: ['I'], piece: 'T' }))

vi.mock('../state/streams.js', () => ({
  piece$: (v) => { if (v !== undefined) streams.piece = v; return streams.piece },
  next_pieces$: (v) => { if (v !== undefined) streams.next = v; return streams.next },
}))

vi.mock('../state/store.js', () => ({
  store: { dispatch: (...a) => mockDispatch(...a) },
  resetBoard: () => ({ type: 'game_state/resetBoard' }),
  setScore: (v) => ({ type: 'game_state/setScore', payload: v }),
}))

import { reset } from './reset.js'

describe('reset', () => {
  beforeEach(() => vi.clearAllMocks())

  it('resets board, score and piece streams', () => {
    reset()
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'game_state/resetBoard' })
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'game_state/setScore', payload: 0 })
    expect(streams.next).toEqual([])
    expect(streams.piece).toBe('')
  })
})
