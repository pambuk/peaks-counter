import { type AppData, emptyData, parseData } from './model'

// Data lives in this browser's localStorage on the device. Nothing is sent anywhere.
export const STORAGE_KEY = 'peaks-counter:v1'

/** Unreadable data is copied to `<prefix><ISO time>`, one key per incident, and stays until the user deletes it. */
export const DAMAGED_PREFIX = 'peaks-counter:damaged:'

/** Saved text the app could not read. */
export interface Damage {
  raw: string
  /** Is there a separate copy? False if the browser had no room for one, so the original is the only one. */
  kept: boolean
}

export interface Loaded {
  data: AppData
  /** Set when something is saved but can't be read. Nothing may be saved over it until the user decides. */
  damage?: Damage
}

export function loadData(): Loaded {
  let raw: string | null
  try {
    raw = localStorage.getItem(STORAGE_KEY)
  } catch {
    return { data: emptyData() } // storage is blocked altogether, so there is nothing to protect
  }
  if (raw === null) return { data: emptyData() }
  try {
    const data = parseData(JSON.parse(raw))
    if (data) return { data }
  } catch {
    // not JSON: damaged
  }
  return { data: emptyData(), damage: { raw, kept: setAside(raw) } }
}

/** Copies unreadable text to its own key, once however often it is loaded. Returns whether a copy exists. */
function setAside(raw: string, now: Date = new Date()): boolean {
  try {
    if (!damagedCopies().some((c) => c.raw === raw)) localStorage.setItem(DAMAGED_PREFIX + now.toISOString(), raw)
    return true
  } catch {
    return false
  }
}

export interface DamagedCopy {
  key: string
  /** ISO time it was found. */
  date: string
  raw: string
}

/** Damaged copies kept in this browser, oldest first. */
export function damagedCopies(): DamagedCopy[] {
  const copies: DamagedCopy[] = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(DAMAGED_PREFIX)) {
        copies.push({ key, date: key.slice(DAMAGED_PREFIX.length), raw: localStorage.getItem(key) ?? '' })
      }
    }
  } catch {
    return []
  }
  return copies.sort((a, b) => a.date.localeCompare(b.date))
}

export function deleteDamagedCopy(key: string): void {
  localStorage.removeItem(key)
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
