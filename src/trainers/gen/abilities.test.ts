import { describe, expect, it } from 'vitest'
import { ABILITIES, detectLevel, levelConfig } from '../../content/abilities'
import { createRng } from '../../lib/rng'
import { speedOf } from '../../lib/stats'
import { planSec, planWorkout, STEP_OVERHEAD_SEC } from '../../lib/workout'
import { byId, defaultConfig } from '../registry'
import { DECISION_RULES, genCpt, genDecision, genDualDigits, genNback, genOrientation, genPolyomino, genRotation, isChiral, mirror, relBearing, rot90, rtSlope, sectorOf, signalScore } from './abilities'

const seeds = [1, 2, 3, 42, 777, 123456]

describe('n-back', () => {
  it('цели совпадают с буквой n шагов назад, нецели — никогда', () => {
    for (const n of [1, 2, 3]) for (const s of seeds) {
      const seq = genNback(createRng(s), n, 40)
      seq.forEach((it, i) => {
        if (i < n) expect(it.target).toBe(false)
        else expect(it.letter === seq[i - n].letter).toBe(it.target)
      })
      const share = seq.filter((x) => x.target).length / seq.length
      expect(share).toBeGreaterThan(0.1); expect(share).toBeLessThan(0.5)
    }
  })
  it('скорректированное узнавание', () => {
    expect(signalScore(10, 10, 0, 20)).toBe(1)
    expect(signalScore(5, 10, 10, 20)).toBe(0)
    expect(signalScore(0, 0, 5, 20)).toBe(0)
  })
})

describe('мысленное вращение', () => {
  it('фигуры хиральны: зеркальную нельзя получить поворотом', () => {
    for (const s of seeds) for (const size of [5, 6, 7]) {
      const p = genPolyomino(createRng(s), size)
      expect(p).toHaveLength(size)
      expect(isChiral(p)).toBe(true)
    }
    // квадрат 2×2 симметричен — не хирален
    expect(isChiral([[0, 0], [1, 0], [0, 1], [1, 1]])).toBe(false)
    expect(rot90(rot90(rot90(rot90([[1, 2]]))))).toEqual([[1, 2]])
    expect(mirror([[1, 2]])).toEqual([[-1, 2]])
  })
  it('уровни задают шаг угла и размер фигуры, угол поворота не нулевой', () => {
    for (const [lvl, step, size] of [[1, 90, 5], [2, 45, 6], [3, 30, 7]] as const) {
      const ts = genRotation(createRng(5), lvl, 30)
      for (const t of ts) { expect(t.angle % step).toBe(0); expect(t.angle).toBeGreaterThan(0); expect(t.angle).toBeLessThan(360); expect(t.shape).toHaveLength(size) }
      expect(ts.some((t) => t.mirrored) && ts.some((t) => !t.mirrored)).toBe(true)
    }
  })
  it('наклон «время — угол» считается по кратчайшему углу', () => {
    expect(rtSlope([{ angle: 0, rt: 1000 }, { angle: 90, rt: 1900 }, { angle: 180, rt: 2800 }])).toBeCloseTo(10)
    expect(rtSlope([{ angle: 270, rt: 1900 }, { angle: 90, rt: 1900 }, { angle: 180, rt: 2800 }])).toBeGreaterThan(0)
  })
})

describe('ориентация в пространстве', () => {
  it('относительный пеленг и сектор', () => {
    expect(relBearing(0, [100, 100], [100, 0])).toBeCloseTo(0) // север, курс 0 → впереди
    expect(sectorOf(relBearing(0, [100, 100], [200, 100]), 4)).toBe('right')
    expect(sectorOf(relBearing(90, [100, 100], [100, 0]), 4)).toBe('left') // летим на восток, север слева
    expect(sectorOf(relBearing(180, [100, 100], [100, 200]), 4)).toBe('ahead')
    expect(sectorOf(45, 8)).toBe('ahead-right')
    expect(sectorOf(350, 4)).toBe('ahead')
  })
  it('ответ согласован с геометрией и далеко от границы сектора', () => {
    for (const lvl of [1, 2, 3]) for (const s of seeds) for (const t of genOrientation(createRng(s), lvl, 20)) {
      const n = lvl === 3 ? 8 : 4
      expect(sectorOf(relBearing(t.heading, t.plane, t.landmark), n)).toBe(t.answer)
      const w = 360 / n, off = (((t.relBearing + w / 2) % w) + w) % w
      expect(off).toBeGreaterThanOrEqual(12); expect(off).toBeLessThanOrEqual(w - 12)
      expect(t.heading % (lvl === 1 ? 90 : lvl === 2 ? 45 : 15)).toBe(0)
    }
  })
})

describe('решения при дефиците времени', () => {
  it('«разрешено» ровно тогда, когда все правила уровня выполнены; оба исхода встречаются', () => {
    for (const lvl of [1, 2, 3]) for (const s of seeds) {
      const ts = genDecision(createRng(s), lvl, 40)
      const rules = DECISION_RULES.slice(0, lvl + 1)
      for (const t of ts) {
        expect(Object.keys(t.values).sort()).toEqual(rules.map((r) => r.id).sort())
        const ok = rules.every((r) => (r.min != null ? t.values[r.id] >= r.min : t.values[r.id] <= r.max!))
        expect(t.go).toBe(ok)
        expect(t.violated.length === 0).toBe(ok)
      }
      expect(ts.some((t) => t.go) && ts.some((t) => !t.go)).toBe(true)
    }
  })
})

