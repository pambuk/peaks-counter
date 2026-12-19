import { useEffect, useMemo, useRef, useState } from 'react'
import { useHistoryView } from './useHistoryView'
import {
  addAscent,
  addPeak,
  makeAscent,
  ascentsFor,
  countFor,
  lastClimbed,
  lastLogged,
  removeAscent,
  removePeak,
  setPeakKgp,
  updatePeak,
  type AppData,
  type Peak,
} from './model'
import { downloadBackup, mergeData, parseBackup } from './backup'
import { useAppData } from './useAppData'
import { PixelIcon, PixelLandscape } from './PixelArt'
import { burstFrom } from './confetti'
import { KGP_NONE, KGP_PEAKS, kgpFor, kgpProgress, matchKgpByName, type KgpPeak } from './kgp'

interface Toast {
  message: string
  undo: () => void
}

const UNDO_MS = 6000

const parseElevation = (s: string): number | undefined => {
  const n = Number(s.replace(',', '.'))
  return s.trim() && Number.isFinite(n) ? n : undefined
}

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })

const todayInput = () => {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}

export default function App() {
  const [data, update] = useAppData()
  const { view, go, back, home } = useHistoryView()
  const [toast, setToast] = useState<Toast | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)

  const showUndo = (t: Toast) => {
    window.clearTimeout(toastTimer.current)
    setToast(t)
    toastTimer.current = window.setTimeout(() => setToast(null), UNDO_MS)
  }

  const climb = (peak: Peak, date?: Date, from?: Element) => {
    const ascent = makeAscent(peak.id, date)
    const kgp = kgpFor(peak)
    const before = kgp ? kgpProgress(data) : undefined
    const newKgp = kgp && !before?.items.find((i) => i.kgp.id === kgp.id)?.firstReached
    update((d) => addAscent(d, ascent))
    burstFrom(from, { big: Boolean(newKgp) })
    showUndo({
      message: newKgp ? `👑 New KGP peak: ${kgp.name} (${before!.done + 1}/${before!.total})` : `+1 on ${peak.name}`,
      undo: () => update((d) => removeAscent(d, ascent.id)),
    })
  }

  const unclimb = (peak: Peak) => {
    const ascent = lastLogged(data, peak.id)
    if (!ascent) return
    update((d) => removeAscent(d, ascent.id))
    showUndo({
      message: `−1 on ${peak.name} (${fmtDate(ascent.date)})`,
      undo: () => update((d) => addAscent(d, ascent)),
    })
  }

  const undo = () => {
    if (!toast) return
    toast.undo()
    window.clearTimeout(toastTimer.current)
    setToast(null)
  }

  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  const selectedId = view.kind === 'peak' ? view.id : null
  const showKgp = view.kind === 'kgp'
  const selected = data.peaks.find((p) => p.id === selectedId) ?? null
  const totalAscents = data.ascents.length
  const kgp = useMemo(() => kgpProgress(data), [data])
  const kgpDone = useMemo(() => new Set(kgp.items.filter((i) => i.firstReached).map((i) => i.kgp.id)), [kgp])
  const subview = selected || showKgp

  const openPeak = (id: string) => go({ kind: 'peak', id })

  return (
    <div className="app">
      <header className={subview ? 'topbar compact' : 'topbar'}>
        <PixelLandscape />
        <div className="topbar-row">
          {subview ? (
            <button
              className="link"
              onClick={home}
              aria-label="Back to all peaks"
            >
              ‹ Peaks
            </button>
          ) : (
            <h1>Peaks Counter</h1>
          )}
          {!subview && (
            <span className="muted">
              {plural(data.peaks.length, 'peak', 'peaks')} · {plural(totalAscents, 'ascent', 'ascents')}
            </span>
          )}
        </div>
      </header>

      <main>
        {selected ? (
          <PeakDetail
            key={selected.id}
            peak={selected}
            data={data}
            onClimb={(date, from) => climb(selected, date, from)}
            onRemoveAscent={(id) => update((d) => removeAscent(d, id))}
            onSave={(name, elev) => update((d) => updatePeak(d, selected.id, name, elev))}
            onSetKgp={(id) => update((d) => setPeakKgp(d, selected.id, id))}
            onDelete={() => {
              update((d) => removePeak(d, selected.id))
              back()
            }}
          />
        ) : showKgp ? (
          <KgpView
            progress={kgp}
            onOpen={openPeak}
            onAdd={(k) => update((d) => addPeak(d, k.name, k.elevation))}
          />
        ) : (
          <>
            <KgpCard done={kgp.done} total={kgp.total} onOpen={() => go({ kind: 'kgp' })} />
            <AddPeakForm onAdd={(name, elev) => update((d) => addPeak(d, name, elev))} />
            <PeakList
              peaks={data.peaks}
              countOf={(id) => countFor(data, id)}
              lastOf={(id) => lastClimbed(data, id)}
              kgpState={(p) => {
                const k = kgpFor(p)
                return k ? (kgpDone.has(k.id) ? 'done' : 'todo') : undefined
              }}
              onClimb={(p, from) => climb(p, undefined, from)}
              onUnclimb={unclimb}
              onOpen={(p) => openPeak(p.id)}
            />
            <BackupSection data={data} onImport={(fn) => update(fn)} />
          </>
        )}
      </main>

      {toast && (
        <div className="toast" role="status">
          <span>{toast.message}</span>
          <button onClick={undo}>Undo</button>
        </div>
      )}
    </div>
  )
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function BackupSection({ data, onImport }: { data: AppData; onImport: (fn: (d: AppData) => AppData) => void }) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<{ name: string; data: AppData } | null>(null)
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setStatus(null)
    const result = parseBackup(await file.text())
    if (!result.ok) {
      setPending(null)
      setStatus({ text: result.error, error: true })
      return
    }
    setPending({ name: file.name, data: result.data })
  }

  const merge = () => {
    if (!pending) return
    const { stats } = mergeData(data, pending.data)
    onImport((d) => mergeData(d, pending.data).data)
    setStatus({
      text: `Merged: added ${plural(stats.peaksAdded, 'peak', 'peaks')} and ${plural(stats.ascentsAdded, 'ascent', 'ascents')}.`,
    })
    setPending(null)
  }

  const replace = () => {
    if (!pending) return
    if (!confirm(`Replace all ${plural(data.peaks.length, 'peak', 'peaks')} on this device with the backup? This cannot be undone.`))
      return
    const incoming = pending.data
    onImport(() => incoming)
    setStatus({ text: `Restored ${plural(incoming.peaks.length, 'peak', 'peaks')} and ${plural(incoming.ascents.length, 'ascent', 'ascents')}.` })
    setPending(null)
  }

  return (
    <section className="backup">
      <h3>Backup</h3>
      <p className="muted">Your data lives only in this browser. Export a file now and then to keep it safe.</p>
      <div className="backup-actions">
        <button className="link" onClick={() => downloadBackup(data)} disabled={!data.peaks.length}>
          Export to file
        </button>
        <button className="link" onClick={() => fileInput.current?.click()}>
          Import from file
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            void onFile(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </div>
      {pending && (
        <div className="backup-confirm" role="dialog" aria-label="Import backup">
          <p>
            <strong>{pending.name}</strong> has {plural(pending.data.peaks.length, 'peak', 'peaks')} and{' '}
            {plural(pending.data.ascents.length, 'ascent', 'ascents')}.
          </p>
          <div className="backup-actions">
            <button onClick={merge}>Merge</button>
            <button className="danger" onClick={replace}>
              Replace all
            </button>
            <button className="link" onClick={() => setPending(null)}>
              Cancel
            </button>
          </div>
          <p className="muted">Merge keeps everything here and adds what's new. Replace makes this device match the file.</p>
        </div>
      )}
      {status && (
        <p className={status.error ? 'backup-status error' : 'backup-status'} role="status">
          {status.text}
        </p>
      )}
    </section>
  )
}

