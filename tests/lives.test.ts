import { describe, expect, it } from 'vitest'
import { LivesManager } from '../src/renderer/game/LivesManager'

describe('LivesManager', () => {
  it('starts with the given number of lives', () => {
    const lives = new LivesManager(3)
    expect(lives.lives).toBe(3)
    expect(lives.isGameOver).toBe(false)
  })

  it('decrements on loseLife and reports game over at zero', () => {
    const lives = new LivesManager(3)
    expect(lives.loseLife()).toBe(2)
    expect(lives.loseLife()).toBe(1)
    expect(lives.loseLife()).toBe(0)
    expect(lives.isGameOver).toBe(true)
  })

  it('never drops below zero', () => {
    const lives = new LivesManager(1)
    lives.loseLife()
    expect(lives.loseLife()).toBe(0)
    expect(lives.lives).toBe(0)
  })

  it('reset restores lives', () => {
    const lives = new LivesManager(3)
    lives.loseLife()
    lives.reset(3)
    expect(lives.lives).toBe(3)
    expect(lives.isGameOver).toBe(false)
  })
})
