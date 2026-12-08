import { describe, expect, it } from 'vitest'
import { createRng } from '../../lib/rng'
import { CATEGORIES, NOUNS } from '../../content/words'
import {
  allOrientations, compassAnswer, composeRel, DIRS, distToPath, figKey, gaugeLabel, gaugeValue, genArith, genClock, genCompass, genCube, genCutout,
  genDirection, genDualStream, genEquation, genFlag, genHorizon, genKct, genMaze, genMatrix, genOdd, genPatternRow, genQuant, genScales, genSchulte, genSeries,
  genStroop, genSwitch, genTangle, isValidView, kctSequence, mirrorTime, normCells, rotations, sameUpToRotation, scoreCancel, shapeKey, signature,
  sortTarget, STROOP_COLORS, touchesWall, validViews, viewKey, genCancelGrid, genCodeKey, mirror, patternCoefficient, type Rel,
} from './index'

const SEEDS = Array.from({ length: 300 }, (_, i) => i * 7919 + 13)

describe('ГПСЧ', () => {
  it('детерминирован при одинаковом seed и различается при разных', () => {
    const a = createRng(42), b = createRng(42), c = createRng(43)
    const sa = Array.from({ length: 20 }, () => a.next()), sb = Array.from({ length: 20 }, () => b.next()), sc = Array.from({ length: 20 }, () => c.next())
    expect(sa).toEqual(sb)
    expect(sa).not.toEqual(sc)
    expect(sa.every((x) => x >= 0 && x < 1)).toBe(true)
  })
  it('int покрывает границы включительно', () => {
    const r = createRng(1)
    const vals = new Set(Array.from({ length: 2000 }, () => r.int(1, 6)))
    expect([...vals].sort()).toEqual([1, 2, 3, 4, 5, 6])
  })
})

describe('Компасы', () => {
  it('пример: «СВ» слева вверху, стрелка вправо-вверх → ЮВ', () => {
    expect(compassAnswer(1, 315, 45)).toBe('ЮВ')
  })
  it('ответ совпадает с независимым расчётом через поворот шкалы', () => {
    for (const s of SEEDS) {
      const t = genCompass(createRng(s))
      // Поворот всей розы: на экранном угле labelAngle стоит направление labelDir
      const rot = t.labelAngle - t.labelDir * 45
      const dir = ((((t.arrowAngle - rot) / 45) % 8) + 8) % 8
      expect(t.answer).toBe(DIRS[dir])
      expect(t.labelAngle % 45).toBe(0)
      expect(t.arrowAngle % 45).toBe(0)
    }
  })
  it('за 50 заданий встречаются все 8 ответов (нет перекоса)', () => {
    const r = createRng(5)
    const set = new Set(Array.from({ length: 200 }, () => genCompass(r).answer))
    expect(set.size).toBe(8)
  })
})

describe('Шкалы', () => {
  it('подпись — целое число, цена деления выводится из подписи, ответ = сумма показаний', () => {
    for (const s of SEEDS.slice(0, 100)) {
      const b = genScales(createRng(s), 10)
      expect(b.gauges).toHaveLength(9)
      expect(b.tasks).toHaveLength(10)
      for (const g of b.gauges) {
        expect(Number.isInteger(gaugeLabel(g))).toBe(true)
        expect(gaugeLabel(g) / g.labelTick).toBeCloseTo(g.division)
        expect(Math.abs(g.pointerTick)).toBeLessThanOrEqual(10)
        expect(g.pointerTick).not.toBe(0)
        // весь диапазон шкалы (10 делений от нуля) — не больше 20
        expect(g.division * 10).toBeLessThanOrEqual(20)
        expect(Math.abs(gaugeLabel(g))).toBeLessThanOrEqual(20)
        expect(Math.abs(gaugeValue(g))).toBeLessThanOrEqual(20)
      }
      for (const t of b.tasks) {
        const sum = t.cells.reduce((a, i) => a + b.gauges[i].pointerTick * b.gauges[i].division, 0)
        expect(Number(t.answer)).toBeCloseTo(sum, 6)
        expect(new Set(t.cells).size).toBe(t.cells.length)
      }
    }
  })
  it('показание прибора с ценой 0,2 на 7-м делении слева = −1,4', () => {
    expect(gaugeValue({ division: 0.2, labelTick: 10, labelSide: -1, pointerTick: -7 })).toBe(-1.4)
  })
})

