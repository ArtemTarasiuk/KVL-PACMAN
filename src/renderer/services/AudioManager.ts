export type SoundName = 'dot' | 'power' | 'eat' | 'lifeLost' | 'gameOver' | 'click'

/**
 * Generates all game sounds procedurally with the Web Audio API — no external
 * audio files. The AudioContext is created lazily on the first sound (which
 * happens after a user gesture, e.g. a menu click), satisfying autoplay rules.
 */
export class AudioManager {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private muted = false
  private volume = 0.6

  setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value))
    this.applyGain()
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    this.applyGain()
  }

  get isMuted(): boolean {
    return this.muted
  }

  play(name: SoundName): void {
    const ctx = this.ensureContext()
    if (!ctx) return
    switch (name) {
      case 'dot':
        // Soft low-volume tap: dots are collected constantly, so this sound
        // must confirm pickup without becoming sharp or tiring over a full run.
        this.tone(360, 0, 0.025, 'sine', 0.035)
        break
      case 'power':
        this.arpeggio([330, 440, 550, 660], 0.08, 'triangle', 0.2)
        break
      case 'eat':
        this.tone(880, 0, 0.05, 'sine', 0.22)
        this.tone(1320, 0.05, 0.06, 'sine', 0.18)
        break
      case 'lifeLost':
        this.arpeggio([440, 330, 220], 0.12, 'sawtooth', 0.2)
        break
      case 'gameOver':
        this.arpeggio([392, 349, 294, 196], 0.22, 'sawtooth', 0.22)
        break
      case 'click':
        this.tone(300, 0, 0.03, 'square', 0.1)
        break
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return null
      this.ctx = new Ctor()
      this.master = this.ctx.createGain()
      this.master.connect(this.ctx.destination)
      this.applyGain()
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    return this.ctx
  }

  private applyGain(): void {
    if (this.master) this.master.gain.value = this.muted ? 0 : this.volume
  }

  /** Single tone with a quick attack/decay envelope. */
  private tone(
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType,
    peak: number
  ): void {
    const ctx = this.ctx
    const master = this.master
    if (!ctx || !master) return
    const t0 = ctx.currentTime + startOffset
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.value = freq
    osc.connect(gain)
    gain.connect(master)
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration)
    osc.start(t0)
    osc.stop(t0 + duration + 0.02)
  }

  /** Plays a sequence of tones back to back. */
  private arpeggio(freqs: number[], step: number, type: OscillatorType, peak: number): void {
    freqs.forEach((freq, i) => this.tone(freq, i * step, step * 0.9, type, peak))
  }
}
