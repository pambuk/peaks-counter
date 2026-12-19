import { describe, expect, it } from 'vitest'
import { KGP_PEAKS, KGP_TOTAL, kgpFor, kgpProgress, matchKgpByName, normalizeName } from './kgp'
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
