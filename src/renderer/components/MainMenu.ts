import type { AppContext, IScreen } from '../App'
import logoUrl from '../assets/logo.png'
import { isDiagnosticsEnabled } from '../services/diagnosticsFlag'

/** Landing screen: branding plus primary navigation. */
export class MainMenu implements IScreen {
  mount(root: HTMLElement, ctx: AppContext): void {
    // Developer-only entry; omitted entirely from a normal production build.
    const diagnosticsButton = isDiagnosticsEnabled()
      ? '<button class="btn btn-ghost" data-action="diagnostics">Diagnostics (dev)</button>'
      : ''

    // Quit only makes sense on Electron; hidden in the browser/PWA build.
    const quitButton = ctx.platform.canQuit()
      ? '<button class="btn btn-ghost" data-action="quit">Quit</button>'
      : ''

    const el = document.createElement('div')
    el.className = 'screen menu-screen'
    el.innerHTML = `
      <div class="menu-ambient" aria-hidden="true"></div>
      <div class="menu-skyline" aria-hidden="true">
        <span></span><span></span><span></span><span></span><span></span><span></span>
      </div>
      <div class="brand menu-brand">
        <img class="brand-logo" src="${logoUrl}" alt="KVL Arcade logo" />
        <h1 class="brand-title">KVL Arcade</h1>
        <p class="brand-subtitle">Internal Company Challenge</p>
      </div>
      <nav class="menu-actions" aria-label="Main menu">
        <button class="btn btn-primary" data-action="start">Start Challenge</button>
        <button class="btn" data-action="leaderboard">Leaderboard</button>
        <button class="btn" data-action="settings">Settings</button>
        ${diagnosticsButton}
        ${quitButton}
      </nav>
      <footer class="app-footer">KVL Projektmanagement Berlin GmbH</footer>
    `

    const go = (screen: 'name-entry' | 'leaderboard' | 'settings' | 'diagnostics') => {
      ctx.audio.play('click')
      ctx.navigate(screen)
    }

    el.querySelector('[data-action="start"]')?.addEventListener('click', () => go('name-entry'))
    el.querySelector('[data-action="leaderboard"]')?.addEventListener('click', () =>
      go('leaderboard')
    )
    el.querySelector('[data-action="settings"]')?.addEventListener('click', () => go('settings'))
    el.querySelector('[data-action="diagnostics"]')?.addEventListener('click', () =>
      go('diagnostics')
    )
    el.querySelector('[data-action="quit"]')?.addEventListener('click', () => {
      ctx.audio.play('click')
      // Electron: quits via the main process. (Button absent on the web.)
      ctx.platform.quit()
    })

    root.appendChild(el)
  }

  unmount(): void {
    // No listeners outside the removed DOM subtree; nothing to clean up.
  }
}
