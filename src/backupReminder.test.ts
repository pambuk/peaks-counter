import { describe, expect, it } from 'vitest'
import { backedUp, backupStatus, parseBackupMeta, snoozed } from './backupReminder'
import { type AppData, addAscent, addPeak, emptyData, makeAscent } from './model'

const DAY = 24 * 60 * 60 * 1000
const t0 = new Date('2026-12-01T12:00:00Z')
const at = (days: number) => new Date(t0.getTime() + days * DAY)

const withClimbs = (n: number, d: AppData = addPeak(emptyData(), 'Rysy')): AppData => {
  for (let i = 0; i < n; i++) d = addAscent(d, makeAscent(d.peaks[0].id, at(i)))
  return d
}

const peaksCreatedAt = (d: AppData, when: Date): AppData => ({
  ...d,
  peaks: d.peaks.map((p) => ({ ...p, createdAt: when.toISOString() })),
})

describe('backup reminder', () => {
  it('stays quiet with nothing new since the last backup', () => {
    const d = withClimbs(8)
    const s = backupStatus(d, backedUp(d, t0), at(100))
    expect(s).toEqual({ newClimbs: 0, newPeaks: 0, remind: false })
  })

  it('reminds after 5 new climbs', () => {
    const base = withClimbs(2)
    const meta = backedUp(base, t0)
    expect(backupStatus(withClimbs(4, base), meta, at(1)).remind).toBe(false)
    const s = backupStatus(withClimbs(5, base), meta, at(1))
    expect(s).toMatchObject({ newClimbs: 5, newPeaks: 0, remind: true })
  })

  it('reminds after 30 days with anything unsaved', () => {
    const base = withClimbs(1)
    const meta = backedUp(base, t0)
    const d = addPeak(base, 'Giewont')
    expect(backupStatus(d, meta, at(29)).remind).toBe(false)
    expect(backupStatus(d, meta, at(30))).toMatchObject({ newPeaks: 1, remind: true })
  })

  it('counts from the oldest peak when there was never a backup', () => {
    const d = peaksCreatedAt(withClimbs(1), t0)
    expect(backupStatus(d, {}, at(10)).remind).toBe(false)
    expect(backupStatus(d, {}, at(31)).remind).toBe(true)
    expect(backupStatus(withClimbs(5), {}, new Date()).remind).toBe(true)
  })

  it('"Later" hides it for a week', () => {
    const d = withClimbs(6)
    const meta = snoozed({}, t0)
    expect(backupStatus(d, meta, at(6)).remind).toBe(false)
    expect(backupStatus(d, meta, at(8)).remind).toBe(true)
  })

  it('a new backup clears the snooze', () => {
    const d = withClimbs(1)
    expect(backedUp(d, t0).snoozedUntil).toBeUndefined()
  })

  it('reads stored meta defensively', () => {
    expect(parseBackupMeta(null)).toEqual({})
    expect(parseBackupMeta({ lastAt: 5, savedIds: ['a', 1] })).toEqual({ savedIds: ['a'] })
  })
})
