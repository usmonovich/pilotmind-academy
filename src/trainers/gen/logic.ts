import type { Rng } from '../../lib/rng'
import { CATEGORIES, NOUNS } from '../../content/words'

/* ───────── Установление закономерностей ───────── */
/** Сигнатура структуры повторов: «окно» → 0-1-2-0 */
export const signature = (s: string) => {
  const m = new Map<string, number>()
  return [...s].map((ch) => { if (!m.has(ch)) m.set(ch, m.size); return m.get(ch)! }).join('-')
}
export const PATTERN_SYMBOLS = ['=', '!', 'X', '$', '?', '#', '§', ':', '+', '0', '-', '%', '&', '*', '<', '>']
export interface PatternRow { code: string; words: string[]; matches: boolean[] }
export function genPatternRow(rng: Rng, words: string[] = NOUNS): PatternRow {
  for (;;) {
    const len = rng.int(4, 7)
    const pool = words.filter((w) => w.length === len)
    if (pool.length < 8) continue
    const sig = signature(rng.pick(pool))
    const yes = rng.shuffle(pool.filter((w) => signature(w) === sig))
    const no = rng.shuffle(pool.filter((w) => signature(w) !== sig))
    const k = Math.min(yes.length, rng.int(0, 3))
    if (no.length < 5 - k) continue
    const picked = rng.shuffle([...yes.slice(0, k), ...no.slice(0, 5 - k)])
    const syms = rng.sample(PATTERN_SYMBOLS, 16)
    const code = sig.split('-').map((i) => syms[Number(i)]).join('')
    return { code, words: picked, matches: picked.map((w) => signature(w) === sig) }
  }
}
/** Коэффициент успешности по Руководству 57-р: А = (Д − П) / (Д + О) × S */
export function patternCoefficient(d: number, p: number, o: number, s: number) {
  return d + o > 0 ? Math.round(((d - p) / (d + o)) * s * 100) / 100 : 0
}

/* ───────── Количественные отношения ───────── */
const THEMES = [
  { more: 'старше', less: 'младше', same: 'ровесник', unit: 'год', measure: 'возраст' },
  { more: 'выше', less: 'ниже', same: 'одного роста с', unit: 'см', measure: 'рост' },
  { more: 'тяжелее', less: 'легче', same: 'весит столько же, сколько', unit: 'кг', measure: 'вес' },
  { more: 'быстрее', less: 'медленнее', same: 'так же быстр, как', unit: 'км/ч', measure: 'скорость' },
]
const NAMES = ['Антон', 'Борис', 'Вера', 'Глеб', 'Дина', 'Егор', 'Жанна', 'Зоя', 'Илья', 'Кира', 'Лев', 'Мила', 'Нина', 'Олег', 'Павел', 'Рита', 'Семён', 'Тимур', 'Ульяна', 'Фёдор']
export type Rel = '>' | '<' | '=' | '?'
export interface QuantTask { text: string[]; question: string; a: string; c: string; answer: Rel }
/** Композиция отношений A?B и B?C. '?' — однозначно определить нельзя. */
export function composeRel(r1: Rel, r2: Rel): Rel {
  if (r1 === '=') return r2
  if (r2 === '=') return r1
  if (r1 === r2) return r1
  return '?'
}
export function genQuant(rng: Rng, numeric: boolean): QuantTask {
  const th = rng.pick(THEMES)
  const [a, b, c] = rng.sample(NAMES, 3)
  const phrase = (x: string, rel: Rel, y: string, by?: number) => {
    if (rel === '=') return `${x} ${th.same} ${y}.`
    const w = rel === '>' ? th.more : th.less
    return by ? `${x} на ${by} ${th.unit} ${w}, чем ${y}.` : `${x} ${w}, чем ${y}.`
  }
  // формулировка «y ... x» с обратным отношением
  const flip = (r: Rel): Rel => (r === '>' ? '<' : r === '<' ? '>' : r)
  if (numeric) {
    const d1 = rng.pick([-1, 1]) * rng.int(1, 9)
    const d2 = rng.chance(0.25) ? -d1 : rng.pick([-1, 1]) * rng.int(1, 9) // A-B = d1, B-C = d2
    const total = d1 + d2
    const answer: Rel = total > 0 ? '>' : total < 0 ? '<' : '='
    const s1 = rng.chance(0.5) ? phrase(a, d1 > 0 ? '>' : '<', b, Math.abs(d1)) : phrase(b, d1 > 0 ? '<' : '>', a, Math.abs(d1))
    const s2 = rng.chance(0.5) ? phrase(b, d2 > 0 ? '>' : '<', c, Math.abs(d2)) : phrase(c, d2 > 0 ? '<' : '>', b, Math.abs(d2))
    return { text: [s1, s2], question: `Сравните: ${th.measure} — ${a} и ${c}`, a, c, answer }
  }
  const r1 = rng.pick<Rel>(['>', '<', '=', '>', '<'])
  const r2 = rng.pick<Rel>(['>', '<', '=', '>', '<'])
  const s1 = rng.chance(0.5) ? phrase(a, r1, b) : phrase(b, flip(r1), a)
  const s2 = rng.chance(0.5) ? phrase(b, r2, c) : phrase(c, flip(r2), b)
  return { text: [s1, s2], question: `Сравните: ${th.measure} — ${a} и ${c}`, a, c, answer: composeRel(r1, r2) }
}

