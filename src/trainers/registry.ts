import { decision, distractor, dualTask, nback, orientation, rotation } from './abilityTrainers'
import { bourdon, dualAttention, kct, landolt, schulte, sorting, stroop, switching, tangle } from './attentionTrainers'
import { maze, multitask, tracking } from './coordTrainers'
import { arithmetic, coding, matrices, oddWord, patterns, quantitative, series } from './logicTrainers'
import { auditoryMemory, dictation, digitMemory, figureMemory, wordMemory } from './memoryTrainers'
import { questionnaire } from './questionnaire'
import { auditoryReaction, choiceReaction, rdo, simpleReaction, timeSense } from './reactionTrainers'
import { clocks, compasses, cubes, cutouts, directions, flags, horizons, scales } from './spatialTrainers'
import type { Config, TrainerDef } from './types'

export const TRAINERS: TrainerDef[] = [
  landolt, bourdon, tangle, kct, schulte, dualAttention, switching, stroop,
  scales, coding, figureMemory, digitMemory, wordMemory, auditoryMemory, dictation,
  compasses, horizons, clocks, cubes, flags, cutouts, directions,
  patterns, quantitative, matrices, series, oddWord, sorting,
  arithmetic,
  rdo, simpleReaction, choiceReaction, auditoryReaction, timeSense,
  maze, tracking, multitask,
  nback, rotation, orientation, decision, distractor, dualTask,
  questionnaire,
]
export const byId = (id: string) => TRAINERS.find((t) => t.id === id)
export function defaultConfig(t: TrainerDef): Config {
  return Object.fromEntries(t.settings.map((s) => [s.key, s.default]))
}
