import { describe, it, expect } from 'vitest'
import { player_stats, stats_for } from './scores.js'

const history = [
  { name: 'alice', score: 300, result: 'game_over' },
  { name: 'bob', score: 900, result: 'game_win' },
  { name: 'alice', score: 1200, result: 'game_win' },
  { name: 'alice', score: 100, result: 'game_over' },
  { name: 'carl', score: 900, result: 'game_over' },
]

describe('scores (pure functions)', () => {
  it('player_stats aggregates per player and sorts by best', () => {
    expect(player_stats(history)).toEqual([
      { name: 'alice', best: 1200, games: 3, wins: 1, total: 1600 },
      { name: 'bob', best: 900, games: 1, wins: 1, total: 900 },
      { name: 'carl', best: 900, games: 1, wins: 0, total: 900 },
    ])
  })

  it('player_stats on empty history', () => {
    expect(player_stats([])).toEqual([])
  })

  it('stats_for returns one player', () => {
    expect(stats_for(history, 'bob')).toEqual({ name: 'bob', best: 900, games: 1, wins: 1, total: 900 })
  })

  it('stats_for an unknown player is all zeros', () => {
    expect(stats_for(history, 'zoe')).toEqual({ name: 'zoe', best: 0, games: 0, wins: 0, total: 0 })
  })

  it('does not mutate its input', () => {
    const copy = JSON.parse(JSON.stringify(history))
    player_stats(history)
    stats_for(history, 'alice')
    expect(history).toEqual(copy)
  })
})
