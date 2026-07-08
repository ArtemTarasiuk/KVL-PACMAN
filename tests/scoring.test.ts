import { describe, expect, it } from 'vitest'
import { enemyEatBonus } from '../src/renderer/game/scoring'

describe('enemyEatBonus', () => {
  it('doubles for each enemy eaten in a power cycle', () => {
    expect(enemyEatBonus(0)).toBe(200)
    expect(enemyEatBonus(1)).toBe(400)
    expect(enemyEatBonus(2)).toBe(800)
    expect(enemyEatBonus(3)).toBe(1600)
  })
})
