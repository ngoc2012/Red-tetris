import React from 'react'
import { render, screen, waitFor, cleanup } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('../state/streams', () => ({
  basename$: () => '/',
}))

vi.mock('react-router-dom', () => ({
  Link: ({ children, to, className }) => <a href={to} className={className}>{children}</a>,
}))

import { History } from './History.jsx'

describe('History component', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it('shows loading state initially', () => {
    global.fetch = vi.fn(() => new Promise(() => {}))
    render(<History />)
    expect(screen.getByText('Loading...')).toBeTruthy()
  })

  it('renders history table after fetch', async () => {
    const data = [
      { time: '12:00', room: '1', name: 'alice', score: 100, result: 'win' },
      { time: '12:05', room: '2', name: 'bob', score: 50, result: 'loss' },
    ]
    global.fetch = vi.fn(() =>
      Promise.resolve({ json: () => Promise.resolve(data) })
    )
    render(<History />)
    await waitFor(() => {
      expect(screen.getAllByText('alice')[0]).toBeTruthy()
      expect(screen.getAllByText('bob')[0]).toBeTruthy()
    })
    expect(screen.getAllByText('100')[0]).toBeTruthy()
    expect(screen.getAllByText('win')[0]).toBeTruthy()
  })

  it('shows "No history available." when data is empty', async () => {
    global.fetch = vi.fn(() =>
      Promise.resolve({ json: () => Promise.resolve([]) })
    )
    render(<History />)
    await waitFor(() => {
      expect(screen.getByText('No history available.')).toBeTruthy()
    })
  })

  it('shows "No history available." on fetch error', async () => {
    global.fetch = vi.fn(() => Promise.reject(new Error('fail')))
    render(<History />)
    await waitFor(() => {
      expect(screen.getByText('No history available.')).toBeTruthy()
    })
  })

  it('renders table headers', async () => {
    const data = [{ time: '1', room: '1', name: 'a', score: 1, result: 'w' }]
    global.fetch = vi.fn(() =>
      Promise.resolve({ json: () => Promise.resolve(data) })
    )
    render(<History />)
    await waitFor(() => {
      expect(screen.getByText('#')).toBeTruthy()
    })
    expect(screen.getByText('Time')).toBeTruthy()
    expect(screen.getByText('Room')).toBeTruthy()
    expect(screen.getByText('Name')).toBeTruthy()
    expect(screen.getByText('Score')).toBeTruthy()
    expect(screen.getByText('Result')).toBeTruthy()
  })

  it('fetches from correct API endpoint', () => {
    global.fetch = vi.fn(() => new Promise(() => {}))
    render(<History />)
    expect(global.fetch).toHaveBeenCalledWith('/api/history')
  })
  it('shows the best score per player', async () => {
    const data = [
      { time: '1', room: 'r', name: 'alice', score: 300, result: 'game_over' },
      { time: '2', room: 'r', name: 'alice', score: 900, result: 'game_win' },
      { time: '3', room: 'r', name: 'bob', score: 500, result: 'game_over' },
    ]
    global.fetch = vi.fn(() =>
      Promise.resolve({ json: () => Promise.resolve(data) })
    )
    const { container } = render(<History />)
    await waitFor(() => {
      expect(screen.getByText('Best score per player')).toBeTruthy()
    })
    const board = container.querySelector('.score_grid')
    const cells = [...board.querySelectorAll('[role=gridcell]')].map((c) => c.textContent)
    // first row: alice, best 900, 2 games, 1 win
    expect(cells.slice(0, 4)).toEqual(['alice', '900', '2', '1'])
    expect(cells.slice(4, 8)).toEqual(['bob', '500', '1', '0'])
    expect(screen.getAllByText('Won').length).toBe(1)
    expect(screen.getAllByText('Topped out').length).toBe(2)
  })
})
