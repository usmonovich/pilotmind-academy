import { TRAINERS } from '../src/trainers/registry'
import { categoryNames, sourceNames } from '../src/trainers/types'
import { PROFILES } from '../src/content/profiles'
const out = new Set<string>()
const walk = (v: unknown) => {
  if (!v || typeof v !== 'object') return
  if (Array.isArray(v)) return v.forEach(walk)
  const o = v as Record<string, unknown>
  if (typeof o.ru === 'string' && !o.uz) out.add(o.ru)
  for (const [k, x] of Object.entries(o)) if (k !== 'Run' && k !== 'rate') walk(x)
}
for (const t of TRAINERS) walk(t)
walk(categoryNames); walk(sourceNames); walk(PROFILES)
console.log(JSON.stringify([...out], null, 0))
