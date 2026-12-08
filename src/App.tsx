import { PsyPage } from './pages/Psy'
import { AbilitiesPage } from './pages/Abilities'
import { WorkoutPage } from './pages/Workout'
import { PilotPage } from './pages/Pilot'
import { useEffect } from 'react'
import { HashRouter, NavLink, Route, Routes } from 'react-router-dom'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { LangContext, useT, type Lang, x } from './lib/i18n'
import { SettingsProvider, useSettings } from './lib/settings'
import { Catalog } from './pages/Catalog'
import { ExamPage } from './pages/Exam'
import { Home } from './pages/Home'
import { HistoryPage, ResultPage } from './pages/History'
import { Materials } from './pages/Materials'
import { PlanPage } from './pages/Plan'
import { SettingsPage } from './pages/Settings'
import { StatsPage } from './pages/Stats'
import { TrainerPage } from './pages/TrainerPage'
import { About } from './pages/About'

function UpdatePrompt() {
  const { needRefresh: [need, setNeed], offlineReady: [ready, setReady], updateServiceWorker } = useRegisterSW()
  useEffect(() => { if (ready && !need) { const t = setTimeout(() => setReady(false), 4000); return () => clearTimeout(t) } }, [ready, need, setReady])
  if (!need && !ready) return null
  return (
    <div className="fixed inset-x-3 bottom-20 z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-line bg-card p-3 shadow-xl sm:bottom-4" role="status">
      <span className="flex-1 text-sm">{need ? x('Доступна новая версия. Ваши результаты сохранятся.') : x('Приложение готово к работе офлайн.')}</span>
      {need && <button type="button" className="rounded-lg bg-sky-600 px-3 py-1.5 text-sm font-semibold text-white" onClick={() => updateServiceWorker(true)}>{x('Обновить')}</button>}
      <button type="button" className="text-sm text-muted" onClick={() => { setNeed(false); setReady(false) }}>✕</button>
    </div>
  )
}

function Shell() {
  const t = useT()
  const { s, set } = useSettings()
  const links: [string, string, string][] = [['/', t('home'), '⌂'], ['/pilot', x('Пилот'), '✈'], ['/catalog', t('catalog'), '▦'], ['/exam', t('exam'), '☰'], ['/stats', t('stats'), '◔']]
  const extra: [string, string][] = [['/abilities', x('Способности')], ['/workout', x('Тренировка')], ['/plan', t('calendar')]]
  const nav = ({ isActive }: { isActive: boolean }) => `rounded-lg px-3 py-1.5 text-sm font-medium ${isActive ? 'bg-sky-600 text-white' : 'hover:bg-card2'}`
  return (
    <div className="min-h-dvh pb-20 sm:pb-6">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-2">
          <NavLink to="/" className="mr-2 flex items-center gap-2 font-bold"><img src="./icon.svg" alt="" className="h-7 w-7" /><span className="hidden whitespace-nowrap lg:inline">PilotMind Academy</span></NavLink>
          <nav className="hidden min-w-0 gap-1 overflow-x-auto sm:flex">{links.map(([to, l]) => <NavLink key={to} to={to} end={to === '/'} className={nav}>{l}</NavLink>)}
            {extra.map(([to, l]) => <NavLink key={to} to={to} className={nav}>{l}</NavLink>)}<NavLink to="/history" className={nav}>{t('history')}</NavLink><NavLink to="/materials" className={nav}>{t('import')}</NavLink></nav>
          <div className="ml-auto flex items-center gap-1">
            <select aria-label={t('language')} value={s.lang} onChange={(e) => set({ lang: e.target.value as Lang })} className="rounded-lg border border-line bg-card px-1.5 py-1 text-sm">
              <option value="ru">RU</option><option value="uz">UZ</option><option value="en">EN</option>
            </select>
            <button type="button" aria-label={t('theme')} onClick={() => set({ theme: s.theme === 'dark' ? 'light' : 'dark' })} className="rounded-lg border border-line px-2 py-1 text-sm">{s.theme === 'dark' ? '☀' : '☾'}</button>
            <NavLink to="/settings" aria-label={t('settings')} className="rounded-lg border border-line px-2 py-1 text-sm">⚙</NavLink>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl overflow-x-clip px-3 py-4">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/catalog" element={<Catalog />} />
          <Route path="/t/:id" element={<TrainerPage />} />
          <Route path="/exam" element={<ExamPage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/result/:id" element={<ResultPage />} />
          <Route path="/plan" element={<PlanPage />} />
          <Route path="/pilot" element={<PilotPage />} />
          <Route path="/psy" element={<PsyPage />} />
          <Route path="/abilities" element={<AbilitiesPage />} />
          <Route path="/workout" element={<WorkoutPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/materials" element={<Materials />} />
          <Route path="/about" element={<About />} />
          <Route path="*" element={<div className="py-20 text-center text-muted">{x('Страница не найдена')}</div>} />
        </Routes>
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden" aria-label={x('Нижнее меню')}>
        {links.map(([to, l, i]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex flex-col items-center py-1.5 text-[11px] ${isActive ? 'text-sky-500' : 'text-muted'}`}><span className="text-lg leading-5">{i}</span>{l}</NavLink>)}
      </nav>
      <UpdatePrompt />
    </div>
  )
}

function WithLang() {
  const { s } = useSettings()
  return <LangContext.Provider value={s.lang}><HashRouter><Shell /></HashRouter></LangContext.Provider>
}
export function App() {
  return <SettingsProvider><WithLang /></SettingsProvider>
}
