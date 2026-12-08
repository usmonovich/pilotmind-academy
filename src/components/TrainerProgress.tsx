import { Link } from 'react-router-dom'
import { abilityOfTrainer, detectLevel } from '../content/abilities'
import { fmtTime } from '../lib/hooks'
import { x } from '../lib/i18n'
import { scored, speedOf } from '../lib/stats'
import { useResults } from '../lib/useResults'
import type { RunResult } from '../trainers/types'
import { LineChart } from './Chart'
import { Card, Stat } from './ui'

const levelOf = (r: RunResult) => { const a = abilityOfTrainer(r.trainerId); return a && r.config ? detectLevel(a, r.config) : null }
const day = (t: number) => new Date(t).toLocaleDateString('ru-RU')

/** История результатов и график индивидуального прогресса по одному тренажёру (данные только с этого устройства). */
export function TrainerProgress({ trainerId }: { trainerId: string }) {
  const all = useResults()
  if (!all) return null
  const rs = scored(all, new Set()).filter((r) => r.trainerId === trainerId).sort((a, b) => a.startedAt - b.startedAt)
  if (!rs.length) return <Card data-testid="progress-empty"><h2 className="mb-1 font-semibold">{x('Мой прогресс')}</h2><p className="text-sm text-muted">{x('Пройдите тренажёр на время — здесь появятся история, точность, скорость и график.')}</p></Card>
  const last = rs.slice(-30)
  const speeds = last.map(speedOf)
  const maxSpeed = Math.max(500, Math.ceil(Math.max(...speeds) / 500) * 500)
  const best = Math.max(...rs.map((r) => r.score))
  return (
    <Card data-testid="trainer-progress">
      <h2 className="mb-2 font-semibold">{x('Мой прогресс')}</h2>
      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label={x('Попыток')} value={rs.length} />
        <Stat label={x('Лучший балл')} value={`${best}%`} />
        <Stat label={x('Средняя точность')} value={`${Math.round((rs.reduce((a, r) => a + r.accuracy, 0) / rs.length) * 100)}%`} />
        <Stat label={x('Скорость (последняя), мс')} value={speedOf(rs[rs.length - 1])} />
      </div>
      <LineChart label={x('Балл и точность')} series={[
        { label: x('Балл, %'), points: last.map((r) => ({ x: r.startedAt, y: r.score, title: `${day(r.startedAt)}: ${r.score}%` })) },
        { label: x('Точность, %'), color: '#22c55e', points: last.map((r) => ({ x: r.startedAt, y: Math.round(r.accuracy * 100), title: `${day(r.startedAt)}: ${Math.round(r.accuracy * 100)}%` })) },
      ]} />
      <div className="mt-2 text-xs text-muted">{x('Скорость выполнения, мс на ответ (чем ниже, тем быстрее)')}</div>
      <LineChart height={140} max={maxSpeed} series={[{ color: '#f97316', points: last.map((r, i) => ({ x: r.startedAt, y: speeds[i], title: `${day(r.startedAt)}: ${speeds[i]}` })) }]} label={x('Скорость')} />
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-sm" data-testid="trainer-history">
          <thead className="text-left text-muted"><tr><th className="py-1">{x('Дата')}</th><th>{x('Уровень')}</th><th>{x('Балл')}</th><th>{x('Точность')}</th><th>{x('мс/ответ')}</th><th>{x('Время')}</th></tr></thead>
          <tbody>{rs.slice(-10).reverse().map((r) => (
            <tr key={r.id} className="border-t border-line">
              <td className="py-1"><Link className="text-sky-500" to={`/result/${r.id}`}>{day(r.startedAt)}</Link></td>
              <td>{levelOf(r) ?? '—'}</td><td>{r.score}%</td><td>{Math.round(r.accuracy * 100)}%</td><td className="tabular-nums">{speedOf(r)}</td><td className="tabular-nums">{fmtTime(r.durationMs)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">{x('Тренировочные показатели платформы. Они не являются официальными критериями годности ВЛЭК.')}</p>
    </Card>
  )
}
