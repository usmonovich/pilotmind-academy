import { useCallback, useEffect, useRef, useState } from 'react'

/** Таймер: обратный отсчёт при limitSec, иначе — секундомер. */
export function useTimer(limitSec: number | null, onExpire?: () => void, running = true) {
  const start = useRef(performance.now())
  const [now, setNow] = useState(performance.now())
  const expired = useRef(false)
  const cb = useRef(onExpire)
  cb.current = onExpire
  useEffect(() => {
    if (!running) return
    const id = setInterval(() => {
      const t = performance.now()
      setNow(t)
      if (limitSec != null && !expired.current && t - start.current >= limitSec * 1000) {
        expired.current = true
        cb.current?.()
      }
    }, 200)
    return () => clearInterval(id)
  }, [limitSec, running])
  const elapsedMs = now - start.current
  const remainingMs = limitSec == null ? null : Math.max(0, limitSec * 1000 - elapsedMs)
  const getElapsed = useCallback(() => performance.now() - start.current, [])
  return { elapsedMs, remainingMs, getElapsed }
}

export function fmtTime(ms: number) {
  const s = Math.floor(ms / 1000)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

export function useKey(handler: (e: KeyboardEvent) => void, deps: unknown[] = []) {
  useEffect(() => {
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

export function useLocalStorage<T>(key: string, initial: T) {
  const [v, setV] = useState<T>(() => {
    try {
      const s = localStorage.getItem(key)
      return s ? { ...initial, ...JSON.parse(s) } : initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(v))
  }, [key, v])
  return [v, setV] as const
}
