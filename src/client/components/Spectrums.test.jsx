import React from 'react'
import { render, screen, cleanup, waitFor, act } from '@testing-library/react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { Provider } from 'react-redux'
import { makeFakeSocket, makeTestStore } from '../test-utils.js'
import { serverEvents } from '../state/serverEvents.js'

vi.mock('./Spectrum', () => ({
  Spectrum: ({ info }) => <div data-testid="spectrum">{info.playerId}</div>,
}))

import { Spectrums } from './Spectrums.jsx'

const setup = (initial = null) => {
  const socket = makeFakeSocket({ spectrums: initial })
  const { store } = makeTestStore({ socket, handlers: serverEvents })
  const view = render(<Provider store={store}><Spectrums /></Provider>)
  return { store, socket, ...view }
}

describe('Spectrums component', () => {
  afterEach(() => cleanup())

  it('asks the server for the current spectrums on mount', () => {
    const { socket } = setup()
    expect(socket.emit).toHaveBeenCalledWith('spectrums', expect.any(Function))
  })

  it('renders spectrums from the initial fetch', async () => {
    setup({ p1: { playerId: 'Alice', score: 10, spec: [], penalty: 0 } })
    await waitFor(() => expect(screen.getByText('Alice')).toBeTruthy())
  })

  it('renders nothing when the server answers null', async () => {
    const { container } = setup(null)
    await Promise.resolve()
    expect(container.querySelectorAll('[data-testid="spectrum"]').length).toBe(0)
    expect(container.querySelector('.spectrum_list')).toBeTruthy()
  })

  it('adds and updates an opponent on a spectrum event', async () => {
    const { socket } = setup()
    act(() => socket.receive('spectrum', { id: 's2', name: 'Bob', score: 5, spectrum: [], penalty: 0 }))
    expect(screen.getByText('Bob')).toBeTruthy()
  })

  it('removes an opponent on player_leave', async () => {
    const { socket } = setup({ s2: { playerId: 'Bob', score: 0, spec: [], penalty: 0 } })
    await waitFor(() => expect(screen.getByText('Bob')).toBeTruthy())
    act(() => socket.receive('player_leave', 's2'))
    expect(screen.queryByText('Bob')).toBeNull()
  })

  it('says when nobody else is in the room', () => {
    setup()
    expect(screen.getByText(/Nobody else here yet/)).toBeTruthy()
  })
})
