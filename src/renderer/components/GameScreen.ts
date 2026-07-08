import type { AppContext, IScreen } from '../App'
import type { LeaderboardEntry } from '@shared/types'
import { GameEngine } from '../game/GameEngine'
import { queryRequired } from '../dom'
import type { PlatformProvider } from '../platform/PlatformProvider'

/** Hosts the canvas, HUD, pause menu and game-over overlay for a play session. */
export class GameScreen implements IScreen {
  private engine: GameEngine | null = null
  private onKeyDown: ((e: KeyboardEvent) => void) | null = null
  private lastScore = 0
  private lastLevel = 1
  private submitRun = 0
  private platform: PlatformProvider | null = null

  mount(root: HTMLElement, ctx: AppContext): void {
    const playerName = ctx.getPlayerName() || 'Spieler'
    this.platform = ctx.platform

    const el = document.createElement('div')
    el.className = 'screen game-screen'
    el.innerHTML = `
      <header class="game-hud">
        <div class="hud-item">Spieler <span class="hud-value" id="hud-name"></span></div>
        <div class="hud-item hud-score-item">
          Punkte <span class="hud-value" id="hud-score">0</span>
          <span class="hud-delta hidden" id="hud-score-delta"></span>
        </div>
        <div class="hud-item">Level <span class="hud-value" id="hud-level">1</span></div>
        <div class="hud-item hud-lives-item">
          Leben <span class="hud-value" id="hud-lives">3</span>
          <span class="hud-lives-dots" id="hud-lives-dots" aria-hidden="true"></span>
        </div>
        <div class="hud-power" id="hud-power" aria-live="polite">
          <span class="hud-power-label">Power-Modus</span>
          <span class="hud-power-meter"><span id="hud-power-fill"></span></span>
          <span class="hud-power-time" id="hud-power-time">Bereit</span>
        </div>
        <span class="hud-hint">ESC zum Pausieren</span>
      </header>
      <div class="canvas-wrap">
        <canvas id="game-canvas"></canvas>

        <div class="game-overlay hidden" id="pause-overlay">
          <div class="overlay-panel">
            <h2>Pausiert</h2>
            <button class="btn btn-primary" data-action="resume">Fortsetzen</button>
            <button class="btn" data-action="restart-level">Level neu starten</button>
            <button class="btn btn-ghost" data-action="quit">Zurück zum Menü</button>
          </div>
        </div>

        <div class="game-overlay hidden" id="gameover-overlay">
          <div class="overlay-panel overlay-panel--gameover">
            <h2>Game Over</h2>
            <p class="overlay-score" id="final-score">0</p>
            <p class="overlay-status" id="submission-status">Punkte werden übermittelt…</p>
            <section class="leaderboard-preview hidden" id="gameover-preview" aria-label="Bestenlisten-Vorschau">
              <h3>Bestenlisten-Vorschau</h3>
              <div class="preview-list" id="gameover-preview-list"></div>
            </section>
            <button class="btn btn-primary" data-action="play-again">Nochmal spielen</button>
            <button class="btn" data-action="leaderboard">Bestenliste</button>
            <button class="btn btn-ghost" data-action="menu">Hauptmenü</button>
          </div>
        </div>
      </div>
      <p class="game-hint">Steuerung mit Pfeiltasten oder WASD · Power-Orbs verwandeln Probleme in Punkte</p>
    `

    const canvas = queryRequired<HTMLCanvasElement>(el, '#game-canvas')
    const pauseOverlay = queryRequired<HTMLElement>(el, '#pause-overlay')
    const gameOverOverlay = queryRequired<HTMLElement>(el, '#gameover-overlay')
    const scoreValue = queryRequired<HTMLElement>(el, '#hud-score')
    const scoreDelta = queryRequired<HTMLElement>(el, '#hud-score-delta')
    const levelValue = queryRequired<HTMLElement>(el, '#hud-level')
    const livesValue = queryRequired<HTMLElement>(el, '#hud-lives')
    const livesDots = queryRequired<HTMLElement>(el, '#hud-lives-dots')
    const powerHud = queryRequired<HTMLElement>(el, '#hud-power')
    const powerFill = queryRequired<HTMLElement>(el, '#hud-power-fill')
    const powerTime = queryRequired<HTMLElement>(el, '#hud-power-time')
    const finalScore = queryRequired<HTMLElement>(el, '#final-score')
    const submissionStatus = queryRequired<HTMLElement>(el, '#submission-status')
    const gameOverPreview = queryRequired<HTMLElement>(el, '#gameover-preview')
    const gameOverPreviewList = queryRequired<HTMLElement>(el, '#gameover-preview-list')
    queryRequired<HTMLElement>(el, '#hud-name').textContent = playerName

    const engine = new GameEngine(canvas, ctx.audio, {
      onScoreChange: (score) => {
        const gained = score - this.lastScore
        this.lastScore = score
        scoreValue.textContent = String(score)
        if (gained > 0) this.animateScoreGain(scoreValue, scoreDelta, gained)
        ctx.lastScore = score
      },
      onLevelChange: (level) => {
        this.lastLevel = level
        levelValue.textContent = String(level)
      },
      onLivesChange: (lives) => {
        livesValue.textContent = String(lives)
        this.renderLives(livesDots, lives)
      },
      onPowerChange: (active, remaining, total) => {
        this.renderPowerHud(powerHud, powerFill, powerTime, active, remaining, total)
      },
      onPhaseChange: (phase) => {
        if (phase === 'game-over') {
          const run = ++this.submitRun
          finalScore.textContent = String(this.lastScore)
          submissionStatus.textContent = 'Punkte werden übermittelt…'
          submissionStatus.className = 'overlay-status'
          gameOverPreview.classList.add('hidden')
          gameOverPreviewList.replaceChildren()
          gameOverOverlay.classList.remove('hidden')
          // Submit the final score, then refresh the cached leaderboard.
          void this.submitFinalScore(
            ctx,
            playerName,
            submissionStatus,
            gameOverPreview,
            gameOverPreviewList,
            run
          )
        }
      }
    })
    this.engine = engine

    // ---- Pause handling (ESC) ----
    const showPause = (): void => {
      engine.pause()
      ctx.audio.play('click')
      pauseOverlay.classList.remove('hidden')
    }
    const hidePause = (): void => {
      pauseOverlay.classList.add('hidden')
      engine.resume()
    }

    this.onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // Ignore pause while the game-over overlay is up.
      if (!gameOverOverlay.classList.contains('hidden')) return
      if (engine.isPaused) hidePause()
      else showPause()
    }
    window.addEventListener('keydown', this.onKeyDown)

