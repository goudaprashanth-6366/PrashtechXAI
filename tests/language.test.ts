import { describe, it, expect } from 'vitest'
import { languageDirective, NO_REASONING_DIRECTIVE, DEFAULT_LANGUAGE, RESPONSE_LANGUAGES } from '@shared/language'
import { stripReasoning, createReasoningFilter } from '@shared/reasoning'
import { buildAnswerPrompt } from '@shared/interview'
import { classifyQuestion } from '@shared/interview'

describe('response-language directive', () => {
  it('defaults to English when no language is set', () => {
    expect(DEFAULT_LANGUAGE).toBe('English')
    const d = languageDirective(undefined)
    expect(d).toContain('English')
    expect(d.toLowerCase()).toContain('simple, professional')
  })

  it('always pins English explicitly (not left to the model)', () => {
    const d = languageDirective('English')
    expect(d).toContain('ENTIRE response in English')
    // Prevents earlier messages from overriding the language.
    expect(d.toLowerCase()).toContain('regardless of the language used in earlier messages')
  })

  it('pins a non-English language', () => {
    expect(languageDirective('Kannada')).toContain('Kannada')
    expect(languageDirective('Hindi')).toContain('Hindi')
  })

  it('enables detection only for explicit Auto Detect', () => {
    const d = languageDirective('Auto Detect')
    expect(d.toLowerCase()).toContain('detect the language')
    expect(d.toLowerCase()).toContain('most recent message')
  })

  it('offers English, Auto Detect, Kannada and Hindi', () => {
    for (const l of ['English', 'Auto Detect', 'Kannada', 'Hindi']) {
      expect(RESPONSE_LANGUAGES).toContain(l)
    }
  })
})

describe('interview copilot respects the language consistently', () => {
  it('pins English in the answer prompt (previously only non-English was set)', () => {
    const analysis = classifyQuestion('Tell me about yourself')
    const p = buildAnswerPrompt({ analysis, mode: 'standard', language: 'English', context: '', missing: [] })
    expect(p.system).toContain('ENTIRE response in English')
    expect(p.system).toContain(NO_REASONING_DIRECTIVE)
  })
  it('pins Kannada when selected', () => {
    const analysis = classifyQuestion('Tell me about yourself')
    const p = buildAnswerPrompt({ analysis, mode: 'standard', language: 'Kannada', context: '', missing: [] })
    expect(p.system).toContain('Kannada')
  })
})

describe('reasoning is stripped from the visible answer', () => {
  it('removes a <think> block, keeping the final answer', () => {
    expect(stripReasoning('<think>فكر بالعربية</think>Hello, world.')).toBe('Hello, world.')
  })

  it('removes reasoning that is interleaved around the answer', () => {
    expect(stripReasoning('Answer: <think>想一想</think>42')).toBe('Answer: 42')
  })

  it('leaves normal text untouched', () => {
    expect(stripReasoning('Just a normal answer with < and > symbols.')).toBe('Just a normal answer with < and > symbols.')
  })

  it('strips reasoning split across streamed chunks', () => {
    let out = ''
    const f = createReasoningFilter((t) => (out += t))
    // Simulate SSE deltas splitting the tags mid-token.
    for (const chunk of ['Hi <th', 'ink>secret rea', 'soning</thi', 'nk> there']) f.push(chunk)
    f.finalize()
    expect(out).toBe('Hi  there')
  })

  it('drops an unterminated reasoning block entirely', () => {
    let out = ''
    const f = createReasoningFilter((t) => (out += t))
    f.push('visible <think>dangling reasoning never closed')
    f.finalize()
    expect(out).toBe('visible ')
  })
})
