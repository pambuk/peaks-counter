import { describe, expect, it } from 'vitest'
import type { AppData } from './model'
import { timeline } from './timeline'

const createdAt = '2024-01-01T00:00:00.000Z'
const noon = (day: string) => new Date(`${day}T12:00:00`).toISOString()

const data = (ascents: [peakId: string, date: string][]): AppData => ({
  version: 1,
  peaks: [
    { id: 'rysy', name: 'Rysy', elevation: 2499, createdAt },
    { id: 'babia', name: 'Babia Góra', createdAt },
  ],
  ascents: ascents.map(([peakId, date], i) => ({ id: `a${i}`, peakId, date })),
})

describe('timeline', () => {
  it('is empty without climbs', () => {
    expect(timeline(data([]))).toEqual([])
  })

  it('groups climbs by year, newest first, whatever order they were logged in', () => {
    const years = timeline(
      data([
        ['rysy', noon('2025-08-01')],
        ['babia', noon('2026-03-01')],
        ['babia', noon('2025-09-01')],
        ['rysy', noon('2026-10-12')],
      ]),
    )
    expect(years.map((y) => [y.year, y.climbs.map((c) => c.ascent.id)])).toEqual([
      [2026, ['a3', 'a1']],
      [2025, ['a2', 'a0']],
    ])
  })

  it('counts climbs, different peaks and new peaks per year', () => {
    const years = timeline(
      data([
        ['rysy', noon('2025-08-01')],
        ['rysy', noon('2026-01-01')],
        ['rysy', noon('2026-02-01')],
        ['babia', noon('2026-03-01')],
      ]),
    )
    expect(years.map((y) => [y.year, y.climbs.length, y.peaks, y.newPeaks])).toEqual([
      [2026, 3, 2, 1],
      [2025, 1, 1, 1],
    ])
  })

  it('moves the first-time mark when an earlier climb is logged later', () => {
    const years = timeline(data([['rysy', noon('2026-05-01')], ['rysy', noon('2024-05-01')]]))
    expect(years.flatMap((y) => y.climbs.map((c) => [c.ascent.id, c.first]))).toEqual([
      ['a0', false],
      ['a1', true],
    ])
  })

  it('marks one climb as first when two share a timestamp', () => {
    const [year] = timeline(data([['rysy', noon('2026-05-01')], ['rysy', noon('2026-05-01')]]))
    expect(year.climbs.map((c) => [c.ascent.id, c.first])).toEqual([
      ['a1', false],
      ['a0', true],
    ])
  })

  it('uses the local calendar year around New Year', () => {
    const years = timeline(
      data([
        ['rysy', new Date(2025, 11, 31, 23, 30).toISOString()],
        ['rysy', new Date(2026, 0, 1, 0, 30).toISOString()],
      ]),
    )
    expect(years.map((y) => y.year)).toEqual([2026, 2025])
  })

  it('skips climbs with an unreadable date', () => {
    expect(timeline(data([['rysy', 'someday']]))).toEqual([])
  })
})
