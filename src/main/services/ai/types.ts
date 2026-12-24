import type { AIModel, ChatRole, ConnectionTestResult, ProviderId, ResponseLength } from '@shared/types'

export interface GenMessage {
  role: ChatRole
  content: string
  images?: { mimeType: string; data: string }[]
}

export interface GenerateOptions {
  model: string
  system?: string
  messages: GenMessage[]
  maxTokens: number
  signal: AbortSignal
  onDelta: (text: string) => void
}

export interface GenerateResult {
  tokensIn: number
  tokensOut: number
}

export interface AIProvider {
  id: ProviderId
  requiresKey: boolean
  listModels(key: string | null): Promise<AIModel[]>
  test(key: string | null): Promise<ConnectionTestResult>
  generate(key: string | null, opts: GenerateOptions): Promise<GenerateResult>
}

export const RESPONSE_STYLE: Record<ResponseLength, string> = {
  short: 'Answer concisely in 1-3 sentences unless code is required.',
  balanced: 'Answer clearly and completely, but avoid unnecessary padding.',
  detailed: 'Answer thoroughly with structure, examples and explanations where helpful.'
}
