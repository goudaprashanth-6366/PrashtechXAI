import type { ConnectionState, ProviderId, UsageSnapshot, UsageTotals } from '@shared/types'
import { addUsage, emptyTotals, estimateCostUsd } from '@shared/cost'
import { usageRepo } from './database'
import { getSettings } from './settings'

// Per-run (since app launch) accumulator, reset on demand.
let sessionTotals: UsageTotals = emptyTotals()

export function recordUsage(entry: {
  provider: ProviderId
  model: string
  tokensIn: number
  tokensOut: number
  audioSeconds?: number
}): void {
  const costUsd = estimateCostUsd(entry.model, entry.tokensIn, entry.tokensOut)
  usageRepo.log({
    provider: entry.provider,
    model: entry.model,
    tokensIn: entry.tokensIn,
    tokensOut: entry.tokensOut,
    audioSeconds: entry.audioSeconds ?? 0,
    costUsd
  })
  sessionTotals = addUsage(sessionTotals, entry)
}

export function resetSession(): void {
  sessionTotals = emptyTotals()
}

function startOfToday(): number {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

function startOfMonth(): number {
  const d = new Date()
  d.setDate(1)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export function snapshot(connection: ConnectionState): UsageSnapshot {
  const settings = getSettings()
  const today = usageRepo.totalsSince(startOfToday())
  const month = usageRepo.totalsSince(startOfMonth())
  const budget = settings.sessionBudgetUsd
  return {
    provider: settings.provider,
    model: settings.model,
    connection,
    freeMode: settings.freeMode,
    session: sessionTotals,
    today,
    month,
    sessionBudgetUsd: budget,
    overBudget: budget > 0 && sessionTotals.estimatedCostUsd > budget
  }
}
