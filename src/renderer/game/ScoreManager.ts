/** Tracks the current game score and notifies listeners on change. */
export class ScoreManager {
  private current = 0

  /** Optional callback invoked whenever the score changes. */
  onChange?: (score: number) => void

  get value(): number {
    return this.current
  }

  add(points: number): void {
    this.current += points
    this.onChange?.(this.current)
  }

  reset(): void {
    this.current = 0
    this.onChange?.(this.current)
  }
}
