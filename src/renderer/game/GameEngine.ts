import { EnemyKind, EnemyState } from '@shared/types'
import type { Cell } from '@shared/types'
import { Maze } from './Maze'
import { Player } from './Player'
import { Enemy } from './Enemy'
import { InputManager } from './InputManager'
import { ScoreManager } from './ScoreManager'
import { LivesManager } from './LivesManager'
import { PowerMode } from './PowerMode'
import { EffectsManager } from './Effects'
import { GameRenderer, type GamePhase } from './GameRenderer'
import { decideEnemyDirection, type DecisionContext } from './enemyBehaviors'
import { DistanceFieldCache } from './pathfinding'
import { enemyEatBonus } from './scoring'
import { isColliding } from './collision'
import { BonusManager } from './bonus'
import type { AudioManager } from '../services/AudioManager'
import {
  BONUS_POINTS,
  DOT_POINTS,
  ENEMY_BASE_SPEED,
  ENEMY_EATEN_SPEED,
  ENEMY_FRIGHTENED_SPEED_FACTOR,
  ENEMY_SPEED_PER_LEVEL,
  LEVEL_COMPLETE_SECONDS,
  LIFE_LOST_FREEZE,
  POWER_MODE_SECONDS,
  POWER_ORB_POINTS,
  READY_FREEZE,
  START_LIVES
} from './config'

export interface GameCallbacks {
  onScoreChange?(score: number): void
  onLevelChange?(level: number): void
  onLivesChange?(lives: number): void
  onPowerChange?(active: boolean, remaining: number, total: number): void
  onPhaseChange?(phase: GamePhase): void
}

const ERRATIC_CHASE_SECONDS = 7
const ERRATIC_WANDER_SECONDS = 5

/**
 * Owns the game loop and all game logic. Rendering is delegated to
 * GameRenderer; sound to the injected AudioManager. No enemies-free assumptions
 * from Milestone 1 remain — this drives the full arcade loop.
 */
export class GameEngine {
  private readonly renderer: GameRenderer
  private readonly maze: Maze
  private readonly player: Player
  private readonly enemies: Enemy[]
  private readonly input: InputManager
  private readonly score: ScoreManager
  private readonly lives: LivesManager
  private readonly power: PowerMode
  private readonly effects: EffectsManager
  private readonly rng: () => number = Math.random
  // Per-frame shared distance-field cache for enemy pathfinding.
  private readonly fieldCache = new DistanceFieldCache()

  private rafId = 0
  private running = false
  private paused = false
  private lastTime = 0
  private time = 0
  private level = 1

  private phase: GamePhase = 'ready'
  private phaseTimer = READY_FREEZE
  private readyCountdown = Math.ceil(READY_FREEZE)
  private flashAlpha = 0

  private enemiesEaten = 0
  private lastPowerHudTick = -1
  private lastPowerHudActive = false

  private readonly bonus = new BonusManager(this.rng)
  /** Enemy home cells (static) — bonus items never spawn on these. */
  private readonly enemySpawns: Cell[]

  constructor(
    canvas: HTMLCanvasElement,
    private readonly audio: AudioManager,
    private readonly callbacks: GameCallbacks = {}
  ) {
    this.maze = new Maze()
    // GameRenderer owns canvas sizing (HiDPI) and the static wall buffer.
    this.renderer = new GameRenderer(canvas, this.maze)

    this.player = new Player(this.maze)
    this.enemies = [
      new Enemy(EnemyKind.Chaser, { col: 9, row: 7 }, '#f85149'),
      new Enemy(EnemyKind.Ambusher, { col: 11, row: 7 }, '#d2a8ff'),
      new Enemy(EnemyKind.Wanderer, { col: 9, row: 5 }, '#39d0d8'),
      new Enemy(EnemyKind.Erratic, { col: 11, row: 5 }, '#f0883e')
    ]
    this.enemySpawns = this.enemies.map((e) => e.spawn)

    this.input = new InputManager()
    this.score = new ScoreManager()
    this.lives = new LivesManager(START_LIVES)
    this.power = new PowerMode()
    this.effects = new EffectsManager()

    this.score.onChange = (value) => this.callbacks.onScoreChange?.(value)
    this.power.onExpire = () => this.onPowerExpired()
  }

  // ---- Lifecycle -----------------------------------------------------

  start(): void {
    if (this.running) return
    this.running = true
    this.input.attach()
    this.emitHud()
    this.emitPowerHud(true)
    this.setPhase('ready')
    this.phaseTimer = READY_FREEZE
    this.lastTime = performance.now()
    this.rafId = requestAnimationFrame(this.loop)
  }

  stop(): void {
    this.running = false
    cancelAnimationFrame(this.rafId)
    this.input.detach()
  }

  pause(): void {
    this.paused = true
  }

  resume(): void {
    if (!this.paused) return
    this.paused = false
    // Avoid a large dt jump after being paused.
    this.lastTime = performance.now()
  }

  get isPaused(): boolean {
    return this.paused
  }

