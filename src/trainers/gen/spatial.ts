import type { Rng } from '../../lib/rng'

/* ───────── Компасы ───────── */
export const DIRS = ['С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ'] as const
export interface CompassTask {
  /** направление, подписанное на метке шкалы */
  labelDir: number
  /** экранный угол метки, шаг 45°, 0 = вверх, по часовой */
  labelAngle: number
  /** экранный угол острия стрелки */
  arrowAngle: number
  answer: string
}
/** Ответ: стрелка повёрнута относительно метки на (arrow - label), значит направление = метка + разность. */
export function compassAnswer(labelDir: number, labelAngle: number, arrowAngle: number) {
  const steps = (((arrowAngle - labelAngle) / 45) % 8 + 8) % 8
  return DIRS[(labelDir + steps) % 8]
}
export function genCompass(rng: Rng): CompassTask {
  const labelDir = rng.int(0, 7)
  const labelAngle = rng.int(0, 7) * 45
  let arrowAngle = rng.int(0, 7) * 45
  if (arrowAngle === labelAngle && rng.chance(0.7)) arrowAngle = (arrowAngle + 45 * rng.int(1, 7)) % 360
  return { labelDir, labelAngle, arrowAngle, answer: compassAnswer(labelDir, labelAngle, arrowAngle) }
}

/* ───────── Шкалы ───────── */
export interface Gauge {
  /** цена деления (минимальный шаг шкалы) */
  division: number
  /** номер деления от нуля, у которого стоит подпись */
  labelTick: number
  /** подпись слева (минус) или справа (плюс) */
  labelSide: -1 | 1
  /** деление, на которое указывает стрелка (-10..10) */
  pointerTick: number
}
export const DIVISIONS = [0.2, 0.5, 1, 2, 3, 4, 5, 10] as const
/** Шкала — 10 делений в каждую сторону от нуля; конец шкалы не больше 20 → цена деления не больше 2. */
export const SCALE_MAX = 20
export const SCALE_DIVS = DIVISIONS.filter((d) => d * 10 <= SCALE_MAX).length
export const round1 = (x: number) => Math.round(x * 100) / 100
export const gaugeValue = (g: Gauge) => round1(g.pointerTick * g.division)
export const gaugeLabel = (g: Gauge) => round1(g.labelTick * g.division)
export function genGauge(rng: Rng, maxDiv: number = SCALE_DIVS): Gauge {
  const division = rng.pick(DIVISIONS.slice(0, maxDiv))
  // подпись — целое число, чтобы её можно было прочитать
  const ticks = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((k) => Number.isInteger(round1(k * division)) && k >= 2)
  const labelTick = rng.pick(ticks)
  let pointerTick = rng.int(-10, 10)
  if (pointerTick === 0) pointerTick = rng.pick([-1, 1]) * rng.int(1, 10)
  return { division, labelTick, labelSide: rng.chance(0.5) ? -1 : 1, pointerTick }
}
/** Линии на схеме 3×3: индексы приборов 0..8 по строкам. */
export const GAUGE_LINES: number[][] = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6],
  [0, 1], [1, 2], [3, 4], [4, 5], [6, 7], [7, 8], [0, 3], [3, 6], [1, 4], [4, 7], [2, 5], [5, 8], [0, 4], [4, 8], [2, 4], [4, 6],
]
export interface ScalesBoard { gauges: Gauge[]; tasks: { cells: number[]; reversed: boolean; answer: string }[] }
export function genScales(rng: Rng, count = 10, maxDiv: number = SCALE_DIVS): ScalesBoard {
  const gauges = Array.from({ length: 9 }, () => genGauge(rng, maxDiv))
  const lines = rng.shuffle(GAUGE_LINES).slice(0, count)
  while (lines.length < count) lines.push(rng.pick(GAUGE_LINES))
  return {
    gauges,
    tasks: lines.map((cells) => ({ cells, reversed: rng.chance(0.5), answer: String(round1(cells.reduce((s, i) => s + gaugeValue(gauges[i]), 0))) })),
  }
}

