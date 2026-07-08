/**
 * Grid maze. This is an original, programmatically-drawn placeholder layout —
 * no copied Pac-Man maps. Legend:
 *   '#' wall
 *   '.' path with a collectible dot
 *   'P' player start (path, no dot)
 *   ' ' path without a dot
 *
 * The pillar pattern below guarantees every path cell is reachable.
 */
const LAYOUT: string[] = [
  '#####################',
  '#...................#',
  '#.##.##.##.##.##.##.#',
  '#...................#',
  '#.##.##.##.##.##.##.#',
  '#...................#',
  '#.##.##.##.##.##.##.#',
  '#...................#',
  '#.##.##.##.##.##.##.#',
  '#.........P.........#',
  '#.##.##.##.##.##.##.#',
  '#...................#',
  '#.##.##.##.##.##.##.#',
  '#...................#',
  '#.##.##.##.##.##.##.#',
  '#...................#',
  '#####################'
]

export interface GridCell {
  col: number
  row: number
}

export class Maze {
  /** Pixel size of a single grid cell. */
  readonly tile = 32
  readonly cols: number
  readonly rows: number
  readonly playerStart: GridCell

  private readonly walls: boolean[][]
  private dots: boolean[][]
  private orbs: boolean[][]
  private readonly orbCells: GridCell[]
  private remaining = 0

  constructor() {
    this.rows = LAYOUT.length
    this.cols = LAYOUT[0].length
    this.walls = []
    this.dots = []
    this.orbs = []
    let start: GridCell = { col: 1, row: 1 }

    for (let row = 0; row < this.rows; row++) {
      const wallRow: boolean[] = []
      const dotRow: boolean[] = []
      for (let col = 0; col < this.cols; col++) {
        const ch = LAYOUT[row][col]
        wallRow.push(ch === '#')
        dotRow.push(ch === '.')
        if (ch === 'P') start = { col, row }
      }
      this.walls.push(wallRow)
      this.dots.push(dotRow)
      this.orbs.push(new Array<boolean>(this.cols).fill(false))
    }

    // Four large power orbs, one near each interior corner.
    this.orbCells = [
      { col: 1, row: 1 },
      { col: this.cols - 2, row: 1 },
      { col: 1, row: this.rows - 2 },
      { col: this.cols - 2, row: this.rows - 2 }
    ]

    this.playerStart = start
    this.applyOrbs()
    this.remaining = this.countDots()
  }

  get pixelWidth(): number {
    return this.cols * this.tile
  }

  get pixelHeight(): number {
    return this.rows * this.tile
  }

  get remainingDots(): number {
    return this.remaining
  }

  /** True for out-of-bounds or wall cells. */
  isWall(col: number, row: number): boolean {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return true
    return this.walls[row][col]
  }

  /** Removes a dot at the cell if present; returns whether one was collected. */
  collectDot(col: number, row: number): boolean {
    if (row < 0 || col < 0 || row >= this.rows || col >= this.cols) return false
    if (!this.dots[row][col]) return false
    this.dots[row][col] = false
    this.remaining--
    return true
  }

  /** True if a power orb sits at the given cell. */
  isPowerOrb(col: number, row: number): boolean {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return false
    return this.orbs[row][col]
  }

  /** Removes a power orb at the cell if present; returns whether one was taken. */
  collectPowerOrb(col: number, row: number): boolean {
    if (!this.isPowerOrb(col, row)) return false
    this.orbs[row][col] = false
    return true
  }

