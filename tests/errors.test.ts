import { describe, it, expect } from 'vitest'
import { classifyError, makeError, redact } from '@shared/errors'

describe('error classification', () => {
  it('maps 401 to INVALID_KEY', () => {
    expect(classifyError(new Error('x'), 401).code).toBe('INVALID_KEY')
  })
  it('maps 429 to RATE_LIMITED and marks retryable', () => {
    const e = classifyError(new Error('x'), 429)
    expect(e.code).toBe('RATE_LIMITED')
    expect(e.retryable).toBe(true)
  })
  it('maps quota messages to QUOTA_EXHAUSTED', () => {
    expect(classifyError(new Error('RESOURCE_EXHAUSTED: quota')).code).toBe('QUOTA_EXHAUSTED')
  })
  it('maps DNS failures', () => {
    expect(classifyError(new Error('getaddrinfo ENOTFOUND api')).code).toBe('DNS')
  })
  it('maps network failures', () => {
    expect(classifyError(new Error('fetch failed')).code).toBe('NETWORK')
  })
  it('maps abort to CANCELLED', () => {
    expect(classifyError(new Error('The operation was aborted')).code).toBe('CANCELLED')
  })
  it('insufficient credits is not retryable', () => {
    expect(makeError('INSUFFICIENT_CREDITS').retryable).toBe(false)
  })
})

describe('redaction', () => {
  it('redacts Google/OpenAI/Groq keys and bearer tokens', () => {
    expect(redact('key AIzaSyAbcdef123456789 secret')).not.toContain('AIzaSyAbcdef')
    expect(redact('Authorization: Bearer abc.def-123')).toContain('Bearer ***')
    expect(redact('sk-abcdefgh12345')).toContain('sk-***')
    expect(redact('gsk_abcdefgh1234')).toContain('gsk_***')
  })
})
