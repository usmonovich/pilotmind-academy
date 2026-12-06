import { x } from '../lib/i18n'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Card } from '../components/ui'
import { useResults } from '../lib/useResults'
import type { Config, RunResult } from '../trainers/types'
import { byId } from '../trainers/registry'

/** Пункт чек-листа. trainerId отсутствует — механика публично не описана, ждём материалов. */
export interface StepItem { key: string; title: string; trainerId?: string; preset?: Config; note?: string }

export const PILOT_STAGE1: StepItem[] = [
  { key: 'compasses', title: 'Компасы', trainerId: 'compasses' },
  { key: 'scales', title: 'Шкалы', trainerId: 'scales' },
  { key: 'landolt', title: 'Кольца Ландольта — один разрыв', trainerId: 'landolt' },
  { key: 'kct', title: 'КЧТ — классический', trainerId: 'kct', preset: { variant: 'classic' } },
  { key: 'maze', title: 'Лабиринт (стрелки)', trainerId: 'maze' },
  { key: 'patterns', title: 'Закономерности', trainerId: 'patterns' },
  { key: 'rdo', title: 'РДО — дорожка', trainerId: 'rdo', preset: { variant: 'line' } },
  { key: 'time-sense', title: 'Чувство времени', trainerId: 'time-sense' },
]
export const PILOT_STAGE2: StepItem[] = [
  { key: 'kct-inv', title: 'КЧТ — инверсия', note: 'Порядок обхода «инверсии» публично не описан — ожидает материалов' },
  { key: 'landolt2', title: 'Кольца Ландольта — два разрыва', trainerId: 'bourdon', preset: { variant: 'rings' } },
  { key: 'scales2', title: 'Шкалы — вариант 2', note: 'Отличие второго варианта не описано — ожидает материалов' },
  { key: 'compasses2', title: 'Компасы 2', note: 'Механика не описана — ожидает материалов' },
  { key: 'rdo-hide', title: 'РДО с исчезновением', trainerId: 'rdo', preset: { variant: 'hide' } },
  { key: 'rdo-circle', title: 'РДО по кругу', trainerId: 'rdo', preset: { variant: 'circle' } },
  { key: 'quant', title: 'Больше или меньше', trainerId: 'quantitative', note: 'Ближайший аналог: количественные отношения' },
  { key: 'coding', title: 'Шифровка', trainerId: 'coding' },
  { key: 'sorting', title: 'Сортировка', trainerId: 'sorting' },
  { key: 'clocks', title: 'Часы', trainerId: 'clocks' },
]

/** Зачётные попытки, подходящие под пункт (тот же тренажёр и тот же вариант). */
export function attemptsFor(item: StepItem, results: RunResult[]) {
  if (!item.trainerId) return []
  return results.filter((r) => r.trainerId === item.trainerId && r.mode !== 'familiar'
    && Object.entries(item.preset ?? {}).every(([k, v]) => (r.config?.[k] ?? byId(item.trainerId!)?.settings.find((s) => s.key === k)?.default) === v))
}
/** Пункт закрыт, если есть зачётная попытка с оценкой «норма» или «отлично». */
export const isClosed = (item: StepItem, results: RunResult[]) => attemptsFor(item, results).some((r) => r.rating !== 'weak')

const plural = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? 'попытка' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'попытки' : 'попыток')
export const trainerLink = (item: StepItem) => `/t/${item.trainerId}${item.preset ? `?${new URLSearchParams(Object.entries(item.preset).map(([k, v]) => [k, String(v)])).toString()}` : ''}`

