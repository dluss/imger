import { describe, expect, it } from 'vitest'
import { formatTimecode, formatTimelineTime, parseTimecode } from './timecode'

describe('timecode utilities', () => {
  it('round-trips millisecond timecodes', () => {
    expect(parseTimecode('01:02:03.456')).toBeCloseTo(3723.456)
    expect(formatTimecode(3723.456)).toBe('01:02:03.456')
  })

  it('rejects malformed and out-of-range values', () => {
    expect(parseTimecode('00:61:00.000')).toBeNull()
    expect(parseTimecode('1:02:03')).toBeNull()
  })

  it('formats compact timeline labels', () => {
    expect(formatTimelineTime(83.9)).toBe('1:23')
    expect(formatTimelineTime(3723)).toBe('1:02:03')
  })
})
