import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Card } from '../components/ui'
import { getProfiles } from '../lib/content'
import { useLocalStorage } from '../lib/hooks'
import { tr, useLang, x } from '../lib/i18n'
import { useSettings } from '../lib/settings'
import { activityByDay, dayKey, recommend, scored, summarize } from '../lib/stats'
import { useResults } from '../lib/useResults'
import { byId, TRAINERS } from '../trainers/registry'

export function PlanPage() {
  const lang = useLang()
  const { s, set } = useSettings()
  const [plan, setPlan] = useLocalStorage('pm.plan', { examDate: '', perDay: 4 })
  const results = useResults()
  const unscored = useMemo(() => new Set(TRAINERS.filter((d) => d.unscored).map((d) => d.id)), [])
  const real = useMemo(() => scored(results ?? [], unscored), [results, unscored])
  const profiles = getProfiles(TRAINERS.map((d) => d.id))
  const profile = profiles.find((p) => p.id === s.profileId) ?? profiles[0]
  const recs = recommend(profile.steps.map((x) => x.trainerId), summarize(real), s.target)
  const daysLeft = plan.examDate ? Math.ceil((new Date(plan.examDate).getTime() - Date.now()) / 86400000) : null
  const act = activityByDay(real)
  const today = new Date()
  const days = Array.from({ length: 84 }, (_, i) => { const d = new Date(today); d.setDate(d.getDate() - 83 + i); return d })
  const todays = recs.slice(0, plan.perDay)
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">{x('План подготовки')}</h1>
      <Card className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm text-muted">{x('Дата отбора / ВЛЭК')}<input type="date" value={plan.examDate} onChange={(e) => setPlan({ ...plan, examDate: e.target.value })} className="rounded-lg border border-line bg-card2 p-2 text-base text-[var(--text)]" /></label>
        <label className="flex flex-col gap-1 text-sm text-muted">{x('Тренажёров в день')}<input type="number" min={1} max={12} value={plan.perDay} onChange={(e) => setPlan({ ...plan, perDay: Math.max(1, Math.min(12, Number(e.target.value))) })} className="rounded-lg border border-line bg-card2 p-2 text-base text-[var(--text)]" /></label>
        <label className="flex flex-col gap-1 text-sm text-muted">{x('Профиль')}<select value={profile.id} onChange={(e) => set({ profileId: e.target.value })} className="rounded-lg border border-line bg-card2 p-2 text-base text-[var(--text)]">{profiles.map((p) => <option key={p.id} value={p.id}>{x(p.title)}</option>)}</select></label>
      </Card>
      {daysLeft != null && <Card className="text-center"><div className="text-4xl font-black">{daysLeft > 0 ? daysLeft : 0}</div><div className="text-muted">{daysLeft > 0 ? x('дней до отбора') : x('дата отбора наступила')}</div></Card>}
      <Card>
        <h2 className="mb-2 font-semibold">{x('На сегодня')}</h2>
        {todays.length === 0 ? <p className="text-sm text-muted">{x('Все методики профиля выше ориентира и свежие. Пройдите полный комплекс или поработайте над скоростью.')}</p> :
          <ol className="list-decimal space-y-1 pl-5">{todays.map((r) => <li key={r.trainerId}><Link className="text-sky-500" to={`/t/${r.trainerId}`}>{tr(byId(r.trainerId)!.title, lang)}</Link> <span className="text-sm text-muted">— {x(r.tpl, ...r.args)}</span></li>)}</ol>}
        <p className="mt-2 text-xs text-muted">{x('Список строится по вашим реальным результатам: сначала то, что ещё не пробовали и что ниже ориентира {0}%.', s.target)}</p>
      </Card>
      <Card>
        <h2 className="mb-2 font-semibold">{x('Календарь активности (12 недель)')}</h2>
        <div className="grid grid-flow-col grid-rows-7 gap-1" style={{ gridAutoColumns: 'minmax(0,1fr)' }}>
          {days.map((d) => { const n = act.get(dayKey(d.getTime())) ?? 0; return <div key={d.toISOString()} title={`${d.toLocaleDateString('ru-RU')}: ${n}`} className="aspect-square rounded-sm" style={{ background: n ? `rgba(14,165,233,${Math.min(1, 0.25 + n * 0.15)})` : 'var(--card2)' }} /> })}
        </div>
      </Card>
    </div>
  )
}
