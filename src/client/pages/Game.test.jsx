import React from 'react'
import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import { Gamemode, Mode } from '../../common/enums.js'
import { BUFFER, WIDTH } from '../../common/constants.js'

let mockParams = { roomid: '0', name: 'testplayer' }

vi.mock('react-router-dom', () => ({
  useParams: () => mockParams,
  Link: ({ children, to }) => <a href={to}>{children}</a>,
}))

const mockEmit = vi.fn()
vi.mock('../socket', () => ({
  default: { emit: (...args) => mockEmit(...args), on: vi.fn(), off: vi.fn() },
}))

const mockDispatch = vi.fn()
vi.mock('../state/store.js', () => ({
  store: { dispatch: (...args) => mockDispatch(...args), getState: () => ({}) },
  setRoomId: (v) => ({ type: 'game_state/setRoomId', payload: v }),
  setStatus: (v) => ({ type: 'game_state/setStatus', payload: v }),
  setGamemode: (v) => ({ type: 'game_state/setGamemode', payload: v }),
  setMode: (v) => ({ type: 'game_state/setMode', payload: v }),
  setLevel: (v) => ({ type: 'game_state/setLevel', payload: v }),
  setName: (v) => ({ type: 'player/setName', payload: v }),
  setOwner: (v) => ({ type: 'game_state/setOwner', payload: v }),
}))

vi.mock('../engine/reset.js', () => ({
  reset: vi.fn(),
}))

vi.mock('../hooks/useGameConnect.js', () => ({
  useGameConnect: vi.fn(),
}))

vi.mock('../hooks/useGameLoop.js', () => ({
  useGameLoop: vi.fn(),
}))

vi.mock('../hooks/useKeyboard.js', () => ({
  useKeyboard: vi.fn(),
}))

vi.mock('../components/Board.jsx', () => ({
  Board: () => <div data-testid="board">Board</div>,
}))

vi.mock('../components/Info.jsx', () => ({
  Info: () => <div data-testid="info">Info</div>,
}))

import { reset } from '../engine/reset.js'
import { useGameConnect } from '../hooks/useGameConnect.js'
import { useGameLoop } from '../hooks/useGameLoop.js'
import { useKeyboard } from '../hooks/useKeyboard.js'
import { Game } from './Game.jsx'

const makeStore = () => {
  const defaultBoard = Array.from({ length: (20 + BUFFER) * WIDTH }).fill('')
  return configureStore({
    reducer: {
      game_state: (state = {
        room_id: -1, status: 'waiting', mode: Mode.SINGLE,
        gamemode: Gamemode.NORMAL, level: 0, board: defaultBoard, score: 0,
      }) => state,
      player: (state = { id: '', name: 'player' }) => state,
    },
  })
}

describe('Game component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockParams = { roomid: '0', name: 'testplayer' }
  })

  it('shows loading state initially', () => {
    mockEmit.mockImplementation(() => {})
    const store = makeStore()
    render(
      <Provider store={store}>
        <Game />
      </Provider>
    )
    expect(screen.getByText('Loading')).toBeTruthy()
  })

  it('renders Board and Info after successful join_room', () => {
    mockEmit.mockImplementation((event, roomid, callback) => {
      if (event === 'join_room') {
        callback({
          success: true,
          room: { status: 'waiting', gamemode: Gamemode.NORMAL, mode: Mode.SINGLE, level: 0 },
        })
      }
    })
    const store = makeStore()
    render(
      <Provider store={store}>
        <Game />
      </Provider>
    )
    expect(screen.getByTestId('board')).toBeTruthy()
    expect(screen.getByTestId('info')).toBeTruthy()
  })

  it('renders NotFound after failed join_room', () => {
    mockEmit.mockImplementation((event, roomid, callback) => {
      if (event === 'join_room') {
        callback({ success: false })
      }
    })
    const store = makeStore()
    render(
      <Provider store={store}>
        <Game />
      </Provider>
    )
    expect(screen.getByText('Page Not Found')).toBeTruthy()
  })

  it('dispatches store actions on successful join', () => {
    mockEmit.mockImplementation((event, roomid, callback) => {
      if (event === 'join_room') {
        callback({
          success: true,
          room: { status: 'waiting', gamemode: Gamemode.ACCEL, mode: Mode.MULTI, level: 5, owner: { id: 'o', name: 'alice' } },
        })
      }
    })
    const store = makeStore()
    render(
      <Provider store={store}>
        <Game />
      </Provider>
    )
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'game_state/setRoomId', payload: '0' })
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'game_state/setStatus', payload: 'waiting' })
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'game_state/setGamemode', payload: Gamemode.ACCEL })
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'game_state/setMode', payload: Mode.MULTI })
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'game_state/setLevel', payload: 5 })
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'player/setName', payload: 'testplayer' })
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'game_state/setOwner', payload: { id: 'o', name: 'alice' } })
  })

  it('sends room and player name from the URL', () => {
    mockEmit.mockImplementation(() => {})
    render(
      <Provider store={makeStore()}>
        <Game />
      </Provider>
    )
    expect(mockEmit).toHaveBeenCalledWith(
      'join_room',
      { room_id: '0', name: 'testplayer' },
      expect.any(Function)
    )
  })

  it('shows the server error when join fails', () => {
    mockEmit.mockImplementation((event, payload, callback) => {
      if (event === 'join_room') callback({ success: false, error: 'Invalid player name' })
    })
    render(
      <Provider store={makeStore()}>
        <Game />
      </Provider>
    )
    expect(screen.getByText('Invalid player name')).toBeTruthy()
  })

  it('calls reset and emits leave_room on unmount', () => {
    mockEmit.mockImplementation((event, roomid, callback) => {
      if (event === 'join_room') {
        callback({
          success: true,
          room: { status: 'waiting', gamemode: Gamemode.NORMAL, mode: Mode.SINGLE, level: 0 },
        })
      }
    })
    const store = makeStore()
    const { unmount } = render(
      <Provider store={store}>
        <Game />
      </Provider>
    )
    vi.clearAllMocks()
    unmount()
    expect(reset).toHaveBeenCalled()
    expect(mockEmit).toHaveBeenCalledWith('leave_room', '0')
  })

  it('calls useGameConnect, useKeyboard, and useGameLoop hooks', () => {
    mockEmit.mockImplementation(() => {})
    const store = makeStore()
    render(
      <Provider store={store}>
        <Game />
      </Provider>
    )
    expect(useGameConnect).toHaveBeenCalled()
    expect(useKeyboard).toHaveBeenCalled()
    expect(useGameLoop).toHaveBeenCalled()
  })

  it('wraps Board and Info in a div with class "main"', () => {
    mockEmit.mockImplementation((event, roomid, callback) => {
      if (event === 'join_room') {
        callback({
          success: true,
          room: { status: 'waiting', gamemode: Gamemode.NORMAL, mode: Mode.SINGLE, level: 0 },
        })
      }
    })
    const store = makeStore()
    const { container } = render(
      <Provider store={store}>
        <Game />
      </Provider>
    )
    const main = container.querySelector('.main')
    expect(main).toBeTruthy()
    expect(main.querySelector('[data-testid="board"]')).toBeTruthy()
    expect(main.querySelector('[data-testid="info"]')).toBeTruthy()
  })
})
