import { x as tx } from '../lib/i18n'
import { useEffect, useRef, useState } from 'react'
import { Btn, RunBar } from '../components/ui'
import { useTimer } from '../lib/hooks'
import { createRng } from '../lib/rng'
import { num, useGen } from './common'
import { genEquation, genMaze, MAZE_H, MAZE_W, touchesWall, type Pt } from './gen'
import { rateByScore, type Outcome, type Rating, type TrainerDef } from './types'

/* ═════ Лабиринт ═════ */
type Dir = 'up' | 'down' | 'left' | 'right'
const DV: Record<Dir, Pt> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
export const maze: TrainerDef = {
  id: 'maze', category: 'coordination',
  title: { ru: 'Лабиринт (управление стрелками)', uz: 'Labirint', en: 'Maze (arrow control)' },
  short: { ru: 'Ведите постоянно движущийся квадрат по коридору, не касаясь стенок', en: 'Steer a constantly moving square without touching walls' },
  instructions: [
    { ru: 'Квадрат начинает движение после первого нажатия стрелки и дальше движется сам в выбранном направлении. Стрелками ← ↑ → ↓ меняйте направление (на телефоне — кнопками под полем).' },
    { ru: 'Держитесь середины коридора. Каждое новое касание стенки считается отдельно, в стенку квадрат не проходит. Тест завершается, когда квадрат дойдёт до правого конца коридора. Пробел — перезапуск.' },
  ],
  criteria: [{ ru: 'Результат = 100 % − 5 % за каждое касание. Максимум касаний для прохождения — 5 (это и есть 75 %). 0–1 касание — отлично.' }],
  criteriaSource: 'aviaknow-public', needsKeyboard: true,
  settings: [{ key: 'speed', label: { ru: 'Скорость' }, type: 'number', min: 1, max: 20, step: 1, default: 10 }, { key: 'width', label: { ru: 'Ширина коридора' }, type: 'number', min: 36, max: 90, step: 2, default: 56 }],
  metricLabels: { touches: { ru: 'Касаний стенок' } },
  rate: (o): Rating => (o.metrics.touches <= 1 ? 'excellent' : o.metrics.touches <= 5 ? 'norm' : 'weak'),
  Run: ({ config, seed, onFinish }) => {
    const [attempt, setAttempt] = useState(0)
    return <MazeRun key={attempt} seed={seed} speed={num(config, 'speed', 10)} width={num(config, 'width', 56)} onFinish={onFinish} restart={() => setAttempt((a) => a + 1)} />
  },
}
function MazeRun({ seed, speed, width, onFinish, restart }: { seed: number; speed: number; width: number; onFinish: (o: Outcome) => void; restart: () => void }) {
  const m = useGen(seed, (r) => genMaze(r, width))
  const cv = useRef<HTMLCanvasElement>(null)
  const st = useRef({ pos: [...m.pts[0]] as Pt, dir: null as Dir | null, touching: false, touches: 0, t0: 0, done: false })
  const [touches, setTouches] = useState(0)
  const [started, setStarted] = useState(false)
  const timer = useTimer(null, undefined, started)
  const SQ = 12
  const setDir = (d: Dir) => { const s = st.current; if (!s.dir) { s.t0 = performance.now(); setStarted(true) } s.dir = d }
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const map: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }
      if (map[e.key]) { e.preventDefault(); setDir(map[e.key]) }
      if (e.key === ' ') { e.preventDefault(); restart() }
    }
    window.addEventListener('keydown', h)
    let raf = 0, last = performance.now()
    const loop = (t: number) => {
      const s = st.current, dt = Math.min(50, t - last) / 16.67
      last = t
      if (s.dir && !s.done) {
        const v = DV[s.dir], step = speed * 0.22 * dt
        const nxt: Pt = [s.pos[0] + v[0] * step, s.pos[1] + v[1] * step]
        if (touchesWall(nxt, SQ, m.pts, width)) {
          if (!s.touching) { s.touching = true; s.touches++; setTouches(s.touches) }
        } else { s.pos = nxt; s.touching = false }
        if (s.pos[0] >= m.pts[m.pts.length - 1][0] - 2) {
          s.done = true
          const dur = performance.now() - s.t0
          onFinish({ durationMs: dur, total: 1, correct: 1, wrong: s.touches, missed: 0, accuracy: 1, score: Math.max(0, 100 - 5 * s.touches), metrics: { touches: s.touches } })
        }
      }
      const c = cv.current?.getContext('2d')
      if (c) {
        c.clearRect(0, 0, MAZE_W, MAZE_H)
        c.fillStyle = '#f8fafc'; c.fillRect(0, 0, MAZE_W, MAZE_H)
        c.lineJoin = 'round'; c.lineCap = 'butt'
        const path = () => { c.beginPath(); m.pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))) }
        path(); c.strokeStyle = s.touching ? '#dc2626' : '#15803d'; c.lineWidth = width + 6; c.stroke()
        path(); c.strokeStyle = '#ffffff'; c.lineWidth = width; c.stroke()
        const e = m.pts[m.pts.length - 1]
        c.fillStyle = '#15803d'; c.fillRect(e[0] - 3, e[1] - width / 2 - 3, 6, width + 6)
        c.fillStyle = '#1d4ed8'; c.fillRect(s.pos[0] - SQ / 2, s.pos[1] - SQ / 2, SQ, SQ)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', h) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const pad = (d: Dir, label: string) => <button type="button" onPointerDown={(e) => { e.preventDefault(); setDir(d) }} className="h-14 w-14 rounded-xl bg-card2 text-2xl active:bg-sky-600" aria-label={d}>{label}</button>
  return (
    <div>
      <RunBar remainingMs={null} elapsedMs={timer.elapsedMs} progress={tx('Касаний: {0}', touches)} />
      <canvas ref={cv} width={MAZE_W} height={MAZE_H} className="mx-auto w-full max-w-4xl rounded-xl border border-line" data-testid="maze" />
      <div className="mt-3 flex flex-col items-center gap-1">
        {pad('up', '↑')}
        <div className="flex gap-1">{pad('left', '←')}{pad('down', '↓')}{pad('right', '→')}</div>
        <Btn variant="ghost" className="mt-2 !py-1.5 text-sm" onClick={restart}>{tx('Перезапуск (пробел)')}</Btn>
      </div>
    </div>
  )
}

