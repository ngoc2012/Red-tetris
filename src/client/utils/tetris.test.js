import { describe, it, expect } from 'vitest'
import { WIDTH, BUFFER, LENGTH, LEFT, RIGHT, ROT } from '../../common/constants.js'
import {
  PENALTY,
  empty_board,
  next_rot,
  board_to_block,
  block_to_board,
  can_move,
  rotate,
  drop_pos,
  add_block_to_board,
  clear_full_rows,
  add_penalty,
  lift_piece,
  is_topped_out,
  board_to_spectrum,
} from './tetris.js'

const SIZE = (LENGTH + BUFFER) * WIDTH
const row_start = (r) => r * WIDTH
const fill_row = (board, r, v = 'T') =>
  board.map((c, i) => (Math.floor(i / WIDTH) === r ? v : c))
const set = (board, r, c, v = 'T') =>
  board.map((x, i) => (i === r * WIDTH + c ? v : x))

describe('tetris (pure functions)', () => {
  it('empty_board has the right size and is empty', () => {
    const b = empty_board()
    expect(b).toHaveLength(SIZE)
    expect(b.every((c) => c === '')).toBe(true)
  })

  describe('next_rot', () => {
    it('increments rotation', () => expect(next_rot('T', 0)).toBe(1))
    it('wraps to 0', () => expect(next_rot('T', 3)).toBe(0))
    it('O has a single rotation', () => expect(next_rot('O', 0)).toBe(0))
  })

  describe('coordinates', () => {
    it('board_to_block gives [0,0] at piece origin', () =>
      expect(board_to_block(3, 3, 0)).toEqual([0, 0]))
    it('board_to_block offsets', () => {
      expect(board_to_block(3, 4, 0)).toEqual([1, 0])
      expect(board_to_block(3, 3, 1)).toEqual([0, 1])
    })
    it('block_to_board is the inverse', () => {
      expect(block_to_board(3, 0, 0)).toEqual([3, 0])
      expect(block_to_board(13, 2, 1)).toEqual([5, 2])
    })
    it('block_to_board wraps columns onto the next row', () =>
      expect(block_to_board(8, 3, 0)).toEqual([1, 1]))
  })

  describe('can_move', () => {
    it('true on an empty board', () =>
      expect(can_move(empty_board(), 'T', 3, 0, 0)).toBe(true))
    it('false below the bottom', () =>
      expect(can_move(empty_board(), 'T', (LENGTH + BUFFER) * WIDTH, 0, 0)).toBe(false))
    it('false on an occupied cell', () => {
      // T rot 0 occupies (row 1, col 3..5) when pos = 3
      expect(can_move(set(empty_board(), 1, 4), 'T', 3, 0, 0)).toBe(false)
    })
    it('false when moving right through the wall', () =>
      expect(can_move(empty_board(), 'O', 9, RIGHT, 0)).toBe(false))
    it('false when moving left through the wall', () =>
      expect(can_move(empty_board(), 'I', 9, LEFT, 0)).toBe(false))
    it('false when a rotation would wrap around', () =>
      expect(can_move(empty_board(), 'I', 8, ROT, 0)).toBe(false))
    it('does not mutate the board', () => {
      const b = empty_board()
      can_move(b, 'T', 3, 0, 0)
      expect(b).toEqual(empty_board())
    })
  })

  describe('rotate', () => {
    it('rotates in place when possible', () =>
      expect(rotate(empty_board(), 'T', 23, 0)).toEqual({ pos: 23, rot: 1 }))
    it('stays unchanged when no kick works', () => {
      const full = empty_board().map((_, i) => (i >= 40 ? 'Z' : ''))
      expect(rotate(full, 'I', 13, 0)).toEqual({ pos: 13, rot: 0 })
    })
    it('kicks right off the left wall', () => {
      // T rot 1 at pos 19 has its column at 0; rotating needs col -1 -> kick
      const r = rotate(empty_board(), 'T', 19, 1)
      expect(r.rot).toBe(2)
      expect(r.pos).not.toBe(19)
    })
    it('I piece double kick', () => {
      // I vertical (rot 1) against the left wall
      const r = rotate(empty_board(), 'I', 18, 1)
      expect(r.rot).toBe(2)
    })
    it('I piece double kick from rot 3', () => {
      const r = rotate(empty_board(), 'I', 28, 3)
      expect(r.rot).toBe(0)
    })
  })

  describe('drop_pos', () => {
    it('drops to the floor on an empty board', () => {
      const p = drop_pos(empty_board(), 'O', 3, 0)
      expect(can_move(empty_board(), 'O', p, 0, 0)).toBe(true)
      expect(can_move(empty_board(), 'O', p + WIDTH, 0, 0)).toBe(false)
    })
    it('stops on the pile', () => {
      const b = fill_row(empty_board(), 15)
      const p = drop_pos(b, 'O', 3, 0)
      expect(can_move(b, 'O', p + WIDTH, 0, 0)).toBe(false)
      expect(Math.floor(p / WIDTH)).toBeLessThan(15)
    })
  })

  describe('add_block_to_board', () => {
    it('writes the piece letter on the board', () => {
      const b = add_block_to_board(empty_board(), 'O', 3, 0)
      expect(b.filter((c) => c === 'O')).toHaveLength(4)
    })
    it('returns a new array', () => {
      const b = empty_board()
      expect(add_block_to_board(b, 'O', 3, 0)).not.toBe(b)
      expect(b.every((c) => c === '')).toBe(true)
    })
  })

  describe('clear_full_rows', () => {
    it('nothing to clear', () => {
      const r = clear_full_rows(empty_board())
      expect(r.cleared).toBe(0)
      expect(r.board).toEqual(empty_board())
    })
    it('clears full rows and shifts down', () => {
      let b = fill_row(fill_row(empty_board(), 21), 20)
      b = set(b, 19, 0, 'L')
      const r = clear_full_rows(b)
      expect(r.cleared).toBe(2)
      expect(r.board).toHaveLength(SIZE)
      expect(r.board[row_start(21)]).toBe('L')
    })
    it('penalty rows are indestructible', () => {
      const r = clear_full_rows(fill_row(empty_board(), 21, PENALTY))
      expect(r.cleared).toBe(0)
    })
  })

  describe('add_penalty', () => {
    it('no-op for 0 rows', () => {
      const b = empty_board()
      expect(add_penalty(b, 0)).toBe(b)
    })
    it('adds penalty rows at the bottom and shifts up', () => {
      const b = set(empty_board(), 21, 0, 'T')
      const r = add_penalty(b, 2)
      expect(r).toHaveLength(SIZE)
      expect(r.slice(-2 * WIDTH).every((c) => c === PENALTY)).toBe(true)
      expect(r[row_start(19)]).toBe('T')
    })
  })

  describe('lift_piece', () => {
    it('keeps the position when the piece fits', () =>
      expect(lift_piece(empty_board(), 'O', 103, 0)).toBe(103))
    it('lifts the piece above new obstacles', () => {
      const b = fill_row(empty_board(), 11, PENALTY)
      const p = lift_piece(b, 'O', 103, 0)
      expect(p).toBeLessThan(103)
      expect(can_move(b, 'O', p, 0, 0)).toBe(true)
    })
    it('no piece -> unchanged', () =>
      expect(lift_piece(empty_board(), '', 50, 0)).toBe(50))
  })

  describe('is_topped_out', () => {
    it('false on empty board', () => expect(is_topped_out(empty_board())).toBe(false))
    it('true when the hidden buffer is used', () =>
      expect(is_topped_out(set(empty_board(), 1, 4))).toBe(true))
  })

  describe('board_to_spectrum', () => {
    it('all zeros on empty board', () =>
      expect(board_to_spectrum(empty_board())).toEqual({
        spectrum: Array(WIDTH).fill(0),
        penalty: 0,
      }))
    it('column heights', () => {
      let b = set(empty_board(), 21, 0)
      b = set(b, 12, 5)
      b = set(b, 21, 5)
      const { spectrum } = board_to_spectrum(b)
      expect(spectrum[0]).toBe(1)
      expect(spectrum[5]).toBe(10)
      expect(spectrum[9]).toBe(0)
    })
    it('counts penalty rows separately', () => {
      let b = add_penalty(empty_board(), 3)
      b = set(b, 18, 2)
      const r = board_to_spectrum(b)
      expect(r.penalty).toBe(3)
      expect(r.spectrum[2]).toBe(4)
    })
  })
})
