import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Status } from '../common/enums.js'

vi.mock('./log.js', () => ({
  loginfo: vi.fn(),
  logerror: vi.fn(),
}))

vi.mock('./models/Player.js', () => ({
  Player: class {
    constructor() {
      this.name = 'player'
      this.room = 'lobby'
      this.rename = vi.fn(() => true)
    }
  },
  check_name: (n) => typeof n === 'string' && /^[a-zA-Z0-9]{1,16}$/.test(n),
}))

vi.mock('./models/Game.js', () => {
  let counter = 0
  return {
    Game: class {
      constructor(io, owner, id) {
        this.id = id ?? '0'
        this.owner = 'socket-1'
        this.is_playing = false
        this.status = Status.WAITING
        this.gamemode = 'normal'
        this.players = new Map()
        this.get_info = vi.fn(() => ({ id: '0', players: [] }))
        this.start_game = vi.fn()
        this.get_score = vi.fn(() => 100)
        this.game_over = vi.fn()
        this.update_spectrum = vi.fn(() => ({ score: 50, spectrum: [], penalty: 0 }))
        this.update_score = vi.fn(() => 300)
        this.clear_rows = vi.fn()
        this.spectrums = vi.fn(() => ({}))
        this.has_name = vi.fn(() => false)
      }
      static count() { return (counter++).toString() }
      static next_free_id() { return (counter++).toString() }
    },
  }
})

const { mockPlayers, mockRooms } = vi.hoisted(() => ({
  mockPlayers: new Map(),
  mockRooms: new Map(),
}))

vi.mock('./rooms.js', () => ({
  players: mockPlayers,
  rooms: mockRooms,
  join_room: vi.fn(),
  leave_room: vi.fn(),
  give_pieces: vi.fn(),
  save_score: vi.fn(),
  game_end: vi.fn(),
}))

import { socket_init } from './socket.js'
import { Game } from './models/Game.js'
import { join_room, leave_room, give_pieces, save_score, game_end } from './rooms.js'