/* ───────── Авиагоризонт ───────── */
export type Pitch = -1 | 0 | 1
export type Bank = -1 | 0 | 1
export interface HorizonTask { pitch: Pitch; bank: Bank; pitchDeg: number; bankDeg: number; answer: string }
export const horizonKey = (p: Pitch, b: Bank) => `${p}:${b}`
export function genHorizon(rng: Rng): HorizonTask {
  const pitch = rng.int(-1, 1) as Pitch
  const bank = rng.int(-1, 1) as Bank
  return { pitch, bank, pitchDeg: pitch * rng.int(6, 15), bankDeg: bank * rng.pick([15, 20, 30, 45]), answer: horizonKey(pitch, bank) }
}

/* ───────── Часы ───────── */
export interface ClockTask { h: number; m: number; mirror: boolean; shown: { h: number; m: number }; answer: string; options: string[] }
export const fmtHM = (h: number, m: number) => `${h}:${String(m).padStart(2, '0')}`
/** Зеркальное отражение по вертикальной оси: стрелки на углах (360 - a) => время 12:00 - t */
export function mirrorTime(h: number, m: number) {
  const total = (12 * 60 - (((h % 12) * 60 + m) % 720)) % 720
  const hh = Math.floor(total / 60)
  return { h: hh === 0 ? 12 : hh, m: total % 60 }
}
export function genClock(rng: Rng, mirror: boolean, step = 5): ClockTask {
  const h = rng.int(1, 12)
  const m = rng.int(0, 60 / step - 1) * step
  const shown = mirror ? mirrorTime(h, m) : { h, m }
  const answer = fmtHM(h, m)
  const cands = new Set<string>([answer])
  const alt = [mirror ? fmtHM(shown.h, shown.m) : fmtHM(((h + 5) % 12) + 1, m), fmtHM(h % 12 + 1, m), fmtHM(h, (m + 30) % 60), fmtHM(((h + 10) % 12) + 1, (60 - m) % 60), fmtHM(Math.round(m / 5) || 12, (h % 12) * 5)]
  for (const a of rng.shuffle(alt)) if (cands.size < 4) cands.add(a)
  while (cands.size < 4) cands.add(fmtHM(rng.int(1, 12), rng.int(0, 11) * 5))
  return { h, m, mirror, shown, answer, options: rng.shuffle([...cands]) }
}

/* ───────── Кубы ───────── */
/** Грани: 0=U 1=D 2=F 3=B 4=L 5=R. Символы на гранях симметричны при повороте на 90°, поэтому значим только состав и хиральность угла. */
export type Orient = [number, number, number, number, number, number] // какой исходной грани соответствует U,D,F,B,L,R
const ID: Orient = [0, 1, 2, 3, 4, 5]
const rotX = (o: Orient): Orient => [o[2], o[3], o[1], o[0], o[4], o[5]] // наклон вперёд: F->U
const rotY = (o: Orient): Orient => [o[0], o[1], o[5], o[4], o[2], o[3]] // поворот вокруг вертикали: R->F
export function allOrientations(): Orient[] {
  const seen = new Map<string, Orient>()
  const q: Orient[] = [ID]
  while (q.length) {
    const o = q.pop()!
    const k = o.join()
    if (seen.has(k)) continue
    seen.set(k, o)
    q.push(rotX(o), rotY(o))
  }
  return [...seen.values()]
}
const ORIENTS = allOrientations()
/** Вид угла: [верх, левая (фронт), правая] — исходные номера граней */
export type View = [number, number, number]
export const validViews = (): View[] => ORIENTS.map((o) => [o[0], o[2], o[5]] as View)
export const viewKey = (v: View) => v.join('-')
export const isValidView = (v: View) => validViews().some((w) => viewKey(w) === viewKey(v))
export interface CubeTask { symbols: number[]; options: View[]; answer: string }
/** Развёртка «крест»: верх над фронтом, ряд L F R B, низ под фронтом. symbols[face] — номер символа. */
export function genCube(rng: Rng, nSymbols = 8): CubeTask {
  const symbols = rng.sample(Array.from({ length: nSymbols }, (_, i) => i), 6)
  const valid = validViews()
  const correct = rng.pick(valid)
  const wrong: View[] = []
  const add = (v: View) => {
    if (new Set(v).size === 3 && !isValidView(v) && !wrong.some((w) => viewKey(w) === viewKey(v))) wrong.push(v)
  }
  add([correct[0], correct[2], correct[1]]) // зеркальный угол
  const opp = (f: number) => f ^ 1
  for (let guard = 0; wrong.length < 3 && guard < 200; guard++) {
    const base = rng.pick(valid)
    if (rng.chance(0.5)) add([base[0], base[2], base[1]])
    else add([base[0], opp(base[0]), base[2]]) // противоположные грани не видны одновременно
  }
  const opts = rng.shuffle([correct, ...wrong.slice(0, 3)])
  return { symbols, options: opts, answer: viewKey(correct) }
}

