import React from 'react'
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { Provider } from 'react-redux'
import { makeFakeSocket, makeTestStore } from '../test-utils.js'

const mockNavigate = vi.fn()
vi.mock('react-router-dom', () => ({
  Link: ({ children, to, className, onClick }) => (
    <a href={to} className={className} onClick={onClick}>{children}</a>
  ),
  useNavigate: () => mockNavigate,
}))

import { Lobby } from './Lobby.jsx'
import { serverEvents } from '../state/serverEvents.js'

const setup = ({ name = 'player', replies = {} } = {}) => {
  const socket = makeFakeSocket({ room_list: [], rename: { success: true }, ...replies })
  const { store } = makeTestStore({ state: { player: { name } }, socket, handlers: serverEvents })
  render(<Provider store={store}><Lobby /></Provider>)
  return { store, socket }
}

describe('Lobby page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.localStorage.clear()
  })

  afterEach(() => cleanup())

  it('shows the saved name in the name field', () => {
    setup({ name: 'Alice' })
    expect(screen.getByRole('textbox').value).toBe('Alice')
    expect(screen.getByText('Others will see you as Alice.')).toBeTruthy()
  })

  it('renders New room and History buttons', () => {
    setup()
    expect(screen.getByText('New room')).toBeTruthy()
    expect(screen.getByText('History')).toBeTruthy()
  })

  it('navigates to /history when History is clicked', () => {
    setup()
    fireEvent.click(screen.getByText('History'))
    expect(mockNavigate).toHaveBeenCalledWith('/history')
  })

  it('asks the server for the room list on mount', async () => {
    const { socket } = setup({ replies: { room_list: [{ id: 'r1', status: 'waiting' }] } })
    expect(socket.emit).toHaveBeenCalledWith('room_list', expect.any(Function))
    await waitFor(() => expect(screen.getByText('r1')).toBeTruthy())
  })

  it('refreshes the room list on a room_update server event', async () => {
    const rooms = []
    const { socket } = setup({ name: 'Bob', replies: { room_list: () => rooms } })
    rooms.push({ id: 'new', status: 'waiting' })
    socket.receive('room_update')
    await waitFor(() => expect(screen.getByText('new')).toBeTruthy())
  })

  it('renders waiting and playing rooms', async () => {
    setup({
      name: 'Bob',
      replies: { room_list: [{ id: '0', status: 'waiting' }, { id: '1', status: 'playing' }] },
    })
    await waitFor(() => expect(document.querySelectorAll('.rooms a').length).toBe(2))
    expect(document.querySelectorAll('.waiting').length).toBe(1)
    expect(document.querySelectorAll('.playing').length).toBe(1)
  })

  it('creates a room and navigates into it', async () => {
    const { socket } = setup({ name: 'Alice', replies: { new_room: { success: true, room_id: 42 } } })
    fireEvent.click(screen.getByText('New room'))
    expect(socket.emit).toHaveBeenCalledWith('new_room', expect.any(Function))
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/42/Alice'))
  })

  it('does not navigate if the room could not be created', async () => {
    setup({ name: 'Alice', replies: { new_room: { success: false } } })
    fireEvent.click(screen.getByText('New room'))
    await Promise.resolve()
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('asks for a name first and locks the rooms step', async () => {
    setup({ replies: { room_list: [{ id: 'r1', status: 'waiting' }] } })
    expect(screen.getByRole('textbox').value).toBe('')
    expect(screen.getByText(/Pick a name first/)).toBeTruthy()
    expect(screen.getByText('New room').disabled).toBe(true)
    expect(document.querySelector('.step.locked')).toBeTruthy()
    await waitFor(() => expect(document.querySelector('.rooms a')).toBeTruthy())
    fireEvent.click(document.querySelector('.rooms a'))
    expect(document.querySelector('.rooms a').className).toContain('disabled')
  })

  it('saves a valid name with Enter (form submit)', async () => {
    const { store, socket } = setup()
    const input = screen.getByRole('textbox')
    fireEvent.change(input, { target: { value: 'NewName' } })
    fireEvent.submit(input.closest('form'))
    expect(socket.emit).toHaveBeenCalledWith('rename', { new_name: 'NewName' }, expect.any(Function))
    await waitFor(() => expect(store.getState().player.name).toBe('NewName'))
    expect(window.localStorage.getItem('red-tetris-name')).toBe('NewName')
    expect(screen.getByText('New room').disabled).toBe(false)
  })

  it('rejects an invalid name without asking the server', () => {
    const { socket } = setup()
    const input = screen.getByRole('textbox')
    fireEvent.change(input, { target: { value: 'bad name!' } })
    fireEvent.submit(input.closest('form'))
    expect(screen.getByRole('alert').textContent).toContain('letters or digits')
    expect(socket.emit).not.toHaveBeenCalledWith('rename', expect.anything(), expect.anything())
  })

  it('shows the server refusal', async () => {
    setup({ replies: { rename: { success: false } } })
    const input = screen.getByRole('textbox')
    fireEvent.change(input, { target: { value: 'ok123' } })
    fireEvent.submit(input.closest('form'))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('not allowed'))
  })

  it('offers to save when the name was edited', () => {
    setup({ name: 'Alice' })
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Alicia' } })
    expect(screen.getByText('Press Enter or Save to change your name.')).toBeTruthy()
    expect(screen.getByText('Save').disabled).toBe(false)
  })

  it('restores the name remembered from the last visit', async () => {
    window.localStorage.setItem('red-tetris-name', 'Remembered')
    const { store, socket } = setup()
    expect(socket.emit).toHaveBeenCalledWith('rename', { new_name: 'Remembered' }, expect.any(Function))
    await waitFor(() => expect(store.getState().player.name).toBe('Remembered'))
  })

  it('works when storage is unavailable', async () => {
    const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied') })
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('denied') })
    const { store } = setup()
    const input = screen.getByRole('textbox')
    fireEvent.change(input, { target: { value: 'Zed' } })
    fireEvent.submit(input.closest('form'))
    await waitFor(() => expect(store.getState().player.name).toBe('Zed'))
    get.mockRestore()
    set.mockRestore()
  })

  it('says when there are no rooms', () => {
    setup()
    expect(screen.getByText('No rooms yet. Create one below.')).toBeTruthy()
  })
})