describe('socket_init', () => {
  let io, socket, connectionHandler
  const socketListeners = {}

  beforeEach(() => {
    vi.clearAllMocks()
    mockPlayers.clear()
    mockRooms.clear()
    Object.keys(socketListeners).forEach((k) => delete socketListeners[k])

    socket = {
      id: 'socket-1',
      emit: vi.fn(),
      join: vi.fn(),
      on: vi.fn((event, cb) => { socketListeners[event] = cb }),
      to: vi.fn(() => ({ emit: vi.fn() })),
    }

    io = {
      on: vi.fn((event, cb) => {
        if (event === 'connection') connectionHandler = cb
      }),
      to: vi.fn(() => ({ emit: vi.fn() })),
    }

    socket_init(io)
    connectionHandler(socket)
  })

  it('registers connection handler on io', () => {
    expect(io.on).toHaveBeenCalledWith('connection', expect.any(Function))
  })

  it('emits connected with socket id', () => {
    expect(socket.emit).toHaveBeenCalledWith('connected', { id: 'socket-1' })
  })

  it('joins lobby on connection', () => {
    expect(socket.join).toHaveBeenCalledWith('lobby')
  })

  it('creates a Player on connection', () => {
    expect(mockPlayers.has('socket-1')).toBe(true)
  })

  describe('rename', () => {
    it('calls player.rename and returns success', () => {
      const callback = vi.fn()
      socketListeners['rename']({ new_name: 'Bob' }, callback)
      expect(callback).toHaveBeenCalledWith({ success: true })
    })
  })

  describe('new_room', () => {
    it('creates a room and returns room_id', () => {
      const callback = vi.fn()
      socketListeners['new_room'](callback)
      expect(callback).toHaveBeenCalledWith(expect.objectContaining({ success: true }))
      expect(io.to).toHaveBeenCalledWith('lobby')
    })
  })

  describe('join_room', () => {
    const waiting = (extra = {}) => ({
      id: 'r1',
      status: Status.WAITING,
      players: new Map(),
      deleteTimeout: null,
      has_name: vi.fn(() => false),
      get_info: vi.fn(() => ({ id: 'r1', players: [] })),
      ...extra,
    })

    it('rejects an invalid room name', () => {
      const callback = vi.fn()
      socketListeners['join_room']({ room_id: 'bad room!', name: 'bob' }, callback)
      expect(callback).toHaveBeenCalledWith({ success: false, error: 'Invalid room name' })
    })

    it('rejects the reserved lobby room', () => {
      const callback = vi.fn()
      socketListeners['join_room']({ room_id: 'lobby', name: 'bob' }, callback)
      expect(callback).toHaveBeenCalledWith({ success: false, error: 'Invalid room name' })
    })

    it('rejects an invalid player name', () => {
      const callback = vi.fn()
      socketListeners['join_room']({ room_id: 'r1', name: 'b@b' }, callback)
      expect(callback).toHaveBeenCalledWith({ success: false, error: 'Invalid player name' })
    })

    it('fails if the game is in progress', () => {
      mockRooms.set('r1', waiting({ status: Status.PLAYING }))
      const callback = vi.fn()
      socketListeners['join_room']({ room_id: 'r1', name: 'bob' }, callback)
      expect(callback).toHaveBeenCalledWith({ success: false, error: 'Game already in progress' })
      expect(join_room).not.toHaveBeenCalled()
    })

    it('fails if the name is already used in the room', () => {
      mockRooms.set('r1', waiting({ has_name: vi.fn(() => true) }))
      const callback = vi.fn()
      socketListeners['join_room']({ room_id: 'r1', name: 'bob' }, callback)
      expect(callback).toHaveBeenCalledWith({ success: false, error: 'Name already taken in this room' })
    })

    it('creates the room when it does not exist (first player owns it)', () => {
      const callback = vi.fn()
      socketListeners['join_room']({ room_id: 'newroom', name: 'bob' }, callback)
      expect(mockRooms.has('newroom')).toBe(true)
      expect(mockRooms.get('newroom').id).toBe('newroom')
      expect(mockPlayers.get('socket-1').rename).toHaveBeenCalledWith('bob')
      expect(join_room).toHaveBeenCalledWith(socket, 'newroom')
      expect(callback).toHaveBeenCalledWith(expect.objectContaining({ success: true }))
    })

    it('joins an existing waiting room and cancels its deletion', () => {
      vi.useFakeTimers()
      const timer = setTimeout(() => {}, 1000)
      const room = waiting({ deleteTimeout: timer })
      mockRooms.set('r1', room)
      const callback = vi.fn()
      socketListeners['join_room']({ room_id: 'r1', name: 'bob' }, callback)
      expect(room.deleteTimeout).toBe(null)
      expect(join_room).toHaveBeenCalledWith(socket, 'r1')
      expect(callback).toHaveBeenCalledWith({ success: true, room: { id: 'r1', players: [] } })
      vi.useRealTimers()
    })

    it('leaves the previous room first', () => {
      mockRooms.set('old', waiting({ id: 'old' }))
      mockRooms.set('r1', waiting())
      mockPlayers.get('socket-1').room = 'old'
      socketListeners['join_room']({ room_id: 'r1', name: 'bob' }, vi.fn())
      expect(leave_room).toHaveBeenCalledWith(io, socket, 'old')
    })

    it('accepts a bare room id and keeps the current name', () => {
      mockRooms.set('r1', waiting())
      const callback = vi.fn()
      socketListeners['join_room']('r1', callback)
      expect(mockPlayers.get('socket-1').rename).not.toHaveBeenCalled()
      expect(callback).toHaveBeenCalledWith(expect.objectContaining({ success: true }))
    })
  })

  describe('leave_room', () => {
    it('calls leave_room and resets player to lobby', () => {
      mockPlayers.set('socket-1', { name: 'player', room: 0 })
      mockRooms.set(0, {})
      socketListeners['leave_room'](0)
      expect(leave_room).toHaveBeenCalledWith(io, socket, 0)
      expect(mockPlayers.get('socket-1').room).toBe('lobby')
      expect(socket.join).toHaveBeenCalledWith('lobby')
    })

    it('does nothing if room_id is negative', () => {
      socketListeners['leave_room'](-1)
      expect(leave_room).not.toHaveBeenCalled()
    })
  })

  describe('room_list', () => {
    it('returns list of rooms with id and status', () => {
      mockRooms.set(0, { status: 'waiting' })
      mockRooms.set(1, { status: 'playing' })
      const callback = vi.fn()
      socketListeners['room_list'](callback)
      expect(callback).toHaveBeenCalledWith([
        { id: 0, status: 'waiting' },
        { id: 1, status: 'playing' },
      ])
    })
  })

  describe('game_start', () => {
    it('starts game if socket is owner', () => {
      const room = new Game()
      mockRooms.set(0, room)
      const callback = vi.fn()
      socketListeners['game_start'](0, callback)
      expect(room.start_game).toHaveBeenCalled()
      expect(give_pieces).toHaveBeenCalledWith(io, 0, 4)
      expect(callback).toHaveBeenCalledWith({ success: true })
    })

    it('fails if socket is not owner', () => {
      const room = new Game()
      room.owner = 'other-socket'
      mockRooms.set(0, room)
      const callback = vi.fn()
      socketListeners['game_start'](0, callback)
      expect(callback).toHaveBeenCalledWith({ success: false })
    })
  })

  describe('gamemode', () => {
    it('sets gamemode if socket is owner', () => {
      const room = new Game()
      mockRooms.set(0, room)
      socketListeners['gamemode']('invis', 0)
      expect(room.gamemode).toBe('invis')
    })

    it('does not set gamemode if socket is not owner', () => {
      const room = new Game()
      room.owner = 'other-socket'
      mockRooms.set(0, room)
      socketListeners['gamemode']('invis', 0)
      expect(room.gamemode).not.toBe('invis')
    })
  })

  describe('spectrums', () => {
    it('returns null if player not found', () => {
      mockPlayers.clear()
      const callback = vi.fn()
      socketListeners['spectrums'](callback)
      expect(callback).toHaveBeenCalledWith(null)
    })

    it('returns null if room_id is negative', () => {
      mockPlayers.set('socket-1', { room: -1 })
      const callback = vi.fn()
      socketListeners['spectrums'](callback)
      expect(callback).toHaveBeenCalledWith(null)
    })

    it('returns spectrums for valid room', () => {
      const room = new Game()
      room.players = new Map([['socket-1', {}], ['socket-2', {}]])
      mockPlayers.set('socket-1', { room: 0 })
      mockRooms.set(0, room)
      const callback = vi.fn()
      socketListeners['spectrums'](callback)
      expect(room.spectrums).toHaveBeenCalledWith('socket-1')
    })
  })

  describe('board_update', () => {
    it('updates spectrum and emits to room', () => {
      const room = new Game()
      mockPlayers.set('socket-1', { name: 'Alice', room: 0 })
      mockRooms.set(0, room)
      socketListeners['board_update']({ spectrum: [1, 2], penalty: 1 })
      expect(room.update_spectrum).toHaveBeenCalledWith('socket-1', [1, 2], 1)
    })

    it('returns early if room not found', () => {
      mockPlayers.set('socket-1', { room: 99 })
      socketListeners['board_update']({ spectrum: [], penalty: 0 })
    })
  })

  describe('game_over', () => {
    it('calls room.game_over and game_end', () => {
      const room = new Game()
      mockRooms.set(0, room)
      socketListeners['game_over'](0)
      expect(room.game_over).toHaveBeenCalledWith('socket-1')
      expect(game_end).toHaveBeenCalledWith(io, 0)
      expect(save_score).toHaveBeenCalledWith('socket-1', 100, 0, 'game_over')
    })

    it('returns early if room not found', () => {
      socketListeners['game_over'](999)
      expect(game_end).not.toHaveBeenCalled()
    })
  })

  describe('cleared_a_line', () => {
    it('updates score and emits score_update', () => {
      const room = new Game()
      mockPlayers.set('socket-1', { name: 'Alice', room: 0 })
      mockRooms.set(0, room)
      socketListeners['cleared_a_line'](1)
      expect(room.update_score).toHaveBeenCalledWith('socket-1', 100)
      expect(room.clear_rows).toHaveBeenCalledWith(1)
    })

    it('emits penalty for multi-row clears', () => {
      const room = new Game()
      mockPlayers.set('socket-1', { name: 'Alice', room: 0 })
      mockRooms.set(0, room)
      socketListeners['cleared_a_line'](3)
      // 200*3 - 100 + 0 = 500
      expect(room.update_score).toHaveBeenCalledWith('socket-1', 500)
    })

    it('ignores invalid row counts', () => {
      const room = new Game()
      mockPlayers.set('socket-1', { name: 'Alice', room: 0 })
      mockRooms.set(0, room)
      socketListeners['cleared_a_line'](0)
      socketListeners['cleared_a_line']('2')
      expect(room.update_score).not.toHaveBeenCalled()
    })

    it('calculates tetris bonus correctly', () => {
      const room = new Game()
      mockPlayers.set('socket-1', { name: 'Alice', room: 0 })
      mockRooms.set(0, room)
      socketListeners['cleared_a_line'](4)
      // 200*4 - 100 + 100 = 800
      expect(room.update_score).toHaveBeenCalledWith('socket-1', 800)
    })
  })

  describe('next_piece', () => {
    it('gives pieces for the player room', () => {
      mockPlayers.set('socket-1', { room: 1 })
      mockRooms.set(1, { id: 1 })
      socketListeners['next_piece']()
      expect(give_pieces).toHaveBeenCalledWith(io, 1, 1)
    })

    it('returns early if no room', () => {
      mockPlayers.set('socket-1', { room: undefined })
      socketListeners['next_piece']()
      expect(give_pieces).not.toHaveBeenCalled()
    })
  })

  describe('disconnecting', () => {
    it('leaves room if player is in one', () => {
      mockPlayers.set('socket-1', { room: 5 })
      mockRooms.set(5, { id: 5 })
      socketListeners['disconnecting']()
      expect(leave_room).toHaveBeenCalledWith(io, socket, 5)
    })
  })

  describe('robustness', () => {
    it('game_start on an unknown room fails cleanly', () => {
      const callback = vi.fn()
      socketListeners['game_start']('nope', callback)
      expect(callback).toHaveBeenCalledWith({ success: false })
    })

    it('gamemode on an unknown room is ignored', () => {
      expect(() => socketListeners['gamemode']('invis', 'nope')).not.toThrow()
    })

    it('cleared_a_line outside a room is ignored', () => {
      mockPlayers.set('socket-1', { room: 'lobby' })
      expect(() => socketListeners['cleared_a_line'](2)).not.toThrow()
    })

    it('spectrums returns null once when alone in the room', () => {
      const room = new Game()
      room.players = new Map([['socket-1', {}]])
      mockPlayers.set('socket-1', { room: 0 })
      mockRooms.set(0, room)
      const callback = vi.fn()
      socketListeners['spectrums'](callback)
      expect(callback).toHaveBeenCalledTimes(1)
      expect(callback).toHaveBeenCalledWith(null)
    })

    it('board_update ignores players not in the room', () => {
      const room = new Game()
      room.update_spectrum = vi.fn(() => null)
      mockPlayers.set('socket-1', { name: 'A', room: 0 })
      mockRooms.set(0, room)
      expect(() => socketListeners['board_update']({ spectrum: [], penalty: 0 })).not.toThrow()
    })
  })

  describe('disconnect', () => {
    it('removes player from players map', () => {
      mockPlayers.set('socket-1', { name: 'player' })
      socketListeners['disconnect']()
      expect(mockPlayers.has('socket-1')).toBe(false)
    })
  })
})
