import { x } from '../lib/i18n'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { QuizRunner } from '../components/QuizRunner'
import { LandoltRing } from '../components/svg'
import { Btn, RunBar } from '../components/ui'
import { useKey, useTimer } from '../lib/hooks'
import { bool, countSetting, limit, mean, num, str, timeSetting, useGen } from './common'
import { genCancelGrid, genDualStream, genKct, genSchulte, genSortCard, genStroop, genSwitch, genTangle, kctSequence, scoreCancel, SORT_KEYS, sortTarget, STROOP_COLORS, type CancelCell, type KctCell, type KctVariant, type SortCard, type SortRule } from './gen'
import { SpeechNoise } from './spatialTrainers'
import { scoreByTime } from './common'
import { rateByScore, type Config, type DetailRow, type Mode, type Outcome, type TrainerDef } from './types'

/* ═════ Поле для вычёркивания (общий компонент) ═════ */
function CancelBoard({ cells, cols, mode, timeSec, renderCell, sample, onFinish }: { cells: CancelCell[]; cols: number; mode: Mode; timeSec: number; renderCell: (v: number) => React.ReactNode; sample: React.ReactNode; onFinish: (o: Outcome) => void }) {
  const [marked, setMarked] = useState<Set<number>>(new Set())
  const done = useRef(false)
  const finish = () => {
    if (done.current) return
    done.current = true
    const secs = timer.getElapsed() / 1000
    const s = scoreCancel(cells, marked, secs)
    onFinish({
      durationMs: timer.getElapsed(), total: s.targets, correct: s.hits, wrong: s.falseAlarms, missed: s.misses,
      accuracy: s.hits + s.falseAlarms ? s.hits / (s.hits + s.falseAlarms) : 0,
      score: Math.round(s.a * 100),
      metrics: { viewed: s.viewed, gridSize: cells.length, q: s.q, a: s.a, errors: s.misses + s.falseAlarms },
    })
  }
  const fin = useRef(finish); fin.current = finish
  const timer = useTimer(limit(mode, timeSec), () => fin.current())
  const toggle = (i: number) => setMarked((m) => { const n = new Set(m); if (n.has(i)) n.delete(i); else n.add(i); return n })
  return (
    <div>
      <RunBar remainingMs={timer.remainingMs} elapsedMs={timer.elapsedMs} progress={x('Отмечено: {0}', marked.size)} onFinish={finish} />
      <div className="mb-2 flex items-center justify-center gap-2 text-sm text-muted">{x('Ищите:')} {sample}</div>
      <div className="mx-auto grid w-fit gap-0.5 rounded-lg p-1" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, background: 'var(--stim-paper)' }} data-testid="cancel-grid">
        {cells.map((c, i) => (
          <button key={i} type="button" onClick={() => toggle(i)} aria-pressed={marked.has(i)} data-target={import.meta.env.MODE === 'test' ? c.target : undefined}
            className="relative grid h-8 w-8 place-items-center sm:h-10 sm:w-10" style={{ color: 'var(--stim-ink)' }}>
            {renderCell(c.v)}
            {marked.has(i) && <span className="pointer-events-none absolute inset-0 grid place-items-center text-2xl font-bold text-rose-600">╱</span>}
          </button>
        ))}
      </div>
    </div>
  )
}

const DIR_RU = ['вверх', 'вправо-вверх', 'вправо', 'вправо-вниз', 'вниз', 'влево-вниз', 'влево', 'влево-вверх']
const cancelCriteria = [
  { ru: 'A — точность: (найдено − ложных отметок) / целей в просмотренной части. Просмотренной считается часть поля до последней отметки.' },
  { ru: 'Q — скорость переработки информации: Q = (0,5936·N − 2,807·n) / T, где N — просмотрено знаков, n — пропуски + ошибки, T — время, с.' },
  { ru: 'Тренировочный ориентир: A ≥ 0,95 — отлично, A ≥ 0,85 — норма. Нормы по Q зависят от бланка и в открытом виде не опубликованы.' },
]

