import { describe, expect, it, vi } from 'vitest'
import { PowerMode } from '../src/renderer/game/PowerMode'

describe('PowerMode', () => {
  it('is inactive by default', () => {
    const power = new PowerMode()
    expect(power.active).toBe(false)
  })

  it('stays active until the duration elapses', () => {
    const power = new PowerMode()
    power.start(8)
    expect(power.active).toBe(true)
    power.update(3)
    expect(power.active).toBe(true)
    expect(power.remaining).toBeCloseTo(5)
  })

  it('fires onExpire exactly once when time runs out', () => {
    const power = new PowerMode()
    const onExpire = vi.fn()
    power.onExpire = onExpire
    power.start(8)
    power.update(5)
    expect(onExpire).not.toHaveBeenCalled()
    power.update(5) // total 10 > 8
    expect(onExpire).toHaveBeenCalledTimes(1)
    expect(power.active).toBe(false)
    power.update(1) // no further calls once inactive
    expect(onExpire).toHaveBeenCalledTimes(1)
  })

  it('reset ends power mode without firing onExpire', () => {
    const power = new PowerMode()
    const onExpire = vi.fn()
    power.onExpire = onExpire
    power.start(8)
    power.reset()
    expect(power.active).toBe(false)
    expect(onExpire).not.toHaveBeenCalled()
  })
})
