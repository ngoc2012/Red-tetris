import React from 'react'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import { Gamemode, Mode, Status } from '../../common/enums.js'
import { BUFFER, WIDTH } from '../../common/constants.js'

vi.mock('./Pieces.jsx', () => ({
  Pieces: () => <div data-testid="pieces">Pieces</div>,
}))

const mockEmit = vi.fn()
vi.mock('../socket.js', () => ({
  default: { emit: (...args) => mockEmit(...args), on: vi.fn(), off: vi.fn() },
}))

vi.mock('react-router-dom', () => ({
  Link: ({ children, to }) => <a href={to}>{children}</a>,
}))

vi.mock('./Spectrums.jsx', () => ({
  Spectrums: () => <div data-testid="spectrums">Spectrums</div>,
}))

import { Info } from './Info.jsx'

const makeStore = (overrides = {}) => {
  const defaultBoard = Array.from({ length: (20 + BUFFER) * WIDTH }).fill('')
  return configureStore({
    reducer: {
      game_state: (state = {
        room_id: 0, status: 'waiting', mode: Mode.SINGLE,
        owner: { id: 'me', name: 'player' },
        gamemode: Gamemode.NORMAL, level: 0, board: defaultBoard, score: 100,
        ...overrides,
      }, action) => {
        if (action.type === 'game_state/setStatus') return { ...state, status: action.payload }
        return state
      },
      player: (state = { id: 'me', name: 'player' }) => state,
    },
  })
}

describe('Info component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    global.fetch = vi.fn(() =>
      Promise.resolve({ json: () => Promise.resolve({ best: 0 }) })
    )
  })

  afterEach(() => {
    cleanup()
  })

  it('renders score and level', () => {
    const store = makeStore({ score: 250, level: 3 })
    render(<Provider store={store}><Info /></Provider>)
    expect(screen.getByTitle('score').textContent).toContain('250')
    expect(screen.getByTitle('score').textContent).toContain('3')
  })

  it('renders status', () => {
    const store = makeStore({ status: 'waiting' })
    render(<Provider store={store}><Info /></Provider>)
    expect(screen.getByTitle('status').textContent).toBe('Waiting to start')
  })

  it('renders Start game button', () => {
    const store = makeStore()
    render(<Provider store={store}><Info /></Provider>)
    expect(screen.getByText('Start game')).toBeTruthy()
  })

  it('disables Start game button when status is playing', () => {
    const store = makeStore({ status: 'playing' })
    render(<Provider store={store}><Info /></Provider>)
    const button = screen.getByText('Start game')
    expect(button.disabled).toBe(true)
  })

  it('enables Start game button when status is waiting', () => {
    const store = makeStore({ status: 'waiting' })
    render(<Provider store={store}><Info /></Provider>)
    const button = screen.getByText('Start game')
    expect(button.disabled).toBe(false)
  })

  it('emits game_start on button click', () => {
    const store = makeStore({ room_id: 5 })
    render(<Provider store={store}><Info /></Provider>)
    fireEvent.click(screen.getByText('Start game'))
    expect(mockEmit).toHaveBeenCalledWith('game_start', 5, expect.any(Function))
  })

  it('renders gamemode select with all options', () => {
    const store = makeStore()
    render(<Provider store={store}><Info /></Provider>)
    const options = screen.getAllByRole('option')
    const values = options.map((o) => o.value)
    expect(values).toContain(Gamemode.NORMAL)
    expect(values).toContain(Gamemode.INVIS)
    expect(values).toContain(Gamemode.ACCEL)
  })

  it('emits gamemode change on select', () => {
    const store = makeStore({ room_id: 2 })
    render(<Provider store={store}><Info /></Provider>)
    const select = screen.getByRole('combobox')
    fireEvent.change(select, { target: { value: Gamemode.INVIS } })
    expect(mockEmit).toHaveBeenCalledWith('gamemode', Gamemode.INVIS, 2)
  })

  it('renders Pieces and Spectrums child components', () => {
    const store = makeStore()
    render(<Provider store={store}><Info /></Provider>)
    expect(screen.getByTestId('pieces')).toBeTruthy()
    expect(screen.getByTestId('spectrums')).toBeTruthy()
  })
  it('shows the room and player name', () => {
    const store = makeStore({ room_id: 'myroom' })
    render(<Provider store={store}><Info /></Provider>)
    expect(screen.getByText('myroom')).toBeTruthy()
    expect(screen.getByText('Playing as player')).toBeTruthy()
  })

  it('shows unknown statuses as-is', () => {
    const store = makeStore({ status: 'weird' })
    render(<Provider store={store}><Info /></Provider>)
    expect(screen.getByTitle('status').textContent).toBe('weird')
  })
  it('shows the saved personal best', async () => {
    global.fetch = vi.fn(() =>
      Promise.resolve({ json: () => Promise.resolve({ name: 'player', best: 4200 }) })
    )
    const store = makeStore()
    render(<Provider store={store}><Info /></Provider>)
    expect(global.fetch).toHaveBeenCalledWith('/api/players/player')
    expect(await screen.findByText('4200')).toBeTruthy()
  })

  it('personal best follows the current score when higher', () => {
    const store = makeStore({ score: 999, status: Status.PLAYING })
    render(<Provider store={store}><Info /></Provider>)
    expect(global.fetch).not.toHaveBeenCalled()
    expect(screen.getAllByText('999').length).toBe(2)
  })

  it('ignores a failing best-score request', async () => {
    global.fetch = vi.fn(() => Promise.reject(new Error('offline')))
    const store = makeStore()
    render(<Provider store={store}><Info /></Provider>)
    expect(screen.getByText('Your best')).toBeTruthy()
  })
  it('host sees Start game and "You are the host"', () => {
    render(<Provider store={makeStore()}><Info /></Provider>)
    expect(screen.getByText('You are the host')).toBeTruthy()
    expect(screen.getByText('Start game')).toBeTruthy()
  })

  it('non-host sees who they wait for instead of Start game', () => {
    const store = makeStore({ owner: { id: 'someone', name: 'alice' } })
    render(<Provider store={store}><Info /></Provider>)
    expect(screen.queryByText('Start game')).toBeNull()
    expect(screen.getByText('Waiting for alice to start')).toBeTruthy()
    expect(screen.getByText('Host: alice')).toBeTruthy()
    expect(screen.getByRole('combobox').disabled).toBe(true)
  })

  it('non-host sees no waiting note while playing', () => {
    const store = makeStore({ owner: { id: 'someone', name: 'alice' }, status: Status.PLAYING })
    render(<Provider store={store}><Info /></Provider>)
    expect(screen.queryByText('Waiting for alice to start')).toBeNull()
  })

  it('falls back to "the host" when the owner name is unknown', () => {
    const store = makeStore({ owner: { id: 'someone', name: null } })
    render(<Provider store={store}><Info /></Provider>)
    expect(screen.getByText('Waiting for the host to start')).toBeTruthy()
  })

  it('has a Leave room link back to the lobby', () => {
    render(<Provider store={makeStore()}><Info /></Provider>)
    expect(screen.getByText('Leave room').getAttribute('href')).toBe('/')
  })
})
