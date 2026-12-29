import { describe, expect, it } from 'vitest'
import { addAlbum, albumsFor, normalizeAlbumUrl, removeAlbum, addAscent, makeAscent, addPeak, ascentsFor, countFor, emptyData, lastClimbed, lastLogged, parseData, removeAscent, removePeak, setAscentNote, sortByLastClimbed, updatePeak } from './model'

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

  it('finds the last logged ascent for −1 and the latest climb date', () => {
    let d = addPeak(emptyData(), 'Rysy')
    const id = d.peaks[0].id
    expect(lastLogged(d, id)).toBeUndefined()
    expect(lastClimbed(d, id)).toBeUndefined()
    const recent = makeAscent(id, new Date('2026-08-01T12:00:00Z'))
    const backfilled = makeAscent(id, new Date('2020-07-01T12:00:00Z'))
    d = addAscent(addAscent(d, recent), backfilled)
    expect(lastLogged(d, id)).toEqual(backfilled)
    expect(lastClimbed(d, id)).toBe(recent.date)
    d = removeAscent(d, backfilled.id)
    expect(lastLogged(d, id)).toEqual(recent)
  })

  it('sorts by last climb date, with never-climbed peaks last by name', () => {
    let d = emptyData()
    for (const name of ['Żar', 'Łysica', 'Rysy', 'Giewont', 'Śnieżka']) d = addPeak(d, name)
    const id = (name: string) => d.peaks.find((p) => p.name === name)!.id
    d = addAscent(d, makeAscent(id('Rysy'), new Date('2026-08-01T12:00:00Z')))
    d = addAscent(d, makeAscent(id('Giewont'), new Date('2025-08-01T12:00:00Z')))
    d = addAscent(d, makeAscent(id('Śnieżka'), new Date('2026-09-01T12:00:00Z')))
    // Logged last but climbed long ago: the climb date decides, not the order of logging.
    d = addAscent(d, makeAscent(id('Rysy'), new Date('2020-07-01T12:00:00Z')))
    const before = d.peaks.map((p) => p.name)
    expect(sortByLastClimbed(d, 'pl').map((p) => p.name)).toEqual(['Śnieżka', 'Rysy', 'Giewont', 'Łysica', 'Żar'])
    expect(d.peaks.map((p) => p.name)).toEqual(before)
  })

  it('normalizes album links and rejects non-links', () => {
    expect(normalizeAlbumUrl('  photos.app.goo.gl/abc123 ')).toBe('https://photos.app.goo.gl/abc123')
    expect(normalizeAlbumUrl('https://photos.google.com/share/XYZ?key=1')).toBe('https://photos.google.com/share/XYZ?key=1')
    expect(normalizeAlbumUrl('javascript:alert(1)')).toBeUndefined()
    expect(normalizeAlbumUrl('hello')).toBeUndefined()
    expect(normalizeAlbumUrl('')).toBeUndefined()
  })

  it('links several albums to a peak, optionally to a visit, newest visit first', () => {
    let d = addPeak(emptyData(), 'Babia Góra')
    const peakId = d.peaks[0].id
    const winter = makeAscent(peakId, new Date('2025-01-10T12:00:00Z'))
    const summer = makeAscent(peakId, new Date('2025-07-10T12:00:00Z'))
    d = addAscent(addAscent(d, winter), summer)
    d = addAlbum(d, peakId, 'photos.app.goo.gl/w', ' Winter ', winter.id)
    d = addAlbum(d, peakId, 'https://photos.app.goo.gl/old')
    d = addAlbum(d, peakId, 'https://photos.app.goo.gl/s', '', summer.id)
    d = addAlbum(d, peakId, 'https://photos.app.goo.gl/s') // duplicate ignored
    d = addAlbum(d, peakId, 'not a link') // invalid ignored
    expect(d.peaks[0].albums).toHaveLength(3)
    const list = albumsFor(d, d.peaks[0])
    expect(list.map((x) => x.album.url)).toEqual([
      'https://photos.app.goo.gl/s',
      'https://photos.app.goo.gl/w',
      'https://photos.app.goo.gl/old',
    ])
    expect(list[1].album.title).toBe('Winter')
    expect(list[0].date).toBe(summer.date)
    // A removed visit leaves the album in place, just without a date.
    d = removeAscent(d, summer.id)
    expect(albumsFor(d, d.peaks[0]).find((x) => x.album.url.endsWith('/s'))?.date).toBeUndefined()
    for (const a of d.peaks[0].albums!) d = removeAlbum(d, peakId, a.id)
    expect(d.peaks[0].albums).toBeUndefined()
  })

  it('keeps valid albums when parsing stored data and drops bad ones', () => {
    const raw = {
      version: 1,
      peaks: [{ id: 'p', name: 'Rysy', albums: [{ id: 'a', url: 'https://photos.app.goo.gl/x', title: 'Lato' }, { id: 'b', url: 'javascript:x' }, 5] }],
      ascents: [],
    }
    expect(parseData(raw)?.peaks[0].albums).toEqual([{ id: 'a', url: 'https://photos.app.goo.gl/x', title: 'Lato' }])
  })

  it('sets, trims and clears a visit note', () => {
    let d = addPeak(emptyData(), 'Tarnica')
    const visit = makeAscent(d.peaks[0].id)
    d = addAscent(d, visit)
    d = setAscentNote(d, visit.id, '  With Ola,\nstrong wind ')
    expect(d.ascents[0].note).toBe('With Ola,\nstrong wind')
    expect(parseData(JSON.parse(JSON.stringify(d)))).toEqual(d)
    d = setAscentNote(d, visit.id, '  ')
    expect(d.ascents).toEqual([visit])
  })

  it('reads data saved before notes existed, and ignores a malformed note', () => {
    const old = {
      version: 1,
      peaks: [{ id: 'p', name: 'Rysy', createdAt: '2025-01-01T00:00:00.000Z' }],
      ascents: [{ id: 'a', peakId: 'p', date: '2025-01-01T12:00:00.000Z' }],
    }
    expect(parseData(old)).toEqual(old)
    expect(parseData({ ...old, ascents: [{ ...old.ascents[0], note: 42 }] })).toEqual(old)
  })
})
