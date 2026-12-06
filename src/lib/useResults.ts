import { useEffect, useState } from 'react'
import type { RunResult } from '../trainers/types'
import { allResults, onDataChange } from './storage'

export function useResults() {
  const [rs, setRs] = useState<RunResult[] | null>(null)
  useEffect(() => {
    const load = () => { allResults().then(setRs) }
    load()
    const off = onDataChange(load)
    return () => { off() }
  }, [])
  return rs
}
