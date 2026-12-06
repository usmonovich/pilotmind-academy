import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { useKey, useTimer } from '../lib/hooks'
import { useT } from '../lib/i18n'
import type { DetailRow, Mode, Outcome } from '../trainers/types'
import { Btn, NumPad, RunBar } from './ui'

export interface QuizItem {
  /** Правильный ответ в каноническом виде */
  answer: string
  options?: { value: string; label: ReactNode }[]
  /** Человекочитаемое описание задания для таблицы разбора */
  label?: string
}

interface Props<T extends QuizItem> {
  items: T[]
  mode: Mode
  timeLimitSec: number | null
  render: (item: T, index: number) => ReactNode
  input: 'choice' | 'number' | 'text'
  onFinish: (o: Outcome) => void
  /** сравнение ответа; по умолчанию — точное совпадение (для чисел — числовое) */
  check?: (item: T, given: string) => boolean
  optionsCols?: number
  /** Разрешить возвращаться к предыдущим заданиям (как в бланковых методиках) */
  allowBack?: boolean
  keyHint?: string
  extraMetrics?: (answers: (string | null)[], times: number[]) => Record<string, number>
  score?: (correct: number, total: number, answered: number) => number
}

const norm = (s: string) => s.trim().toLowerCase().replace(',', '.')
export function defaultCheck(item: QuizItem, given: string, input: Props<QuizItem>['input']) {
  if (input === 'number') return Math.abs(Number(norm(given)) - Number(item.answer)) < 1e-6
  return norm(given) === norm(item.answer)
}

