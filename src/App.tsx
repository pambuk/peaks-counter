import { useEffect, useMemo, useRef, useState } from 'react'
import { useHistoryView } from './useHistoryView'
import {
  addAlbum,
  addAscent,
  addPeak,
  albumsFor,
  normalizeAlbumUrl,
  removeAlbum,
  makeAscent,
  ascentsFor,
  countFor,
  lastClimbed,
  lastLogged,
  removeAscent,
  removePeak,
  setAscentNote,
  setPeakKgp,
  sortByLastClimbed,
  updatePeak,
  type AppData,
  type Ascent,
  type Peak,
  type PhotoAlbum,
} from './model'
import { canShareBackup, downloadBackup, mergeData, parseBackup, shareBackup } from './backup'
import { backedUp, backupStatus, loadBackupMeta, saveBackupMeta, snoozed, type BackupMeta, type BackupStatus } from './backupReminder'
import { requestPersistentStorage } from './storage'
import { useAppData } from './useAppData'
import { DamagedCopies, RecoveryScreen } from './Recovery'
import { PixelIcon, PixelLandscape } from './PixelArt'
import { burstFrom } from './confetti'
import { findDuplicate, KGP_NONE, KGP_PEAKS, kgpFor, kgpProgress, matchKgpByName, suggestKgp, type KgpPeak } from './kgp'
import { I18nContext, makeI18n, useI18n } from './i18n'
import { TimelineButton, TimelineView } from './Timeline'
import { useSettings, type Lang, type Settings, type Theme } from './settings'

interface Toast {
  message: string
  undo?: () => void
}

const UNDO_MS = 6000

const parseElevation = (s: string): number | undefined => {
  const n = Number(s.replace(',', '.'))
  return s.trim() && Number.isFinite(n) ? n : undefined
}

const todayInput = () => {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}

