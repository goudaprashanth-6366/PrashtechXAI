import type { AIModel, ConnectionTestResult, ProviderId } from '@shared/types'
import { classifyError, makeError, parseRetryAfter } from '@shared/errors'
import { estimateTokens } from '@shared/cost'
import { KNOWN_PAID_MODELS } from '@shared/constants'
import type { AIProvider, GenerateOptions, GenerateResult } from './types'

interface Config {
  id: ProviderId
  label: string
  baseUrl: string
  fallbackModels: AIModel[]
}

/**
 * Factory for OpenAI-compatible Chat Completions providers (OpenAI, Groq).
 * Streaming is parsed from Server-Sent Events.
 */
export function makeOpenAICompatible(cfg: Config): AIProvider {
  async function fetchModels(key: string): Promise<AIModel[]> {
    const res = await fetch(`${cfg.baseUrl}/models`, {
      headers: { Authorization: `Bearer ${key}` }
    })
    if (!res.ok) throw classifyError(new Error(`status ${res.status}`), res.status)
    const json = (await res.json()) as { data?: { id: string }[] }
    const ids = (json.data ?? []).map((d) => d.id)
    return ids.map((id) => {
      const known = cfg.fallbackModels.find((m) => m.id === id)
      return (
        known ?? {
          id,
          label: id,
          provider: cfg.id,
          freeTier: cfg.id === 'groq', // Groq dev tier is free; OpenAI is paid.
          supportsImages: /gpt-4o|vision|4\.1/.test(id),
          supportsAudio: false
        }
      )
    })
  }

  return {
    id: cfg.id,
    requiresKey: true,

    async listModels(key): Promise<AIModel[]> {
      if (!key) return cfg.fallbackModels
      try {
        const models = await fetchModels(key)
        return models.length ? models : cfg.fallbackModels
      } catch {
        return cfg.fallbackModels
      }
    },

    async test(key): Promise<ConnectionTestResult> {
      const started = Date.now()
      if (!key) return { ok: false, provider: cfg.id, message: makeError('MISSING_KEY').message, code: 'MISSING_KEY' }
      try {
        const models = await fetchModels(key)
        return {
          ok: true,
          provider: cfg.id,
          latencyMs: Date.now() - started,
          message: `Connected to ${cfg.label}. ${models.length} model(s) available.`,
          models
        }
      } catch (e) {
        const err = classifyError(e)
        return { ok: false, provider: cfg.id, message: err.message, code: err.code }
      }
    },

    async generate(key, opts: GenerateOptions): Promise<GenerateResult> {
      if (!key) throw makeError('MISSING_KEY')
      const messages: any[] = []
      if (opts.system) messages.push({ role: 'system', content: opts.system })
      for (const m of opts.messages) {
        if (m.images?.length) {
          messages.push({
            role: m.role,
            content: [
              { type: 'text', text: m.content },
              ...m.images.map((img) => ({
                type: 'image_url',
                image_url: { url: `data:${img.mimeType};base64,${img.data}` }
              }))
            ]
          })
        } else {
          messages.push({ role: m.role, content: m.content })
        }
      }

      let res: Response
      try {
        res = await fetch(`${cfg.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
          body: JSON.stringify({ model: opts.model, messages, max_tokens: opts.maxTokens, stream: true }),
          signal: opts.signal
        })
      } catch (e) {
        if (opts.signal.aborted) throw makeError('CANCELLED')
        throw classifyError(e)
      }
      if (!res.ok || !res.body) {
        const body = await res.text().catch(() => '')
        const retryAfter = parseRetryAfter(res.headers.get('retry-after'))
        throw classifyError(new Error(body || `status ${res.status}`), res.status, retryAfter)
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let acc = ''
      let tokensIn = 0
      let tokensOut = 0
      try {
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          if (opts.signal.aborted) throw makeError('CANCELLED')
          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() ?? ''
          for (const line of lines) {
            const trimmed = line.trim()
            if (!trimmed.startsWith('data:')) continue
            const payload = trimmed.slice(5).trim()
            if (payload === '[DONE]') continue
            try {
              const obj = JSON.parse(payload)
              const delta = obj.choices?.[0]?.delta?.content
              if (delta) {
                acc += delta
                opts.onDelta(delta)
              }
              if (obj.usage) {
                tokensIn = obj.usage.prompt_tokens ?? tokensIn
                tokensOut = obj.usage.completion_tokens ?? tokensOut
              }
            } catch {
              /* ignore keep-alive / partial */
            }
          }
        }
      } catch (e) {
        if (opts.signal.aborted) throw makeError('CANCELLED')
        throw classifyError(e)
      }
      if (!tokensIn) tokensIn = opts.messages.reduce((n, m) => n + estimateTokens(m.content), 0)
      if (!tokensOut) tokensOut = estimateTokens(acc)
      return { tokensIn, tokensOut }
    }
  }
}

export const openaiProvider = makeOpenAICompatible({
  id: 'openai',
  label: 'OpenAI',
  baseUrl: 'https://api.openai.com/v1',
  fallbackModels: KNOWN_PAID_MODELS.filter((m) => m.provider === 'openai')
})

export const groqProvider = makeOpenAICompatible({
  id: 'groq',
  label: 'Groq',
  baseUrl: 'https://api.groq.com/openai/v1',
  fallbackModels: KNOWN_PAID_MODELS.filter((m) => m.provider === 'groq')
})
