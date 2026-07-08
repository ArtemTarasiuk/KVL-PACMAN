/**
 * Countdown timer for Power Mode. Pure logic (no rendering) so it is unit
 * testable. Fires `onExpire` once when the timer reaches zero.
 */
export class PowerMode {
  private remainingSec = 0

  /** Invoked once when Power Mode ends naturally. */
  onExpire?: () => void

  get active(): boolean {
    return this.remainingSec > 0
  }

  /** Seconds left in the current power cycle. */
  get remaining(): number {
    return this.remainingSec
  }

  /** (Re)starts Power Mode for the given duration in seconds. */
  start(seconds: number): void {
    this.remainingSec = seconds
  }

  /** Advances the timer by `dt` seconds. */
  update(dt: number): void {
    if (this.remainingSec <= 0) return
    this.remainingSec -= dt
    if (this.remainingSec <= 0) {
      this.remainingSec = 0
      this.onExpire?.()
    }
  }

  /** Immediately ends Power Mode without firing `onExpire`. */
  reset(): void {
    this.remainingSec = 0
  }
}
