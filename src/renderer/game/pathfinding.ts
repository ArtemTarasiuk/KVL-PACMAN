import { Direction, DIRECTION_VECTORS } from '@shared/types'
import type { Cell } from '@shared/types'
import type { Maze } from './Maze'

const ALL_DIRECTIONS: Direction[] = [Direction.Up, Direction.Down, Direction.Left, Direction.Right]

export type Rng = () => number

interface Neighbor {
  dir: Direction
  col: number
  row: number
}

/**
 * Breadth-first shortest-path distance field from `source` over all passable
 * cells. Unreachable cells stay `Infinity`. The queue holds encoded cell ids
 * (`row * cols + col`) rather than `{col,row}` objects to avoid per-node
 * allocations in this hot path.
 */
export function bfsDistanceField(maze: Maze, source: Cell): number[][] {
  const { rows, cols } = maze
  const dist: number[][] = Array.from({ length: rows }, () =>
    new Array<number>(cols).fill(Infinity)
  )
  if (maze.isWall(source.col, source.row)) return dist

  const queue: number[] = [source.row * cols + source.col]
  dist[source.row][source.col] = 0
  let head = 0

  while (head < queue.length) {
    const id = queue[head++]
    const cr = (id / cols) | 0
    const cc = id - cr * cols
    const d = dist[cr][cc]
    for (const dir of ALL_DIRECTIONS) {
      const v = DIRECTION_VECTORS[dir]
      const nc = cc + v.x
      const nr = cr + v.y
      if (maze.isWall(nc, nr)) continue
      if (dist[nr][nc] !== Infinity) continue
      dist[nr][nc] = d + 1
      queue.push(nr * cols + nc)
    }
  }
  return dist
}

/**
 * Memoizes distance fields by source cell for the duration of a single frame.
 * Many enemies target the same cell (the player) each frame, so this collapses
 * up to four BFS runs into one. Call `clear()` once per frame.
 */
export class DistanceFieldCache {
  private readonly map = new Map<number, number[][]>()
  private cols = 0

  field(maze: Maze, source: Cell): number[][] {
    // Invalidate if the maze dimensions ever change (keeps ids consistent).
    if (this.cols !== maze.cols) {
      this.cols = maze.cols
      this.map.clear()
    }
    const key = source.row * maze.cols + source.col
    let field = this.map.get(key)
    if (field === undefined) {
      field = bfsDistanceField(maze, source)
      this.map.set(key, field)
    }
    return field
  }

  clear(): void {
    this.map.clear()
  }
}

/** Passable neighbors of `from`, optionally excluding a forbidden direction. */
function passableNeighbors(maze: Maze, from: Cell, avoid?: Direction): Neighbor[] {
  const all: Neighbor[] = []
  for (const dir of ALL_DIRECTIONS) {
    const v = DIRECTION_VECTORS[dir]
    const col = from.col + v.x
    const row = from.row + v.y
    if (!maze.isWall(col, row)) all.push({ dir, col, row })
  }
  if (avoid === undefined) return all
  // Only drop the forbidden (reverse) direction if an alternative exists,
  // so an enemy can still back out of a dead end.
  const filtered = all.filter((n) => n.dir !== avoid)
  return filtered.length > 0 ? filtered : all
}

function pick(neighbors: Neighbor[], field: number[][], mode: 'min' | 'max', rng: Rng): Direction | null {
  if (neighbors.length === 0) return null
  let best = mode === 'min' ? Infinity : -Infinity
  let choices: Neighbor[] = []
  for (const n of neighbors) {
    const value = field[n.row][n.col]
    if (!Number.isFinite(value)) continue
    if ((mode === 'min' && value < best) || (mode === 'max' && value > best)) {
      best = value
      choices = [n]
    } else if (value === best) {
      choices.push(n)
    }
  }
  if (choices.length === 0) choices = neighbors // all unreachable: fall back
  return choices[Math.floor(rng() * choices.length)].dir
}

/** First step direction along the shortest path from `from` toward `goal`. */
export function directionTowards(
  maze: Maze,
  from: Cell,
  goal: Cell,
  avoid?: Direction,
  rng: Rng = Math.random,
  cache?: DistanceFieldCache
): Direction | null {
  const field = cache ? cache.field(maze, goal) : bfsDistanceField(maze, goal)
  return pick(passableNeighbors(maze, from, avoid), field, 'min', rng)
}

/** Direction that maximizes shortest-path distance away from `threat`. */
export function directionAway(
  maze: Maze,
  from: Cell,
  threat: Cell,
  avoid?: Direction,
  rng: Rng = Math.random,
  cache?: DistanceFieldCache
): Direction | null {
  const field = cache ? cache.field(maze, threat) : bfsDistanceField(maze, threat)
  return pick(passableNeighbors(maze, from, avoid), field, 'max', rng)
}

/** A random passable direction, optionally excluding a forbidden direction. */
export function randomDirection(
  maze: Maze,
  from: Cell,
  avoid?: Direction,
  rng: Rng = Math.random
): Direction | null {
  const neighbors = passableNeighbors(maze, from, avoid)
  if (neighbors.length === 0) return null
  return neighbors[Math.floor(rng() * neighbors.length)].dir
}

/** Projects a cell `steps` ahead in `facing`, stopping at walls. */
export function projectAhead(maze: Maze, cell: Cell, facing: Direction, steps: number): Cell {
  const v = DIRECTION_VECTORS[facing]
  let cur: Cell = { col: cell.col, row: cell.row }
  for (let i = 0; i < steps; i++) {
    const nc = cur.col + v.x
    const nr = cur.row + v.y
    if (maze.isWall(nc, nr)) break
    cur = { col: nc, row: nr }
  }
  return cur
}
