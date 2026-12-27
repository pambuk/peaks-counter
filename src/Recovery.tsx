import { useRef, useState } from 'react'
import { downloadDamaged, parseBackup } from './backup'
import { useI18n } from './i18n'
import { emptyData, type AppData } from './model'
import { PixelIcon, PixelLandscape } from './PixelArt'
import { damagedCopies, deleteDamagedCopy, type Damage } from './storage'

/** Shown instead of the app when the saved data can't be read. Nothing is overwritten until the user picks a way out. */
export function RecoveryScreen({
  damage,
  lastBackupAt,
  onRecover,
}: {
  damage: Damage
  lastBackupAt?: string
  onRecover: (data: AppData, message?: string) => void
}) {
  const { t, count, fmtDate } = useI18n()
  const fileInput = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    const result = parseBackup(await file.text())
    if (!result.ok) {
      setError(t.backupErrors[result.error])
      return
    }
    const { peaks, ascents } = result.data
    // With no separate copy, importing destroys the damaged data, so ask first.
    if (!damage.kept && !confirm(t.damagedNoCopyConfirm)) return
    onRecover(result.data, t.restored(count(peaks.length, t.peaks), count(ascents.length, t.ascents)))
  }

  const startFresh = () => {
    if (confirm(damage.kept ? t.damagedFreshConfirm : t.damagedNoCopyConfirm)) onRecover(emptyData())
  }

  return (
    <div className="app">
      <header className="topbar">
        <PixelLandscape />
        <div className="topbar-row">
          <h1>{t.appTitle}</h1>
        </div>
      </header>
      <main className="recovery">
        <section className="nudge" role="alert">
          <h2 className="nudge-title">{t.damagedTitle}</h2>
          <p>{t.damagedIntro}</p>
          <p>{damage.kept ? t.damagedKept : t.damagedNotKept}</p>
        </section>

        <h3>{t.damagedImportTitle}</h3>
        <p className="muted">
          {t.damagedImportHelp}
          <br />
          <PixelIcon name="disk" /> {lastBackupAt ? t.lastBackup(fmtDate(lastBackupAt)) : t.noBackupYet}
        </p>
        <button className="share-btn" onClick={() => fileInput.current?.click()}>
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
        {error && (
          <p className="backup-status error" role="status">
            {error}
          </p>
        )}

        <h3>{t.damagedDownloadTitle}</h3>
        <p className="muted">{t.damagedDownloadHelp}</p>
        <button className="share-btn" onClick={() => downloadDamaged(damage.raw)}>
          {t.damagedDownload}
        </button>

        <h3>{t.damagedFreshTitle}</h3>
        <p className="muted">{t.damagedFreshHelp}</p>
        <button className="link danger" onClick={startFresh}>
          {t.damagedFresh}
        </button>
      </main>
    </div>
  )
}

/** Damaged copies still kept in this browser, so they stay reachable after recovering. Renders nothing without any. */
export function DamagedCopies() {
  const { t, fmtDate } = useI18n()
  const [copies, setCopies] = useState(damagedCopies)
  if (!copies.length) return null

  const remove = (key: string) => {
    if (!confirm(t.damagedDeleteConfirm)) return
    deleteDamagedCopy(key)
    setCopies(damagedCopies())
  }

  return (
    <section className="damaged-copies">
      {copies.map((c) => (
        <div key={c.key}>
          <p className="muted">{t.damagedCopyFrom(fmtDate(c.date))}</p>
          <div className="backup-actions">
            <button className="link" onClick={() => downloadDamaged(c.raw, new Date(c.date))}>
              {t.damagedDownload}
            </button>
            <button className="link danger" onClick={() => remove(c.key)}>
              {t.remove}
            </button>
          </div>
        </div>
      ))}
    </section>
  )
}
