/** Детерминированный ГПСЧ (mulberry32). Один seed => одна и та же последовательность заданий. */
export interface Rng {
  seed: number
  next(): number
  int(min: number, max: number): number
  pick<T>(arr: readonly T[]): T
  shuffle<T>(arr: readonly T[]): T[]
  chance(p: number): boolean
  sample<T>(arr: readonly T[], n: number): T[]
}

export function createRng(seed: number): Rng {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const rng: Rng = {
    seed,
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    shuffle: (arr) => {
      const r = arr.slice()
      for (let i = r.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1))
        ;[r[i], r[j]] = [r[j], r[i]]
      }
      return r
    },
    chance: (p) => next() < p,
    sample: (arr, n) => rng.shuffle(arr).slice(0, n),
  }
  return rng
}

export function randomSeed(): number {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    return crypto.getRandomValues(new Uint32Array(1))[0]
  }
  return Math.floor(Math.random() * 2 ** 32)
}
