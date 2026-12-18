import { useCallback, useEffect, useState } from 'react'
import type { AppData } from './model'
import { loadData, requestPersistentStorage, saveData, STORAGE_KEY } from './storage'

/** App state backed by localStorage; also picks up changes made in another tab. */
export function useAppData() {
  const [data, setData] = useState<AppData>(loadData)

  useEffect(() => {
    void requestPersistentStorage()
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setData(loadData())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const update = useCallback((fn: (d: AppData) => AppData) => {
    setData((prev) => {
      const next = fn(prev)
      if (next !== prev) saveData(next)
      return next
    })
  }, [])

  return [data, update] as const
}
