import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { UZ } from '../content/uz'
import { PROFILES } from '../content/profiles'
import { TRAINERS } from '../trainers/registry'
import { categoryNames, sourceNames } from '../trainers/types'
import { setCurrentLang, tr, x } from './i18n'

const files = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) && !/\.test\./.test(f) ? [p] : [] })

describe('узбекский перевод интерфейса', () => {
  it('у всех текстов описаний тренажёров (инструкции, нормативы, параметры, показатели) есть перевод', () => {
    const missing: string[] = []
    const walk = (v: unknown) => {
      if (!v || typeof v !== 'object') return
      if (Array.isArray(v)) return v.forEach(walk)
      const o = v as Record<string, unknown>
      if (typeof o.ru === 'string' && !o.uz && !UZ[o.ru]) missing.push(o.ru)
      for (const [k, val] of Object.entries(o)) if (k !== 'Run' && k !== 'rate') walk(val)
    }
    TRAINERS.forEach(walk); walk(categoryNames); walk(sourceNames)
    expect(missing).toEqual([])
  })
  it('у всех строк x(\'…\') в коде и у встроенных профилей есть перевод', () => {
    const missing = new Set<string>()
    for (const f of files('src')) for (const m of readFileSync(f, 'utf8').matchAll(/\b(?:x|tx)\('((?:[^'\\]|\\.)*)'/g)) {
      const s = m[1].replace(/\\'/g, "'")
      if (/[А-Яа-яЁё]/.test(s) && !UZ[s]) missing.add(`${f}: ${s}`)
    }
    for (const p of PROFILES) for (const s of [p.title, p.description, p.source ?? '']) if (s && !UZ[s]) missing.add(`profile: ${s}`)
    expect([...missing]).toEqual([])
  })
  it('x() и tr() переключаются по языку и подставляют аргументы', () => {
    setCurrentLang('uz')
    expect(x('Шаг {0} из {1}', 2, 5)).toBe('5 dan 2-qadam')
    expect(tr({ ru: 'Рядов' }, 'uz')).toBe('Qatorlar')
    expect(x('Текст без перевода')).toBe('Текст без перевода')
    setCurrentLang('ru')
    expect(x('Шаг {0} из {1}', 2, 5)).toBe('Шаг 2 из 5')
    expect(tr({ ru: 'Рядов' }, 'ru')).toBe('Рядов')
  })
})
