import type { ComponentType, ReactNode } from 'react'
import type { L10n } from '../lib/i18n'

export type Category = 'attention' | 'memory' | 'spatial' | 'logic' | 'reaction' | 'math' | 'coordination' | 'personality'
export type Rating = 'excellent' | 'norm' | 'weak'
export type Mode = 'timed' | 'familiar' | 'exam'

export interface SettingDef {
  key: string
  label: L10n
  type: 'number' | 'select' | 'boolean'
  min?: number
  max?: number
  step?: number
  options?: { value: string; label: L10n }[]
  default: number | string | boolean
}
export type Config = Record<string, number | string | boolean>

export interface DetailRow {
  label: string
  given?: string
  expected?: string
  ok?: boolean
  ms?: number
  note?: string
}

/** Итог прохождения, который возвращает сам тренажёр. Все цифры — реальные измерения. */
export interface Outcome {
  durationMs: number
  total: number
  correct: number
  wrong: number
  missed: number
  /** 0..1 */
  accuracy: number
  /** 0..100 — тренировочный балл (для ориентира комплекса) */
  score: number
  metrics: Record<string, number>
  details?: DetailRow[]
  /** Текстовая интерпретация, если методика её предусматривает */
  summary?: string
  rating?: Rating
}

export interface RunResult extends Outcome {
  id: string
  trainerId: string
  seed: number
  mode: Mode
  config: Config
  startedAt: number
  rating: Rating
  examId?: string
}

export interface TrainerRunProps {
  config: Config
  seed: number
  mode: Mode
  onFinish: (o: Outcome) => void
}

/** Откуда взяты критерии оценки — показывается пользователю рядом с нормативами. */
export type CriteriaSource = 'aviaknow-public' | 'aviaknow-screens' | 'order-57r' | 'standard-method' | 'platform'

export interface TrainerDef {
  id: string
  category: Category
  title: L10n
  short: L10n
  instructions: L10n[]
  criteria: L10n[]
  criteriaSource: CriteriaSource
  settings: SettingDef[]
  /** ключ настройки, задающей лимит времени (сек); в режиме ознакомления не применяется */
  timeKey?: string
  Run: ComponentType<TrainerRunProps>
  rate: (o: Outcome, c: Config) => Rating
  keywords?: string
  needsKeyboard?: boolean
  /** не участвует в среднем балле и рекомендациях (опросники) */
  unscored?: boolean
  needsAudio?: boolean
  metricLabels?: Record<string, L10n>
  demo?: () => ReactNode
}

export const categoryNames: Record<Category, L10n> = {
  attention: { ru: 'Внимание', uz: 'Diqqat', en: 'Attention' },
  memory: { ru: 'Память', uz: 'Xotira', en: 'Memory' },
  spatial: { ru: 'Пространство', uz: 'Fazoviy tafakkur', en: 'Spatial' },
  logic: { ru: 'Мышление', uz: 'Tafakkur', en: 'Reasoning' },
  reaction: { ru: 'Реакция', uz: 'Reaksiya', en: 'Reaction' },
  math: { ru: 'Счёт', uz: 'Hisob', en: 'Arithmetic' },
  coordination: { ru: 'Координация и многозадачность', uz: 'Koordinatsiya', en: 'Coordination & multitasking' },
  personality: { ru: 'Опросники', uz: "So'rovnomalar", en: 'Questionnaires' },
}

export const sourceNames: Record<CriteriaSource, L10n> = {
  'aviaknow-public': { ru: 'Нормативы из открытого описания тренажёра Aviaknow', en: 'Thresholds from the public Aviaknow trainer description' },
  'aviaknow-screens': { ru: 'Нормативы с экрана тренажёра Aviaknow (по скриншотам пользователя)', en: 'Thresholds from Aviaknow trainer screen (user screenshots)' },
  'order-57r': { ru: 'Параметры методики по Руководству (распоряжение Минтранса № 57-р)', en: 'Parameters from Order 57-r guideline' },
  'standard-method': { ru: 'Общепринятая формула методики из открытой литературы', en: 'Standard formula from open literature' },
  platform: { ru: 'Ориентир платформы PilotMind (не официальный норматив, настраивается)', en: 'PilotMind training target (not an official norm)' },
}

export function rateByScore(score: number, excellent = 90, norm = 75): Rating {
  return score >= excellent ? 'excellent' : score >= norm ? 'norm' : 'weak'
}