export const landolt: TrainerDef = {
  id: 'landolt', category: 'attention',
  title: { ru: 'Кольца Ландольта', uz: 'Landolt halqalari', en: 'Landolt rings' },
  short: { ru: 'Отмечайте кольца с разрывом в заданном направлении', en: 'Mark rings with the gap in the target direction' },
  instructions: [
    { ru: 'Перед вами поле колец с разрывом в одном из восьми направлений. Отмечайте касанием или кликом все кольца, у которых разрыв такой же, как у образца.' },
    { ru: 'Просматривайте ряды слева направо, сверху вниз, ничего не пропуская. Повторное нажатие снимает отметку.' },
    { ru: 'Если поле закончилось раньше времени — вернитесь к началу и проверьте себя.' },
  ],
  criteria: cancelCriteria,
  criteriaSource: 'standard-method',
  settings: [timeSetting(300),
    { key: 'rows', label: { ru: 'Рядов' }, type: 'number', min: 10, max: 80, step: 5, default: 40 },
    { key: 'cols', label: { ru: 'Колец в ряду' }, type: 'number', min: 6, max: 12, step: 1, default: 9 },
    { key: 'dir', label: { ru: 'Искомый разрыв' }, type: 'select', default: 'random', options: [{ value: 'random', label: { ru: 'Случайный' } }, ...DIR_RU.map((d, i) => ({ value: String(i), label: { ru: d } }))] }],
  timeKey: 'time',
  metricLabels: { viewed: { ru: 'Просмотрено колец' }, q: { ru: 'Q, бит/с' }, a: { ru: 'A, точность' }, gridSize: { ru: 'Колец в поле' }, errors: { ru: 'Пропуски + ошибки' } },
  rate: (o) => rateByScore(o.score, 95, 85),
  Run: ({ config, seed, mode, onFinish }) => {
    const rows = num(config, 'rows', 40), cols = num(config, 'cols', 9)
    const { cells, dir } = useGen(seed, (rng) => {
      const d = str(config, 'dir', 'random') === 'random' ? rng.int(0, 7) : Number(config.dir)
      return { dir: d, cells: genCancelGrid(rng, rows, cols, [0, 1, 2, 3, 4, 5, 6, 7], [d], 0.13) }
    })
    return <CancelBoard cells={cells} cols={cols} mode={mode} timeSec={num(config, 'time', 300)} onFinish={onFinish}
      renderCell={(v) => <LandoltRing dir={v} size={30} />} sample={<span className="rounded bg-white p-0.5"><LandoltRing dir={dir} size={34} /></span>} />
  },
}

const LETTERS = 'АБВГДЕЖЗИКЛМНОПРСТХЧ'.split('')
export const bourdon: TrainerDef = {
  id: 'bourdon', category: 'attention',
  title: { ru: 'Корректурная проба', uz: 'Korrektura sinovi', en: 'Cancellation test' },
  short: { ru: 'Вычёркивайте заданные буквы или кольца в длинном бланке', en: 'Cross out target letters or rings' },
  instructions: [
    { ru: 'Классический бланк Бурдона: просматривайте строки слева направо и отмечайте все заданные буквы (одну или две).' },
    { ru: 'Вариант «кольца»: нужно отмечать кольца сразу с двумя заданными направлениями разрыва — так устроена корректурная проба с кольцами.' },
    { ru: 'Работайте быстро и точно до конца времени. Повторное нажатие снимает отметку.' },
  ],
  criteria: cancelCriteria,
  criteriaSource: 'standard-method',
  settings: [timeSetting(300),
    { key: 'variant', label: { ru: 'Стимулы' }, type: 'select', default: 'letters', options: [{ value: 'letters', label: { ru: 'Буквы' } }, { value: 'rings', label: { ru: 'Кольца (2 цели)' } }] },
    { key: 'targets', label: { ru: 'Целевых букв' }, type: 'number', min: 1, max: 3, step: 1, default: 2 },
    { key: 'rows', label: { ru: 'Рядов' }, type: 'number', min: 10, max: 80, step: 5, default: 40 },
    { key: 'cols', label: { ru: 'Знаков в ряду' }, type: 'number', min: 6, max: 12, step: 1, default: 10 }],
  timeKey: 'time',
  metricLabels: landolt.metricLabels,
  rate: (o) => rateByScore(o.score, 95, 85),
  Run: ({ config, seed, mode, onFinish }) => {
    const rows = num(config, 'rows', 40), cols = num(config, 'cols', 10)
    const rings = str(config, 'variant', 'letters') === 'rings'
    const { cells, targets } = useGen(seed, (rng) => {
      const vals = rings ? [0, 1, 2, 3, 4, 5, 6, 7] : LETTERS.map((_, i) => i)
      const t = rng.sample(vals, rings ? 2 : num(config, 'targets', 2))
      return { targets: t, cells: genCancelGrid(rng, rows, cols, vals, t, rings ? 0.22 : 0.08 * t.length + 0.04) }
    })
    const cell = (v: number) => (rings ? <LandoltRing dir={v} size={28} /> : <span className="font-mono text-xl font-bold">{LETTERS[v]}</span>)
    return <CancelBoard cells={cells} cols={cols} mode={mode} timeSec={num(config, 'time', 300)} onFinish={onFinish} renderCell={cell}
      sample={<span className="flex gap-1 rounded bg-white px-2 text-black">{targets.map((t) => <span key={t}>{cell(t)}</span>)}</span>} />
  },
}

