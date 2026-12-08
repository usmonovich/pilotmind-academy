/* ═════ ResultsDashboard: полнота, технические проверки, профиль шкал только при авторизованном расчёте ═════ */
import { Card } from '../components/ui'
import { x } from '../lib/i18n'
import type { QuestionBank } from './bank'
import type { Session } from './engine'
import { progressOf } from './progress'
import type { ScaleResult, ScoringResult } from './scoring'
import { sessionQuality, type Issue } from './validation'

export function IssueList({ issues, testId }: { issues: Issue[]; testId?: string }) {
  if (!issues.length) return null
  return (
    <ul className="space-y-1 text-sm" data-testid={testId}>
      {issues.map((i, k) => (
        <li key={k} className={`rounded-lg border px-2 py-1 ${i.level === 'error' ? 'border-rose-500/60 text-rose-400' : i.level === 'warning' ? 'border-amber-500/60 text-amber-500' : 'border-line text-muted'}`} data-code={i.code}>
          {x(i.message)}{i.numbers?.length ? `: ${i.numbers.slice(0, 40).join(', ')}${i.numbers.length > 40 ? ` … (+${i.numbers.length - 40})` : ''}` : ''}
        </li>
      ))}
    </ul>
  )
}

function ScaleBars({ scales, demo }: { scales: ScaleResult[]; demo: boolean }) {
  return (
    <div className="space-y-2" data-testid="scale-chart">
      {scales.map((s) => {
        const pct = Math.max(0, Math.min(100, ((s.value - s.min) / (s.max - s.min)) * 100))
        return (
          <div key={s.id}>
            <div className="flex justify-between text-sm"><span>{s.name}</span><span className="tabular-nums">{s.value}{s.unit ? ` ${s.unit}` : ''} <span className="text-muted">({s.min}–{s.max})</span></span></div>
            <div className="relative mt-1 h-3 overflow-hidden rounded-full bg-card2">
              {s.band?.map((bd, i) => <div key={i} title={bd.label} className="absolute inset-y-0 bg-sky-500/15" style={{ left: `${((bd.from - s.min) / (s.max - s.min)) * 100}%`, width: `${((bd.to - bd.from) / (s.max - s.min)) * 100}%` }} />)}
              <div className={`h-full rounded-full ${demo ? 'bg-violet-500' : 'bg-sky-500'}`} style={{ width: `${pct}%` }} />
            </div>
            {s.description && <div className="text-xs text-muted">{s.description}</div>}
          </div>
        )
      })}
    </div>
  )
}

export function ResultsDashboard({ bank, session, result }: { bank: QuestionBank; session: Session; result: ScoringResult | null }) {
  const p = progressOf(bank, session)
  const quality = sessionQuality(bank, session)
  return (
    <div className="space-y-3" data-testid="psy-results">
      <Card>
        <h2 className="mb-2 font-semibold">{x('Прохождение')}</h2>
        <div className="flex flex-wrap gap-4 text-sm">
          <div>{x('Ответов')}: <b data-testid="psy-answered">{p.answered} / {p.total}</b></div>
          <div>{x('Начато')}: {new Date(session.startedAt).toLocaleString('ru-RU')}</div>
          {session.completedAt && <div>{x('Завершено')}: {new Date(session.completedAt).toLocaleString('ru-RU')}</div>}
        </div>
        <div className="mt-2"><IssueList issues={quality} testId="psy-quality" /></div>
      </Card>
      {result ? (
        <Card>
          {result.demo && <div className="mb-2 rounded-lg bg-violet-500/15 px-2 py-1 text-sm font-semibold text-violet-400" data-testid="demo-badge">{x('ДЕМО — синтетические данные. Значения ничего не говорят о человеке.')}</div>}
          <h2 className="mb-1 font-semibold">{x('Шкалы')} · {result.providerName}</h2>
          {result.license && <div className="mb-2 text-xs text-muted">{x('Лицензия')}: {result.license}</div>}
          {result.authorized ? <ScaleBars scales={result.scales} demo={result.demo} /> : <p className="text-sm text-muted">{x('Расчёт не авторизован — профиль не показывается.')}</p>}
          {result.validity?.length ? <><h3 className="mb-1 mt-3 text-sm font-semibold">{x('Показатели достоверности (от сервиса)')}</h3><ScaleBars scales={result.validity} demo={result.demo} /></> : null}
          {result.notes?.map((n, i) => <p key={i} className="mt-2 text-xs text-muted">{n}</p>)}
        </Card>
      ) : (
        <Card>
          <h2 className="mb-1 font-semibold">{x('Шкалы')}</h2>
          <p className="text-sm text-muted" data-testid="no-scoring">{x('Для этого опросника не подключён авторизованный механизм подсчёта. Платформа не рассчитывает шкалы сама и не выдаёт заключений: подключите лицензированный сервис в разделе «Подсчёт результатов».')}</p>
        </Card>
      )}
      <p className="text-xs text-muted">{x('Результаты не являются диагнозом и заключением о профессиональной пригодности. Интерпретацию проводит только квалифицированный специалист.')}</p>
    </div>
  )
}