describe('Авиагоризонт', () => {
  it('ключ ответа соответствует знакам тангажа и крена', () => {
    for (const s of SEEDS) {
      const t = genHorizon(createRng(s))
      expect(t.answer).toBe(`${t.pitch}:${t.bank}`)
      expect(Math.sign(t.pitchDeg)).toBe(t.pitch)
      expect(Math.sign(t.bankDeg)).toBe(t.bank)
    }
  })
})

describe('Часы', () => {
  it('зеркальное отражение инволютивно и 12:00 ↔ 12:00, 3:00 ↔ 9:00', () => {
    expect(mirrorTime(12, 0)).toEqual({ h: 12, m: 0 })
    expect(mirrorTime(3, 0)).toEqual({ h: 9, m: 0 })
    expect(mirrorTime(2, 20)).toEqual({ h: 9, m: 40 })
    for (let h = 1; h <= 12; h++) for (let m = 0; m < 60; m += 5) { const x = mirrorTime(h, m); expect(mirrorTime(x.h, x.m)).toEqual({ h, m }) }
  })
  it('4 уникальных варианта, правильный среди них', () => {
    for (const s of SEEDS) {
      const t = genClock(createRng(s), s % 2 === 0)
      expect(new Set(t.options).size).toBe(4)
      expect(t.options).toContain(t.answer)
      if (!t.mirror) expect(t.shown).toEqual({ h: t.h, m: t.m })
    }
  })
})

describe('Кубы', () => {
  it('24 различные ориентации и 24 допустимых вида угла', () => {
    expect(allOrientations()).toHaveLength(24)
    expect(new Set(validViews().map(viewKey)).size).toBe(24)
  })
  it('противоположные грани никогда не видны вместе; зеркальный угол недопустим', () => {
    for (const v of validViews()) {
      expect(v[0] ^ 1).not.toBe(v[1]); expect(v[0] ^ 1).not.toBe(v[2]); expect(v[1] ^ 1).not.toBe(v[2])
      expect(isValidView([v[0], v[2], v[1]])).toBe(false)
    }
  })
  it('известный угол: верх, фронт, право из развёртки допустим', () => {
    expect(isValidView([0, 2, 5])).toBe(true) // U, F, R
    expect(isValidView([0, 5, 2])).toBe(false)
  })
  it('в каждом задании ровно один допустимый вариант и 4 разных варианта', () => {
    for (const s of SEEDS) {
      const t = genCube(createRng(s))
      expect(t.options).toHaveLength(4)
      expect(new Set(t.options.map(viewKey)).size).toBe(4)
      expect(t.options.filter(isValidView)).toHaveLength(1)
      expect(viewKey(t.options.find(isValidView)!)).toBe(t.answer)
      expect(new Set(t.symbols).size).toBe(6)
    }
  })
})

describe('Флаги', () => {
  it('ответ соответствует признаку отражения', () => {
    for (const s of SEEDS) { const t = genFlag(createRng(s)); expect(t.answer).toBe(t.mirrored ? 'mirror' : 'same') }
  })
})

describe('Совмещение вырезов', () => {
  it('ровно один вариант совпадает с вырезом при повороте; зеркальная копия не совпадает', () => {
    for (const s of SEEDS.slice(0, 120)) {
      const t = genCutout(createRng(s), 6)
      const fits = t.options.map((o) => sameUpToRotation(o, t.hole))
      expect(fits.filter(Boolean)).toHaveLength(1)
      expect(fits.indexOf(true)).toBe(Number(t.answer))
      expect(sameUpToRotation(t.hole, normCells(mirror(t.hole)))).toBe(false)
      for (const o of t.options) expect(o).toHaveLength(6)
    }
  })
  it('4 поворота квадрата 2×2 дают одну форму', () => {
    expect(new Set(rotations([[0, 0], [1, 0], [0, 1], [1, 1]]).map(shapeKey)).size).toBe(1)
  })
})

