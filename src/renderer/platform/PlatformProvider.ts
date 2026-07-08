import type { ScoreSubmission } from '@shared/types'

/** Application metadata (name/version/platform) surfaced to the UI. */
export interface PlatformAppInfo {
  name: string
  version: string
  platform: string
}

/**
 * Abstraction over host-specific capabilities so the shared renderer/game code
 * runs unchanged under Electron and in a plain browser/PWA.
 *
 *  - Electron  → backed by the preload `window.electronAPI` (userData files).
 *  - Web/PWA   → backed by localStorage + build-time constants (no Node APIs).
 */
export interface PlatformProvider {
  readonly kind: 'electron' | 'web'

  getAppInfo(): Promise<PlatformAppInfo>

  /** Stable per-install device id (leaderboard upsert key). */
  getDeviceId(): Promise<string>

  /** Offline queue of scores awaiting upload. */
  getPendingScores(): Promise<ScoreSubmission[]>
  setPendingScores(scores: ScoreSubmission[]): Promise<void>

  /** Whether an in-app "Quit" action makes sense (true on Electron only). */
  canQuit(): boolean
  quit(): void
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Shared helper: validates a canonical UUID string. */
export function isValidUuid(value: string | null | undefined): value is string {
  return typeof value === 'string' && UUID_RE.test(value)
}
