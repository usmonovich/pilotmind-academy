import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { LineChart } from '../components/Chart'
import { Btn, Card } from '../components/ui'
import { ABILITIES, detectLevel } from '../content/abilities'
import { tr, useLang, x } from '../lib/i18n'
import { scored } from '../lib/stats'
import { useResults } from '../lib/useResults'
import { byId } from '../trainers/registry'

/** 20 тренируемых способностей: тренажёр, уровни 1–3, последние результаты и мини-график прогресса. */
export function AbilitiesPage() {
  const lang = useLang()
  const results = useResults()
  const real = useMemo(() => scored(results ?? [], new Set()), [results])
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">{x('20 способностей')}</h1>
        <p className="text-muted">{x('Для каждой способности — тренажёр с тремя уровнями сложности, случайной генерацией заданий, таймером, статистикой точности и скорости, историей и графиком прогресса.')}</p>
        <div className="mt-2 flex flex-wrap gap-2"><Link to="/workout"><Btn data-testid="to-workout">{x('Комплексная тренировка 30 / 60 / 90 мин')}</Btn></Link></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="abilities-list">
        {ABILITIES.map((a, i) => {
          const def = byId(a.trainerId)!
          const rs = real.filter((r) => r.trainerId === a.trainerId).sort((p, q) => p.startedAt - q.startedAt)
          const last = rs[rs.length - 1]
          return (
            <Card key={a.id} data-testid={`ability-${a.id}`}>
              <div className="flex items-start gap-2">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sky-600 text-sm font-bold text-white">{i + 1}</span>
                <div className="min-w-0">
                  <div className="font-semibold">{tr(a.title, lang)}</div>
                  <Link to={`/t/${a.trainerId}`} className="text-sm text-sky-500">{tr(def.title, lang)}</Link>
                </div>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5">{[1, 2, 3].map((l) => <Link key={l} to={`/t/${a.trainerId}?level=${l}`} className="rounded-lg border border-line bg-card2 py-1.5 text-center text-sm hover:border-sky-500" data-testid={`ability-${a.id}-l${l}`}>{x('Уровень {0}', l)}</Link>)}</div>
              {rs.length > 1 && <div className="mt-2"><LineChart height={90} points={rs.slice(-12).map((r) => ({ x: r.startedAt, y: r.score }))} /></div>}
              <div className="mt-1 text-xs text-muted">{last ? x('Попыток: {0} · последний балл {1}% · уровень {2}', rs.length, last.score, detectLevel(a, last.config) ?? '—') : x('Ещё не проходили')}</div>
              <div className="mt-1 text-[11px] leading-snug text-muted">{a.source}</div>
            </Card>
          )
        })}
      </div>
      <p className="text-center text-xs text-muted">{x('Уровни и ориентиры — тренировочные параметры платформы, а не официальные критерии годности ВЛЭК. Решение о годности принимает только врачебно-лётная экспертная комиссия.')}</p>
    </div>
  )
}
