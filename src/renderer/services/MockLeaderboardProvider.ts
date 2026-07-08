import type { LeaderboardEntry, LeaderboardResult, ScoreSubmission } from '@shared/types'
import type { ILeaderboardProvider } from './ILeaderboardProvider'
import { isBetterResult, sortTop, validateSubmission } from './leaderboardLogic'

const STORAGE_KEY = 'kvl-arcade.scores'

/** Seed data so the leaderboard is not empty in offline/dev scenarios. */
const SEED_ENTRIES: LeaderboardEntry[] = [
  { id: 'seed-1', playerName: 'Alex', score: 1200, level: 3 },
  { id: 'seed-2', playerName: 'Sam', score: 950, level: 2 },
  { id: 'seed-3', playerName: 'Robin', score: 640, level: 2 }
]

/**
 * Local, dependency-free leaderboard used for development and as a test double.
 * Keeps one best entry per player name to mirror the "one best score" rule.
 */
export class MockLeaderboardProvider implements ILeaderboardProvider {
  private entries: LeaderboardEntry[]

  constructor() {
    this.entries = this.load()
  }

  async getTopScores(limit = 10): Promise<LeaderboardResult> {
    return { entries: sortTop(this.entries, limit), online: true }
  }

  async submitScore(submission: ScoreSubmission): Promise<void> {
    const clean = validateSubmission(submission)
    if (!clean) return

    const existing = this.entries.find((e) => e.playerName === clean.playerName) ?? null
    if (!isBetterResult(clean, existing)) return

    if (existing) {
      existing.score = clean.score
      existing.level = clean.level
    } else {
      this.entries.push({ ...clean, id: `local-${Date.now()}` })
    }
    this.save()
  }

  private load(): LeaderboardEntry[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) return JSON.parse(raw) as LeaderboardEntry[]
    } catch {
      // Ignore malformed storage and fall back to seed data.
    }
    return [...SEED_ENTRIES]
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.entries))
    } catch {
      // Non-fatal: leaderboard simply won't persist this session.
    }
  }
}
