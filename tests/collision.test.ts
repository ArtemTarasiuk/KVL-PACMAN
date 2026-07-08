import { describe, expect, it } from 'vitest'
import { isColliding, sameCell } from '../src/renderer/game/collision'

describe('sameCell', () => {
  it('is true only for identical cells', () => {
    expect(sameCell({ col: 3, row: 4 }, { col: 3, row: 4 })).toBe(true)
    expect(sameCell({ col: 3, row: 4 }, { col: 3, row: 5 })).toBe(false)
    expect(sameCell({ col: 3, row: 4 }, { col: 2, row: 4 })).toBe(false)
  })
})

describe('isColliding', () => {
  it('detects overlap within the radius', () => {
    expect(isColliding(0, 0, 3, 4, 5)).toBe(true) // distance 5, radius 5
    expect(isColliding(10, 10, 10, 10, 1)).toBe(true) // same point
  })

  it('reports no collision beyond the radius', () => {
    expect(isColliding(0, 0, 10, 0, 5)).toBe(false)
    expect(isColliding(0, 0, 3, 4, 4.9)).toBe(false)
  })
})