  /** Restarts the current level (positions + dots), keeping score and lives. */
  restartLevel(): void {
    this.maze.resetDots()
    this.resetActors()
    this.bonus.reset()
    this.enterReady()
    this.resume()
  }

  /** Full restart after Game Over. */
  restartGame(): void {
    this.level = 1
    this.score.reset()
    this.lives.reset(START_LIVES)
    this.maze.resetDots()
    this.resetActors()
    this.bonus.reset()
    this.emitHud()
    this.emitPowerHud(true)
    this.enterReady()
    this.resume()
  }

  // ---- Main loop -----------------------------------------------------

  private loop = (time: number): void => {
    if (!this.running) return
    const dtMs = Math.min(time - this.lastTime, 50)
    this.lastTime = time
    if (!this.paused) this.update(dtMs / 1000)
    this.render()
    this.rafId = requestAnimationFrame(this.loop)
  }

  private update(dt: number): void {
    this.time += dt
    this.effects.update(dt)
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2)

    switch (this.phase) {
      case 'ready':
        this.phaseTimer -= dt
        this.readyCountdown = Math.ceil(this.phaseTimer)
        if (this.phaseTimer <= 0) this.setPhase('playing')
        break
      case 'playing':
        this.updatePlaying(dt)
        break
      case 'life-lost':
        this.phaseTimer -= dt
        if (this.phaseTimer <= 0) this.afterLifeLost()
        break
      case 'level-complete':
        this.phaseTimer -= dt
        if (this.phaseTimer <= 0) this.nextLevel()
        break
      case 'game-over':
        break
    }
  }

  private updatePlaying(dt: number): void {
    this.power.update(dt)
    this.emitPowerHud()

    this.player.setDesiredDirection(this.input.getDirection())
    this.player.update(dt, (col, row) => this.onPlayerEnterCell(col, row))

    this.updateEnemies(dt)
    this.checkCollisions()

    // Bonus items are dynamic entities: advance timers, then check pickup by
    // proximity (independent of dot/orb collection on the same cell).
    this.bonus.update(dt, this.maze, this.getBonusBlocked)
    this.collectBonus()
  }

  // ---- Player / collectibles ----------------------------------------

  private onPlayerEnterCell(col: number, row: number): void {
    const tile = this.maze.tile
    const px = (col + 0.5) * tile
    const py = (row + 0.5) * tile

    if (this.maze.collectDot(col, row)) {
      this.score.add(DOT_POINTS)
      this.effects.spawnRing(px, py, 10)
      this.effects.spawnDotBurst(px, py)
      this.audio.play('dot')
      if (this.maze.remainingDots === 0) this.completeLevel()
      return
    }

    if (this.maze.collectPowerOrb(col, row)) {
      this.score.add(POWER_ORB_POINTS)
      this.activatePower()
      this.effects.spawnRing(px, py, 18, '#58a6ff')
      this.effects.spawnPowerBurst(px, py)
      this.audio.play('power')
    }
  }

  private activatePower(): void {
    this.power.start(POWER_MODE_SECONDS)
    this.enemiesEaten = 0
    for (const enemy of this.enemies) {
      if (enemy.state !== EnemyState.Eaten) enemy.state = EnemyState.Frightened
    }
    this.emitPowerHud(true)
  }

  private onPowerExpired(): void {
    for (const enemy of this.enemies) {
      if (enemy.state === EnemyState.Frightened) enemy.state = EnemyState.Chase
    }
    this.emitPowerHud(true)
  }

  // ---- Enemies -------------------------------------------------------

  private updateEnemies(dt: number): void {
    // Snapshot the player once per frame and reset the shared BFS cache, so all
    // enemies reuse one decision context / distance field instead of allocating
    // (and recomputing) per enemy.
    this.fieldCache.clear()
    const decisionCtx: DecisionContext = {
      maze: this.maze,
      player: { cell: this.player.cell, facing: this.player.facing },
      rng: this.rng,
      cache: this.fieldCache
    }

    for (const enemy of this.enemies) {
      enemy.speed = this.enemySpeed(enemy)

      // Erratic personality toggles chase/wander on a timer.
      if (enemy.kind === EnemyKind.Erratic && enemy.state === EnemyState.Chase) {
        enemy.modeTimer -= dt
        if (enemy.modeTimer <= 0) {
          enemy.chasing = !enemy.chasing
          enemy.modeTimer = enemy.chasing ? ERRATIC_CHASE_SECONDS : ERRATIC_WANDER_SECONDS
        }
      }

      // Eaten enemy: navigate home as eyes, then wait and respawn. tickRespawn
      // returns true while parked at home (skip its movement this frame).
      if (enemy.tickRespawn(dt, this.power.active)) continue

      enemy.update(dt, (e) => decideEnemyDirection(e, decisionCtx))
    }
  }

  private enemySpeed(enemy: Enemy): number {
    if (enemy.state === EnemyState.Eaten) return ENEMY_EATEN_SPEED
    const base = ENEMY_BASE_SPEED + (this.level - 1) * ENEMY_SPEED_PER_LEVEL
    if (enemy.state === EnemyState.Frightened) return base * ENEMY_FRIGHTENED_SPEED_FACTOR
    return base
  }

  private checkCollisions(): void {
    const tile = this.maze.tile
    const p = this.player.getPixelPosition(tile)
    const hitRadius = tile * 0.5

    for (const enemy of this.enemies) {
      if (enemy.state === EnemyState.Eaten) continue
      const e = enemy.getPixelPosition(tile)
      if (!isColliding(p.x, p.y, e.x, e.y, hitRadius)) continue

      if (enemy.state === EnemyState.Frightened) {
        this.eatEnemy(enemy, e.x, e.y)
      } else {
        this.loseLife()
        return // one life lost per frame
      }
    }
  }

  private eatEnemy(enemy: Enemy, x: number, y: number): void {
    const bonus = enemyEatBonus(this.enemiesEaten)
    this.enemiesEaten++
    this.score.add(bonus)
    this.effects.spawnScorePopup(x, y, `+${bonus}`)
    this.effects.spawnRing(x, y, 18, '#ffd78f')
    this.effects.spawnEnemyBurst(x, y)
    enemy.state = EnemyState.Eaten
    enemy.respawnTimer = 0
    this.audio.play('eat')
  }

  private loseLife(): void {
    const tile = this.maze.tile
    const p = this.player.getPixelPosition(tile)
    this.audio.play('lifeLost')
    this.lives.loseLife()
    this.callbacks.onLivesChange?.(this.lives.lives)
    this.flashAlpha = 1
    this.power.reset()
    this.emitPowerHud(true)
    this.effects.spawnLifeLostBurst(p.x, p.y)
    this.setPhase('life-lost')
    this.phaseTimer = LIFE_LOST_FREEZE
  }

  private afterLifeLost(): void {
    if (this.lives.isGameOver) {
      this.audio.play('gameOver')
      this.setPhase('game-over')
    } else {
      this.resetActors()
      this.enterReady()
    }
  }

  // ---- Levels --------------------------------------------------------

  private completeLevel(): void {
    this.setPhase('level-complete')
    this.phaseTimer = LEVEL_COMPLETE_SECONDS
  }

  private nextLevel(): void {
    this.level++
    this.callbacks.onLevelChange?.(this.level)
    this.maze.resetDots()
    this.resetActors()
    this.bonus.reset()
    this.enterReady()
  }

  // ---- Bonus items ---------------------------------------------------

  /** Collects the bonus if the player overlaps it; rewards + effect + sound. */
  private collectBonus(): void {
    const tile = this.maze.tile
    const p = this.player.getPixelPosition(tile)
    if (!this.bonus.tryCollect(p.x, p.y, tile)) return
    this.score.add(BONUS_POINTS)
    this.effects.spawnScorePopup(p.x, p.y, `+${BONUS_POINTS}`)
    this.effects.spawnRing(p.x, p.y, 20, '#c7a5ff')
    this.effects.spawnBonusBurst(p.x, p.y)
    this.audio.play('eat')
  }

  /**
   * Cells a bonus must avoid: the player and every enemy home cell. Stored as a
   * bound field so it can be passed to BonusManager without a per-frame closure.
   */
  private readonly getBonusBlocked = (): Cell[] => [this.player.cell, ...this.enemySpawns]

  // ---- Helpers -------------------------------------------------------

  private resetActors(): void {
    this.player.reset()
    for (const enemy of this.enemies) enemy.reset()
    this.enemiesEaten = 0
    this.power.reset()
    this.emitPowerHud(true)
    this.effects.clear()
  }

  private enterReady(): void {
    this.setPhase('ready')
    this.phaseTimer = READY_FREEZE
    this.readyCountdown = Math.ceil(READY_FREEZE)
  }

  private setPhase(phase: GamePhase): void {
    this.phase = phase
    this.callbacks.onPhaseChange?.(phase)
  }

  private emitHud(): void {
    this.callbacks.onScoreChange?.(this.score.value)
    this.callbacks.onLevelChange?.(this.level)
    this.callbacks.onLivesChange?.(this.lives.lives)
  }

  private emitPowerHud(force = false): void {
    const active = this.power.active
    const tick = Math.ceil(this.power.remaining * 10)
    if (!force && active === this.lastPowerHudActive && tick === this.lastPowerHudTick) return

    this.lastPowerHudActive = active
    this.lastPowerHudTick = tick
    this.callbacks.onPowerChange?.(active, this.power.remaining, POWER_MODE_SECONDS)
  }

  private render(): void {
    this.renderer.render({
      maze: this.maze,
      player: this.player,
      enemies: this.enemies,
      effects: this.effects,
      powerActive: this.power.active,
      powerRemaining: this.power.remaining,
      bonus: this.bonus.cell ? { cell: this.bonus.cell, color: this.bonus.color } : null,
      flashAlpha: this.flashAlpha,
      time: this.time,
      phase: this.phase,
      readyCountdown: this.readyCountdown
    })
  }
}
