import { useRef, useState } from 'react'
import { CompassSvg } from '../components/svg'
import { Btn, RunBar } from '../components/ui'
import { useTimer } from '../lib/hooks'
import type { DetailRow, Mode, Outcome } from './types'
import { DIRS } from './gen'

export interface SheetCompass { labelDir: number; labelAngle: number; arrowAngle: number; answer: string }

/** Бланковый режим: все компасы сразу, по два в ряд, под каждым — восемь кнопок направлений.
 *  Отвечать можно в любом порядке и исправлять ответ до завершения. */
export function CompassSheet({ items, mode, timeLimitSec, onFinish }: { items: SheetCompass[]; mode: Mode; timeLimitSec: number | null; onFinish: (o: Outcome) => void }) {
  const [answers, setAnswers] = useState<(string | null)[]>(() => items.map(() => null))
  const times = useRef<number[]>(items.map(() => 0))
  const lastAt = useRef(performance.now())
  const done = useRef(false)
  const familiar = mode === 'familiar'
  const finish = () => {
    if (done.current) return
    done.current = true
    let correct = 0, wrong = 0, missed = 0
    const details: DetailRow[] = items.map((it, i) => {
      const g = answers[i]
      const ok = g === it.answer
      if (g == null) missed++
      else if (ok) correct++
      else wrong++
      return { label: `${i + 1}`, given: g ?? '—', expected: it.answer, ok: g == null ? undefined : ok, ms: times.current[i] || undefined }
    })
    const answered = correct + wrong
    const ts = times.current.filter((x, i) => answers[i] != null && x > 0)
    onFinish({
      durationMs: timer.getElapsed(), total: items.length, correct, wrong, missed,
      accuracy: answered ? correct / answered : 0,
      score: Math.round((correct / items.length) * 100),
      metrics: { answered, avgMs: ts.length ? Math.round(ts.reduce((a, b) => a + b, 0) / ts.length) : 0 },
      details,
    })
  }
  const fin = useRef(finish); fin.current = finish
  const timer = useTimer(timeLimitSec, () => fin.current())
  const answeredCount = answers.filter((a) => a != null).length
  const pick = (i: number, d: string) => {
    if (familiar && answers[i] != null) return
    const now = performance.now()
    if (answers[i] == null) times.current[i] = Math.round(now - lastAt.current)
    lastAt.current = now
    setAnswers((a) => a.map((x, k) => (k === i ? d : x)))
  }
  return (
    <div>
      <RunBar remainingMs={timer.remainingMs} elapsedMs={timer.elapsedMs} progress={`${answeredCount}/${items.length}`} onFinish={finish} />
      <div className="mx-auto grid max-w-3xl grid-cols-2 gap-2 sm:gap-3" data-testid="compass-sheet">
        {items.map((it, i) => {
          const a = answers[i]
          const show = familiar && a != null
          return (
            <div key={i} data-testid={`compass-${i}`} className={`min-w-0 rounded-2xl border p-2 ${show ? (a === it.answer ? 'border-emerald-500' : 'border-rose-500') : a ? 'border-sky-500/60' : 'border-line'} bg-card`}>
              <div className="flex items-center justify-between px-1 text-xs text-muted"><span>№ {i + 1}</span>{show && a !== it.answer && <span className="text-rose-400">верно: {it.answer}</span>}</div>
              <div className="flex justify-center"><CompassSvg labelDir={it.labelDir} labelAngle={it.labelAngle} arrowAngle={it.arrowAngle} size={150} /></div>
              <div className="mt-1 grid grid-cols-4 gap-1">
                {DIRS.map((d, k) => (
                  <button key={d} type="button" data-testid={`c${i}-opt-${k}`} data-answer={import.meta.env.MODE !== 'production' && d === it.answer ? 'true' : undefined}
                    onClick={() => pick(i, d)}
                    className={`min-w-0 rounded-lg border py-1.5 text-sm font-semibold ${a === d ? (show ? (d === it.answer ? 'border-emerald-500 bg-emerald-600 text-white' : 'border-rose-500 bg-rose-600 text-white') : 'border-sky-500 bg-sky-600 text-white') : 'border-line bg-card2 hover:border-sky-500'}`}>
                    {d}
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>
      <div className="mt-4 flex justify-center"><Btn onClick={finish} data-testid="sheet-finish" className="!px-10">Завершить ({answeredCount} из {items.length})</Btn></div>
    </div>
  )
}
