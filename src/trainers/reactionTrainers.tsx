import { useCallback, useEffect, useRef, useState } from 'react'
import { Btn, RunBar } from '../components/ui'
import { useTimer } from '../lib/hooks'
import { createRng } from '../lib/rng'
import { mean, median, num, scoreByTime, sd, str } from './common'
import type { DetailRow, Outcome, Rating, TrainerDef } from './types'

const rateBy = (v: number, exc: number, nrm: number): Rating => (v <= exc ? 'excellent' : v <= nrm ? 'norm' : 'weak')
let audioCtx: AudioContext | null = null
export function beep(freq = 1000, ms = 150) {
  try {
    audioCtx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    const o = audioCtx.createOscillator(), g = audioCtx.createGain()
    o.frequency.value = freq
    g.gain.value = 0.25
    o.connect(g).connect(audioCtx.destination)
    o.start()
    o.stop(audioCtx.currentTime + ms / 1000)
  } catch { /* аудио недоступно */ }
}

/* ═════ Общий цикл реакции ═════ */
type Stim = { kind: number }
function ReactionLoop({ seed, trials, choices, audio, onFinish }: { seed: number; trials: number; choices: number; audio?: boolean; onFinish: (o: Outcome) => void }) {
  const rng = useRef(createRng(seed))
  const [i, setI] = useState(0)
  const [phase, setPhase] = useState<'ready' | 'wait' | 'go' | 'fb'>('ready')
  const [stim, setStim] = useState<Stim>({ kind: 0 })
  const [msg, setMsg] = useState('')
  const goAt = useRef(0)
  const to = useRef<ReturnType<typeof setTimeout>>()
  const rec = useRef<{ rt: number | null; ok: boolean; early: boolean }[]>([])
  const timer = useTimer(null)
  const startTrial = useCallback(() => {
    setPhase('wait'); setMsg('')
    const fore = 1000 + rng.current.next() * 2000
    to.current = setTimeout(() => {
      const kind = rng.current.int(0, choices - 1)
      setStim({ kind }); setPhase('go'); goAt.current = performance.now()
      if (audio) beep(800 + kind * 400)
      to.current = setTimeout(() => respRef.current(-1, true), 2000)
    }, fore)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choices, audio])
  const next = (n: number) => {
    setPhase('fb')
    setTimeout(() => {
      if (n >= trials) {
        const r = rec.current
        const ok = r.filter((x) => x.ok && x.rt != null).map((x) => x.rt!)
        const early = r.filter((x) => x.early).length
        const wrong = r.filter((x) => !x.ok && !x.early && x.rt != null).length
        const missed = r.filter((x) => x.rt == null && !x.early).length
        onFinish({ durationMs: timer.getElapsed(), total: trials, correct: ok.length, wrong: wrong + early, missed, accuracy: ok.length / trials,
          score: 0, metrics: { medianMs: Math.round(median(ok)), meanMs: Math.round(mean(ok)), sdMs: Math.round(sd(ok)), falseStarts: early },
          details: r.map((x, k) => ({ label: `${k + 1}`, given: x.early ? 'фальстарт' : x.rt == null ? 'нет ответа' : `${Math.round(x.rt)} мс`, ok: x.ok })) })
      } else { setI(n); startTrial() }
    }, 700)
  }
  const respond = (choice: number, timeout = false) => {
    if (phase === 'wait' && !timeout) {
      clearTimeout(to.current)
      rec.current.push({ rt: null, ok: false, early: true })
      setMsg('Фальстарт!')
      return next(i + 1)
    }
    if (phase !== 'go' && !timeout) return
    clearTimeout(to.current)
    if (timeout) { rec.current.push({ rt: null, ok: false, early: false }); setMsg('Нет ответа'); return next(i + 1) }
    const rt = performance.now() - goAt.current
    const ok = choices === 1 || choice === stim.kind
    rec.current.push({ rt, ok, early: false })
    setMsg(ok ? `${Math.round(rt)} мс` : 'Ошибка выбора')
    next(i + 1)
  }
  const respRef = useRef(respond); respRef.current = respond
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.repeat) return
      const map: Record<string, number> = choices === 1 ? { ' ': 0, Enter: 0 } : { ArrowLeft: 0, ArrowDown: 1, ArrowRight: 2, '1': 0, '2': 1, '3': 2 }
      if (e.key in map) { e.preventDefault(); respRef.current(map[e.key]) }
    }
    window.addEventListener('keydown', h)
    return () => { window.removeEventListener('keydown', h); clearTimeout(to.current) }
  }, [choices])
  const COL = ['#ef4444', '#22c55e', '#3b82f6']
  return (
    <div>
      <RunBar remainingMs={null} elapsedMs={timer.elapsedMs} progress={`${Math.min(i + 1, trials)}/${trials}`} />
      {phase === 'ready' ? (
        <div className="text-center"><Btn className="!px-10 !py-4 text-lg" onClick={startTrial} data-testid="ready">Готов</Btn></div>
      ) : (
        <div className="flex flex-col items-center gap-4">
          <button type="button" data-testid="react-area" onPointerDown={() => choices === 1 && respond(0)}
            className="grid h-64 w-full max-w-md place-items-center rounded-3xl border border-line select-none" style={{ background: 'var(--stim-paper)', touchAction: 'manipulation' }}>
            {phase === 'go' && !audio && <span className="block h-32 w-32 rounded-full" style={{ background: choices === 1 ? '#22c55e' : COL[stim.kind], marginLeft: choices === 3 ? `${(stim.kind - 1) * 140}px` : 0 }} />}
            {phase === 'go' && audio && <span className="text-xl text-slate-500">♪</span>}
            {phase === 'wait' && <span className="text-slate-500">ждите сигнал…</span>}
            {phase === 'fb' && <span className="text-2xl font-bold text-slate-700">{msg}</span>}
          </button>
          {choices === 3 && (
            <div className="grid w-full max-w-md grid-cols-3 gap-2">
              {COL.map((c, k) => <button key={k} type="button" onPointerDown={() => respond(k)} className="h-16 rounded-xl border border-line" style={{ background: c }} aria-label={`Ответ ${k + 1}`} />)}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
const rtLabels = { medianMs: { ru: 'Медиана, мс' }, meanMs: { ru: 'Среднее, мс' }, sdMs: { ru: 'Разброс (σ), мс' }, falseStarts: { ru: 'Фальстарты' } }
const trialsSetting = (d: number) => ({ key: 'trials', label: { ru: 'Число попыток' }, type: 'number' as const, min: 5, max: 100, step: 5, default: d })

export const simpleReaction: TrainerDef = {
  id: 'simple-reaction', category: 'reaction',
  title: { ru: 'Простая зрительная реакция', uz: 'Oddiy ko‘rish reaksiyasi', en: 'Simple visual reaction' },
  short: { ru: 'Нажмите сразу, как только появится зелёный круг', en: 'Respond as soon as the green circle appears' },
  instructions: [{ ru: 'Нажмите «Готов». Через случайную паузу появится зелёный круг — сразу нажмите на поле (или пробел). Нажатие до сигнала — фальстарт.' }],
  criteria: [{ ru: 'Тренировочный ориентир по медиане времени: ≤ 250 мс — отлично, ≤ 320 мс — норма. Результат зависит от устройства: у сенсорных экранов задержка выше.' }],
  criteriaSource: 'platform', needsKeyboard: false,
  settings: [trialsSetting(20)], metricLabels: rtLabels,
  rate: (o) => (o.wrong > o.total * 0.15 ? 'weak' : rateBy(o.metrics.medianMs || 9999, 250, 320)),
  Run: ({ config, seed, onFinish }) => <ReactionLoop seed={seed} trials={num(config, 'trials', 20)} choices={1} onFinish={(o) => onFinish({ ...o, score: Math.round(scoreByTime(o.metrics.medianMs || 9999, 250, 320) * o.accuracy) })} />,
}
export const choiceReaction: TrainerDef = {
  id: 'choice-reaction', category: 'reaction',
  title: { ru: 'Сложная зрительная реакция', uz: 'Murakkab reaksiya', en: 'Choice reaction' },
  short: { ru: 'Реагируйте кнопкой нужного цвета', en: 'Respond with the matching color button' },
  instructions: [{ ru: 'Появляется красный, зелёный или синий круг. Нажмите кнопку того же цвета (клавиши ← ↓ → или 1 2 3) как можно быстрее и без ошибок.' }],
  criteria: [{ ru: 'Тренировочный ориентир по медиане: ≤ 450 мс — отлично, ≤ 600 мс — норма; ошибок выбора не более 10 %.' }],
  criteriaSource: 'platform',
  settings: [trialsSetting(30)], metricLabels: rtLabels,
  rate: (o) => (o.wrong > o.total * 0.1 ? 'weak' : rateBy(o.metrics.medianMs || 9999, 450, 600)),
  Run: ({ config, seed, onFinish }) => <ReactionLoop seed={seed} trials={num(config, 'trials', 30)} choices={3} onFinish={(o) => onFinish({ ...o, score: Math.round(scoreByTime(o.metrics.medianMs || 9999, 450, 600) * o.accuracy) })} />,
}
export const auditoryReaction: TrainerDef = {
  id: 'auditory-reaction', category: 'reaction',
  title: { ru: 'Слуховая реакция', uz: 'Eshitish reaksiyasi', en: 'Auditory reaction' },
  short: { ru: 'Нажмите, как только услышите звуковой сигнал', en: 'Respond as soon as you hear the tone' },
  instructions: [{ ru: 'Включите звук. После «Готов» через случайную паузу прозвучит сигнал — сразу нажмите на поле или пробел.' }],
  criteria: [{ ru: 'Тренировочный ориентир по медиане: ≤ 230 мс — отлично, ≤ 300 мс — норма. Bluetooth-наушники добавляют задержку — используйте динамик или проводные наушники.' }],
  criteriaSource: 'platform', needsAudio: true,
  settings: [trialsSetting(20)], metricLabels: rtLabels,
  rate: (o) => (o.wrong > o.total * 0.15 ? 'weak' : rateBy(o.metrics.medianMs || 9999, 230, 300)),
  Run: ({ config, seed, onFinish }) => <ReactionLoop seed={seed} trials={num(config, 'trials', 20)} choices={1} audio onFinish={(o) => onFinish({ ...o, score: Math.round(scoreByTime(o.metrics.medianMs || 9999, 230, 300) * o.accuracy) })} />,
}

/* ═════ РДО ═════ */
interface RdoTrial { travelMs: number; startAngle: number }
export function rdoTrials(seed: number, n: number, minS = 0.8, maxS = 1.4): RdoTrial[] {
  const r = createRng(seed)
  return Array.from({ length: n }, () => ({ travelMs: Math.round((minS + r.next() * (maxS - minS)) * 1000), startAngle: r.int(0, 359) }))
}
/** Ошибка остановки: плюс — запоздание, минус — опережение. */
export const rdoError = (pressAt: number, startAt: number, travelMs: number) => Math.round(pressAt - (startAt + travelMs))
export const rdo: TrainerDef = {
  id: 'rdo', category: 'reaction',
  title: { ru: 'Реакция на движущийся объект (РДО)', uz: 'Harakatlanuvchi obyektga reaksiya', en: 'Moving-object reaction' },
  short: { ru: 'Остановите движущуюся точку точно на метке', en: 'Stop the moving dot exactly on the mark' },
  instructions: [
    { ru: 'Точка движется к вертикальной метке. Нажмите пробел или на поле в тот момент, когда точка совпадёт с меткой.' },
    { ru: 'По Руководству 57-р время движения объекта до метки — 0,8–1,4 с. Варианты: линейное движение, движение по кругу, «с исчезновением» (точка пропадает перед меткой — нужно спрогнозировать момент).' },
    { ru: 'Ошибка измеряется по точным временным меткам: «+» — запоздание, «−» — опережение.' },
  ],
  criteria: [{ ru: 'Тренировочный ориентир по средней абсолютной ошибке: ≤ 30 мс — отлично, ≤ 60 мс — норма. Баланс запаздываний и опережений показывается отдельно.' }],
  criteriaSource: 'platform',
  settings: [trialsSetting(20), { key: 'variant', label: { ru: 'Вариант' }, type: 'select', default: 'line', options: [{ value: 'line', label: { ru: 'Линейное движение' } }, { value: 'circle', label: { ru: 'По кругу' } }, { value: 'hide', label: { ru: 'С исчезновением' } }] }],
  metricLabels: { meanAbsMs: { ru: 'Средняя |ошибка|, мс' }, biasMs: { ru: 'Смещение, мс (+ позже)' }, early: { ru: 'Опережений' }, late: { ru: 'Запаздываний' }, exact: { ru: 'Точных (±10 мс)' }, sdMs: { ru: 'Разброс (σ), мс' } },
  rate: (o) => rateBy(o.metrics.meanAbsMs ?? 9999, 30, 60),
  Run: ({ config, seed, onFinish }) => <RdoRun seed={seed} n={num(config, 'trials', 20)} variant={str(config, 'variant', 'line')} onFinish={onFinish} />,
}
function RdoRun({ seed, n, variant, onFinish }: { seed: number; n: number; variant: string; onFinish: (o: Outcome) => void }) {
  const trials = useRef(rdoTrials(seed, n)).current
  const [i, setI] = useState(0)
  const [running, setRunning] = useState(false)
  const [last, setLast] = useState<number | null>(null)
  const [, force] = useState(0)
  const startAt = useRef(0)
  const errs = useRef<(number | null)[]>([])
  const raf = useRef(0)
  const timer = useTimer(null)
  const total = trials[i]?.travelMs ?? 1000
  const overMs = 600 // после метки точка движется ещё 0,6 с
  const begin = () => {
    setLast(null); setRunning(true); startAt.current = performance.now()
    const tick = () => {
      const el = performance.now() - startAt.current
      if (el > total + overMs) { stop(null); return }
      force((x) => x + 1)
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
  }
  const stop = (pressAt: number | null) => {
    cancelAnimationFrame(raf.current)
    setRunning(false)
    const e = pressAt == null ? null : rdoError(pressAt, startAt.current, total)
    errs.current.push(e)
    setLast(e ?? NaN)
    if (errs.current.length >= n) {
      const es = errs.current.filter((x): x is number => x != null)
      const abs = es.map(Math.abs)
      const exact = abs.filter((x) => x <= 10).length
      const details: DetailRow[] = errs.current.map((x, k) => ({ label: `${k + 1}`, given: x == null ? 'нет нажатия' : `${x > 0 ? '+' : ''}${x} мс`, ok: x != null && Math.abs(x) <= 30 }))
      const meanAbs = Math.round(mean(abs))
      onFinish({ durationMs: timer.getElapsed(), total: n, correct: exact, wrong: es.length - exact, missed: n - es.length, accuracy: es.length ? exact / es.length : 0,
        score: Math.round(scoreByTime(meanAbs || 9999, 30, 60) * (es.length / n)),
        metrics: { meanAbsMs: meanAbs, biasMs: Math.round(mean(es)), early: es.filter((x) => x < 0).length, late: es.filter((x) => x > 0).length, exact, sdMs: Math.round(sd(es)) }, details })
    } else setTimeout(() => setI((k) => k + 1), 0)
  }
  const press = () => { if (running) stop(performance.now()); else if (errs.current.length < n) begin() }
  const pressRef = useRef(press); pressRef.current = press
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === ' ' && !e.repeat) { e.preventDefault(); pressRef.current() } }
    window.addEventListener('keydown', h)
    return () => { window.removeEventListener('keydown', h); cancelAnimationFrame(raf.current) }
  }, [])
  const el = running ? performance.now() - startAt.current : 0
  const frac = el / total // 1 = на метке
  const hidden = variant === 'hide' && running && frac > 0.55
  let dot = <></>
  let track = <></>
  if (variant === 'circle') {
    const R = 80, mark = trials[i]?.startAngle ?? 0
    const ang = ((mark - 300 + frac * 300) * Math.PI) / 180 // 300° пути до метки
    track = <><circle cx={100} cy={100} r={R} fill="none" stroke="var(--stim-ink)" strokeOpacity={0.3} strokeWidth={2} /><line x1={100 + (R - 14) * Math.sin((mark * Math.PI) / 180)} y1={100 - (R - 14) * Math.cos((mark * Math.PI) / 180)} x2={100 + (R + 14) * Math.sin((mark * Math.PI) / 180)} y2={100 - (R + 14) * Math.cos((mark * Math.PI) / 180)} stroke="#ef4444" strokeWidth={3} /></>
    dot = running && !hidden ? <circle cx={100 + R * Math.sin(ang)} cy={100 - R * Math.cos(ang)} r={7} fill="#0ea5e9" /> : <></>
  } else {
    const x0 = 10, xm = 150
    track = <><line x1={0} y1={100} x2={200} y2={100} stroke="var(--stim-ink)" strokeOpacity={0.3} strokeWidth={2} /><line x1={xm} y1={78} x2={xm} y2={122} stroke="#ef4444" strokeWidth={3} /></>
    dot = running && !hidden ? <circle cx={x0 + frac * (xm - x0)} cy={100} r={7} fill="#0ea5e9" /> : <></>
  }
  return (
    <div>
      <RunBar remainingMs={null} elapsedMs={timer.elapsedMs} progress={`${Math.min(errs.current.length + 1, n)}/${n}`} />
      <div className="flex flex-col items-center gap-3">
        <button type="button" onPointerDown={press} data-testid="rdo-area" className="w-full max-w-md select-none rounded-3xl border border-line" style={{ background: 'var(--stim-paper)', touchAction: 'manipulation' }}>
          <svg viewBox="0 0 200 200" className="w-full">{track}{dot}</svg>
        </button>
        <div className="h-8 text-xl font-bold tabular-nums">
          {last == null ? (running ? '' : 'Нажмите пробел или на поле, чтобы запустить') : Number.isNaN(last) ? 'нет нажатия' : <span className={Math.abs(last) <= 30 ? 'text-emerald-500' : 'text-amber-500'}>{last > 0 ? '+' : ''}{last} мс {last > 0 ? '(поздно)' : last < 0 ? '(рано)' : ''}</span>}
        </div>
      </div>
    </div>
  )
}

/* ═════ Чувство времени ═════ */
export const timeSense: TrainerDef = {
  id: 'time-sense', category: 'reaction',
  title: { ru: 'Чувство времени', uz: 'Vaqtni his qilish', en: 'Time estimation' },
  short: { ru: 'Отмерьте заданный интервал без часов', en: 'Measure an interval without a clock' },
  instructions: [
    { ru: 'Нажмите «Старт» и, не считая вслух и не глядя на часы, нажмите «Стоп», когда по вашему ощущению пройдёт заданное время (по умолчанию 15 с).' },
    { ru: 'ΔT = фактическое время − заданное. Плюс — вы остановились позже, минус — раньше.' },
  ],
  criteria: [{ ru: 'Тренировочный ориентир по средней |ΔT|: до 6,7 % от интервала (1,0 с для 15 с) — отлично, до 13,3 % (2,0 с) — норма. Смещение показывает систематическую тенденцию торопиться или запаздывать.' }],
  criteriaSource: 'platform',
  settings: [trialsSetting(5), { key: 'target', label: { ru: 'Интервал, с' }, type: 'number', min: 3, max: 60, step: 1, default: 15 }],
  metricLabels: { meanAbsSec: { ru: 'Средняя |ΔT|, с' }, biasSec: { ru: 'Среднее смещение ΔT, с' } },
  rate: (o, c) => { const t = num(c, 'target', 15); return rateBy(o.metrics.meanAbsSec, t * 0.0667, t * 0.1334) },
  Run: ({ config, seed: _s, onFinish }) => {
    void _s
    const n = num(config, 'trials', 5), target = num(config, 'target', 15)
    const [res, setRes] = useState<number[]>([])
    const [startAt, setStartAt] = useState<number | null>(null)
    const t0 = useRef(performance.now())
    const click = () => {
      if (startAt == null) return setStartAt(performance.now())
      const fact = (performance.now() - startAt) / 1000
      const r = [...res, fact]
      setRes(r); setStartAt(null)
      if (r.length >= n) {
        const d = r.map((f) => f - target)
        const meanAbs = mean(d.map(Math.abs)), bias = mean(d)
        const summary = Math.abs(bias) < target * 0.03 ? 'Систематического смещения нет: вы ошибаетесь в обе стороны примерно одинаково.'
          : bias > 0 ? 'Вы чаще останавливаетесь позже заданного: субъективное время идёт медленнее реального (тенденция запаздывать).'
          : 'Вы чаще останавливаетесь раньше: субъективное время идёт быстрее реального (тенденция торопиться).'
        onFinish({ durationMs: performance.now() - t0.current, total: n, correct: d.filter((x) => Math.abs(x) <= target * 0.0667).length, wrong: d.filter((x) => Math.abs(x) > target * 0.0667).length, missed: 0,
          accuracy: d.filter((x) => Math.abs(x) <= target * 0.0667).length / n, score: scoreByTime(meanAbs, target * 0.0667, target * 0.1334), summary,
          metrics: { meanAbsSec: Math.round(meanAbs * 100) / 100, biasSec: Math.round(bias * 100) / 100 },
          details: r.map((f, k) => ({ label: `${k + 1}`, given: `${f.toFixed(2)} с`, expected: `${target} с`, note: `ΔT ${(f - target) >= 0 ? '+' : ''}${(f - target).toFixed(2)} с`, ok: Math.abs(f - target) <= target * 0.0667 })) })
      }
    }
    return (
      <div className="mx-auto max-w-md space-y-4 text-center">
        <div className="text-muted">Попытка {Math.min(res.length + 1, n)} из {n} · интервал {target} с</div>
        <Btn className={`h-40 w-full !text-3xl ${startAt != null ? '!bg-rose-600' : ''}`} onClick={click} data-testid="time-btn">{startAt == null ? 'Старт' : 'Стоп'}</Btn>
        <div className="text-sm text-muted">{startAt != null ? 'Идёт отсчёт… (таймер скрыт)' : res.length ? `Прошлая попытка: ${res[res.length - 1].toFixed(2)} с` : ''}</div>
      </div>
    )
  },
}
