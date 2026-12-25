import type {
  AIModel,
  ConnectionTestResult,
  GenerateRequest,
  ProviderId,
  StreamEvent
} from '@shared/types'
import { assertAllowed } from '@shared/freeTier'
import { makeError } from '@shared/errors'
import { languageDirective, NO_REASONING_DIRECTIVE } from '@shared/language'
import { RESPONSE_LENGTH_TOKENS } from '@shared/constants'
import { getKey } from '../credentials'
import { geminiProvider } from './gemini'
import { openaiProvider, groqProvider } from './openaiCompatible'
import { ollamaProvider } from './ollama'
import { RESPONSE_STYLE, type AIProvider, type GenMessage } from './types'

const PROVIDERS: Record<ProviderId, AIProvider> = {
  gemini: geminiProvider,
  openai: openaiProvider,
  groq: groqProvider,
  ollama: ollamaProvider
}

export function getProvider(id: ProviderId): AIProvider {
  return PROVIDERS[id]
}

export function requiresKey(id: ProviderId): boolean {
  return PROVIDERS[id].requiresKey
}

export async function listModels(id: ProviderId): Promise<AIModel[]> {
  const cred = getKey(id)
  return PROVIDERS[id].listModels(cred?.key ?? null)
}

export async function testConnection(id: ProviderId): Promise<ConnectionTestResult> {
  const cred = getKey(id)
  return PROVIDERS[id].test(cred?.key ?? null)
}

const controllers = new Map<string, AbortController>()

export function cancel(requestId: string): void {
  controllers.get(requestId)?.abort()
  controllers.delete(requestId)
}

function buildSystemPrompt(req: GenerateRequest): string {
  const parts = [req.system?.trim() || 'You are PrashtechXAI, a helpful personal AI assistant.']
  parts.push(RESPONSE_STYLE[req.responseLength])
  // Always pin the response language (including English) so multilingual models
  // cannot drift, and keep internal reasoning out of the answer.
  parts.push(languageDirective(req.language))
  parts.push(NO_REASONING_DIRECTIVE)
  return parts.join(' ')
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Orchestrate a streaming generation. Emits StreamEvents through `emit`.
 * Enforces Free Mode, applies exponential backoff on rate limits, and supports
 * cancellation via cancel(requestId).
 */
export async function generate(req: GenerateRequest, emit: (e: StreamEvent) => void): Promise<void> {
  // --- Free Mode gate: never silently use a paid model ---
  const gate = assertAllowed(req.freeModeOnly, req.provider, req.model)
  if (!gate.allowed) {
    emit({ requestId: req.requestId, type: 'error', error: { ...makeError('PAID_BLOCKED'), message: gate.reason } })
    return
  }

  const provider = PROVIDERS[req.provider]
  const cred = getKey(req.provider)
  if (provider.requiresKey && !cred) {
    emit({ requestId: req.requestId, type: 'error', error: makeError('MISSING_KEY') })
    return
  }

  const controller = new AbortController()
  controllers.set(req.requestId, controller)

  const messages: GenMessage[] = req.messages.map((m) => ({
    role: m.role,
    content: m.content,
    images: m.attachments?.filter((a) => a.kind === 'image').map((a) => ({ mimeType: a.mimeType, data: a.data }))
  }))

  const opts = {
    model: req.model,
    system: buildSystemPrompt(req),
    messages,
    maxTokens: RESPONSE_LENGTH_TOKENS[req.responseLength],
    signal: controller.signal,
    onDelta: (text: string) => emit({ requestId: req.requestId, type: 'delta', text })
  }

  const maxAttempts = 3
  try {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const result = await provider.generate(cred?.key ?? null, opts)
        emit({ requestId: req.requestId, type: 'done', tokensIn: result.tokensIn, tokensOut: result.tokensOut })
        return
      } catch (e: any) {
        const err = e?.code ? e : makeError('UNKNOWN', String(e?.message ?? e))
        if (err.code === 'CANCELLED') {
          emit({ requestId: req.requestId, type: 'error', error: err })
          return
        }
        // Retry only transient errors, and only if not already aborted.
        if (err.retryable && attempt < maxAttempts && !controller.signal.aborted) {
          // Honor a provider-advised delay (Retry-After / retryDelay); else back off.
          const backoff = 500 * 2 ** (attempt - 1) // 500ms, 1s, 2s
          const wait = Math.min(err.retryAfterMs ?? backoff, 15_000)
          await sleep(wait)
          continue
        }
        emit({ requestId: req.requestId, type: 'error', error: err })
        return
      }
    }
  } finally {
    controllers.delete(req.requestId)
  }
}
