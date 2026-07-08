import type { ScreenName } from '@shared/types'
import type { ILeaderboardProvider } from './services/ILeaderboardProvider'
import { SupabaseLeaderboardProvider } from './services/SupabaseLeaderboardProvider'
import { AudioManager } from './services/AudioManager'
import { Settings } from './services/Settings'
import { createPlatform, type PlatformProvider } from './platform'
import { MainMenu } from './components/MainMenu'
import { NameEntry } from './components/NameEntry'
import { GameScreen } from './components/GameScreen'
import { LeaderboardScreen } from './components/LeaderboardScreen'
import { SettingsScreen } from './components/SettingsScreen'
import { DiagnosticsScreen } from './components/DiagnosticsScreen'

/**
 * Context object passed to every screen. Keeps shared app state (player name,
 * last score) and services (leaderboard) in one place, decoupled from screens.
 */
export interface AppContext {
  navigate(screen: ScreenName): void
  getPlayerName(): string
  setPlayerName(name: string): void
  readonly leaderboard: ILeaderboardProvider
  readonly audio: AudioManager
  readonly settings: Settings
  readonly platform: PlatformProvider
  /** Score achieved in the most recent game session. */
  lastScore: number
}

/** Minimal lifecycle contract implemented by each screen. */
export interface IScreen {
  mount(root: HTMLElement, ctx: AppContext): void
  unmount(): void
}

/**
 * Simple single-page screen router. Owns the root element and swaps the
 * currently mounted screen. No framework — plain DOM for a small footprint.
 */
export class App {
  private current: IScreen | null = null
  private playerName = ''
  private lastScoreValue = 0
  private readonly platform: PlatformProvider = createPlatform()
  private readonly leaderboard: ILeaderboardProvider = new SupabaseLeaderboardProvider(this.platform)
  private readonly audio = new AudioManager()
  private readonly settings = new Settings(this.audio)
  private readonly context: AppContext

  constructor(private readonly root: HTMLElement) {
    // Build the context once; getters/setters keep it in sync with App state.
    const self = this
    this.context = {
      navigate: (screen) => self.navigate(screen),
      getPlayerName: () => self.playerName,
      setPlayerName: (name) => {
        self.playerName = name
      },
      leaderboard: this.leaderboard,
      audio: this.audio,
      settings: this.settings,
      platform: this.platform,
      get lastScore() {
        return self.lastScoreValue
      },
      set lastScore(value: number) {
        self.lastScoreValue = value
      }
    }
  }

  start(): void {
    this.navigate('menu')
  }

  navigate(screen: ScreenName): void {
    this.current?.unmount()
    this.root.replaceChildren()
    this.current = App.createScreen(screen)
    this.current.mount(this.root, this.context)
  }

  private static createScreen(screen: ScreenName): IScreen {
    switch (screen) {
      case 'menu':
        return new MainMenu()
      case 'name-entry':
        return new NameEntry()
      case 'game':
        return new GameScreen()
      case 'leaderboard':
        return new LeaderboardScreen()
      case 'settings':
        return new SettingsScreen()
      case 'diagnostics':
        return new DiagnosticsScreen()
    }
  }
}
