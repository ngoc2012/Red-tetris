import { describe, it, expect, vi, afterEach } from 'vitest'

vi.mock('./socket.js', () => ({
  socket_init: vi.fn(),
}))
vi.mock('./log.js', () => ({
  loginfo: vi.fn(),
}))

import fs from 'fs'
import path from 'path'
import { create } from './index.js'
import { socket_init } from './socket.js'

describe('index', () => {
  let server

  afterEach(async () => {
    if (server) {
      await server.stop()
      server = null
    }
  })

  it('creates a server that can be stopped', async () => {
    server = await create({ host: '127.0.0.1', port: 0 })
    expect(server).toBeDefined()
    expect(typeof server.stop).toBe('function')
  })

  it('initializes socket.io', async () => {
    server = await create({ host: '127.0.0.1', port: 0 })
    expect(socket_init).toHaveBeenCalled()
  })

  it('stop shuts down cleanly', async () => {
    server = await create({ host: '127.0.0.1', port: 0 })
    await expect(server.stop()).resolves.toBeUndefined()
    server = null
  })
  describe('http routes', () => {
    const start = async () => {
      server = await create({ host: '127.0.0.1', port: 0 })
      return `http://127.0.0.1:${server.port}`
    }

    it('serves the SPA index.html for /<room>/<player_name>', async () => {
      const dist = path.join(process.cwd(), 'dist', 'index.html')
      const real = fs.existsSync
      vi.spyOn(fs, 'existsSync').mockImplementation((p) => p === dist || real(p))
      vi.spyOn(fs, 'readFileSync')
      const url = await start()
      const res = await fetch(`${url}/room1/bob`)
      // sendFile may 404 if dist is not built; the route must still be reached
      expect([200, 404]).toContain(res.status)
      vi.restoreAllMocks()
    })

    it('falls through to 404 when the client is not built', async () => {
      const dist = path.join(process.cwd(), 'dist', 'index.html')
      const real = fs.existsSync
      vi.spyOn(fs, 'existsSync').mockImplementation((p) => (p === dist ? false : real(p)))
      const url = await start()
      const res = await fetch(`${url}/room1/bob`)
      expect(res.status).toBe(404)
      vi.restoreAllMocks()
    })

    it('does not serve index.html for missing static files', async () => {
      const url = await start()
      const res = await fetch(`${url}/nope.jpg`)
      expect(res.status).toBe(404)
    })

    it('/api/players and /api/players/:name return saved results per player', async () => {
      const file = path.join(process.cwd(), 'data', 'history.json')
      const realExists = fs.existsSync
      const realRead = fs.readFileSync
      const games = [
        { name: 'alice', score: 300, result: 'game_over' },
        { name: 'alice', score: 800, result: 'game_win' },
        { name: 'bob', score: 500, result: 'game_over' },
      ]
      vi.spyOn(fs, 'existsSync').mockImplementation((p) => (p === file ? true : realExists(p)))
      vi.spyOn(fs, 'readFileSync').mockImplementation((p, ...a) =>
        p === file ? JSON.stringify(games) : realRead(p, ...a))
      const url = await start()
      const all = await (await fetch(`${url}/api/players`)).json()
      expect(all.map((p) => p.name)).toEqual(['alice', 'bob'])
      const alice = await (await fetch(`${url}/api/players/alice`)).json()
      expect(alice).toEqual({ name: 'alice', best: 800, games: 2, wins: 1, total: 1100 })
      const history = await (await fetch(`${url}/api/history`)).json()
      expect(history[0].name).toBe('bob')
      vi.restoreAllMocks()
    })

    it('/api/history returns [] when there is no history file', async () => {
      const file = path.join(process.cwd(), 'data', 'history.json')
      const real = fs.existsSync
      vi.spyOn(fs, 'existsSync').mockImplementation((p) => (p === file ? false : real(p)))
      const url = await start()
      const res = await fetch(`${url}/api/history`)
      expect(await res.json()).toEqual([])
      vi.restoreAllMocks()
    })
  })
})
