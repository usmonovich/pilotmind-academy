import { beforeEach, describe, expect, it } from 'vitest'
import { activityByDay, categoryScores, recommend, scored, streak, summarize } from './stats'
import { examSummary, randomSteps } from './exam'
import { buildResult } from './run'
import { allResults, clearResults, exportBackup, importBackup, saveResult, validateBackup, savePack, allPacks } from './storage'
import { createRng } from './rng'
import { scoreByTime } from '../trainers/common'
import { TRAINERS, byId, defaultConfig } from '../trainers/registry'
import type { RunResult } from '../trainers/types'
import { checkPack } from '../pages/Materials'
import { PROFILES } from '../content/profiles'

const mk = (p: Partial<RunResult>): RunResult => ({ id: Math.random().toString(36), trainerId: 'compasses', seed: 1, mode: 'timed', config: {}, startedAt: Date.now(), durationMs: 1000, total: 10, correct: 8, wrong: 2, missed: 0, accuracy: 0.8, score: 80, metrics: {}, rating: 'norm', ...p })

describe('Реестр тренажёров', () => {
  it('уникальные id, есть инструкции и критерии, значения по умолчанию в допустимых пределах', () => {
    expect(new Set(TRAINERS.map((t) => t.id)).size).toBe(TRAINERS.length)
    for (const t of TRAINERS) {
      expect(t.instructions.length).toBeGreaterThan(0)
      expect(t.criteria.length).toBeGreaterThan(0)
      expect(t.title.ru.length).toBeGreaterThan(2)
      for (const s of t.settings) {
        if (s.type === 'number') { expect(s.default as number).toBeGreaterThanOrEqual(s.min!); expect(s.default as number).toBeLessThanOrEqual(s.max!) }
        if (s.type === 'select') expect(s.options!.map((o) => o.value)).toContain(s.default)
      }
      if (t.timeKey) expect(t.settings.some((s) => s.key === t.timeKey)).toBe(true)
    }
  })
  it('все профили ссылаются на существующие тренажёры с допустимыми параметрами', () => {
    for (const p of PROFILES) for (const st of p.steps) {
      const d = byId(st.trainerId)
      expect(d, st.trainerId).toBeDefined()
      for (const k of Object.keys(st.config ?? {})) expect(d!.settings.map((s) => s.key)).toContain(k)
    }
  })
})

describe('Оценка результатов', () => {
  it('scoreByTime: граница «отлично» → 100, граница нормы → 75', () => {
    expect(scoreByTime(80, 90, 140)).toBe(100)
    expect(scoreByTime(140, 90, 140)).toBe(75)
    expect(scoreByTime(1000, 90, 140)).toBe(0)
  })
  it('компасы: нормативы точности и скорости', () => {
    const d = byId('compasses')!
    const c = defaultConfig(d)
    const o = (wrong: number, correct: number, S: number) => ({ durationMs: 300000, total: 50, correct, wrong, missed: 50 - correct - wrong, accuracy: 1, score: 0, metrics: { speedS: S } })
    expect(d.rate(o(1, 49, 10), c)).toBe('excellent')
    expect(d.rate(o(4, 46, 10), c)).toBe('norm')
    expect(d.rate(o(1, 49, 8), c)).toBe('norm')
    expect(d.rate(o(6, 44, 10), c)).toBe('weak')
    expect(d.rate(o(0, 35, 12), c)).toBe('weak') // меньше 40 из 50
  })
  it('шкалы: 0–1 ошибка — отлично, 2–3 — норма, ≥4 или <6 решённых — слабо', () => {
    const d = byId('scales')!, c = defaultConfig(d)
    const o = (correct: number, wrong: number) => ({ durationMs: 1, total: 10, correct, wrong, missed: 10 - correct - wrong, accuracy: 1, score: 0, metrics: {} })
    expect(d.rate(o(9, 1), c)).toBe('excellent')
    expect(d.rate(o(7, 3), c)).toBe('norm')
    expect(d.rate(o(6, 4), c)).toBe('weak')
    expect(d.rate(o(5, 0), c)).toBe('weak')
  })
  it('КЧТ: < 90 с — отлично, до 140 — норма', () => {
    const d = byId('kct')!, c = defaultConfig(d)
    const o = (t: number) => ({ durationMs: t * 1000, total: 49, correct: 49, wrong: 0, missed: 0, accuracy: 1, score: 0, metrics: { totalSec: t } })
    expect(d.rate(o(85), c)).toBe('excellent')
    expect(d.rate(o(120), c)).toBe('norm')
    expect(d.rate(o(150), c)).toBe('weak')
  })
  it('лабиринт: 5 касаний = 75 % и норма, 6 — слабо', () => {
    const d = byId('maze')!
    const o = (n: number) => ({ durationMs: 1, total: 1, correct: 1, wrong: n, missed: 0, accuracy: 1, score: 100 - 5 * n, metrics: { touches: n } })
    expect(d.rate(o(1), {})).toBe('excellent')
    expect(d.rate(o(5), {})).toBe('norm')
    expect(d.rate(o(6), {})).toBe('weak')
  })
  it('buildResult ограничивает балл 0..100 и выставляет оценку', () => {
    const d = byId('arithmetic')!
    const r = buildResult(d, { durationMs: 1, total: 10, correct: 10, wrong: 0, missed: 0, accuracy: 1, score: 140, metrics: {} }, { seed: 1, mode: 'timed', config: {}, startedAt: 0 })
    expect(r.score).toBe(100)
    expect(r.rating).toBe('excellent')
    expect(r.trainerId).toBe('arithmetic')
  })
})

