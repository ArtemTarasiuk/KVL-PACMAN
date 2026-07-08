import type { LeaderboardEntry, LeaderboardResult, ScoreSubmission } from '@shared/types'

// Pure, dependency-free leaderboard logic. Kept separate from the Supabase
// client so it can be unit tested without any network or Electron.

const MAX_NAME_LENGTH = 20
const MAX_SCORE = 100_000_000

/** Minimal shape needed to compare two results. */
export interface ResultLike {
  score: number
  level: number
}

/**
 * Whether `candidate` is a strictly better result than `existing`:
 *   - higher score wins;
 *   - on an equal score, a higher level wins;
 *   - anything beats "no existing result".
 */
export function isBetterResult(candidate: ResultLike, existing: ResultLike | null): boolean {
  if (!existing) return true
  if (candidate.score !== existing.score) return candidate.score > existing.score
  return candidate.level > existing.level
}

/** Sorts entries for display: score desc, then level desc, then name asc. */
export function sortTop(entries: LeaderboardEntry[], limit: number): LeaderboardEntry[] {
  return [...entries]
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      if (b.level !== a.level) return b.level - a.level
      return a.playerName.localeCompare(b.playerName)
    })
    .slice(0, limit)
}

/**
 * Validates and normalizes a submission. Returns a sanitized copy, or null if
 * the input is unusable (called before anything is sent to the backend).
 */
export function validateSubmission(sub: ScoreSubmission): ScoreSubmission | null {
  if (!sub || typeof sub.playerName !== 'string') return null
  const playerName = sub.playerName.trim().slice(0, MAX_NAME_LENGTH)
  if (playerName.length === 0) return null

  if (!Number.isFinite(sub.score) || !Number.isFinite(sub.level)) return null
  const score = Math.floor(sub.score)
  const level = Math.floor(sub.level)
  if (score < 0 || score > MAX_SCORE) return null
  if (level < 1) return null

  return { playerName, score, level }
}

/**
 * Adds a submission to the offline queue, collapsing it to the single best
 * result (one device keeps only one best score, so an unbounded queue is
 * unnecessary). Returns a new array.
 */
export function mergePending(queue: ScoreSubmission[], next: ScoreSubmission): ScoreSubmission[] {
  let best: ScoreSubmission | null = null
  for (const item of [...queue, next]) {
    if (isBetterResult(item, best)) best = item
  }
  return best ? [best] : []
}

/**
 * Chooses which leaderboard to show: the freshly fetched one when available,
 * otherwise the last known cache (marked offline).
 */
export function pickLeaderboard(
  live: LeaderboardEntry[] | null,
  cache: LeaderboardEntry[]
): LeaderboardResult {
  if (live !== null) return { entries: live, online: true }
  return { entries: cache, online: false }
}
