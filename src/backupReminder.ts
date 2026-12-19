// Remembers when the data was last backed up, and decides when to nudge for a new backup.
// Kept in its own localStorage key, apart from the peaks data (and out of backups).

import type { AppData } from './model'

export const BACKUP_META_KEY = 'peaks-counter:backup'

/** Nudge after this many climbs that are in no backup yet... */
export const REMIND_AFTER_CLIMBS = 5
/** ...or once this many days have passed with anything unsaved. */
export const REMIND_AFTER_DAYS = 30
/** "Later" hides the nudge for this long. */
export const SNOOZE_DAYS = 7

const DAY = 24 * 60 * 60 * 1000

export interface BackupMeta {
  /** ISO time of the last backup that left the app (shared or saved). */
  lastAt?: string
  /** Peak and ascent ids that were in that backup. */
  savedIds?: string[]
  /** ISO time until which the reminder stays hidden. */
  snoozedUntil?: string
}

export function parseBackupMeta(raw: unknown): BackupMeta {
  const m = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const meta: BackupMeta = {}
  if (typeof m.lastAt === 'string') meta.lastAt = m.lastAt
  if (Array.isArray(m.savedIds)) meta.savedIds = m.savedIds.filter((x): x is string => typeof x === 'string')
  if (typeof m.snoozedUntil === 'string') meta.snoozedUntil = m.snoozedUntil
  return meta
}

export function loadBackupMeta(): BackupMeta {
  try {
    return parseBackupMeta(JSON.parse(localStorage.getItem(BACKUP_META_KEY) ?? 'null'))
  } catch {
    return {}
  }
}

export function saveBackupMeta(meta: BackupMeta): void {
  localStorage.setItem(BACKUP_META_KEY, JSON.stringify(meta))
}

/** What a fresh backup of `data` at `now` looks like. Clears any snooze. */
export function backedUp(data: AppData, now: Date = new Date()): BackupMeta {
  return { lastAt: now.toISOString(), savedIds: [...data.peaks.map((p) => p.id), ...data.ascents.map((a) => a.id)] }
}

export const snoozed = (meta: BackupMeta, now: Date = new Date()): BackupMeta => ({
  ...meta,
  snoozedUntil: new Date(now.getTime() + SNOOZE_DAYS * DAY).toISOString(),
})

export interface BackupStatus {
  /** Climbs logged since the last backup (all of them if there was none). */
  newClimbs: number
  /** Peaks added since the last backup. */
  newPeaks: number
  /** Show the "time to back up" banner. */
  remind: boolean
}

export function backupStatus(data: AppData, meta: BackupMeta, now: Date = new Date()): BackupStatus {
  const saved = new Set(meta.savedIds ?? [])
  const newClimbs = data.ascents.filter((a) => !saved.has(a.id)).length
  const newPeaks = data.peaks.filter((p) => !saved.has(p.id)).length
  const status = { newClimbs, newPeaks, remind: false }

  if (!newClimbs && !newPeaks) return status
  if (meta.snoozedUntil && Date.parse(meta.snoozedUntil) > now.getTime()) return status
  if (newClimbs >= REMIND_AFTER_CLIMBS) return { ...status, remind: true }

  // Time since the last backup, or since the oldest peak if there was never one.
  const since = meta.lastAt ?? oldest(data.peaks.map((p) => p.createdAt))
  const sinceMs = since ? Date.parse(since) : NaN
  if (Number.isFinite(sinceMs) && now.getTime() - sinceMs >= REMIND_AFTER_DAYS * DAY) return { ...status, remind: true }
  return status
}

const oldest = (isos: string[]) => isos.reduce<string | undefined>((min, d) => (!min || d < min ? d : min), undefined)
