/* ═════ Генераторы заданий для новых тренажёров способностей (чистые функции, детерминированы seed) ═════ */
import type { Rng } from '../../lib/rng'

/* ── Оперативная память: n-back (Kirchner, 1958) ── */
export const NBACK_LETTERS = ['B', 'D', 'F', 'H', 'K', 'M', 'R', 'S', 'T', 'P'] as const
export interface NbackItem { letter: string; target: boolean }
/** Последовательность для n-back: ~30 % целей; нецель никогда не совпадает с буквой n шагов назад. */
export function genNback(rng: Rng, n: number, count: number, targetRate = 0.3): NbackItem[] {
  const out: NbackItem[] = []
  for (let i = 0; i < count; i++) {
    if (i >= n && rng.chance(targetRate)) { out.push({ letter: out[i - n].letter, target: true }); continue }
    const ban = i >= n ? out[i - n].letter : ''
    out.push({ letter: rng.pick(NBACK_LETTERS.filter((l) => l !== ban)), target: false })
  }
  return out
}
/** Скорректированная доля узнавания (hit rate − false-alarm rate), 0..1. */
export function signalScore(hits: number, targets: number, fa: number, nonTargets: number) {
  const hr = targets ? hits / targets : 0
  const far = nonTargets ? fa / nonTargets : 0
  return Math.max(0, hr - far)
}

