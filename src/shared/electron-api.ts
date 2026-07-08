import type { ScoreSubmission } from './types'

// Shared contract for the main <-> renderer bridge. Imported by the preload
// script (implementation), the main process (channel names) and the renderer
// (window typing), so the three stay in sync from one source of truth.

/** Read-only application metadata returned by the main process. */
export interface AppInfo {
  name: string
  version: string
  platform: string
}

/**
 * A score awaiting upload while the backend is unreachable. Persisted in
 * Electron userData (never localStorage / never the renderer filesystem).
 */
export type PendingScore = ScoreSubmission

/** The API surface exposed on `window.electronAPI` via contextBridge. */
export interface ElectronAPI {
  getAppInfo(): Promise<AppInfo>
  /** Requests an explicit application quit from the main process. */
  quit(): void
  /** Stable per-device UUID, generated once and stored in userData. */
  getDeviceId(): Promise<string>
  /** Reads the queued offline scores from userData. */
  getPendingScores(): Promise<PendingScore[]>
  /** Persists the queued offline scores to userData. */
  setPendingScores(scores: PendingScore[]): Promise<void>
}

/** IPC channel names, referenced by both preload and main. */
export const IPC_CHANNELS = {
  getInfo: 'app:getInfo',
  quit: 'app:quit',
  getDeviceId: 'device:getId',
  getPendingScores: 'leaderboard:getPending',
  setPendingScores: 'leaderboard:setPending'
} as const
