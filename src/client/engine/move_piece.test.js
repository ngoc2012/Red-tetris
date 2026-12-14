import { describe, it, expect, vi, beforeEach } from 'vitest'
import { WIDTH } from '../../common/constants.js'
import { PieceState } from '../../common/enums.js'
import { empty_board, PENALTY, can_move } from './tetris.js'

const { s, stream } = vi.hoisted(() => {
  const s = {}
  const stream = (key) => (v) => { if (v !== undefined) s[key] = v; return s[key] }
  return { s, stream }
})
const mockDispatch = vi.fn((action) => {
  if (action.type === 'game_state/setBoard') s.board = action.payload
  if (action.type === 'game_state/setStatus') s.status = action.payload
})
const mockEmit = vi.fn()
const mockPlay = vi.fn(() => Promise.resolve())

vi.mock('../state/streams.js', () => ({
  piece$: stream('piece'),
  rot$: stream('rot'),
  pos$: stream('pos'),
  next_pieces$: stream('next'),
  fall_count$: stream('fall'),
  lock_count$: stream('lock'),
  state$: stream('state'),
}))
vi.mock('../socket.js', () => ({ default: { emit: (...a) => mockEmit(...a) } }))
vi.mock('../state/store.js', () => ({
  store: {
    dispatch: (...a) => mockDispatch(...a),
    getState: () => ({ game_state: { board: s.board, status: s.status } }),
  },
  setStatus: (v) => ({ type: 'game_state/setStatus', payload: v }),
  setBoard: (v) => ({ type: 'game_state/setBoard', payload: v }),
}))

import {
  fits, init_new_piece, place_piece, rotate_piece, hard_drop, receive_penalty,
} from './move_piece.js'

const fill_row = (b, r) => b.map((c, i) => (Math.floor(i / WIDTH) === r ? 'T' : c))

describe('move_piece (side-effect layer)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    Object.assign(s, {
      piece: 'O', rot: 0, pos: 3, next: ['I', 'S'], fall: 5, lock: 5,
      state: PieceState.LOCKED, board: empty_board(), status: 'playing',
    })
    globalThis.Audio = vi.fn(function () { return { play: mockPlay } })
  })

  it('fits delegates to can_move with current state', () => {
    expect(fits(3, 0, 0)).toBe(true)
    expect(fits(1000, 0, 0)).toBe(false)
  })

  it('init_new_piece takes the next piece and asks the server for one more', () => {
    init_new_piece()
    expect(s.piece).toBe('I')
    expect(s.next).toEqual(['S'])
    expect(s.pos).toBe(3)
    expect(s.rot).toBe(0)
    expect(s.fall).toBe(0)
    expect(s.lock).toBe(0)
    expect(s.state).toBe(PieceState.FALLING)
    expect(mockEmit).toHaveBeenCalledWith('next_piece')
  })

  describe('place_piece', () => {
    it('writes the piece and spawns the next one', () => {
      s.pos = 183
      place_piece()
      expect(s.board.filter((c) => c === 'O')).toHaveLength(4)
      expect(s.piece).toBe('I')
      expect(mockEmit).not.toHaveBeenCalledWith('cleared_a_line', expect.anything())
    })

    it('reports cleared lines and plays a sound', () => {
      // two bottom rows: row 21 full except cols 4,5 ; O at bottom fills them
      s.board = fill_row(empty_board(), 21).map((c, i) => (i === 214 || i === 215 ? '' : c))
      s.board = s.board.map((c, i) => (i === 204 || i === 205 ? '' : c))
      s.pos = 203
      place_piece()
      expect(mockEmit).toHaveBeenCalledWith('cleared_a_line', 1)
      expect(mockPlay).toHaveBeenCalled()
    })

    it('sets game_over when the buffer zone is reached', () => {
      s.pos = 3
      place_piece()
      expect(s.status).toBe('game_over')
      expect(mockEmit).not.toHaveBeenCalledWith('next_piece')
    })

    it('works without Audio support', () => {
      delete globalThis.Audio
      s.board = fill_row(empty_board(), 21).map((c, i) => (i === 214 || i === 215 ? '' : c))
      s.board = s.board.map((c, i) => (i === 204 || i === 205 ? '' : c))
      s.pos = 203
      expect(() => place_piece()).not.toThrow()
    })
  })

  it('rotate_piece updates pos and rot streams', () => {
    s.piece = 'T'
    s.pos = 43
    rotate_piece()
    expect(s.rot).toBe(1)
  })

  it('hard_drop lands the piece on the floor', () => {
    s.pos = 43
    hard_drop()
    expect(s.board[214]).toBe('O')
    expect(s.board[215]).toBe('O')
  })

  describe('receive_penalty', () => {
    it('ignores 0 rows', () => {
      receive_penalty(0)
      expect(mockDispatch).not.toHaveBeenCalled()
    })
    it('ignores penalties when not playing', () => {
      s.status = 'waiting'
      receive_penalty(2)
      expect(mockDispatch).not.toHaveBeenCalled()
    })
    it('adds penalty rows and lifts the falling piece', () => {
      s.pos = 193 // O on the two bottom rows
      receive_penalty(2)
      expect(s.board.slice(-2 * WIDTH).every((c) => c === PENALTY)).toBe(true)
      expect(can_move(s.board, 'O', s.pos, 0, 0)).toBe(true)
      expect(s.pos).toBeLessThan(193)
    })
  })
})