describe('Статистика', () => {
  it('сводка, тренд и рекорд считаются по реальным данным', () => {
    const rs = [10, 20, 30, 70, 80, 90].map((score, i) => mk({ score, startedAt: i }))
    const [s] = summarize(rs)
    expect(s.attempts).toBe(6); expect(s.best).toBe(90); expect(s.last).toBe(90); expect(s.avg).toBe(50); expect(s.trend).toBe(60)
  })
  it('ознакомительные попытки и опросники не входят в статистику', () => {
    const rs = [mk({ mode: 'familiar' }), mk({ trainerId: 'questionnaire' }), mk({})]
    expect(scored(rs, new Set(['questionnaire']))).toHaveLength(1)
  })
  it('категории сортируются от слабой к сильной', () => {
    const rs = [mk({ trainerId: 'compasses', score: 90 }), mk({ trainerId: 'kct', score: 40 })]
    expect(categoryScores(rs, (id) => byId(id)?.category)[0].category).toBe('attention')
  })
  it('рекомендации: непройденные и ниже ориентира раньше', () => {
    const sums = summarize([mk({ trainerId: 'compasses', score: 95, startedAt: Date.now() }), mk({ trainerId: 'kct', score: 50, startedAt: Date.now() })])
    const r = recommend(['compasses', 'kct', 'scales'], sums, 75)
    expect(r.map((x) => x.trainerId)).toEqual(['scales', 'kct'])
  })
  it('серия дней подряд и активность по дням', () => {
    const day = 86400000, now = new Date(2026, 5, 10, 12).getTime()
    const rs = [mk({ startedAt: now }), mk({ startedAt: now - day }), mk({ startedAt: now - 3 * day })]
    expect(streak(rs, now)).toBe(2)
    expect(activityByDay(rs).size).toBe(3)
  })
  it('итог комплекса: среднее и сравнение с ориентиром', () => {
    const s = examSummary([mk({ score: 80 }), mk({ score: 60, trainerId: 'kct' }), mk({ trainerId: 'questionnaire', score: 100 })], 75, new Set(['questionnaire']))
    expect(s.avg).toBe(70); expect(s.passed).toBe(false); expect(s.below).toEqual(['kct'])
  })
  it('случайный комплекс берёт заданное число тренажёров из каждой категории', () => {
    const steps = randomSteps(createRng(1), TRAINERS, ['attention', 'spatial'], 2)
    expect(steps).toHaveLength(4)
    expect(steps.map((s) => byId(s.trainerId)!.category)).toEqual(['attention', 'attention', 'spatial', 'spatial'])
  })
})

describe('Хранилище и резервная копия', () => {
  beforeEach(async () => { await clearResults() })
  it('сохранение, экспорт и импорт без потерь', async () => {
    await saveResult(mk({ id: 'a', score: 55 }))
    await savePack({ id: 'words:x', kind: 'words', title: 'x', verified: true, importedAt: 1, data: ['пилот'] })
    const b = await exportBackup()
    expect(validateBackup(b)).toBe(true)
    await clearResults()
    expect(await allResults()).toHaveLength(0)
    const r = await importBackup(JSON.parse(JSON.stringify(b)))
    expect(r.results).toBe(1)
    expect((await allResults())[0].score).toBe(55)
    expect((await allPacks()).some((p) => p.id === 'words:x')).toBe(true)
  })
  it('невалидная копия отклоняется', () => {
    expect(validateBackup({ format: 'x' })).toBe(false)
    expect(validateBackup({ format: 'pilotmind-backup-v1', results: [{ id: 1 }], packs: [] })).toBe(false)
  })
  it('проверка импортируемых материалов', () => {
    expect(checkPack('words', ['а', 'б'])).toBeNull()
    expect(checkPack('words', [1])).not.toBeNull()
    expect(checkPack('profile', { id: 'x', title: 'X', steps: [{ trainerId: 'landolt' }] })).toBeNull()
    expect(checkPack('profile', { id: 'x', title: 'X', steps: [{ trainerId: 'no-such' }] })).not.toBeNull()
    expect(checkPack('questionnaire', { id: 'q', title: 'Q', options: ['Да', 'Нет'], items: [{ id: '1', text: 'т' }] })).toBeNull()
    expect(checkPack('questionnaire', { id: 'q', title: 'Q', options: ['Да'], items: [] })).not.toBeNull()
  })
})
