import { NOUNS } from '../content/words'
import { PROFILES, validateProfile, type Profile } from '../content/profiles'
import { allPacks, type ImportedPack } from './storage'

/** Импортированные пользователем материалы. Проверенные (verified) имеют приоритет над встроенными и сгенерированными. */
export const contentState = { packs: [] as ImportedPack[] }
export async function loadContent() {
  contentState.packs = await allPacks()
}
export function getProfiles(knownIds: string[]): Profile[] {
  const imported = contentState.packs.filter((p) => p.kind === 'profile' && validateProfile(p.data, knownIds)).map((p) => ({ ...(p.data as Profile), status: (p.verified ? 'documented' : 'unverified') as Profile['status'] }))
  const ids = new Set(imported.map((p) => p.id))
  return [...imported, ...PROFILES.filter((p) => !ids.has(p.id))]
}
export function getWordBank(): string[] {
  const extra = contentState.packs.filter((p) => p.kind === 'words' && Array.isArray(p.data)).flatMap((p) => (p.data as unknown[]).filter((w): w is string => typeof w === 'string' && /^[а-яё]{3,12}$/i.test(w)).map((w) => w.toLowerCase()))
  return [...new Set([...extra, ...NOUNS])]
}
