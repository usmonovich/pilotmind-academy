import { describe, expect, it, vi } from 'vitest'
import { DEMO_BANK, bankHash, importBank, isBank, loadBanks, removeBank, type QuestionBank } from './bank'
import { answer, clearAnswer, complete, goToNumber, goToSkipped, isComplete, newSession, next, nextUnanswered, prev } from './engine'
import { progressOf } from './progress'
import { autosaver, deleteSession, exportCsv, exportJson, loadSession, saveSession } from './answerStorage'
import { checkCompatibility, hasErrors, sessionQuality, validateBank } from './validation'
import { DemoScoringProvider, licensedProvider, parseLicensedResponse, type LicensedConfig } from './scoring'

/** Синтетический банк для тестов (не психологическая методика). */
const mk = (nums: number[], extra: Partial<QuestionBank> = {}): QuestionBank => ({
  format: 'pilotmind-bank-v1', id: 'test', version: '1', title: 'test', license: { status: 'unverified' },
  items: nums.map((n) => ({ n, text: `Синтетическое утверждение ${n}` })), ...extra,
})
const codes = (b: QuestionBank) => validateBank(b).map((i) => i.code)

describe('ValidationEngine', () => {
  it('демо-банк корректен: 24 вопроса, без ошибок', () => {
    expect(DEMO_BANK.items).toHaveLength(24)
    expect(hasErrors(validateBank(DEMO_BANK))).toBe(false)
    expect(isBank(DEMO_BANK)).toBe(true)
  })
  it('находит дубликаты номеров и текстов', () => {
    const b = mk([1, 2, 2, 3]); b.items[3].text = b.items[0].text
    const is = validateBank(b)
    expect(is.find((i) => i.code === 'dup-number')?.numbers).toEqual([2])
    expect(is.find((i) => i.code === 'dup-text')?.level).toBe('warning')
  })
  it('находит пропуски нумерации и учитывает expectedCount', () => {
    expect(validateBank(mk([1, 2, 4])).find((i) => i.code === 'gap')?.numbers).toEqual([3])
    expect(validateBank(mk([1, 2, 3], { expectedCount: 5 })).find((i) => i.code === 'gap')?.numbers).toEqual([4, 5])
  })
  it('объявленные в источнике отсутствующие номера не считаются ошибкой', () => {
    const is = validateBank(mk([1, 2, 4], { missing: [3] }))
    expect(hasErrors(is)).toBe(false)
    expect(is.find((i) => i.code === 'missing-declared')?.numbers).toEqual([3])
  })
  it('нарушение порядка, пустой текст, плохой номер, пустой банк', () => {
    expect(codes(mk([2, 1]))).toContain('order')
    const e = mk([1, 2]); e.items[1].text = '  '
    expect(codes(e)).toContain('empty-text')
    expect(codes(mk([0, 1]))).toContain('bad-number')
    expect(codes(mk([]))).toContain('empty')
  })
  it('нечитаемые фрагменты и неподтверждённые права — предупреждения', () => {
    const is = validateBank(mk([1, 2], { illegible: [2] }))
    expect(is.map((i) => i.code)).toEqual(expect.arrayContaining(['illegible', 'license']))
    expect(hasErrors(is)).toBe(false)
  })
})

