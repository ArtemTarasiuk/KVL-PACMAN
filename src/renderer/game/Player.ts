import { Direction, DIRECTION_VECTORS } from '@shared/types'
import type { Maze } from './Maze'
import { PLAYER_SPEED } from './config'

/**
 * Grid-aligned player with smooth cell-to-cell interpolation. Movement is
 * frame-rate independent: `progress` advances by `speed` cells per second and
 * turns are only committed when the player is centred on a cell (classic
 * maze-chase feel). Walls block movement.
 */
export class Player {
  col: number
  row: number
  /** Movement speed in grid cells per second. */
  speed = PLAYER_SPEED

  private targetCol: number
  private targetRow: number
  private moving = false
  private progress = 0
  private direction: Direction | null = null
  private queuedDirection: Direction | null = null

  constructor(private readonly maze: Maze) {
    const start = maze.playerStart
    this.col = start.col
    this.row = start.row
    this.targetCol = start.col
    this.targetRow = start.row
  }

  /** Requests a direction change; applied at the next cell centre if valid. */
  setDesiredDirection(dir: Direction | null): void {
    if (dir !== null) this.queuedDirection = dir
  }

  /** Resets the player back to the maze start position. */
  reset(): void {
    const start = this.maze.playerStart
    this.col = start.col
    this.row = start.row
    this.targetCol = start.col
    this.targetRow = start.row
    this.moving = false
    this.progress = 0
    this.direction = null
    this.queuedDirection = null
  }

  /**
   * Advances the player. `dt` is in seconds. `onEnterCell` fires once for every
   * cell whose centre is reached this tick (used for dot collection).
   */
  update(dt: number, onEnterCell: (col: number, row: number) => void): void {
    if (!this.moving) this.tryStartMove()

    if (this.moving) {
      this.progress += this.speed * dt
      // A large dt could span multiple cells; resolve them one at a time.
      while (this.progress >= 1 && this.moving) {
        this.progress -= 1
        this.col = this.targetCol
        this.row = this.targetRow
        onEnterCell(this.col, this.row)
        this.moving = false
        this.tryStartMove()
      }
    }
  }

  /** Returns the interpolated pixel centre of the player for rendering. */
  getPixelPosition(tile: number): { x: number; y: number } {
    const gx = this.col + (this.targetCol - this.col) * this.progress
    const gy = this.row + (this.targetRow - this.row) * this.progress
    return { x: (gx + 0.5) * tile, y: (gy + 0.5) * tile }
  }

  /** Current facing, defaulting to Right when idle (for sprite orientation). */
  get facing(): Direction {
    return this.direction ?? Direction.Right
  }

  /** Current grid cell. */
  get cell(): { col: number; row: number } {
    return { col: this.col, row: this.row }
  }

  /** Whether the player is currently mid-step (used for mouth animation). */
  get isMoving(): boolean {
    return this.moving
  }

  private tryStartMove(): void {
    // Prefer the queued (player-requested) direction, then continue straight.
    if (this.beginMove(this.queuedDirection)) return
    if (this.beginMove(this.direction)) return
    this.moving = false
  }

  private beginMove(dir: Direction | null): boolean {
    if (dir === null) return false
    const v = DIRECTION_VECTORS[dir]
    const nextCol = this.col + v.x
    const nextRow = this.row + v.y
    if (this.maze.isWall(nextCol, nextRow)) return false
    this.targetCol = nextCol
    this.targetRow = nextRow
    this.direction = dir
    this.moving = true
    return true
  }
}
