import { describe, it, expect } from 'vitest'
import { isFreeModel, reconcileModel, annotateGeminiModel } from '@shared/freeTier'
import { classifyError } from '@shared/errors'
import { DEFAULT_MODELS, KNOWN_FREE_MODELS } from '@shared/constants'
import type { AIModel } from '@shared/types'

const m = (id: string, freeTier: boolean): AIModel => ({
  id,
  label: id,
  provider: 'gemini',
  freeTier,
  supportsImages: true,
  supportsAudio: true
})

describe('Gemini free-tier eligibility is version-agnostic', () => {
  it('treats future Flash-family models as free (3.x and beyond)', () => {
    expect(isFreeModel('gemini', 'gemini-3.5-flash')).toBe(true)
    expect(isFreeModel('gemini', 'gemini-3.1-flash-lite')).toBe(true)
    expect(isFreeModel('gemini', 'gemini-flash-latest')).toBe(true)
    expect(isFreeModel('gemini', 'gemini-flash-lite-latest')).toBe(true)
  })

  it('treats Pro / Ultra tiers as paid regardless of version', () => {
    expect(isFreeModel('gemini', 'gemini-3-pro')).toBe(false)
    expect(isFreeModel('gemini', 'gemini-3.5-pro-preview')).toBe(false)
    expect(isFreeModel('gemini', 'gemini-ultra')).toBe(false)
  })

  it('annotates discovered Flash models free and Pro models paid', () => {
    expect(annotateGeminiModel('gemini-3.5-flash').freeTier).toBe(true)
    expect(annotateGeminiModel('gemini-3-pro').freeTier).toBe(false)
  })

  it('no longer ships the retired gemini-2.0-flash as the default', () => {
    expect(DEFAULT_MODELS.gemini).toBe('gemini-flash-latest')
    expect(KNOWN_FREE_MODELS.find((k) => k.id === 'gemini-2.0-flash')).toBeUndefined()
    // Every fallback model must be verified free-tier.
    expect(KNOWN_FREE_MODELS.every((k) => k.freeTier)).toBe(true)
  })
})

describe('reconcileModel auto-selects an available verified free model', () => {
  const available = [m('gemini-3.5-flash', true), m('gemini-3.1-flash-lite', true), m('gemini-3-pro', false)]

  it('switches away from a retired model to the first free model', () => {
    expect(reconcileModel(available, 'gemini-2.0-flash', true)).toBe('gemini-3.5-flash')
  })

  it('keeps the current model when it is still available and allowed', () => {
    expect(reconcileModel(available, 'gemini-3.1-flash-lite', true)).toBeNull()
  })

  it('switches away from a paid model while Free Mode is on', () => {
    expect(reconcileModel(available, 'gemini-3-pro', true)).toBe('gemini-3.5-flash')
  })

  it('NEVER auto-selects a paid model (keeps current if no free available)', () => {
    const onlyPaid = [m('gemini-3-pro', false)]
    expect(reconcileModel(onlyPaid, 'gemini-2.0-flash', true)).toBeNull()
  })

  it('keeps current selection when discovery returned nothing (offline)', () => {
    expect(reconcileModel([], 'gemini-2.0-flash', true)).toBeNull()
  })

  it('allows a paid current model when Free Mode is off and it is available', () => {
    expect(reconcileModel(available, 'gemini-3-pro', false)).toBeNull()
  })
})

describe('retired/unavailable models are classified separately', () => {
  it('maps a 404 to MODEL_UNAVAILABLE', () => {
    expect(classifyError(new Error('whatever'), 404).code).toBe('MODEL_UNAVAILABLE')
  })

  it('maps the Gemini "is not found ... not supported" message to MODEL_UNAVAILABLE', () => {
    const msg = 'models/gemini-2.0-flash is not found for API version v1beta, or is not supported for generateContent.'
    expect(classifyError(new Error(msg)).code).toBe('MODEL_UNAVAILABLE')
  })

  it('keeps quota separate from rate limiting even on HTTP 429', () => {
    expect(classifyError(new Error('RESOURCE_EXHAUSTED: quota exceeded'), 429).code).toBe('QUOTA_EXHAUSTED')
    expect(classifyError(new Error('too many requests'), 429).code).toBe('RATE_LIMITED')
  })

  it('keeps invalid-credential classification separate', () => {
    expect(classifyError(new Error('API key not valid'), 400).code).toBe('INVALID_KEY')
  })
})
