/* ═════ QuestionnaireEngine: состояние прохождения и навигация (чистые функции) ═════ */
import { bankHash, type AnswerValue, type QuestionBank } from './bank'

export interface Session {
  bankId: string
  bankVersion: string
  bankHash: string
  /** номер вопроса → ответ */
  answers: Record<number, AnswerValue>
  /** номер вопроса → время до ответа, мс (последнее) */
  timesMs: Record<number, number>
  /** индекс текущего вопроса в bank.items */
  index: number
  startedAt: number
  updatedAt: number
  completedAt?: number
}

export function newSession(b: QuestionBank, now = Date.now()): Session {
  return { bankId: b.id, bankVersion: b.version, bankHash: bankHash(b), answers: {}, timesMs: {}, index: 0, startedAt: now, updatedAt: now }
}
const clampIdx = (b: QuestionBank, i: number) => Math.max(0, Math.min(b.items.length - 1, i))
export const goTo = (b: QuestionBank, s: Session, index: number, now = Date.now()): Session => ({ ...s, index: clampIdx(b, index), updatedAt: now })
export const goToNumber = (b: QuestionBank, s: Session, n: number, now = Date.now()): Session => {
  const i = b.items.findIndex((it) => it.n === n)
  return i < 0 ? s : goTo(b, s, i, now)
}
export const next = (b: QuestionBank, s: Session) => goTo(b, s, s.index + 1)
export const prev = (b: QuestionBank, s: Session) => goTo(b, s, s.index - 1)

/** Ответ на текущий вопрос; по умолчанию — переход к следующему вопросу без ответа (или к следующему по порядку). */
export function answer(b: QuestionBank, s: Session, value: AnswerValue, elapsedMs: number, now = Date.now(), advance = true): Session {
  const n = b.items[s.index].n
  const answers = { ...s.answers, [n]: value }
  const timesMs = { ...s.timesMs, [n]: Math.round(elapsedMs) }
  let index = s.index
  if (advance) {
    // следующий без ответа после текущего; если таких нет — первый пропущенный раньше; иначе просто следующий
    const after = b.items.findIndex((it, i) => i > s.index && !answers[it.n])
    const before = b.items.findIndex((it) => !answers[it.n])
    index = after >= 0 ? after : before >= 0 ? before : Math.min(s.index + 1, b.items.length - 1)
  }
  return { ...s, answers, timesMs, index, updatedAt: now }
}
export function clearAnswer(b: QuestionBank, s: Session, now = Date.now()): Session {
  const n = b.items[s.index].n
  const answers = { ...s.answers }; delete answers[n]
  return { ...s, answers, completedAt: undefined, updatedAt: now }
}
/** Переход к пропущенному: сначала к вопросам без ответа, оставшимся позади (по порядку), затем — вперёд по кругу. */
export function goToSkipped(b: QuestionBank, s: Session): Session {
  const i = b.items.findIndex((it, k) => k < s.index && !s.answers[it.n])
  return i >= 0 ? goTo(b, s, i) : nextUnanswered(b, s)
}
export function nextUnanswered(b: QuestionBank, s: Session): Session {
  const order = [...b.items.keys()].map((k) => (s.index + 1 + k) % b.items.length)
  const i = order.find((k) => !s.answers[b.items[k].n])
  return i == null ? s : goTo(b, s, i)
}
export const isComplete = (b: QuestionBank, s: Session) => b.items.every((it) => !!s.answers[it.n])
export const complete = (b: QuestionBank, s: Session, now = Date.now()): Session => (isComplete(b, s) ? { ...s, completedAt: now, updatedAt: now } : s)