describe('CPT и двойная задача', () => {
  it('цель CPT: X (уровень 1) или X после A (уровни 2–3); есть ловушки', () => {
    for (const s of seeds) {
      const l1 = genCpt(createRng(s), 1, 100)
      l1.forEach((it) => expect(it.target).toBe(it.letter === 'X'))
      expect(l1.every((it) => it.flankers === '')).toBe(true)
      const l2 = genCpt(createRng(s), 2, 200)
      l2.forEach((it, i) => expect(it.target).toBe(it.letter === 'X' && l2[i - 1]?.letter === 'A'))
      expect(l2.filter((x) => x.target).length).toBeGreaterThan(5)
    }
    const many = seeds.flatMap((s) => genCpt(createRng(s), 2, 200))
    expect(many.some((it, i) => it.letter === 'X' && !it.target && i > 0)).toBe(true) // X без A
  })
  it('цифры двойной задачи', () => {
    genDualDigits(createRng(3), 1, 100).forEach((d) => expect(d.target).toBe(d.digit === 7))
    const l2 = genDualDigits(createRng(3), 2, 100)
    l2.forEach((d, i) => expect(d.target).toBe(i > 0 && l2[i - 1].digit === d.digit))
  })
})

describe('20 способностей и уровни', () => {
  it('ровно 20 способностей, у каждой существует тренажёр и три уровня из его параметров', () => {
    expect(ABILITIES).toHaveLength(20)
    expect(new Set(ABILITIES.map((a) => a.id)).size).toBe(20)
    for (const a of ABILITIES) {
      const def = byId(a.trainerId)
      expect(def, a.id).toBeDefined()
      const keys = new Set(def!.settings.map((s) => s.key))
      for (const lv of a.levels) for (const [k, v] of Object.entries(lv)) {
        expect(keys.has(k), `${a.id}.${k}`).toBe(true)
        const sd = def!.settings.find((s) => s.key === k)!
        if (sd.type === 'number') { expect(v as number).toBeGreaterThanOrEqual(sd.min ?? -Infinity); expect(v as number).toBeLessThanOrEqual(sd.max ?? Infinity) }
        if (sd.type === 'select') expect(sd.options!.map((o) => o.value)).toContain(v)
      }
      expect(a.levels[0]).not.toEqual(a.levels[2])
      expect(a.source.length).toBeGreaterThan(20)
    }
  })
  it('уровень определяется по параметрам и сбрасывается при ручном изменении', () => {
    const a = ABILITIES.find((x) => x.id === 'working-memory')!
    const cfg = { ...defaultConfig(byId(a.trainerId)!), ...levelConfig(a, 2) }
    expect(detectLevel(a, cfg)).toBe(2)
    expect(detectLevel(a, { ...cfg, count: 70 })).toBeNull()
  })
  it('скорость: время реакции, если есть, иначе время на ответ', () => {
    expect(speedOf({ metrics: { medianMs: 312 }, durationMs: 9999, correct: 1, wrong: 0 })).toBe(312)
    expect(speedOf({ metrics: {}, durationMs: 60000, correct: 20, wrong: 10 })).toBe(2000)
    expect(speedOf({ metrics: {}, durationMs: 60000, correct: 0, wrong: 0 })).toBe(0)
  })
})

describe('комплексная тренировка', () => {
  it('план 30/60/90 мин укладывается в бюджет, заполняет его, без повторов подряд', () => {
    for (const m of [30, 60, 90] as const) for (const lv of ['1', '2', '3', 'progressive'] as const) for (const s of seeds) {
      const p = planWorkout(createRng(s), m, lv)
      const sec = planSec(p)
      expect(sec).toBeLessThanOrEqual(m * 60)
      expect(sec).toBeGreaterThan(m * 60 - 5 * 60) // не более 5 мин недобора
      for (let i = 1; i < p.length; i++) expect(p[i].abilityId).not.toBe(p[i - 1].abilityId)
      if (m === 90 || (m === 60 && lv !== '3')) expect(new Set(p.map((x) => x.abilityId)).size).toBe(20)
      if (lv !== 'progressive') expect(p.every((x) => x.level === Number(lv))).toBe(true)
      expect(p.every((x) => x.config.__level === x.level)).toBe(true)
    }
  })
  it('«по нарастающей» начинается с уровня 1 и заканчивается уровнем 3', () => {
    const p = planWorkout(createRng(9), 60, 'progressive')
    expect(p[0].level).toBe(1); expect(p[p.length - 1].level).toBe(3)
    for (let i = 1; i < p.length; i++) expect(p[i].level).toBeGreaterThanOrEqual(p[i - 1].level)
    expect(STEP_OVERHEAD_SEC).toBeGreaterThan(0)
  })
})
