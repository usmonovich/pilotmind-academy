import type { Category, RunResult } from '../trainers/types'

export interface TrainerSummary {
  trainerId: string
  attempts: number
  best: number
  last: number
  avg: number
  /** изменение среднего балла: последние 3 попытки против первых 3 */
  trend: number
  avgAccuracy: number
  avgDurationMs: number
  lastAt: number
}
const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)

/** Только реальные прохождения: ознакомительные (без таймера) в рекорды и средние не входят. */
export const scored = (rs: RunResult[], unscored: Set<string>) => rs.filter((r) => r.mode !== 'familiar' && !unscored.has(r.trainerId))

export function summarize(results: RunResult[]): TrainerSummary[] {
  const by = new Map<string, RunResult[]>()
  for (const r of results) (by.get(r.trainerId) ?? by.set(r.trainerId, []).get(r.trainerId)!).push(r)
  return [...by.entries()].map(([trainerId, rs]) => {
    rs.sort((a, b) => a.startedAt - b.startedAt)
    const sc = rs.map((r) => r.score)
    const k = Math.min(3, Math.floor(sc.length / 2))
    return {
      trainerId, attempts: rs.length, best: Math.max(...sc), last: sc[sc.length - 1], avg: Math.round(avg(sc)),
      trend: k ? Math.round(avg(sc.slice(-k)) - avg(sc.slice(0, k))) : 0,
      avgAccuracy: avg(rs.map((r) => r.accuracy)), avgDurationMs: avg(rs.map((r) => r.durationMs)), lastAt: rs[rs.length - 1].startedAt,
    }
  })
}

export function categoryScores(results: RunResult[], catOf: (id: string) => Category | undefined) {
  const m = new Map<Category, number[]>()
  for (const r of results) {
    const c = catOf(r.trainerId)
    if (c) (m.get(c) ?? m.set(c, []).get(c)!).push(r.score)
  }
  return [...m.entries()].map(([category, s]) => ({ category, avg: Math.round(avg(s.slice(-10))), n: s.length })).sort((a, b) => a.avg - b.avg)
}

export const dayKey = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
export function activityByDay(results: RunResult[]) {
  const m = new Map<string, number>()
  for (const r of results) m.set(dayKey(r.startedAt), (m.get(dayKey(r.startedAt)) ?? 0) + 1)
  return m
}
export function streak(results: RunResult[], now = Date.now()) {
  const days = activityByDay(results)
  let n = 0
  const d = new Date(now)
  if (!days.has(dayKey(d.getTime()))) d.setDate(d.getDate() - 1)
  while (days.has(dayKey(d.getTime()))) { n++; d.setDate(d.getDate() - 1) }
  return n
}

/** Рекомендации строятся только по реальным данным: слабые и давно не тренированные методики профиля. */
export function recommend(profileIds: string[], sums: TrainerSummary[], target: number, now = Date.now()) {
  const by = new Map(sums.map((s) => [s.trainerId, s]))
  return profileIds.map((id) => {
    const s = by.get(id)
    // tpl + args — шаблон для перевода интерфейса, reason — готовый русский текст
    const mk = (tpl: string, args: (string | number)[], priority: number) => ({ trainerId: id, tpl, args, reason: args.reduce<string>((a, v, i) => a.replace(`{${i}}`, String(v)), tpl), priority })
    if (!s) return mk('ещё не проходили', [], 3)
    if (s.avg < target) return mk('средний балл {0}% ниже ориентира {1}%', [s.avg, target], 2 + (target - s.avg) / 100)
    const days = (now - s.lastAt) / 86400000
    if (days > 4) return mk('не тренировались {0} дн.', [Math.floor(days)], 1)
    return null
  }).filter(Boolean).sort((a, b) => b!.priority - a!.priority) as { trainerId: string; tpl: string; args: (string | number)[]; reason: string; priority: number }[]
}

/** Скорость выполнения, мс на ответ: медиана/среднее время реакции, если тренажёр его измеряет, иначе время ÷ число ответов. */
export function speedOf(r: Pick<RunResult, 'metrics' | 'durationMs' | 'correct' | 'wrong'>): number {
  const m = r.metrics
  const v = m.medianMs ?? m.meanRtMs ?? m.meanMs ?? m.avgMs
  if (typeof v === 'number' && v > 0) return Math.round(v)
  const n = r.correct + r.wrong
  return n ? Math.round(r.durationMs / n) : 0
}
