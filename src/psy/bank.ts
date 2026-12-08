/* ═════ QuestionBank: формат банка вопросов, встроенный демо-банк, загрузка импортированных ═════
 * В открытом репозитории хранится только демонстрационный банк из синтетических утверждений.
 * Банк, на который у пользователя есть права, импортируется из JSON и хранится только на его устройстве (IndexedDB). */
import { allPacks, savePack, deletePack, type ImportedPack } from '../lib/storage'

export const BANK_FORMAT = 'pilotmind-bank-v1'
export type AnswerValue = 'true' | 'false'
export const ANSWER_VALUES: AnswerValue[] = ['true', 'false']

export interface BankItem { n: number; text: string }
export interface BankLicense {
  /** demo — синтетика платформы; licensed — пользователь подтвердил наличие прав; unverified — права не подтверждены */
  status: 'demo' | 'licensed' | 'unverified'
  holder?: string
  note?: string
}
export interface QuestionBank {
  format: typeof BANK_FORMAT
  id: string
  version: string
  title: string
  /** точное название редакции методики, как указано правообладателем */
  edition?: string
  origin?: string
  license: BankLicense
  instructions?: string
  /** подписи ответов; значения всегда true/false */
  labels?: { true: string; false: string }
  items: BankItem[]
  /** номера, отсутствующие в исходном материале (ожидаемое общее число — expectedCount) */
  missing?: number[]
  /** номера, текст которых в источнике не читается: показываются с пометкой */
  illegible?: number[]
  expectedCount?: number
}

/** Устойчивый отпечаток содержимого банка (FNV-1a по номерам и текстам) — для проверки совместимости сохранённых ответов. */
export function bankHash(b: Pick<QuestionBank, 'items'>): string {
  let h = 0x811c9dc5
  for (const it of b.items) for (const ch of `${it.n}\u0001${it.text}\u0002`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0 }
  return h.toString(16).padStart(8, '0')
}

const DEMO_TEXTS = [
  'Я обычно планирую день заранее.', 'Перед важным делом я стараюсь хорошо выспаться.', 'Я предпочитаю работать в команде.',
  'Я занимаюсь спортом хотя бы раз в неделю.', 'Мне нравится разбираться в технике.', 'Я довожу начатое дело до конца.',
  'Я спокойно отношусь к работе по строгому расписанию.', 'В незнакомом городе я быстро ориентируюсь.', 'Я предпочитаю заранее знать формат экзамена.',
  'Я составляю список дел на неделю.', 'Мне проще сосредоточиться в тишине.', 'Я охотно берусь за новые задачи.',
  'Я проверяю снаряжение перед поездкой.', 'Я люблю походы и активный отдых.', 'Мне нравится решать головоломки.',
  'Я легко переключаюсь с одного дела на другое.', 'Я веду учёт своих расходов.', 'Я прихожу на встречи вовремя.',
  'Мне интересна метеорология.', 'Я предпочитаю чёткие инструкции.', 'Я быстро осваиваю новые приложения.',
  'Я регулярно повторяю пройденный материал.', 'Я спокойно воспринимаю замечания по работе.', 'Мне нравится работать руками.',
]
/** ДЕМО: синтетический банк платформы. Не является психологической методикой. */
export const DEMO_BANK: QuestionBank = {
  format: BANK_FORMAT, id: 'pm-demo-24', version: '1.0', title: 'ДЕМО: синтетический опросник (24 утверждения)',
  edition: 'Демонстрационный банк PilotMind', origin: 'Утверждения составлены для проверки работы модуля',
  license: { status: 'demo', holder: 'PilotMind Academy', note: 'Синтетические данные для демонстрации. Не психологическая методика, результаты ничего не означают.' },
  instructions: 'Прочитайте утверждение и выберите «Верно» или «Неверно». Ответы сохраняются автоматически, можно вернуться к любому вопросу.',
  labels: { true: 'Верно', false: 'Неверно' },
  items: DEMO_TEXTS.map((text, i) => ({ n: i + 1, text })),
  expectedCount: 24,
}

export const isBank = (v: unknown): v is QuestionBank => {
  const b = v as QuestionBank
  return !!b && b.format === BANK_FORMAT && typeof b.id === 'string' && typeof b.version === 'string' && typeof b.title === 'string' &&
    !!b.license && ['demo', 'licensed', 'unverified'].includes(b.license.status) && Array.isArray(b.items) &&
    b.items.every((i) => Number.isInteger(i?.n) && typeof i?.text === 'string')
}

/** Все доступные банки: демо + импортированные пользователем (только с этого устройства). */
export async function loadBanks(): Promise<QuestionBank[]> {
  const packs = await allPacks()
  const imported = packs.filter((p) => p.kind === 'bank' && isBank(p.data)).map((p) => p.data as QuestionBank)
  return [DEMO_BANK, ...imported.filter((b) => b.id !== DEMO_BANK.id)]
}
export async function importBank(b: QuestionBank) {
  if (b.id === DEMO_BANK.id) throw new Error('reserved id')
  // демо-статус присваивается только встроенному банку
  const bank: QuestionBank = b.license.status === 'demo' ? { ...b, license: { ...b.license, status: 'unverified' } } : b
  const pack: ImportedPack = { id: `bank:${bank.id}`, kind: 'bank', title: bank.title, verified: bank.license.status === 'licensed', importedAt: Date.now(), data: bank }
  await savePack(pack)
  return bank
}
export const removeBank = (id: string) => deletePack(`bank:${id}`)