export default function App() {
  const { data, damage, update, recover } = useAppData()
  const [settings, updateSettings] = useSettings()
  const i18n = useMemo(() => makeI18n(settings.lang), [settings.lang])
  const { t, count, fmtDate } = i18n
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
    const kgp = settings.kgp ? kgpFor(peak) : undefined
    const before = kgp ? kgpProgress(data) : undefined
    const newKgp = kgp && !before?.items.find((i) => i.kgp.id === kgp.id)?.firstReached
    update((d) => addAscent(d, ascent))
    askPersist()
    burstFrom(from, { big: Boolean(newKgp) })
    showUndo({
      message: newKgp ? t.newKgpToast(kgp.name, before!.done + 1, before!.total) : t.plusToast(peak.name),
      undo: () => update((d) => removeAscent(d, ascent.id)),
    })
  }

  const unclimb = (peak: Peak) => {
    const ascent = lastLogged(data, peak.id)
    if (!ascent) return
    update((d) => removeAscent(d, ascent.id))
    showUndo({
      message: t.minusToast(peak.name, fmtDate(ascent.date)),
      undo: () => update((d) => addAscent(d, ascent)),
    })
  }

  const showMessage = (message: string) => showUndo({ message })

  const undo = () => {
    if (!toast?.undo) return
    toast.undo()
    window.clearTimeout(toastTimer.current)
    setToast(null)
  }

  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  // Ask the browser to keep our data. Chrome answers on its own (no prompt) and is likelier to say yes once
  // the app is installed or used a lot, so ask again after each climb and on install until it agrees.
  const [persisted, setPersisted] = useState<boolean | undefined>(undefined)
  const persistedRef = useRef(persisted)
  persistedRef.current = persisted
  const askPersist = () => {
    if (persistedRef.current !== true) void requestPersistentStorage().then(setPersisted)
  }
  useEffect(() => {
    askPersist()
    window.addEventListener('appinstalled', askPersist)
    return () => window.removeEventListener('appinstalled', askPersist)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const [backupMeta, setBackupMeta] = useState<BackupMeta>(loadBackupMeta)
  const changeBackupMeta = (meta: BackupMeta) => {
    saveBackupMeta(meta)
    setBackupMeta(meta)
  }
  const backup = useMemo(() => backupStatus(data, backupMeta), [data, backupMeta])
  const shareable = useMemo(canShareBackup, [])

  /** Shares (or saves) a backup; remembers it unless the user closed the share sheet. */
  const doBackup = async (how: 'share' | 'file'): Promise<string | null> => {
    let message = t.backupSaved
    if (how === 'share') {
      const result = await shareBackup(data)
      if (result === 'cancelled') return null
      if (result === 'shared') message = t.backupShared
      else {
        downloadBackup(data)
        message = t.shareFailed
      }
    } else {
      downloadBackup(data)
    }
    changeBackupMeta(backedUp(data))
    return message
  }

  const selectedId = view.kind === 'peak' ? view.id : null
  const showKgp = view.kind === 'kgp' && settings.kgp
  const showTimeline = view.kind === 'timeline'
  const showSettings = view.kind === 'settings'
  const selected = data.peaks.find((p) => p.id === selectedId) ?? null
  const sortedPeaks = useMemo(() => sortByLastClimbed(data, settings.lang), [data, settings.lang])
  const totalAscents = data.ascents.length
  const kgp = useMemo(() => kgpProgress(data), [data])
  const kgpDone = useMemo(() => new Set(kgp.items.filter((i) => i.firstReached).map((i) => i.kgp.id)), [kgp])
  const subview = selected || showKgp || showTimeline || showSettings

  const openPeak = (id: string) => go({ kind: 'peak', id })

  if (damage) {
    return (
      <I18nContext.Provider value={i18n}>
        <RecoveryScreen
          damage={damage}
          lastBackupAt={backupMeta.lastAt}
          onRecover={(next, message) => {
            recover(next)
            home()
            if (message) showMessage(message)
          }}
        />
      </I18nContext.Provider>
    )
  }

  return (
    <I18nContext.Provider value={i18n}>
    <div className="app">
      <header className={subview ? 'topbar compact' : 'topbar'}>
        <PixelLandscape compact={!!subview} />
        <div className="topbar-row">
          {subview ? (
            <button className="link" onClick={home} aria-label={t.backToPeaksLabel}>
              {t.backToPeaks}
            </button>
          ) : (
            <h1>{t.appTitle}</h1>
          )}
          {!subview && (
            <span className="muted">
              {count(data.peaks.length, t.peaks)} · {count(totalAscents, t.ascents)}
            </span>
          )}
        </div>
        {!subview && (
          <button className="settings-btn" onClick={() => go({ kind: 'settings' })} aria-label={t.settings} title={t.settings}>
            <PixelIcon name="gear" />
          </button>
        )}
      </header>

      <main>
        {selected ? (
          <PeakDetail
            key={selected.id}
            peak={selected}
            data={data}
            kgpOn={settings.kgp}
            onClimb={(date, from) => climb(selected, date, from)}
            onUnclimb={() => unclimb(selected)}
            onRemoveAscent={(id) => update((d) => removeAscent(d, id))}
            onSetNote={(id, note) => update((d) => setAscentNote(d, id, note))}
            onSave={(name, elev) => update((d) => updatePeak(d, selected.id, name, elev))}
            onSetKgp={(id) => update((d) => setPeakKgp(d, selected.id, id))}
            onAddAlbum={(url, title, ascentId) => update((d) => addAlbum(d, selected.id, url, title, ascentId))}
            onRemoveAlbum={(id) => update((d) => removeAlbum(d, selected.id, id))}
            onDelete={() => {
              update((d) => removePeak(d, selected.id))
              back()
            }}
          />
        ) : showSettings ? (
          <>
            <SettingsView settings={settings} onChange={updateSettings} />
            <BackupSection
              data={data}
              lastAt={backupMeta.lastAt}
              persisted={persisted}
              shareable={shareable}
              onBackup={doBackup}
              onImport={(fn) => update(fn)}
            />
            <DamagedCopies />
          </>
        ) : showTimeline ? (
          <TimelineView data={data} onOpen={openPeak} />
        ) : showKgp ? (
          <KgpView
            progress={kgp}
            onOpen={openPeak}
            onAdd={(k) => update((d) => addPeak(d, k.name, k.elevation))}
          />
        ) : (
          <>
            {backup.remind && (
              <BackupNudge
                status={backup}
                lastAt={backupMeta.lastAt}
                onBackup={() => void doBackup(shareable ? 'share' : 'file').then((m) => m && showMessage(m))}
                onLater={() => changeBackupMeta(snoozed(backupMeta))}
              />
            )}
            {settings.kgp && <KgpCard done={kgp.done} total={kgp.total} onOpen={() => go({ kind: 'kgp' })} />}
            {totalAscents > 0 && <TimelineButton onOpen={() => go({ kind: 'timeline' })} />}
            <AddPeakForm
              peaks={data.peaks}
              kgpOn={settings.kgp}
              countOf={(id) => countFor(data, id)}
              onAdd={(name, elev) => update((d) => addPeak(d, name, elev))}
              onOpen={openPeak}
            />
            <PeakList
              peaks={sortedPeaks}
              countOf={(id) => countFor(data, id)}
              lastOf={(id) => lastClimbed(data, id)}
              kgpState={(p) => {
                const k = settings.kgp ? kgpFor(p) : undefined
                return k ? (kgpDone.has(k.id) ? 'done' : 'todo') : undefined
              }}
              onClimb={(p, from) => climb(p, undefined, from)}
              onOpen={(p) => openPeak(p.id)}
            />
          </>
        )}
      </main>

      {toast && (
        <div className="toast" role="status">
          <span>{toast.message}</span>
          {toast.undo && <button onClick={undo}>{t.undo}</button>}
        </div>
      )}
    </div>
    </I18nContext.Provider>
  )
}

function Choice<T extends string>({
  name,
  value,
  options,
  onChange,
}: {
  name: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="choice">
      {options.map((o) => (
        <label key={o.value} className={o.value === value ? 'on' : undefined}>
          <input type="radio" name={name} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} />
          {o.label}
        </label>
      ))}
    </div>
  )
}