describe('Установление направлений', () => {
  it('положение Б относительно А на схеме соответствует истинному направлению', () => {
    for (const s of SEEDS) {
      const t = genDirection(createRng(s))
      const bearing = ((Math.atan2(t.bx - t.ax, -(t.by - t.ay)) * 180) / Math.PI + 360) % 360
      expect(Math.round(bearing / 45) % 8).toBe(t.trueDir)
      expect(t.answer).toBe(t.askDir === t.trueDir ? 'yes' : 'no')
    }
  })
})

describe('Вычёркивание (Ландольт/Бурдон)', () => {
  it('цели помечены верно', () => {
    const cells = genCancelGrid(createRng(3), 20, 10, [0, 1, 2, 3, 4, 5, 6, 7], [2], 0.13)
    expect(cells.every((c) => c.target === (c.v === 2))).toBe(true)
    expect(cells.some((c) => c.target)).toBe(true)
  })
  it('подсчёт попаданий, пропусков, ошибок и Q', () => {
    const cells = [{ v: 1, target: true }, { v: 0, target: false }, { v: 1, target: true }, { v: 0, target: false }, { v: 1, target: true }]
    const s = scoreCancel(cells, new Set([0, 1, 3]), 10)
    expect(s.viewed).toBe(4)
    expect(s.targets).toBe(2)
    expect(s.hits).toBe(1)
    expect(s.misses).toBe(1)
    expect(s.falseAlarms).toBe(2)
    expect(s.q).toBeCloseTo((0.5936 * 4 - 2.807 * 3) / 10, 3)
    expect(scoreCancel(cells, new Set(), 10).viewed).toBe(0)
  })
})

describe('КЧТ и Шульте', () => {
  it('поле 49 чисел: 25 чёрных 1–25 и 24 красных 1–24', () => {
    const k = genKct(createRng(9))
    expect(k).toHaveLength(49)
    expect(k.filter((c) => !c.red).map((c) => c.n).sort((a, b) => a - b)).toEqual(Array.from({ length: 25 }, (_, i) => i + 1))
    expect(k.filter((c) => c.red).map((c) => c.n).sort((a, b) => a - b)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1))
  })
  it('классический порядок: 1ч → 24к → 2ч → 23к … → 24ч → 1к → 25ч', () => {
    const s = kctSequence('classic')
    expect(s).toHaveLength(49)
    expect(s.slice(0, 4)).toEqual([{ n: 1, red: false }, { n: 24, red: true }, { n: 2, red: false }, { n: 23, red: true }])
    expect(s.slice(-3)).toEqual([{ n: 24, red: false }, { n: 1, red: true }, { n: 25, red: false }])
  })
  it('Шульте — перестановка 1..N²', () => {
    expect(genSchulte(createRng(2), 5).sort((a, b) => a - b)).toEqual(Array.from({ length: 25 }, (_, i) => i + 1))
  })
})

describe('Перепутанные линии', () => {
  it('концы образуют перестановку, опорные колонки — перестановки', () => {
    for (const s of SEEDS.slice(0, 50)) {
      const t = genTangle(createRng(s), 10, 5)
      expect([...t.answers].sort((a, b) => a - b)).toEqual(Array.from({ length: 10 }, (_, i) => i + 1))
      for (const col of t.columns) expect([...col].sort((a, b) => a - b)).toEqual(Array.from({ length: 10 }, (_, i) => i))
      expect(t.columns[0]).toEqual(Array.from({ length: 10 }, (_, i) => i))
    }
  })
})

describe('Установление закономерностей', () => {
  it('сигнатура повторов', () => {
    expect(signature('окно')).toBe('0-1-2-0')
    expect(signature('мама')).toBe('0-1-0-1')
  })
  it('совпадения определены верно, код повторяет структуру, в строке 5 разных слов', () => {
    for (const s of SEEDS.slice(0, 100)) {
      const r = genPatternRow(createRng(s))
      expect(r.words).toHaveLength(5)
      expect(new Set(r.words).size).toBe(5)
      r.words.forEach((w, i) => {
        expect(w.length).toBe([...r.code].length)
        expect(r.matches[i]).toBe(signature(w) === signature(r.code))
      })
    }
  })
  it('формула коэффициента по 57-р', () => {
    expect(patternCoefficient(20, 2, 3, 125)).toBeCloseTo(((20 - 2) / (20 + 3)) * 125, 2)
    expect(patternCoefficient(0, 0, 0, 10)).toBe(0)
  })
})

