import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../engine/reset.js', () => ({ reset: vi.fn() }))
vi.mock('../engine/move_piece.js', () => ({ receive_penalty: vi.fn() }))

import { reset } from '../engine/reset.js'
import { receive_penalty } from '../engine/move_piece.js'
import { next_pieces$ } from './streams.js'
import { serverEvents } from './serverEvents.js'
import { makeFakeSocket, makeTestStore } from '../test-utils.js'

const setup = (replies = {}, state = {}) =>
  makeTestStore({ socket: makeFakeSocket(replies), handlers: serverEvents, state })

describe('server events', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    next_pieces$([])
  })

  it('connect / connected store our id', () => {
    const { store, socket } = setup()
    socket.id = 'abc'
    socket.receive('connect')
    expect(store.getState().player.id).toBe('abc')
    socket.receive('connected', { id: 'def' })
    expect(store.getState().player.id).toBe('def')
  })

  it('score_update only updates our own score', () => {
    const { store, socket } = setup({}, { player: { id: 'me' } })
    socket.receive('score_update', { id: 'other', score: 50 })
    expect(store.getState().game_state.score).toBe(0)
    socket.receive('score_update', { id: 'me', score: 300 })
    expect(store.getState().game_state.score).toBe(300)
  })

  it('room_update reloads the room list', async () => {
    const { store, socket } = setup({ room_list: [{ id: 'r', status: 'waiting' }] })
    socket.receive('room_update')
    await vi.waitFor(() => expect(store.getState().lobby.rooms).toEqual([{ id: 'r', status: 'waiting' }]))
  })

  it('room_update with no reply gives an empty list', async () => {
    const { store, socket } = setup({ room_list: undefined })
    socket.receive('room_update')
    await vi.waitFor(() => expect(store.getState().lobby.rooms).toEqual([]))
  })

  it('game_prep resets the board and marks the game as starting', () => {
    const { store, socket } = setup()
    socket.receive('game_prep')
    expect(reset).toHaveBeenCalled()
    expect(store.getState().game_state.status).toBe('starting')
  })

  it('game_start applies the room settings and starts playing', () => {
    const { store, socket } = setup()
    socket.receive('game_start', { mode: 'multi', gamemode: 'accel', level: 2, owner: { id: 'o', name: 'al' } })
    const gs = store.getState().game_state
    expect(gs).toMatchObject({ mode: 'multi', gamemode: 'accel', level: 2, status: 'playing' })
    expect(gs.owner).toEqual({ id: 'o', name: 'al' })
  })

  it('game_start without owner info keeps the current owner', () => {
    const { store, socket } = setup({}, { game_state: { owner: { id: 'keep', name: 'k' } } })
    socket.receive('game_start', { mode: 'single', gamemode: 'normal', level: 0 })
    expect(store.getState().game_state.owner).toEqual({ id: 'keep', name: 'k' })
  })

  it('game_win', () => {
    const { store, socket } = setup()
    socket.receive('game_win')
    expect(store.getState().game_state.status).toBe('game_win')
  })

  it('next_piece queues the piece', () => {
    const { socket } = setup()
    socket.receive('next_piece', 'T')
    socket.receive('next_piece', 'I')
    expect(next_pieces$()).toEqual(['T', 'I'])
  })

  it('penalty is applied to the board', () => {
    const { socket } = setup()
    socket.receive('penalty', 2)
    expect(receive_penalty).toHaveBeenCalledWith(2)
  })

  it('level, gamemode and owner updates', () => {
    const { store, socket } = setup()
    socket.receive('level', 4)
    socket.receive('gamemode', 'invis')
    socket.receive('owner', { id: 'x', name: 'bob' })
    const gs = store.getState().game_state
    expect(gs.level).toBe(4)
    expect(gs.gamemode).toBe('invis')
    expect(gs.owner).toEqual({ id: 'x', name: 'bob' })
  })

  it('spectrum and player_leave maintain the opponents', () => {
    const { store, socket } = setup()
    socket.receive('spectrum', { id: 's2', name: 'bob', score: 10, spectrum: [1], penalty: 0 })
    expect(store.getState().game_state.spectrums.s2).toEqual({ playerId: 'bob', score: 10, spec: [1], penalty: 0 })
    socket.receive('player_leave', 's2')
    expect(store.getState().game_state.spectrums).toEqual({})
  })
})