/** Универсальный прогон «задание → ответ» с таймером, разбором и подсчётом ошибок. */
export function QuizRunner<T extends QuizItem>(p: Props<T>) {
  const t = useT()
  const [idx, setIdx] = useState(0)
  const [answers, setAnswers] = useState<(string | null)[]>(() => p.items.map(() => null))
  const [times, setTimes] = useState<number[]>(() => p.items.map(() => 0))
  const [typed, setTyped] = useState('')
  const [feedback, setFeedback] = useState<null | { ok: boolean; answer: string }>(null)
  const shownAt = useRef(performance.now())
  const done = useRef(false)
  const familiar = p.mode === 'familiar'

  const finish = useCallback(
    (ans = answers, tms = times) => {
      if (done.current) return
      done.current = true
      const check = (it: T, g: string) => (p.check ? p.check(it, g) : defaultCheck(it, g, p.input))
      let correct = 0, wrong = 0, missed = 0
      const details: DetailRow[] = p.items.map((it, i) => {
        const g = ans[i]
        const ok = g != null && check(it, g)
        if (g == null) missed++
        else if (ok) correct++
        else wrong++
        return { label: it.label ?? `${i + 1}`, given: g ?? '—', expected: it.answer, ok: g == null ? undefined : ok, ms: tms[i] || undefined }
      })
      const answered = correct + wrong
      const total = p.items.length
      const answeredTimes = tms.filter((x, i) => ans[i] != null && x > 0)
      const metrics: Record<string, number> = {
        answered,
        avgMs: answeredTimes.length ? Math.round(answeredTimes.reduce((a, b) => a + b, 0) / answeredTimes.length) : 0,
        ...(p.extraMetrics?.(ans, tms) ?? {}),
      }
      const durationMs = timer.getElapsed()
      p.onFinish({
        durationMs, total, correct, wrong, missed,
        accuracy: answered ? correct / answered : 0,
        score: p.score ? p.score(correct, total, answered) : Math.round((correct / total) * 100),
        metrics, details,
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [answers, times],
  )
  const timer = useTimer(familiar ? null : p.timeLimitSec, () => finishRef.current())
  const finishRef = useRef(finish)
  finishRef.current = finish

  const item = p.items[idx]
  const submit = (value: string) => {
    if (done.current || feedback) return
    const ms = Math.round(performance.now() - shownAt.current)
    const na = answers.slice(); na[idx] = value
    const nt = times.slice(); nt[idx] = (nt[idx] || 0) + ms
    setAnswers(na); setTimes(nt); setTyped('')
    const go = () => {
      setFeedback(null)
      const nextIdx = na.findIndex((a, i) => a == null && i > idx)
      const anyLeft = na.findIndex((a) => a == null)
      const n = nextIdx >= 0 ? nextIdx : anyLeft
      if (n < 0) return finish(na, nt)
      setIdx(n)
      shownAt.current = performance.now()
    }
    if (familiar) {
      const ok = p.check ? p.check(item, value) : defaultCheck(item, value, p.input)
      setFeedback({ ok, answer: item.answer })
      setTimeout(go, ok ? 500 : 1800)
    } else go()
  }

  useKey((e) => {
    if (p.input === 'number' || p.input === 'text') {
      if (/^[0-9]$/.test(e.key)) setTyped((v) => v + e.key)
      else if (e.key === '-' ) setTyped((v) => (v.startsWith('-') ? v.slice(1) : '-' + v))
      else if (e.key === ',' || e.key === '.') setTyped((v) => (v.includes('.') ? v : (v || '0') + '.'))
      else if (e.key === 'Backspace') setTyped((v) => v.slice(0, -1))
      else if (e.key === 'Enter' && typed && typed !== '-') submit(typed)
    } else if (item.options) {
      const opts = item.options ?? []
      const n = Number(e.key)
      if (n >= 1 && n <= opts.length) submit(opts[n - 1].value)
    }
  }, [typed, idx, feedback, answers])

  const progress = useMemo(() => `${t('task')} ${idx + 1}/${p.items.length}`, [idx, p.items.length, t])
  const opts = item.options ?? []
  return (
    <div>
      <RunBar remainingMs={timer.remainingMs} elapsedMs={timer.elapsedMs} progress={progress} onFinish={() => finish()} />
      <div className="mx-auto max-w-3xl" data-testid="quiz-item" data-answer={import.meta.env.DEV || import.meta.env.MODE === 'test' ? item.answer : undefined}>
        <div className="mb-4 flex justify-center">{p.render(item, idx)}</div>
        {feedback && (
          <div className={`mb-3 rounded-xl p-2 text-center font-semibold ${feedback.ok ? 'bg-emerald-600/20 text-emerald-400' : 'bg-rose-600/20 text-rose-400'}`}>
            {feedback.ok ? t('correct') : `${t('answer')}: ${feedback.answer}`}
          </div>
        )}
        {p.input === 'choice' ? (
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${p.optionsCols ?? Math.min(opts.length, 4)}, minmax(0,1fr))` }}>
            {opts.map((o, i) => (
              <button key={o.value} type="button" data-testid={`opt-${i}`} data-value={o.value} onClick={() => submit(o.value)}
                className={`flex min-h-12 items-center justify-center rounded-xl border border-line bg-card2 p-2 font-semibold hover:border-sky-500 active:scale-[.98] ${answers[idx] === o.value ? 'ring-2 ring-sky-500' : ''}`}>
                {o.label}
              </button>
            ))}
          </div>
        ) : (
          <NumPad value={typed} onChange={setTyped} onSubmit={() => submit(typed)} allowDot={p.input === 'number'} />
        )}
        <div className="mt-3 flex items-center justify-between text-sm text-muted">
          {p.allowBack ? <Btn variant="ghost" className="!py-1.5" disabled={idx === 0} onClick={() => { setIdx(idx - 1); shownAt.current = performance.now() }}>{t('back')}</Btn> : <span />}
          <span>{p.keyHint}</span>
          {p.allowBack ? <Btn variant="ghost" className="!py-1.5" disabled={idx >= p.items.length - 1} onClick={() => { setIdx(idx + 1); shownAt.current = performance.now() }}>{t('next')}</Btn> : <span />}
        </div>
      </div>
    </div>
  )
}
