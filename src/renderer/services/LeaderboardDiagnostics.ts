import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { LeaderboardEntry } from '@shared/types'
import { isBetterResult } from './leaderboardLogic'
import { SCORES_TABLE, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './supabaseConfig'

// A dedicated, clearly-labelled row so diagnostics never touch a real player's
// score. Using a stable id means at most ONE diagnostic row ever exists, and
// the sequence parks it at score 0 at the end so it stays out of the top list.
const DIAGNOSTIC_DEVICE_ID = 'diagnostic-device'
const DIAGNOSTIC_NAME = 'DIAGNOSTIC'

export interface DiagnosticStep {
  label: string
  ok: boolean
  detail: string
}

interface StoredResult {
  score: number
  level: number
}

/**
 * Developer-only live verification against the real Supabase project. Talks to
 * the table directly (with the publishable key) so raw errors are visible, and
 * reuses the app's `isBetterResult` rule for the best-score checks.
 */
export class LeaderboardDiagnostics {
  private readonly client: SupabaseClient

  constructor() {
    this.client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false }
    })
  }

  /** SELECT: fetch the current top scores. */
  async fetchTop(limit = 10): Promise<LeaderboardEntry[]> {
    const { data, error } = await this.client
      .from(SCORES_TABLE)
      .select('device_id, player_name, score, level, updated_at')
      .order('score', { ascending: false })
      .order('level', { ascending: false })
      .limit(limit)

    if (error) throw new Error(describeError(error))
    return (data ?? []).map((r) => ({
      id: r.device_id as string,
      playerName: r.player_name as string,
      score: r.score as number,
      level: r.level as number,
      createdAt: r.updated_at as string
    }))
  }

  /**
   * Runs the full verification sequence and returns a per-step report. Steps
   * are independent so a failure still yields useful output for the rest.
   */
  async runFullSequence(): Promise<DiagnosticStep[]> {
    const steps: DiagnosticStep[] = []
    const record = async (label: string, fn: () => Promise<string>): Promise<void> => {
      try {
        steps.push({ label, ok: true, detail: await fn() })
      } catch (e) {
        steps.push({ label, ok: false, detail: errorMessage(e) })
      }
    }

    // 1. SELECT
    await record('Fetch top scores (SELECT)', async () => {
      const top = await this.fetchTop(10)
      return `OK — ${top.length} row(s) returned`
    })

    // 2. Establish a known baseline (INSERT on first run, UPDATE afterwards).
    await record('Reset baseline via upsert → 100 / L1', async () => {
      await this.rawUpsert(100, 1)
      const own = await this.readOwn()
      if (own?.score === 100 && own.level === 1) return 'OK — stored 100 / L1'
      throw new Error(`unexpected stored value: ${JSON.stringify(own)}`)
    })

    // 3. Worse score must NOT overwrite the better one.
    await record('Worse score is rejected (score 50)', async () => {
      const applied = await this.bestScoreSubmit(50, 1)
      const own = await this.readOwn()
      if (!applied && own?.score === 100) return 'OK — kept 100, worse score ignored'
      throw new Error(`applied=${applied}, stored=${JSON.stringify(own)}`)
    })

    // 4. Higher score MUST update.
    await record('Better score updates (score 150)', async () => {
      const applied = await this.bestScoreSubmit(150, 1)
      const own = await this.readOwn()
      if (applied && own?.score === 150) return 'OK — updated to 150'
      throw new Error(`applied=${applied}, stored=${JSON.stringify(own)}`)
    })

    // 5. Equal score + higher level MUST update.
    await record('Equal score + higher level updates (150 / L2)', async () => {
      const applied = await this.bestScoreSubmit(150, 2)
      const own = await this.readOwn()
      if (applied && own?.level === 2) return 'OK — updated to level 2'
      throw new Error(`applied=${applied}, stored=${JSON.stringify(own)}`)
    })

    // 6. Park the diagnostic row at score 0 so it never pollutes the top list.
    await record('Park diagnostic row (score 0)', async () => {
      await this.rawUpsert(0, 1)
      return 'OK — parked at score 0'
    })

    return steps
  }

  // ---- Low-level helpers ---------------------------------------------

  private async readOwn(): Promise<StoredResult | null> {
    const { data, error } = await this.client
      .from(SCORES_TABLE)
      .select('score, level')
      .eq('device_id', DIAGNOSTIC_DEVICE_ID)
      .maybeSingle()

    if (error) throw new Error(describeError(error))
    return data ? { score: data.score as number, level: data.level as number } : null
  }

  /** Unconditional upsert (used to set up a known state). */
  private async rawUpsert(score: number, level: number): Promise<void> {
    const { error } = await this.client.from(SCORES_TABLE).upsert(
      {
        device_id: DIAGNOSTIC_DEVICE_ID,
        player_name: DIAGNOSTIC_NAME,
        score,
        level,
        updated_at: new Date().toISOString()
      },
      { onConflict: 'device_id' }
    )
    if (error) throw new Error(describeError(error))
  }

  /** Applies the app's best-score rule; returns whether an update happened. */
  private async bestScoreSubmit(score: number, level: number): Promise<boolean> {
    const existing = await this.readOwn()
    if (!isBetterResult({ score, level }, existing)) return false
    await this.rawUpsert(score, level)
    return true
  }
}

/** Formats a Supabase PostgREST error with code/hint when present. */
function describeError(error: { message: string; code?: string; hint?: string | null }): string {
  const parts = [error.message]
  if (error.code) parts.push(`(code ${error.code})`)
  if (error.hint) parts.push(`hint: ${error.hint}`)
  return parts.join(' ')
}

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}
