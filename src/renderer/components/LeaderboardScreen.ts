import type { AppContext, IScreen } from '../App'
import type { LeaderboardEntry } from '@shared/types'
import { queryRequired } from '../dom'

/**
 * Placeholder leaderboard. Reads from the current ILeaderboardProvider (the
 * mock for now). Real Supabase-backed data arrives in a later milestone.
 */
export class LeaderboardScreen implements IScreen {
  // Set on unmount so an in-flight async fetch can't touch a detached DOM.
  private disposed = false

  mount(root: HTMLElement, ctx: AppContext): void {
    const el = document.createElement('div')
    el.className = 'screen leaderboard-screen'
    el.innerHTML = `
      <div class="brand">
        <h1 class="brand-title brand-title--sm">Leaderboard</h1>
        <p class="brand-subtitle">Top 10 Company Runs</p>
      </div>
      <section class="board-shell" aria-label="Leaderboard">
        <div class="board-toolbar">
          <span class="state-pill" id="board-state">Connecting</span>
          <span class="board-caption">Live where available · cache when offline</span>
        </div>
        <div class="board" id="board">
          <div class="board-row board-head">
            <span>#</span><span>Player</span><span>Level</span><span>Score</span>
          </div>
          <div class="board-row board-row--message"><span>Loading…</span></div>
        </div>
      </section>
      <p class="board-note" id="board-status">Connecting to the online leaderboard…</p>
      <button class="btn btn-ghost" data-action="back">Back to Menu</button>
    `

    el.querySelector('[data-action="back"]')?.addEventListener('click', () => ctx.navigate('menu'))
    root.appendChild(el)

    const board = queryRequired<HTMLElement>(el, '#board')
    const status = queryRequired<HTMLElement>(el, '#board-status')
    const state = queryRequired<HTMLElement>(el, '#board-state')
    void this.renderScores(board, status, state, ctx)
  }

  unmount(): void {
    // Stop any in-flight async update from mutating the removed DOM.
    this.disposed = true
  }

  private async renderScores(
    board: HTMLElement,
    status: HTMLElement,
    state: HTMLElement,
    ctx: AppContext
  ): Promise<void> {
    const [result, deviceId] = await Promise.all([
      ctx.leaderboard.getTopScores(10),
      this.safeDeviceId(ctx)
    ])
    if (this.disposed) return // screen was left before the fetch resolved

    // Remove any placeholder/loading rows below the header.
    while (board.children.length > 1) board.removeChild(board.lastChild as ChildNode)

    if (result.entries.length === 0) {
      board.appendChild(
        this.textRow(
          result.online ? 'No scores yet — be the first!' : 'Offline — no cached scores yet.'
        )
      )
    } else {
      const currentName = ctx.getPlayerName()
      result.entries.forEach((entry, index) => {
        board.appendChild(this.scoreRow(index + 1, entry, deviceId, currentName))
      })
    }

    status.textContent = result.online
      ? 'Live scores from the online leaderboard.'
      : 'Offline — showing the last known scores.'
    status.classList.toggle('board-note--offline', !result.online)
    state.textContent = result.online ? 'Online' : 'Offline cache'
    state.classList.toggle('state-pill--offline', !result.online)
  }

  private scoreRow(
    rank: number,
    entry: LeaderboardEntry,
    deviceId: string | null,
    currentName: string
  ): HTMLElement {
    const row = document.createElement('div')
    row.className = 'board-row'
    const isCurrent = (deviceId !== null && entry.id === deviceId) || entry.playerName === currentName
    row.classList.toggle('board-row--current', isCurrent)
    row.classList.toggle('board-row--podium', rank <= 3)

    const rankEl = document.createElement('span')
    rankEl.className = 'board-rank'
    rankEl.textContent = String(rank)

    const nameEl = document.createElement('span')
    nameEl.className = 'board-name'
    nameEl.textContent = entry.playerName // textContent avoids HTML injection

    const levelEl = document.createElement('span')
    levelEl.textContent = String(entry.level)

    const scoreEl = document.createElement('span')
    scoreEl.className = 'board-score'
    scoreEl.textContent = String(entry.score)

    row.append(rankEl, nameEl, levelEl, scoreEl)
    return row
  }

  private textRow(text: string): HTMLElement {
    const row = document.createElement('div')
    row.className = 'board-row board-row--message'
    const span = document.createElement('span')
    span.textContent = text
    row.appendChild(span)
    return row
  }

  private async safeDeviceId(ctx: AppContext): Promise<string | null> {
    try {
      return await ctx.platform.getDeviceId()
    } catch {
      return null
    }
  }
}
