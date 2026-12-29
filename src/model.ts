// Pure data layer: all state changes are functions that return a new AppData.
// Ascents are the source of truth; a peak's count is derived from them.

export interface Peak {
  id: string
  name: string
  /** Elevation in metres, optional. */
  elevation?: number
  /** ISO timestamp. */
  createdAt: string
  /**
   * Korona Gór Polski link: a KGP peak id (see kgp.ts), or 'none' to opt out of
   * name matching. Absent means "match by name". Optional, so old data stays valid.
   */
  kgpId?: string
  /** Links to photo albums (e.g. Google Photos) from hikes to this peak. Photos are not stored here. */
  albums?: PhotoAlbum[]
}

export interface PhotoAlbum {
  id: string
  url: string
  /** Optional label, e.g. "Winter with Ola". */
  title?: string
  /** Optional ascent (visit) this album belongs to. May point at a removed ascent; treat that as unlinked. */
  ascentId?: string
}

export interface Ascent {
  id: string
  peakId: string
  /** ISO timestamp of when the peak was reached. */
  date: string
  /** Optional free text: who you went with, the route, the weather. */
  note?: string
}

export interface AppData {
  version: 1
  peaks: Peak[]
  ascents: Ascent[]
}

export const emptyData = (): AppData => ({ version: 1, peaks: [], ascents: [] })

const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`

export function addPeak(data: AppData, name: string, elevation?: number): AppData {
  const trimmed = name.trim()
  if (!trimmed) return data
  const peak: Peak = { id: newId(), name: trimmed, createdAt: new Date().toISOString() }
  if (elevation !== undefined && Number.isFinite(elevation)) peak.elevation = Math.round(elevation)
  return { ...data, peaks: [...data.peaks, peak] }
}

export function updatePeak(data: AppData, id: string, name: string, elevation?: number): AppData {
  const trimmed = name.trim()
  if (!trimmed) return data
  return {
    ...data,
    peaks: data.peaks.map((p) => {
      if (p.id !== id) return p
      const next: Peak = { ...p, name: trimmed }
      if (elevation !== undefined && Number.isFinite(elevation)) next.elevation = Math.round(elevation)
      else delete next.elevation
      return next
    }),
  }
}

/** Links a peak to a KGP peak id, 'none' to unlink, or undefined to go back to name matching. */
export function setPeakKgp(data: AppData, id: string, kgpId: string | undefined): AppData {
  return {
    ...data,
    peaks: data.peaks.map((p) => {
      if (p.id !== id) return p
      const next: Peak = { ...p }
      if (kgpId) next.kgpId = kgpId
      else delete next.kgpId
      return next
    }),
  }
}

/**
 * Cleans up what the user typed as an album link: trims it, adds https:// when the scheme is missing,
 * and returns undefined for anything that is not an http(s) URL.
 */
export function normalizeAlbumUrl(input: string): string | undefined {
  let s = input.trim()
  if (!s) return undefined
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = `https://${s}`
  try {
    const u = new URL(s)
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return undefined
    if (!u.hostname.includes('.')) return undefined
    return u.href
  } catch {
    return undefined
  }
}

/** Adds an album link to a peak. Ignores invalid URLs and a URL the peak already has. */
export function addAlbum(data: AppData, peakId: string, url: string, title?: string, ascentId?: string): AppData {
  const href = normalizeAlbumUrl(url)
  if (!href) return data
  return {
    ...data,
    peaks: data.peaks.map((p) => {
      if (p.id !== peakId || p.albums?.some((a) => a.url === href)) return p
      const album: PhotoAlbum = { id: newId(), url: href }
      const label = title?.trim()
      if (label) album.title = label
      if (ascentId) album.ascentId = ascentId
      return { ...p, albums: [...(p.albums ?? []), album] }
    }),
  }
}

export function removeAlbum(data: AppData, peakId: string, albumId: string): AppData {
  return {
    ...data,
    peaks: data.peaks.map((p) => {
      if (p.id !== peakId || !p.albums) return p
      const albums = p.albums.filter((a) => a.id !== albumId)
      const next: Peak = { ...p, albums }
      if (!albums.length) delete next.albums
      return next
    }),
  }
}

/** A peak's albums with the date of the visit each belongs to (if that ascent still exists), newest visit first. */
export function albumsFor(data: AppData, peak: Peak): { album: PhotoAlbum; date?: string }[] {
  const dates = new Map(data.ascents.filter((a) => a.peakId === peak.id).map((a) => [a.id, a.date]))
  return (peak.albums ?? [])
    .map((album) => ({ album, date: album.ascentId ? dates.get(album.ascentId) : undefined }))
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
}

/** Removes a peak and all of its ascents. */
export function removePeak(data: AppData, id: string): AppData {
  return {
    ...data,
    peaks: data.peaks.filter((p) => p.id !== id),
    ascents: data.ascents.filter((a) => a.peakId !== id),
  }
}

