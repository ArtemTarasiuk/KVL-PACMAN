import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { LeaderboardEntry, LeaderboardResult, ScoreSubmission } from '@shared/types'
import type { ILeaderboardProvider } from './ILeaderboardProvider'
import {
  isBetterResult,
  mergePending,
  pickLeaderboard,
  sortTop,
  validateSubmission
} from './leaderboardLogic'
import { SCORES_TABLE, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './supabaseConfig'
import type { PlatformProvider } from '../platform/PlatformProvider'

/** Shape of a row in public.scores as read/written by this client. */
interface ScoreRow {
  device_id: string
  player_name: string
  score: number
  level: number
  updated_at?: string
}

/**
 * Supabase-backed leaderboard with offline resilience:
 *   - fetches the top scores, caching the last good result;
 *   - upserts one best score per device (keyed by device_id);
 *   - queues submissions in Electron userData when offline and syncs them on
 *     the next successful call.
 *
 * Never rejects for connectivity reasons — callers get cached data / silent
 * queueing instead.
 */
export class SupabaseLeaderboardProvider implements ILeaderboardProvider {
  private readonly client: SupabaseClient
  private cache: LeaderboardEntry[] = []
  private deviceIdPromise: Promise<string> | null = null

  // Device id + offline queue come from the platform (Electron userData or
  // browser localStorage), so this provider is host-agnostic.
  constructor(private readonly platform: PlatformProvider) {
    this.client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      // No auth/session and no realtime — this is an anonymous read/upsert client.
      auth: { persistSession: false, autoRefreshToken: false }
    })
  }

  async getTopScores(limit = 10): Promise<LeaderboardResult> {
    let live: LeaderboardEntry[] | null = null
    try {
      live = await this.fetchTop(limit)
      this.cache = live
      // Opportunistically drain any queued offline scores.
      void this.flushPending()
    } catch {
      live = null // fall back to cache below
    }
    return pickLeaderboard(live, this.cache)
  }

  async submitScore(submission: ScoreSubmission): Promise<void> {
    const clean = validateSubmission(submission)
    if (!clean) return // reject invalid input before any network call

    try {
      const deviceId = await this.getDeviceId()
      await this.upsertBest(deviceId, clean)
      await this.flushPending()
    } catch {
      // Offline / error: keep the best result locally for later sync.
      await this.enqueuePending(clean)
    }
  }

  // ---- Supabase operations -------------------------------------------

  private async fetchTop(limit: number): Promise<LeaderboardEntry[]> {
    const { data, error } = await this.client
      .from(SCORES_TABLE)
      .select('device_id, player_name, score, level, updated_at')
      .order('score', { ascending: false })
      .order('level', { ascending: false })
      .order('updated_at', { ascending: true })
      .limit(limit)

    if (error) throw error
    const rows = (data ?? []) as ScoreRow[]
    return sortTop(rows.map(rowToEntry), limit)
  }

  /** Upserts only if the candidate beats the device's stored best. */
  private async upsertBest(deviceId: string, sub: ScoreSubmission): Promise<void> {
    const { data, error } = await this.client
      .from(SCORES_TABLE)
      .select('score, level')
      .eq('device_id', deviceId)
      .maybeSingle()

    if (error) throw error
    const existing = data ? { score: data.score as number, level: data.level as number } : null
    if (!isBetterResult(sub, existing)) return

    const row: ScoreRow = {
      device_id: deviceId,
      player_name: sub.playerName, // always refresh the name on a better result
      score: sub.score,
      level: sub.level,
      updated_at: new Date().toISOString()
    }
    const { error: upsertError } = await this.client
      .from(SCORES_TABLE)
      .upsert(row, { onConflict: 'device_id' })

    if (upsertError) throw upsertError
  }

  // ---- Offline queue (Electron userData or browser localStorage) -----

  private async enqueuePending(sub: ScoreSubmission): Promise<void> {
    try {
      const queue = await this.platform.getPendingScores()
      await this.platform.setPendingScores(mergePending(queue, sub))
    } catch {
      // Nothing else we can do if even local persistence fails.
    }
  }

  private async flushPending(): Promise<void> {
    let queue: ScoreSubmission[]
    try {
      queue = await this.platform.getPendingScores()
    } catch {
      return
    }
    if (queue.length === 0) return

    // The queue is collapsed to a single best entry, but reduce defensively.
    let best: ScoreSubmission | null = null
    for (const item of queue) {
      const clean = validateSubmission(item)
      if (clean && isBetterResult(clean, best)) best = clean
    }
    if (!best) {
      await this.platform.setPendingScores([])
      return
    }

    // If this throws (still offline), the queue is left intact for next time.
    const deviceId = await this.getDeviceId()
    await this.upsertBest(deviceId, best)
    await this.platform.setPendingScores([])
  }

  // ---- Device id (from the platform) ---------------------------------

  private getDeviceId(): Promise<string> {
    if (!this.deviceIdPromise) {
      this.deviceIdPromise = this.platform.getDeviceId()
    }
    return this.deviceIdPromise
  }
}

function rowToEntry(row: ScoreRow): LeaderboardEntry {
  return {
    id: row.device_id,
    playerName: row.player_name,
    score: row.score,
    level: row.level,
    createdAt: row.updated_at
  }
}
