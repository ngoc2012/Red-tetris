import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, cleanup } from '@testing-library/react'

const mockNavigate = vi.fn()
vi.mock('react-router-dom', () => ({ useNavigate: () => mockNavigate }))

import { useHashUrl } from './useHashUrl.js'

describe('useHashUrl', () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => {
    cleanup()
    window.location.hash = ''
  })

  it('redirects a hash URL on load', () => {
    window.location.hash = '#r1[alice]'
    renderHook(() => useHashUrl())
    expect(mockNavigate).toHaveBeenCalledWith('/r1/alice', { replace: true })
  })

  it('follows later hash changes and stops after unmount', () => {
    const { unmount } = renderHook(() => useHashUrl())
    expect(mockNavigate).not.toHaveBeenCalled()
    window.location.hash = '#r2[bob]'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    expect(mockNavigate).toHaveBeenCalledWith('/r2/bob', { replace: true })
    unmount()
    mockNavigate.mockClear()
    window.location.hash = '#r3[carl]'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    expect(mockNavigate).not.toHaveBeenCalled()
  })
})
