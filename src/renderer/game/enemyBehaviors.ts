import { Direction, EnemyKind, EnemyState, reverseDirection } from '@shared/types'
import type { Cell } from '@shared/types'
import type { Maze } from './Maze'
import type { Enemy } from './Enemy'
import {
  directionAway,
  directionTowards,
  projectAhead,
  randomDirection,
  type DistanceFieldCache,
  type Rng
} from './pathfinding'

/** Everything an enemy needs to know about the world to make a decision. */
export interface DecisionContext {
  maze: Maze
  player: { cell: Cell; facing: Direction }
  rng: Rng
  /** Optional per-frame distance-field cache shared across enemies. */
  cache?: DistanceFieldCache
}

/** How many cells ahead the Ambusher aims for. */
const AMBUSH_LOOKAHEAD = 4
/** Chance the Wanderer takes a random turn instead of chasing. */
const WANDER_RANDOMNESS = 0.35

/**
 * Central AI dispatcher. Returns the next walkable direction for an enemy
 * based on its personality and current state. Pure function of its inputs
 * (aside from the injected RNG), which keeps it easy to reason about and test.
 */
export function decideEnemyDirection(enemy: Enemy, ctx: DecisionContext): Direction | null {
  const { maze, player, rng, cache } = ctx
  const avoid = reverseDirection(enemy.facing)

  // Eaten: head straight back to spawn. Once home, stop (return null) so the
  // enemy comes to rest and the respawn/wait cycle can begin — otherwise the
  // shortest-path step would push it back off the spawn cell forever.
  if (enemy.state === EnemyState.Eaten) {
    if (enemy.atSpawn) return null
    return directionTowards(maze, enemy.cell, enemy.spawn, avoid, rng, cache)
  }

  // Frightened: flee from the player.
  if (enemy.state === EnemyState.Frightened) {
    return directionAway(maze, enemy.cell, player.cell, avoid, rng, cache)
  }

  // Normal chase behavior varies by personality.
  switch (enemy.kind) {
    case EnemyKind.Chaser:
      return directionTowards(maze, enemy.cell, player.cell, avoid, rng, cache)

    case EnemyKind.Ambusher: {
      const target = projectAhead(maze, player.cell, player.facing, AMBUSH_LOOKAHEAD)
      return directionTowards(maze, enemy.cell, target, avoid, rng, cache)
    }

    case EnemyKind.Wanderer:
      if (rng() < WANDER_RANDOMNESS) {
        return randomDirection(maze, enemy.cell, avoid, rng)
      }
      return directionTowards(maze, enemy.cell, player.cell, avoid, rng, cache)

    case EnemyKind.Erratic:
      return enemy.chasing
        ? directionTowards(maze, enemy.cell, player.cell, avoid, rng, cache)
        : randomDirection(maze, enemy.cell, avoid, rng)
  }
}
