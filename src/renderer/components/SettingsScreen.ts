import type { AppContext, IScreen } from '../App'
import { queryRequired } from '../dom'

/** Settings screen: master volume, mute and fullscreen. */
export class SettingsScreen implements IScreen {
  private disposed = false

  mount(root: HTMLElement, ctx: AppContext): void {
    const el = document.createElement('div')
    el.className = 'screen settings-screen'
    el.innerHTML = `
      <div class="brand">
        <h1 class="brand-title brand-title--sm">Einstellungen</h1>
        <p class="brand-subtitle">Audio &amp; Anzeige</p>
      </div>
      <div class="form-card settings-panel">
        <div class="setting-line">
          <label class="field-label" for="volume">Gesamtlautstärke</label>
          <input id="volume" class="range-input" type="range" min="0" max="100" step="1" />
        </div>
        <label class="toggle-row setting-line">
          <input id="mute" type="checkbox" />
          <span>Alle Töne stummschalten</span>
        </label>
        <label class="toggle-row setting-line">
          <input id="fullscreen" type="checkbox" />
          <span>Vollbild</span>
        </label>
        <button class="btn btn-ghost" data-action="back">Zurück zum Menü</button>
        <p class="settings-version" id="app-version">&nbsp;</p>
      </div>
    `

    const volume = queryRequired<HTMLInputElement>(el, '#volume')
    const mute = queryRequired<HTMLInputElement>(el, '#mute')
    const fullscreen = queryRequired<HTMLInputElement>(el, '#fullscreen')

    // Initialize from persisted settings.
    volume.value = String(Math.round(ctx.settings.masterVolume * 100))
    mute.checked = ctx.settings.muted
    fullscreen.checked = ctx.settings.fullscreen

    volume.addEventListener('input', () => {
      ctx.settings.setVolume(Number(volume.value) / 100)
    })
    volume.addEventListener('change', () => ctx.audio.play('click'))

    mute.addEventListener('change', () => {
      ctx.settings.setMuted(mute.checked)
      if (!mute.checked) ctx.audio.play('click')
    })

    fullscreen.addEventListener('change', () => {
      ctx.audio.play('click')
      void ctx.settings.setFullscreen(fullscreen.checked).then((ok) => {
        // Revert the checkbox if the Fullscreen API rejected the request.
        if (!ok) fullscreen.checked = ctx.settings.fullscreen
      })
    })

    el.querySelector('[data-action="back"]')?.addEventListener('click', () => {
      ctx.audio.play('click')
      ctx.navigate('menu')
    })

    root.appendChild(el)

    // Show the app version (Electron: via main; Web: build-time constant).
    const versionEl = queryRequired<HTMLElement>(el, '#app-version')
    void ctx.platform
      .getAppInfo()
      .then((info) => {
        if (!this.disposed) versionEl.textContent = `Version ${info.version}`
      })
      .catch(() => {
        /* non-fatal: leave the version line blank */
      })
  }

  unmount(): void {
    // Stop the async version fetch from touching a removed node.
    this.disposed = true
  }
}
