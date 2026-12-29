import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

// Which screen is showing. Each screen is a browser history entry, so the
// phone's back button (and swipe-back) steps back through screens instead of
// leaving the app.
export type View = { kind: 'list' } | { kind: 'kgp' } | { kind: 'timeline' } | { kind: 'settings' } | { kind: 'peak'; id: string }

type Entry = { view: View; depth: number; scroll?: number }

const KEY = 'peaksCounter'
const ROOT: Entry = { view: { kind: 'list' }, depth: 0 }

function readEntry(state: unknown): Entry | null {
  const e = (state as Record<string, unknown> | null)?.[KEY] as Entry | undefined
  return e && typeof e.depth === 'number' && e.view ? e : null
}

function writeState(entry: Entry) {
  return { ...(history.state ?? {}), [KEY]: entry }
}

export function useHistoryView() {
  const [entry, setEntry] = useState<Entry>(() => {
    // A reload keeps its place; a fresh visit starts on the list.
    const existing = readEntry(history.state)
    if (existing) return existing
    history.replaceState(writeState(ROOT), '')
    return ROOT
  })
  const restoring = useRef<number | undefined>(undefined)

  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const next = readEntry(e.state) ?? ROOT
      restoring.current = next.scroll ?? 0
      setEntry(next)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // New screens start at the top; going back returns to where you were.
  useLayoutEffect(() => {
    window.scrollTo(0, restoring.current ?? 0)
    restoring.current = undefined
  }, [entry])

  const go = useCallback(
    (view: View) => {
      // Remember the scroll position of the screen we're leaving.
      history.replaceState(writeState({ ...entry, scroll: window.scrollY }), '')
      const next: Entry = { view, depth: entry.depth + 1 }
      history.pushState(writeState(next), '')
      setEntry(next)
    },
    [entry],
  )

  // Step back one screen, like the phone's back button.
  const back = useCallback(() => {
    if (entry.depth > 0) history.back()
  }, [entry.depth])

  // Jump straight back to the list, unwinding every screen in between.
  const home = useCallback(() => {
    if (entry.depth > 0) history.go(-entry.depth)
  }, [entry.depth])

  return { view: entry.view, go, back, home }
}