/* ───────── Числовые ряды ───────── */
export interface SeriesTask { shown: number[]; answer: number; rule: string }
export function genSeries(rng: Rng, level: number): SeriesTask {
  const kinds = level <= 1 ? ['arith', 'geom', 'alt'] : level === 2 ? ['arith', 'geom', 'alt', 'diff2', 'squares', 'interleave'] : ['diff2', 'squares', 'interleave', 'fib', 'mulAdd', 'alt']
  const kind = rng.pick(kinds)
  const L = 6
  let s: number[] = []
  let rule = ''
  switch (kind) {
    case 'arith': { const a = rng.int(1, 30), d = rng.pick([-7, -5, -3, 2, 3, 4, 6, 7, 9, 11]); s = Array.from({ length: L + 1 }, (_, i) => a + i * d); rule = `+${d}`; break }
    case 'geom': { const a = rng.int(1, 5), q = rng.pick([2, 3]); s = Array.from({ length: L + 1 }, (_, i) => a * q ** i); rule = `×${q}`; break }
    case 'alt': { const a = rng.int(5, 20), p = rng.int(2, 9), m = rng.int(1, 6); s = [a]; for (let i = 1; i <= L; i++) s.push(s[i - 1] + (i % 2 ? p : -m)); rule = `+${p}, −${m}`; break }
    case 'diff2': { const a = rng.int(1, 10), d = rng.int(1, 4), dd = rng.int(1, 3); s = [a]; for (let i = 1; i <= L; i++) s.push(s[i - 1] + d + dd * (i - 1)); rule = 'разности растут'; break }
    case 'squares': { const o = rng.int(1, 5), c = rng.int(-3, 3); s = Array.from({ length: L + 1 }, (_, i) => (i + o) ** 2 + c); rule = 'квадраты'; break }
    case 'interleave': { const a = rng.int(1, 10), b = rng.int(20, 40), d1 = rng.int(2, 5), d2 = rng.int(1, 4); s = Array.from({ length: L + 1 }, (_, i) => (i % 2 ? b - d2 * ((i - 1) / 2) : a + d1 * (i / 2))); rule = 'два чередующихся ряда'; break }
    case 'fib': { const a = rng.int(1, 4), b = rng.int(2, 6); s = [a, b]; while (s.length < L + 1) s.push(s[s.length - 1] + s[s.length - 2]); rule = 'сумма двух предыдущих'; break }
    default: { const a = rng.int(1, 5), m = 2, c = rng.int(-2, 3); s = [a]; for (let i = 1; i <= L; i++) s.push(s[i - 1] * m + c); rule = `×2 ${c >= 0 ? '+' : '−'}${Math.abs(c)}`; break }
  }
  return { shown: s.slice(0, L), answer: s[L], rule }
}

/* ───────── Лишнее слово ───────── */
export interface OddTask { words: string[]; answer: string; category: string; oddCategory: string }
export function genOdd(rng: Rng): OddTask {
  const [A, B] = rng.sample(CATEGORIES, 2)
  const odd = rng.pick(B.words)
  const words = rng.shuffle([...rng.sample(A.words, 4), odd])
  return { words, answer: odd, category: A.name, oddCategory: B.name }
}

