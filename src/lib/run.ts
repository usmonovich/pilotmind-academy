import type { Config, Mode, Outcome, RunResult, TrainerDef } from '../trainers/types'
import { saveResult } from './storage'

export const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)

export function buildResult(def: TrainerDef, o: Outcome, p: { seed: number; mode: Mode; config: Config; startedAt: number; examId?: string }): RunResult {
  const base = { ...o, id: newId(), trainerId: def.id, seed: p.seed, mode: p.mode, config: p.config, startedAt: p.startedAt, examId: p.examId, score: Math.max(0, Math.min(100, Math.round(o.score))) }
  return { ...base, rating: o.rating ?? def.rate(base, p.config) }
}
export async function finishRun(def: TrainerDef, o: Outcome, p: Parameters<typeof buildResult>[2]) {
  const r = buildResult(def, o, p)
  await saveResult(r)
  return r
}
