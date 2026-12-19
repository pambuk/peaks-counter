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

/**
 * Ask the browser not to evict our data under storage pressure (best effort). Chrome decides on its own,
 * without a prompt, and says yes more readily once the app is installed or used often, so this is worth
 * asking again later. Resolves whether the data is protected, or undefined if the browser can't tell.
 */
export async function requestPersistentStorage(): Promise<boolean | undefined> {
  try {
    if (!navigator.storage?.persist) return undefined
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return undefined
  }
}
