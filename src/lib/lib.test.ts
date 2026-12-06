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

import { rdoRating, rdoSchedule, rdoScore, timeSenseRating } from '../trainers/reactionTrainers'
import { attemptsFor, isClosed, PILOT_STAGE1, PILOT_STAGE2, trainerLink } from '../pages/Pilot'
import { checkDictation } from '../trainers/memoryTrainers'
import type { RunResult as RR } from '../trainers/types'

describe('РДО по экрану тренажёра', () => {
  it('8 тренировочных + 30 зачётных, скорости из трёх классов', () => {
    const s = rdoSchedule(7, 8, 30, 'mixed')
    expect(s).toHaveLength(38)
    expect(s.filter((t) => t.practice)).toHaveLength(8)
    expect(s.slice(0, 8).every((t) => t.practice)).toBe(true)
    for (const t of s) {
      const r = { fast: [420, 560], medium: [600, 760], slow: [850, 1100] }[t.speed as 'fast']
      expect(t.travelMs).toBeGreaterThanOrEqual(r[0]); expect(t.travelMs).toBeLessThanOrEqual(r[1])
    }
    expect(new Set(s.map((t) => t.speed)).size).toBe(3)
    expect(rdoSchedule(1, 0, 50, '57r').every((t) => t.travelMs >= 800 && t.travelMs <= 1400)).toBe(true)
  })
  it('пороги: > 70 % отлично, 50–70 % норма, < 50 % слабо; балл согласован', () => {
    expect(rdoRating(0.71)).toBe('excellent'); expect(rdoRating(0.7)).toBe('norm'); expect(rdoRating(0.5)).toBe('norm'); expect(rdoRating(0.49)).toBe('weak')
    expect(rdoScore(0.5)).toBe(75); expect(rdoScore(0.7)).toBe(90); expect(rdoScore(1)).toBe(100); expect(rdoScore(0)).toBe(0)
  })
})

describe('Чувство времени', () => {
  it('для 15 с: < 1,0 отлично, 1,0–2,5 норма, > 2,5 слабо', () => {
    expect(timeSenseRating(0.99, 15)).toBe('excellent'); expect(timeSenseRating(1.0, 15)).toBe('norm')
    expect(timeSenseRating(2.5, 15)).toBe('norm'); expect(timeSenseRating(2.51, 15)).toBe('weak')
    expect(timeSenseRating(0.6, 10)).toBe('excellent'); expect(timeSenseRating(0.7, 10)).toBe('norm')
  })
})

describe('Пошаговая подготовка «Пилот»', () => {
  const mk = (trainerId: string, rating: RR['rating'], config: RR['config'] = {}, mode: RR['mode'] = 'timed') => ({ id: Math.random().toString(), trainerId, rating, config, mode, seed: 1, startedAt: 1, durationMs: 1, total: 1, correct: 1, wrong: 0, missed: 0, accuracy: 1, score: 80, metrics: {} }) as RR
  it('все связанные пункты ведут на существующие тренажёры и настройки', () => {
    for (const i of [...PILOT_STAGE1, ...PILOT_STAGE2]) {
      if (!i.trainerId) { expect(i.note).toBeTruthy(); continue }
      const d = byId(i.trainerId)!
      expect(d).toBeTruthy()
      for (const [k, v] of Object.entries(i.preset ?? {})) {
        const sd = d.settings.find((s) => s.key === k)!
        expect(sd).toBeTruthy()
        if (sd.type === 'select') expect(sd.options!.map((o) => o.value)).toContain(v)
      }
    }
    expect(PILOT_STAGE1.every((i) => i.trainerId)).toBe(true)
    expect(trainerLink(PILOT_STAGE2.find((i) => i.key === 'rdo-hide')!)).toBe('/t/rdo?variant=hide')
  })
  it('закрывает только зачётная попытка нужного варианта с оценкой не ниже нормы', () => {
    const kct = PILOT_STAGE1.find((i) => i.key === 'kct')!
    expect(isClosed(kct, [mk('kct', 'excellent', { variant: 'classic' }, 'familiar')])).toBe(false)
    expect(isClosed(kct, [mk('kct', 'weak', { variant: 'classic' })])).toBe(false)
    expect(isClosed(kct, [mk('kct', 'norm', { variant: 'black-asc' })])).toBe(false)
    expect(isClosed(kct, [mk('kct', 'norm', { variant: 'classic' })])).toBe(true)
    expect(isClosed(kct, [mk('kct', 'norm', {})])).toBe(true) // вариант по умолчанию — классический
    expect(attemptsFor(PILOT_STAGE1[0], [mk('compasses', 'weak'), mk('compasses', 'norm')])).toHaveLength(2)
  })
})

describe('Диктант по записи', () => {
  it('сверка с ключом по порядку, ё = е, обратный порядок букв', () => {
    const d = checkDictation(['ёлка', 'берег'], 'елка, берек')
    expect(d.map((x) => x.ok)).toEqual([true, false])
    expect(checkDictation(['берег'], 'гереб', true)[0].ok).toBe(true)
    expect(checkDictation(['берег', 'город'], 'берег')[1].given).toBe('—')
  })
})