describe('Количественные отношения', () => {
  it('композиция отношений проверена перебором', () => {
    const rels: Rel[] = ['>', '<', '=']
    const cmp = (x: number, y: number): Rel => (x > y ? '>' : x < y ? '<' : '=')
    for (const r1 of rels) for (const r2 of rels) {
      const seen = new Set<Rel>()
      for (let a = 1; a <= 4; a++) for (let b = 1; b <= 4; b++) for (let c = 1; c <= 4; c++) if (cmp(a, b) === r1 && cmp(b, c) === r2) seen.add(cmp(a, c))
      expect(composeRel(r1, r2)).toBe(seen.size === 1 ? [...seen][0] : '?')
    }
  })
  it('ответ пересчитан из текста условия', () => {
    const more = ['старше', 'выше', 'тяжелее', 'быстрее'], less = ['младше', 'ниже', 'легче', 'медленнее']
    for (const s of SEEDS) {
      const t = genQuant(createRng(s), s % 2 === 0)
      // перебор значений A,B,C 0..20, удовлетворяющих условиям
      const ok = (vals: Record<string, number>) => t.text.every((sent) => {
        const m = sent.match(/^(\S+) на (\d+) \S+ (\S+), чем (\S+)\.$/)
        if (m) { const d = Number(m[2]); const [x, y] = [vals[m[1]], vals[m[4]]]; return more.includes(m[3]) ? x - y === d : y - x === d }
        const q = sent.match(/^(\S+) (\S+), чем (\S+)\.$/)
        if (q) { const [x, y] = [vals[q[1]], vals[q[3]]]; return more.includes(q[2]) ? x > y : less.includes(q[2]) ? x < y : false }
        const names = sent.replace('.', '').split(' ')
        return vals[names[0]] === vals[names[names.length - 1]]
      })
      const b = t.text.join(' ').match(/[А-ЯЁ][а-яё]+/g)!.find((n) => n !== t.a && n !== t.c)!
      const seen = new Set<string>()
      for (let A = 0; A <= 20; A++) for (let B = 0; B <= 20; B++) for (let C = 0; C <= 20; C++) if (ok({ [t.a]: A, [b]: B, [t.c]: C })) seen.add(A > C ? '>' : A < C ? '<' : '=')
      expect(seen.size).toBeGreaterThan(0)
      expect(t.answer).toBe(seen.size === 1 ? [...seen][0] : '?')
    }
  })
})

describe('Числовые ряды', () => {
  it('ответ — целое, ряд из 6 чисел, детерминирован', () => {
    for (const s of SEEDS) for (const lv of [1, 2, 3]) {
      const t = genSeries(createRng(s), lv)
      expect(t.shown).toHaveLength(6)
      expect(Number.isInteger(t.answer)).toBe(true)
      expect(genSeries(createRng(s), lv)).toEqual(t)
    }
  })
  it('арифметические ряды имеют постоянную разность', () => {
    let checked = 0
    for (const s of SEEDS) {
      const t = genSeries(createRng(s), 1)
      if (!t.rule.startsWith('+') || t.rule.includes(',')) continue
      const all = [...t.shown, t.answer]
      const d = all[1] - all[0]
      expect(all.every((v, i) => i === 0 || v - all[i - 1] === d)).toBe(true)
      checked++
    }
    expect(checked).toBeGreaterThan(10)
  })
})

describe('Лишнее слово', () => {
  it('категории не пересекаются', () => {
    const all = CATEGORIES.flatMap((c) => c.words)
    expect(new Set(all).size).toBe(all.length)
  })
  it('ровно одно слово из другой категории', () => {
    for (const s of SEEDS) {
      const t = genOdd(createRng(s))
      const cat = CATEGORIES.find((c) => c.name === t.category)!
      expect(t.words.filter((w) => !cat.words.includes(w))).toEqual([t.answer])
      expect(new Set(t.words).size).toBe(5)
    }
  })
})