export function makeAscent(peakId: string, date: Date = new Date()): Ascent {
  return { id: newId(), peakId, date: date.toISOString() }
}

/** Adds a pre-built ascent (build it outside React state updaters so its id is stable). */
export function addAscent(data: AppData, ascent: Ascent): AppData {
  if (!data.peaks.some((p) => p.id === ascent.peakId)) return data
  return { ...data, ascents: [...data.ascents, ascent] }
}

export function removeAscent(data: AppData, ascentId: string): AppData {
  return { ...data, ascents: data.ascents.filter((a) => a.id !== ascentId) }
}

/** Sets a visit's note; blank text removes it. */
export function setAscentNote(data: AppData, ascentId: string, note: string): AppData {
  const text = note.trim()
  return {
    ...data,
    ascents: data.ascents.map((a) => {
      if (a.id !== ascentId) return a
      const next: Ascent = { ...a }
      if (text) next.note = text
      else delete next.note
      return next
    }),
  }
}

export function countFor(data: AppData, peakId: string): number {
  let n = 0
  for (const a of data.ascents) if (a.peakId === peakId) n++
  return n
}

/** Ascents for a peak, newest first. */
export function ascentsFor(data: AppData, peakId: string): Ascent[] {
  return data.ascents.filter((a) => a.peakId === peakId).sort((a, b) => b.date.localeCompare(a.date))
}

/** The ascent of a peak that was logged most recently (what a "−1" should take back). */
export function lastLogged(data: AppData, peakId: string): Ascent | undefined {
  for (let i = data.ascents.length - 1; i >= 0; i--) if (data.ascents[i].peakId === peakId) return data.ascents[i]
  return undefined
}

/** Date of the most recent ascent of a peak, by ascent date. */
export function lastClimbed(data: AppData, peakId: string): string | undefined {
  let best: string | undefined
  for (const a of data.ascents) if (a.peakId === peakId && (!best || a.date > best)) best = a.date
  return best
}

/** Peaks with the most recently climbed first; never-climbed ones go last, by name. */
export function sortByLastClimbed(data: AppData, lang?: string): Peak[] {
  const last = new Map<string, string>()
  for (const a of data.ascents) if (a.date > (last.get(a.peakId) ?? '')) last.set(a.peakId, a.date)
  return [...data.peaks].sort(
    (a, b) => (last.get(b.id) ?? '').localeCompare(last.get(a.id) ?? '') || a.name.localeCompare(b.name, lang),
  )
}

/** Validates unknown input (e.g. parsed JSON) into AppData, or returns null. */
export function parseData(raw: unknown): AppData | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (r.version !== 1 || !Array.isArray(r.peaks) || !Array.isArray(r.ascents)) return null
  const peaks: Peak[] = []
  for (const p of r.peaks as Record<string, unknown>[]) {
    if (!p || typeof p.id !== 'string' || typeof p.name !== 'string') return null
    const peak: Peak = { id: p.id, name: p.name, createdAt: typeof p.createdAt === 'string' ? p.createdAt : new Date(0).toISOString() }
    if (typeof p.elevation === 'number' && Number.isFinite(p.elevation)) peak.elevation = p.elevation
    if (typeof p.kgpId === 'string' && p.kgpId) peak.kgpId = p.kgpId
    const albums = parseAlbums(p.albums)
    if (albums.length) peak.albums = albums
    peaks.push(peak)
  }
  const ids = new Set(peaks.map((p) => p.id))
  const ascents: Ascent[] = []
  for (const a of r.ascents as Record<string, unknown>[]) {
    if (!a || typeof a.id !== 'string' || typeof a.peakId !== 'string' || typeof a.date !== 'string') return null
    if (!ids.has(a.peakId)) continue
    const ascent: Ascent = { id: a.id, peakId: a.peakId, date: a.date }
    if (typeof a.note === 'string' && a.note.trim()) ascent.note = a.note.trim()
    ascents.push(ascent)
  }
  return { version: 1, peaks, ascents }
}

/** Keeps the valid album entries of untrusted input; bad entries are dropped instead of failing the whole file. */
function parseAlbums(raw: unknown): PhotoAlbum[] {
  if (!Array.isArray(raw)) return []
  const out: PhotoAlbum[] = []
  for (const a of raw as Record<string, unknown>[]) {
    if (!a || typeof a.id !== 'string' || typeof a.url !== 'string') continue
    const url = normalizeAlbumUrl(a.url)
    if (!url) continue
    const album: PhotoAlbum = { id: a.id, url }
    if (typeof a.title === 'string' && a.title.trim()) album.title = a.title.trim()
    if (typeof a.ascentId === 'string' && a.ascentId) album.ascentId = a.ascentId
    out.push(album)
  }
  return out
}
