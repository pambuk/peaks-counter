// JSON backup: export the whole AppData to a file and import it back, either
// replacing what's on this device or merging the two.

import { type AppData, type Ascent, type Peak, parseData } from './model'

export const BACKUP_APP = 'peaks-counter'

/** The file format: AppData plus a small header so we can recognise our own files. */
export interface BackupFile extends AppData {
  app: typeof BACKUP_APP
  exportedAt: string
}

export function toBackupJson(data: AppData, now: Date = new Date()): string {
  const file: BackupFile = {
    app: BACKUP_APP,
    exportedAt: now.toISOString(),
    version: data.version,
    peaks: data.peaks,
    ascents: data.ascents,
  }
  return JSON.stringify(file, null, 2)
}

export function backupFileName(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `peaks-counter-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`
}

/** Why a file could not be imported; the UI words it in the chosen language. */
export type BackupError = 'json' | 'foreign' | 'newer' | 'invalid'

export type ParseResult = { ok: true; data: AppData } | { ok: false; error: BackupError }

/** Parses backup file text. Also accepts a bare AppData object (e.g. copied from localStorage). */
export function parseBackup(text: string): ParseResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'json' }
  }
  if (raw && typeof raw === 'object' && 'app' in raw && (raw as { app: unknown }).app !== BACKUP_APP) {
    return { ok: false, error: 'foreign' }
  }
  if (raw && typeof raw === 'object' && typeof (raw as { version?: unknown }).version === 'number' && (raw as { version: number }).version > 1) {
    return { ok: false, error: 'newer' }
  }
  const data = parseData(raw)
  if (!data) return { ok: false, error: 'invalid' }
  return { ok: true, data }
}

const nameKey = (name: string) => name.trim().toLocaleLowerCase()

export interface MergeStats {
  peaksAdded: number
  ascentsAdded: number
}

/**
 * Merges an imported backup into current data without losing anything on this device.
 * - Peaks match by id, then by name (case-insensitive); existing peaks keep their local name/elevation
 *   (missing elevation or KGP link is filled from the backup).
 * - Ascents are skipped if the same id exists, or if the matched peak already has an ascent with the exact
 *   same timestamp (so importing the same backup twice changes nothing).
 */
export function mergeData(current: AppData, incoming: AppData): { data: AppData; stats: MergeStats } {
  const peaks: Peak[] = [...current.peaks]
  const byId = new Map(peaks.map((p) => [p.id, p]))
  const byName = new Map(peaks.map((p) => [nameKey(p.name), p]))
  const peakIdMap = new Map<string, string>() // incoming peak id -> local peak id
  let peaksAdded = 0

  for (const p of incoming.peaks) {
    const match = byId.get(p.id) ?? byName.get(nameKey(p.name))
    if (match) {
      peakIdMap.set(p.id, match.id)
      const fillElev = match.elevation === undefined && p.elevation !== undefined
      const fillKgp = match.kgpId === undefined && p.kgpId !== undefined
      if (fillElev || fillKgp) {
        const filled = { ...match }
        if (fillElev) filled.elevation = p.elevation
        if (fillKgp) filled.kgpId = p.kgpId
        peaks[peaks.indexOf(match)] = filled
        byId.set(filled.id, filled)
        byName.set(nameKey(filled.name), filled)
      }
      continue
    }
    peaks.push(p)
    byId.set(p.id, p)
    byName.set(nameKey(p.name), p)
    peakIdMap.set(p.id, p.id)
    peaksAdded++
  }

  const ascents: Ascent[] = [...current.ascents]
  const ascentIds = new Set(ascents.map((a) => a.id))
  const seen = new Set(ascents.map((a) => `${a.peakId}|${a.date}`))
  let ascentsAdded = 0

  for (const a of incoming.ascents) {
    const peakId = peakIdMap.get(a.peakId)
    if (!peakId || ascentIds.has(a.id)) continue
    const key = `${peakId}|${a.date}`
    if (seen.has(key)) continue
    ascents.push({ ...a, peakId })
    ascentIds.add(a.id)
    seen.add(key)
    ascentsAdded++
  }

  return { data: { version: 1, peaks, ascents }, stats: { peaksAdded, ascentsAdded } }
}

/** Triggers a browser download of the backup file. */
export function downloadBackup(data: AppData): void {
  const blob = new Blob([toBackupJson(data)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = backupFileName()
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
