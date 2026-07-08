import { describe, expect, it } from 'vitest'
import type { LeaderboardEntry } from '@shared/types'
import {
  isBetterResult,
  mergePending,
  pickLeaderboard,
  sortTop,
  validateSubmission
} from '../src/renderer/services/leaderboardLogic'

describe('isBetterResult', () => {
  it('treats any result as better than none', () => {
    expect(isBetterResult({ score: 0, level: 1 }, null)).toBe(true)
  })

  it('prefers a higher score', () => {
    expect(isBetterResult({ score: 200, level: 1 }, { score: 100, level: 9 })).toBe(true)
    expect(isBetterResult({ score: 100, level: 9 }, { score: 200, level: 1 })).toBe(false)
  })

  it('on an equal score, prefers a higher level', () => {
    expect(isBetterResult({ score: 100, level: 3 }, { score: 100, level: 2 })).toBe(true)
    expect(isBetterResult({ score: 100, level: 2 }, { score: 100, level: 2 })).toBe(false)
    expect(isBetterResult({ score: 100, level: 1 }, { score: 100, level: 2 })).toBe(false)
  })
})

describe('sortTop', () => {
  it('orders by score desc, then level desc, and limits', () => {
    const entries: LeaderboardEntry[] = [
      { playerName: 'A', score: 100, level: 1 },
      { playerName: 'B', score: 300, level: 1 },
      { playerName: 'C', score: 300, level: 2 },
      { playerName: 'D', score: 50, level: 5 }
    ]
    const top = sortTop(entries, 3)
    expect(top.map((e) => e.playerName)).toEqual(['C', 'B', 'A'])
    expect(top).toHaveLength(3)
  })

  it('does not mutate the input array', () => {
    const entries: LeaderboardEntry[] = [
      { playerName: 'A', score: 1, level: 1 },
      { playerName: 'B', score: 2, level: 1 }
    ]
    const copy = [...entries]
    sortTop(entries, 10)
    expect(entries).toEqual(copy)
  })
})

describe('validateSubmission', () => {
  it('trims and clamps the player name', () => {
    const out = validateSubmission({ playerName: '  Neo  ', score: 10, level: 1 })
    expect(out).toEqual({ playerName: 'Neo', score: 10, level: 1 })
  })

  it('rejects empty names and invalid numbers', () => {
    expect(validateSubmission({ playerName: '   ', score: 10, level: 1 })).toBeNull()
    expect(validateSubmission({ playerName: 'X', score: -1, level: 1 })).toBeNull()
    expect(validateSubmission({ playerName: 'X', score: 10, level: 0 })).toBeNull()
    expect(validateSubmission({ playerName: 'X', score: NaN, level: 1 })).toBeNull()
  })

  it('floors fractional score/level', () => {
    const out = validateSubmission({ playerName: 'X', score: 10.9, level: 2.7 })
    expect(out).toEqual({ playerName: 'X', score: 10, level: 2 })
  })
})

describe('mergePending', () => {
  it('collapses the queue to the single best result', () => {
    let queue = mergePending([], { playerName: 'A', score: 100, level: 1 })
    queue = mergePending(queue, { playerName: 'A', score: 90, level: 5 })
    queue = mergePending(queue, { playerName: 'B', score: 250, level: 1 })
    expect(queue).toEqual([{ playerName: 'B', score: 250, level: 1 }])
  })

  it('keeps the higher level on an equal score', () => {
    let queue = mergePending([], { playerName: 'A', score: 100, level: 2 })
    queue = mergePending(queue, { playerName: 'A', score: 100, level: 4 })
    expect(queue).toEqual([{ playerName: 'A', score: 100, level: 4 }])
  })
})

describe('pickLeaderboard', () => {
  const cache: LeaderboardEntry[] = [{ playerName: 'cached', score: 10, level: 1 }]
  const live: LeaderboardEntry[] = [{ playerName: 'live', score: 20, level: 1 }]

  it('uses live data when available and marks it online', () => {
    expect(pickLeaderboard(live, cache)).toEqual({ entries: live, online: true })
  })

  it('falls back to the cache and marks it offline', () => {
    expect(pickLeaderboard(null, cache)).toEqual({ entries: cache, online: false })
  })

  it('returns an empty offline result when there is no cache', () => {
    expect(pickLeaderboard(null, [])).toEqual({ entries: [], online: false })
  })
})
