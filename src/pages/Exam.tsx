import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Btn, Card, Segmented } from '../components/ui'
import { getProfiles } from '../lib/content'
import { examSummary, loadExams, randomSteps, saveExam } from '../lib/exam'
import { tr, useLang, x } from '../lib/i18n'
import { createRng, randomSeed } from '../lib/rng'
import { newId } from '../lib/run'
import { useSettings } from '../lib/settings'
import type { ProfileStep } from '../content/profiles'
import { byId, defaultConfig, TRAINERS } from '../trainers/registry'
import { categoryNames, type Category, type RunResult } from '../trainers/types'
import { TrainerFlow } from './TrainerPage'

type Build = 'preset' | 'custom' | 'random'
export function ExamPage() {
  const lang = useLang()
  const { s } = useSettings()
  const profiles = getProfiles(TRAINERS.map((d) => d.id))
  const [build, setBuild] = useState<Build>('preset')
  const [pid, setPid] = useState(profiles[0].id)
  const [custom, setCustom] = useState<string[]>([])
  const [cats, setCats] = useState<Category[]>(['attention', 'spatial', 'memory'])
  const [per, setPer] = useState(1)
  const [target, setTarget] = useState(s.target)
  const [run, setRun] = useState<{ title: string; steps: ProfileStep[] } | null>(null)
  const scorable = TRAINERS.filter((d) => !d.unscored)
  if (run) return <ExamRun title={run.title} steps={run.steps} target={target} onExit={() => setRun(null)} />
  const profile = profiles.find((p) => p.id === pid)!
  const start = () => {
    if (build === 'preset') setRun({ title: x(profile.title), steps: profile.steps })
    else if (build === 'custom') setRun({ title: x('Свой комплекс'), steps: custom.map((trainerId) => ({ trainerId })) })
    else setRun({ title: x('Случайный комплекс'), steps: randomSteps(createRng(randomSeed()), scorable, cats, per) })
  }
  const canStart = build === 'preset' || (build === 'custom' ? custom.length > 0 : cats.length > 0)
  const history = loadExams().slice(-5).reverse()
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">{x('Пробный комплекс')}</h1>
      <p className="text-muted">{x('Соберите набор тренажёров и пройдите их подряд. В конце — результат по каждому и средний балл комплекса. Ориентир {0}% — тренировочный, а не официальный проходной балл.', target)}</p>
      <Segmented value={build} onChange={setBuild} options={[{ value: 'preset', label: x('Готовый набор') }, { value: 'custom', label: x('Конструктор') }, { value: 'random', label: x('Случайный по категориям') }]} />
      {build === 'preset' && (
        <div className="space-y-2">
          {profiles.map((p) => (
            <label key={p.id} className={`block cursor-pointer rounded-2xl border p-4 ${pid === p.id ? 'border-sky-500 bg-sky-500/5' : 'border-line bg-card'}`}>
              <input type="radio" name="profile" className="mr-2" checked={pid === p.id} onChange={() => setPid(p.id)} />
              <b>{x(p.title)}</b>
              {p.status === 'unverified' && <span className="ml-2 rounded bg-amber-500/20 px-1.5 text-xs text-amber-500">{x('не верифицирован')}</span>}
              {p.status === 'documented' && <span className="ml-2 rounded bg-emerald-500/20 px-1.5 text-xs text-emerald-500">{x('по документу')}</span>}
              <div className="mt-1 text-sm text-muted">{x(p.description)}</div>
              {p.source && <div className="mt-1 text-xs text-muted">{x('Источник')}: {x(p.source)}</div>}
              <div className="mt-1 text-xs">{p.steps.map((st) => tr(byId(st.trainerId)!.title, lang)).join(' → ')}</div>
            </label>
          ))}
        </div>
      )}
      {build === 'custom' && (
        <Card>
          <div className="mb-2 text-sm text-muted">{x('Отметьте тренажёры в нужном порядке (порядок = порядок отметки).')}</div>
          <div className="grid gap-1 sm:grid-cols-2">{scorable.map((d) => (
            <label key={d.id} className="flex items-center gap-2 rounded-lg p-1.5 hover:bg-card2">
              <input type="checkbox" checked={custom.includes(d.id)} onChange={(e) => setCustom((c) => (e.target.checked ? [...c, d.id] : c.filter((x) => x !== d.id)))} />
              {custom.includes(d.id) && <span className="text-xs text-sky-500">{custom.indexOf(d.id) + 1}</span>}{tr(d.title, lang)}
            </label>
          ))}</div>
        </Card>
      )}
      {build === 'random' && (
        <Card>
          <div className="flex flex-wrap gap-2">{(Object.keys(categoryNames) as Category[]).filter((c) => c !== 'personality').map((c) => (
            <label key={c} className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-sm"><input type="checkbox" checked={cats.includes(c)} onChange={(e) => setCats((x) => (e.target.checked ? [...x, c] : x.filter((y) => y !== c)))} />{tr(categoryNames[c], lang)}</label>
          ))}</div>
          <label className="mt-3 flex items-center gap-2 text-sm">{x('Тренажёров из каждой категории: ')}<input type="number" min={1} max={4} value={per} onChange={(e) => setPer(Math.max(1, Math.min(4, Number(e.target.value))))} className="w-16 rounded-lg border border-line bg-card2 p-1" /></label>
        </Card>
      )}
      <label className="flex items-center gap-2 text-sm">{x('Ориентир комплекса, %: ')}<input type="number" min={50} max={100} value={target} onChange={(e) => setTarget(Number(e.target.value))} className="w-20 rounded-lg border border-line bg-card2 p-1" /></label>
      <Btn className="w-full !py-3.5 text-lg" disabled={!canStart} onClick={start} data-testid="start-exam">{x('Начать комплекс')}</Btn>
      {history.length > 0 && (
        <Card>
          <h2 className="mb-2 font-semibold">{x('Прошлые комплексы')}</h2>
          <ul className="divide-y divide-line text-sm">{history.map((e) => <li key={e.id} className="flex justify-between py-1.5"><span>{new Date(e.at).toLocaleDateString('ru-RU')} · {x(e.title)}</span><span className={e.passed ? 'text-emerald-500' : 'text-amber-500'}>{e.avg}% / {e.target}%</span></li>)}</ul>
        </Card>
      )}
    </div>
  )
}

