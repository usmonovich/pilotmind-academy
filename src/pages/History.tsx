import { Link, useParams } from 'react-router-dom'
import { ResultView } from '../components/ResultView'
import { Btn } from '../components/ui'
import { fmtTime } from '../lib/hooks'
import { tr, useLang, useT } from '../lib/i18n'
import { deleteResult } from '../lib/storage'
import { useResults } from '../lib/useResults'
import { byId } from '../trainers/registry'

export function HistoryPage() {
  const t = useT()
  const lang = useLang()
  const rs = useResults()
  if (!rs) return null
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-bold">{t('history')}</h1>
      {rs.length === 0 && <p className="text-muted">{t('noData')}</p>}
      <div className="overflow-x-auto rounded-2xl border border-line">
        <table className="w-full text-sm">
          <thead className="bg-card2 text-left text-muted"><tr><th className="p-2">Дата</th><th>Тренажёр</th><th>Режим</th><th>Балл</th><th>Оценка</th><th>Время</th><th /></tr></thead>
          <tbody>{[...rs].reverse().map((r) => (
            <tr key={r.id} className="border-t border-line">
              <td className="p-2 whitespace-nowrap">{new Date(r.startedAt).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}</td>
              <td><Link className="text-sky-500" to={`/result/${r.id}`}>{tr(byId(r.trainerId)?.title ?? { ru: r.trainerId }, lang)}</Link>{r.examId && <span className="ml-1 text-xs text-muted">(комплекс)</span>}</td>
              <td>{r.mode === 'familiar' ? 'ознакомл.' : r.mode === 'exam' ? 'комплекс' : 'на время'}</td>
              <td className="tabular-nums">{r.score}%</td><td>{t(r.rating)}</td><td className="tabular-nums">{fmtTime(r.durationMs)}</td>
              <td><button type="button" className="px-2 text-rose-500" aria-label="Удалить" onClick={() => confirm('Удалить результат?') && deleteResult(r.id)}>✕</button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  )
}
export function ResultPage() {
  const { id } = useParams()
  const rs = useResults()
  if (!rs) return null
  const r = rs.find((x) => x.id === id)
  if (!r) return <p className="py-10 text-center text-muted">Результат не найден</p>
  return <div className="mx-auto max-w-3xl space-y-3"><Link to="/history"><Btn variant="ghost" className="!py-1.5 text-sm">← История</Btn></Link><ResultView r={r} /></div>
}
