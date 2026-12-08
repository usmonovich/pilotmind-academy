/* ═════ AnswerStorage: локальное хранение ответов (IndexedDB), автосохранение и продолжение ═════
 * Ответы — персональные данные: хранятся только на этом устройстве, не входят в общий бэкап и никуда не отправляются без явного действия. */
import { getDb } from '../lib/storage'
import type { Session } from './engine'

export async function saveSession(s: Session) { await (await getDb()).put('psySessions', s) }
export async function loadSession(bankId: string): Promise<Session | undefined> { return (await getDb()).get('psySessions', bankId) }
export async function listSessions(): Promise<Session[]> { return (await getDb()).getAll('psySessions') }
export async function deleteSession(bankId: string) { await (await getDb()).delete('psySessions', bankId) }

/** Отложенное автосохранение: последняя запись не теряется, запись не чаще раза в delay мс. */
export function autosaver(delay = 250) {
  let t: ReturnType<typeof setTimeout> | undefined, pending: Session | undefined, chain: Promise<void> = Promise.resolve()
  const flush = () => { if (!pending) return chain; const s = pending; pending = undefined; clearTimeout(t); chain = chain.then(() => saveSession(s)); return chain }
  return { save(s: Session) { pending = s; clearTimeout(t); t = setTimeout(flush, delay) }, flush }
}

/** Экспорт ответов: JSON (полный) и CSV (номер; текст; ответ; время). */
export function exportJson(s: Session, bankTitle: string) {
  return { format: 'pilotmind-answers-v1', bankTitle, exportedAt: new Date().toISOString(), session: s }
}
export function exportCsv(items: { n: number; text: string }[], s: Session, labels: { true: string; false: string }) {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`
  return ['n;text;answer;time_ms', ...items.map((i) => [i.n, esc(i.text), s.answers[i.n] ? esc(labels[s.answers[i.n]]) : '', s.timesMs[i.n] ?? ''].join(';'))].join('\n')
}