function ExamRun({ title, steps, target, onExit }: { title: string; steps: ProfileStep[]; target: number; onExit: () => void }) {
  const lang = useLang()
  const examId = useMemo(() => newId(), [])
  const [k, setK] = useState(0)
  const [running, setRunning] = useState(false)
  const [results, setResults] = useState<RunResult[]>([])
  const unscored = useMemo(() => new Set(TRAINERS.filter((d) => d.unscored).map((d) => d.id)), [])
  if (k >= steps.length) {
    const sum = examSummary(results, target, unscored)
    return (
      <div className="mx-auto max-w-3xl space-y-4" data-testid="exam-summary">
        <Card className="text-center">
          <div className="text-sm text-muted">{title}</div>
          <div className={`my-2 text-5xl font-black ${sum.passed ? 'text-emerald-500' : 'text-amber-500'}`}>{sum.avg}%</div>
          <div>{sum.passed ? x('Ориентир {0}% достигнут', target) : x('Ниже ориентира {0}%', target)}</div>
          <div className="mt-1 text-xs text-muted">{x('Средний тренировочный балл по всем тренажёрам комплекса. Не является официальным результатом профотбора.')}</div>
        </Card>
        <Card>
          <table className="w-full text-sm"><thead className="text-left text-muted"><tr><th className="py-1">{x('Тренажёр')}</th><th>{x('Балл')}</th><th>{x('Оценка')}</th></tr></thead>
            <tbody>{results.map((r) => <tr key={r.id} className="border-t border-line"><td className="py-1.5"><Link className="text-sky-500" to={`/result/${r.id}`}>{tr(byId(r.trainerId)!.title, lang)}</Link></td><td className={r.score < target ? 'text-amber-500' : ''}>{r.score}%</td><td>{x(r.rating === 'excellent' ? 'Отлично' : r.rating === 'norm' ? 'Норма' : 'Слабо')}</td></tr>)}</tbody>
          </table>
        </Card>
        <Btn className="w-full" onClick={onExit}>{x('К выбору комплекса')}</Btn>
      </div>
    )
  }
  const step = steps[k]
  const def = byId(step.trainerId)!
  const config = { ...defaultConfig(def), ...(step.config ?? {}) }
  const done = (r: RunResult) => {
    const all = [...results, r]
    setResults(all); setRunning(false); setK(k + 1)
    if (k + 1 >= steps.length) { const s = examSummary(all, target, unscored); saveExam({ id: examId, title, at: Date.now(), resultIds: all.map((x) => x.id), avg: s.avg, target, passed: s.passed }) }
  }
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm text-muted"><span>{title}</span><span className="ml-auto">{x('Шаг {0} из {1}', k + 1, steps.length)}</span></div>
      <div className="h-1.5 overflow-hidden rounded-full bg-card2"><div className="h-full bg-sky-500" style={{ width: `${(k / steps.length) * 100}%` }} /></div>
      {running ? <TrainerFlow key={k} def={def} config={config} mode="exam" examId={examId} onDone={done} /> : (
        <Card className="mx-auto max-w-2xl space-y-3">
          <h2 className="text-xl font-bold">{tr(def.title, lang)}</h2>
          {def.instructions.map((p, i) => <p key={i} className="text-sm">{tr(p, lang)}</p>)}
          <div className="flex gap-2"><Btn className="flex-1" onClick={() => setRunning(true)} data-testid="exam-step-start">{x('Начать')}</Btn><Btn variant="ghost" onClick={onExit}>{x('Прервать')}</Btn></div>
        </Card>
      )}
    </div>
  )
}
