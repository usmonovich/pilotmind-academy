import { act, cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TRAINERS, defaultConfig } from './registry'

afterEach(cleanup)
describe('Каждый тренажёр запускается без ошибок', () => {
  for (const t of TRAINERS) {
    it(t.id, async () => {
      const onFinish = vi.fn()
      const { container } = render(<t.Run config={defaultConfig(t)} seed={12345} mode="timed" onFinish={onFinish} />)
      await act(async () => { await new Promise((r) => setTimeout(r, 30)) })
      expect(container.innerHTML.length).toBeGreaterThan(50)
    })
  }
})
