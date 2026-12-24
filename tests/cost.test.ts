import { describe, it, expect } from 'vitest'
import { addUsage, emptyTotals, estimateCostUsd, estimateTokens } from '@shared/cost'

describe('cost estimation', () => {
  it('estimates free models at $0', () => {
    expect(estimateCostUsd('gemini-2.0-flash', 1_000_000, 1_000_000)).toBe(0)
  })

  it('estimates paid models above $0', () => {
    expect(estimateCostUsd('gpt-4o', 1_000_000, 1_000_000)).toBeCloseTo(12.5, 4)
  })

  it('falls back to default rate for unknown models', () => {
    expect(estimateCostUsd('mystery-model', 1_000_000, 0)).toBe(0)
  })

  it('accumulates usage totals', () => {
    let t = emptyTotals()
    t = addUsage(t, { model: 'gpt-4o-mini', tokensIn: 1000, tokensOut: 2000 })
    t = addUsage(t, { model: 'gpt-4o-mini', tokensIn: 500, tokensOut: 500 })
    expect(t.requests).toBe(2)
    expect(t.tokensIn).toBe(1500)
    expect(t.tokensOut).toBe(2500)
    expect(t.estimatedCostUsd).toBeGreaterThan(0)
  })

  it('estimates tokens roughly from text length', () => {
    expect(estimateTokens('')).toBe(0)
    expect(estimateTokens('a'.repeat(40))).toBe(10)
  })
})
