import { GoogleGenAI } from '@google/genai'
import type { AIModel, ConnectionTestResult } from '@shared/types'
import { classifyError, makeError } from '@shared/errors'
import { estimateTokens } from '@shared/cost'
import { annotateGeminiModel } from '@shared/freeTier'
import { KNOWN_FREE_MODELS } from '@shared/constants'
import type { AIProvider, GenerateOptions, GenerateResult } from './types'

function client(key: string): GoogleGenAI {
  return new GoogleGenAI({ apiKey: key })
}

export const geminiProvider: AIProvider = {
  id: 'gemini',
  requiresKey: true,

  async listModels(key): Promise<AIModel[]> {
    if (!key) return KNOWN_FREE_MODELS
    try {
      const ai = client(key)
      const out: AIModel[] = []
      const pager = await ai.models.list()
      for await (const m of pager) {
        const actions: string[] = (m as any).supportedActions ?? (m as any).supportedGenerationMethods ?? []
        const supportsGenerate = actions.length === 0 || actions.some((a) => a.toLowerCase().includes('generatecontent'))
        if (!supportsGenerate) continue
        const id = String(m.name ?? '').replace(/^models\//, '')
        if (!id.startsWith('gemini')) continue
        out.push(annotateGeminiModel(id))
      }
      // Ensure the known free models are always present even if discovery misses them.
      for (const known of KNOWN_FREE_MODELS) {
        if (!out.find((o) => o.id === known.id)) out.push(known)
      }
      return out.sort((a, b) => Number(b.freeTier) - Number(a.freeTier) || a.id.localeCompare(b.id))
    } catch (e) {
      // Degrade to the verified free registry if discovery fails.
      return KNOWN_FREE_MODELS
    }
  },

  async test(key): Promise<ConnectionTestResult> {
    const started = Date.now()
    if (!key) return { ok: false, provider: 'gemini', message: makeError('MISSING_KEY').message, code: 'MISSING_KEY' }
    try {
      const ai = client(key)
      await ai.models.generateContent({
        model: 'gemini-2.0-flash',
        contents: 'ping'
      })
      const models = await this.listModels(key)
      return {
        ok: true,
        provider: 'gemini',
        latencyMs: Date.now() - started,
        message: `Connected to Google Gemini. ${models.filter((m) => m.freeTier).length} free model(s) available.`,
        models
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
        if (t) {
          acc += t
          opts.onDelta(t)
        }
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
    if (!tokensIn) tokensIn = opts.messages.reduce((n, m) => n + estimateTokens(m.content), 0)
    if (!tokensOut) tokensOut = estimateTokens(acc)
    return { tokensIn, tokensOut }
  }
}
