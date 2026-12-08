import { openDB, type IDBPDatabase } from 'idb'
import type { RunResult } from '../trainers/types'

export interface ImportedPack {
  id: string
  kind: 'words' | 'oddword' | 'questionnaire' | 'items' | 'profile' | 'bank'
  title: string
  trainerId?: string
  /** true — материал проверен пользователем; имеет приоритет над сгенерированным содержимым */
  verified: boolean
  importedAt: number
  data: unknown
}

interface DbShape {
  results: RunResult
  packs: ImportedPack
}

let dbp: Promise<IDBPDatabase> | null = null
export const getDb = () => db()
function db() {
  if (!dbp) {
    // v2: сессии опросника (psySessions). Обновление не трогает существующие результаты и материалы.
    dbp = openDB('pilotmind', 2, {
      upgrade(d, oldVersion) {
        if (oldVersion < 1) {
          const r = d.createObjectStore('results', { keyPath: 'id' })
          r.createIndex('trainerId', 'trainerId')
          r.createIndex('startedAt', 'startedAt')
          d.createObjectStore('packs', { keyPath: 'id' })
        }
        if (oldVersion < 2) d.createObjectStore('psySessions', { keyPath: 'bankId' })
      },
    })
  }
  return dbp
}

const listeners = new Set<() => void>()
export function onDataChange(fn: () => void) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
const emit = () => listeners.forEach((f) => f())

export async function saveResult(r: RunResult) {
  await (await db()).put('results', r)
  emit()
}
export async function allResults(): Promise<RunResult[]> {
  const list = (await (await db()).getAll('results')) as DbShape['results'][]
  return list.sort((a, b) => a.startedAt - b.startedAt)
}
export async function deleteResult(id: string) {
  await (await db()).delete('results', id)
  emit()
}
export async function clearResults() {
  await (await db()).clear('results')
  emit()
}
export async function savePack(p: ImportedPack) {
  await (await db()).put('packs', p)
  emit()
}
export async function allPacks(): Promise<ImportedPack[]> {
  return (await (await db()).getAll('packs')) as ImportedPack[]
}
export async function deletePack(id: string) {
  await (await db()).delete('packs', id)
  emit()
}

export const EXPORT_FORMAT = 'pilotmind-backup-v1'
export interface Backup {
  format: typeof EXPORT_FORMAT
  exportedAt: string
  results: RunResult[]
  packs: ImportedPack[]
  settings: Record<string, string | null>
}

const LS_KEYS = ['pm.settings', 'pm.plan', 'pm.trainerConfig']

export async function exportBackup(): Promise<Backup> {
  const settings: Record<string, string | null> = {}
  for (const k of LS_KEYS) settings[k] = localStorage.getItem(k)
  return { format: EXPORT_FORMAT, exportedAt: new Date().toISOString(), results: await allResults(), packs: await allPacks(), settings }
}

export function validateBackup(x: unknown): x is Backup {
  if (!x || typeof x !== 'object') return false
  const b = x as Backup
  return b.format === EXPORT_FORMAT && Array.isArray(b.results) && Array.isArray(b.packs) &&
    b.results.every((r) => r && typeof r.id === 'string' && typeof r.trainerId === 'string' && typeof r.startedAt === 'number')
}

/** Слияние: существующие записи с тем же id перезаписываются, остальные сохраняются. */
export async function importBackup(b: Backup): Promise<{ results: number; packs: number }> {
  const d = await db()
  const tx = d.transaction(['results', 'packs'], 'readwrite')
  for (const r of b.results) await tx.objectStore('results').put(r)
  for (const p of b.packs) await tx.objectStore('packs').put(p)
  await tx.done
  for (const [k, v] of Object.entries(b.settings ?? {})) if (LS_KEYS.includes(k) && v != null) localStorage.setItem(k, v)
  emit()
  return { results: b.results.length, packs: b.packs.length }
}
