import type { LeaderboardResult, ScoreSubmission } from '@shared/types'

/**
 * Abstraction over the leaderboard backend. Milestone 3 ships a
 * SupabaseLeaderboardProvider with an offline cache + pending queue; the mock
 * remains available for tests/development. Screens depend only on this shape.
 */
export interface ILeaderboardProvider {
  /**
   * Returns the top scores. The result reports whether the data came from the
   * live backend (`online: true`) or the local cache (`online: false`).
   */
  getTopScores(limit?: number): Promise<LeaderboardResult>

  /**
   * Submits a score. Implementations decide whether it beats the device's
   * existing best and fall back to the offline queue when unreachable. Never
   * rejects for connectivity reasons.
   */
  submitScore(submission: ScoreSubmission): Promise<void>
}