/* ───────── Флаги (мысленное вращение) ───────── */
export interface FlagTask { angleA: number; angleB: number; mirrored: boolean; variant: number; answer: 'same' | 'mirror' }
export function genFlag(rng: Rng): FlagTask {
  const mirrored = rng.chance(0.5)
  return { angleA: rng.int(0, 7) * 45, angleB: rng.int(0, 7) * 45, mirrored, variant: rng.int(0, 3), answer: mirrored ? 'mirror' : 'same' }
}

/* ───────── Совмещение фигур и вырезов (полимино) ───────── */
export type Cell = [number, number]
export const normCells = (cs: Cell[]): Cell[] => {
  const mx = Math.min(...cs.map((c) => c[0])), my = Math.min(...cs.map((c) => c[1]))
  return cs.map(([x, y]) => [x - mx, y - my] as Cell).sort((a, b) => a[1] - b[1] || a[0] - b[0])
}
export const shapeKey = (cs: Cell[]) => normCells(cs).map((c) => c.join(',')).join(';')
export const rot90 = (cs: Cell[]): Cell[] => cs.map(([x, y]) => [-y, x] as Cell)
export const mirror = (cs: Cell[]): Cell[] => cs.map(([x, y]) => [-x, y] as Cell)
export function rotations(cs: Cell[]): Cell[][] {
  const r: Cell[][] = [cs]
  for (let i = 0; i < 3; i++) r.push(rot90(r[r.length - 1]))
  return r.map(normCells)
}
/** Совпадают ли фигуры с точностью до поворота (без переворота) */
export const sameUpToRotation = (a: Cell[], b: Cell[]) => rotations(a).some((r) => shapeKey(r) === shapeKey(b))
export function randomPolyomino(rng: Rng, n: number): Cell[] {
  const cells: Cell[] = [[0, 0]]
  const has = (x: number, y: number) => cells.some((c) => c[0] === x && c[1] === y)
  while (cells.length < n) {
    const [x, y] = rng.pick(cells)
    const [dx, dy] = rng.pick([[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
    if (!has(x + dx, y + dy)) cells.push([x + dx, y + dy])
  }
  return normCells(cells)
}
export interface CutoutTask { hole: Cell[]; options: Cell[][]; answer: string }
export function genCutout(rng: Rng, n = 6): CutoutTask {
  let hole: Cell[]
  do hole = randomPolyomino(rng, n)
  while (sameUpToRotation(hole, normCells(mirror(hole)))) // нужна хиральная фигура
  const correct = rng.pick(rotations(hole))
  const opts: Cell[][] = [correct, rng.pick(rotations(normCells(mirror(hole))))]
  for (let guard = 0; opts.length < 4 && guard < 500; guard++) {
    const c = randomPolyomino(rng, n)
    if (!opts.some((o) => sameUpToRotation(o, c))) opts.push(rng.pick(rotations(c)))
  }
  const shuffled = rng.shuffle(opts)
  return { hole, options: shuffled, answer: String(shuffled.indexOf(correct)) }
}

/* ───────── Установление направлений ───────── */
export interface DirectionTask { ax: number; ay: number; bx: number; by: number; askDir: number; trueDir: number; answer: 'yes' | 'no' }
/** Б относительно А на карте (север вверху). Вопрос: «Б находится к <направление> от А?» */
export function genDirection(rng: Rng): DirectionTask {
  const trueDir = rng.int(0, 7)
  const ang = (trueDir * 45 * Math.PI) / 180
  const ax = rng.int(30, 70), ay = rng.int(30, 70)
  const dist = rng.int(18, 26)
  const bx = Math.round(ax + Math.sin(ang) * dist), by = Math.round(ay - Math.cos(ang) * dist)
  const yes = rng.chance(0.5)
  const askDir = yes ? trueDir : (trueDir + rng.pick([1, 2, 3, 4, 5, 6, 7])) % 8
  return { ax, ay, bx, by, askDir, trueDir, answer: yes ? 'yes' : 'no' }
}
export const DIR_WORDS = ['север', 'северо-восток', 'восток', 'юго-восток', 'юг', 'юго-запад', 'запад', 'северо-запад']
