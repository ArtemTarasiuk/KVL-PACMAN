import { describe, expect, it } from 'vitest'
import { Maze } from '../src/renderer/game/Maze'
import { BonusManager, pickBonusCell } from '../src/renderer/game/bonus'
import { BONUS_VISIBLE_SECONDS } from '../src/renderer/game/config'

/** Forces a spawn on the next update by using an interval-collapsing dt. */
const FORCE_SPAWN_DT = 1000

describe('pickBonusCell', () => {
  it('always returns a walkable, non-orb, non-blocked cell', () => {
    const maze = new Maze()
    for (let i = 0; i < 200; i++) {
      const cell = pickBonusCell(maze, Math.random, [{ col: 1, row: 1 }])
      expect(cell).not.toBeNull()
      if (!cell) continue
      expect(maze.isWall(cell.col, cell.row)).toBe(false)
      expect(maze.isPowerOrb(cell.col, cell.row)).toBe(false)
      expect(cell).not.toEqual({ col: 1, row: 1 })
    }
  })

  it('returns null when every candidate is blocked', () => {
    const maze = new Maze()
    // A constant RNG always proposes the same cell; block it → no result.
    const cell = pickBonusCell(maze, () => 0.5, [{ col: 10, row: 8 }])
    expect(cell).toBeNull()
  })
})

describe('BonusManager', () => {
  const noBlocked = () => []

  it('spawns a bonus on a walkable cell', () => {
    const maze = new Maze()
    const bonus = new BonusManager(() => 0.5)
    expect(bonus.cell).toBeNull()

    bonus.update(FORCE_SPAWN_DT, maze, noBlocked)

    expect(bonus.cell).not.toBeNull()
    const cell = bonus.cell!
    expect(maze.isWall(cell.col, cell.row)).toBe(false)
    expect(maze.isPowerOrb(cell.col, cell.row)).toBe(false)
  })

  it('is collected when the player overlaps it, then disappears', () => {
    const maze = new Maze()
    const tile = maze.tile
    const bonus = new BonusManager(() => 0.5)
    bonus.update(FORCE_SPAWN_DT, maze, noBlocked)
    const cell = bonus.cell!

    const px = (cell.col + 0.5) * tile
    const py = (cell.row + 0.5) * tile

    expect(bonus.tryCollect(px, py, tile)).toBe(true)
    // Removed immediately after collection.
    expect(bonus.cell).toBeNull()
    // A second attempt collects nothing.
    expect(bonus.tryCollect(px, py, tile)).toBe(false)
  })

  it('is NOT collected when the player is far away', () => {
    const maze = new Maze()
    const tile = maze.tile
    const bonus = new BonusManager(() => 0.5)
    bonus.update(FORCE_SPAWN_DT, maze, noBlocked)
    const cell = bonus.cell!

    // Two tiles away — outside the pickup radius.
    const px = (cell.col + 2.5) * tile
    const py = (cell.row + 0.5) * tile
    expect(bonus.tryCollect(px, py, tile)).toBe(false)
    expect(bonus.cell).not.toBeNull()
  })

  it('expires automatically after its lifetime', () => {
    const maze = new Maze()
    const bonus = new BonusManager(() => 0.5)
    bonus.update(FORCE_SPAWN_DT, maze, noBlocked)
    expect(bonus.cell).not.toBeNull()

    // Advance beyond the visible lifetime.
    bonus.update(BONUS_VISIBLE_SECONDS + 1, maze, noBlocked)
    expect(bonus.cell).toBeNull()
  })
})
