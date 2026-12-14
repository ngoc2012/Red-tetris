import { describe, it, expect, vi } from 'vitest'
import { configureStore } from '@reduxjs/toolkit'

vi.mock('socket.io-client', () => ({
  io: vi.fn((url, opts) => ({ url, opts })),
}))

import { io } from 'socket.io-client'
import {
  emit, request, createSocket, createSocketMiddleware, SERVER_EVENTS, EMIT, REQUEST,
} from './socketMiddleware.js'
import { makeFakeSocket } from '../test-utils.js'

const seen = []
const makeStore = (socket, handlers) =>
  configureStore({
    reducer: (state = {}, action) => {
      seen.push(action)
      return state
    },
    middleware: (g) => g({ serializableCheck: false }).concat(createSocketMiddleware(socket, handlers)),
  })

describe('socket middleware', () => {
  it('action creators', () => {
    expect(emit('a', 1, 2)).toEqual({ type: EMIT, event: 'a', args: [1, 2] })
    expect(request('b')).toEqual({ type: REQUEST, event: 'b', args: [] })
  })

  it('createSocket connects to the page origin on the red socket.io path', () => {
    const s = createSocket({ protocol: 'http:', hostname: 'h', port: '3004' })
    expect(s.url).toBe('http://h:3004')
    expect(s.opts).toEqual({ path: '/ws/red/socket.io', transports: ['websocket'] })
    expect(createSocket({ protocol: 'https:', hostname: 'h', port: '' }).url).toBe('https://h')
    expect(io).toHaveBeenCalledTimes(2)
  })

  it('emit sends the event and does not reach the reducers', () => {
    const socket = makeFakeSocket()
    const store = makeStore(socket)
    seen.length = 0
    expect(store.dispatch(emit('leave_room', 'r1'))).toBeUndefined()
    expect(socket.emit).toHaveBeenCalledWith('leave_room', 'r1')
    expect(seen.find((a) => a.type === EMIT)).toBeUndefined()
  })

  it('request resolves with the server reply', async () => {
    const socket = makeFakeSocket({ join_room: (p) => ({ success: true, room: p.room_id }) })
    const store = makeStore(socket)
    await expect(store.dispatch(request('join_room', { room_id: 'x' }))).resolves.toEqual({
      success: true,
      room: 'x',
    })
  })

  it('listens to every server event and turns it into an action + handler call', () => {
    const socket = makeFakeSocket()
    const handler = vi.fn()
    const store = makeStore(socket, { level: handler })
    SERVER_EVENTS.forEach((e) => expect(socket.on).toHaveBeenCalledWith(e, expect.any(Function)))
    seen.length = 0
    socket.receive('level', 3)
    expect(seen).toContainEqual({ type: 'server/level', payload: 3 })
    expect(handler).toHaveBeenCalledWith(3, expect.objectContaining({
      dispatch: expect.any(Function),
      getState: expect.any(Function),
    }))
    expect(store.getState()).toEqual({})
    socket.receive('owner', { id: 'x' }) // no handler: just the action
    expect(seen).toContainEqual({ type: 'server/owner', payload: { id: 'x' } })
  })

  it('accepts handlers as a lazy getter', () => {
    const socket = makeFakeSocket()
    const handler = vi.fn()
    makeStore(socket, () => ({ penalty: handler }))
    socket.receive('penalty', 2)
    expect(handler).toHaveBeenCalledWith(2, expect.anything())
  })

  it('reports our socket id on connect, also when already connected', async () => {
    const socket = makeFakeSocket()
    socket.connected = true
    const handler = vi.fn()
    makeStore(socket, { connect: handler })
    await Promise.resolve()
    expect(handler).toHaveBeenCalledWith('me', expect.anything())
    socket.receive('connect')
    expect(handler).toHaveBeenCalledTimes(2)
  })
})
