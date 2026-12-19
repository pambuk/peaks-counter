import { useCallback, useEffect, useState } from 'react'

// App preferences, kept apart from the peaks data (and out of backups).
export const SETTINGS_KEY = 'peaks-counter:settings'

export type Lang = 'en' | 'pl'
export type Theme = 'auto' | 'light' | 'dark'

export interface Settings {
  lang: Lang
  theme: Theme
  /** Show Korona Gór Polski progress, badges and list. */
  kgp: boolean
}

// First of the browser's preferred languages that the app speaks; English otherwise.
export function detectLang(languages: readonly string[] = navigator.languages ?? [navigator.language]): Lang {
  for (const l of languages) {
    const code = l?.toLowerCase().slice(0, 2)
    if (code === 'pl' || code === 'en') return code
  }
  return 'en'
}

export const defaultSettings = (): Settings => ({ lang: detectLang(), theme: 'auto', kgp: true })

export function parseSettings(raw: unknown, defaults: Settings = defaultSettings()): Settings {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return {
    lang: s.lang === 'en' || s.lang === 'pl' ? s.lang : defaults.lang,
    theme: s.theme === 'light' || s.theme === 'dark' || s.theme === 'auto' ? s.theme : defaults.theme,
    kgp: typeof s.kgp === 'boolean' ? s.kgp : defaults.kgp,
  }
}

export function loadSettings(): Settings {
  try {
    return parseSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null'))
  } catch {
    return defaultSettings()
  }
}

const darkQuery = () => window.matchMedia?.('(prefers-color-scheme: dark)')

export const resolveTheme = (theme: Theme): 'light' | 'dark' =>
  theme === 'auto' ? (darkQuery()?.matches ? 'dark' : 'light') : theme

// Browser bar colours, matching the top of the header sky.
const BAR = { light: '#4c86d1', dark: '#0c1029' }

/** Paint the page in the chosen theme. index.html runs the same logic early to avoid a flash. */
export function applyTheme(theme: Theme) {
  const resolved = resolveTheme(theme)
  document.documentElement.dataset.theme = resolved
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', BAR[resolved]))
}

/** Settings backed by localStorage; applies theme and page language as they change. */
export function useSettings() {
  const [settings, setSettings] = useState<Settings>(loadSettings)

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch }
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next))
      return next
    })
  }, [])

  useEffect(() => {
    applyTheme(settings.theme)
    if (settings.theme !== 'auto') return
    // Auto follows the system as it switches between day and night.
    const q = darkQuery()
    const onChange = () => applyTheme('auto')
    q?.addEventListener('change', onChange)
    return () => q?.removeEventListener('change', onChange)
  }, [settings.theme])

  useEffect(() => {
    document.documentElement.lang = settings.lang
  }, [settings.lang])

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === SETTINGS_KEY) setSettings(loadSettings())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  return [settings, update] as const
}
