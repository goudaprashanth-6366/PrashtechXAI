import type { AIModel, ProviderId } from './types'
import { GEMINI_FREE_PREFIXES, KNOWN_FREE_MODELS, KNOWN_PAID_MODELS } from './constants'

/**
 * Decide whether a model id is free-tier eligible.
 * Policy: unknown => NOT free. We only trust explicit prefixes / registry.
 */
export function isFreeModel(provider: ProviderId, modelId: string): boolean {
  const id = modelId.toLowerCase()
  const known = [...KNOWN_FREE_MODELS, ...KNOWN_PAID_MODELS].find(
    (m) => m.provider === provider && m.id.toLowerCase() === id
  )
  if (known) return known.freeTier
  if (provider === 'gemini') {
    return GEMINI_FREE_PREFIXES.some((p) => id.startsWith(p))
  }
  if (provider === 'ollama') return true // local models cost nothing
  return false
}

/**
 * Free Mode enforcement: when freeMode is on, selecting a non-free model is
 * rejected. This is the single gate that guarantees we never silently use a
 * paid model or activate paid billing.
 */
export function assertAllowed(
  freeMode: boolean,
  provider: ProviderId,
  modelId: string
): { allowed: true } | { allowed: false; reason: string } {
  if (!freeMode) return { allowed: true }
  if (isFreeModel(provider, modelId)) return { allowed: true }
  return {
    allowed: false,
    reason: `Free Mode is ON: "${modelId}" is not verified free-tier. Pick a free model or disable Free Mode in Settings.`
  }
}

/** Filter a model list for display given Free Mode. */
export function filterForFreeMode(models: AIModel[], freeMode: boolean): AIModel[] {
  if (!freeMode) return models
  return models.filter((m) => m.freeTier)
}

/** Tag discovered Gemini models with verified free eligibility. */
export function annotateGeminiModel(id: string): AIModel {
  const known = KNOWN_FREE_MODELS.find((m) => m.id === id)
  if (known) return known
  const free = isFreeModel('gemini', id)
  const lower = id.toLowerCase()
  return {
    id,
    label: id,
    provider: 'gemini',
    freeTier: free,
    supportsImages: lower.includes('flash') || lower.includes('pro'),
    supportsAudio: lower.includes('flash') || lower.includes('pro'),
    note: free ? 'Free-tier eligible.' : 'May incur charges — hidden while Free Mode is on.'
  }
}
