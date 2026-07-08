import type { ScoreSubmission } from '@shared/types'
import type { PlatformAppInfo, PlatformProvider } from './PlatformProvider'

/**
 * Electron-backed platform. A thin wrapper over the preload `window.electronAPI`
 * bridge — it contains no Electron/Node imports, so it is inert (never used) in
 * the web bundle. Instantiated only when `window.electronAPI` is present.
 */
export class ElectronPlatform implements PlatformProvider {
  readonly kind = 'electron' as const

  getAppInfo(): Promise<PlatformAppInfo> {
    return window.electronAPI.getAppInfo()
  }

  getDeviceId(): Promise<string> {
    return window.electronAPI.getDeviceId()
  }

  getPendingScores(): Promise<ScoreSubmission[]> {
    return window.electronAPI.getPendingScores()
  }

  setPendingScores(scores: ScoreSubmission[]): Promise<void> {
    return window.electronAPI.setPendingScores(scores)
  }

  canQuit(): boolean {
    return true
  }

  quit(): void {
    window.electronAPI.quit()
  }
}
