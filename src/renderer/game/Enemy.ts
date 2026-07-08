import { Direction, DIRECTION_VECTORS, EnemyKind, EnemyState } from '@shared/types'
import type { Cell } from '@shared/types'
import { RESPAWN_WAIT } from './config'

/**
 * A grid-based enemy with smooth cell-to-cell interpolation (same movement
 * model as the player). Motion lives here; the *decision* of which direction
 * to take is injected via a callback (see enemyBehaviors.ts), keeping AI and
 * animation decoupled.
 */
export class Enemy {
  col: number
  row: number
  /** Movement speed in cells per second; set by the engine per state/level. */
  speed = 0
  state: EnemyState = EnemyState.Chase
  /** Seconds an eaten enemy still has to wait at spawn before respawning. */
  respawnTimer = 0
  /** Erratic personality: toggles between chasing and wandering. */
  chasing = true
  /** Erratic personality: seconds until the next chase/wander toggle. */
  modeTimer = 0

  readonly spawn: Cell

  private targetCol: number
  private targetRow: number
  private moving = false
  private progress = 0
  private direction: Direction | null = null

  constructor(
    readonly kind: EnemyKind,
    spawn: Cell,
    readonly color: string
  ) {
    this.spawn = { col: spawn.col, row: spawn.row }
    this.col = spawn.col
    this.row = spawn.row
    this.targetCol = spawn.col
    this.targetRow = spawn.row
  }

  get cell(): Cell {
    return { col: this.col, row: this.row }
  }

  get facing(): Direction {
    return this.direction ?? Direction.Left
  }

  get isMoving(): boolean {
    return this.moving
  }

  get atSpawn(): boolean {
    return this.col === this.spawn.col && this.row === this.spawn.row
  }

  /** Restores the enemy to its spawn cell and default chase state. */
  reset(): void {
    this.col = this.spawn.col
    this.row = this.spawn.row
    this.targetCol = this.spawn.col
    this.targetRow = this.spawn.row
    this.moving = false
    this.progress = 0
    this.direction = null
    this.state = EnemyState.Chase
    this.respawnTimer = 0
    this.chasing = true
    this.modeTimer = 0
  }

  /**
   * Drives the eyes → home → wait → respawn cycle for an eaten enemy.
   *
   * Returns true while the enemy is parked at home and should NOT move this
   * frame (the engine skips its movement update). When the wait elapses the
   * enemy becomes Frightened again if Power Mode is still active, otherwise it
   * resumes normal Chase behaviour.
   */
  tickRespawn(dt: number, powerActive: boolean): boolean {
    // Arrived home as eyes and stopped: begin the wait.
    if (
      this.state === EnemyState.Eaten &&
      this.atSpawn &&
      !this.moving &&
      this.respawnTimer <= 0
    ) {
      this.respawnTimer = RESPAWN_WAIT
    }

    if (this.respawnTimer > 0) {
      this.respawnTimer -= dt
      if (this.respawnTimer <= 0) {
        this.respawnTimer = 0
        this.state = powerActive ? EnemyState.Frightened : EnemyState.Chase
      }
      return true // hold still while waiting
    }

    return false
  }

  /**
   * Advances the enemy. `decide` is called at each cell centre and must return
   * a walkable direction (or null to stay put).
   */
  update(dt: number, decide: (enemy: Enemy) => Direction | null): void {
    if (!this.moving) this.startStep(decide)
    if (this.moving) {
      this.progress += this.speed * dt
      while (this.progress >= 1 && this.moving) {
        this.progress -= 1
        this.col = this.targetCol
        this.row = this.targetRow
        this.moving = false
        this.startStep(decide)
      }
    }
  }

  /** Interpolated pixel centre for rendering. */
  getPixelPosition(tile: number): { x: number; y: number } {
    const gx = this.col + (this.targetCol - this.col) * this.progress
    const gy = this.row + (this.targetRow - this.row) * this.progress
    return { x: (gx + 0.5) * tile, y: (gy + 0.5) * tile }
  }

  private startStep(decide: (enemy: Enemy) => Direction | null): void {
    const dir = decide(this)
    if (dir === null) {
      this.moving = false
      return
    }
    const v = DIRECTION_VECTORS[dir]
    this.targetCol = this.col + v.x
    this.targetRow = this.row + v.y
    this.direction = dir
    this.moving = true
  }
}
