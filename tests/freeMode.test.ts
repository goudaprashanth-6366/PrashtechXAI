import { describe, it, expect } from 'vitest'
import { assertAllowed, filterForFreeMode, isFreeModel, annotateGeminiModel } from '@shared/freeTier'
import type { AIModel } from '@shared/types'

describe('Free Mode enforcement', () => {
  it('treats known Gemini Flash models as free', () => {
    expect(isFreeModel('gemini', 'gemini-2.0-flash')).toBe(true)
    expect(isFreeModel('gemini', 'gemini-1.5-flash')).toBe(true)
  })

  it('treats unknown models as NOT free (never assume free)', () => {
    expect(isFreeModel('gemini', 'gemini-9-ultra-mega')).toBe(false)
    expect(isFreeModel('openai', 'some-unknown-model')).toBe(false)
  })

  it('treats Gemini Pro as paid', () => {
    expect(isFreeModel('gemini', 'gemini-2.5-pro')).toBe(false)
  })

  it('treats all local Ollama models as free', () => {
    expect(isFreeModel('ollama', 'anything')).toBe(true)
  })

  it('blocks a paid model when Free Mode is on', () => {
    const res = assertAllowed(true, 'gemini', 'gemini-2.5-pro')
    expect(res.allowed).toBe(false)
  })

  it('allows a free model when Free Mode is on', () => {
    expect(assertAllowed(true, 'gemini', 'gemini-2.0-flash').allowed).toBe(true)
  })

  it('allows any model when Free Mode is off', () => {
    expect(assertAllowed(false, 'gemini', 'gemini-2.5-pro').allowed).toBe(true)
    expect(assertAllowed(false, 'openai', 'gpt-4o').allowed).toBe(true)
  })

  it('filters a model list to free-only when Free Mode is on', () => {
    const models: AIModel[] = [
      { id: 'gemini-2.0-flash', label: 'f', provider: 'gemini', freeTier: true, supportsImages: true, supportsAudio: true },
      { id: 'gemini-2.5-pro', label: 'p', provider: 'gemini', freeTier: false, supportsImages: true, supportsAudio: true }
    ]
    expect(filterForFreeMode(models, true)).toHaveLength(1)
    expect(filterForFreeMode(models, false)).toHaveLength(2)
  })

  it('annotates discovered Gemini models with correct eligibility', () => {
    expect(annotateGeminiModel('gemini-2.0-flash-001').freeTier).toBe(true)
    expect(annotateGeminiModel('gemini-2.5-pro-latest').freeTier).toBe(false)
  })
})
