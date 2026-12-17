import { type AppData, emptyData, parseData } from './model'

// Data lives in this browser's localStorage on the device. Nothing is sent anywhere.
export const STORAGE_KEY = 'peaks-counter:v1'

export function loadData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyData()
    return parseData(JSON.parse(raw)) ?? emptyData()
  } catch {
    return emptyData()
  }
}

export function saveData(data: AppData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

/** Ask the browser not to evict our data under storage pressure (best effort). */
export async function requestPersistentStorage(): Promise<void> {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist()
    }
  } catch {
    /* not supported; ignore */
  }
}