function AddPeakForm({ onAdd }: { onAdd: (name: string, elevation?: number) => void }) {
  const [name, setName] = useState('')
  const [elev, setElev] = useState('')
  return (
    <form
      className="add-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return
        onAdd(name, parseElevation(elev))
        setName('')
        setElev('')
      }}
    >
      <input
        aria-label="Peak name"
        placeholder="Add a peak, e.g. Rysy"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <input
        aria-label="Elevation in metres (optional)"
        placeholder="m"
        inputMode="numeric"
        className="elev"
        value={elev}
        onChange={(e) => setElev(e.target.value)}
      />
      <button type="submit" disabled={!name.trim()}>
        Add
      </button>
    </form>
  )
}

function PeakList({
  peaks,
  countOf,
  lastOf,
  kgpState,
  onClimb,
  onUnclimb,
  onOpen,
}: {
  peaks: Peak[]
  countOf: (id: string) => number
  lastOf: (id: string) => string | undefined
  kgpState: (p: Peak) => 'done' | 'todo' | undefined
  onClimb: (p: Peak, from: Element) => void
  onUnclimb: (p: Peak) => void
  onOpen: (p: Peak) => void
}) {
  const sorted = useMemo(() => [...peaks].sort((a, b) => a.name.localeCompare(b.name)), [peaks])
  if (!sorted.length) {
    return <p className="empty">No peaks yet. Add the first one above.</p>
  }
  return (
    <>
      <ul className="peaks">
        {sorted.map((p) => {
          const n = countOf(p.id)
          const last = lastOf(p.id)
          const kgp = kgpState(p)
          return (
            <li key={p.id} className="peak">
              <button className="peak-info" onClick={() => onOpen(p)} aria-label={`${p.name}: show ascent dates`}>
                <span className="peak-name">
                  {p.name}
                  {kgp && <KgpBadge done={kgp === 'done'} />}
                </span>
                <span className="muted">
                  {[p.elevation !== undefined ? `${p.elevation} m` : null, last ? `last ${fmtDate(last)}` : null]
                    .filter((part): part is string => Boolean(part))
                    // Keep "1257 m" and "last Nov 27, 2026" whole; only break between them.
                    .map((part) => part.replace(/ /g, '\u00a0'))
                    .join(' · ')}
                </span>
              </button>
              <button
                className="minus"
                onClick={() => onUnclimb(p)}
                disabled={n === 0}
                aria-label={`Remove last logged ascent of ${p.name}`}
              >
                −1
              </button>
              <span className="count" aria-label={`${n} ascents`}>
                {n}
              </span>
              <button className="plus" onClick={(e) => onClimb(p, e.currentTarget)} aria-label={`Add ascent of ${p.name}`}>
                +1
              </button>
            </li>
          )
        })}
      </ul>
      <p className="muted hint">Tap a peak to see all its ascent dates or log a past one.</p>
    </>
  )
}

