import { Direction, EnemyKind, EnemyState } from '@shared/types'
import type { Cell } from '@shared/types'
import type { Maze } from './Maze'
import type { Player } from './Player'
import type { Enemy } from './Enemy'
import type { EffectsManager } from './Effects'

export type GamePhase = 'ready' | 'playing' | 'life-lost' | 'level-complete' | 'game-over'

/** Immutable snapshot the engine passes to the renderer each frame. */
export interface RenderState {
  maze: Maze
  player: Player
  enemies: readonly Enemy[]
  effects: EffectsManager
  powerActive: boolean
  powerRemaining: number
  bonus: { cell: Cell; color: string } | null
  flashAlpha: number
  time: number
  phase: GamePhase
  readyCountdown: number
}

/** Angle (radians) a wedge/entity faces on screen. */
const FACING_ANGLE: Record<Direction, number> = {
  [Direction.Right]: 0,
  [Direction.Down]: Math.PI / 2,
  [Direction.Left]: Math.PI,
  [Direction.Up]: -Math.PI / 2
}

/**
 * Draws every frame from a RenderState. Contains no game logic — it only
 * translates state into canvas draw calls. Handles HiDPI scaling and caches the
 * static wall layer in an offscreen buffer.
 */
export class GameRenderer {
  private readonly ctx: CanvasRenderingContext2D
  private dpr = 0
  private wallBuffer: HTMLCanvasElement | null = null

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly maze: Maze
  ) {
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Failed to acquire 2D canvas context')
    this.ctx = ctx
    this.setupCanvas()
  }

  /**
   * Sizes the canvas for the current devicePixelRatio (crisp on Retina/4K) and
   * pre-renders the static wall layer into a device-resolution buffer. Safe to
   * call again if the DPR changes (e.g. the window moves to another monitor).
   */
  private setupCanvas(): void {
    const dpr = window.devicePixelRatio || 1
    this.dpr = dpr
    const w = this.maze.pixelWidth
    const h = this.maze.pixelHeight

    // CSS size stays in logical pixels; the backing store is scaled by dpr.
    this.canvas.style.width = `${w}px`
    this.canvas.style.height = `${h}px`
    this.canvas.width = Math.round(w * dpr)
    this.canvas.height = Math.round(h * dpr)

    // Offscreen wall buffer at device resolution, drawn in logical coordinates.
    const buffer = document.createElement('canvas')
    buffer.width = this.canvas.width
    buffer.height = this.canvas.height
    const bctx = buffer.getContext('2d')
    if (bctx) {
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      this.maze.renderWalls(bctx)
    }
    this.wallBuffer = buffer
  }

  render(s: RenderState): void {
    // Rebuild sizing/buffer if the display DPR changed since the last frame.
    if (this.dpr !== (window.devicePixelRatio || 1)) this.setupCanvas()

    const ctx = this.ctx
    const w = s.maze.pixelWidth
    const h = s.maze.pixelHeight

    // Draw in logical coordinates; the transform maps them to device pixels.
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)

    this.drawPlayfieldBase(w, h)

    // Blit the cached static wall layer, then draw dynamic collectibles on top.
    if (this.wallBuffer) ctx.drawImage(this.wallBuffer, 0, 0, w, h)
    s.maze.renderCollectibles(ctx, s.time)

    if (s.bonus) this.drawBonus(s.bonus, s.maze.tile, s.time)
    this.drawEffects(s.effects)
    for (const enemy of s.enemies) this.drawEnemy(enemy, s)
    this.drawPlayer(s)

    if (s.phase === 'ready') this.drawCountdown(s.readyCountdown, w, h)
    if (s.flashAlpha > 0) this.drawFlash(s.flashAlpha, w, h)
  }

  private drawPlayfieldBase(w: number, h: number): void {
    const ctx = this.ctx
    const gradient = ctx.createLinearGradient(0, 0, w, h)
    gradient.addColorStop(0, '#020610')
    gradient.addColorStop(0.5, '#07111f')
    gradient.addColorStop(1, '#02040a')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, w, h)
  }

  private drawPlayer(s: RenderState): void {
    const ctx = this.ctx
    const tile = s.maze.tile
    const { x, y } = s.player.getPixelPosition(tile)
    const r = tile * 0.42
    const base = FACING_ANGLE[s.player.facing]
    const bob = s.player.isMoving ? Math.sin(s.time * 16) * tile * 0.025 : 0

    ctx.save()
    ctx.translate(Math.round(x), Math.round(y + bob))

    if (s.powerActive) {
      const aura = r * (1.35 + 0.08 * Math.sin(s.time * 10))
      ctx.strokeStyle = 'rgba(246, 200, 73, 0.9)'
      ctx.lineWidth = 2
      ctx.shadowColor = '#f6c849'
      ctx.shadowBlur = 18
      ctx.beginPath()
      ctx.arc(0, 0, aura, 0, Math.PI * 2)
      ctx.stroke()
      ctx.shadowBlur = 0
    }

    ctx.rotate(base)
    ctx.shadowColor = 'rgba(246, 200, 73, 0.42)'
    ctx.shadowBlur = 10
    this.drawMascotHero(r, s.powerActive, s.player.isMoving, s.time)
    ctx.restore()
  }

  private drawEnemy(enemy: Enemy, s: RenderState): void {
    const tile = s.maze.tile
    const { x, y } = enemy.getPixelPosition(tile)
    const r = tile * 0.4

    if (enemy.state === EnemyState.Eaten) {
      // Eyes only while returning to spawn.
      this.drawEyes(x, y, r, enemy.facing)
      return
    }

    const ending = enemy.state === EnemyState.Frightened && s.powerRemaining < 2
    const flash = ending && Math.floor(s.time * 8) % 2 === 0
    const bodyColor = enemy.state === EnemyState.Frightened ? (flash ? '#f8d15d' : '#2457d6') : enemy.color

    this.drawPixelEnemy(
      enemy.kind,
      x,
      y,
      r,
      bodyColor,
      enemy.state === EnemyState.Frightened,
      s.time
    )
    this.drawEyes(x, y, r, enemy.facing)
  }

  private drawMascotHero(
    radius: number,
    powerActive: boolean,
    isMoving: boolean,
    time: number
  ): void {
    const ctx = this.ctx
    const bite = isMoving ? 0.16 + Math.abs(Math.sin(time * 12)) * 0.28 : 0.1
    const mouthHalfHeight = radius * (0.13 + bite * 0.42)
    const body = ctx.createRadialGradient(
      -radius * 0.36,
      -radius * 0.44,
      radius * 0.08,
      0,
      0,
      radius
    )
    body.addColorStop(0, '#fff6ce')
    body.addColorStop(0.38, powerActive ? '#ffe26b' : '#f6c849')
    body.addColorStop(0.82, '#d8a821')
    body.addColorStop(1, '#9f7611')

    ctx.save()
    ctx.imageSmoothingEnabled = true
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'

    // Draw the mascot as a clean original arcade mark: one confident eye, one
    // clear direction of travel, and a mouth that stays on the front edge so it
    // cannot overlap the eye even at the widest eating animation frame.
    ctx.shadowColor = powerActive ? 'rgba(246, 200, 73, 0.82)' : 'rgba(246, 200, 73, 0.42)'
    ctx.shadowBlur = powerActive ? 18 : 10
    ctx.fillStyle = body
    ctx.strokeStyle = '#07111f'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(0, 0, radius, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    ctx.shadowBlur = 0
    ctx.strokeStyle = 'rgba(255, 246, 206, 0.62)'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.arc(-radius * 0.08, -radius * 0.08, radius * 0.68, Math.PI * 1.12, Math.PI * 1.65)
    ctx.stroke()

    ctx.fillStyle = '#050505'
    ctx.beginPath()
    ctx.moveTo(radius * 0.52, 0)
    ctx.lineTo(radius * 1.04, -mouthHalfHeight)
    ctx.quadraticCurveTo(radius * (0.96 - bite * 0.08), 0, radius * 1.04, mouthHalfHeight)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = 'rgba(7, 17, 31, 0.75)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(radius * 0.52, 0)
    ctx.lineTo(radius * 1.02, -mouthHalfHeight)
    ctx.moveTo(radius * 0.52, 0)
    ctx.lineTo(radius * 1.02, mouthHalfHeight)
    ctx.stroke()

    const eyeX = radius * 0.02
    const eyeY = -radius * 0.5
    ctx.fillStyle = '#07111f'
    ctx.beginPath()
    ctx.ellipse(eyeX, eyeY, radius * 0.19, radius * 0.25, -0.12, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.ellipse(eyeX + radius * 0.04, eyeY - radius * 0.05, radius * 0.065, radius * 0.08, -0.12, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = 'rgba(7, 17, 31, 0.82)'
    ctx.font = `700 ${Math.max(7, radius * 0.42)}px Segoe UI, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('K', -radius * 0.34, radius * 0.24)
    ctx.restore()
  }

  private drawPixelEnemy(
    kind: EnemyKind,
    x: number,
    y: number,
    r: number,
    color: string,
    frightened: boolean,
    time: number
  ): void {
    const ctx = this.ctx
    const pulse = frightened ? 1 + 0.04 * Math.sin(time * 12) : 1
    const unit = (r * pulse) / 8
    const edge = frightened ? '#f6c849' : '#07111f'
    const highlight = frightened ? '#fff1a8' : 'rgba(255, 255, 255, 0.34)'

    ctx.save()
    ctx.translate(Math.round(x), Math.round(y))
    ctx.imageSmoothingEnabled = false
    ctx.shadowColor = frightened ? 'rgba(246, 200, 73, 0.78)' : color
    ctx.shadowBlur = frightened ? 14 : 8

    // Original pixel-office monsters: a retro block silhouette with different
    // internal issue marks per personality, close to arcade readability without
    // copying any classic sprite sheet.
    this.pixelRect(ctx, unit, -5, -7, 10, 1, edge)
    this.pixelRect(ctx, unit, -7, -6, 14, 1, edge)
    this.pixelRect(ctx, unit, -8, -5, 16, 9, edge)
    this.pixelRect(ctx, unit, -8, 4, 3, 2, edge)
    this.pixelRect(ctx, unit, -3, 4, 3, 2, edge)
    this.pixelRect(ctx, unit, 2, 4, 3, 2, edge)
    this.pixelRect(ctx, unit, 6, 4, 2, 2, edge)

    this.pixelRect(ctx, unit, -4, -6, 8, 1, color)
    this.pixelRect(ctx, unit, -6, -5, 12, 1, color)
    this.pixelRect(ctx, unit, -7, -4, 14, 8, color)
    this.pixelRect(ctx, unit, -7, 4, 2, 1, color)
    this.pixelRect(ctx, unit, -2, 4, 2, 1, color)
    this.pixelRect(ctx, unit, 3, 4, 2, 1, color)

    this.pixelRect(ctx, unit, -5, -5, 5, 1, highlight)
    this.pixelRect(ctx, unit, -6, -4, 3, 1, highlight)
    this.drawEnemyGlyph(kind, unit, frightened)
    ctx.restore()
  }

  private drawEnemyGlyph(kind: EnemyKind, unit: number, frightened: boolean): void {
    const ctx = this.ctx
    const mark = frightened ? '#f8d15d' : '#ffffff'

    if (frightened) {
      this.pixelRect(ctx, unit, -1, 0, 2, 3, mark)
      this.pixelRect(ctx, unit, -1, 4, 2, 1, mark)
      return
    }

    switch (kind) {
      case EnemyKind.Chaser:
        this.pixelRect(ctx, unit, -1, 0, 2, 3, mark)
        this.pixelRect(ctx, unit, -1, 4, 2, 1, mark)
        break
      case EnemyKind.Ambusher:
        this.pixelRect(ctx, unit, -3, 1, 2, 1, mark)
        this.pixelRect(ctx, unit, -1, 2, 2, 1, mark)
        this.pixelRect(ctx, unit, 1, 1, 2, 1, mark)
        break
      case EnemyKind.Wanderer:
        this.pixelRect(ctx, unit, -3, 1, 2, 2, mark)
        this.pixelRect(ctx, unit, 1, 2, 2, 2, mark)
        break
      case EnemyKind.Erratic:
        this.pixelRect(ctx, unit, -3, 3, 3, 1, mark)
        this.pixelRect(ctx, unit, -1, 2, 3, 1, mark)
        this.pixelRect(ctx, unit, 1, 1, 3, 1, mark)
        break
    }
  }

  private drawEyes(x: number, y: number, r: number, facing: Direction): void {
    const ctx = this.ctx
    const dx = facing === Direction.Left ? -1 : facing === Direction.Right ? 1 : 0
    const dy = facing === Direction.Up ? -1 : facing === Direction.Down ? 1 : 0
    const unit = r / 8
    ctx.save()
    ctx.imageSmoothingEnabled = false
    for (const side of [-1, 1]) {
      const ex = x + side * r * 0.32
      const ey = y - r * 0.28
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(ex - unit * 1.5, ey - unit * 1.6, unit * 3, unit * 3.2)
      ctx.fillStyle = '#061120'
      ctx.fillRect(
        ex - unit * 0.5 + dx * unit * 0.65,
        ey - unit * 0.45 + dy * unit * 0.65,
        unit,
        unit
      )
    }
    ctx.restore()
  }

  private drawBonus(bonus: { cell: Cell; color: string }, tile: number, time: number): void {
    const ctx = this.ctx
    const cx = (bonus.cell.col + 0.5) * tile
    const cy = (bonus.cell.row + 0.5) * tile
    const r = tile * 0.34 * (0.85 + 0.15 * Math.sin(time * 5))
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(time * 1.4)
    const gradient = ctx.createLinearGradient(-r, -r, r, r)
    gradient.addColorStop(0, '#ffffff')
    gradient.addColorStop(0.3, bonus.color)
    gradient.addColorStop(1, '#0d1117')
    ctx.fillStyle = gradient
    ctx.shadowColor = bonus.color
    ctx.shadowBlur = 16
    ctx.beginPath()
    for (let i = 0; i < 6; i++) {
      const angle = -Math.PI / 2 + (Math.PI * 2 * i) / 6
      const px = Math.cos(angle) * r
      const py = Math.sin(angle) * r
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.rotate(-time * 1.4)
    ctx.fillStyle = '#ffffff'
    ctx.font = `bold ${tile * 0.28}px Segoe UI, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('K', 0, 1)
    ctx.restore()
  }

  private drawEffects(effects: EffectsManager): void {
    const ctx = this.ctx
    for (const spark of effects.sparkParticles) {
      const t = spark.age / spark.life
      ctx.globalAlpha = (1 - t) * 0.85
      ctx.fillStyle = spark.color
      ctx.shadowColor = spark.color
      ctx.shadowBlur = 8 * (1 - t)
      ctx.beginPath()
      ctx.arc(spark.x, spark.y, spark.size * (1 - t * 0.35), 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.shadowBlur = 0
    for (const ring of effects.ringParticles) {
      const t = ring.age / ring.life
      ctx.globalAlpha = 1 - t
      ctx.strokeStyle = ring.color
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(ring.x, ring.y, ring.radius * (0.3 + t), 0, Math.PI * 2)
      ctx.stroke()
    }
    for (const popup of effects.scorePopups) {
      const t = popup.age / popup.life
      ctx.globalAlpha = 1 - t
      ctx.fillStyle = '#ffffff'
      ctx.shadowColor = 'rgba(88, 166, 255, 0.95)'
      ctx.shadowBlur = 8 * (1 - t)
      ctx.font = 'bold 16px Segoe UI, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(popup.text, popup.x, popup.y - t * 20)
    }
    ctx.globalAlpha = 1
    ctx.shadowBlur = 0
    ctx.textAlign = 'start'
  }

  private drawCountdown(countdown: number, w: number, h: number): void {
    const ctx = this.ctx
    ctx.fillStyle = 'rgba(5,7,10,0.45)'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 40px Segoe UI, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(countdown > 0 ? String(countdown) : 'GO', w / 2, h / 2)
    ctx.textAlign = 'start'
    ctx.textBaseline = 'alphabetic'
  }

  private drawFlash(alpha: number, w: number, h: number): void {
    const ctx = this.ctx
    ctx.fillStyle = `rgba(248,81,73,${alpha * 0.5})`
    ctx.fillRect(0, 0, w, h)
  }

  private pixelRect(
    ctx: CanvasRenderingContext2D,
    unit: number,
    x: number,
    y: number,
    w: number,
    h: number,
    color: string
  ): void {
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x * unit), Math.round(y * unit), Math.ceil(w * unit), Math.ceil(h * unit))
  }
}