/* ── Мысленное вращение (Shepard, Metzler, 1971): фигуры из клеток ── */
export type Cell = [number, number]
const norm = (cs: Cell[]): Cell[] => {
  const mx = Math.min(...cs.map((c) => c[0])), my = Math.min(...cs.map((c) => c[1]))
  return cs.map(([a, b]) => [a - mx, b - my] as Cell).sort((p, q) => p[0] - q[0] || p[1] - q[1])
}
const key = (cs: Cell[]) => norm(cs).map((c) => c.join(',')).join(';')
export const rot90 = (cs: Cell[]): Cell[] => cs.map(([a, b]) => [-b, a])
export const mirror = (cs: Cell[]): Cell[] => cs.map(([a, b]) => [-a, b])
const allRots = (cs: Cell[]) => { const r = [cs]; for (let i = 0; i < 3; i++) r.push(rot90(r[r.length - 1])); return r.map(key) }
/** Фигура хиральна, если её зеркальное отражение нельзя получить поворотом — только такие годятся для задания. */
export const isChiral = (cs: Cell[]) => !allRots(cs).includes(key(mirror(cs)))
export function genPolyomino(rng: Rng, size: number): Cell[] {
  for (;;) {
    const cells: Cell[] = [[0, 0]]
    while (cells.length < size) {
      const [a, b] = rng.pick(cells)
      const [dx, dy] = rng.pick([[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
      const c: Cell = [a + dx, b + dy]
      if (!cells.some((p) => p[0] === c[0] && p[1] === c[1])) cells.push(c)
    }
    const n = norm(cells)
    if (isChiral(n) && Math.max(...n.map((c) => c[0])) <= 3 && Math.max(...n.map((c) => c[1])) <= 3) return n
  }
}
export interface RotationTrial { shape: Cell[]; baseAngle: number; angle: number; mirrored: boolean }
/** Уровни: 1 — 5 клеток, повороты кратны 90°; 2 — 6 клеток, кратны 45°; 3 — 7 клеток, кратны 30°, эталон тоже повёрнут. */
export function genRotation(rng: Rng, level: number, count: number): RotationTrial[] {
  const size = level === 1 ? 5 : level === 2 ? 6 : 7
  const step = level === 1 ? 90 : level === 2 ? 45 : 30
  return Array.from({ length: count }, () => ({
    shape: genPolyomino(rng, size),
    baseAngle: level === 3 ? rng.int(0, 360 / step - 1) * step : 0,
    angle: rng.int(1, 360 / step - 1) * step,
    mirrored: rng.chance(0.5),
  }))
}
/** Наклон «время реакции — угол» (мс на градус) методом наименьших квадратов; угол берётся кратчайший (0–180°). */
export function rtSlope(points: { angle: number; rt: number }[]) {
  const ps = points.map((p) => ({ a: Math.min(p.angle % 360, 360 - (p.angle % 360)), rt: p.rt }))
  if (ps.length < 3) return 0
  const ma = ps.reduce((s, p) => s + p.a, 0) / ps.length, mr = ps.reduce((s, p) => s + p.rt, 0) / ps.length
  const den = ps.reduce((s, p) => s + (p.a - ma) ** 2, 0)
  return den ? ps.reduce((s, p) => s + (p.a - ma) * (p.rt - mr), 0) / den : 0
}

/* ── Ориентация в пространстве: взгляд с позиции самолёта (perspective taking, Hegarty & Waller, 2004) ── */
export const SECTORS8 = ['ahead', 'ahead-right', 'right', 'behind-right', 'behind', 'behind-left', 'left', 'ahead-left'] as const
export const SECTORS4 = ['ahead', 'right', 'behind', 'left'] as const
export type Sector = (typeof SECTORS8)[number]
export interface OrientTrial { heading: number; plane: [number, number]; landmark: [number, number]; landmarkKind: number; answer: Sector; relBearing: number }
/** Относительный пеленг 0..360 (по часовой от курса). */
export const relBearing = (heading: number, from: [number, number], to: [number, number]) => {
  const brg = (Math.atan2(to[0] - from[0], -(to[1] - from[1])) * 180) / Math.PI
  return (((brg - heading) % 360) + 360) % 360
}
export const sectorOf = (rel: number, n: 4 | 8): Sector => {
  const list = n === 4 ? SECTORS4 : SECTORS8
  const w = 360 / n
  return list[Math.floor((((rel + w / 2) % 360) + 360) % 360 / w)]
}
/** Уровни: 1 — курс по сторонам света, 4 сектора; 2 — курс кратен 45°, 4 сектора; 3 — курс кратен 15°, 8 секторов. Ориентир не ближе 12° к границе сектора. */
export function genOrientation(rng: Rng, level: number, count: number): OrientTrial[] {
  const n: 4 | 8 = level === 3 ? 8 : 4
  const step = level === 1 ? 90 : level === 2 ? 45 : 15
  const w = 360 / n
  const out: OrientTrial[] = []
  while (out.length < count) {
    const heading = rng.int(0, 360 / step - 1) * step
    const plane: [number, number] = [rng.int(80, 220), rng.int(80, 220)]
    const landmark: [number, number] = [rng.int(20, 280), rng.int(20, 280)]
    if (Math.hypot(landmark[0] - plane[0], landmark[1] - plane[1]) < 70) continue
    const rel = relBearing(heading, plane, landmark)
    const off = (((rel + w / 2) % w) + w) % w
    if (off < 12 || off > w - 12) continue
    out.push({ heading, plane, landmark, landmarkKind: rng.int(0, 3), answer: sectorOf(rel, n), relBearing: rel })
  }
  return out
}

/* ── Принятие решений при ограниченном времени ── */
export interface DecisionRule { id: 'vis' | 'wind' | 'fuel' | 'ceiling'; min?: number; max?: number; unit: string }
export const DECISION_RULES: DecisionRule[] = [
  { id: 'vis', min: 5, unit: 'км' },
  { id: 'wind', max: 10, unit: 'м/с' },
  { id: 'fuel', min: 60, unit: '%' },
  { id: 'ceiling', min: 300, unit: 'м' },
]
export interface DecisionTrial { values: Record<string, number>; go: boolean; violated: string[] }
const RANGES: Record<DecisionRule['id'], [number, number, number]> = { vis: [1, 10, 1], wind: [2, 18, 1], fuel: [30, 95, 5], ceiling: [100, 600, 50] }
/** Карточка условий: число правил растёт с уровнем (2/3/4). Значения часто рядом с границей, «разрешено» примерно в половине карточек. */
export function genDecision(rng: Rng, level: number, count: number): DecisionTrial[] {
  const rules = DECISION_RULES.slice(0, level + 1)
  return Array.from({ length: count }, () => {
    const wantGo = rng.chance(0.5)
    const bad = wantGo ? null : rng.pick(rules).id
    const values: Record<string, number> = {}
    for (const r of rules) {
      const [lo, hi, st] = RANGES[r.id]
      const ok = r.id !== bad
      const lim = (r.min ?? r.max)!
      // половина значений — в пределах 2 шагов от границы
      const near = rng.chance(0.5)
      let v: number
      if (r.min != null) v = ok ? (near ? lim + rng.int(0, 2) * st : rng.int(Math.ceil(lim / st), Math.floor(hi / st)) * st) : (near ? lim - rng.int(1, 2) * st : rng.int(Math.ceil(lo / st), Math.floor((lim - st) / st)) * st)
      else v = ok ? (near ? lim - rng.int(0, 2) * st : rng.int(Math.ceil(lo / st), Math.floor(lim / st)) * st) : (near ? lim + rng.int(1, 2) * st : rng.int(Math.ceil((lim + st) / st), Math.floor(hi / st)) * st)
      values[r.id] = v
    }
    const violated = rules.filter((r) => (r.min != null ? values[r.id] < r.min : values[r.id] > r.max!)).map((r) => r.id)
    return { values, go: violated.length === 0, violated }
  })
}

/* ── Устойчивость внимания при отвлекающих факторах: CPT (Rosvold et al., 1956) ── */
export interface CptItem { letter: string; target: boolean; flankers: string }
const CPT_LETTERS = ['A', 'B', 'C', 'D', 'E', 'H', 'K', 'L', 'N', 'X']
/** Уровень 1: цель — «X». Уровни 2–3: цель — «X» сразу после «A» (AX-CPT); есть «ловушки» — X без A и A без X. Фланкеры с уровня 2. */
export function genCpt(rng: Rng, level: number, count: number): CptItem[] {
  const out: CptItem[] = []
  const flank = (c: string) => (level === 1 ? '' : rng.chance(0.5) ? 'XX' : rng.pick(CPT_LETTERS.filter((l) => l !== c)).repeat(2))
  for (let i = 0; i < count; i++) {
    let letter: string
    if (level === 1) letter = rng.chance(0.25) ? 'X' : rng.pick(CPT_LETTERS.filter((l) => l !== 'X'))
    else {
      const prev = out[i - 1]?.letter
      if (prev === 'A') letter = rng.chance(0.6) ? 'X' : rng.pick(CPT_LETTERS.filter((l) => l !== 'X' && l !== 'A'))
      else letter = rng.chance(0.25) ? 'A' : rng.chance(0.1) ? 'X' : rng.pick(CPT_LETTERS.filter((l) => l !== 'X'))
    }
    const target = level === 1 ? letter === 'X' : letter === 'X' && out[i - 1]?.letter === 'A'
    out.push({ letter, target, flankers: flank(letter) })
  }
  return out
}

/* ── Двойная задача: вторичный поток цифр ── */
export interface DualItem { digit: number; target: boolean }
/** Уровень 1: нажать на «7». Уровни 2–3: нажать, если цифра совпадает с предыдущей (1-back). */
export function genDualDigits(rng: Rng, level: number, count: number): DualItem[] {
  const out: DualItem[] = []
  for (let i = 0; i < count; i++) {
    if (level === 1) { const d = rng.chance(0.25) ? 7 : rng.pick([1, 2, 3, 4, 5, 6, 8, 9]); out.push({ digit: d, target: d === 7 }); continue }
    const prev = out[i - 1]?.digit
    const d = prev != null && rng.chance(0.3) ? prev : rng.pick([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((v) => v !== prev))
    out.push({ digit: d, target: prev === d })
  }
  return out
}
