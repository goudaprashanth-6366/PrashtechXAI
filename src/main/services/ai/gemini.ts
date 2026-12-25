import { GoogleGenAI } from '@google/genai'
import type { AIModel, ConnectionTestResult } from '@shared/types'
import { classifyError, makeError } from '@shared/errors'
import { estimateTokens } from '@shared/cost'
import { annotateGeminiModel } from '@shared/freeTier'
import { createReasoningFilter } from '@shared/reasoning'
import { KNOWN_FREE_MODELS } from '@shared/constants'
import type { AIProvider, GenerateOptions, GenerateResult } from './types'

function client(key: string): GoogleGenAI {
  return new GoogleGenAI({ apiKey: key })
}

/**
 * Discover the models actually available to this API key that support content
 * generation. Throws on auth/network/quota errors so callers (e.g. the
 * connection test) can classify the failure. No model ids are hardcoded — the
 * list reflects exactly what Google currently offers for the key, so retired
 * models (e.g. gemini-2.0-flash after its 2026 shutdown) simply disappear.
 */
async function discoverModels(key: string): Promise<AIModel[]> {
  const ai = client(key)
  const out: AIModel[] = []
  const pager = await ai.models.list()
  for await (const m of pager) {
    const actions: string[] = (m as any).supportedActions ?? (m as any).supportedGenerationMethods ?? []
    // Only surface models that can generate content (exclude embeddings, etc.).
    const supportsGenerate = actions.length === 0 || actions.some((a) => a.toLowerCase().includes('generatecontent'))
    if (!supportsGenerate) continue
    const id = String(m.name ?? '').replace(/^models\//, '')
    if (!id.startsWith('gemini')) continue
    out.push(annotateGeminiModel(id))
  }
  // Sort: free-tier first, then alphabetical.
  return out.sort((a, b) => Number(b.freeTier) - Number(a.freeTier) || a.id.localeCompare(b.id))
}

export const geminiProvider: AIProvider = {
  id: 'gemini',
  requiresKey: true,

  async listModels(key): Promise<AIModel[]> {
    if (!key) return KNOWN_FREE_MODELS
    try {
      const discovered = await discoverModels(key)
      // Use exactly what the account exposes. Only fall back to the known-free
      // registry when discovery returns nothing usable (so the UI is never empty).
      return discovered.length > 0 ? discovered : KNOWN_FREE_MODELS
    } catch {
      // Discovery failed (offline / transient) — degrade to the verified free registry.
      return KNOWN_FREE_MODELS
    }
  },

  async test(key): Promise<ConnectionTestResult> {
    const started = Date.now()
    if (!key) return { ok: false, provider: 'gemini', message: makeError('MISSING_KEY').message, code: 'MISSING_KEY' }
    try {
      // Validates the key AND returns the real available models (no hardcoded id).
      const models = await discoverModels(key)
      // Confirm generation works against a currently-available verified free model.
      const ping = models.find((m) => m.freeTier) ?? models[0]
      if (ping) {
        await client(key).models.generateContent({ model: ping.id, contents: 'ping' })
      }
      const freeCount = models.filter((m) => m.freeTier).length
      return {
        ok: true,
        provider: 'gemini',
        latencyMs: Date.now() - started,
        message: ping
          ? `Connected to Google Gemini. ${freeCount} free model(s) available.`
          : 'Connected to Google Gemini, but no content-generation models are available for this key.',
        models: models.length > 0 ? models : KNOWN_FREE_MODELS
      }
    } catch (e) {
      const err = classifyError(e)
      return { ok: false, provider: 'gemini', message: err.message, code: err.code }
    }
  },

  async generate(key, opts: GenerateOptions): Promise<GenerateResult> {
    if (!key) throw makeError('MISSING_KEY')
    const ai = client(key)

    const contents = opts.messages.map((m) => {
      const parts: any[] = [{ text: m.content }]
      for (const img of m.images ?? []) {
        parts.push({ inlineData: { mimeType: img.mimeType, data: img.data } })
      }
      return { role: m.role === 'assistant' ? 'model' : 'user', parts }
    })

    let tokensIn = 0
    let tokensOut = 0
    let acc = ''
    const filter = createReasoningFilter((text) => {
      acc += text
      opts.onDelta(text)
    })
    try {
      const stream = await ai.models.generateContentStream({
        model: opts.model,
        contents,
        config: {
          maxOutputTokens: opts.maxTokens,
          ...(opts.system ? { systemInstruction: opts.system } : {})
        }
      })
      for await (const chunk of stream) {
        if (opts.signal.aborted) throw makeError('CANCELLED')
        const t = chunk.text ?? ''
        if (t) filter.push(t)
        const usage = (chunk as any).usageMetadata
        if (usage) {
          tokensIn = usage.promptTokenCount ?? tokensIn
          tokensOut = usage.candidatesTokenCount ?? tokensOut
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
