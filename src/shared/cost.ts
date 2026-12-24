import { COST_PER_MTOKEN } from './constants'
import type { UsageTotals } from './types'

export function estimateCostUsd(model: string, tokensIn: number, tokensOut: number): number {
  const rate = COST_PER_MTOKEN[model] ?? COST_PER_MTOKEN.default
  const cost = (tokensIn / 1_000_000) * rate.in + (tokensOut / 1_000_000) * rate.out
  return Math.round(cost * 1e6) / 1e6
}

export function emptyTotals(): UsageTotals {
  return { requests: 0, tokensIn: 0, tokensOut: 0, audioSeconds: 0, estimatedCostUsd: 0 }
}

export function addUsage(
  base: UsageTotals,
  delta: { model: string; tokensIn: number; tokensOut: number; audioSeconds?: number }
): UsageTotals {
  return {
    requests: base.requests + 1,
    tokensIn: base.tokensIn + delta.tokensIn,
    tokensOut: base.tokensOut + delta.tokensOut,
    audioSeconds: base.audioSeconds + (delta.audioSeconds ?? 0),
    estimatedCostUsd:
      Math.round((base.estimatedCostUsd + estimateCostUsd(delta.model, delta.tokensIn, delta.tokensOut)) * 1e6) / 1e6
  }
}

/** Rough token estimate when a provider does not report usage. ~4 chars/token. */
export function estimateTokens(text: string): number {
  if (!text) return 0
  return Math.max(1, Math.ceil(text.length / 4))
}
