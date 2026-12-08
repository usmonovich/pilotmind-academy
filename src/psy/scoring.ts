/* ═════ ScoringProvider: подключаемый механизм подсчёта результатов ═════
 * В платформе нет ключей и норм клинических методик. Подсчёт выполняет:
 *  • DemoScoringProvider — только для синтетического ДЕМО-банка, на синтетическом ключе (результаты помечены как демонстрационные);
 *  • LicensedHttpProvider — внешний сервис, подключённый пользователем по своей лицензии. Платформа лишь отправляет ответы
 *    (с явного согласия) и проверяет формат ответа; шкалы, нормы и тексты приходят от сервиса и показываются без изменений. */
import { x } from '../lib/i18n'
import { DEMO_BANK, type QuestionBank } from './bank'
import type { Session } from './engine'

export interface ScaleResult { id: string; name: string; value: number; min: number; max: number; unit?: string; description?: string; band?: { from: number; to: number; label: string }[] }
export interface ScoringResult {
  providerId: string
  providerName: string
  /** true — расчёт выполнен авторизованным механизмом по лицензии; только тогда показывается профиль шкал */
  authorized: boolean
  demo: boolean
  license?: string
  computedAt: number
  scales: ScaleResult[]
  validity?: ScaleResult[]
  notes?: string[]
}
export interface ScoringProvider {
  id: string
  name: string
  kind: 'demo' | 'licensed'
  supports(b: QuestionBank): boolean
  score(b: QuestionBank, s: Session): Promise<ScoringResult>
}

/* ── ДЕМО: синтетический ключ для синтетического банка. Не психологическая методика. ── */
export const DEMO_KEY: { id: string; name: string; items: Record<number, 'true' | 'false'> }[] = [
  { id: 'demo-a', name: 'ДЕМО-шкала A (синтетическая)', items: { 1: 'true', 6: 'true', 7: 'true', 10: 'true', 13: 'true', 18: 'true', 22: 'true', 20: 'false' } },
  { id: 'demo-b', name: 'ДЕМО-шкала B (синтетическая)', items: { 4: 'true', 5: 'true', 8: 'true', 12: 'true', 14: 'true', 15: 'true', 21: 'true', 24: 'true' } },
  { id: 'demo-c', name: 'ДЕМО-шкала C (синтетическая)', items: { 2: 'true', 3: 'true', 9: 'false', 11: 'false', 16: 'true', 17: 'true', 19: 'true', 23: 'true' } },
]
export function demoRaw(s: Session) {
  return DEMO_KEY.map((k) => ({ ...k, raw: Object.entries(k.items).filter(([n, v]) => s.answers[Number(n)] === v).length, max: Object.keys(k.items).length }))
}
export const DemoScoringProvider: ScoringProvider = {
  id: 'demo', name: 'ДЕМО-подсчёт (синтетический ключ)', kind: 'demo',
  supports: (b) => b.id === DEMO_BANK.id,
  async score(_b, s) {
    return {
      providerId: 'demo', providerName: x('ДЕМО-подсчёт'), authorized: true, demo: true, computedAt: Date.now(),
      scales: demoRaw(s).map((r) => ({ id: r.id, name: x(r.name), value: r.raw, min: 0, max: r.max, unit: x('совпадений') })),
      notes: [x('Демонстрационные данные: синтетический банк и синтетический ключ. Значения ничего не говорят о человеке.')],
    }
  },
}

/* ── Лицензированный внешний сервис ── */
export interface LicensedConfig { name: string; endpoint: string; bankIds: string[]; header?: string; token?: string; license: string }
const CFG_KEY = 'pm.psyScoring'
export const loadLicensedConfig = (): LicensedConfig | null => { try { return JSON.parse(localStorage.getItem(CFG_KEY) ?? 'null') } catch { return null } }
export const saveLicensedConfig = (c: LicensedConfig | null) => (c ? localStorage.setItem(CFG_KEY, JSON.stringify(c)) : localStorage.removeItem(CFG_KEY))

const isScale = (v: unknown): v is ScaleResult => {
  const s = v as ScaleResult
  return !!s && typeof s.id === 'string' && typeof s.name === 'string' && [s.value, s.min, s.max].every((x) => typeof x === 'number' && Number.isFinite(x)) && s.max > s.min
}
/** Проверка ответа сервиса: принимаются только шкалы с числовыми значениями и подтверждением лицензии. */
export function parseLicensedResponse(data: unknown, cfg: LicensedConfig): ScoringResult {
  const d = data as { license?: string; scales?: unknown[]; validity?: unknown[]; notes?: unknown[] }
  if (!d || !Array.isArray(d.scales) || !d.scales.length || !d.scales.every(isScale)) throw new Error('Сервис вернул данные в неизвестном формате')
  if (d.validity && !(Array.isArray(d.validity) && d.validity.every(isScale))) throw new Error('Неверный формат показателей достоверности')
  if (typeof d.license !== 'string' || !d.license.trim()) throw new Error('Сервис не подтвердил лицензию на расчёт')
  return {
    providerId: 'licensed', providerName: cfg.name, authorized: true, demo: false, license: d.license, computedAt: Date.now(),
    scales: d.scales as ScaleResult[], validity: d.validity as ScaleResult[] | undefined,
    notes: Array.isArray(d.notes) ? d.notes.filter((n): n is string => typeof n === 'string') : undefined,
  }
}
export function licensedProvider(cfg: LicensedConfig, fetchImpl: typeof fetch = (...a) => fetch(...a)): ScoringProvider {
  return {
    id: 'licensed', name: cfg.name, kind: 'licensed',
    supports: (b) => cfg.bankIds.includes(b.id),
    async score(b, s) {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (cfg.header && cfg.token) headers[cfg.header] = cfg.token
      const r = await fetchImpl(cfg.endpoint, { method: 'POST', headers, body: JSON.stringify({ bankId: b.id, bankVersion: b.version, bankHash: s.bankHash, answers: s.answers }) })
      if (!r.ok) throw new Error(x("Сервис ответил ошибкой {0}", r.status))
      return parseLicensedResponse(await r.json(), cfg)
    },
  }
}
export function providersFor(b: QuestionBank): ScoringProvider[] {
  const list: ScoringProvider[] = [DemoScoringProvider]
  const cfg = loadLicensedConfig()
  if (cfg) list.push(licensedProvider(cfg))
  return list.filter((p) => p.supports(b))
}
