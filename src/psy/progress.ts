/* ═════ ProgressManager ═════ */
import type { QuestionBank } from './bank'
import type { Session } from './engine'

export interface Progress { total: number; answered: number; pct: number; unanswered: number[]; firstUnanswered: number | null; current: number }
export function progressOf(b: QuestionBank, s: Session): Progress {
  const unanswered = b.items.filter((i) => !s.answers[i.n]).map((i) => i.n)
  const total = b.items.length, answered = total - unanswered.length
  return { total, answered, pct: total ? Math.round((answered / total) * 100) : 0, unanswered, firstUnanswered: unanswered[0] ?? null, current: b.items[s.index]?.n ?? 0 }
}
