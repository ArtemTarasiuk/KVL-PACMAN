import type { Cell } from '@shared/types'

/** True when two grid cells are identical. */
export function sameCell(a: Cell, b: Cell): boolean {
  return a.col === b.col && a.row === b.row
}

/**
 * Circle-based overlap test in pixel space. Used for smooth player/enemy
 * collision independent of exact grid alignment.
 */
export function isColliding(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  radius: number
): boolean {
  const dx = ax - bx
  const dy = ay - by
  return dx * dx + dy * dy <= radius * radius
}
