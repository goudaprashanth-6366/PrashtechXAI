import { describe, it, expect } from 'vitest'
import {
  isFreeModel,
  assertAllowed,
  filterForFreeMode,
  classifyModelKind,
  annotateGeminiModel,
  reconcileModel
} from '@shared/freeTier'
import { classifyError } from '@shared/errors'
import { KNOWN_FREE_MODELS } from '@shared/constants'
import type { AIModel } from '@shared/types'

describe('Groq free-tier validation (the reported bug)', () => {
  it('treats GPT-OSS 20B and 120B as free-tier eligible', () => {
    expect(isFreeModel('groq', 'openai/gpt-oss-20b')).toBe(true)
    expect(isFreeModel('groq', 'openai/gpt-oss-120b')).toBe(true)
  })

  it('does NOT block GPT-OSS 20B when Free Mode is on (the exact failure)', () => {
    const res = assertAllowed(true, 'groq', 'openai/gpt-oss-20b')
    expect(res.allowed).toBe(true)
  })

  it('treats current Groq Llama chat models as free', () => {
    expect(isFreeModel('groq', 'llama-3.3-70b-versatile')).toBe(true)
    expect(isFreeModel('groq', 'llama-3.1-8b-instant')).toBe(true)
  })

  it('ships GPT-OSS in the verified free registry as chat models', () => {
    const oss = KNOWN_FREE_MODELS.find((m) => m.id === 'openai/gpt-oss-20b')
    expect(oss?.freeTier).toBe(true)
    expect(oss?.kind).toBe('chat')
  })
})

describe('frontend/backend free-tier consistency (single source of truth)', () => {
  // Models as the picker would receive them: freeTier annotated via isFreeModel.
  const groqIds = ['openai/gpt-oss-20b', 'openai/gpt-oss-120b', 'llama-3.3-70b-versatile']
  const models: AIModel[] = groqIds.map((id) => ({
    id,
    label: id,
    provider: 'groq',
    freeTier: isFreeModel('groq', id),
    supportsImages: false,
    supportsAudio: false,
    kind: 'chat'
  }))

  it('every model shown as free in the picker passes the backend gate', () => {
    const shown = filterForFreeMode(models, true)
    expect(shown).toHaveLength(models.length)
    for (const m of shown) {
      expect(assertAllowed(true, 'groq', m.id).allowed).toBe(true)
    }
  })
})

describe('model-kind classification separates chat / transcription / tts / safety', () => {
  it('classifies transcription (Whisper) models', () => {
    expect(classifyModelKind('whisper-large-v3')).toBe('transcription')
    expect(classifyModelKind('whisper-large-v3-turbo')).toBe('transcription')
  })
  it('classifies text-to-speech models', () => {
    expect(classifyModelKind('playai-tts')).toBe('tts')
    expect(classifyModelKind('canopylabs/orpheus-v1-english')).toBe('tts')
  })
  it('classifies safety / guard models', () => {
    expect(classifyModelKind('meta-llama/llama-guard-4-12b')).toBe('safety')
    expect(classifyModelKind('meta-llama/llama-prompt-guard-2-22m')).toBe('safety')
  })
  it('classifies chat models (default)', () => {
    expect(classifyModelKind('openai/gpt-oss-20b')).toBe('chat')
    expect(classifyModelKind('llama-3.3-70b-versatile')).toBe('chat')
  })
})

describe('Groq auto-selection never picks a non-free / non-chat model', () => {
  const chatModels: AIModel[] = [
    { id: 'llama-3.1-8b-instant', label: 'a', provider: 'groq', freeTier: true, supportsImages: false, supportsAudio: false, kind: 'chat' },
    { id: 'openai/gpt-oss-20b', label: 'b', provider: 'groq', freeTier: true, supportsImages: false, supportsAudio: false, kind: 'chat' }
  ]
  it('keeps a valid free Groq model selected', () => {
    expect(reconcileModel(chatModels, 'openai/gpt-oss-20b', true)).toBeNull()
  })
  it('recovers to a free chat model when the stored one is gone', () => {
    expect(reconcileModel(chatModels, 'some-removed-model', true)).toBe('llama-3.1-8b-instant')
  })
})

describe('Groq rate-limit vs quota handling', () => {
  it('maps per-minute rate limits to RATE_LIMITED (retryable)', () => {
    const e = classifyError(new Error('Rate limit reached for requests per minute'), 429)
    expect(e.code).toBe('RATE_LIMITED')
    expect(e.retryable).toBe(true)
  })
  it('maps per-day exhaustion to QUOTA_EXHAUSTED', () => {
    expect(classifyError(new Error('Rate limit reached: limit of 1000 requests per day'), 429).code).toBe('QUOTA_EXHAUSTED')
  })
})

describe('Gemini classification unaffected by Groq changes', () => {
  it('still treats Gemini Flash as free and Pro as paid', () => {
    expect(annotateGeminiModel('gemini-3.5-flash').freeTier).toBe(true)
    expect(isFreeModel('gemini', 'gemini-3-pro')).toBe(false)
  })
})