function SettingsView({ settings, onChange }: { settings: Settings; onChange: (patch: Partial<Settings>) => void }) {
  const { t } = useI18n()
  return (
    <section className="settings">
      <h2>{t.settings}</h2>

      <fieldset>
        <legend>{t.language}</legend>
        <Choice<Lang>
          name="lang"
          value={settings.lang}
          onChange={(lang) => onChange({ lang })}
          options={[
            { value: 'pl', label: 'Polski' },
            { value: 'en', label: 'English' },
          ]}
        />
      </fieldset>

      <fieldset>
        <legend>{t.theme}</legend>
        <Choice<Theme>
          name="theme"
          value={settings.theme}
          onChange={(theme) => onChange({ theme })}
          options={[
            { value: 'auto', label: t.themeAuto },
            { value: 'light', label: t.themeLight },
            { value: 'dark', label: t.themeDark },
          ]}
        />
        {settings.theme === 'auto' && <p className="muted">{t.themeAutoHelp}</p>}
      </fieldset>

      <label className="switch-row">
        <span>
          <span className="switch-label">
            <PixelIcon name="crown" className="gold" /> {t.kgpToggle}
          </span>
          <span className="muted">{t.kgpToggleHelp}</span>
        </span>
        <input
          type="checkbox"
          role="switch"
          className="switch"
          checked={settings.kgp}
          onChange={(e) => onChange({ kgp: e.target.checked })}
        />
      </label>
    </section>
  )
}

function BackupNudge({
  status,
  lastAt,
  onBackup,
  onLater,
}: {
  status: BackupStatus
  lastAt?: string
  onBackup: () => void
  onLater: () => void
}) {
  const { t, count, fmtDate } = useI18n()
  const things = [
    status.newClimbs ? count(status.newClimbs, t.ascents) : null,
    status.newPeaks ? count(status.newPeaks, t.peaks) : null,
  ]
    .filter(Boolean)
    .join(` ${t.and} `)
  return (
    <section className="nudge" role="status">
      <p className="nudge-title">
        <PixelIcon name="disk" /> {t.nudgeTitle}
      </p>
      <p className="nudge-text">{lastAt ? t.nudgeSince(fmtDate(lastAt), things) : t.nudgeNever(things)}</p>
      <div className="nudge-actions">
        <button className="nudge-go" onClick={onBackup}>
          {t.backUpNow}
        </button>
        <button className="link" onClick={onLater}>
          {t.later}
        </button>
      </div>
    </section>
  )
}

