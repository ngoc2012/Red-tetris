import React from 'react'
import { render, screen, cleanup } from '@testing-library/react'
import { describe, it, expect, afterEach } from 'vitest'
import { Help } from './Help.jsx'

describe('Help', () => {
  afterEach(() => cleanup())

  it('shows the keyboard controls in game', () => {
    render(<Help />)
    expect(screen.getByText('Controls')).toBeTruthy()
    expect(screen.getByText('Space')).toBeTruthy()
    expect(screen.getByText('Rotate')).toBeTruthy()
  })

  it('shows how to join a room in the lobby', () => {
    render(<Help variant='lobby' />)
    expect(screen.getByText('How to play')).toBeTruthy()
    expect(screen.queryByText('Controls')).toBeNull()
  })
})
