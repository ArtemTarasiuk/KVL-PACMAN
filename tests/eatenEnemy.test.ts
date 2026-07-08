import { describe, expect, it } from 'vitest'
import { Direction, EnemyKind, EnemyState } from '@shared/types'
import { Maze } from '../src/renderer/game/Maze'
import { Enemy } from '../src/renderer/game/Enemy'
import { decideEnemyDirection } from '../src/renderer/game/enemyBehaviors'
import { RESPAWN_WAIT } from '../src/renderer/game/config'

const SPAWN = { col: 9, row: 7 }

describe('eaten enemy behavior', () => {
  it('stops (returns null) once the eyes reach the spawn cell', () => {
    const maze = new Maze()
    const enemy = new Enemy(EnemyKind.Chaser, SPAWN, '#fff')
    enemy.state = EnemyState.Eaten // at spawn by construction
    const dir = decideEnemyDirection(enemy, {
      maze,
      player: { cell: { col: 1, row: 1 }, facing: Direction.Up },
      rng: () => 0
    })
    expect(dir).toBeNull()
  })

  it('navigates back toward spawn while away from home', () => {
    const maze = new Maze()
    const enemy = new Enemy(EnemyKind.Chaser, SPAWN, '#fff')
    enemy.state = EnemyState.Eaten
    // Place the eyes away from home.
    enemy.col = 1
    enemy.row = 1
    const dir = decideEnemyDirection(enemy, {
      maze,
      player: { cell: { col: 1, row: 15 }, facing: Direction.Up },
      rng: () => 0
    })
    expect(dir).not.toBeNull()
  })

  it('eyes reach home, wait, then respawn (frightened while power is active)', () => {
    const maze = new Maze()
    const enemy = new Enemy(EnemyKind.Chaser, { col: 1, row: 1 }, '#fff')
    enemy.state = EnemyState.Eaten
    enemy.speed = 9
    // Drive it home from a distant cell.
    enemy.col = 1
    enemy.row = 8

    let arrivedAndStopped = false
    for (let i = 0; i < 400 && !arrivedAndStopped; i++) {
      enemy.update(0.05, (e) =>
        decideEnemyDirection(e, {
          maze,
          player: { cell: { col: 19, row: 15 }, facing: Direction.Up },
          rng: () => 0
        })
      )
      arrivedAndStopped = enemy.atSpawn && !enemy.isMoving
    }
    expect(arrivedAndStopped).toBe(true)
    // Still eyes until the wait elapses.
    expect(enemy.state).toBe(EnemyState.Eaten)

    // Wait period (Power Mode still active) → becomes Frightened again.
    let elapsed = 0
    while (elapsed < RESPAWN_WAIT + 0.1) {
      enemy.tickRespawn(0.1, true)
      elapsed += 0.1
    }
    expect(enemy.state).toBe(EnemyState.Frightened)
  })

  it('respawns as a normal chaser when power mode has ended', () => {
    const enemy = new Enemy(EnemyKind.Chaser, SPAWN, '#fff')
    enemy.state = EnemyState.Eaten // parked at spawn, not moving

    // First tick arms the wait; subsequent ticks count it down.
    let elapsed = 0
    while (elapsed < RESPAWN_WAIT + 0.1) {
      enemy.tickRespawn(0.1, false)
      elapsed += 0.1
    }
    expect(enemy.state).toBe(EnemyState.Chase)
  })

  it('does not begin the wait while still away from home', () => {
    const enemy = new Enemy(EnemyKind.Chaser, SPAWN, '#fff')
    enemy.state = EnemyState.Eaten
    enemy.col = SPAWN.col + 2 // not at spawn
    const parked = enemy.tickRespawn(0.1, true)
    expect(parked).toBe(false)
    expect(enemy.state).toBe(EnemyState.Eaten)
  })
})