describe('QuestionnaireEngine и ProgressManager', () => {
  const b = mk([1, 2, 3, 4, 5])
  it('ответ переводит к следующему вопросу без ответа', () => {
    let s = newSession(b, 0)
    s = answer(b, s, 'true', 1000, 1)
    expect(s.index).toBe(1)
    s = goToNumber(b, s, 4); s = answer(b, s, 'false', 1000)
    expect(s.index).toBe(4)
    s = prev(b, prev(b, prev(b, s)))
    expect(s.index).toBe(1)
    s = answer(b, s, 'true', 1000) // 2 отвечен → следующий без ответа — 3
    expect(b.items[s.index].n).toBe(3)
  })
  it('навигация не выходит за границы', () => {
    let s = newSession(b)
    s = prev(b, s); expect(s.index).toBe(0)
    for (let i = 0; i < 10; i++) s = next(b, s)
    expect(s.index).toBe(4)
    expect(goToNumber(b, s, 99).index).toBe(4)
  })
  it('пропущенные вопросы, переход по кругу, снятие ответа, завершение', () => {
    let s = newSession(b)
    for (const n of [1, 2, 4]) { s = goToNumber(b, s, n); s = answer(b, s, 'true', 900) }
    const p = progressOf(b, s)
    expect(p).toMatchObject({ total: 5, answered: 3, pct: 60, unanswered: [3, 5], firstUnanswered: 3 })
    s = goToNumber(b, s, 5); s = nextUnanswered(b, s)
    expect(b.items[s.index].n).toBe(3) // по кругу
    s = goToNumber(b, s, 4); expect(b.items[goToSkipped(b, s).index].n).toBe(3) // пропущенный позади
    s = goToNumber(b, s, 5); s = answer(b, s, 'true', 900)
    expect(b.items[s.index].n).toBe(3) // после последнего — к первому пропущенному
    expect(complete(b, s).completedAt).toBeUndefined()
    s = answer(b, s, 'false', 900); s = goToNumber(b, s, 5); s = answer(b, s, 'false', 900)
    expect(isComplete(b, s)).toBe(true)
    s = complete(b, s, 42)
    expect(s.completedAt).toBe(42)
    s = clearAnswer(b, s)
    expect(s.answers[5]).toBeUndefined()
    expect(s.completedAt).toBeUndefined()
    expect(isComplete(b, s)).toBe(false)
  })
})

describe('AnswerStorage', () => {
  it('сохраняет и восстанавливает сессию (продолжение с места остановки)', async () => {
    let s = newSession(DEMO_BANK)
    s = answer(DEMO_BANK, s, 'true', 1500); s = answer(DEMO_BANK, s, 'false', 1500)
    await saveSession(s)
    const r = await loadSession(DEMO_BANK.id)
    expect(r?.answers).toEqual({ 1: 'true', 2: 'false' })
    expect(r?.index).toBe(2)
    await deleteSession(DEMO_BANK.id)
    expect(await loadSession(DEMO_BANK.id)).toBeUndefined()
  })
  it('автосохранение: flush записывает последнее состояние', async () => {
    const a = autosaver(10_000)
    let s = newSession(DEMO_BANK)
    for (let i = 0; i < 5; i++) { s = answer(DEMO_BANK, s, 'true', 1000); a.save(s) }
    await a.flush()
    expect(Object.keys((await loadSession(DEMO_BANK.id))!.answers)).toHaveLength(5)
    await deleteSession(DEMO_BANK.id)
  })
  it('экспорт CSV и JSON', () => {
    const b = mk([1, 2]); b.items[0].text = 'Текст с "кавычками"'
    let s = newSession(b); s = answer(b, s, 'true', 1234)
    const csv = exportCsv(b.items, s, { true: 'Верно', false: 'Неверно' }).split('\n')
    expect(csv[0]).toBe('n;text;answer;time_ms')
    expect(csv[1]).toBe('1;"Текст с ""кавычками""";"Верно";1234')
    expect(csv[2]).toBe('2;"Синтетическое утверждение 2";;')
    expect(exportJson(s, 't')).toMatchObject({ format: 'pilotmind-answers-v1', session: { answers: { 1: 'true' } } })
  })
  it('импорт банка: демо-статус понижается до «не подтверждено», удаление', async () => {
    const saved = await importBank(mk([1, 2], { id: 'imp', license: { status: 'demo' } }))
    expect(saved.license.status).toBe('unverified')
    expect((await loadBanks()).map((x) => x.id)).toEqual(['pm-demo-24', 'imp'])
    await removeBank('imp')
    expect((await loadBanks()).map((x) => x.id)).toEqual(['pm-demo-24'])
    await expect(importBank({ ...DEMO_BANK })).rejects.toThrow()
  })
})

