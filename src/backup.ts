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
  albumsAdded: number
  /** Notes filled in on visits this device already had without one. */
  notesAdded: number
}

/**
 * Merges an imported backup into current data without losing anything on this device.
 * - Peaks match by id, then by name (case-insensitive); existing peaks keep their local name/elevation
 *   (missing elevation or KGP link is filled from the backup).
 * - Ascents are skipped if the same id exists, or if the matched peak already has an ascent with the exact
 *   same timestamp (so importing the same backup twice changes nothing). A skipped ascent's note is still
 *   copied if the local visit has none; a local note is never overwritten.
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
    // Albums are added below, once we know which local ascent each incoming ascent became.
    const { albums: _albums, ...fresh } = p
    peaks.push(fresh)
    byId.set(p.id, fresh)
    byName.set(nameKey(p.name), fresh)
    peakIdMap.set(p.id, p.id)
    peaksAdded++
  }

  const ascents: Ascent[] = [...current.ascents]
  const ascentIds = new Set(ascents.map((a) => a.id))
  const seen = new Map(ascents.map((a) => [`${a.peakId}|${a.date}`, a.id]))
  const ascentIdMap = new Map<string, string>() // incoming ascent id -> local ascent id
  let ascentsAdded = 0
  let notesAdded = 0

  const fillNote = (localId: string, note: string | undefined) => {
    if (!note) return
    const i = ascents.findIndex((x) => x.id === localId)
    if (i < 0 || ascents[i].note) return
    ascents[i] = { ...ascents[i], note }
    notesAdded++
  }

  for (const a of incoming.ascents) {
    const peakId = peakIdMap.get(a.peakId)
    if (!peakId) continue
    if (ascentIds.has(a.id)) {
      ascentIdMap.set(a.id, a.id)
      fillNote(a.id, a.note)
      continue
    }
    const key = `${peakId}|${a.date}`
    const same = seen.get(key)
    if (same) {
      ascentIdMap.set(a.id, same)
      fillNote(same, a.note)
      continue
    }
    ascents.push({ ...a, peakId })
    ascentIds.add(a.id)
    seen.set(key, a.id)
    ascentIdMap.set(a.id, a.id)
    ascentsAdded++
  }

  // Album links: add the ones a peak doesn't have yet (same URL = same album), pointing at the local visit.
  let albumsAdded = 0
  for (const p of incoming.peaks) {
    if (!p.albums?.length) continue
    const i = peaks.findIndex((q) => q.id === peakIdMap.get(p.id))
    if (i < 0) continue
    const local = peaks[i]
    const albums = [...(local.albums ?? [])]
    const urls = new Set(albums.map((a) => a.url))
    const ids = new Set(albums.map((a) => a.id))
    for (const album of p.albums) {
      if (urls.has(album.url) || ids.has(album.id)) continue
      const next = { ...album }
      const ascentId = album.ascentId && ascentIdMap.get(album.ascentId)
      if (ascentId) next.ascentId = ascentId
      else delete next.ascentId
      albums.push(next)
      urls.add(next.url)
      ids.add(next.id)
      albumsAdded++
    }
    if (albums.length !== (local.albums?.length ?? 0)) peaks[i] = { ...local, albums }
  }

  return { data: { version: 1, peaks, ascents }, stats: { peaksAdded, ascentsAdded, albumsAdded, notesAdded } }
}

// Chrome only shares a short list of file types and .json is not on it, so the shared copy is a .txt
// holding the same JSON. Import reads either.
export const shareFileName = (now: Date = new Date()) => backupFileName(now).replace(/\.json$/, '.txt')

function backupShareFile(data: AppData): File | undefined {
  if (typeof File === 'undefined') return undefined
  return new File([toBackupJson(data)], shareFileName(), { type: 'text/plain' })
}

/** Can this browser hand a backup file to the phone's share sheet (Drive, Gmail, a chat...)? */
export function canShareBackup(): boolean {
  try {
    const file = backupShareFile({ version: 1, peaks: [], ascents: [] })
    return Boolean(file && navigator.canShare?.({ files: [file] }))
  } catch {
    return false
  }
}

/**
 * Opens the share sheet with the backup file. Resolves 'shared' once the user picked a target,
 * 'cancelled' if they closed the sheet, and 'failed' if the browser refused.
 */
export async function shareBackup(data: AppData): Promise<'shared' | 'cancelled' | 'failed'> {
  const file = backupShareFile(data)
  if (!file || !navigator.canShare?.({ files: [file] })) return 'failed'
  try {
    await navigator.share({ files: [file], title: file.name })
    return 'shared'
  } catch (e) {
    return e instanceof DOMException && e.name === 'AbortError' ? 'cancelled' : 'failed'
  }
}

/** Triggers a browser download of the backup file. */
export function downloadBackup(data: AppData): void {
  downloadText(toBackupJson(data), backupFileName(), 'application/json')
}

/** Downloads unreadable data exactly as it was found. A .txt, as it may not be valid JSON; import accepts it once repaired. */
export function downloadDamaged(raw: string, found: Date = new Date()): void {
  downloadText(raw, backupFileName(found).replace(/^peaks-counter-(.*)\.json$/, 'peaks-counter-damaged-$1.txt'), 'text/plain')
}

function downloadText(text: string, name: string, type: string): void {
  const blob = new Blob([text], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
