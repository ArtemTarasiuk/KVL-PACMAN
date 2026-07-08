import type { Cell } from '@shared/types'
import type { Maze } from './Maze'
import { isColliding } from './collision'
import { BONUS_MAX_INTERVAL, BONUS_MIN_INTERVAL, BONUS_VISIBLE_SECONDS } from './config'

/** Colors cycled for successive bonus items (used by the renderer). */
export const BONUS_COLORS = ['#3fb950', '#f0883e', '#d2a8ff']

/** Fraction of a tile used as the bonus pickup radius. */
const PICKUP_RADIUS_FACTOR = 0.5

/**
 * Chooses a walkable cell for a bonus item: never a wall, never a power orb,
 * and never one of the `blocked` cells (player position + enemy home cells).
 * Returns null if no suitable cell is found within `attempts` tries.
 */
export function pickBonusCell(
  maze: Maze,
  rng: () => number,
  blocked: readonly Cell[],
  attempts = 40
): Cell | null {
  for (let i = 0; i < attempts; i++) {
    const col = 1 + Math.floor(rng() * (maze.cols - 2))
    const row = 1 + Math.floor(rng() * (maze.rows - 2))
    if (maze.isWall(col, row)) continue
    if (maze.isPowerOrb(col, row)) continue
    if (blocked.some((b) => b.col === col && b.row === row)) continue
    return { col, row }
  }
  return null
}

/**
 * Owns the single on-map bonus item: spawn timing, lifetime expiry and pickup.
 * Pure of rendering/audio — the engine reacts to `tryCollect` returning true.
 */
export class BonusManager {
  private cellValue: Cell | null = null
  private colorValue = BONUS_COLORS[0]
  private visibleTimer = 0
  private spawnTimer: number

  constructor(private readonly rng: () => number = Math.random) {
    this.spawnTimer = this.randomInterval()
  }

  get cell(): Cell | null {
    return this.cellValue
  }

  get color(): string {
    return this.colorValue
  }

  /**
   * Advances spawn/lifetime timers. Spawns at most one item at a time.
   * `getBlocked` is only invoked when a spawn actually happens, so the caller
   * does not build the blocked-cell list every frame.
   */
  update(dt: number, maze: Maze, getBlocked: () => readonly Cell[]): void {
    if (this.cellValue) {
      this.visibleTimer -= dt
      if (this.visibleTimer <= 0) this.clear() // expired
      return
    }
    this.spawnTimer -= dt
    if (this.spawnTimer <= 0) this.spawn(maze, getBlocked())
  }

  /**
   * Collects the bonus if the player (pixel position) overlaps its pickup
   * radius. Removes the item and returns true on a successful pickup.
   */
  tryCollect(playerX: number, playerY: number, tile: number): boolean {
    if (!this.cellValue) return false
    const cx = (this.cellValue.col + 0.5) * tile
    const cy = (this.cellValue.row + 0.5) * tile
    if (!isColliding(playerX, playerY, cx, cy, tile * PICKUP_RADIUS_FACTOR)) return false
    this.clear()
    return true
  }

  /** Clears any active bonus and re-arms the spawn timer (level/life reset). */
  reset(): void {
    this.clear()
  }

  private spawn(maze: Maze, blocked: readonly Cell[]): void {
    const cell = pickBonusCell(maze, this.rng, blocked)
    if (!cell) {
      this.spawnTimer = this.randomInterval() // try again later
      return
    }
    this.cellValue = cell
    this.colorValue = BONUS_COLORS[Math.floor(this.rng() * BONUS_COLORS.length)]
    this.visibleTimer = BONUS_VISIBLE_SECONDS
  }

  private clear(): void {
    this.cellValue = null
    this.visibleTimer = 0
    this.spawnTimer = this.randomInterval()
  }

  private randomInterval(): number {
    return BONUS_MIN_INTERVAL + this.rng() * (BONUS_MAX_INTERVAL - BONUS_MIN_INTERVAL)
  }
}