/* ───────── Абстрактные матрицы (собственные задания в стиле прогрессивных матриц) ───────── */
export interface Fig { shape: number; count: number; fill: number }
export interface MatrixTask { cells: Fig[]; options: Fig[]; answer: string; rules: string[] }
export const figKey = (f: Fig) => `${f.shape}.${f.count}.${f.fill}`
type RuleKind = 'const' | 'row-prog' | 'perm'
export function genMatrix(rng: Rng, level = 2): MatrixTask {
  const attrs = ['shape', 'count', 'fill'] as const
  const vals = { shape: [0, 1, 2, 3, 4], count: [1, 2, 3], fill: [0, 1, 2] }
  const ruleOf: Record<string, RuleKind> = {}
  const pickRule = (): RuleKind => rng.pick<RuleKind>(level <= 1 ? ['const', 'row-prog'] : ['const', 'row-prog', 'perm', 'perm'])
  for (const a of attrs) ruleOf[a] = pickRule()
  if (Object.values(ruleOf).every((r) => r === 'const')) ruleOf.count = 'row-prog'
  const grid: Fig[] = []
  const table: Record<string, number[][]> = {}
  for (const a of attrs) {
    const v = vals[a]
    const three = rng.sample(v, 3)
    const t: number[][] = []
    for (let r = 0; r < 3; r++) {
      if (ruleOf[a] === 'const') t.push([three[r], three[r], three[r]]) // постоянно в строке, меняется между строками
      else if (ruleOf[a] === 'row-prog') t.push(a === 'count' ? [1, 2, 3] : [three[0], three[1], three[2]]) // одинаковая прогрессия слева направо
      else t.push([0, 1, 2].map((c) => three[(c + r) % 3])) // каждая строка — перестановка трёх значений
    }
    table[a] = t
  }
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) grid.push({ shape: table.shape[r][c], count: table.count[r][c], fill: table.fill[r][c] })
  const ans = grid[8]
  const opts = new Map<string, Fig>([[figKey(ans), ans]])
  for (let guard = 0; opts.size < 6 && guard < 200; guard++) {
    const f = { ...ans }
    const a = rng.pick(attrs)
    const cand = vals[a].filter((x) => x !== ans[a])
    f[a] = rng.pick(cand)
    if (rng.chance(0.3)) { const b = rng.pick(attrs.filter((x) => x !== a)); f[b] = rng.pick(vals[b]) }
    opts.set(figKey(f), f)
  }
  const options = rng.shuffle([...opts.values()])
  return { cells: grid.slice(0, 8), options, answer: figKey(ans), rules: attrs.map((a) => `${a}:${ruleOf[a]}`) }
}

/* ───────── Устный счёт ───────── */
export interface ArithTask { text: string; answer: number }
export function genArith(rng: Rng, level: number): ArithTask {
  const op = rng.pick(level <= 1 ? ['+', '-'] : ['+', '-', '×', '÷'])
  const big = level >= 3 ? 99 : level === 2 ? 50 : 20
  switch (op) {
    case '+': { const a = rng.int(2, big), b = rng.int(2, big); return { text: `${a} + ${b}`, answer: a + b } }
    case '-': { const a = rng.int(5, big), b = rng.int(1, a); return { text: `${a} − ${b}`, answer: a - b } }
    case '×': { const a = rng.int(2, level >= 3 ? 19 : 9), b = rng.int(2, 9); return { text: `${a} × ${b}`, answer: a * b } }
    default: { const b = rng.int(2, 9), q = rng.int(2, level >= 3 ? 19 : 9); return { text: `${b * q} ÷ ${b}`, answer: q } }
  }
}
/** Проверка равенства для многозадачности: «верно/неверно» */
export function genEquation(rng: Rng) {
  const t = genArith(rng, 2)
  const ok = rng.chance(0.5)
  const shown = ok ? t.answer : t.answer + rng.pick([-3, -2, -1, 1, 2, 3, 10])
  return { text: `${t.text} = ${shown}`, answer: ok ? 'yes' : 'no' }
}

/* ───────── Шифровка ───────── */
export const CODE_SYMBOLS = ['⊥', '∩', '⊂', '△', '◇', '∞', '⊕', 'Ω', '≡', '⌐', '∴', 'Ψ', '♮', '⋈', '⊗', '∠']
export function genCodeKey(rng: Rng): string[] {
  return rng.sample(CODE_SYMBOLS, 9) // key[d-1] — символ цифры d
}