/* ═════ Перепутанные линии ═════ */
function TangleSvg({ columns, n, color, highlight }: { columns: number[][]; n: number; color: boolean; highlight?: number }) {
  const W = 400, gap = 24, H = n * gap + 20
  const xs = columns.map((_, c) => 30 + (c * (W - 60)) / (columns.length - 1))
  const path = (line: number) => {
    const pts = columns.map((col, c) => [xs[c], 20 + col[line] * gap])
    let d = `M${pts[0][0]},${pts[0][1]}`
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)]
      d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`
    }
    return d
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-2xl" style={{ background: 'var(--stim-paper)', borderRadius: 10 }} role="img" aria-label={x('Перепутанные линии')}>
      {Array.from({ length: n }, (_, l) => (
        <path key={l} d={path(l)} fill="none" stroke={color ? `hsl(${(l * 360) / n} 70% 40%)` : 'var(--stim-ink)'} strokeWidth={highlight === l && color ? 3 : 1.6} />
      ))}
      {Array.from({ length: n }, (_, i) => (
        <g key={i}>
          <text x={14} y={24 + i * gap} fontSize={12} textAnchor="middle" fontWeight={highlight === i ? 800 : 500} fill={highlight === i ? '#0284c7' : 'var(--stim-ink)'}>{i + 1}</text>
          <text x={W - 14} y={24 + i * gap} fontSize={12} textAnchor="middle" fill="var(--stim-ink)">{i + 1}</text>
        </g>
      ))}
    </svg>
  )
}
export const tangle: TrainerDef = {
  id: 'tangle', category: 'attention',
  title: { ru: 'Перепутанные линии', uz: 'Chalkash chiziqlar', en: 'Tangled lines' },
  short: { ru: 'Проследите взглядом линию от начала до конца', en: 'Trace each line with your eyes' },
  instructions: [
    { ru: 'Слева пронумерованы начала линий, справа — концы. Для каждой линии по порядку проследите её только глазами (без пальца и курсора) и введите номер, которым она заканчивается справа.' },
    { ru: 'Все линии непрерывны; в каждой точке пересечения линии идут дальше плавно, без изломов.' },
  ],
  criteria: [{ ru: 'Тренировочный ориентир: ≥ 90 % верных — отлично, ≥ 75 % — норма. Лимит по Руководству 57-р — 10 минут на бланк.' }],
  criteriaSource: 'order-57r',
  settings: [timeSetting(600),
    { key: 'lines', label: { ru: 'Число линий' }, type: 'number', min: 5, max: 20, step: 1, default: 10 },
    { key: 'complexity', label: { ru: 'Сложность (опорных колонок)' }, type: 'number', min: 3, max: 10, step: 1, default: 5 },
    { key: 'color', label: { ru: 'Цветные линии (облегчённо)' }, type: 'boolean', default: false }],
  timeKey: 'time',
  rate: (o) => rateByScore(o.score),
  Run: ({ config, seed, mode, onFinish }) => {
    const t = useGen(seed, (rng) => genTangle(rng, num(config, 'lines', 10), num(config, 'complexity', 5)))
    const items = useMemo(() => t.answers.map((a, i) => ({ answer: String(a), line: i, label: x('Линия {0}', i + 1) })), [t])
    return <QuizRunner items={items} mode={mode} timeLimitSec={limit(mode, num(config, 'time', 600))} input="number" allowBack onFinish={onFinish}
      render={(it) => <div className="w-full text-center"><TangleSvg columns={t.columns} n={t.n} color={bool(config, 'color')} highlight={it.line} /><div className="mt-2 text-lg font-semibold">Где заканчивается линия № {it.line + 1}?</div></div>} />
  },
}

/* ═════ КЧТ / красно-чёрные таблицы ═════ */
const KCT_VARIANTS: Record<KctVariant, string> = {
  classic: 'Классика: чёрные по возрастанию ↔ красные по убыванию',
  'black-asc': 'Только чёрные 1 → 25',
  'red-desc': 'Только красные 24 → 1',
  'both-asc': 'Чередование, оба цвета по возрастанию',
}
export const kct: TrainerDef = {
  id: 'kct', category: 'attention',
  title: { ru: 'КЧТ — красно-чёрная таблица', uz: 'Qizil-qora jadval', en: 'Red-black table' },
  short: { ru: 'Поиск чисел с переключением между цветами (таблица Горбова)', en: 'Number search alternating colors (Gorbov table)' },
  instructions: [
    { ru: 'Поле 7×7: 25 чёрных чисел (1–25) и 24 красных (1–24), перемешанных случайно.' },
    { ru: 'Классический порядок: 1 чёрная → 24 красная → 2 чёрная → 23 красная → … → 24 чёрная → 1 красная → 25 чёрная. Секундомер останавливается на последнем числе.' },
    { ru: 'Неверное нажатие считается ошибкой и добавляет штраф к итоговому времени (по умолчанию +5 с). Подсказка: держите в памяти обе текущие позиции.' },
  ],
  criteria: [
    { ru: 'Классический вариант (итоговое время со штрафами): быстрее 1:30 — отлично, 1:30–2:20 — норма, дольше 2:20 — слабо. Идеал — 0–1 ошибка.' },
    { ru: 'Для других вариантов пороги пересчитываются пропорционально длине последовательности. В Руководстве 57-р бланковый ЧКТ рассчитан на 5 минут.' },
  ],
  criteriaSource: 'aviaknow-public',
  settings: [
    { key: 'variant', label: { ru: 'Вариант' }, type: 'select', default: 'classic', options: Object.entries(KCT_VARIANTS).map(([value, ru]) => ({ value, label: { ru } })) },
    { key: 'penalty', label: { ru: 'Штраф за ошибку, с' }, type: 'number', min: 0, max: 10, step: 1, default: 5 },
    { key: 'hint', label: { ru: 'Подсвечивать найденные числа' }, type: 'boolean', default: false }],
  metricLabels: { rawSec: { ru: 'Чистое время, с' }, totalSec: { ru: 'Время со штрафами, с' } },
  rate: (o, c) => {
    const len = kctSequence(str(c, 'variant', 'classic') as KctVariant).length
    const k = len / 49
    const t = o.metrics.totalSec
    return t < 90 * k ? 'excellent' : t <= 140 * k ? 'norm' : 'weak'
  },
  Run: ({ config, seed, mode, onFinish }) => <SequenceTable seed={seed} mode={mode} config={config} onFinish={onFinish} kind="kct" />,
}

export const schulte: TrainerDef = {
  id: 'schulte', category: 'attention',
  title: { ru: 'Таблицы Шульте', uz: 'Shulte jadvallari', en: 'Schulte tables' },
  short: { ru: 'Найдите по порядку все числа таблицы', en: 'Find all numbers in order' },
  instructions: [
    { ru: 'Найдите и нажмите числа по возрастанию, начиная с 1. Старайтесь удерживать взгляд в центре таблицы и видеть её целиком.' },
    { ru: 'Усложнения: размер 6×6 и 7×7, перемешивание после каждого верного нажатия.' },
  ],
  criteria: [{ ru: 'Тренировочный ориентир для 5×5: до 35 с — отлично, до 50 с — норма (пропорционально площади для других размеров); штраф 3 с за ошибку.' }],
  criteriaSource: 'platform',
  settings: [{ key: 'size', label: { ru: 'Размер' }, type: 'number', min: 3, max: 7, step: 1, default: 5 },
    { key: 'reshuffle', label: { ru: 'Перемешивать после каждого нажатия' }, type: 'boolean', default: false }],
  metricLabels: kct.metricLabels,
  rate: (o, c) => {
    const k = num(c, 'size', 5) ** 2 / 25
    const t = o.metrics.totalSec
    return t <= 35 * k ? 'excellent' : t <= 50 * k ? 'norm' : 'weak'
  },
  Run: ({ config, seed, mode, onFinish }) => <SequenceTable seed={seed} mode={mode} config={config} onFinish={onFinish} kind="schulte" />,
}

function SequenceTable({ seed, mode, config, onFinish, kind }: { seed: number; mode: Mode; config: Config; onFinish: (o: Outcome) => void; kind: 'kct' | 'schulte' }) {
  const size = kind === 'kct' ? 7 : num(config , 'size', 5)
  const penalty = kind === 'kct' ? num(config , 'penalty', 5) : 3
  const variant = (kind === 'kct' ? str(config , 'variant', 'classic') : 'black-asc') as KctVariant
  const init = useGen(seed, (rng) => (kind === 'kct' ? genKct(rng) : genSchulte(rng, size).map((n) => ({ n, red: false }))))
  const [cells, setCells] = useState<KctCell[]>(init)
  const seq = useMemo(() => (kind === 'kct' ? kctSequence(variant) : Array.from({ length: size * size }, (_, i) => ({ n: i + 1, red: false }))), [kind, variant, size])
  const [pos, setPos] = useState(0)
  const [errors, setErrors] = useState(0)
  const [flash, setFlash] = useState<number | null>(null)
  const timer = useTimer(null)
  const log = useRef<DetailRow[]>([])
  const lastT = useRef(0)
  const rngRef = useRef(seed)
  const click = (i: number) => {
    const c = cells[i], need = seq[pos]
    const t = timer.getElapsed()
    if (c.n === need.n && c.red === need.red) {
      log.current.push({ label: `${x(need.red ? 'кр' : 'чёр')} ${need.n}`, ok: true, ms: Math.round(t - lastT.current) })
      lastT.current = t
      const np = pos + 1
      setPos(np)
      if (np === seq.length) {
        const raw = t / 1000
        const total = raw + errors * penalty
        onFinish({ durationMs: t, total: seq.length, correct: seq.length, wrong: errors, missed: 0, accuracy: seq.length / (seq.length + errors),
          score: kind === 'kct' ? scoreByTime(total, 90 * (seq.length / 49), 140 * (seq.length / 49)) : scoreByTime(total, 35 * (size * size / 25), 50 * (size * size / 25)),
          metrics: { rawSec: Math.round(raw * 10) / 10, totalSec: Math.round(total * 10) / 10, errors }, details: log.current })
      } else if (kind === 'schulte' && bool(config , 'reshuffle')) {
        rngRef.current = (rngRef.current * 1103515245 + 12345) >>> 0
        setCells((cs) => { const a = cs.slice(); for (let k = a.length - 1; k > 0; k--) { rngRef.current = (rngRef.current * 1103515245 + 12345) >>> 0; const j = rngRef.current % (k + 1); [a[k], a[j]] = [a[j], a[k]] } return a })
      }
    } else {
      setErrors((e) => e + 1)
      log.current.push({ label: x('ошибка: нажато {0}, нужно {1}', `${x(c.red ? 'кр' : 'чёр')} ${c.n}`, `${x(need.red ? 'кр' : 'чёр')} ${need.n}`), ok: false })
      setFlash(i); setTimeout(() => setFlash(null), 250)
    }
  }
  const showHint = bool(config , 'hint') || mode === 'familiar'
  const done = new Set(seq.slice(0, pos).map((s) => `${s.red}${s.n}`))
  return (
    <div>
      <RunBar remainingMs={null} elapsedMs={timer.elapsedMs} progress={x('{0}/{1} · ошибок {2}', pos, seq.length, errors)} />
      {mode === 'familiar' && pos < seq.length && <div className="mb-2 text-center text-sm text-muted">{x('Следующее:')} <b className={seq[pos].red ? 'text-rose-500' : ''}>{seq[pos].n}</b></div>}
      <div className="mx-auto grid max-w-md gap-1.5" style={{ gridTemplateColumns: `repeat(${size}, minmax(0,1fr))` }} data-testid="seq-grid">
        {cells.map((c, i) => (
          <button key={`${c.red}${c.n}`} type="button" onClick={() => click(i)} data-n={c.n} data-red={c.red}
            className={`aspect-square rounded-lg border border-line text-lg font-bold sm:text-2xl ${flash === i ? 'bg-rose-500/40' : 'bg-card2'} ${showHint && done.has(`${c.red}${c.n}`) ? 'opacity-30' : ''}`}
            style={{ color: c.red ? '#ef4444' : 'var(--text)' }}>{c.n}</button>
        ))}
      </div>
    </div>
  )
}

/* ═════ Событийный цикл для потоковых задач ═════ */
function useInterval(fn: () => void, ms: number, active: boolean) {
  const r = useRef(fn); r.current = fn
  useEffect(() => { if (!active) return; const id = setInterval(() => r.current(), ms); return () => clearInterval(id) }, [ms, active])
}

/* ═════ Распределение внимания: двойной поток ═════ */
export const dualAttention: TrainerDef = {
  id: 'dual-attention', category: 'attention',
  title: { ru: 'Распределение внимания', uz: 'Diqqatni taqsimlash', en: 'Divided attention' },
  short: { ru: 'Следите одновременно за двумя потоками сигналов', en: 'Monitor two signal streams at once' },
  instructions: [
    { ru: 'Слева меняются фигуры — нажмите «Слева» (клавиша F или ←), когда появилась ★.' },
    { ru: 'Справа меняются цифры — нажмите «Справа» (клавиша J или →), когда цифра повторила предыдущую.' },
    { ru: 'Сигналы приходят одновременно в обоих окнах; на каждый — только одно нажатие.' },
  ],
  criteria: [{ ru: 'Результат = (попадания − ложные нажатия) / все целевые сигналы. Тренировочный ориентир: ≥ 90 % — отлично, ≥ 75 % — норма.' }],
  criteriaSource: 'platform',
  settings: [countSetting(60, 20, 200), { key: 'interval', label: { ru: 'Интервал, мс' }, type: 'number', min: 700, max: 3000, step: 100, default: 1500 }],
  rate: (o) => rateByScore(o.score),
  Run: ({ config, seed, onFinish }) => {
    const ev = useGen(seed, (rng) => genDualStream(rng, num(config, 'count', 60)))
    const [i, setI] = useState(0)
    const resp = useRef(ev.map(() => ({ l: false, r: false })))
    const [flash, setFlash] = useState<'l' | 'r' | null>(null)
    const timer = useTimer(null)
    const finish = useCallback(() => {
      let hits = 0, misses = 0, fa = 0, targets = 0
      ev.forEach((e, k) => {
        const r = resp.current[k]
        for (const [t, p] of [[e.leftTarget, r.l], [e.rightTarget, r.r]] as const) {
          if (t) { targets++; if (p) hits++; else misses++ } else if (p) fa++
        }
      })
      onFinish({ durationMs: timer.getElapsed(), total: targets, correct: hits, wrong: fa, missed: misses, accuracy: hits + fa ? hits / (hits + fa) : 0,
        score: targets ? Math.max(0, Math.round(((hits - fa) / targets) * 100)) : 0, metrics: { targets, falseAlarms: fa } })
    }, [ev, onFinish, timer])
    useInterval(() => { if (i + 1 >= ev.length) finish(); else setI(i + 1) }, num(config, 'interval', 1500), i < ev.length)
    const press = (s: 'l' | 'r') => { resp.current[i][s] = true; setFlash(s); setTimeout(() => setFlash(null), 150) }
    useKey((e) => { if (e.key === 'f' || e.key === 'а' || e.key === 'ArrowLeft') press('l'); if (e.key === 'j' || e.key === 'о' || e.key === 'ArrowRight') press('r') }, [i])
    const e = ev[Math.min(i, ev.length - 1)]
    return (
      <div>
        <RunBar remainingMs={null} elapsedMs={timer.elapsedMs} progress={`${i + 1}/${ev.length}`} onFinish={finish} />
        <div className="mx-auto grid max-w-xl grid-cols-2 gap-3">
          {(['l', 'r'] as const).map((s) => (
            <div key={s} className="flex flex-col items-center gap-3">
              <div key={i} className="grid h-40 w-full place-items-center rounded-2xl border border-line text-7xl font-bold" style={{ background: 'var(--stim-paper)', color: 'var(--stim-ink)' }}>{s === 'l' ? e.left : e.right}</div>
              <Btn className={`w-full !py-4 ${flash === s ? 'brightness-150' : ''}`} onClick={() => press(s)}>{s === 'l' ? x('Слева: ★') : x('Справа: повтор')}</Btn>
            </div>
          ))}
        </div>
      </div>
    )
  },
}

/* ═════ Переключение внимания ═════ */
export const switching: TrainerDef = {
  id: 'switching', category: 'attention',
  title: { ru: 'Переключение внимания', uz: 'Diqqatni almashtirish', en: 'Attention switching' },
  short: { ru: 'Правило ответа меняется по цвету рамки', en: 'The response rule changes with the frame color' },
  instructions: [
    { ru: 'Синяя рамка — правило чётности: чётное → «Влево», нечётное → «Вправо».' },
    { ru: 'Оранжевая рамка — правило величины: меньше 5 → «Влево», больше 5 → «Вправо».' },
    { ru: 'Отвечайте как можно быстрее и без ошибок: клавиши ← / → или F / J. Измеряется «цена переключения» — насколько вы медленнее после смены правила.' },
  ],
  criteria: [{ ru: 'Тренировочный ориентир: ≥ 95 % верных — отлично, ≥ 85 % — норма. Цена переключения показывается справочно.' }],
  criteriaSource: 'platform',
  settings: [countSetting(48, 16, 200), { key: 'switchP', label: { ru: 'Частота смены правила, %', uz: 'Qoida almashish chastotasi, %', en: 'Rule switch rate, %' }, type: 'number', min: 10, max: 80, step: 5, default: 40 }],
  metricLabels: { switchCostMs: { ru: 'Цена переключения, мс' }, meanRtMs: { ru: 'Среднее время, мс' } },
  rate: (o) => rateByScore(o.score, 95, 85),
  Run: ({ config, seed, onFinish }) => {
    const trials = useGen(seed, (rng) => genSwitch(rng, num(config, 'count', 48), num(config, 'switchP', 40) / 100))
    return <TwoChoiceLoop trials={trials} onFinish={onFinish}
      render={(t) => <div className="grid h-44 w-44 place-items-center rounded-2xl border-8 text-7xl font-bold" style={{ borderColor: t.rule === 'parity' ? '#3b82f6' : '#f97316', background: 'var(--stim-paper)', color: 'var(--stim-ink)' }}>{t.n}</div>}
      legend={<div className="text-sm text-muted"><span className="text-blue-500">■ {x('синий')}</span>: {x('чётное')} ← / {x('нечётное')} → · <span className="text-orange-500">■ {x('оранжевый')}</span>: &lt;5 ← / &gt;5 →</div>} />
  },
}

function TwoChoiceLoop<T extends { answer: 'left' | 'right'; switched: boolean }>({ trials, render, legend, onFinish }: { trials: T[]; render: (t: T) => React.ReactNode; legend: React.ReactNode; onFinish: (o: Outcome) => void }) {
  const [i, setI] = useState(0)
  const [fb, setFb] = useState<boolean | null>(null)
  const shown = useRef(performance.now())
  const res = useRef<{ ok: boolean; rt: number; sw: boolean }[]>([])
  const timer = useTimer(null)
  const answer = (a: 'left' | 'right') => {
    if (fb !== null || i >= trials.length) return
    const t = trials[i]
    const ok = a === t.answer
    res.current.push({ ok, rt: performance.now() - shown.current, sw: t.switched })
    setFb(ok)
    setTimeout(() => {
      setFb(null)
      if (i + 1 >= trials.length) {
        const r = res.current
        const correct = r.filter((x) => x.ok).length
        const okRt = r.filter((x) => x.ok)
        const swRt = mean(okRt.filter((x) => x.sw).map((x) => x.rt)), stRt = mean(okRt.filter((x) => !x.sw).map((x) => x.rt))
        onFinish({ durationMs: timer.getElapsed(), total: trials.length, correct, wrong: trials.length - correct, missed: 0, accuracy: correct / trials.length,
          score: Math.round((correct / trials.length) * 100), metrics: { meanRtMs: Math.round(mean(okRt.map((x) => x.rt))), switchCostMs: Math.round(swRt - stRt) } })
      } else { setI(i + 1); shown.current = performance.now() }
    }, ok ? 150 : 600)
  }
  useKey((e) => { if (['ArrowLeft', 'f', 'а'].includes(e.key)) answer('left'); if (['ArrowRight', 'j', 'о'].includes(e.key)) answer('right') }, [i, fb])
  return (
    <div>
      <RunBar remainingMs={null} elapsedMs={timer.elapsedMs} progress={`${Math.min(i + 1, trials.length)}/${trials.length}`} />
      <div className="flex flex-col items-center gap-4">
        {legend}
        <div className={fb === false ? 'animate-pulse' : ''}>{render(trials[Math.min(i, trials.length - 1)])}</div>
        <div className="grid w-full max-w-md grid-cols-2 gap-3">
          <Btn className="!py-5 text-xl" onClick={() => answer('left')}>← {x('Влево')}</Btn>
          <Btn className="!py-5 text-xl" onClick={() => answer('right')}>{x('Вправо')} →</Btn>
        </div>
        <div className="h-6 text-sm font-semibold">{fb === true ? <span className="text-emerald-500">{x('верно')}</span> : fb === false ? <span className="text-rose-500">{x('ошибка')}</span> : null}</div>
      </div>
    </div>
  )
}

/* ═════ Помехоустойчивость (Струп) ═════ */
export const stroop: TrainerDef = {
  id: 'stroop', category: 'attention',
  title: { ru: 'Помехоустойчивость (Струп)', uz: 'Xalaqitga chidamlilik', en: 'Interference resistance (Stroop)' },
  short: { ru: 'Называйте цвет шрифта, не обращая внимания на смысл слова', en: 'Name the ink color, ignore the word' },
  instructions: [
    { ru: 'Показывается название цвета, напечатанное другим (или тем же) цветом. Нажмите кнопку цвета ШРИФТА (клавиши 1–4), а не того, что написано.' },
    { ru: 'Дополнительно можно включить речевые помехи: синтезатор речи будет произносить названия цветов.' },
  ],
  criteria: [{ ru: 'Тренировочный ориентир: ≥ 95 % верных — отлично, ≥ 85 % — норма. Интерференция = среднее время на несовпадающих словах − на совпадающих.' }],
  criteriaSource: 'standard-method',
  settings: [countSetting(40, 10, 200), { key: 'noise', label: { ru: 'Речевые помехи' }, type: 'boolean', default: false }],
  metricLabels: { interferenceMs: { ru: 'Интерференция, мс' } },
  rate: (o) => rateByScore(o.score, 95, 85),
  Run: ({ config, seed, mode, onFinish }) => {
    const trials = useGen(seed, (rng) => genStroop(rng, num(config, 'count', 40)))
    const items = trials.map((t, i) => ({ ...t, label: `${i + 1}: «${STROOP_COLORS[t.word].word}» цветом ${STROOP_COLORS[t.ink].key}`, options: STROOP_COLORS.map((c) => ({ value: c.key, label: <span className="flex items-center gap-2"><span className="h-4 w-4 rounded-full" style={{ background: c.css }} />{c.word.toLowerCase()}</span> })) }))
    return (
      <>
        {bool(config, 'noise') && <NoiseWords />}
        <QuizRunner items={items} mode={mode} timeLimitSec={null} input="choice" optionsCols={2}
          extraMetrics={(ans, times) => {
            const okT = (cong: boolean) => items.map((it, k) => (it.congruent === cong && ans[k] === it.answer ? times[k] : -1)).filter((x) => x > 0)
            return { interferenceMs: Math.round(mean(okT(false)) - mean(okT(true))) }
          }}
          onFinish={onFinish}
          render={(t) => <div className="grid h-36 w-full max-w-md place-items-center rounded-2xl text-5xl font-black tracking-wide" style={{ color: STROOP_COLORS[t.ink].css, background: 'var(--stim-paper)' }}>{STROOP_COLORS[t.word].word}</div>} />
      </>
    )
  },
}
const NoiseWords = () => <SpeechNoise words={STROOP_COLORS.map((c) => c.word.toLowerCase())} intervalMs={1100} />

/* ═════ Сортировка (перестройка навыка) ═════ */
const SORT_COLORS = ['#ef4444', '#22c55e', '#3b82f6', '#eab308']
function SortCardView({ c, size = 90 }: { c: SortCard; size?: number }) {
  const shape = (x: number, y: number, k: number) => {
    const p = { fill: SORT_COLORS[c.color] }
    return [<circle key={k} cx={x} cy={y} r={9} {...p} />, <rect key={k} x={x - 9} y={y - 9} width={18} height={18} {...p} />, <polygon key={k} points={`${x},${y - 10} ${x + 10},${y + 9} ${x - 10},${y + 9}`} {...p} />, <polygon key={k} points={`${x},${y - 11} ${x + 3},${y - 3} ${x + 11},${y - 3} ${x + 4},${y + 3} ${x + 7},${y + 11} ${x},${y + 6} ${x - 7},${y + 11} ${x - 4},${y + 3} ${x - 11},${y - 3} ${x - 3},${y - 3}`} {...p} />][c.shape]
  }
  const pos = [[[30, 40]], [[30, 22], [30, 58]], [[30, 15], [30, 40], [30, 65]], [[18, 22], [42, 22], [18, 58], [42, 58]]][c.count - 1]
  return <svg viewBox="0 0 60 80" width={size * 0.75} height={size} style={{ background: '#fff', borderRadius: 8 }}>{pos.map(([x, y], k) => shape(x, y, k))}</svg>
}
export const sorting: TrainerDef = {
  id: 'sorting', category: 'logic',
  title: { ru: 'Сортировка (смена правила)', uz: 'Saralash', en: 'Card sorting (rule shift)' },
  short: { ru: 'Найдите скрытое правило раскладки карточек — оно внезапно меняется', en: 'Find the hidden sorting rule — it changes without warning' },
  instructions: [
    { ru: 'Положите карточку к одной из четырёх эталонных. Правило (по цвету, по форме или по количеству) не сообщается — ориентируйтесь на ответ «верно/неверно».' },
    { ru: 'После серии верных ответов правило меняется без предупреждения. Задача — как можно быстрее заметить смену и перестроиться.' },
  ],
  criteria: [{ ru: 'Учитываются выполненные категории и персеверативные ошибки (по старому правилу). Тренировочный ориентир: ≥ 85 % верных — отлично, ≥ 70 % — норма.' }],
  criteriaSource: 'standard-method',
  settings: [countSetting(64, 24, 128), { key: 'run', label: { ru: 'Верных подряд до смены правила' }, type: 'number', min: 4, max: 10, step: 1, default: 8 }],
  metricLabels: { categories: { ru: 'Выполнено категорий' }, perseverative: { ru: 'Персеверативные ошибки' } },
  rate: (o) => rateByScore(o.score, 85, 70),
  Run: ({ config, seed, onFinish }) => {
    const { cards, rules } = useGen(seed, (rng) => {
      const rs: SortRule[] = []
      let last: SortRule | null = null
      for (let i = 0; i < 20; i++) { const r = rng.pick<SortRule>(['color', 'shape', 'count'].filter((x) => x !== last) as SortRule[]); rs.push(r); last = r }
      return { cards: Array.from({ length: num(config, 'count', 64) }, () => genSortCard(rng)), rules: rs }
    })
    const need = num(config, 'run', 8)
    const st = useRef({ ri: 0, streak: 0, correct: 0, persev: 0, cats: 0 })
    const [i, setI] = useState(0)
    const [fb, setFb] = useState<boolean | null>(null)
    const timer = useTimer(null)
    const choose = (pile: number) => {
      if (fb !== null) return
      const s = st.current, c = cards[i]
      const rule = rules[s.ri]
      const ok = sortTarget(c, rule) === pile
      if (ok) { s.correct++; s.streak++ } else { s.streak = 0; if (s.ri > 0 && sortTarget(c, rules[s.ri - 1]) === pile) s.persev++ }
      if (s.streak >= need) { s.cats++; s.ri++; s.streak = 0 }
      setFb(ok)
      setTimeout(() => {
        setFb(null)
        if (i + 1 >= cards.length) {
          onFinish({ durationMs: timer.getElapsed(), total: cards.length, correct: s.correct, wrong: cards.length - s.correct, missed: 0, accuracy: s.correct / cards.length,
            score: Math.round((s.correct / cards.length) * 100), metrics: { categories: s.cats, perseverative: s.persev } })
        } else setI(i + 1)
      }, 500)
    }
    return (
      <div>
        <RunBar remainingMs={null} elapsedMs={timer.elapsedMs} progress={`${i + 1}/${cards.length}`} />
        <div className="flex flex-col items-center gap-4">
          <div className="grid grid-cols-4 gap-2">
            {SORT_KEYS.map((k, p) => <button key={p} type="button" onClick={() => choose(p)} className="rounded-xl border border-line p-1 hover:border-sky-500" data-testid={`pile-${p}`}><SortCardView c={k} /></button>)}
          </div>
          <div className="text-sm text-muted">{x('Куда положить карточку?')}</div>
          <SortCardView c={cards[i]} size={120} />
          <div className="h-6 font-semibold">{fb === true ? <span className="text-emerald-500">{x('Верно')}</span> : fb === false ? <span className="text-rose-500">{x('Неверно')}</span> : null}</div>
        </div>
      </div>
    )
  },
}
