import { createContext, useContext, useEffect } from 'react'
import { useLocalStorage } from './hooks'
import { setCurrentLang, type Lang } from './i18n'

export interface Settings {
  theme: 'dark' | 'light'
  lang: Lang
  /** ориентир комплекса, % (по умолчанию 75 — тренировочный, не официальный) */
  target: number
  profileId: string
}
export const DEFAULT_SETTINGS: Settings = { theme: 'dark', lang: 'ru', target: 75, profileId: 'ru-57r-group' }
const Ctx = createContext<{ s: Settings; set: (p: Partial<Settings>) => void }>({ s: DEFAULT_SETTINGS, set: () => {} })
export const useSettings = () => useContext(Ctx)
export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [s, setS] = useLocalStorage<Settings>('pm.settings', DEFAULT_SETTINGS)
  setCurrentLang(s.lang)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', s.theme === 'dark')
    document.documentElement.lang = s.lang
  }, [s.theme, s.lang])
  return <Ctx.Provider value={{ s, set: (p) => setS((o) => ({ ...o, ...p })) }}>{children}</Ctx.Provider>
}
