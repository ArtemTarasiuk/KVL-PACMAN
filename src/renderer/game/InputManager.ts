import { Direction } from '@shared/types'

/**
 * Keyboard input for movement. Supports Arrow keys and WASD. Tracks held keys
 * in press order so releasing one falls back to the previously held direction.
 */
export class InputManager {
  private readonly keyMap: Record<string, Direction> = {
    ArrowUp: Direction.Up,
    ArrowDown: Direction.Down,
    ArrowLeft: Direction.Left,
    ArrowRight: Direction.Right,
    KeyW: Direction.Up,
    KeyS: Direction.Down,
    KeyA: Direction.Left,
    KeyD: Direction.Right
  }

  // Directions currently held down; last element = most recently pressed.
  private held: Direction[] = []

  attach(): void {
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
  }

  detach(): void {
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    this.held = []
  }

  /** The most recently pressed direction still held, or null. */
  getDirection(): Direction | null {
    return this.held.length > 0 ? this.held[this.held.length - 1] : null
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const dir = this.keyMap[e.code]
    if (dir === undefined) return
    e.preventDefault()
    if (!this.held.includes(dir)) this.held.push(dir)
  }

  private onKeyUp = (e: KeyboardEvent): void => {
    const dir = this.keyMap[e.code]
    if (dir === undefined) return
    this.held = this.held.filter((d) => d !== dir)
  }
}
