import type { ScoreSubmission } from '@shared/types'
import { isValidUuid, type PlatformAppInfo, type PlatformProvider } from './PlatformProvider'

const DEVICE_KEY = 'kvl-arcade.device-id'
const PENDING_KEY = 'kvl-arcade.pending-scores'

/** Injected at build time by Vite (`define`). */
declare const __APP_VERSION__: string

/**
 * Browser/PWA platform. Uses localStorage for the device id and the offline
 * score queue, and a build-time constant for the version. No Node/Electron
 * APIs — safe for a static web bundle.
 */
export class WebPlatform implements PlatformProvider {
  readonly kind = 'web' as const

  async getAppInfo(): Promise<PlatformAppInfo> {
    return { name: 'KVL Group Arcade', version: __APP_VERSION__, platform: 'web' }
  }

  async getDeviceId(): Promise<string> {
    let id: string | null = null
    try {
      id = localStorage.getItem(DEVICE_KEY)
    } catch {
      // localStorage may be unavailable (private mode): fall through to a fresh id.
    }
    if (!isValidUuid(id)) {
      id = generateUuid()
      try {
        localStorage.setItem(DEVICE_KEY, id)
      } catch {
        // Non-persistent this session, but still usable.
      }
    }
    return id
  }

  async getPendingScores(): Promise<ScoreSubmission[]> {
    try {
      const raw = localStorage.getItem(PENDING_KEY)
      if (raw) return JSON.parse(raw) as ScoreSubmission[]
    } catch {
      // Ignore malformed / unavailable storage.
    }
    return []
  }

  async setPendingScores(scores: ScoreSubmission[]): Promise<void> {
    try {
      localStorage.setItem(PENDING_KEY, JSON.stringify(scores))
    } catch {
      // Non-fatal: queue simply won't persist this session.
    }
  }

  canQuit(): boolean {
    return false // browsers can't close the tab reliably; the button is hidden
  }

  quit(): void {
    // No-op on the web (the Quit button is hidden when canQuit() is false).
  }
}

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  // RFC-4122 v4 fallback for older browsers.
  return '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => {
    const n = Number(c)
    return (n ^ (getRandomByte() & (15 >> (n / 4)))).toString(16)
  })
}

function getRandomByte(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    return crypto.getRandomValues(new Uint8Array(1))[0]
  }
  return Math.floor(Math.random() * 256)
}