describe('совместимость версий и качество прохождения', () => {
  it('изменение банка после начала обнаруживается по хешу', () => {
    const b = mk([1, 2, 3]); const s = newSession(b)
    expect(checkCompatibility(b, s)).toEqual([])
    const b2 = mk([1, 2, 3]); b2.items[1].text = 'другой текст'
    expect(bankHash(b2)).not.toBe(bankHash(b))
    expect(checkCompatibility(b2, s).map((i) => i.code)).toContain('hash')
    expect(checkCompatibility({ ...b, id: 'x' }, s).map((i) => i.code)).toContain('other-bank')
    expect(checkCompatibility(b, { ...s, answers: { 9: 'true' } }).map((i) => i.code)).toContain('stray')
  })
  it('быстрые и одинаковые ответы отмечаются как информация, не как вывод', () => {
    const b = mk([...Array(12)].map((_, i) => i + 1)); let s = newSession(b)
    for (let i = 0; i < 12; i++) s = answer(b, s, 'true', 200)
    const q = sessionQuality(b, s)
    expect(q.map((i) => i.code)).toEqual(expect.arrayContaining(['too-fast', 'uniform']))
    expect(q.every((i) => i.level === 'info')).toBe(true)
  })
})

describe('ScoringProvider', () => {
  it('демо-подсчёт работает только для демо-банка и помечен как демо', async () => {
    expect(DemoScoringProvider.supports(mk([1]))).toBe(false)
    let s = newSession(DEMO_BANK)
    for (let i = 0; i < 24; i++) s = answer(DEMO_BANK, s, 'true', 1000)
    const r = await DemoScoringProvider.score(DEMO_BANK, s)
    expect(r.demo).toBe(true)
    expect(r.scales).toHaveLength(3)
    for (const sc of r.scales) { expect(sc.value).toBeGreaterThanOrEqual(sc.min); expect(sc.value).toBeLessThanOrEqual(sc.max) }
  })
  const cfg: LicensedConfig = { name: 'Svc', endpoint: 'https://example.invalid/score', bankIds: ['test'], header: 'X-Key', token: 't', license: 'L-1' }
  it('ответ сервиса без лицензии или с неверными шкалами отклоняется', () => {
    expect(() => parseLicensedResponse({ scales: [{ id: 'a', name: 'A', value: 1, min: 0, max: 10 }] }, cfg)).toThrow()
    expect(() => parseLicensedResponse({ license: 'x', scales: [{ id: 'a', name: 'A', value: '1', min: 0, max: 10 }] }, cfg)).toThrow()
    expect(() => parseLicensedResponse({ license: 'x', scales: [] }, cfg)).toThrow()
    expect(() => parseLicensedResponse({ license: 'x', scales: [{ id: 'a', name: 'A', value: 1, min: 5, max: 5 }] }, cfg)).toThrow()
  })
  it('лицензированный провайдер отправляет ответы и принимает корректный ответ', async () => {
    const b = mk([1, 2]); let s = newSession(b); s = answer(b, s, 'true', 1000)
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ license: 'L-1', scales: [{ id: 'a', name: 'A', value: 3, min: 0, max: 10 }] }), { status: 200 }))
    const p = licensedProvider(cfg, fetchImpl as unknown as typeof fetch)
    expect(p.supports(b)).toBe(true)
    const r = await p.score(b, s)
    expect(r).toMatchObject({ authorized: true, demo: false, license: 'L-1' })
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe(cfg.endpoint)
    expect((init.headers as Record<string, string>)['X-Key']).toBe('t')
    expect(JSON.parse(init.body as string)).toMatchObject({ bankId: 'test', answers: { 1: 'true' } })
    const bad = licensedProvider(cfg, (async () => new Response('', { status: 500 })) as unknown as typeof fetch)
    await expect(bad.score(b, s)).rejects.toThrow('500')
  })
})
