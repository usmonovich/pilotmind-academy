/* ═════ Комплексная тренировка 30 / 60 / 90 минут: план из тренажёров 20 способностей ═════ */
import { ABILITIES, levelConfig, type Ability, type Level } from '../content/abilities'
import type { Config } from '../trainers/types'
import type { Rng } from './rng'

export type WorkoutMinutes = 30 | 60 | 90
export type WorkoutLevel = '1' | '2' | '3' | 'progressive'
export interface WorkoutStep { abilityId: string; trainerId: string; level: Level; config: Config; estSec: number }
export interface WorkoutState { id: string; minutes: WorkoutMinutes; levelMode: WorkoutLevel; plan: WorkoutStep[]; k: number; resultIds: string[]; resultSteps: number[]; skipped: number[]; startedAt: number; activeMs: number; finishedAt?: number }

/** На инструкцию и переход между заданиями закладывается время сверх длительности самого задания. */
export const STEP_OVERHEAD_SEC = 30
export const stepSec = (s: Pick<WorkoutStep, 'estSec'>) => s.estSec + STEP_OVERHEAD_SEC
export const planSec = (p: WorkoutStep[]) => p.reduce((a, s) => a + stepSec(s), 0)

/** Уровень шага: фиксированный или «по нарастающей» — первая треть плана уровень 1, вторая — 2, последняя — 3. */
export const levelAt = (mode: WorkoutLevel, frac: number): Level => (mode === 'progressive' ? (frac < 1 / 3 ? 1 : frac < 2 / 3 ? 2 : 3) : (Number(mode) as Level))

/**
 * План заполняет бюджет времени (не превышая его): способности идут кругами в случайном порядке,
 * чтобы направления чередовались равномерно (за 90 минут — все 20 на любом уровне, за 60 — все 20 на уровнях 1–2 и «по нарастающей»), и одна способность не повторяется подряд.
 */
export function planWorkout(rng: Rng, minutes: WorkoutMinutes, levelMode: WorkoutLevel, pool: Ability[] = ABILITIES): WorkoutStep[] {
  const budget = minutes * 60
  const plan: WorkoutStep[] = []
  let used = 0
  for (let round = 0; round < 20; round++) {
    let order = rng.shuffle(pool)
    if (plan.length && order[0].id === plan[plan.length - 1].abilityId) order = [...order.slice(1), order[0]]
    let added = 0
    for (const a of order) {
      const level = levelAt(levelMode, used / budget)
      const est = a.estSec[level - 1]
      if (used + est + STEP_OVERHEAD_SEC > budget) continue
      if (plan.length && plan[plan.length - 1].abilityId === a.id) continue
      plan.push({ abilityId: a.id, trainerId: a.trainerId, level, config: levelConfig(a, level), estSec: est })
      used += est + STEP_OVERHEAD_SEC
      added++
    }
    if (!added) break
  }
  return plan
}

const KEY = 'pm.workout'
export const loadWorkout = (): WorkoutState | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') } catch { return null } }
export const saveWorkout = (w: WorkoutState | null) => (w ? localStorage.setItem(KEY, JSON.stringify(w)) : localStorage.removeItem(KEY))
