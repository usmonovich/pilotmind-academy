import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Btn, Card, Segmented, Stat } from '../components/ui'
import { abilityById } from '../content/abilities'
import { saveExam } from '../lib/exam'
import { fmtTime } from '../lib/hooks'
import { tr, useLang, x } from '../lib/i18n'
import { createRng, randomSeed } from '../lib/rng'
import { newId } from '../lib/run'
import { allResults } from '../lib/storage'
import { loadWorkout, planSec, planWorkout, saveWorkout, stepSec, type WorkoutLevel, type WorkoutMinutes, type WorkoutState } from '../lib/workout'
import { byId, defaultConfig } from '../trainers/registry'
import type { RunResult } from '../trainers/types'
import { TrainerFlow } from './TrainerPage'

const LEVEL_NAMES: Record<WorkoutLevel, string> = { '1': 'Уровень 1', '2': 'Уровень 2', '3': 'Уровень 3', progressive: 'По нарастающей' }

export function WorkoutPage() {
  const lang = useLang()
  const [minutes, setMinutes] = useState<WorkoutMinutes>(30)
  const [levelMode, setLevelMode] = useState<WorkoutLevel>('progressive')
  const [seed, setSeed] = useState(() => randomSeed())
  const [w, setW] = useState<WorkoutState | null>(() => { const s = loadWorkout(); return s && !s.finishedAt ? s : null })
  const [resume, setResume] = useState(() => !!w)
  const plan = useMemo(() => planWorkout(createRng(seed), minutes, levelMode), [seed, minutes, levelMode])
  if (w && !resume) return <WorkoutRun w={w} onChange={(n) => { setW(n); saveWorkout(n) }} onExit={() => { saveWorkout(null); setW(null); setSeed(randomSeed()) }} />
  const start = () => { const n: WorkoutState = { id: newId(), minutes, levelMode, plan, k: 0, resultIds: [], resultSteps: [], skipped: [], startedAt: Date.now(), activeMs: 0 }; saveWorkout(n); setW(n); setResume(false) }
  const covered = new Set(plan.map((s) => s.abilityId)).size
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">{x('Комплексная тренировка')}</h1>
      <p className="text-muted">{x('Непрерывная тренировка из заданий 20 способностей на 30, 60 или 90 минут. План составляется случайно, способности не повторяются подряд, в конце — итог по каждому заданию.')}</p>
      {w && resume && (
        <Card className="border-sky-500" data-testid="workout-resume">
          <div className="font-semibold">{x('Есть незавершённая тренировка')}</div>
          <div className="text-sm text-muted">{x('{0} мин · выполнено {1} из {2}', w.minutes, w.k, w.plan.length)}</div>
          <div className="mt-2 flex gap-2"><Btn onClick={() => setResume(false)} data-testid="workout-continue">{x('Продолжить')}</Btn><Btn variant="ghost" onClick={() => { saveWorkout(null); setW(null); setResume(false) }}>{x('Начать заново')}</Btn></div>
        </Card>
      )}
      <Card>
        <div className="mb-2 text-sm font-semibold">{x('Продолжительность')}</div>
        <Segmented value={String(minutes)} onChange={(v) => setMinutes(Number(v) as WorkoutMinutes)} options={[30, 60, 90].map((m) => ({ value: String(m), label: x('{0} мин', m) }))} />
        <div className="mb-2 mt-3 text-sm font-semibold">{x('Сложность')}</div>
        <Segmented value={levelMode} onChange={setLevelMode} options={(Object.keys(LEVEL_NAMES) as WorkoutLevel[]).map((v) => ({ value: v, label: x(LEVEL_NAMES[v]) }))} />
      </Card>
      <Card data-testid="workout-plan">
        <div className="mb-2 flex flex-wrap items-center gap-2"><h2 className="font-semibold">{x('План')}</h2>
          <span className="text-sm text-muted">{x('{0} заданий · ≈ {1} мин · способностей: {2} из 20', plan.length, Math.round(planSec(plan) / 60), covered)}</span>
          <button type="button" className="ml-auto text-sm text-sky-500" onClick={() => setSeed(randomSeed())}>{x('Другой порядок')}</button></div>
        <ol className="max-h-72 list-decimal space-y-0.5 overflow-auto pl-6 text-sm">{plan.map((s, i) => (
          <li key={i}>{tr(abilityById(s.abilityId)!.title, lang)} <span className="text-muted">· {x('ур. {0}', s.level)} · ≈ {fmtTime(stepSec(s) * 1000)}</span></li>
        ))}</ol>
      </Card>
      <Btn className="w-full !py-3.5 text-lg" onClick={start} data-testid="workout-start">{x('Начать тренировку')}</Btn>
      <p className="text-center text-xs text-muted">{x('Тренировочные показатели платформы. Они не являются официальными критериями годности ВЛЭК.')}</p>
    </div>
  )
}

