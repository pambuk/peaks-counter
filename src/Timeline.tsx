import { useMemo } from 'react'
import type { AppData } from './model'
import { useI18n } from './i18n'
import { PixelIcon } from './PixelArt'
import { timeline } from './timeline'

/** The main list's way into the timeline. */
export function TimelineButton({ onOpen }: { onOpen: () => void }) {
  const { t } = useI18n()
  return (
    <button className="timeline-btn" onClick={onOpen}>
      <span>
        <PixelIcon name="calendar" /> {t.timelineOpen}
      </span>
      <span aria-hidden="true">›</span>
    </button>
  )
}

export function TimelineView({ data, onOpen }: { data: AppData; onOpen: (peakId: string) => void }) {
  const { t, count, fmtDay } = useI18n()
  const years = useMemo(() => timeline(data), [data])
  return (
    <section className="timeline">
      <h2>{t.timeline}</h2>
      {years.length === 0 && <p className="empty">{t.noAscents}</p>}
      {years.map(({ year, climbs, peaks, newPeaks }) => (
        <section key={year} aria-labelledby={`year-${year}`}>
          <h3 id={`year-${year}`}>{year}</h3>
          <p className="muted timeline-totals">
            {[count(climbs.length, t.ascents), count(peaks, t.peaks), newPeaks ? count(newPeaks, t.newPeaks) : null]
              .filter((part): part is string => Boolean(part))
              .map((part) => part.replace(/ /g, '\u00a0'))
              .join(' · ')}
          </p>
          <ul>
            {climbs.map(({ ascent, peak, first }) => (
              <li key={ascent.id}>
                <button onClick={() => onOpen(peak.id)}>
                  <span className="muted timeline-day">{fmtDay(ascent.date)}</span>
                  <span className="timeline-peak">
                    <span className="peak-name">{peak.name}</span>
                    {first && (
                      <span className="timeline-first">
                        <PixelIcon name="star" /> {t.firstTime}
                      </span>
                    )}
                    {ascent.note && <span className="timeline-note">{ascent.note}</span>}
                  </span>
                  {peak.elevation !== undefined && <span className="muted timeline-elev">{peak.elevation} m</span>}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  )
}
