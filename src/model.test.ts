import { describe, expect, it } from 'vitest'
import { addAscent, makeAscent, addPeak, ascentsFor, countFor, emptyData, parseData, removeAscent, removePeak, updatePeak } from './model'

describe('model', () => {
  it('adds peaks, trimming names and ignoring blanks', () => {
    let d = addPeak(emptyData(), '  Rysy ', 2499)
    d = addPeak(d, '   ')
    expect(d.peaks).toHaveLength(1)
    expect(d.peaks[0]).toMatchObject({ name: 'Rysy', elevation: 2499 })
  })

  it('derives counts from ascents and undoes a mis-tap', () => {
    let d = addPeak(emptyData(), 'Śnieżka')
    const id = d.peaks[0].id
    d = addAscent(d, makeAscent(id))
    const second = makeAscent(id)
    d = addAscent(d, second)
    expect(countFor(d, id)).toBe(2)
    d = removeAscent(d, second.id)
    expect(countFor(d, id)).toBe(1)
  })

  it('lists ascents newest first', () => {
    let d = addPeak(emptyData(), 'Giewont')
    const id = d.peaks[0].id
    d = addAscent(d, makeAscent(id, new Date('2024-06-01')))
    d = addAscent(d, makeAscent(id, new Date('2025-08-10')))
    expect(ascentsFor(d, id).map((a) => a.date.slice(0, 4))).toEqual(['2025', '2024'])
  })

  it('removing a peak removes its ascents', () => {
    let d = addPeak(emptyData(), 'A')
    d = addPeak(d, 'B')
    const [a, b] = d.peaks
    d = addAscent(d, makeAscent(a.id))
    d = addAscent(d, makeAscent(b.id))
    d = removePeak(d, a.id)
    expect(d.peaks.map((p) => p.name)).toEqual(['B'])
    expect(d.ascents).toHaveLength(1)
  })

  it('updates name and clears elevation', () => {
    let d = addPeak(emptyData(), 'Old', 1000)
    d = updatePeak(d, d.peaks[0].id, 'New', undefined)
    expect(d.peaks[0].name).toBe('New')
    expect(d.peaks[0].elevation).toBeUndefined()
  })

  it('parses valid data and rejects junk', () => {
    let d = addPeak(emptyData(), 'X', 100)
    d = addAscent(d, makeAscent(d.peaks[0].id))
    expect(parseData(JSON.parse(JSON.stringify(d)))).toEqual(d)
    expect(parseData({ version: 2 })).toBeNull()
    expect(parseData('nope')).toBeNull()
  })
})
