import { Link } from 'react-router-dom'
import { tr, useLang, useT, x } from '../lib/i18n'
import { fmtTime } from '../lib/hooks'
import { byId } from '../trainers/registry'
import { sourceNames, type RunResult } from '../trainers/types'
import { Btn, Card, Stat } from './ui'

const RATING_COLOR = { excellent: 'text-emerald-500', norm: 'text-sky-500', weak: 'text-amber-500' }
export const fmtMetric = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(2).replace('.', ','))
export function ResultView({ r, onRetry, compact }: { r: RunResult; onRetry?: () => void; compact?: boolean }) {
  const t = useT()
  const lang = useLang()
  const def = byId(r.trainerId)
  const hideMetrics = new Set(['answered', 'gridSize'])
  return (
    <div className="space-y-4" data-testid="result">
      <Card className="text-center">
        <div className="text-sm text-muted">{def ? tr(def.title, lang) : r.trainerId}{r.mode === 'familiar' ? x(' · ознакомление') : ''}</div>
        {def?.unscored ? <div className="my-2 text-3xl font-bold">{x('Пройдено')}</div> : <div className={`my-2 text-4xl font-black ${RATING_COLOR[r.rating]}`} data-testid="rating">{t(r.rating)}</div>}
        {!def?.unscored && <div className="text-lg">{t('score')}: <b data-testid="score">{r.score}%</b></div>}
        {r.summary && <p className="mx-auto mt-2 max-w-xl text-sm text-muted">{r.summary}</p>}
        {r.mode === 'familiar' && <p className="mt-2 text-xs text-muted">{x('Ознакомительное прохождение без таймера не учитывается в рекордах и средних.')}</p>}
      </Card>
      {!def?.unscored && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label={t('correct')} value={r.correct} />
          <Stat label={t('wrong')} value={r.wrong} />
          <Stat label={t('missed')} value={r.missed} />
          <Stat label={t('elapsed')} value={fmtTime(r.durationMs)} />
          {Object.entries(r.metrics).filter(([k]) => !hideMetrics.has(k)).map(([k, v]) => (
            <Stat key={k} label={def?.metricLabels?.[k] ? tr(def.metricLabels[k], lang) : k === 'avgMs' ? x('Среднее время на задание, мс') : k} value={fmtMetric(v)} />
          ))}
        </div>
      )}
      {def && !compact && (
        <Card>
          <div className="mb-1 text-sm font-semibold">{t('criteria')}</div>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted">{def.criteria.map((c, i) => <li key={i}>{tr(c, lang)}</li>)}</ul>
          <div className="mt-2 text-xs text-muted">{x('Источник нормативов')}: {tr(sourceNames[def.criteriaSource], lang)}</div>
        </Card>
      )}
      {r.details && r.details.length > 0 && !compact && (
        <Card>
          <div className="mb-2 text-sm font-semibold">{x('Разбор')}</div>
          <div className="max-h-96 overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-card text-left text-muted"><tr><th className="py-1 pr-2">{x('Задание')}</th><th className="pr-2">{x('Ответ')}</th><th className="pr-2">{x('Верно')}</th><th>{x('Время')}</th></tr></thead>
              <tbody>{r.details.map((d, i) => (
                <tr key={i} className="border-t border-line">
                  <td className="py-1 pr-2">{d.label}</td>
                  <td className={`pr-2 ${d.ok === false ? 'text-rose-500' : d.ok ? 'text-emerald-500' : ''}`}>{d.given ?? ''}{d.note ? ` · ${d.note}` : ''}</td>
                  <td className="pr-2">{d.expected ?? ''}</td>
                  <td className="text-muted">{d.ms ? x('{0} с', (d.ms / 1000).toFixed(1)) : ''}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Card>
      )}
      {!compact && (
        <div className="flex flex-wrap justify-center gap-2">
          {onRetry && <Btn onClick={onRetry} data-testid="retry">{t('retry')}</Btn>}
          <Link to="/catalog"><Btn variant="ghost">{t('toCatalog')}</Btn></Link>
          <Link to="/stats"><Btn variant="ghost">{t('stats')}</Btn></Link>
        </div>
      )}
      <p className="text-center text-xs text-muted">{t('disclaimer')}</p>
    </div>
  )
}
