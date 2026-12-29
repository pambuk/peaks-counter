import type { AppData, Ascent, Peak } from './model'

export interface TimelineClimb {
  ascent: Ascent
  peak: Peak
  /** The earliest climb of this peak. */
  first: boolean
}

export interface TimelineYear {
  year: number
  /** Newest first. */
  climbs: TimelineClimb[]
  /** Different peaks climbed that year. */
  peaks: number
  /** Peaks climbed for the first time that year. */
  newPeaks: number
}

/** Every climb grouped by calendar year (local time), newest year and newest climb first. */
export function timeline(data: AppData): TimelineYear[] {
  const peaks = new Map(data.peaks.map((p) => [p.id, p]))
  // Oldest first; the stable sort keeps climbs with the same timestamp in the order they were logged.
  const sorted = data.ascents
    .map((ascent) => ({ ascent, date: new Date(ascent.date) }))
    // An imported file may hold an unreadable date, which belongs to no year.
    .filter((c) => !Number.isNaN(c.date.getTime()))
    .sort((a, b) => a.date.getTime() - b.date.getTime())

  const seen = new Set<string>()
  const years = new Map<number, TimelineClimb[]>()
  for (const { ascent, date } of sorted) {
    const peak = peaks.get(ascent.peakId)
    if (!peak) continue
    const first = !seen.has(peak.id)
    seen.add(peak.id)
    const year = date.getFullYear()
    const climbs = years.get(year) ?? []
    climbs.push({ ascent, peak, first })
    years.set(year, climbs)
  }

  return [...years]
    .map(([year, climbs]) => ({
      year,
      climbs: climbs.reverse(),
      peaks: new Set(climbs.map((c) => c.peak.id)).size,
      newPeaks: climbs.filter((c) => c.first).length,
    }))
    .reverse()
}