function Row({ item, results, locked }: { item: StepItem; results: RunResult[]; locked: boolean }) {
  const att = attemptsFor(item, results)
  const closed = att.some((r) => r.rating !== 'weak')
  const disabled = locked || !item.trainerId
  const badge = x(!item.trainerId ? 'Нет материалов' : locked ? 'Пока закрыт' : closed ? 'Закрыт' : att.length ? 'В работе' : 'Не начат')
  const body = (
    <div className={`flex items-center gap-3 rounded-2xl border p-3 ${closed ? 'border-emerald-500/60' : 'border-line'} bg-card ${disabled ? 'opacity-50' : 'hover:border-sky-500'}`}>
      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-sm ${closed ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-line'}`}>{closed ? '✓' : ''}</span>
      <div className="min-w-0 flex-1">
        <div className="font-semibold text-sky-500">{x(item.title)}</div>
        <div className="text-sm text-muted">{item.note ? x(item.note) : att.length ? x(`{0} ${plural(att.length)}`, att.length) : x('Без попыток')}</div>
      </div>
      <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${closed ? 'bg-emerald-500/15 text-emerald-500' : 'bg-card2 text-muted'}`}>{badge}</span>
    </div>
  )
  return disabled ? <div data-testid={`step-${item.key}`}>{body}</div> : <Link to={trainerLink(item)} data-testid={`step-${item.key}`} className="block">{body}</Link>
}

export function PilotPage() {
  const results = useResults() ?? []
  const done1 = useMemo(() => PILOT_STAGE1.filter((i) => isClosed(i, results)).length, [results])
  const pct = Math.round((done1 / PILOT_STAGE1.length) * 100)
  const unlocked = done1 === PILOT_STAGE1.length
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <div className="text-xs font-bold uppercase tracking-widest text-muted">{x('Пошаговая подготовка')}</div>
        <h1 className="text-3xl font-black">{x('Пилот')}</h1>
        <p className="mt-1 text-muted">{x('Задания, которые чаще всего упоминаются в публичных описаниях профотбора. Закройте базовый чек-лист на 100 % — откроется резервный блок для запаса прочности. Пункт закрывается зачётной попыткой с оценкой «норма» или «отлично».')}</p>
      </div>
      <Card>
        <div className="flex items-center justify-between font-semibold"><span>{x('Готовность')}</span><span className="text-sky-500" data-testid="pilot-progress">{done1} / {PILOT_STAGE1.length} · {pct}%</span></div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-card2"><div className="h-full rounded-full bg-sky-500 transition-all" style={{ width: `${pct}%` }} /></div>
      </Card>
      <div className="grid gap-3 sm:grid-cols-2">
        <Link to="/t/dictation" className="block rounded-2xl border border-violet-500/40 bg-card p-4 hover:border-violet-400">
          <div className="text-xs font-bold uppercase tracking-widest text-violet-400">{x('Отдельно')}</div>
          <div className="font-bold">{x('Диктант')}</div>
          <div className="text-sm text-muted">{x('Тренируйте отдельно, в чек-лист не входит.')}</div>
        </Link>
        <Link to="/t/questionnaire" className="block rounded-2xl border border-violet-500/40 bg-card p-4 hover:border-violet-400">
          <div className="text-xs font-bold uppercase tracking-widest text-violet-400">{x('Отдельно')}</div>
          <div className="font-bold">{x('Опросники')}</div>
          <div className="text-sm text-muted">{x('Длинные анкеты лучше проходить отдельно. Клинические опросники не воспроизводятся.')}</div>
        </Link>
      </div>
      <h2 className="text-xl font-bold">{x('Этап 1 · Базовый чек-лист')}</h2>
      <div className="space-y-2">{PILOT_STAGE1.map((i) => <Row key={i.key} item={i} results={results} locked={false} />)}</div>
      <h2 className="text-xl font-bold">{x('Этап 2 · Резерв')}</h2>
      {!unlocked && <p className="text-sm text-muted">{x('Откроется после закрытия базового чек-листа.')}</p>}
      <div className="space-y-2">{PILOT_STAGE2.map((i) => <Row key={i.key} item={i} results={results} locked={!unlocked} />)}</div>
      <Link to="/catalog" className="inline-block font-semibold text-sky-500">{x('Весь каталог тестов →')}</Link>
    </div>
  )
}