function PeakDetail({
  peak,
  data,
  onClimb,
  onRemoveAscent,
  onSave,
  onSetKgp,
  onDelete,
}: {
  peak: Peak
  data: Parameters<typeof ascentsFor>[0]
  onClimb: (date?: Date, from?: Element) => void
  onRemoveAscent: (id: string) => void
  onSave: (name: string, elevation?: number) => void
  onSetKgp: (kgpId: string | undefined) => void
  onDelete: () => void
}) {
  const ascents = ascentsFor(data, peak.id)
  const kgp = kgpFor(peak)
  const autoMatch = matchKgpByName(peak.name)
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(peak.name)
  const [elev, setElev] = useState(peak.elevation?.toString() ?? '')
  const [date, setDate] = useState(todayInput())

  return (
    <section className="detail">
      {editing ? (
        <form
          className="add-form"
          onSubmit={(e) => {
            e.preventDefault()
            onSave(name, parseElevation(elev))
            setEditing(false)
          }}
        >
          <input aria-label="Peak name" value={name} onChange={(e) => setName(e.target.value)} />
          <input
            aria-label="Elevation in metres (optional)"
            className="elev"
            inputMode="numeric"
            placeholder="m"
            value={elev}
            onChange={(e) => setElev(e.target.value)}
          />
          <button type="submit" disabled={!name.trim()}>
            Save
          </button>
        </form>
      ) : (
        <div className="detail-head">
          <div>
            <h2>
              {peak.name}
              {kgp && <KgpBadge done={ascents.length > 0} />}
            </h2>
            {peak.elevation !== undefined && <div className="muted">{peak.elevation} m</div>}
          </div>
          <button className="link" onClick={() => setEditing(true)}>
            Edit
          </button>
        </div>
      )}

      <div className="big-count">
        <span>{ascents.length}</span>
        <span className="muted">{ascents.length === 1 ? 'ascent' : 'ascents'}</span>
      </div>

      <button className="plus wide" onClick={(e) => onClimb(undefined, e.currentTarget)}>
        <PixelIcon name="flag" /> +1 today
      </button>

      <form
        className="past"
        onSubmit={(e) => {
          e.preventDefault()
          if (!date) return
          // Noon local time keeps the calendar day stable across time zones.
          onClimb(new Date(`${date}T12:00:00`), e.currentTarget.querySelector('button[type=submit]') ?? undefined)
        }}
      >
        <label>
          Log an earlier ascent
          <input type="date" value={date} max={todayInput()} onChange={(e) => setDate(e.target.value)} />
        </label>
        <button type="submit">Add</button>
      </form>

      <label className="kgp-link">
        Korona Gór Polski
        <select
          value={peak.kgpId ?? ''}
          onChange={(e) => onSetKgp(e.target.value || undefined)}
          aria-label="Korona Gór Polski peak"
        >
          <option value="">{autoMatch ? `Auto: ${autoMatch.name}` : 'Auto: no match by name'}</option>
          <option value={KGP_NONE}>Not a KGP peak</option>
          {KGP_PEAKS.map((k) => (
            <option key={k.id} value={k.id}>
              {k.name} ({k.range})
            </option>
          ))}
        </select>
      </label>

      <h3>History</h3>
      {ascents.length === 0 ? (
        <p className="empty">No ascents yet.</p>
      ) : (
        <ul className="history">
          {ascents.map((a) => (
            <li key={a.id}>
              <span>{fmtDate(a.date)}</span>
              <button
                className="link danger"
                onClick={() => {
                  if (confirm(`Remove the ascent on ${fmtDate(a.date)}?`)) onRemoveAscent(a.id)
                }}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <button
        className="link danger delete-peak"
        onClick={() => {
          if (confirm(`Delete ${peak.name} and all ${ascents.length} of its ascents?`)) onDelete()
        }}
      >
        Delete peak
      </button>
    </section>
  )
}

function KgpBadge({ done }: { done: boolean }) {
  return done ? (
    <span className="kgp-badge done" title="Korona Gór Polski: reached">
      <PixelIcon name="crown" /> KGP
    </span>
  ) : (
    <span className="kgp-badge" title="Korona Gór Polski: not reached yet">
      KGP
    </span>
  )
}

function KgpCard({ done, total, onOpen }: { done: number; total: number; onOpen: () => void }) {
  return (
    <button className="kgp-card" onClick={onOpen} aria-label={`Korona Gór Polski: ${done} of ${total} reached. Show list`}>
      <span className="kgp-card-head">
        <span>
          <PixelIcon name="crown" className="gold" /> Korona Gór Polski
        </span>
        <strong>
          {done}/{total} ›
        </strong>
      </span>
      <Progress done={done} total={total} />
    </button>
  )
}

const Progress = ({ done, total }: { done: number; total: number }) => (
  <span className="kgp-bar" aria-hidden="true">
    {Array.from({ length: total }, (_, i) => (
      <span key={i} className={i < done ? 'on' : undefined} />
    ))}
  </span>
)

function KgpView({
  progress,
  onOpen,
  onAdd,
}: {
  progress: ReturnType<typeof kgpProgress>
  onOpen: (peakId: string) => void
  onAdd: (k: KgpPeak) => void
}) {
  const remaining = progress.items.filter((i) => !i.firstReached)
  const reached = progress.items
    .filter((i) => i.firstReached)
    .sort((a, b) => a.firstReached!.localeCompare(b.firstReached!))
  return (
    <section className="kgp">
      <h2>
        <PixelIcon name="crown" className="gold" /> Korona Gór Polski
      </h2>
      <div className="big-count">
        <span>
          {progress.done}/{progress.total}
        </span>
        <span className="muted">peaks reached</span>
      </div>
      <Progress done={progress.done} total={progress.total} />
      {progress.done === progress.total && <p className="kgp-complete">
          <PixelIcon name="crown" /> Crown complete. Congratulations!
        </p>}

      {remaining.length > 0 && (
        <>
          <h3>Remaining ({remaining.length})</h3>
          <ul className="kgp-list">
            {remaining.map(({ kgp, peaks }) => (
              <li key={kgp.id}>
                <span className="kgp-item">
                  <span className="peak-name">{kgp.name}</span>
                  <span className="muted">
                    {kgp.elevation} m · {kgp.range}
                  </span>
                </span>
                {peaks.length ? (
                  <button className="link" onClick={() => onOpen(peaks[0].id)}>
                    Open
                  </button>
                ) : (
                  <button className="link" onClick={() => onAdd(kgp)} aria-label={`Add ${kgp.name} to my peaks`}>
                    + Add to my peaks
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      {reached.length > 0 && (
        <>
          <h3>Reached ({reached.length})</h3>
          <ul className="kgp-list">
            {reached.map(({ kgp, peaks, firstReached }) => (
              <li key={kgp.id}>
                <button className="kgp-item" onClick={() => onOpen(peaks[0].id)}>
                  <span className="peak-name">
                    <PixelIcon name="crown" className="gold" /> {kgp.name}
                  </span>
                  <span className="muted">
                    {kgp.elevation} m · {kgp.range} · first {fmtDate(firstReached!)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="muted hint">
        Your peaks count automatically when the name matches. To link a peak by hand, open it and pick its KGP
        peak.
      </p>
    </section>
  )
}
