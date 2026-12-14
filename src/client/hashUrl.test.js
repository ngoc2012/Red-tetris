import { describe, it, expect } from 'vitest'
import { hash_to_path } from './hashUrl.js'

describe('hash URLs (#room[player])', () => {
  it('converts #room[player] to /room/player', () => {
    expect(hash_to_path('#myroom[alice]')).toBe('/myroom/alice')
  })

  it('accepts URL-encoded brackets', () => {
    expect(hash_to_path('#myroom%5Balice%5D')).toBe('/myroom/alice')
  })

  it('ignores anything else', () => {
    expect(hash_to_path('')).toBeNull()
    expect(hash_to_path(undefined)).toBeNull()
    expect(hash_to_path('#myroom')).toBeNull()
    expect(hash_to_path('#a/b[c]')).toBeNull()
  })
})
