import type { AudioManager } from './AudioManager'

const STORAGE_KEY = 'kvl-arcade.settings'

interface SettingsState {
  masterVolume: number
  muted: boolean
  fullscreen: boolean
}

const DEFAULTS: SettingsState = {
  masterVolume: 0.6,
  muted: false,
  fullscreen: false
}

/**
 * Persisted user settings. Applies audio changes immediately to the shared
 * AudioManager and toggles fullscreen via the DOM Fullscreen API (which must be
 * called from a user gesture — the Settings screen does exactly that).
 */
export class Settings {
  private state: SettingsState

  constructor(private readonly audio: AudioManager) {
    this.state = this.load()
    this.applyAudio()
  }

  get masterVolume(): number {
    return this.state.masterVolume
  }

  get muted(): boolean {
    return this.state.muted
  }

  get fullscreen(): boolean {
    return this.state.fullscreen
  }

  setVolume(value: number): void {
    this.state.masterVolume = Math.max(0, Math.min(1, value))
    this.applyAudio()
    this.save()
  }

  setMuted(muted: boolean): void {
    this.state.muted = muted
    this.applyAudio()
    this.save()
  }

  /**
   * Toggles fullscreen. Persists the new state only if the Fullscreen API call
   * succeeds. Returns whether the change was applied.
   */
  async setFullscreen(enabled: boolean): Promise<boolean> {
    try {
      if (enabled) {
        await document.documentElement.requestFullscreen()
      } else if (document.fullscreenElement) {
        await document.exitFullscreen()
      }
    } catch {
      // Rejected (e.g. outside a user gesture): keep previous persisted state.
      return false
    }
    this.state.fullscreen = enabled
    this.save()
    return true
  }

  private applyAudio(): void {
    this.audio.setVolume(this.state.masterVolume)
    this.audio.setMuted(this.state.muted)
  }

  private load(): SettingsState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<SettingsState>) }
    } catch {
      // Ignore malformed storage.
    }
    return { ...DEFAULTS }
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state))
    } catch {
      // Non-fatal.
    }
  }
}
