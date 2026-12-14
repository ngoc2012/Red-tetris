import React from 'react'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'

const mockNavigate = vi.fn()
vi.mock('react-router-dom', () => ({
  Link: ({ children, to, className, onClick }) => (
    <a href={to} className={className} onClick={onClick}>{children}</a>
  ),
  useNavigate: () => mockNavigate,
}))

const mockEmit = vi.fn()
const mockOn = vi.fn()
const mockOff = vi.fn()
vi.mock('../socket.js', () => ({
  default: {
    emit: (...args) => mockEmit(...args),
    on: (...args) => mockOn(...args),
    off: (...args) => mockOff(...args),
  },
}))

vi.mock('../state/store', () => ({
  setName: (v) => ({ type: 'player/setName', payload: v }),
}))

import { Lobby } from './Lobby.jsx'

const makeStore = (name = 'player') => {
  return configureStore({
    reducer: {
      player: (state = { id: '', name }, action) => {
        if (action.type === 'player/setName') return { ...state, name: action.payload }
        return state
      },
      game_state: (state = {}) => state,
    },
  })
}

describe('Lobby component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.localStorage.clear()
    mockEmit.mockImplementation((event, ...args) => {
      if (event === 'room_list') {
        const callback = args[0]
        callback([])
      }
    })
  })

  afterEach(() => {
    cleanup()
  })

  it('shows the saved name in the name field', () => {
    const store = makeStore('Alice')
    render(<Provider store={store}><Lobby /></Provider>)
    expect(screen.getByRole('textbox').value).toBe('Alice')
    expect(screen.getByText('Others will see you as Alice.')).toBeTruthy()
  })

  it('renders New room button', () => {
    const store = makeStore()
    render(<Provider store={store}><Lobby /></Provider>)
    expect(screen.getByText('New room')).toBeTruthy()
  })

  it('renders History button', () => {
    const store = makeStore()
    render(<Provider store={store}><Lobby /></Provider>)
    expect(screen.getByText('History')).toBeTruthy()
  })

  it('navigates to /history when History button clicked', () => {
    const store = makeStore()
    render(<Provider store={store}><Lobby /></Provider>)
    fireEvent.click(screen.getByText('History'))
    expect(mockNavigate).toHaveBeenCalledWith('/history')
  })

  it('emits room_list on mount', () => {
    const store = makeStore()
    render(<Provider store={store}><Lobby /></Provider>)
    expect(mockEmit).toHaveBeenCalledWith('room_list', expect.any(Function))
  })

  it('registers room_update listener on mount', () => {
    const store = makeStore()
    render(<Provider store={store}><Lobby /></Provider>)
    expect(mockOn).toHaveBeenCalledWith('room_update', expect.any(Function))
  })

  it('unregisters room_update listener on unmount', () => {
    const store = makeStore()
    const { unmount } = render(<Provider store={store}><Lobby /></Provider>)
    unmount()
    expect(mockOff).toHaveBeenCalledWith('room_update', expect.any(Function))
  })

  it('renders waiting rooms as links', () => {
    mockEmit.mockImplementation((event, ...args) => {
      if (event === 'room_list') {
        args[0]([{ id: 0, status: 'waiting' }, { id: 1, status: 'playing' }])
      }
    })
    const store = makeStore('Bob')
    const { container } = render(<Provider store={store}><Lobby /></Provider>)
    const waiting = container.querySelectorAll('.waiting')
    const playing = container.querySelectorAll('.playing')
    expect(waiting.length).toBe(1)
    expect(playing.length).toBe(1)
  })

  it('emits new_room and navigates on success', () => {
    mockEmit.mockImplementation((event, ...args) => {
      if (event === 'room_list') args[0]([])
      if (event === 'new_room') args[0]({ success: true, room_id: 42 })
    })
    const store = makeStore('Alice')
    render(<Provider store={store}><Lobby /></Provider>)
    fireEvent.click(screen.getByText('New room'))
    expect(mockNavigate).toHaveBeenCalledWith('/42/Alice')
  })

  it('asks for a name first and locks the rooms step', () => {
    mockEmit.mockImplementation((event, ...args) => {
      if (event === 'room_list') args[0]([{ id: 'r1', status: 'waiting' }])
    })
    const store = makeStore('player')
    const { container } = render(<Provider store={store}><Lobby /></Provider>)
    expect(screen.getByRole('textbox').value).toBe('')
    expect(screen.getByText(/Pick a name first/)).toBeTruthy()
    expect(screen.getByText('New room').disabled).toBe(true)
    expect(container.querySelector('.step.locked')).toBeTruthy()
    fireEvent.click(container.querySelector('.rooms a'))
    expect(container.querySelector('.rooms a').className).toContain('disabled')
  })

  it('saves a valid name with Enter (form submit)', () => {
    mockEmit.mockImplementation((event, ...args) => {
      if (event === 'room_list') args[0]([])
      if (event === 'rename') args[1]({ success: true })
    })
    const store = makeStore('player')
    render(<Provider store={store}><Lobby /></Provider>)
    const input = screen.getByRole('textbox')
    fireEvent.change(input, { target: { value: 'NewName' } })
    fireEvent.submit(input.closest('form'))
    expect(mockEmit).toHaveBeenCalledWith('rename', { new_name: 'NewName' }, expect.any(Function))
    expect(store.getState().player.name).toBe('NewName')
    expect(window.localStorage.getItem('red-tetris-name')).toBe('NewName')
    expect(screen.getByText('New room').disabled).toBe(false)
  })

  it('rejects an invalid name without asking the server', () => {
    const store = makeStore('player')
    render(<Provider store={store}><Lobby /></Provider>)
    const input = screen.getByRole('textbox')
    fireEvent.change(input, { target: { value: 'bad name!' } })
    fireEvent.submit(input.closest('form'))
    expect(screen.getByRole('alert').textContent).toContain('letters or digits')
    expect(mockEmit).not.toHaveBeenCalledWith('rename', expect.anything(), expect.anything())
  })

  it('shows the server refusal', () => {
    mockEmit.mockImplementation((event, ...args) => {
      if (event === 'room_list') args[0]([])
      if (event === 'rename') args[1]({ success: false })
    })
    const store = makeStore('player')
    render(<Provider store={store}><Lobby /></Provider>)
    const input = screen.getByRole('textbox')
    fireEvent.change(input, { target: { value: 'ok123' } })
    fireEvent.submit(input.closest('form'))
    expect(screen.getByRole('alert').textContent).toContain('not allowed')
  })

  it('offers to save when the name was edited', () => {
    const store = makeStore('Alice')
    render(<Provider store={store}><Lobby /></Provider>)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Alicia' } })
    expect(screen.getByText('Press Enter or Save to change your name.')).toBeTruthy()
    expect(screen.getByText('Save').disabled).toBe(false)
  })

  it('restores the name remembered from the last visit', () => {
    window.localStorage.setItem('red-tetris-name', 'Remembered')
    mockEmit.mockImplementation((event, ...args) => {
      if (event === 'room_list') args[0]([])
      if (event === 'rename') args[1]({ success: true })
    })
    const store = makeStore('player')
    render(<Provider store={store}><Lobby /></Provider>)
    expect(mockEmit).toHaveBeenCalledWith('rename', { new_name: 'Remembered' }, expect.any(Function))
    expect(store.getState().player.name).toBe('Remembered')
    window.localStorage.clear()
  })

  it('works when storage is unavailable', () => {
    const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied') })
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('denied') })
    mockEmit.mockImplementation((event, ...args) => {
      if (event === 'room_list') args[0]([])
      if (event === 'rename') args[1]({ success: true })
    })
    const store = makeStore('player')
    render(<Provider store={store}><Lobby /></Provider>)
    const input = screen.getByRole('textbox')
    fireEvent.change(input, { target: { value: 'Zed' } })
    fireEvent.submit(input.closest('form'))
    expect(store.getState().player.name).toBe('Zed')
    get.mockRestore()
    set.mockRestore()
  })

  it('says when there are no rooms', () => {
    const store = makeStore()
    render(<Provider store={store}><Lobby /></Provider>)
    expect(screen.getAllByText('No rooms yet. Create one below.').length).toBeGreaterThan(0)
  })
})