    // ---- Overlay buttons ----
    el.querySelector('[data-action="resume"]')?.addEventListener('click', () => {
      ctx.audio.play('click')
      hidePause()
    })
    el.querySelector('[data-action="restart-level"]')?.addEventListener('click', () => {
      ctx.audio.play('click')
      pauseOverlay.classList.add('hidden')
      engine.restartLevel()
    })
    el.querySelector('[data-action="quit"]')?.addEventListener('click', () => {
      ctx.audio.play('click')
      ctx.navigate('menu')
    })
    el.querySelector('[data-action="play-again"]')?.addEventListener('click', () => {
      ctx.audio.play('click')
      this.submitRun++
      gameOverOverlay.classList.add('hidden')
      engine.restartGame()
    })
    el.querySelector('[data-action="leaderboard"]')?.addEventListener('click', () => {
      ctx.audio.play('click')
      ctx.navigate('leaderboard')
    })
    el.querySelector('[data-action="menu"]')?.addEventListener('click', () => {
      ctx.audio.play('click')
      ctx.navigate('menu')
    })

    root.appendChild(el)
    engine.start()
  }

  /** Briefly highlights the score value and shows the gained points nearby. */
  private animateScoreGain(scoreValue: HTMLElement, scoreDelta: HTMLElement, gained: number): void {
    scoreValue.classList.remove('hud-value--bump')
    void scoreValue.offsetWidth
    scoreValue.classList.add('hud-value--bump')

    scoreDelta.textContent = `+${gained}`
    scoreDelta.classList.remove('hidden', 'hud-delta--show')
    void scoreDelta.offsetWidth
    scoreDelta.classList.add('hud-delta--show')
    scoreDelta.addEventListener(
      'animationend',
      () => {
        scoreDelta.classList.add('hidden')
        scoreDelta.classList.remove('hud-delta--show')
      },
      { once: true }
    )
  }

  private renderLives(target: HTMLElement, lives: number): void {
    const dots: HTMLElement[] = []
    for (let i = 0; i < lives; i++) {
      const dot = document.createElement('span')
      dot.className = 'hud-life-dot'
      dots.push(dot)
    }
    target.replaceChildren(...dots)
  }

  private renderPowerHud(
    powerHud: HTMLElement,
    powerFill: HTMLElement,
    powerTime: HTMLElement,
    active: boolean,
    remaining: number,
    total: number
  ): void {
    const pct = total > 0 ? Math.max(0, Math.min(1, remaining / total)) : 0
    powerFill.style.width = `${Math.round(pct * 100)}%`
    powerTime.textContent = active ? `${remaining.toFixed(1)}s` : 'Bereit'
    powerHud.classList.toggle('hud-power--active', active)
    powerHud.classList.toggle('hud-power--ending', active && remaining < 2)
  }

  /**
   * Submits the final score, infers the visible online/offline state from the
   * existing provider result plus the existing pending queue, then renders a
   * compact preview. The leaderboard provider remains unchanged.
   */
  private async submitFinalScore(
    ctx: AppContext,
    playerName: string,
    status: HTMLElement,
    preview: HTMLElement,
    previewList: HTMLElement,
    run: number
  ): Promise<void> {
    try {
      await ctx.leaderboard.submitScore({
        playerName,
        score: this.lastScore,
        level: this.lastLevel
      })
      if (run !== this.submitRun) return

      const result = await ctx.leaderboard.getTopScores(5)
      const [pending, deviceId] = await Promise.all([
        this.safePendingCount(),
        this.safeDeviceId()
      ])
      if (run !== this.submitRun) return

      const queuedOffline = !result.online || pending > 0
      status.textContent = queuedOffline
        ? 'Offline gespeichert. Wird synchronisiert, sobald die Bestenliste erreichbar ist.'
        : 'Online übermittelt.'
      status.classList.toggle('overlay-status--offline', queuedOffline)

      this.renderLeaderboardPreview(preview, previewList, result.entries, deviceId, playerName)
    } catch {
      if (run !== this.submitRun) return
      status.textContent =
        'Offline gespeichert. Wird synchronisiert, sobald die Bestenliste erreichbar ist.'
      status.classList.add('overlay-status--offline')
    }
  }

  private renderLeaderboardPreview(
    preview: HTMLElement,
    previewList: HTMLElement,
    entries: LeaderboardEntry[],
    deviceId: string | null,
    playerName: string
  ): void {
    previewList.replaceChildren()
    if (entries.length === 0) {
      preview.classList.add('hidden')
      return
    }

    for (const [index, entry] of entries.entries()) {
      const row = document.createElement('div')
      row.className = 'preview-row'
      const isCurrent = (deviceId && entry.id === deviceId) || entry.playerName === playerName
      row.classList.toggle('preview-row--current', Boolean(isCurrent))

      const rank = document.createElement('span')
      rank.textContent = `#${index + 1}`

      const name = document.createElement('span')
      name.textContent = entry.playerName

      const score = document.createElement('span')
      score.textContent = String(entry.score)

      row.append(rank, name, score)
      previewList.appendChild(row)
    }
    preview.classList.remove('hidden')
  }

  private async safePendingCount(): Promise<number> {
    try {
      const pending = (await this.platform?.getPendingScores()) ?? []
      return pending.length
    } catch {
      return 1
    }
  }

  private async safeDeviceId(): Promise<string | null> {
    try {
      return (await this.platform?.getDeviceId()) ?? null
    } catch {
      return null
    }
  }

  unmount(): void {
    this.submitRun++
    if (this.onKeyDown) {
      window.removeEventListener('keydown', this.onKeyDown)
      this.onKeyDown = null
    }
    this.engine?.stop()
    this.engine = null
  }
}
