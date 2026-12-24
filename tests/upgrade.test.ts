import { describe, it, expect } from 'vitest'
import { appendSegment, finalizeUtterance, shouldFlushImmediately, UTTERANCE_SILENCE_MS } from '@shared/utterance'
import { classifyError, parseRetryAfter, parseRetryDelay } from '@shared/errors'
import { assembleContext, classifyQuestion, EMPTY_PROJECT } from '@shared/interview'
import type { ProjectDetail, ResumeProfile } from '@shared/types'

describe('utterance assembly', () => {
  it('merges fragments with spacing', () => {
    expect(appendSegment('what did you', 'use for this')).toBe('what did you use for this')
    expect(appendSegment('', 'hello')).toBe('hello')
    expect(appendSegment('hi', '')).toBe('hi')
  })
  it('flushes immediately on a question mark', () => {
    expect(shouldFlushImmediately('tell me about yourself?')).toBe(true)
  })
  it('flushes immediately on a long complete sentence', () => {
    expect(shouldFlushImmediately('I built the entire backend pipeline and the model serving layer for this.')).toBe(true)
  })
  it('does not flush a short partial', () => {
    expect(shouldFlushImmediately('and then')).toBe(false)
  })
  it('finalizes by collapsing whitespace', () => {
    expect(finalizeUtterance('  hello   world  ')).toBe('hello world')
  })
  it('has a sensible silence window', () => {
    expect(UTTERANCE_SILENCE_MS).toBeGreaterThanOrEqual(500)
  })
})

describe('quota / retry handling', () => {
  it('parses Retry-After seconds', () => {
    expect(parseRetryAfter('30')).toBe(30000)
  })
  it('returns undefined for junk', () => {
    expect(parseRetryAfter(null)).toBeUndefined()
    expect(parseRetryAfter('not-a-date')).toBeUndefined()
  })
  it('parses Google retryDelay from an error body', () => {
    expect(parseRetryDelay('{"error":{"status":"RESOURCE_EXHAUSTED","details":[{"retryDelay":"42s"}]}}')).toBe(42000)
  })
  it('attaches advised delay to a rate-limit error', () => {
    const e = classifyError(new Error('too many requests'), 429, 5000)
    expect(e.code).toBe('RATE_LIMITED')
    expect(e.retryAfterMs).toBe(5000)
  })
  it('extracts retryDelay from a quota error message', () => {
    const e = classifyError(new Error('RESOURCE_EXHAUSTED retryDelay: 12s'))
    expect(e.code).toBe('QUOTA_EXHAUSTED')
    expect(e.retryAfterMs).toBe(12000)
  })
  it('does not attach a delay to non-retryable errors', () => {
    const e = classifyError(new Error('invalid api key'), 401, 5000)
    expect(e.retryAfterMs).toBeUndefined()
  })
})

describe('project documentation in context', () => {
  const resume: ResumeProfile = {
    id: 'r', name: 'R', fullName: 'A', headline: '', summary: '', skills: '',
    experience: '', education: '', links: '', rawText: '', createdAt: 0, updatedAt: 0
  }
  const project: ProjectDetail = {
    ...EMPTY_PROJECT,
    id: 'p',
    name: 'Alpha',
    technologies: 'Python',
    documentation: 'Deployed on Kubernetes with Helm charts',
    createdAt: 0,
    updatedAt: 0
  }
  it('includes documentation when explaining a project', () => {
    const a = classifyQuestion('Explain your Alpha project')
    const { context } = assembleContext(a, 'Explain your Alpha project', {
      resume,
      projects: [project],
      jobDescription: '',
      contexts: { resume: true, projects: true, jobDescription: false }
    })
    expect(context).toContain('Kubernetes')
  })
})
