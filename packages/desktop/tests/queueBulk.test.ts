import { describe, expect, it } from 'vitest'

import type { Job } from '@tiktok-uploader/core'
import { HARD_LIMIT, appendHashtags, shiftInvalidSchedules } from '../src/renderer/src/utils'

function job(id: string, schedule: string | null): Job {
  return {
    id,
    videoPath: `/videos/${id}.mp4`,
    description: id,
    schedule,
    visibility: 'everyone',
    draft: false,
    aiLabel: false,
    comment: true,
    duet: true,
    stitch: true,
    status: 'pending'
  }
}

// Local wall-clock so the 5-minute grid assertions hold in any timezone.
const NOW = new Date(2026, 0, 1, 10, 3, 0, 0)
const MAX_DAYS = 10

describe('shiftInvalidSchedules', () => {
  it('moves a past slot to now + 30m rounded up to the grid', () => {
    const [row] = shiftInvalidSchedules([job('a', new Date(2026, 0, 1, 9, 0).toISOString())], '12h', MAX_DAYS, NOW)
    expect(new Date(row.schedule!)).toEqual(new Date(2026, 0, 1, 10, 35))
  })

  it('keeps every repaired slot on a 5-minute mark', () => {
    const rows = shiftInvalidSchedules(
      [job('a', new Date(2026, 0, 1, 9, 0).toISOString()), job('b', null)],
      '7m',
      MAX_DAYS,
      NOW
    )
    for (const row of rows) {
      if (row.schedule) expect(new Date(row.schedule).getMinutes() % 5).toBe(0)
    }
  })

  it('spaces repaired slots by the every interval', () => {
    const rows = shiftInvalidSchedules(
      [job('a', new Date(2026, 0, 1, 9, 0).toISOString()), job('b', new Date(2026, 0, 1, 9, 30).toISOString())],
      '12h',
      MAX_DAYS,
      NOW
    )
    expect(new Date(rows[0].schedule!).getTime()).toBe(new Date(2026, 0, 1, 10, 35).getTime())
    expect(new Date(rows[1].schedule!).getTime()).toBe(new Date(2026, 0, 1, 22, 35).getTime())
  })

  it('leaves valid rows untouched and ignores unscheduled rows', () => {
    const valid = job('valid', new Date(2026, 0, 1, 12, 0).toISOString())
    const unscheduled = job('none', null)
    const rows = shiftInvalidSchedules([valid, unscheduled], '12h', MAX_DAYS, NOW)
    expect(rows[0]).toBe(valid)
    expect(rows[1]).toBe(unscheduled)
  })

  it('falls back to 12h when the interval is unusable', () => {
    const rows = shiftInvalidSchedules(
      [job('a', new Date(2026, 0, 1, 9, 0).toISOString()), job('b', new Date(2026, 0, 1, 9, 30).toISOString())],
      'nonsense',
      MAX_DAYS,
      NOW
    )
    const spacing = new Date(rows[1].schedule!).getTime() - new Date(rows[0].schedule!).getTime()
    expect(spacing).toBe(12 * 60 * 60 * 1000)
  })
})

describe('appendHashtags', () => {
  it('appends normalized hashtags once, space separated', () => {
    expect(appendHashtags('launch day', 'fyp #brand')).toBe('launch day #fyp #brand')
  })

  it('skips tags already in the caption', () => {
    expect(appendHashtags('launch #fyp', '#FYP #brand')).toBe('launch #fyp #brand')
  })

  it('does not add a leading space to an empty caption', () => {
    expect(appendHashtags('', '#fyp')).toBe('#fyp')
  })

  it('caps the caption at 2200 characters', () => {
    const caption = 'x'.repeat(HARD_LIMIT - 2)
    expect(appendHashtags(caption, '#fyp')).toHaveLength(HARD_LIMIT)
  })
})
