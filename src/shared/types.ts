// Shared types used across renderer modules (and later the Supabase layer).

/** Cardinal movement directions for the player. */
export enum Direction {
  Up,
  Down,
  Left,
  Right
}

export interface Vector2 {
  x: number
  y: number
}

/** Unit grid vectors for each direction. */
export const DIRECTION_VECTORS: Record<Direction, Vector2> = {
  [Direction.Up]: { x: 0, y: -1 },
  [Direction.Down]: { x: 0, y: 1 },
  [Direction.Left]: { x: -1, y: 0 },
  [Direction.Right]: { x: 1, y: 0 }
}

/** Returns the opposite direction (used to forbid 180° enemy turns). */
export function reverseDirection(dir: Direction): Direction {
  switch (dir) {
    case Direction.Up:
      return Direction.Down
    case Direction.Down:
      return Direction.Up
    case Direction.Left:
      return Direction.Right
    case Direction.Right:
      return Direction.Left
  }
}

/** A grid coordinate. */
export interface Cell {
  col: number
  row: number
}

/** The four enemies, each with a distinct personality. */
export enum EnemyKind {
  /** Directly follows the player via shortest path. */
  Chaser,
  /** Predicts the player's position several cells ahead. */
  Ambusher,
  /** Semi-random movement while still approaching the player. */
  Wanderer,
  /** Alternates between chasing and wandering. */
  Erratic
}

/** Runtime state of an enemy. */
export enum EnemyState {
  /** Normal pursuit behavior. */
  Chase,
  /** Fleeing during Power Mode; can be eaten by the player. */
  Frightened,
  /** Eaten — returning to spawn as eyes only. */
  Eaten
}

/** Screens managed by the App router. */
export type ScreenName =
  | 'menu'
  | 'name-entry'
  | 'game'
  | 'leaderboard'
  | 'settings'
  | 'diagnostics'

/**
 * A single leaderboard row. Mirrors the future `public.scores` table.
 * `id` / `createdAt` are assigned by the backend and optional on the client.
 */
export interface LeaderboardEntry {
  id?: string
  playerName: string
  score: number
  level: number
  createdAt?: string
}

/** Payload sent when submitting a new score. */
export interface ScoreSubmission {
  playerName: string
  score: number
  level: number
}

/**
 * Result of a leaderboard fetch. `online` is false when the entries come from
 * the local cache because the live backend could not be reached.
 */
export interface LeaderboardResult {
  entries: LeaderboardEntry[]
  online: boolean
}
