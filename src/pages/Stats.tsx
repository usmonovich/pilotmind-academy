import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { LineChart } from '../components/Chart'
import { fmtMetric } from '../components/ResultView'
import { Card, Stat } from '../components/ui'
import { fmtTime } from '../lib/hooks'
import { tr, useLang, useT, x } from '../lib/i18n'
import { useSettings } from '../lib/settings'
import { categoryScores, scored, streak, summarize } from '../lib/stats'
import { useResults } from '../lib/useResults'
import { byId, TRAINERS } from '../trainers/registry'
import { categoryNames } from '../trainers/types'

export function StatsPage() {
  const t = useT()
  const lang = useLang()
  const { s } = useSettings()
  const results = useResults()
  const [filter, setFilter] = useState('all')
  const unscored = useMemo(() => new Set(TRAINERS.filter((d) => d.unscored).map((d) => d.id)), [])
  const real = useMemo(() => scored(results ?? [], unscored), [results, unscored])
  const sums = useMemo(() => summarize(real).sort((a, b) => a.avg - b.avg), [real])
  const cats = useMemo(() => categoryScores(real, (id) => byId(id)?.category), [real])
  if (!results) return null
  const shown = real.filter((r) => filter === 'all' || r.trainerId === filter || byId(r.trainerId)?.category === filter)
  const points = shown.slice(-40).map((r) => ({ x: r.startedAt, y: r.score, title: `${new Date(r.startedAt).toLocaleDateString('ru-RU')} · ${tr(byId(r.trainerId)!.title, lang)}: ${r.score}%` }))
  const filtered = filter !== 'all' && byId(filter) ? real.filter((r) => r.trainerId === filter) : []
  const metricKeys = filtered.length ? Object.keys(filtered[filtered.length - 1].metrics).filter((k) => k !== 'answered' && k !== 'gridSize') : []
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('stats')}</h1>
      {real.length === 0 ? <Card><p className="text-muted">{t('noData')}. {x('Пройдите любой тренажёр в режиме «на время» — здесь появятся графики, рекорды и слабые места.')}</p></Card> : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label={x('Прохождений')} value={real.length} />
            <Stat label={x('Средний балл')} value={`${Math.round(real.reduce((a, r) => a + r.score, 0) / real.length)}%`} />
            <Stat label={x('Время тренировок')} value={fmtTime(real.reduce((a, r) => a + r.durationMs, 0))} />
            <Stat label={x('Дней подряд')} value={streak(real)} />
          </div>
          <Card>
            <div className="mb-2 flex flex-wrap items-center gap-2"><h2 className="font-semibold">{x('Динамика')}</h2>
              <select value={filter} onChange={(e) => setFilter(e.target.value)} className="ml-auto rounded-lg border border-line bg-card2 p-1.5 text-sm" data-testid="stats-filter">
                <option value="all">{x('Все тренажёры')}</option>
                <optgroup label={x('Категории')}>{Object.entries(categoryNames).map(([k, v]) => <option key={k} value={k}>{tr(v, lang)}</option>)}</optgroup>
                <optgroup label={x('Тренажёры')}>{TRAINERS.filter((d) => !d.unscored).map((d) => <option key={d.id} value={d.id}>{tr(d.title, lang)}</option>)}</optgroup>
              </select>
            </div>
            <LineChart points={points} target={s.target} />
            <div className="text-xs text-muted">{x('Пунктир — ваш ориентир {0}%. Показаны последние 40 прохождений.', s.target)}</div>
          </Card>
          {filtered.length > 0 && metricKeys.length > 0 && (
            <Card>
              <h2 className="mb-2 font-semibold">{x('Показатели методики по попыткам')}</h2>
              <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-muted"><tr><th className="py-1">{x('Дата')}</th><th>{x('Балл')}</th>{metricKeys.map((k) => <th key={k} className="px-1">{byId(filter)!.metricLabels?.[k] ? tr(byId(filter)!.metricLabels![k], lang) : k === 'avgMs' ? x('мс/задание') : k}</th>)}</tr></thead>
                <tbody>{filtered.slice(-15).reverse().map((r) => <tr key={r.id} className="border-t border-line"><td className="py-1">{new Date(r.startedAt).toLocaleDateString('ru-RU')}</td><td>{r.score}%</td>{metricKeys.map((k) => <td key={k} className="px-1 tabular-nums">{r.metrics[k] != null ? fmtMetric(r.metrics[k]) : ''}</td>)}</tr>)}</tbody></table></div>
            </Card>
          )}
          <Card>
            <h2 className="mb-2 font-semibold">{x('Слабые и сильные стороны (по категориям)')}</h2>
            <div className="space-y-1.5">{cats.map((c) => (
              <div key={c.category} className="flex items-center gap-2 text-sm"><span className="w-40 shrink-0">{tr(categoryNames[c.category], lang)}</span>
                <div className="h-3 flex-1 overflow-hidden rounded-full bg-card2"><div className={`h-full ${c.avg >= s.target ? 'bg-emerald-500' : 'bg-amber-500'}`} style={{ width: `${c.avg}%` }} /></div><span className="w-12 text-right tabular-nums">{c.avg}%</span></div>
            ))}</div>
            <div className="mt-2 text-xs text-muted">{x('Среднее по последним 10 прохождениям категории.')}</div>
          </Card>
          <Card>
            <h2 className="mb-2 font-semibold">{x('Рекорды и тренды')}</h2>
            <div className="overflow-x-auto"><table className="w-full text-sm" data-testid="stats-table">
              <thead className="text-left text-muted"><tr><th className="py-1">{x('Тренажёр')}</th><th>{x('Попыток')}</th><th>{x('Лучший')}</th><th>{x('Средний')}</th><th>{x('Последний')}</th><th>{x('Тренд')}</th><th>{x('Точность')}</th></tr></thead>
              <tbody>{sums.map((x) => (
                <tr key={x.trainerId} className="border-t border-line"><td className="py-1.5"><Link className="text-sky-500" to={`/t/${x.trainerId}`}>{tr(byId(x.trainerId)?.title ?? { ru: x.trainerId }, lang)}</Link></td>
                  <td>{x.attempts}</td><td>{x.best}%</td><td className={x.avg < s.target ? 'text-amber-500' : ''}>{x.avg}%</td><td>{x.last}%</td>
                  <td className={x.trend > 0 ? 'text-emerald-500' : x.trend < 0 ? 'text-rose-500' : ''}>{x.trend > 0 ? '+' : ''}{x.trend}</td><td>{Math.round(x.avgAccuracy * 100)}%</td></tr>
              ))}</tbody>
            </table></div>
          </Card>
        </>
      )}
    </div>
  )
}
