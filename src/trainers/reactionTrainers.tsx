import { x as tx } from '../lib/i18n'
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
function ReactionLoop({ seed, trials, choices, audio, windowMs = 2000, onFinish }: { seed: number; trials: number; choices: number; audio?: boolean; windowMs?: number; onFinish: (o: Outcome) => void }) {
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
      to.current = setTimeout(() => respRef.current(-1, true), windowMs)
    }, fore)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choices, audio, windowMs])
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
          details: r.map((x, k) => ({ label: `${k + 1}`, given: x.early ? tx('фальстарт') : x.rt == null ? tx('нет ответа') : tx('{0} мс', Math.round(x.rt)), ok: x.ok })) })
      } else { setI(n); startTrial() }
    }, 700)
  }
  const respond = (choice: number, timeout = false) => {
    if (phase === 'wait' && !timeout) {
      clearTimeout(to.current)
      rec.current.push({ rt: null, ok: false, early: true })
      setMsg(tx('Фальстарт!'))
      return next(i + 1)
    }
    if (phase !== 'go' && !timeout) return
    clearTimeout(to.current)
    if (timeout) { rec.current.push({ rt: null, ok: false, early: false }); setMsg(tx('Нет ответа')); return next(i + 1) }
    const rt = performance.now() - goAt.current
    const ok = choices === 1 || choice === stim.kind
    rec.current.push({ rt, ok, early: false })
    setMsg(ok ? tx('{0} мс', Math.round(rt)) : tx('Ошибка выбора'))
    next(i + 1)
  }
  const respRef = useRef(respond); respRef.current = respond
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.repeat) return
      const map: Record<string, number> = choices === 1 ? { ' ': 0, Enter: 0 } : (choices === 4 ? { ArrowLeft: 0, ArrowDown: 1, ArrowRight: 2, ArrowUp: 3, '1': 0, '2': 1, '3': 2, '4': 3 } : choices === 2 ? { ArrowLeft: 0, ArrowRight: 1, '1': 0, '2': 1 } : { ArrowLeft: 0, ArrowDown: 1, ArrowRight: 2, '1': 0, '2': 1, '3': 2 }) as Record<string, number>
      if (e.key in map) { e.preventDefault(); respRef.current(map[e.key]) }
    }
    window.addEventListener('keydown', h)
    return () => { window.removeEventListener('keydown', h); clearTimeout(to.current) }
  }, [choices])
  const COL = ['#ef4444', '#22c55e', '#3b82f6', '#eab308'].slice(0, Math.max(1, choices))
  return (
    <div>
      <RunBar remainingMs={null} elapsedMs={timer.elapsedMs} progress={`${Math.min(i + 1, trials)}/${trials}`} />
      {phase === 'ready' ? (
        <div className="text-center"><Btn className="!px-10 !py-4 text-lg" onClick={startTrial} data-testid="ready">{tx('Готов')}</Btn></div>
      ) : (
        <div className="flex flex-col items-center gap-4">
          <button type="button" data-testid="react-area" onPointerDown={() => choices === 1 && respond(0)}
            className="grid h-64 w-full max-w-md place-items-center rounded-3xl border border-line select-none" style={{ background: 'var(--stim-paper)', touchAction: 'manipulation' }}>
            {phase === 'go' && !audio && <span className="block h-32 w-32 rounded-full" style={{ background: choices === 1 ? '#22c55e' : COL[stim.kind], marginLeft: choices > 1 ? `${(stim.kind - (choices - 1) / 2) * (choices === 4 ? 70 : 110)}px` : 0 }} />}
            {phase === 'go' && audio && <span className="text-xl text-slate-500">♪</span>}
            {phase === 'wait' && <span className="text-slate-500">{tx('ждите сигнал…')}</span>}
            {phase === 'fb' && <span className="text-2xl font-bold text-slate-700">{msg}</span>}
          </button>
          {choices > 1 && (
            <div className="grid w-full max-w-md gap-2" style={{ gridTemplateColumns: `repeat(${choices}, 1fr)` }}>
              {COL.map((c, k) => <button key={k} type="button" onPointerDown={() => respond(k)} className="h-16 rounded-xl border border-line" style={{ background: c }} aria-label={tx('Ответ {0}', k + 1)} />)}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
const rtLabels = { medianMs: { ru: 'Медиана, мс' }, meanMs: { ru: 'Среднее, мс' }, sdMs: { ru: 'Разброс (σ), мс' }, falseStarts: { ru: 'Фальстарты' } }
const windowSetting = { key: 'window', label: { ru: 'Окно ответа, мс', uz: 'Javob oynasi, ms', en: 'Response window, ms' }, type: 'number' as const, min: 400, max: 3000, step: 100, default: 2000 }
const trialsSetting = (d: number) => ({ key: 'trials', label: { ru: 'Число попыток' }, type: 'number' as const, min: 5, max: 100, step: 5, default: d })

export const simpleReaction: TrainerDef = {
  id: 'simple-reaction', category: 'reaction',
  title: { ru: 'Простая зрительная реакция', uz: 'Oddiy ko‘rish reaksiyasi', en: 'Simple visual reaction' },
  short: { ru: 'Нажмите сразу, как только появится зелёный круг', en: 'Respond as soon as the green circle appears' },
  instructions: [{ ru: 'Нажмите «Готов». Через случайную паузу появится зелёный круг — сразу нажмите на поле (или пробел). Нажатие до сигнала — фальстарт.' }],
  criteria: [{ ru: 'Тренировочный ориентир по медиане времени: ≤ 250 мс — отлично, ≤ 320 мс — норма. Результат зависит от устройства: у сенсорных экранов задержка выше.' }],
  criteriaSource: 'platform', needsKeyboard: false,
  settings: [trialsSetting(20), windowSetting], metricLabels: rtLabels,
  rate: (o) => (o.wrong > o.total * 0.15 ? 'weak' : rateBy(o.metrics.medianMs || 9999, 250, 320)),
  Run: ({ config, seed, onFinish }) => <ReactionLoop seed={seed} trials={num(config, 'trials', 20)} windowMs={num(config, 'window', 2000)} choices={1} onFinish={(o) => onFinish({ ...o, score: Math.round(scoreByTime(o.metrics.medianMs || 9999, 250, 320) * o.accuracy) })} />,
}
export const choiceReaction: TrainerDef = {
  id: 'choice-reaction', category: 'reaction',
  title: { ru: 'Сложная зрительная реакция', uz: 'Murakkab reaksiya', en: 'Choice reaction' },
  short: { ru: 'Реагируйте кнопкой нужного цвета', en: 'Respond with the matching color button' },
  instructions: [{ ru: 'Появляется красный, зелёный или синий круг. Нажмите кнопку того же цвета (клавиши ← ↓ → или 1 2 3) как можно быстрее и без ошибок.' }],
  criteria: [{ ru: 'Тренировочный ориентир по медиане: ≤ 450 мс — отлично, ≤ 600 мс — норма; ошибок выбора не более 10 %.' }],
  criteriaSource: 'platform',
  settings: [trialsSetting(30), windowSetting, { key: 'choices', label: { ru: 'Число сигналов (цветов)', uz: 'Signallar (ranglar) soni', en: 'Number of signals' }, type: 'number', min: 2, max: 4, step: 1, default: 3 }], metricLabels: rtLabels,
  rate: (o) => (o.wrong > o.total * 0.1 ? 'weak' : rateBy(o.metrics.medianMs || 9999, 450, 600)),
  Run: ({ config, seed, onFinish }) => <ReactionLoop seed={seed} trials={num(config, 'trials', 30)} windowMs={num(config, 'window', 2000)} choices={num(config, 'choices', 3)} onFinish={(o) => onFinish({ ...o, score: Math.round(scoreByTime(o.metrics.medianMs || 9999, 450, 600) * o.accuracy) })} />,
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
export type RdoSpeed = 'fast' | 'medium' | 'slow' | '57r'
export interface RdoTrial { travelMs: number; startAngle: number; speed: RdoSpeed; practice: boolean }
export const RDO_SPEED_NAMES: Record<RdoSpeed, string> = { fast: 'Быстрая', medium: 'Средняя', slow: 'Медленная', '57r': '57-р' }
const SPEED_RANGES: Record<RdoSpeed, [number, number]> = { fast: [420, 560], medium: [600, 760], slow: [850, 1100], '57r': [800, 1400] }
/** Расписание попыток: сначала тренировочные (не в зачёт), затем зачётные.
 *  mixed — скорость каждой попытки случайно: быстрая / средняя / медленная; 57r — время до метки 0,8–1,4 с. */
export function rdoSchedule(seed: number, practice: number, n: number, speedMode: 'mixed' | '57r'): RdoTrial[] {
  const r = createRng(seed)
  return Array.from({ length: practice + n }, (_, i) => {
    const speed: RdoSpeed = speedMode === '57r' ? '57r' : r.pick(['fast', 'medium', 'slow'] as const)
    const [a, b] = SPEED_RANGES[speed]
    return { travelMs: Math.round(a + r.next() * (b - a)), startAngle: r.int(0, 359), speed, practice: i < practice }
  })
}
/** Ошибка остановки: плюс — запоздание, минус — опережение. */
export const rdoError = (pressAt: number, startAt: number, travelMs: number) => Math.round(pressAt - (startAt + travelMs))
/** Оценка по доле точных попаданий (по экрану тренажёра Aviaknow): > 70 % — отлично, 50–70 % — норма, < 50 % — слабо. */
export const rdoRating = (exactShare: number): Rating => (exactShare > 0.7 ? 'excellent' : exactShare >= 0.5 ? 'norm' : 'weak')
/** Балл 0–100, согласованный с порогами: 70 % точных → 90, 50 % → 75. */
export const rdoScore = (s: number) => Math.round(s > 0.7 ? 90 + ((s - 0.7) / 0.3) * 10 : s >= 0.5 ? 75 + ((s - 0.5) / 0.2) * 15 : (s / 0.5) * 75)

export const rdo: TrainerDef = {
  id: 'rdo', category: 'reaction',
  title: { ru: 'Реакция на движущийся объект (РДО)', uz: 'Harakatlanuvchi obyektga reaksiya', en: 'Moving-object reaction' },
  short: { ru: 'Остановите движущийся объект точно на планке', en: 'Stop the moving object exactly on the bar' },
  instructions: [
    { ru: 'Объект движется по дорожке справа налево. Нажмите «Стоп», пробел или на дорожку, когда центр объекта совпадёт с зелёной планкой.' },
    { ru: 'Сначала тренировочная серия с подсказками (по умолчанию 8 попыток, в зачёт не идут): после каждой попытки видно, на сколько миллисекунд вы ошиблись и в какую сторону. Затем зачёт (по умолчанию 30 попыток), скорость каждой попытки случайно — быстрая, средняя или медленная.' },
    { ru: 'Точное попадание — отклонение не более ±20 мс от идеального момента. Ошибка измеряется по точным временным меткам: «+» — запоздание, «−» — опережение.' },
    { ru: 'Другие варианты: по кругу; «с исчезновением» (объект пропадает на подходе к планке — момент нужно спрогнозировать); скорость по Руководству 57-р (время до метки 0,8–1,4 с).' },
  ],
  criteria: [{ ru: 'Отлично — более 70 % точных попаданий, норма — 50–70 %, слабо — менее 50 %. Точное попадание — не более ±20 мс (допуск настраивается).' }],
  criteriaSource: 'aviaknow-screens', needsKeyboard: false,
  settings: [
    { key: 'practice', label: { ru: 'Тренировочных попыток' }, type: 'number', min: 0, max: 20, step: 1, default: 8 },
    trialsSetting(30),
    { key: 'variant', label: { ru: 'Вариант' }, type: 'select', default: 'line', options: [{ value: 'line', label: { ru: 'Дорожка (справа налево)' } }, { value: 'circle', label: { ru: 'По кругу' } }, { value: 'hide', label: { ru: 'С исчезновением' } }] },
    { key: 'speed', label: { ru: 'Скорость' }, type: 'select', default: 'mixed', options: [{ value: 'mixed', label: { ru: 'Случайно: быстрая / средняя / медленная' } }, { value: '57r', label: { ru: 'По 57-р: 0,8–1,4 с до метки' } }] },
    { key: 'tol', label: { ru: 'Точное попадание, ± мс' }, type: 'number', min: 5, max: 60, step: 5, default: 20 },
  ],
  metricLabels: { exactPct: { ru: 'Точных попаданий, %' }, meanAbsMs: { ru: 'Средняя |ошибка|, мс' }, biasMs: { ru: 'Смещение, мс (+ позже)' }, early: { ru: 'Опережений' }, late: { ru: 'Запаздываний' }, sdMs: { ru: 'Разброс (σ), мс' } },
  rate: (o) => rdoRating((o.metrics.exactPct ?? 0) / 100),
  Run: ({ config, seed, onFinish }) => <RdoRun seed={seed} practice={num(config, 'practice', 8)} n={num(config, 'trials', 30)} variant={str(config, 'variant', 'line')} speedMode={str(config, 'speed', 'mixed') === '57r' ? '57r' : 'mixed'} tol={num(config, 'tol', 20)} onFinish={onFinish} />,
}

function RdoRun({ seed, practice, n, variant, speedMode, tol, onFinish }: { seed: number; practice: number; n: number; variant: string; speedMode: 'mixed' | '57r'; tol: number; onFinish: (o: Outcome) => void }) {
  const trials = useRef(rdoSchedule(seed, practice, n, speedMode)).current
  const [i, setI] = useState(0)
  const [running, setRunning] = useState(false)
  const [last, setLast] = useState<{ e: number | null; frac: number } | null>(null)
  const [, force] = useState(0)
  const startAt = useRef(0)
  const errs = useRef<(number | null)[]>([])
  const raf = useRef(0)
  const next = useRef<ReturnType<typeof setTimeout>>()
  const timer = useTimer(null)
  const cur = useRef(0)
  const tr = trials[Math.min(i, trials.length - 1)]
  const total = tr.travelMs
  const over = (t: number) => Math.max(500, t * 0.6)
  const begin = () => {
    clearTimeout(next.current)
    setLast(null); setRunning(true); startAt.current = performance.now()
    const tt = trials[cur.current].travelMs
    const tick = () => {
      if (performance.now() - startAt.current > tt + over(tt)) { stopRef.current(null); return }
      force((x) => x + 1)
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
  }
  const finishAll = () => {
    const es = errs.current.filter((x): x is number => x != null)
    const abs = es.map(Math.abs)
    const exact = abs.filter((x) => x <= tol).length
    const share = exact / n
    const details: DetailRow[] = errs.current.map((x, k) => ({ label: `${k + 1} · ${tx(RDO_SPEED_NAMES[trials[practice + k].speed])} (${tx('{0} мс', trials[practice + k].travelMs)})`, given: x == null ? tx('нет нажатия') : tx('{0} мс', `${x > 0 ? '+' : ''}${x}`), ok: x != null && Math.abs(x) <= tol }))
    onFinish({ durationMs: timer.getElapsed(), total: n, correct: exact, wrong: es.length - exact, missed: n - es.length, accuracy: es.length ? exact / es.length : 0,
      score: rdoScore(share), rating: rdoRating(share),
      metrics: { exactPct: Math.round(share * 1000) / 10, meanAbsMs: Math.round(mean(abs)), biasMs: Math.round(mean(es)), early: es.filter((x) => x < 0).length, late: es.filter((x) => x > 0).length, sdMs: Math.round(sd(es)) }, details })
  }
  const stop = (pressAt: number | null) => {
    cancelAnimationFrame(raf.current)
    setRunning(false)
    const c = cur.current, tt = trials[c].travelMs
    const e = pressAt == null ? null : rdoError(pressAt, startAt.current, tt)
    const frac = pressAt == null ? (tt + over(tt)) / tt : (pressAt - startAt.current) / tt
    if (!trials[c].practice) errs.current.push(e)
    setLast({ e, frac })
    if (c + 1 >= trials.length) { setTimeout(finishAll, 700); return }
    next.current = setTimeout(() => { cur.current = c + 1; setI(c + 1); beginRef.current() }, trials[c].practice ? 1600 : 900)
  }
  const beginRef = useRef(begin); beginRef.current = begin
  const stopRef = useRef(stop); stopRef.current = stop
  const started = i > 0 || running || last != null
  const press = () => { if (running) stop(performance.now()); else if (!started) begin() }
  const pressRef = useRef(press); pressRef.current = press
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === ' ' && !e.repeat) { e.preventDefault(); pressRef.current() } }
    window.addEventListener('keydown', h)
    return () => { window.removeEventListener('keydown', h); cancelAnimationFrame(raf.current); clearTimeout(next.current) }
  }, [])
  const frac = running ? (performance.now() - startAt.current) / total : last?.frac ?? 0
  const showObj = running || last != null
  const hidden = variant === 'hide' && running && frac > 0.55
  const isPractice = tr.practice
  const showHint = isPractice && last != null
  let scene: JSX.Element
  if (variant === 'circle') {
    const R = 80, mark = tr.startAngle
    const at = (f: number) => ((mark - 300 + f * 300) * Math.PI) / 180
    const ma = (mark * Math.PI) / 180
    scene = (
      <svg viewBox="0 0 200 200" className="w-full max-w-sm">
        <circle cx={100} cy={100} r={R} fill="none" stroke="#334155" strokeWidth={14} />
        <line x1={100 + (R - 12) * Math.sin(ma)} y1={100 - (R - 12) * Math.cos(ma)} x2={100 + (R + 12) * Math.sin(ma)} y2={100 - (R + 12) * Math.cos(ma)} stroke="#22c55e" strokeWidth={3} />
        {showObj && !hidden && <circle cx={100 + R * Math.sin(at(frac))} cy={100 - R * Math.cos(at(frac))} r={7} fill="#f59e0b" />}
      </svg>
    )
  } else {
    // дорожка: объект идёт справа налево, планка слева
    const xs = 380, xb = 70, w = 22
    const x = xs - frac * (xs - xb)
    scene = (
      <svg viewBox="0 0 400 70" className="w-full">
        <rect x={6} y={18} width={388} height={34} rx={4} fill="#334155" />
        <rect x={xb - 1.5} y={12} width={3} height={46} fill="#22c55e" />
        {showObj && !hidden && <rect x={x - w / 2} y={20} width={w} height={30} fill="#f59e0b" opacity={showHint || !running ? 0.9 : 1} />}
      </svg>
    )
  }
  const k = isPractice ? i + 1 : i - practice + 1
  return (
    <div>
      <RunBar remainingMs={null} elapsedMs={timer.elapsedMs} progress={isPractice ? `Тренировка ${k}/${practice}` : `Зачёт ${Math.min(k, n)}/${n}`} />
      <div className="mx-auto flex max-w-2xl flex-col items-center gap-3 rounded-2xl border border-line p-4" style={{ background: 'var(--stim-paper)', color: 'var(--stim-ink)' }}>
        <div className="flex w-full items-baseline justify-between text-sm">
          <div><div className="text-xs uppercase opacity-60">{isPractice ? 'Тренировочная серия' : 'Зачётная серия'}</div><b data-testid="rdo-attempt">Попытка {Math.min(k, isPractice ? practice : n)} из {isPractice ? practice : n}</b></div>
          {isPractice && <b className="text-xs">{RDO_SPEED_NAMES[tr.speed]} ({tr.travelMs} мс)</b>}
        </div>
        <div onPointerDown={press} data-testid="rdo-area" className="w-full select-none" style={{ touchAction: 'manipulation' }}>{scene}</div>
        <div className="flex min-h-12 items-center text-center text-base font-bold tabular-nums" data-testid="rdo-feedback">
          {!started ? 'Нажмите «Пуск» или пробел' : running ? (isPractice ? 'Дождитесь совпадения центра объекта с планкой' : '') : last == null ? '' : showHint
            ? (last.e == null ? 'Нет нажатия' : <span className={Math.abs(last.e) <= tol ? 'text-emerald-600' : 'text-amber-600'}>{last.e > 0 ? '+' : ''}{last.e} мс {Math.abs(last.e) <= tol ? '— точно' : last.e > 0 ? '— поздно' : '— рано'}</span>)
            : last.e == null ? 'Нет нажатия' : 'Принято'}
        </div>
        <Btn className="!px-12" onPointerDown={(e) => { e.preventDefault(); press() }} data-testid="rdo-stop">{running || started ? 'Стоп' : 'Пуск'}</Btn>
        <div className="text-xs opacity-60">или клавиша Пробел</div>
      </div>
    </div>
  )
}

/* ═════ Чувство времени ═════ */
/** Пороги по среднему |ΔT| для 15 с (экран тренажёра Aviaknow): < 1,0 с — отлично, 1,0–2,5 с — норма, > 2,5 с — слабо.
 *  Для другого интервала пороги масштабируются пропорционально. */
export const timeSenseRating = (meanAbs: number, target: number): Rating => {
  const k = target / 15
  return meanAbs < 1.0 * k ? 'excellent' : meanAbs <= 2.5 * k ? 'norm' : 'weak'
}
export const timeSense: TrainerDef = {
  id: 'time-sense', category: 'reaction',
  title: { ru: 'Чувство времени', uz: 'Vaqtni his qilish', en: 'Time estimation' },
  short: { ru: 'Отмерьте 15 секунд «вслепую»', en: 'Measure 15 seconds blind' },
  instructions: [
    { ru: 'Тест оценивает точность внутренних «биологических часов».' },
    { ru: 'Сначала тренировка: на экране идёт видимый отсчёт ровно 15 секунд. Почувствуйте длительность интервала. Тренировка не входит в оценку.' },
    { ru: 'Затем зачёт: кнопка «СТАРТ» запускает таймер вслепую (цифр не будет). Мысленно отсчитайте 15 секунд и нажмите «СТОП». Не опирайтесь на внешние подсказки (пульс, тиканье часов, покачивания).' },
    { ru: 'Зачётных попыток — 5, в статистику идёт средний результат. ΔT = фактическое время − заданное: плюс — позже, минус — раньше.' },
  ],
  criteria: [{ ru: 'По среднему абсолютному отклонению от 15 с: отлично — менее ±1,0 с, норма — от ±1,0 до ±2,5 с, слабо — более ±2,5 с. Для другого интервала пороги пересчитываются пропорционально.' }],
  criteriaSource: 'aviaknow-screens',
  settings: [trialsSetting(5), { key: 'target', label: { ru: 'Интервал, с' }, type: 'number', min: 3, max: 60, step: 1, default: 15 },
    { key: 'practice', label: { ru: 'Тренировка с видимым отсчётом' }, type: 'boolean', default: true }],
  metricLabels: { meanAbsSec: { ru: 'Средняя |ΔT|, с' }, biasSec: { ru: 'Среднее смещение ΔT, с' } },
  rate: (o, c) => timeSenseRating(o.metrics.meanAbsSec, num(c, 'target', 15)),
  Run: ({ config, onFinish }) => {
    const n = num(config, 'trials', 5), target = num(config, 'target', 15)
    const [phase, setPhase] = useState<'practice' | 'practiceRun' | 'test'>(config.practice === false ? 'test' : 'practice')
    const [res, setRes] = useState<number[]>([])
    const [startAt, setStartAt] = useState<number | null>(null)
    const [testStart, setTestStart] = useState<number | null>(null)
    const [, force] = useState(0)
    const t0 = useRef(performance.now())
    useEffect(() => {
      if (phase !== 'practiceRun') return
      const s = performance.now()
      const id = setInterval(() => { force((x) => x + 1); if (performance.now() - s >= target * 1000) { clearInterval(id); setPhase('test') } }, 100)
      setStartAt(s)
      return () => clearInterval(id)
    }, [phase, target])
    if (phase !== 'test') {
      const sec = phase === 'practiceRun' && startAt ? Math.min(target, Math.floor((performance.now() - startAt) / 1000)) : 0
      return (
        <div className="mx-auto max-w-md space-y-4 rounded-2xl border border-line bg-card p-6 text-center">
          <div className="font-semibold text-amber-500">Тренировка</div>
          {phase === 'practice' ? <>
            <p>Нажмите <b>СТАРТ</b> — на экране появятся реальные секунды от 0 до {target}. Следите за отсчётом и запомните ощущение интервала.</p>
            <p className="text-sm text-muted">Тренировка не входит в оценку.</p>
            <Btn className="!bg-amber-500 !px-12 !py-4 !text-xl !text-black" onClick={() => setPhase('practiceRun')} data-testid="time-practice">СТАРТ</Btn>
            <div><button type="button" className="text-sm text-sky-500" onClick={() => setPhase('test')}>Пропустить тренировку</button></div>
          </> : <div className="py-6 font-mono text-7xl font-bold tabular-nums" data-testid="time-count">{sec}</div>}
        </div>
      )
    }
    const click = () => {
      if (testStart == null) return setTestStart(performance.now())
      const fact = (performance.now() - testStart) / 1000
      const r = [...res, fact]
      setRes(r); setTestStart(null)
      if (r.length >= n) {
        const d = r.map((f) => f - target)
        const meanAbs = mean(d.map(Math.abs)), bias = mean(d)
        const k = target / 15
        const summary = Math.abs(bias) < target * 0.03 ? tx('Систематического смещения нет: вы ошибаетесь в обе стороны примерно одинаково.')
          : bias > 0 ? tx('Вы чаще останавливаетесь позже заданного: субъективное время идёт медленнее реального (тенденция запаздывать).')
          : tx('Вы чаще останавливаетесь раньше: субъективное время идёт быстрее реального (тенденция торопиться).')
        onFinish({ durationMs: performance.now() - t0.current, total: n, correct: d.filter((x) => Math.abs(x) < k).length, wrong: d.filter((x) => Math.abs(x) >= k).length, missed: 0,
          accuracy: d.filter((x) => Math.abs(x) < k).length / n, score: scoreByTime(meanAbs, 1.0 * k, 2.5 * k), rating: timeSenseRating(meanAbs, target), summary,
          metrics: { meanAbsSec: Math.round(meanAbs * 100) / 100, biasSec: Math.round(bias * 100) / 100 },
          details: r.map((f, j) => ({ label: `${j + 1}`, given: tx('{0} с', f.toFixed(2)), expected: tx('{0} с', target), note: `ΔT ${tx('{0} с', `${(f - target) >= 0 ? '+' : ''}${(f - target).toFixed(2)}`)}`, ok: Math.abs(f - target) < k })) })
      }
    }
    return <TimeTest n={n} target={target} res={res} active={testStart != null} onClick={click} />
  },
}
function TimeTest({ n, target, res, active, onClick }: { n: number; target: number; res: number[]; active: boolean; onClick: () => void }) {
  return (
    <div className="mx-auto max-w-md space-y-4 text-center">
      <div className="text-muted">Зачётная попытка {Math.min(res.length + 1, n)} из {n} · интервал {target} с</div>
      <Btn className={`h-40 w-full !text-3xl ${active ? '!bg-rose-600' : ''}`} onClick={onClick} data-testid="time-btn">{active ? 'СТОП' : 'СТАРТ'}</Btn>
      <div className="text-sm text-muted">{active ? 'Идёт отсчёт… (таймер скрыт)' : res.length ? `Прошлая попытка: ${res[res.length - 1].toFixed(2)} с` : ''}</div>
    </div>
  )
}
