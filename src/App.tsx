import { useEffect, useMemo, useRef, useState } from 'react'
import {
  addAscent,
  addPeak,
  makeAscent,
  ascentsFor,
  countFor,
  removeAscent,
  removePeak,
  updatePeak,
  type Peak,
} from './model'
import { useAppData } from './useAppData'

interface Toast {
  ascentId: string
  message: string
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
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)

  const showUndo = (t: Toast) => {
    window.clearTimeout(toastTimer.current)
    setToast(t)
    toastTimer.current = window.setTimeout(() => setToast(null), UNDO_MS)
  }

  const climb = (peak: Peak, date?: Date) => {
    const ascent = makeAscent(peak.id, date)
    update((d) => addAscent(d, ascent))
    showUndo({ ascentId: ascent.id, message: `+1 on ${peak.name}` })
  }

  const undo = () => {
    if (!toast) return
    const id = toast.ascentId
    update((d) => removeAscent(d, id))
    window.clearTimeout(toastTimer.current)
    setToast(null)
  }

  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  const selected = data.peaks.find((p) => p.id === selectedId) ?? null
  const totalAscents = data.ascents.length

  return (
    <div className="app">
      <header className="topbar">
        {selected ? (
          <button className="link" onClick={() => setSelectedId(null)} aria-label="Back to all peaks">
            ‹ Peaks
          </button>
        ) : (
          <h1>Peaks Counter</h1>
        )}
        {!selected && (
          <span className="muted">
            {data.peaks.length} peaks · {totalAscents} ascents
          </span>
        )}
      </header>

      <main>
        {selected ? (
          <PeakDetail
            key={selected.id}
            peak={selected}
            data={data}
            onClimb={(date) => climb(selected, date)}
            onRemoveAscent={(id) => update((d) => removeAscent(d, id))}
            onSave={(name, elev) => update((d) => updatePeak(d, selected.id, name, elev))}
            onDelete={() => {
              update((d) => removePeak(d, selected.id))
              setSelectedId(null)
            }}
          />
        ) : (
          <>
            <AddPeakForm onAdd={(name, elev) => update((d) => addPeak(d, name, elev))} />
            <PeakList
              peaks={data.peaks}
              countOf={(id) => countFor(data, id)}
              onClimb={(p) => climb(p)}
              onOpen={(p) => setSelectedId(p.id)}
            />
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
  onClimb,
  onOpen,
}: {
  peaks: Peak[]
  countOf: (id: string) => number
  onClimb: (p: Peak) => void
  onOpen: (p: Peak) => void
}) {
  const sorted = useMemo(() => [...peaks].sort((a, b) => a.name.localeCompare(b.name)), [peaks])
  if (!sorted.length) {
    return <p className="empty">No peaks yet. Add the first one above.</p>
  }
  return (
    <ul className="peaks">
      {sorted.map((p) => (
        <li key={p.id} className="peak">
          <button className="peak-info" onClick={() => onOpen(p)}>
            <span className="peak-name">{p.name}</span>
            {p.elevation !== undefined && <span className="muted">{p.elevation} m</span>}
          </button>
          <span className="count" aria-label={`${countOf(p.id)} ascents`}>
            {countOf(p.id)}
          </span>
          <button className="plus" onClick={() => onClimb(p)} aria-label={`Add ascent of ${p.name}`}>
            +1
          </button>
        </li>
      ))}
    </ul>
  )
}

function PeakDetail({
  peak,
  data,
  onClimb,
  onRemoveAscent,
  onSave,
  onDelete,
}: {
  peak: Peak
  data: Parameters<typeof ascentsFor>[0]
  onClimb: (date?: Date) => void
  onRemoveAscent: (id: string) => void
  onSave: (name: string, elevation?: number) => void
  onDelete: () => void
}) {
  const ascents = ascentsFor(data, peak.id)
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
            <h2>{peak.name}</h2>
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

      <button className="plus wide" onClick={() => onClimb()}>
        +1 today
      </button>

      <form
        className="past"
        onSubmit={(e) => {
          e.preventDefault()
          if (!date) return
          // Noon local time keeps the calendar day stable across time zones.
          onClimb(new Date(`${date}T12:00:00`))
        }}
      >
        <label>
          Log an earlier ascent
          <input type="date" value={date} max={todayInput()} onChange={(e) => setDate(e.target.value)} />
        </label>
        <button type="submit">Add</button>
      </form>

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
