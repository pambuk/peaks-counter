import { describe, expect, it } from 'vitest'
import { findDuplicate, KGP_NONE, KGP_PEAKS, KGP_TOTAL, kgpFor, kgpProgress, matchKgpByName, normalizeName, suggestKgp } from './kgp'
import { addAscent, addPeak, emptyData, makeAscent, parseData, setPeakKgp } from './model'
import { mergeData, parseBackup, toBackupJson } from './backup'

describe('KGP list', () => {
  it('has 28 unique peaks', () => {
    expect(KGP_PEAKS).toHaveLength(KGP_TOTAL)
    expect(new Set(KGP_PEAKS.map((k) => k.id)).size).toBe(KGP_TOTAL)
  })

  it('matches names ignoring case, diacritics and aliases', () => {
    expect(normalizeName('  Śnieżka ')).toBe('sniezka')
    expect(normalizeName('Łysica')).toBe('lysica')
    expect(matchKgpByName('sniezka')?.id).toBe('sniezka')
    expect(matchKgpByName('BABIA GORA')?.id).toBe('babia-gora')
    expect(matchKgpByName('Diablak')?.id).toBe('babia-gora')
    expect(matchKgpByName('Szczeliniec')?.id).toBe('szczeliniec-wielki')
    expect(matchKgpByName('Wysoka (Wysokie Skałki)')?.id).toBe('wysoka')
    expect(matchKgpByName('Giewont')).toBeUndefined()
    expect(matchKgpByName('Śnieżnik')?.id).toBe('snieznik')
  })
})

describe('suggestions while typing', () => {
  const names = (typed: string) => suggestKgp(typed).map((k) => k.name)

  it('offers peaks by the start of the name, without diacritics', () => {
    expect(names('Ry')).toEqual(['Rysy'])
    expect(names('snie')).toEqual(['Śnieżka', 'Śnieżnik'])
    expect(names('diab')).toEqual(['Babia Góra'])
  })

  it('also matches later words, after names that begin with the text', () => {
    expect(names('gora')).toEqual(['Babia Góra', 'Kłodzka Góra'])
    expect(names('wielk')).toEqual(['Wielka Sowa', 'Szczeliniec Wielki'])
  })

  it('stays quiet for one letter or no match', () => {
    expect(names('')).toEqual([])
    expect(names('r')).toEqual([])
    expect(names('Giewont')).toEqual([])
  })
})

describe('findDuplicate', () => {
  const peaksOf = (...list: string[]) => list.reduce((d, n) => addPeak(d, n), emptyData()).peaks

  it('finds the same name ignoring case and diacritics, but not a partial one', () => {
    const peaks = peaksOf('Śnieżka', 'Giewont')
    expect(findDuplicate(peaks, ' sniezka ')?.name).toBe('Śnieżka')
    expect(findDuplicate(peaks, 'GIEWONT')?.name).toBe('Giewont')
    expect(findDuplicate(peaks, 'Giew')).toBeUndefined()
    expect(findDuplicate(peaks, '  ')).toBeUndefined()
  })

  it('finds the same KGP peak under another name or a manual link', () => {
    expect(findDuplicate(peaksOf('Babia Góra'), 'Diablak')?.name).toBe('Babia Góra')
    const d = addPeak(emptyData(), 'Dach Polski')
    expect(findDuplicate(setPeakKgp(d, d.peaks[0].id, 'rysy').peaks, 'Rysy')?.name).toBe('Dach Polski')
  })

  it('still warns about the same name when the peak opted out of KGP', () => {
    const d = addPeak(emptyData(), 'Wysoka')
    expect(findDuplicate(setPeakKgp(d, d.peaks[0].id, KGP_NONE).peaks, 'Wysoka')?.name).toBe('Wysoka')
  })

  it('does not mix up names written in other scripts', () => {
    const peaks = peaksOf('Говерла')
    expect(findDuplicate(peaks, 'говерла')?.name).toBe('Говерла')
    expect(findDuplicate(peaks, 'Петрос')).toBeUndefined()
  })
})

describe('KGP progress', () => {
  it('counts a KGP peak as done once it has an ascent', () => {
    let d = addPeak(emptyData(), 'Rysy')
    d = addPeak(d, 'Śnieżka')
    d = addPeak(d, 'Giewont')
    const [rysy, , giewont] = d.peaks
    d = addAscent(d, makeAscent(rysy.id, new Date('2025-07-01T12:00:00Z')))
    d = addAscent(d, makeAscent(giewont.id))
    const p = kgpProgress(d)
    expect(p.done).toBe(1)
    expect(p.total).toBe(28)
    expect(p.items.find((i) => i.kgp.id === 'rysy')?.firstReached).toBe('2025-07-01T12:00:00.000Z')
    expect(p.items.find((i) => i.kgp.id === 'sniezka')?.peaks).toHaveLength(1)
  })

  it('respects manual links and opt-outs', () => {
    let d = addPeak(emptyData(), 'Babia')
    d = addPeak(d, 'Tarnica (Bieszczady trip)')
    d = addPeak(d, 'Turbacz')
    const [babia, , turbacz] = d.peaks
    expect(kgpFor(babia)).toBeUndefined()
    d = setPeakKgp(d, babia.id, 'babia-gora')
    d = setPeakKgp(d, turbacz.id, 'none')
    expect(kgpFor(d.peaks[0])?.id).toBe('babia-gora')
    expect(kgpFor(d.peaks[1])?.id).toBe('tarnica')
    expect(kgpFor(d.peaks[2])).toBeUndefined()
    d = setPeakKgp(d, turbacz.id, undefined)
    expect(kgpFor(d.peaks[2])?.id).toBe('turbacz')
  })
})

describe('KGP data compatibility', () => {
  it('keeps kgpId through storage parse and backup round-trip', () => {
    let d = addPeak(emptyData(), 'Babia')
    d = setPeakKgp(d, d.peaks[0].id, 'babia-gora')
    expect(parseData(JSON.parse(JSON.stringify(d)))).toEqual(d)
    expect(parseBackup(toBackupJson(d))).toEqual({ ok: true, data: d })
  })

  it('reads old data without kgpId unchanged', () => {
    const old = { version: 1, peaks: [{ id: 'a', name: 'Rysy', createdAt: '2024-01-01T00:00:00Z' }], ascents: [] }
    expect(parseData(old)?.peaks[0]).toEqual(old.peaks[0])
  })

  it('merge fills a missing KGP link but keeps a local one', () => {
    let local = addPeak(emptyData(), 'Babia')
    local = addPeak(local, 'Turbacz')
    local = setPeakKgp(local, local.peaks[1].id, 'none')
    let incoming = addPeak(emptyData(), 'Babia')
    incoming = addPeak(incoming, 'Turbacz')
    incoming = setPeakKgp(incoming, incoming.peaks[0].id, 'babia-gora')
    incoming = setPeakKgp(incoming, incoming.peaks[1].id, 'turbacz')
    const { data } = mergeData(local, incoming)
    expect(data.peaks.map((p) => p.kgpId)).toEqual(['babia-gora', 'none'])
  })
})
