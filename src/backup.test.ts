import { describe, expect, it } from 'vitest'
import { backupFileName, mergeData, parseBackup, toBackupJson } from './backup'
import { type AppData, addAlbum, addAscent, addPeak, countFor, emptyData, makeAscent, setAscentNote } from './model'

const sample = (): AppData => {
  let d = addPeak(emptyData(), 'Rysy', 2499)
  d = addPeak(d, 'Giewont')
  const [rysy, giewont] = d.peaks
  d = addAscent(d, makeAscent(rysy.id, new Date('2024-07-01T12:00:00Z')))
  d = addAscent(d, makeAscent(rysy.id, new Date('2025-07-01T12:00:00Z')))
  d = addAscent(d, makeAscent(giewont.id, new Date('2025-08-01T12:00:00Z')))
  return d
}

describe('backup', () => {
  it('round-trips export and import', () => {
    const d = sample()
    const json = toBackupJson(d, new Date('2026-01-02T03:04:05Z'))
    expect(JSON.parse(json)).toMatchObject({ app: 'peaks-counter', exportedAt: '2026-01-02T03:04:05.000Z' })
    const r = parseBackup(json)
    expect(r).toEqual({ ok: true, data: d })
  })

  it('accepts raw app data without the header', () => {
    const r = parseBackup(JSON.stringify(sample()))
    expect(r.ok).toBe(true)
  })

  it('rejects broken or foreign files with an error code', () => {
    expect(parseBackup('not json')).toEqual({ ok: false, error: 'json' })
    expect(parseBackup('{"app":"other","version":1,"peaks":[],"ascents":[]}').ok).toBe(false)
    expect(parseBackup('{"version":1,"peaks":"nope","ascents":[]}').ok).toBe(false)
    expect(parseBackup('{"version":2,"peaks":[],"ascents":[]}')).toEqual({
      ok: false,
      error: 'newer',
    })
  })

  it('names the file by date', () => {
    expect(backupFileName(new Date(2026, 0, 5))).toBe('peaks-counter-2026-01-05.json')
  })
})

describe('mergeData', () => {
  it('is a no-op when importing the same data twice', () => {
    const d = sample()
    const { data, stats } = mergeData(d, d)
    expect(stats).toEqual({ peaksAdded: 0, ascentsAdded: 0, albumsAdded: 0, notesAdded: 0 })
    expect(data.ascents).toHaveLength(3)
  })

  it('adds new peaks and ascents into an empty device', () => {
    const { data, stats } = mergeData(emptyData(), sample())
    expect(stats).toEqual({ peaksAdded: 2, ascentsAdded: 3, albumsAdded: 0, notesAdded: 0 })
    expect(data.peaks).toHaveLength(2)
  })

  it('matches peaks by name across devices and remaps their ascents', () => {
    let local = addPeak(emptyData(), 'rysy')
    const localRysy = local.peaks[0]
    local = addAscent(local, makeAscent(localRysy.id, new Date('2023-06-01T12:00:00Z')))

    const { data, stats } = mergeData(local, sample())
    expect(stats).toEqual({ peaksAdded: 1, ascentsAdded: 3, albumsAdded: 0, notesAdded: 0 })
    expect(data.peaks.map((p) => p.name).sort()).toEqual(['Giewont', 'rysy'])
    expect(countFor(data, localRysy.id)).toBe(3)
    // Local name is kept, missing elevation is filled in from the backup.
    expect(data.peaks.find((p) => p.id === localRysy.id)).toMatchObject({ name: 'rysy', elevation: 2499 })
  })

  it('never drops local data', () => {
    const local = sample()
    const other = addPeak(emptyData(), 'Śnieżka')
    const { data } = mergeData(local, other)
    expect(data.peaks).toHaveLength(3)
    expect(data.ascents).toEqual(local.ascents)
  })
})

