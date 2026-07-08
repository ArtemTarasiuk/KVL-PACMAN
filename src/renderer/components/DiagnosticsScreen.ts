import type { AppContext, IScreen } from '../App'
import { queryRequired } from '../dom'
import { LeaderboardDiagnostics, type DiagnosticStep } from '../services/LeaderboardDiagnostics'
import { isDiagnosticsEnabled } from '../services/diagnosticsFlag'

/**
 * Developer-only live verification of the Supabase leaderboard. Reachable only
 * when diagnostics are enabled (see `isDiagnosticsEnabled`).
 */
export class DiagnosticsScreen implements IScreen {
  private disposed = false
  private readonly diagnostics = new LeaderboardDiagnostics()

  mount(root: HTMLElement, ctx: AppContext): void {
    const el = document.createElement('div')
    el.className = 'screen'

    if (!isDiagnosticsEnabled()) {
      // Defensive: should be unreachable in production.
      el.innerHTML = `
        <div class="brand"><h1 class="brand-title brand-title--sm">Diagnostics disabled</h1></div>
        <button class="btn btn-ghost" data-action="back">Back to Menu</button>
      `
      el.querySelector('[data-action="back"]')?.addEventListener('click', () => ctx.navigate('menu'))
      root.appendChild(el)
      return
    }

    el.innerHTML = `
      <div class="brand">
        <h1 class="brand-title brand-title--sm">Leaderboard Diagnostics</h1>
        <p class="brand-subtitle">Developer only · live Supabase</p>
      </div>
      <div class="diag-actions">
        <button class="btn btn-primary" data-action="run">Run full sequence</button>
        <button class="btn" data-action="fetch">Fetch top scores</button>
        <button class="btn btn-ghost" data-action="back">Back to Menu</button>
      </div>
      <div class="diag-output" id="diag-output">
        <p class="board-note">Runs against the real project using the publishable key.</p>
      </div>
    `

    const output = queryRequired<HTMLElement>(el, '#diag-output')

    el.querySelector('[data-action="run"]')?.addEventListener('click', () => {
      ctx.audio.play('click')
      void this.runSequence(output)
    })
    el.querySelector('[data-action="fetch"]')?.addEventListener('click', () => {
      ctx.audio.play('click')
      void this.fetchTop(output)
    })
    el.querySelector('[data-action="back"]')?.addEventListener('click', () => {
      ctx.audio.play('click')
      ctx.navigate('menu')
    })

    root.appendChild(el)
  }

  unmount(): void {
    this.disposed = true
  }

  private async runSequence(output: HTMLElement): Promise<void> {
    this.setBusy(output, 'Running full sequence…')
    let steps: DiagnosticStep[]
    try {
      steps = await this.diagnostics.runFullSequence()
    } catch (e) {
      this.setError(output, e)
      return
    }
    if (this.disposed) return

    output.replaceChildren()
    for (const step of steps) {
      output.appendChild(this.stepRow(step))
    }
    const allOk = steps.every((s) => s.ok)
    output.appendChild(this.summaryRow(allOk))
  }

  private async fetchTop(output: HTMLElement): Promise<void> {
    this.setBusy(output, 'Fetching top scores…')
    try {
      const top = await this.diagnostics.fetchTop(10)
      if (this.disposed) return
      output.replaceChildren()
      output.appendChild(
        this.stepRow({ label: 'Fetch top scores (SELECT)', ok: true, detail: `${top.length} row(s)` })
      )
      top.forEach((entry, i) => {
        output.appendChild(
          this.line(`${i + 1}. ${entry.playerName} — ${entry.score} (L${entry.level})`)
        )
      })
    } catch (e) {
      this.setError(output, e)
    }
  }

  private setBusy(output: HTMLElement, message: string): void {
    output.replaceChildren(this.line(message))
  }

  private setError(output: HTMLElement, e: unknown): void {
    if (this.disposed) return
    const message = e instanceof Error ? e.message : String(e)
    output.replaceChildren(this.stepRow({ label: 'Error', ok: false, detail: message }))
  }

  private stepRow(step: DiagnosticStep): HTMLElement {
    const row = document.createElement('div')
    row.className = `diag-step ${step.ok ? 'diag-step--ok' : 'diag-step--fail'}`
    const icon = document.createElement('span')
    icon.className = 'diag-icon'
    icon.textContent = step.ok ? '✓' : '✗'
    const text = document.createElement('span')
    text.textContent = `${step.label} — ${step.detail}`
    row.append(icon, text)
    return row
  }

  private summaryRow(allOk: boolean): HTMLElement {
    const row = document.createElement('div')
    row.className = `diag-summary ${allOk ? 'diag-step--ok' : 'diag-step--fail'}`
    row.textContent = allOk ? 'All checks passed ✓' : 'Some checks failed ✗'
    return row
  }

  private line(text: string): HTMLElement {
    const p = document.createElement('div')
    p.className = 'diag-line'
    p.textContent = text
    return p
  }
}
