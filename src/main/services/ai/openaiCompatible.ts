import type { AIModel, ConnectionTestResult, ProviderId } from '@shared/types'
import { classifyError, makeError, parseRetryAfter } from '@shared/errors'
import { estimateTokens } from '@shared/cost'
import { isFreeModel, classifyModelKind } from '@shared/freeTier'
import { createReasoningFilter } from '@shared/reasoning'
import { KNOWN_FREE_MODELS, KNOWN_PAID_MODELS } from '@shared/constants'
import type { AIProvider, GenerateOptions, GenerateResult } from './types'

interface Config {
  id: ProviderId
  label: string
  baseUrl: string
  fallbackModels: AIModel[]
}

/** Only chat-capable models can serve the generation features. */
const isChat = (m: AIModel): boolean => (m.kind ?? 'chat') === 'chat'

/** Models that emit chain-of-thought (reasoning) which must be kept out of the answer. */
const isReasoningModel = (id: string): boolean => /gpt-oss|deepseek|qwen|reasoning|\br1\b|o1|o3/i.test(id)

/**
 * Factory for OpenAI-compatible Chat Completions providers (OpenAI, Groq).
 * Streaming is parsed from Server-Sent Events.
 */
export function makeOpenAICompatible(cfg: Config): AIProvider {
  /**
   * Discover every model the key exposes, annotated with capability class and
   * free-tier eligibility. Free-tier eligibility comes from the SHARED
   * isFreeModel() rule — the exact same check the backend Free Mode gate uses —
   * so the dropdown and the gate can never disagree.
   */
  async function fetchAllModels(key: string): Promise<AIModel[]> {
    const res = await fetch(`${cfg.baseUrl}/models`, {
      headers: { Authorization: `Bearer ${key}` }
    })
    if (!res.ok) throw classifyError(new Error(`status ${res.status}`), res.status)
    const json = (await res.json()) as { data?: { id: string }[] }
    const ids = (json.data ?? []).map((d) => d.id)
    return ids.map((id) => {
      const known = cfg.fallbackModels.find((m) => m.id === id)
      const kind = classifyModelKind(id)
      return {
        ...(known ?? {
          id,
          label: id,
          provider: cfg.id,
          supportsImages: /gpt-4o|vision|4\.1|scout|maverick/.test(id),
          supportsAudio: kind === 'transcription'
        }),
        kind,
        // Always derive free-tier from the shared rule (single source of truth).
        freeTier: isFreeModel(cfg.id, id)
      }
    })
  }

  /** Chat models only, free-tier first — what the model pickers should offer. */
  async function fetchChatModels(key: string): Promise<AIModel[]> {
    const all = await fetchAllModels(key)
    const chat = all.filter(isChat)
    return chat.sort((a, b) => Number(b.freeTier) - Number(a.freeTier) || a.id.localeCompare(b.id))
  }

  return {
    id: cfg.id,
    requiresKey: true,

    async listModels(key): Promise<AIModel[]> {
      if (!key) return cfg.fallbackModels.filter(isChat)
      try {
        const models = await fetchChatModels(key)
        return models.length ? models : cfg.fallbackModels.filter(isChat)
      } catch {
        return cfg.fallbackModels.filter(isChat)
      }
    },

    async test(key): Promise<ConnectionTestResult> {
      const started = Date.now()
      if (!key) return { ok: false, provider: cfg.id, message: makeError('MISSING_KEY').message, code: 'MISSING_KEY' }
      try {
        const all = await fetchAllModels(key)
        const chat = all.filter(isChat)
        // Verify actual answer generation against an available free chat model.
        const ping = chat.find((m) => m.freeTier) ?? chat[0]
        if (ping) {
          const r = await fetch(`${cfg.baseUrl}/chat/completions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
            body: JSON.stringify({ model: ping.id, messages: [{ role: 'user', content: 'ping' }], max_tokens: 1 })
          })
          if (!r.ok) {
            const body = await r.text().catch(() => '')
            const retryAfter = parseRetryAfter(r.headers.get('retry-after'))
            throw classifyError(new Error(body || `status ${r.status}`), r.status, retryAfter)
          }
        }
        const freeChat = chat.filter((m) => m.freeTier).length
        return {
          ok: true,
          provider: cfg.id,
          latencyMs: Date.now() - started,
          message: ping
            ? `Connected to ${cfg.label}. ${chat.length} chat model(s) available (${freeChat} free-tier).`
            : `Connected to ${cfg.label}, but no chat models are available for this key.`,
          models: chat.length ? chat : cfg.fallbackModels.filter(isChat)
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

      // For Groq reasoning models (e.g. GPT-OSS), ask the API to separate the
      // chain-of-thought into message.reasoning instead of embedding it (as
      // <think>…</think>) in the answer. This is the primary fix for reasoning —
      // often in another language — leaking into the visible response.
      const reasoningParams =
        cfg.id === 'groq' && isReasoningModel(opts.model) ? { reasoning_format: 'parsed' } : {}

      let res: Response
      try {
        res = await fetch(`${cfg.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
          body: JSON.stringify({ model: opts.model, messages, max_tokens: opts.maxTokens, stream: true, ...reasoningParams }),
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
      // Defensively strip any reasoning that still leaks into the content stream
      // (e.g. <think>…</think>) across chunk boundaries.
      const filter = createReasoningFilter((text) => {
        acc += text
        opts.onDelta(text)
      })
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
              // Ignore delta.reasoning (separated chain-of-thought) entirely;
              // only the visible answer content is streamed to the user.
              const delta = obj.choices?.[0]?.delta?.content
              if (delta) filter.push(delta)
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
      filter.finalize()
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
  // Groq's free-tier chat models live in the verified free registry.
  fallbackModels: KNOWN_FREE_MODELS.filter((m) => m.provider === 'groq')
})
