/* ═════ ValidationEngine: проверка банка, совместимости сессии и полноты ответов ═════
 * Проверки технические. Психологическая достоверность (шкалы L/F/K и т.п.) вычисляется только авторизованным ScoringProvider. */
import { bankHash, type QuestionBank } from './bank'
import type { Session } from './engine'

export type IssueLevel = 'error' | 'warning' | 'info'
export interface Issue { level: IssueLevel; code: string; message: string; numbers?: number[] }

export function validateBank(b: QuestionBank): Issue[] {
  const out: Issue[] = []
  const nums = b.items.map((i) => i.n)
  if (!b.items.length) out.push({ level: 'error', code: 'empty', message: 'В банке нет вопросов' })
  const seen = new Map<number, number>()
  nums.forEach((n) => seen.set(n, (seen.get(n) ?? 0) + 1))
  const dupN = [...seen].filter(([, c]) => c > 1).map(([n]) => n)
  if (dupN.length) out.push({ level: 'error', code: 'dup-number', message: 'Повторяющиеся номера вопросов', numbers: dupN })
  const texts = new Map<string, number[]>()
  b.items.forEach((i) => { const k = i.text.trim().toLowerCase(); texts.set(k, [...(texts.get(k) ?? []), i.n]) })
  const dupT = [...texts.values()].filter((v) => v.length > 1).flat()
  if (dupT.length) out.push({ level: 'warning', code: 'dup-text', message: 'Одинаковый текст у разных номеров', numbers: dupT })
  const empty = b.items.filter((i) => !i.text.trim()).map((i) => i.n)
  if (empty.length) out.push({ level: 'error', code: 'empty-text', message: 'Пустой текст вопроса', numbers: empty })
  const bad = nums.filter((n) => !Number.isInteger(n) || n < 1)
  if (bad.length) out.push({ level: 'error', code: 'bad-number', message: 'Номер должен быть целым числом от 1', numbers: bad })
  const sorted = nums.every((n, i) => i === 0 || n > nums[i - 1])
  if (!sorted) out.push({ level: 'error', code: 'order', message: 'Нарушен порядок номеров: вопросы должны идти по возрастанию, как в оригинале' })
  const max = Math.max(b.expectedCount ?? 0, ...nums.filter((n) => Number.isInteger(n)))
  const present = new Set(nums), declared = new Set(b.missing ?? [])
  const gaps: number[] = []
  for (let n = 1; n <= max; n++) if (!present.has(n) && !declared.has(n)) gaps.push(n)
  if (gaps.length) out.push({ level: 'error', code: 'gap', message: 'Пропущенные номера, не отмеченные как отсутствующие в источнике', numbers: gaps })
  if (declared.size) out.push({ level: 'warning', code: 'missing-declared', message: 'Номера, отсутствующие в исходном материале', numbers: [...declared].sort((a, c) => a - c) })
  if (b.illegible?.length) out.push({ level: 'warning', code: 'illegible', message: 'Номера с нечитаемым текстом в источнике', numbers: b.illegible })
  if (b.license.status === 'unverified') out.push({ level: 'warning', code: 'license', message: 'Права на использование банка не подтверждены' })
  return out
}
export const hasErrors = (issues: Issue[]) => issues.some((i) => i.level === 'error')

/** Совместимость сохранённых ответов с банком: другой текст или нумерация — ответы нельзя переносить молча. */
export function checkCompatibility(b: QuestionBank, s: Session): Issue[] {
  const out: Issue[] = []
  if (s.bankId !== b.id) out.push({ level: 'error', code: 'other-bank', message: 'Ответы относятся к другому опроснику' })
  else if (s.bankHash !== bankHash(b)) out.push({ level: 'error', code: 'hash', message: 'Банк изменился после начала прохождения: ответы сохранены, но не сопоставляются автоматически.' })
  const known = new Set(b.items.map((i) => i.n))
  const stray = Object.keys(s.answers).map(Number).filter((n) => !known.has(n))
  if (stray.length) out.push({ level: 'error', code: 'stray', message: 'Есть ответы на номера, которых нет в банке', numbers: stray })
  return out
}

/** Технические признаки качества прохождения (не психологические шкалы). */
export function sessionQuality(b: QuestionBank, s: Session): Issue[] {
  const out: Issue[] = []
  const unanswered = b.items.filter((i) => !s.answers[i.n]).map((i) => i.n)
  if (unanswered.length) out.push({ level: 'warning', code: 'unanswered', message: 'Вопросы без ответа', numbers: unanswered })
  const fast = Object.entries(s.timesMs).filter(([, ms]) => ms > 0 && ms < 700).map(([n]) => Number(n))
  if (fast.length > b.items.length * 0.2) out.push({ level: 'info', code: 'too-fast', message: 'Много ответов быстрее 0,7 с — возможно, утверждения не дочитывались', numbers: fast.sort((a, c) => a - c) })
  const vals = b.items.map((i) => s.answers[i.n]).filter(Boolean)
  if (vals.length >= 10 && new Set(vals).size === 1) out.push({ level: 'info', code: 'uniform', message: 'Все ответы одинаковые' })
  return out
}