describe('album links in backups', () => {
  it('survive export and import', () => {
    let d = sample()
    d = addAlbum(d, d.peaks[0].id, 'https://photos.app.goo.gl/a', 'Lato', d.ascents[1].id)
    const r = parseBackup(toBackupJson(d))
    expect(r.ok && r.data.peaks[0].albums).toEqual(d.peaks[0].albums)
  })

  it('merge adds new albums by URL and re-points them at the matching local visit', () => {
    const local = sample()
    // Same hikes logged on another device: different ids, same peak names and dates.
    let other = emptyData()
    other = addPeak(other, 'rysy')
    const rysy = other.peaks[0].id
    const visit = makeAscent(rysy, new Date('2025-07-01T12:00:00Z'))
    other = addAscent(other, visit)
    other = addAlbum(other, rysy, 'https://photos.app.goo.gl/a', undefined, visit.id)
    other = addAlbum(other, rysy, 'https://photos.app.goo.gl/b')

    let { data, stats } = mergeData(local, other)
    expect(stats).toEqual({ peaksAdded: 0, ascentsAdded: 0, albumsAdded: 2, notesAdded: 0 })
    const albums = data.peaks[0].albums!
    expect(albums.map((a) => a.url)).toEqual(['https://photos.app.goo.gl/a', 'https://photos.app.goo.gl/b'])
    const localVisit = local.ascents.find((a) => a.date === visit.date)!
    expect(albums[0].ascentId).toBe(localVisit.id)
    expect(albums[1].ascentId).toBeUndefined()

    // Importing again changes nothing.
    ;({ data, stats } = mergeData(data, other))
    expect(stats.albumsAdded).toBe(0)
    expect(data.peaks[0].albums).toHaveLength(2)
  })

  it('merge brings albums along with a new peak', () => {
    let other = addPeak(emptyData(), 'Śnieżka')
    other = addAlbum(other, other.peaks[0].id, 'https://photos.app.goo.gl/c')
    const { data, stats } = mergeData(sample(), other)
    expect(stats).toEqual({ peaksAdded: 1, ascentsAdded: 0, albumsAdded: 1, notesAdded: 0 })
    expect(data.peaks[2].albums?.[0].url).toBe('https://photos.app.goo.gl/c')
  })
})

describe('visit notes in backups', () => {
  it('survive export and import', () => {
    const base = sample()
    const d = setAscentNote(base, base.ascents[0].id, 'Z Olą, przez Czarny Staw.\nMgła 🌫️')
    expect(parseBackup(toBackupJson(d))).toEqual({ ok: true, data: d })
  })

  it('merge fills a missing note but never overwrites a local one', () => {
    const base = sample()
    const [first, second, third] = base.ascents
    const local = setAscentNote(base, first.id, 'mine')
    let other = setAscentNote(base, first.id, 'theirs')
    other = setAscentNote(other, second.id, 'from backup')
    // The same visit logged on another device under a different id.
    other = setAscentNote(other, third.id, 'other id')
    other = { ...other, ascents: other.ascents.map((a) => (a.id === third.id ? { ...a, id: 'x' } : a)) }

    const { data, stats } = mergeData(local, other)
    expect(stats).toEqual({ peaksAdded: 0, ascentsAdded: 0, albumsAdded: 0, notesAdded: 2 })
    expect(data.ascents.map((a) => a.note)).toEqual(['mine', 'from backup', 'other id'])
    expect(mergeData(data, other).stats.notesAdded).toBe(0)
  })

  it('merge keeps notes on newly added visits', () => {
    const base = sample()
    const { data } = mergeData(emptyData(), setAscentNote(base, base.ascents[0].id, 'hello'))
    expect(data.ascents[0].note).toBe('hello')
  })
})

describe('share file', () => {
  it('uses a .txt name, since Chrome will not share .json', async () => {
    const { shareFileName } = await import('./backup')
    expect(shareFileName(new Date(2026, 11, 19))).toBe('peaks-counter-2026-12-19.txt')
  })
})