function BackupSection({
  data,
  lastAt,
  persisted,
  shareable,
  onBackup,
  onImport,
}: {
  data: AppData
  lastAt?: string
  persisted?: boolean
  shareable: boolean
  onBackup: (how: 'share' | 'file') => Promise<string | null>
  onImport: (fn: (d: AppData) => AppData) => void
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<{ name: string; data: AppData } | null>(null)
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null)
  const { t, count, fmtDate } = useI18n()

  const backupTo = async (how: 'share' | 'file') => {
    const message = await onBackup(how)
    if (message) setStatus({ text: message })
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setStatus(null)
    const result = parseBackup(await file.text())
    if (!result.ok) {
      setPending(null)
      setStatus({ text: t.backupErrors[result.error], error: true })
      return
    }
    setPending({ name: file.name, data: result.data })
  }

  const merge = () => {
    if (!pending) return
    const { stats } = mergeData(data, pending.data)
    onImport((d) => mergeData(d, pending.data).data)
    const albums = stats.albumsAdded ? t.mergedAlbums(count(stats.albumsAdded, t.albums)) : ''
    const notes = stats.notesAdded ? t.mergedNotes(stats.notesAdded) : ''
    setStatus({ text: t.merged(count(stats.peaksAdded, t.peaks), count(stats.ascentsAdded, t.ascents)) + albums + notes })
    setPending(null)
  }

  const replace = () => {
    if (!pending) return
    if (!confirm(t.replaceConfirm(count(data.peaks.length, t.peaks)))) return
    const incoming = pending.data
    onImport(() => incoming)
    setStatus({ text: t.restored(count(incoming.peaks.length, t.peaks), count(incoming.ascents.length, t.ascents)) })
    setPending(null)
  }

  return (
    <section className="backup">
      <h3>{t.backup}</h3>
      <p className="muted">{t.backupIntro}</p>
      <p className="muted">
        <PixelIcon name="disk" /> {lastAt ? t.lastBackup(fmtDate(lastAt)) : t.noBackupYet}
      </p>
      {persisted !== undefined && (
        <p className={persisted ? 'muted persist-ok' : 'muted persist-warn'}>
          {persisted ? '✓ ' : '! '}
          {persisted ? t.persistedYes : t.persistedNo}
        </p>
      )}
      <div className="backup-actions">
        <button className="link" onClick={() => void backupTo('file')} disabled={!data.peaks.length}>
          {t.saveFile}
        </button>
        <button className="link" onClick={() => fileInput.current?.click()}>
          {t.importFile}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json,text/plain,.txt"
          hidden
          onChange={(e) => {
            void onFile(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </div>
      {shareable && (
        <div className="share-row">
          <button className="share-btn" onClick={() => void backupTo('share')} disabled={!data.peaks.length}>
            {t.shareBackup}
          </button>
        </div>
      )}
      {pending && (
        <div className="backup-confirm" role="dialog" aria-label={t.importDialog}>
          <p>
            <strong>{pending.name}</strong> {t.fileHas} {count(pending.data.peaks.length, t.peaks)} {t.and}{' '}
            {count(pending.data.ascents.length, t.ascents)}.
          </p>
          <div className="backup-actions">
            <button onClick={merge}>{t.merge}</button>
            <button className="danger" onClick={replace}>
              {t.replaceAll}
            </button>
            <button className="link" onClick={() => setPending(null)}>
              {t.cancel}
            </button>
          </div>
          <p className="muted">{t.mergeHelp}</p>
        </div>
      )}
      {shareable && <p className="muted">{t.shareHelp}</p>}
      {status && (
        <p className={status.error ? 'backup-status error' : 'backup-status'} role="status">
          {status.text}
        </p>
      )}
    </section>
  )
}

function AddPeakForm({
  peaks,
  kgpOn,
  countOf,
  onAdd,
  onOpen,
}: {
  peaks: Peak[]
  kgpOn: boolean
  countOf: (id: string) => number
  onAdd: (name: string, elevation?: number) => void
  onOpen: (id: string) => void
}) {
  const [name, setName] = useState('')
  const [elev, setElev] = useState('')
  // The suggestion that filled the form, until the name is changed to something else.
  const [picked, setPicked] = useState<KgpPeak | null>(null)
  const elevInput = useRef<HTMLInputElement>(null)
  const { t, count } = useI18n()

  const duplicate = findDuplicate(peaks, name)
  const suggestions = (kgpOn && !picked ? suggestKgp(name) : [])
    .map((kgp) => ({ kgp, existing: findDuplicate(peaks, kgp.name) }))
    // The duplicate warning already offers this one.
    .filter(({ existing }) => !existing || existing.id !== duplicate?.id)

  const changeName = (next: string) => {
    setName(next)
    if (picked && matchKgpByName(next)?.id !== picked.id) {
      // Now a different peak, so don't leave the suggested height behind.
      if (elev === String(picked.elevation)) setElev('')
      setPicked(null)
    }
  }

  const pick = (kgp: KgpPeak) => {
    setName(kgp.name)
    setElev(String(kgp.elevation))
    setPicked(kgp)
    // The tapped row disappears; keep keyboard focus in the form.
    elevInput.current?.focus()
  }

  const add = () => {
    if (!name.trim()) return
    onAdd(name, parseElevation(elev))
    setName('')
    setElev('')
    setPicked(null)
  }

  return (
    <div className="add-peak">
      <form
        className="add-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (!duplicate) add()
        }}
      >
        <input
          aria-label={t.peakName}
          placeholder={t.addPeakPlaceholder}
          autoComplete="off"
          value={name}
          onChange={(e) => changeName(e.target.value)}
        />
        <input
          ref={elevInput}
          aria-label={t.elevationLabel}
          placeholder="m"
          inputMode="numeric"
          className="elev"
          value={elev}
          onChange={(e) => setElev(e.target.value)}
        />
        <button type="submit" disabled={!name.trim() || Boolean(duplicate)}>
          {t.add}
        </button>
      </form>
      <div role="status">
        {duplicate && (
          <div className="duplicate">
            <p>{t.duplicatePeak(duplicate.name, count(countOf(duplicate.id), t.ascents))}</p>
            <div className="duplicate-actions">
              <button className="duplicate-open" onClick={() => onOpen(duplicate.id)}>
                {t.open}
              </button>
              <button className="link" onClick={add}>
                {t.addAnyway}
              </button>
            </div>
          </div>
        )}
      </div>
      {suggestions.length > 0 && (
        <ul className="suggestions" aria-label={t.suggestions}>
          {suggestions.map(({ kgp, existing }) => (
            <li key={kgp.id}>
              <button onClick={() => (existing ? onOpen(existing.id) : pick(kgp))}>
                <span className="suggestion-name">
                  <PixelIcon name="crown" className="gold" /> {kgp.name}
                </span>
                <span className="muted">{existing ? t.onYourList : `${kgp.elevation} m`}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function PeakList({
  peaks,
  countOf,
  lastOf,
  kgpState,
  onClimb,
  onOpen,
}: {
  peaks: Peak[]
  countOf: (id: string) => number
  lastOf: (id: string) => string | undefined
  kgpState: (p: Peak) => 'done' | 'todo' | undefined
  onClimb: (p: Peak, from: Element) => void
  onOpen: (p: Peak) => void
}) {
  const { t, count, fmtDate } = useI18n()
  if (!peaks.length) {
    return <p className="empty">{t.noPeaks}</p>
  }
  return (
    <>
      <ul className="peaks">
        {peaks.map((p) => {
          const n = countOf(p.id)
          const last = lastOf(p.id)
          const kgp = kgpState(p)
          return (
            <li key={p.id} className="peak">
              <button className="peak-info" onClick={() => onOpen(p)} aria-label={t.showAscents(p.name)}>
                <span className="peak-name">
                  {p.name}
                  {kgp && <KgpBadge done={kgp === 'done'} />}
                </span>
                <span className="muted">
                  {[p.elevation !== undefined ? `${p.elevation} m` : null, last ? t.last(fmtDate(last)) : null]
                    .filter((part): part is string => Boolean(part))
                    // Keep "1257 m" and "last Nov 27, 2026" whole; only break between them.
                    .map((part) => part.replace(/ /g, '\u00a0'))
                    .join(' · ')}
                </span>
              </button>
              <span className="count" aria-label={count(n, t.ascents)}>
                {n}
              </span>
              <button className="plus" onClick={(e) => onClimb(p, e.currentTarget)} aria-label={t.addAscentLabel(p.name)}>
                +1
              </button>
            </li>
          )
        })}
      </ul>
      <p className="muted hint">{t.listHint}</p>
    </>
  )
}

function PeakDetail({
  peak,
  data,
  kgpOn,
  onClimb,
  onUnclimb,
  onRemoveAscent,
  onSetNote,
  onSave,
  onSetKgp,
  onAddAlbum,
  onRemoveAlbum,
  onDelete,
}: {
  peak: Peak
  data: Parameters<typeof ascentsFor>[0]
  kgpOn: boolean
  onClimb: (date?: Date, from?: Element) => void
  onUnclimb: () => void
  onRemoveAscent: (id: string) => void
  onSetNote: (ascentId: string, note: string) => void
  onSave: (name: string, elevation?: number) => void
  onSetKgp: (kgpId: string | undefined) => void
  onAddAlbum: (url: string, title?: string, ascentId?: string) => void
  onRemoveAlbum: (id: string) => void
  onDelete: () => void
}) {
  const { t, word, count, fmtDate } = useI18n()
  const ascents = ascentsFor(data, peak.id)
  const albums = albumsFor(data, peak)
  const kgp = kgpOn ? kgpFor(peak) : undefined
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
          <input aria-label={t.peakName} value={name} onChange={(e) => setName(e.target.value)} />
          <input
            aria-label={t.elevationLabel}
            className="elev"
            inputMode="numeric"
            placeholder="m"
            value={elev}
            onChange={(e) => setElev(e.target.value)}
          />
          <button type="submit" disabled={!name.trim()}>
            {t.save}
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
            {t.edit}
          </button>
        </div>
      )}

      <div className="big-count">
        <span>{ascents.length}</span>
        <span className="muted">{word(ascents.length, t.ascents)}</span>
      </div>

      <div className="climb-row">
        {ascents.length > 0 && (
          <button className="minus" onClick={onUnclimb} aria-label={t.removeLastLabel(peak.name)}>
            −1
          </button>
        )}
        <button className="plus wide" onClick={(e) => onClimb(undefined, e.currentTarget)}>
          <PixelIcon name="flag" /> {t.plusToday}
        </button>
      </div>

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
          {t.logEarlier}
          <input type="date" value={date} max={todayInput()} onChange={(e) => setDate(e.target.value)} />
        </label>
        <button type="submit">{t.add}</button>
      </form>

      {kgpOn && (
        <label className="kgp-link">
          Korona Gór Polski
          <select
            value={peak.kgpId ?? ''}
            onChange={(e) => onSetKgp(e.target.value || undefined)}
            aria-label={t.kgpSelectLabel}
          >
            <option value="">{autoMatch ? t.kgpAuto(autoMatch.name) : t.kgpAutoNone}</option>
            <option value={KGP_NONE}>{t.kgpNone}</option>
            {KGP_PEAKS.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name} ({k.range})
              </option>
            ))}
          </select>
        </label>
      )}

      <h3>{t.history}</h3>
      {ascents.length === 0 ? (
        <p className="empty">{t.noAscents}</p>
      ) : (
        <ul className="history">
          {ascents.map((a) => (
            <HistoryItem
              key={a.id}
              ascent={a}
              albums={albums.filter((x) => x.album.ascentId === a.id).map((x) => x.album)}
              onRemove={() => onRemoveAscent(a.id)}
              onSetNote={(note) => onSetNote(a.id, note)}
            />
          ))}
        </ul>
      )}

      <AlbumsSection
        albums={albums}
        ascents={ascents}
        onAdd={onAddAlbum}
        onRemove={onRemoveAlbum}
      />

      <button
        className="link danger delete-peak"
        onClick={() => {
          if (confirm(t.deletePeakConfirm(peak.name, count(ascents.length, t.ascents)))) onDelete()
        }}
      >
        {t.deletePeak}
      </button>
    </section>
  )
}

/** One visit in a peak's history: date, linked albums, and an optional note edited in place. */
function HistoryItem({
  ascent,
  albums,
  onRemove,
  onSetNote,
}: {
  ascent: Ascent
  albums: PhotoAlbum[]
  onRemove: () => void
  onSetNote: (note: string) => void
}) {
  const { t, fmtDate } = useI18n()
  const [draft, setDraft] = useState<string | null>(null)
  const date = fmtDate(ascent.date)

  return (
    <li>
      <div className="history-row">
        <span className="history-date">
          {date}
          {albums.map((album) => (
            <a
              key={album.id}
              className="album-mini"
              href={album.url}
              target="_blank"
              rel="noopener noreferrer"
              title={album.title ?? t.photosFrom(date)}
              aria-label={album.title ?? t.photosFrom(date)}
            >
              <PixelIcon name="camera" />
            </a>
          ))}
        </span>
        <span className="history-actions">
          {draft === null && (
            <button
              className="link"
              onClick={() => setDraft(ascent.note ?? '')}
              aria-label={ascent.note ? t.editNoteLabel(date) : t.addNoteLabel(date)}
            >
              {ascent.note ? t.edit : t.addNote}
            </button>
          )}
          <button
            className="link danger"
            onClick={() => {
              if (confirm(t.removeAscentConfirm(date))) onRemove()
            }}
          >
            {t.remove}
          </button>
        </span>
      </div>
      {draft !== null ? (
        <form
          className="note-form"
          onSubmit={(e) => {
            e.preventDefault()
            onSetNote(draft)
            setDraft(null)
          }}
        >
          <textarea
            autoFocus
            rows={3}
            aria-label={t.noteLabel(date)}
            placeholder={t.notePlaceholder}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <div className="note-form-actions">
            <button type="submit">{t.save}</button>
            <button type="button" className="link" onClick={() => setDraft(null)}>
              {t.cancel}
            </button>
          </div>
        </form>
      ) : (
        ascent.note && <p className="history-note">{ascent.note}</p>
      )}
    </li>
  )
}

/** What to call an album that has no name: "Google Photos album" for Google links, else the site's name. */
function albumLabel(album: PhotoAlbum, googlePhotos: string): string {
  if (album.title) return album.title
  try {
    const host = new URL(album.url).hostname.replace(/^www\./, '')
    return /(^|\.)photos\.(app\.goo\.gl|google\.com)$/.test(host) || host === 'goo.gl' ? googlePhotos : host
  } catch {
    return album.url
  }
}

function AlbumsSection({
  albums,
  ascents,
  onAdd,
  onRemove,
}: {
  albums: { album: PhotoAlbum; date?: string }[]
  ascents: { id: string; date: string }[]
  onAdd: (url: string, title?: string, ascentId?: string) => void
  onRemove: (id: string) => void
}) {
  const { t, fmtDate } = useI18n()
  const [open, setOpen] = useState(false)
  const [url, setUrl] = useState('')
  const [title, setTitle] = useState('')
  // Albums usually get made right after a hike, so the latest visit is the likely one.
  const [visit, setVisit] = useState(ascents[0]?.id ?? '')
  const [error, setError] = useState<string | null>(null)

  const submit = () => {
    const href = normalizeAlbumUrl(url)
    if (!href) return setError(t.albumInvalid)
    if (albums.some((a) => a.album.url === href)) return setError(t.albumExists)
    onAdd(href, title, visit || undefined)
    setUrl('')
    setTitle('')
    setError(null)
    setOpen(false)
  }

  return (
    <section className="albums">
      <h3>{t.photoAlbums}</h3>
      {albums.length === 0 && !open && <p className="muted">{t.noAlbums}</p>}
      {albums.length > 0 && (
        <ul className="album-list">
          {albums.map(({ album, date }) => {
            const label = albumLabel(album, t.googlePhotosAlbum)
            return (
              <li key={album.id}>
                <a className="album-link" href={album.url} target="_blank" rel="noopener noreferrer">
                  <PixelIcon name="camera" />
                  <span>
                    <span className="album-name">{label}</span>
                    {date && <span className="muted album-date">{fmtDate(date)}</span>}
                  </span>
                </a>
                <button
                  className="link danger"
                  onClick={() => {
                    if (confirm(t.removeAlbumConfirm(label))) onRemove(album.id)
                  }}
                >
                  {t.remove}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {open ? (
        <form
          className="album-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          <label>
            {t.albumLink}
            <input
              type="url"
              inputMode="url"
              autoFocus
              placeholder={t.albumLinkPlaceholder}
              value={url}
              onChange={(e) => {
                setUrl(e.target.value)
                setError(null)
              }}
            />
          </label>
          <label>
            {t.albumTitle}
            <input placeholder={t.albumTitlePlaceholder} value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          {ascents.length > 0 && (
            <label>
              {t.albumVisit}
              <select value={visit} onChange={(e) => setVisit(e.target.value)}>
                <option value="">{t.albumNoVisit}</option>
                {ascents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {fmtDate(a.date)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {error && (
            <p className="backup-status error" role="alert">
              {error}
            </p>
          )}
          <div className="album-form-actions">
            <button type="submit" disabled={!url.trim()}>
              {t.save}
            </button>
            <button type="button" className="link" onClick={() => setOpen(false)}>
              {t.cancel}
            </button>
          </div>
        </form>
      ) : (
        <button
          className="link"
          onClick={() => {
            setVisit(ascents[0]?.id ?? '')
            setOpen(true)
          }}
        >
          {t.addAlbum}
        </button>
      )}
    </section>
  )
}

function KgpBadge({ done }: { done: boolean }) {
  const { t } = useI18n()
  return done ? (
    <span className="kgp-badge done" title={t.kgpReached}>
      <PixelIcon name="crown" /> KGP
    </span>
  ) : (
    <span className="kgp-badge" title={t.kgpNotReached}>
      KGP
    </span>
  )
}

function KgpCard({ done, total, onOpen }: { done: number; total: number; onOpen: () => void }) {
  const { t } = useI18n()
  return (
    <button className="kgp-card" onClick={onOpen} aria-label={t.kgpCardLabel(done, total)}>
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
  const { t, fmtDate } = useI18n()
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
        <span className="muted">{t.peaksReached}</span>
      </div>
      <Progress done={progress.done} total={progress.total} />
      {progress.done === progress.total && <p className="kgp-complete">
          <PixelIcon name="crown" /> {t.crownComplete}
        </p>}

      {remaining.length > 0 && (
        <>
          <h3>
            {t.remaining} ({remaining.length})
          </h3>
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
                    {t.open}
                  </button>
                ) : (
                  <button className="link" onClick={() => onAdd(kgp)} aria-label={t.addToMyPeaksLabel(kgp.name)}>
                    {t.addToMyPeaks}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      {reached.length > 0 && (
        <>
          <h3>
            {t.reached} ({reached.length})
          </h3>
          <ul className="kgp-list">
            {reached.map(({ kgp, peaks, firstReached }) => (
              <li key={kgp.id}>
                <button className="kgp-item" onClick={() => onOpen(peaks[0].id)}>
                  <span className="peak-name">
                    <PixelIcon name="crown" className="gold" /> {kgp.name}
                  </span>
                  <span className="muted">
                    {kgp.elevation} m · {kgp.range} · {t.firstOn(fmtDate(firstReached!))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="muted hint">{t.kgpHint}</p>
    </section>
  )
}
