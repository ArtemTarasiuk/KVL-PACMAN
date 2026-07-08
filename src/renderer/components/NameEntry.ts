import type { AppContext, IScreen } from '../App'
import { queryRequired } from '../dom'

const MAX_NAME_LENGTH = 20

/** Prompts the player for a display name before starting a game. */
export class NameEntry implements IScreen {
  mount(root: HTMLElement, ctx: AppContext): void {
    const el = document.createElement('div')
    el.className = 'screen'
    el.innerHTML = `
      <div class="brand">
        <h1 class="brand-title brand-title--sm">Wer spielt?</h1>
        <p class="brand-subtitle">Gib deinen Namen ein</p>
      </div>
      <form class="form-card" novalidate>
        <label class="field-label" for="name-input">Spielername</label>
        <input
          id="name-input"
          class="text-input"
          type="text"
          maxlength="${MAX_NAME_LENGTH}"
          autocomplete="off"
          placeholder="z. B. A. Tarasiuk"
        />
        <p class="form-error" id="name-error"></p>
        <div class="row">
          <button type="button" class="btn btn-ghost" data-action="back">Zurück</button>
          <button type="submit" class="btn btn-primary">Spielen</button>
        </div>
      </form>
    `

    const form = queryRequired<HTMLFormElement>(el, 'form')
    const input = queryRequired<HTMLInputElement>(el, '#name-input')
    const error = queryRequired<HTMLElement>(el, '#name-error')

    // Prefill with any previously entered name.
    input.value = ctx.getPlayerName()

    form.addEventListener('submit', (e) => {
      e.preventDefault()
      const name = input.value.trim()
      if (name.length === 0) {
        error.textContent = 'Bitte gib einen Namen ein, um fortzufahren.'
        input.focus()
        return
      }
      ctx.setPlayerName(name)
      ctx.navigate('game')
    })

    el.querySelector('[data-action="back"]')?.addEventListener('click', () => ctx.navigate('menu'))

    root.appendChild(el)
    input.focus()
  }

  unmount(): void {
    // Listeners live on the removed subtree; nothing to detach.
  }
}
