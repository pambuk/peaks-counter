import { useCallback, useEffect, useState } from 'react'
import type { AppData } from './model'
import { loadData, saveData, STORAGE_KEY, type Loaded } from './storage'

/** App state backed by localStorage; also picks up changes made in another tab. */
export function useAppData() {
  const [{ data, damage }, setLoaded] = useState<Loaded>(loadData)

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setLoaded(loadData())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const update = useCallback((fn: (d: AppData) => AppData) => {
    setLoaded((prev) => {
      if (prev.damage) return prev // never save over data we couldn't read; see recover
      const next = fn(prev.data)
      if (next === prev.data) return prev
      saveData(next)
      return { data: next }
    })
  }, [])

  /** The user chose what replaces the unreadable data: save it and carry on as normal. */
  const recover = useCallback((next: AppData) => {
    saveData(next)
    setLoaded({ data: next })
  }, [])

  return { data, damage, update, recover } as const
}
