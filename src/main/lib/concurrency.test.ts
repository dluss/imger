import { describe, expect, it } from 'vitest'
import { createLimiter, mapWithConcurrency } from './concurrency'

describe('mapWithConcurrency', () => {
  it('preserves result order and never exceeds the configured limit', async () => {
    let active = 0
    let peak = 0
    const results = await mapWithConcurrency([30, 5, 15, 1], 2, async (delay, index) => {
      active += 1
      peak = Math.max(peak, active)
      await new Promise((resolve) => setTimeout(resolve, delay))
      active -= 1
      return index
    })
    expect(results).toEqual([0, 1, 2, 3])
    expect(peak).toBe(2)
  })

  it('limits work shared by otherwise independent callers', async () => {
    const limit = createLimiter(2)
    let active = 0
    let peak = 0
    await Promise.all(Array.from({ length: 6 }, () => limit(async () => {
      active += 1
      peak = Math.max(peak, active)
      await new Promise((resolve) => setTimeout(resolve, 5))
      active -= 1
    })))
    expect(peak).toBe(2)
  })
})
