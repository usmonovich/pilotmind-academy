import type { RunResult } from '../trainers/types'
import type { ProfileStep } from '../content/profiles'
import type { Rng } from './rng'

export interface ExamRecord { id: string; title: string; at: number; resultIds: string[]; avg: number; target: number; passed: boolean }

/** Итог комплекса: среднее по баллам методик (опросники не учитываются). */
export function examSummary(results: RunResult[], target: number, unscored: Set<string> = new Set()) {
  const rs = results.filter((r) => !unscored.has(r.trainerId))
  const avg = rs.length ? Math.round(rs.reduce((s, r) => s + r.score, 0) / rs.length) : 0
  return { avg, passed: avg >= target, below: rs.filter((r) => r.score < target).map((r) => r.trainerId) }
}
export function randomSteps(rng: Rng, pool: { id: string; category: string }[], categories: string[], perCategory: number): ProfileStep[] {
  return categories.flatMap((c) => rng.sample(pool.filter((p) => p.category === c), perCategory).map((p) => ({ trainerId: p.id })))
}
export function loadExams(): ExamRecord[] {
  try { return JSON.parse(localStorage.getItem('pm.exams') ?? '[]') } catch { return [] }
}
export function saveExam(e: ExamRecord) {
  localStorage.setItem('pm.exams', JSON.stringify([...loadExams(), e].slice(-100)))
}
