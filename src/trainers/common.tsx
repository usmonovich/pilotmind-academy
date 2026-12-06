import { useMemo } from 'react'
import { createRng, type Rng } from '../lib/rng'
import type { Config, Mode, Rating } from './types'

export const RANK: Record<Rating, number> = { weak: 0, norm: 1, excellent: 2 }
export const worst = (...r: Rating[]): Rating => r.reduce((a, b) => (RANK[a] <= RANK[b] ? a : b))

export function useGen<T>(seed: number, make: (rng: Rng) => T, deps: unknown[] = []): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => make(createRng(seed)), [seed, ...deps])
}
export const num = (c: Config, k: string, d: number) => (typeof c[k] === 'number' ? (c[k] as number) : Number(c[k] ?? d) || d)
export const str = (c: Config, k: string, d: string) => (typeof c[k] === 'string' ? (c[k] as string) : d)
export const bool = (c: Config, k: string, d = false) => (typeof c[k] === 'boolean' ? (c[k] as boolean) : d)
export const limit = (mode: Mode, sec: number) => (mode === 'familiar' ? null : sec)
export const ms2s = (ms: number) => Math.round(ms / 100) / 10
export const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)
export const median = (a: number[]) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
export const sd = (a: number[]) => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))) }
export const timeSetting = (def: number, max = 1200) => ({ key: 'time', label: { ru: 'Лимит времени, с', uz: 'Vaqt chegarasi, s', en: 'Time limit, s' }, type: 'number' as const, min: 30, max, step: 30, default: def })
export const countSetting = (def: number, min = 5, max = 100) => ({ key: 'count', label: { ru: 'Количество заданий', uz: 'Topshiriqlar soni', en: 'Number of tasks' }, type: 'number' as const, min, max, step: 1, default: def })
/** Перевод времени в тренировочный балл: граница «отлично» → 100, граница «нормы» → 75, далее линейно к нулю. */
export function scoreByTime(t: number, excellent: number, norm: number) {
  if (t <= excellent) return 100
  return Math.max(0, Math.round(100 - (25 * (t - excellent)) / (norm - excellent)))
}
