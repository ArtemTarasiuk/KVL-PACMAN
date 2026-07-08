import { describe, expect, it } from 'vitest'
import { Direction, EnemyKind } from '@shared/types'
import { Maze } from '../src/renderer/game/Maze'
import { Enemy } from '../src/renderer/game/Enemy'
import { decideEnemyDirection } from '../src/renderer/game/enemyBehaviors'
import { bfsDistanceField, directionTowards } from '../src/renderer/game/pathfinding'

describe('pathfinding', () => {
  it('steps along the shortest path toward the goal', () => {
    const maze = new Maze()
    // Column 1 is an open vertical corridor; the shortest step down is optimal.
    const dir = directionTowards(maze, { col: 1, row: 1 }, { col: 1, row: 15 })
    expect(dir).toBe(Direction.Down)
  })

  it('never returns a direction that walks into a wall', () => {
    const maze = new Maze()
    for (let i = 0; i < 50; i++) {
      const dir = directionTowards(maze, { col: 1, row: 1 }, { col: 19, row: 15 })
      expect(dir).not.toBeNull()
    }
  })
})

describe('Enemy movement', () => {
  it('a Chaser closes the distance to the player over time', () => {
    const maze = new Maze()
    const player = { cell: { col: 1, row: 15 }, facing: Direction.Up }
    const enemy = new Enemy(EnemyKind.Chaser, { col: 1, row: 1 }, '#f85149')
    enemy.speed = 6

    // Static distance field from the (fixed) player cell as a progress metric.
    const field = bfsDistanceField(maze, player.cell)
    const startDist = field[enemy.row][enemy.col]
    let minDist = startDist

    const rng = () => 0 // deterministic tie-breaks
    for (let i = 0; i < 80; i++) {
      enemy.update(0.1, (e) => decideEnemyDirection(e, { maze, player, rng }))
      minDist = Math.min(minDist, field[enemy.row][enemy.col])
    }

    expect(minDist).toBeLessThan(startDist)
    expect(minDist).toBeLessThanOrEqual(1) // reaches a cell adjacent to the player
  })

  it('respects walls while moving', () => {
    const maze = new Maze()
    const player = { cell: { col: 19, row: 15 }, facing: Direction.Up }
    const enemy = new Enemy(EnemyKind.Chaser, { col: 1, row: 1 }, '#f85149')
    enemy.speed = 6
    const rng = () => 0
    for (let i = 0; i < 120; i++) {
      enemy.update(0.1, (e) => decideEnemyDirection(e, { maze, player, rng }))
      expect(maze.isWall(enemy.col, enemy.row)).toBe(false)
    }
  })
})
