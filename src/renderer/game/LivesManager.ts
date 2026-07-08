/**
 * Tracks remaining player lives. Pure logic, unit testable.
 */
export class LivesManager {
  private remaining: number

  constructor(startLives: number) {
    this.remaining = startLives
  }

  get lives(): number {
    return this.remaining
  }

  get isGameOver(): boolean {
    return this.remaining <= 0
  }

  /** Removes one life (never below zero) and returns the new count. */
  loseLife(): number {
    if (this.remaining > 0) this.remaining--
    return this.remaining
  }

  /** Resets to the given number of lives. */
  reset(startLives: number): void {
    this.remaining = startLives
  }
}