  /** Restores every dot and power orb to their initial positions (fresh level). */
  resetDots(): void {
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        this.dots[row][col] = LAYOUT[row][col] === '.'
        this.orbs[row][col] = false
      }
    }
    this.applyOrbs()
    this.remaining = this.countDots()
  }

  /** Converts the designated corner dot cells into power orbs. */
  private applyOrbs(): void {
    for (const cell of this.orbCells) {
      if (this.isWall(cell.col, cell.row)) continue
      this.dots[cell.row][cell.col] = false
      this.orbs[cell.row][cell.col] = true
    }
  }

  /** Draws the whole maze (walls + collectibles). Kept for convenience. */
  render(ctx: CanvasRenderingContext2D, time = 0): void {
    this.renderWalls(ctx)
    this.renderCollectibles(ctx, time)
  }

  /**
   * Draws only the static wall layer. This never changes during play, so the
   * renderer pre-renders it once into an offscreen buffer.
   */
  renderWalls(ctx: CanvasRenderingContext2D): void {
    const t = this.tile
    this.drawFloorGrid(ctx)

    ctx.save()
    ctx.shadowColor = 'rgba(246, 200, 73, 0.28)'
    ctx.shadowBlur = 10
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        if (this.walls[row][col]) {
          this.drawWall(ctx, col * t, row * t, t)
        }
      }
    }
    ctx.restore()

    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        if (this.walls[row][col]) this.drawWallEdges(ctx, col, row, t)
      }
    }
    ctx.restore()
  }

  /** Draws the dynamic collectibles (dots + pulsing power orbs). */
  renderCollectibles(ctx: CanvasRenderingContext2D, time = 0): void {
    const t = this.tile
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        if (this.walls[row][col]) continue
        const cx = col * t + t / 2
        const cy = row * t + t / 2
        if (this.orbs[row][col]) {
          this.drawOrb(ctx, cx, cy, time)
        } else if (this.dots[row][col]) {
          this.drawDot(ctx, cx, cy)
        }
      }
    }
  }

  private drawFloorGrid(ctx: CanvasRenderingContext2D): void {
    const w = this.pixelWidth
    const h = this.pixelHeight
    const t = this.tile

    ctx.fillStyle = '#050914'
    ctx.fillRect(0, 0, w, h)

    // A restrained architectural grid gives the playfield an office-plan feel
    // without adding per-frame cost; it is baked into the static wall buffer.
    ctx.strokeStyle = 'rgba(246, 200, 73, 0.055)'
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let x = 0.5; x <= w; x += t) {
      ctx.moveTo(x, 0)
      ctx.lineTo(x, h)
    }
    for (let y = 0.5; y <= h; y += t) {
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
    }
    ctx.stroke()
  }

  private drawWall(ctx: CanvasRenderingContext2D, x: number, y: number, t: number): void {
    const pad = 4
    const gradient = ctx.createLinearGradient(x, y, x + t, y + t)
    gradient.addColorStop(0, 'rgba(22, 52, 78, 0.96)')
    gradient.addColorStop(0.55, 'rgba(10, 18, 28, 0.94)')
    gradient.addColorStop(1, 'rgba(5, 5, 5, 0.96)')

    ctx.fillStyle = gradient
    ctx.fillRect(x + pad, y + pad, t - pad * 2, t - pad * 2)

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)'
    ctx.lineWidth = 1
    ctx.strokeRect(x + pad + 0.5, y + pad + 0.5, t - pad * 2 - 1, t - pad * 2 - 1)
  }

  private drawWallEdges(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    tile: number
  ): void {
    const x = col * tile
    const y = row * tile
    const inset = 4
    const x1 = x + inset
    const y1 = y + inset
    const x2 = x + tile - inset
    const y2 = y + tile - inset

    // Only draw edges that face corridors. This reads as luminous floorplan
    // tracing instead of a blocky tiled wall texture.
    this.drawEdgeIfPath(ctx, col, row - 1, x1, y1, x2, y1)
    this.drawEdgeIfPath(ctx, col, row + 1, x1, y2, x2, y2)
    this.drawEdgeIfPath(ctx, col - 1, row, x1, y1, x1, y2)
    this.drawEdgeIfPath(ctx, col + 1, row, x2, y1, x2, y2)

    ctx.strokeStyle = 'rgba(230, 242, 255, 0.22)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x1 + tile * 0.22, y1)
    ctx.lineTo(x2 - tile * 0.22, y1)
    ctx.moveTo(x1 + tile * 0.22, y2)
    ctx.lineTo(x2 - tile * 0.22, y2)
    ctx.stroke()
  }

  private drawEdgeIfPath(
    ctx: CanvasRenderingContext2D,
    neighborCol: number,
    neighborRow: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ): void {
    if (neighborCol >= 0 && neighborRow >= 0 && this.isWall(neighborCol, neighborRow)) return

    ctx.strokeStyle = 'rgba(246, 200, 73, 0.88)'
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()

    ctx.strokeStyle = 'rgba(255, 246, 206, 0.95)'
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }

  private drawDot(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
    ctx.save()
    ctx.shadowColor = 'rgba(255, 255, 255, 0.45)'
    ctx.shadowBlur = 6
    ctx.fillStyle = '#cfe3ff'
    ctx.beginPath()
    ctx.arc(cx, cy, 2.7, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  private drawOrb(ctx: CanvasRenderingContext2D, cx: number, cy: number, time: number): void {
    const pulse = 0.75 + 0.25 * Math.sin(time * 6)
    const r = this.tile * 0.25 * pulse
    ctx.save()
    ctx.shadowColor = '#f6c849'
    ctx.shadowBlur = 18
    ctx.strokeStyle = 'rgba(246, 200, 73, 0.9)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(cx, cy, r + 5, 0, Math.PI * 2)
    ctx.stroke()

    ctx.fillStyle = '#e6f0ff'
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)'
    ctx.lineWidth = 1
    for (let i = 0; i < 4; i++) {
      const angle = time * 1.5 + (Math.PI / 2) * i
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(angle) * (r + 2), cy + Math.sin(angle) * (r + 2))
      ctx.lineTo(cx + Math.cos(angle) * (r + 7), cy + Math.sin(angle) * (r + 7))
      ctx.stroke()
    }
    ctx.restore()
  }

  private countDots(): number {
    let n = 0
    for (const dotRow of this.dots) {
      for (const has of dotRow) if (has) n++
    }
    return n
  }
}