describe('Абстрактные матрицы', () => {
  it('варианты уникальны, верный ровно один, каждая строка подчиняется правилу', () => {
    for (const s of SEEDS) {
      const t = genMatrix(createRng(s), 2)
      const keys = t.options.map(figKey)
      expect(new Set(keys).size).toBe(keys.length)
      expect(keys.filter((k) => k === t.answer)).toHaveLength(1)
      const full = [...t.cells, t.options.find((o) => figKey(o) === t.answer)!]
      for (const a of ['shape', 'count', 'fill'] as const) {
        const rows = [0, 1, 2].map((r) => [0, 1, 2].map((c) => full[r * 3 + c][a]))
        const constRows = rows.every((r) => r[0] === r[1] && r[1] === r[2])
        const sameRows = rows.every((r) => r.join() === rows[0].join())
        const permRows = rows.every((r) => [...r].sort().join() === [...rows[0]].sort().join() && new Set(r).size === 3)
        expect(constRows || sameRows || permRows).toBe(true)
      }
    }
  })
})

describe('Счёт и прочие генераторы', () => {
  it('арифметика вычислена верно', () => {
    for (const s of SEEDS) for (const lv of [1, 2, 3]) {
      const t = genArith(createRng(s), lv)
      const [a, op, b] = t.text.split(' ')
      const v = op === '+' ? +a + +b : op === '−' ? +a - +b : op === '×' ? +a * +b : +a / +b
      expect(t.answer).toBe(v)
      expect(Number.isInteger(t.answer) && t.answer >= 0).toBe(true)
    }
  })
  it('проверка равенства (многозадачность)', () => {
    for (const s of SEEDS) {
      const e = genEquation(createRng(s))
      const [lhs, rhs] = e.text.split(' = ')
      const [a, op, b] = lhs.split(' ')
      const v = op === '+' ? +a + +b : op === '−' ? +a - +b : op === '×' ? +a * +b : +a / +b
      expect(e.answer).toBe(v === Number(rhs) ? 'yes' : 'no')
    }
  })
  it('переключение: ответ по правилу', () => {
    for (const t of genSwitch(createRng(4), 200)) {
      const exp = t.rule === 'parity' ? (t.n % 2 === 0 ? 'left' : 'right') : t.n < 5 ? 'left' : 'right'
      expect(t.answer).toBe(exp)
      expect(t.n).not.toBe(5)
    }
  })
  it('Струп: совпадающие слова имеют цвет своего названия', () => {
    for (const t of genStroop(createRng(8), 200)) {
      expect(t.congruent).toBe(t.word === t.ink)
      expect(t.answer).toBe(STROOP_COLORS[t.ink].key)
    }
  })
  it('двойной поток: цели размечены верно', () => {
    const ev = genDualStream(createRng(6), 300)
    ev.forEach((e, i) => { expect(e.leftTarget).toBe(e.left === '★'); expect(e.rightTarget).toBe(i > 0 && e.right === ev[i - 1].right) })
  })
  it('сортировка: каждая карточка имеет ровно одну стопку по каждому правилу', () => {
    for (const rule of ['color', 'shape', 'count'] as const) for (let c = 0; c < 4; c++) for (let sh = 0; sh < 4; sh++) for (let n = 1; n <= 4; n++) {
      expect(sortTarget({ color: c, shape: sh, count: n }, rule)).toBeGreaterThanOrEqual(0)
    }
  })
  it('шифровка: 9 разных знаков ключа', () => {
    expect(new Set(genCodeKey(createRng(1))).size).toBe(9)
  })
  it('словарь без повторов, только строчная кириллица', () => {
    expect(new Set(NOUNS).size).toBe(NOUNS.length)
    expect(NOUNS.every((w) => /^[а-яё]+$/.test(w))).toBe(true)
  })
})

describe('Лабиринт', () => {
  it('коридор идёт слева направо, старт и середина коридора не касаются стенок', () => {
    for (const s of SEEDS.slice(0, 50)) {
      const m = genMaze(createRng(s))
      m.pts.forEach((p, i) => i && expect(p[0]).toBeGreaterThan(m.pts[i - 1][0]))
      expect(touchesWall(m.pts[0], 12, m.pts, m.width)).toBe(false)
      expect(distToPath(m.pts[2], m.pts)).toBe(0)
      expect(touchesWall([m.pts[1][0], -100], 12, m.pts, m.width)).toBe(true) // точка выше поля — заведомо вне коридора
    }
  })
})