/* ═════ Слежение (сенсомоторная координация) ═════ */
export const tracking: TrainerDef = {
  id: 'tracking', category: 'coordination',
  title: { ru: 'Слежение за целью', uz: 'Nishonni kuzatish', en: 'Target tracking' },
  short: { ru: 'Удерживайте курсор или палец на плавно движущейся цели', en: 'Keep the pointer on a smoothly moving target' },
  instructions: [{ ru: 'Цель плавно и непредсказуемо движется по полю. Удерживайте указатель мыши или палец внутри круга как можно дольше. Измеряется доля времени на цели и средняя дистанция.' }],
  criteria: [{ ru: 'Тренировочный ориентир: ≥ 80 % времени на цели — отлично, ≥ 65 % — норма.' }],
  criteriaSource: 'platform',
  settings: [{ key: 'time', label: { ru: 'Длительность, с' }, type: 'number', min: 20, max: 180, step: 10, default: 60 }, { key: 'speed', label: { ru: 'Скорость цели' }, type: 'number', min: 1, max: 10, step: 1, default: 5 }],
  timeKey: 'time',
  metricLabels: { onTargetPct: { ru: 'Время на цели, %' }, meanDist: { ru: 'Средняя дистанция, px' } },
  rate: (o) => rateByScore(o.score, 80, 65),
  Run: ({ config, seed, mode, onFinish }) => {
    const dur = mode === 'familiar' ? 60 : num(config, 'time', 60)
    const sp = num(config, 'speed', 5)
    const ph = useRef(createRng(seed)).current
    const phases = useRef(Array.from({ length: 6 }, () => ph.next() * 6.28)).current
    const area = useRef<HTMLDivElement>(null)
    const ptr = useRef<Pt | null>(null)
    const acc = useRef({ on: 0, n: 0, dist: 0 })
    const [tgt, setTgt] = useState<Pt>([0.5, 0.5])
    const t0 = useRef(performance.now())
    const timer = useTimer(dur, () => {
      const a = acc.current
      const pct = a.n ? Math.round((a.on / a.n) * 100) : 0
      onFinish({ durationMs: dur * 1000, total: a.n, correct: a.on, wrong: a.n - a.on, missed: 0, accuracy: a.n ? a.on / a.n : 0, score: pct, metrics: { onTargetPct: pct, meanDist: a.n ? Math.round(a.dist / a.n) : 0 } })
    })
    useEffect(() => {
      let raf = 0
      const loop = () => {
        const t = ((performance.now() - t0.current) / 1000) * (sp / 5)
        const x = 0.5 + 0.28 * Math.sin(0.7 * t + phases[0]) + 0.12 * Math.sin(1.9 * t + phases[1]) + 0.05 * Math.sin(3.1 * t + phases[2])
        const y = 0.5 + 0.28 * Math.sin(0.9 * t + phases[3]) + 0.12 * Math.sin(1.6 * t + phases[4]) + 0.05 * Math.sin(2.7 * t + phases[5])
        setTgt([x, y])
        const r = area.current?.getBoundingClientRect()
        if (r && ptr.current) {
          const d = Math.hypot(ptr.current[0] - (r.left + x * r.width), ptr.current[1] - (r.top + y * r.height))
          const a = acc.current
          a.n++; a.dist += d; if (d <= 28) a.on++
        } else if (r) acc.current.n++
        raf = requestAnimationFrame(loop)
      }
      raf = requestAnimationFrame(loop)
      return () => cancelAnimationFrame(raf)
    }, [phases, sp])
    const mv = (e: React.PointerEvent) => { ptr.current = [e.clientX, e.clientY] }
    return (
      <div>
        <RunBar remainingMs={timer.remainingMs} elapsedMs={timer.elapsedMs} progress={tx('На цели: {0}%', acc.current.n ? Math.round((acc.current.on / acc.current.n) * 100) : 0)} />
        <div ref={area} onPointerMove={mv} onPointerDown={mv} className="relative mx-auto h-[60vh] max-h-[520px] w-full max-w-3xl touch-none rounded-2xl border border-line" style={{ background: 'var(--stim-paper)' }}>
          <div className="pointer-events-none absolute h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-sky-500 bg-sky-500/20" style={{ left: `${tgt[0] * 100}%`, top: `${tgt[1] * 100}%` }} />
        </div>
      </div>
    )
  },
}

