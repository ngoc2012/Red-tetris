import React from 'react'
import { render, screen, cleanup, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { Provider } from 'react-redux'
import { Gamemode, Mode } from '../../common/enums.js'
import { makeFakeSocket, makeTestStore } from '../test-utils.js'

let mockParams = { roomid: '0', name: 'testplayer' }

vi.mock('react-router-dom', () => ({
  useParams: () => mockParams,
  Link: ({ children, to }) => <a href={to}>{children}</a>,
}))

vi.mock('../engine/reset.js', () => ({ reset: vi.fn() }))
vi.mock('../hooks/useGameLoop.js', () => ({ useGameLoop: vi.fn() }))
vi.mock('../hooks/useKeyboard.js', () => ({ useKeyboard: vi.fn() }))
vi.mock('../components/Board.jsx', () => ({ Board: () => <div data-testid="board">Board</div> }))
vi.mock('../components/Info.jsx', () => ({ Info: () => <div data-testid="info">Info</div> }))
vi.mock('../components/Help.jsx', () => ({ Help: () => <div data-testid="help">Help</div> }))

import { reset } from '../engine/reset.js'
import { useGameLoop } from '../hooks/useGameLoop.js'
import { useKeyboard } from '../hooks/useKeyboard.js'
import { Game } from './Game.jsx'

const ROOM = {
  status: 'waiting', gamemode: Gamemode.ACCEL, mode: Mode.MULTI, level: 5,
  owner: { id: 'o', name: 'alice' },
}

const setup = (join_reply = { success: true, room: ROOM }) => {
  const socket = makeFakeSocket(join_reply === undefined ? {} : { join_room: join_reply })
  const { store } = makeTestStore({
    socket,
    state: { game_state: { spectrums: { x: { playerId: 'old' } } } },
  })
  const view = render(<Provider store={store}><Game /></Provider>)
  return { store, socket, ...view }
}

describe('Game page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockParams = { roomid: '0', name: 'testplayer' }
  })
  afterEach(() => cleanup())

  it('shows loading until the server answers', () => {
    setup(undefined)
    expect(screen.getByText('Loading')).toBeTruthy()
  })

  it('sends the room and player name from the URL', () => {
    const { socket } = setup(undefined)
    expect(socket.emit).toHaveBeenCalledWith(
      'join_room', { room_id: '0', name: 'testplayer' }, expect.any(Function)
    )
  })

  it('renders Board, Info and Help after joining', async () => {
    setup()
    await waitFor(() => expect(screen.getByTestId('board')).toBeTruthy())
    expect(screen.getByTestId('info')).toBeTruthy()
    expect(screen.getByTestId('help')).toBeTruthy()
    expect(document.querySelector('.main')).toBeTruthy()
  })

  it('stores the room state from the server', async () => {
    const { store } = setup()
    await waitFor(() => expect(store.getState().game_state.room_id).toBe('0'))
    const { game_state, player } = store.getState()
    expect(game_state.status).toBe('waiting')
    expect(game_state.gamemode).toBe(Gamemode.ACCEL)
    expect(game_state.mode).toBe(Mode.MULTI)
    expect(game_state.level).toBe(5)
    expect(game_state.owner).toEqual({ id: 'o', name: 'alice' })
    expect(player.name).toBe('testplayer')
  })

  it('shows NotFound and the server error when join fails', async () => {
    setup({ success: false, error: 'Invalid player name' })
    await waitFor(() => expect(screen.getByText('Invalid player name')).toBeTruthy())
    expect(screen.getByText('Page Not Found')).toBeTruthy()
  })

  it('shows NotFound without a message when no reason is given', async () => {
    setup({ success: false })
    await waitFor(() => expect(screen.getByText('Page Not Found')).toBeTruthy())
    expect(document.querySelector('h2.error')).toBeNull()
  })

  it('on leaving: resets, clears opponents and tells the server', async () => {
    const { store, socket, unmount } = setup()
    await waitFor(() => expect(screen.getByTestId('board')).toBeTruthy())
    unmount()
    expect(reset).toHaveBeenCalled()
    expect(store.getState().game_state.spectrums).toEqual({})
    expect(socket.emit).toHaveBeenCalledWith('leave_room', '0')
  })

  it('runs the keyboard and game loop hooks', () => {
    setup(undefined)
    expect(useKeyboard).toHaveBeenCalled()
    expect(useGameLoop).toHaveBeenCalled()
  })
})
