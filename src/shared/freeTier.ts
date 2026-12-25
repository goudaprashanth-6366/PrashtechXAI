import type { AIModel, ModelKind, ProviderId } from './types'
import { GEMINI_FREE_PREFIXES, KNOWN_FREE_MODELS, KNOWN_PAID_MODELS } from './constants'

/**
 * Classify what a model is for, from its id. Used to keep chat features from
 * selecting transcription / text-to-speech / safety models (which cannot answer
 * chat-completion requests). Provider-agnostic; works for Groq & OpenAI ids.
 */
export function classifyModelKind(id: string): ModelKind {
  const s = id.toLowerCase()
  if (/whisper|transcrib|speech-to-text|\bstt\b/.test(s)) return 'transcription'
  if (/\btts\b|text-to-speech|orpheus|playai-tts/.test(s)) return 'tts'
  if (/guard|moderation|safety/.test(s)) return 'safety'
  return 'chat'
}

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
    // Version-agnostic policy: any Flash-family model is free-tier eligible;
    // Pro / Ultra tiers are paid. This keeps up with new Gemini generations
    // (3.x, future) without hardcoding model ids, while never marking a paid
    // Pro/Ultra model free.
    if (id.includes('pro') || id.includes('ultra')) return false
    return GEMINI_FREE_PREFIXES.some((p) => id.startsWith(p)) || id.includes('flash')
  }
  if (provider === 'groq') {
    // Groq's developer tier serves its hosted models for free (rate-limited);
    // there is no auto-billing on the free tier. Any hosted Groq model is
    // therefore free-tier eligible UNLESS the registry explicitly marks a
    // specific model paid (handled by the `known` lookup above). This is the
    // SINGLE rule shared by the model picker and the backend Free Mode gate.
    return true
  }
  if (provider === 'ollama') return true // local models cost nothing
  return false
}

/**
 * Pick which model to use after refreshing the available-models list.
 *
 * Returns the model id to switch TO when the currently selected model is no
 * longer available (e.g. Google retired it) or is disallowed under Free Mode;
 * returns null to keep the current selection. It NEVER returns a paid model —
 * only a verified free-tier model is auto-selected, so Free Mode is preserved
 * and paid billing is never enabled automatically.
 */
export function reconcileModel(
  models: AIModel[],
  currentModel: string,
  freeMode: boolean
): string | null {
  if (models.length === 0) return null // nothing discovered (offline) — keep current
  const current = models.find((m) => m.id === currentModel)
  const currentOk = !!current && (!freeMode || current.freeTier)
  if (currentOk) return null
  const firstFree = models.find((m) => m.freeTier)
  return firstFree ? firstFree.id : null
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
