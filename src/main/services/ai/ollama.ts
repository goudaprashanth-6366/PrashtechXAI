import type { AIModel, ConnectionTestResult } from '@shared/types'
import { classifyError, makeError } from '@shared/errors'
import { estimateTokens } from '@shared/cost'
import type { AIProvider, GenerateOptions, GenerateResult } from './types'

const BASE = process.env.OLLAMA_HOST?.replace(/\/$/, '') || 'http://127.0.0.1:11434'

/** Local Ollama provider. No API key required; everything runs on-device (free). */
export const ollamaProvider: AIProvider = {
  id: 'ollama',
  requiresKey: false,

  async listModels(): Promise<AIModel[]> {
    try {
      const res = await fetch(`${BASE}/api/tags`)
      if (!res.ok) return []
      const json = (await res.json()) as { models?: { name: string }[] }
      return (json.models ?? []).map((m) => ({
        id: m.name,
        label: m.name,
        provider: 'ollama',
        freeTier: true,
        supportsImages: /llava|vision|bakllava/i.test(m.name),
        supportsAudio: false,
        note: 'Local model — runs on your machine at no cost.'
      }))
    } catch {
      return []
    }
  },

  async test(): Promise<ConnectionTestResult> {
    const started = Date.now()
    try {
      const models = await this.listModels(null)
      return {
        ok: true,
        provider: 'ollama',
        latencyMs: Date.now() - started,
        message: models.length
          ? `Connected to local Ollama. ${models.length} model(s) installed.`
          : 'Connected to Ollama, but no models are installed. Run e.g. "ollama pull llama3.1".',
        models
      }
    } catch (e) {
      const err = classifyError(e)
      return {
        ok: false,
        provider: 'ollama',
        message: `Could not reach Ollama at ${BASE}. Is it running? (${err.message})`,
        code: 'NETWORK'
      }
    }
  },

  async generate(_key, opts: GenerateOptions): Promise<GenerateResult> {
    const messages: any[] = []
    if (opts.system) messages.push({ role: 'system', content: opts.system })
    for (const m of opts.messages) {
      const entry: any = { role: m.role, content: m.content }
      if (m.images?.length) entry.images = m.images.map((i) => i.data)
      messages.push(entry)
    }
    let res: Response
    try {
      res = await fetch(`${BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: opts.model, messages, stream: true, options: { num_predict: opts.maxTokens } }),
        signal: opts.signal
      })
    } catch (e) {
      if (opts.signal.aborted) throw makeError('CANCELLED')
      throw classifyError(e)
    }
    if (!res.ok || !res.body) throw classifyError(new Error(`status ${res.status}`), res.status)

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
          if (!line.trim()) continue
          try {
            const obj = JSON.parse(line)
            const delta = obj.message?.content
            if (delta) {
              acc += delta
              opts.onDelta(delta)
            }
            if (obj.prompt_eval_count) tokensIn = obj.prompt_eval_count
            if (obj.eval_count) tokensOut = obj.eval_count
          } catch {
            /* ignore */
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