/* ═════ Многозадачность ═════ */
export const multitask: TrainerDef = {
  id: 'multitask', category: 'coordination',
  title: { ru: 'Многозадачность', uz: 'Ko‘p vazifalilik', en: 'Multitasking' },
  short: { ru: 'Проверяйте примеры и одновременно следите за тремя приборами', en: 'Check equations while monitoring three gauges' },
  instructions: [
    { ru: 'Слева: решайте, верен ли пример («Верно» / «Неверно»).' },
    { ru: 'Справа: три прибора медленно уходят от нормы. Как только стрелка входит в красную зону — нажмите «Сброс» под этим прибором. Если стрелка дойдёт до упора — это пропуск.' },
  ],
  criteria: [{ ru: 'Итог = среднее из точности примеров и доли вовремя сброшенных приборов (ложные сбросы вычитаются). Ориентир: ≥ 85 % — отлично, ≥ 70 % — норма.' }],
  criteriaSource: 'platform',
  settings: [{ key: 'time', label: { ru: 'Длительность, с' }, type: 'number', min: 60, max: 600, step: 30, default: 120 }, { key: 'pace', label: { ru: 'Темп приборов, %', uz: 'Asboblar sur’ati, %', en: 'Gauge pace, %' }, type: 'number', min: 50, max: 200, step: 10, default: 100 }],
  timeKey: 'time',
  metricLabels: { mathAcc: { ru: 'Точность примеров, %' }, gaugeEvents: { ru: 'Выходов в красную зону' }, gaugeCaught: { ru: 'Сброшено вовремя' }, gaugeRtMs: { ru: 'Реакция на прибор, мс' }, falseResets: { ru: 'Ложные сбросы' } },
  rate: (o) => rateByScore(o.score, 85, 70),
  Run: ({ config, seed, mode, onFinish }) => {
    const rng = useRef(createRng(seed)).current
    const [eq, setEq] = useState(() => genEquation(rng))
    const [g, setG] = useState([0.2, 0.35, 0.1])
    const pace = num(config, 'pace', 100) / 100
    const vel = useRef([0.004, 0.006, 0.005].map((v) => v * pace * (0.6 + rng.next())))
    const st = useRef({ ok: 0, bad: 0, events: 0, caught: 0, rts: [] as number[], fa: 0, enteredAt: [0, 0, 0] as number[], missed: 0 })
    const done = useRef(false)
    const finish = () => {
      if (done.current) return
      done.current = true
      const s = st.current
      const mathAcc = s.ok + s.bad ? s.ok / (s.ok + s.bad) : 0
      const gScore = s.events ? Math.max(0, (s.caught - s.fa) / s.events) : 1
      onFinish({ durationMs: timer.getElapsed(), total: s.ok + s.bad + s.events, correct: s.ok + s.caught, wrong: s.bad + s.fa, missed: s.missed, accuracy: (s.ok + s.caught) / Math.max(1, s.ok + s.bad + s.caught + s.fa),
        score: Math.round(((mathAcc + gScore) / 2) * 100), metrics: { mathAcc: Math.round(mathAcc * 100), gaugeEvents: s.events, gaugeCaught: s.caught, gaugeRtMs: s.rts.length ? Math.round(s.rts.reduce((a, b) => a + b) / s.rts.length) : 0, falseResets: s.fa } })
    }
    const fr = useRef(finish); fr.current = finish
    const timer = useTimer(mode === 'familiar' ? 120 : num(config, 'time', 120), () => fr.current())
    useEffect(() => {
      const id = setInterval(() => {
        setG((prev) => prev.map((v, i) => {
          const n = Math.min(1, v + vel.current[i])
          const s = st.current
          if (v < 0.8 && n >= 0.8) { s.events++; s.enteredAt[i] = performance.now() }
          if (v < 1 && n >= 1) s.missed++
          return n >= 1 ? 1 : n
        }))
      }, 100)
      return () => clearInterval(id)
    }, [])
    const reset = (i: number) => {
      const s = st.current
      if (g[i] >= 0.8 && g[i] < 1) { s.caught++; s.rts.push(performance.now() - s.enteredAt[i]) } else if (g[i] < 0.8) s.fa++
      setG((p) => p.map((v, k) => (k === i ? rng.next() * 0.3 : v)))
      vel.current[i] = (0.003 + rng.next() * 0.005) * pace
    }
    const answer = (a: 'yes' | 'no') => { const s = st.current; if (a === eq.answer) s.ok++; else s.bad++; setEq(genEquation(rng)) }
    return (
      <div>
        <RunBar remainingMs={timer.remainingMs} elapsedMs={timer.elapsedMs} onFinish={finish} />
        <div className="mx-auto grid max-w-3xl gap-4 sm:grid-cols-2">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-line p-4">
            <div className="font-mono text-3xl font-bold">{eq.text}</div>
            <div className="grid w-full grid-cols-2 gap-2"><Btn onClick={() => answer('yes')}>{tx('Верно')}</Btn><Btn variant="soft" onClick={() => answer('no')}>{tx('Неверно')}</Btn></div>
          </div>
          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-line p-3">
            {g.map((v, i) => (
              <div key={i} className="flex flex-col items-center gap-2">
                <div className="relative h-40 w-8 overflow-hidden rounded-full bg-card2">
                  <div className="absolute inset-x-0 top-0 h-[20%] bg-rose-500/40" />
                  <div className="absolute inset-x-0 bottom-0 bg-sky-500 transition-[height] duration-100" style={{ height: `${v * 100}%` }} />
                </div>
                <Btn variant={v >= 0.8 ? 'danger' : 'ghost'} className="!px-2 !py-1.5 text-xs" onClick={() => reset(i)}>{tx('Сброс')}</Btn>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  },
}
