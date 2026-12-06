import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { tr, useLang, useT, x } from '../lib/i18n'
import { summarize } from '../lib/stats'
import { useResults } from '../lib/useResults'
import { TRAINERS } from '../trainers/registry'
import { categoryNames, type Category } from '../trainers/types'

export function Catalog() {
  const t = useT()
  const lang = useLang()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<Category | 'all'>('all')
  const results = useResults()
  const sums = useMemo(() => new Map(summarize((results ?? []).filter((r) => r.mode !== 'familiar')).map((s) => [s.trainerId, s])), [results])
  const list = TRAINERS.filter((d) => (cat === 'all' || d.category === cat) && (!q || `${tr(d.title, lang)} ${d.title.ru} ${tr(d.short, lang)} ${d.keywords ?? ''}`.toLowerCase().includes(q.toLowerCase())))
  const cats = Object.keys(categoryNames) as Category[]
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('catalog')} <span className="text-base font-normal text-muted">· {TRAINERS.length}</span></h1>
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search')} className="w-full rounded-xl border border-line bg-card p-3" data-testid="search" />
      <div className="flex flex-wrap gap-1.5">
        {(['all', ...cats] as const).map((c) => (
          <button key={c} type="button" onClick={() => setCat(c)} className={`rounded-full border px-3 py-1 text-sm ${cat === c ? 'border-sky-600 bg-sky-600 text-white' : 'border-line'}`}>{c === 'all' ? t('all') : tr(categoryNames[c], lang)}</button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="catalog-list">
        {list.map((d) => {
          const s = sums.get(d.id)
          return (
            <Link key={d.id} to={`/t/${d.id}`} className="group rounded-2xl border border-line bg-card p-4 transition hover:border-sky-500" data-testid={`card-${d.id}`}>
              <div className="text-xs uppercase tracking-wide text-muted">{tr(categoryNames[d.category], lang)}</div>
              <div className="mt-1 text-lg font-semibold group-hover:text-sky-500">{tr(d.title, lang)}</div>
              <div className="mt-1 text-sm text-muted">{tr(d.short, lang)}</div>
              {s && !d.unscored && <div className="mt-2 text-xs text-muted">{x('Попыток: {0} · лучший {1}% · последний {2}%', s.attempts, s.best, s.last)}</div>}
            </Link>
          )
        })}
        {list.length === 0 && <div className="text-muted">{x('Ничего не найдено')}</div>}
      </div>
    </div>
  )
}
