import type { Rng } from '../../lib/rng'

/* ───────── Кольца Ландольта / корректурная проба ───────── */
export interface CancelCell { v: number; target: boolean }
/** Поле для вычёркивания. values — возможные значения стимулов, targets — какие из них нужно отмечать. */
export function genCancelGrid(rng: Rng, rows: number, cols: number, values: number[], targets: number[], targetShare: number): CancelCell[] {
  const others = values.filter((v) => !targets.includes(v))
  const cells: CancelCell[] = []
  for (let i = 0; i < rows * cols; i++) {
    const t = rng.chance(targetShare)
    const v = t ? rng.pick(targets) : rng.pick(others)
    cells.push({ v, target: targets.includes(v) })
  }
  return cells
}
export interface CancelScore {
  viewed: number; targets: number; hits: number; misses: number; falseAlarms: number
  /** Q — скорость переработки информации, бит/с (формула для колец Ландольта: (0.5936·N − 2.807·n)/T) */
  q: number
  /** A — точность: доля найденных целей за вычетом ложных отметок */
  a: number
}
/** Просмотренной считается часть поля до последней отметки включительно (как на бланке). */
export function scoreCancel(cells: CancelCell[], marked: Set<number>, seconds: number): CancelScore {
  const last = marked.size ? Math.max(...marked) : -1
  const viewed = last + 1
  let targets = 0, hits = 0, falseAlarms = 0
  for (let i = 0; i < viewed; i++) {
    if (cells[i].target) { targets++; if (marked.has(i)) hits++ }
    else if (marked.has(i)) falseAlarms++
  }
  const misses = targets - hits
  const n = misses + falseAlarms
  const q = seconds > 0 ? (0.5936 * viewed - 2.807 * n) / seconds : 0
  const a = targets ? Math.max(0, (hits - falseAlarms) / targets) : 0
  return { viewed, targets, hits, misses, falseAlarms, q: Math.round(q * 1000) / 1000, a: Math.round(a * 1000) / 1000 }
}

/* ───────── Красно-чёрные таблицы (КЧТ) и таблицы Шульте ───────── */
export interface KctCell { n: number; red: boolean }
export type KctVariant = 'classic' | 'black-asc' | 'red-desc' | 'both-asc'
export function genKct(rng: Rng, blacks = 25, reds = 24): KctCell[] {
  const cells: KctCell[] = []
  for (let i = 1; i <= blacks; i++) cells.push({ n: i, red: false })
  for (let i = 1; i <= reds; i++) cells.push({ n: i, red: true })
  return rng.shuffle(cells)
}
/** Требуемая последовательность нажатий для варианта. */
export function kctSequence(variant: KctVariant, blacks = 25, reds = 24): KctCell[] {
  if (variant === 'black-asc') return Array.from({ length: blacks }, (_, i) => ({ n: i + 1, red: false }))
  if (variant === 'red-desc') return Array.from({ length: reds }, (_, i) => ({ n: reds - i, red: true }))
  const seq: KctCell[] = []
  for (let i = 0; i < Math.max(blacks, reds); i++) {
    if (i < blacks) seq.push({ n: i + 1, red: false })
    if (i < reds) seq.push({ n: variant === 'both-asc' ? i + 1 : reds - i, red: true })
  }
  return seq
}
export function genSchulte(rng: Rng, size = 5): number[] {
  return rng.shuffle(Array.from({ length: size * size }, (_, i) => i + 1))
}

/* ───────── Перепутанные линии ───────── */
export interface TangleTask {
  n: number
  /** columns[c][line] = позиция линии (0..n-1) в c-й опорной колонке */
  columns: number[][]
  /** answer[line] = номер конца (1..n) */
  answers: number[]
}
export function genTangle(rng: Rng, n = 10, cols = 7): TangleTask {
  const columns: number[][] = [Array.from({ length: n }, (_, i) => i)]
  for (let c = 1; c < cols; c++) {
    const perm = rng.shuffle(Array.from({ length: n }, (_, i) => i))
    columns.push(perm)
  }
  return { n, columns, answers: columns[cols - 1].map((p) => p + 1) }
}

/* ───────── Распределение внимания: двойной поток ───────── */
export interface DualEvent { left: string; right: number; leftTarget: boolean; rightTarget: boolean }
export const DUAL_SYMBOLS = ['◆', '●', '▲', '■', '✚', '★']
export function genDualStream(rng: Rng, n: number, target = '★'): DualEvent[] {
  const ev: DualEvent[] = []
  for (let i = 0; i < n; i++) {
    const left = rng.chance(0.25) ? target : rng.pick(DUAL_SYMBOLS.filter((s) => s !== target))
    const prev = ev[i - 1]?.right
    const right = prev != null && rng.chance(0.25) ? prev : rng.int(1, 9)
    ev.push({ left, right, leftTarget: left === target, rightTarget: prev != null && right === prev })
  }
  return ev
}

/* ───────── Переключение внимания ───────── */
export interface SwitchTrial { n: number; rule: 'parity' | 'magnitude'; answer: 'left' | 'right'; switched: boolean }
/** parity: чётное → слева, нечётное → справа; magnitude: меньше 5 → слева, больше 5 → справа */
export function genSwitch(rng: Rng, count: number, switchP = 0.4): SwitchTrial[] {
  const r: SwitchTrial[] = []
  let rule: SwitchTrial['rule'] = rng.chance(0.5) ? 'parity' : 'magnitude'
  for (let i = 0; i < count; i++) {
    const prevRule = rule
    if (i > 0 && rng.chance(switchP)) rule = rule === 'parity' ? 'magnitude' : 'parity'
    const n = rng.pick([1, 2, 3, 4, 6, 7, 8, 9])
    const answer = rule === 'parity' ? (n % 2 === 0 ? 'left' : 'right') : n < 5 ? 'left' : 'right'
    r.push({ n, rule, answer, switched: i > 0 && rule !== prevRule })
  }
  return r
}

/* ───────── Струп (помехоустойчивость) ───────── */
export const STROOP_COLORS = [
  { key: 'red', word: 'КРАСНЫЙ', css: '#ef4444' },
  { key: 'green', word: 'ЗЕЛЁНЫЙ', css: '#22c55e' },
  { key: 'blue', word: 'СИНИЙ', css: '#3b82f6' },
  { key: 'yellow', word: 'ЖЁЛТЫЙ', css: '#eab308' },
] as const
export interface StroopTrial { word: number; ink: number; congruent: boolean; answer: string }
export function genStroop(rng: Rng, n: number, incongruentShare = 0.6): StroopTrial[] {
  return Array.from({ length: n }, () => {
    const ink = rng.int(0, 3)
    const congruent = !rng.chance(incongruentShare)
    const word = congruent ? ink : (ink + rng.int(1, 3)) % 4
    return { word, ink, congruent, answer: STROOP_COLORS[ink].key }
  })
}

/* ───────── Сортировка карточек (перестройка навыка) ───────── */
export type SortRule = 'color' | 'shape' | 'count'
export interface SortCard { color: number; shape: number; count: number }
export const SORT_KEYS: SortCard[] = [
  { color: 0, shape: 0, count: 1 }, { color: 1, shape: 1, count: 2 }, { color: 2, shape: 2, count: 3 }, { color: 3, shape: 3, count: 4 },
]
export const sortTarget = (c: SortCard, rule: SortRule) => SORT_KEYS.findIndex((k) => (rule === 'count' ? k.count === c.count : k[rule] === c[rule]))
export function genSortCard(rng: Rng): SortCard {
  return { color: rng.int(0, 3), shape: rng.int(0, 3), count: rng.int(1, 4) }
}