function WorkoutRun({ w, onChange, onExit }: { w: WorkoutState; onChange: (w: WorkoutState) => void; onExit: () => void }) {
  const lang = useLang()
  const [running, setRunning] = useState(false)
  const [results, setResults] = useState<RunResult[]>([])
  const stepStart = useRef(Date.now())
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id) }, [])
  useEffect(() => { allResults().then((all) => setResults(w.resultIds.map((id) => all.find((r) => r.id === id)).filter(Boolean) as RunResult[])) }, [w.resultIds])
  const budgetMs = w.minutes * 60000
  const finished = !!w.finishedAt || w.k >= w.plan.length
  const spent = w.activeMs + (finished ? 0 : now - stepStart.current)
  const avgOf = (rs: RunResult[]) => (rs.length ? Math.round(rs.reduce((a, r) => a + r.score, 0) / rs.length) : 0)
  const record = (n: WorkoutState, rs: RunResult[]) => saveExam({ id: w.id, title: `Комплексная тренировка ${w.minutes} мин`, at: Date.now(), resultIds: n.resultIds, avg: avgOf(rs), target: 0, passed: true })
  const advance = (r?: RunResult) => {
    const activeMs = w.activeMs + (Date.now() - stepStart.current)
    const k = w.k + 1
    const done = k >= w.plan.length || activeMs >= budgetMs
    const rs = r ? [...results, r] : results
    const n: WorkoutState = { ...w, k, activeMs, finishedAt: done ? Date.now() : undefined,
      resultIds: r ? [...w.resultIds, r.id] : w.resultIds, resultSteps: r ? [...(w.resultSteps ?? []), w.k] : w.resultSteps ?? [], skipped: r ? w.skipped : [...w.skipped, w.k] }
    stepStart.current = Date.now(); setRunning(false); setResults(rs)
    if (done) record(n, rs)
    onChange(n)
  }
  const stop = () => { const n = { ...w, activeMs: w.activeMs + (Date.now() - stepStart.current), finishedAt: Date.now() }; record(n, results); onChange(n) }
  if (finished) return <WorkoutSummary w={w} results={results} onExit={onExit} />
  const step = w.plan[w.k]
  const def = byId(step.trainerId)!
  const ab = abilityById(step.abilityId)!
  const config = { ...defaultConfig(def), ...step.config }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold">{x('Комплексная тренировка')} · {x('{0} мин', w.minutes)}</span>
        <span className="ml-auto text-muted">{x('Задание {0} из {1}', w.k + 1, w.plan.length)}</span>
        <span className="font-mono tabular-nums" data-testid="workout-clock">{fmtTime(spent)} / {fmtTime(budgetMs)}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-card2"><div className="h-full bg-sky-500" style={{ width: `${Math.min(100, (spent / budgetMs) * 100)}%` }} /></div>
      {running ? <TrainerFlow key={w.k} def={def} config={config} mode="exam" examId={w.id} onDone={(r) => advance(r)} /> : (
        <Card className="mx-auto max-w-2xl space-y-3" data-testid="workout-step">
          <div className="text-sm text-muted">{tr(ab.title, lang)} · {x('Уровень {0}', step.level)}</div>
          <h2 className="text-xl font-bold">{tr(def.title, lang)}</h2>
          {def.instructions.map((p, i) => <p key={i} className="text-sm">{tr(p, lang)}</p>)}
          <div className="flex flex-wrap gap-2">
            <Btn className="flex-1" onClick={() => setRunning(true)} data-testid="workout-step-start">{x('Начать')}</Btn>
            <Btn variant="ghost" onClick={() => advance()} data-testid="workout-skip">{x('Пропустить')}</Btn>
            <Btn variant="ghost" onClick={stop} data-testid="workout-stop">{x('Завершить тренировку')}</Btn>
          </div>
        </Card>
      )}
    </div>
  )
}

function WorkoutSummary({ w, results, onExit }: { w: WorkoutState; results: RunResult[]; onExit: () => void }) {
  const lang = useLang()
  const avg = results.length ? Math.round(results.reduce((a, r) => a + r.score, 0) / results.length) : 0
  const acc = results.length ? Math.round((results.reduce((a, r) => a + r.accuracy, 0) / results.length) * 100) : 0
  return (
    <div className="mx-auto max-w-3xl space-y-4" data-testid="workout-summary">
      <Card className="text-center">
        <div className="text-sm text-muted">{x('Комплексная тренировка')} · {x('{0} мин', w.minutes)}</div>
        <div className="my-2 text-5xl font-black text-sky-500">{avg}%</div>
        <div className="text-sm text-muted">{x('Средний тренировочный балл по выполненным заданиям')}</div>
      </Card>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label={x('Выполнено заданий')} value={`${results.length}/${w.plan.length}`} />
        <Stat label={x('Пропущено')} value={w.skipped.length} />
        <Stat label={x('Средняя точность')} value={`${acc}%`} />
        <Stat label={x('Время тренировки')} value={fmtTime(w.activeMs)} />
      </div>
      <Card>
        <table className="w-full text-sm"><thead className="text-left text-muted"><tr><th className="py-1">{x('Способность')}</th><th>{x('Уровень')}</th><th>{x('Балл')}</th><th>{x('Точность')}</th></tr></thead>
          <tbody>{results.map((r) => { const s = w.plan[w.resultSteps?.[w.resultIds.indexOf(r.id)] ?? -1] ?? w.plan.find((p) => p.trainerId === r.trainerId)!; return (
            <tr key={r.id} className="border-t border-line"><td className="py-1.5"><Link className="text-sky-500" to={`/result/${r.id}`}>{tr(abilityById(s.abilityId)!.title, lang)}</Link></td><td>{s.level}</td><td>{r.score}%</td><td>{Math.round(r.accuracy * 100)}%</td></tr>) })}</tbody>
        </table>
      </Card>
      <p className="text-center text-xs text-muted">{x('Тренировочные показатели платформы. Они не являются официальными критериями годности ВЛЭК.')}</p>
      <div className="flex justify-center gap-2"><Btn onClick={onExit} data-testid="workout-new">{x('Новая тренировка')}</Btn><Link to="/stats"><Btn variant="ghost">{x('Статистика')}</Btn></Link></div>
    </div>
  )
}
