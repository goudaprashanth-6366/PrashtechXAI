// Shared TypeScript contract between main, preload and renderer.
// No runtime Electron/Node imports here — safe to import from any process.

export type ProviderId = 'gemini' | 'openai' | 'groq' | 'ollama'

export type PrivacyStatus = 'supported' | 'limited' | 'unsupported' | 'unverified'

export type ConnectionState = 'connected' | 'connecting' | 'disconnected' | 'error'

export type ThemeMode = 'light' | 'dark' | 'system'

export type ResponseLength = 'short' | 'balanced' | 'detailed'

/** What a model is for. Only `chat` models can answer generation features. */
export type ModelKind = 'chat' | 'transcription' | 'tts' | 'safety'

export interface AIModel {
  id: string
  label: string
  provider: ProviderId
  /** Verified free-tier eligibility. Unknown models default to false — never assume free. */
  freeTier: boolean
  supportsImages: boolean
  supportsAudio: boolean
  /** Capability class. Defaults to 'chat' when unset. */
  kind?: ModelKind
  contextWindow?: number
  note?: string
}

export interface ProviderInfo {
  id: ProviderId
  label: string
  /** True once a usable credential (stored or env) is available. */
  configured: boolean
  /** Credential came from an environment variable rather than secure storage. */
  fromEnv: boolean
  envVar: string
  requiresKey: boolean
  connection: ConnectionState
  defaultModel: string
}

export interface ConnectionTestResult {
  ok: boolean
  provider: ProviderId
  latencyMs?: number
  message: string
  models?: AIModel[]
  code?: AppErrorCode
}

export type AppErrorCode =
  | 'INVALID_KEY'
  | 'MISSING_KEY'
  | 'KEY_REVOKED'
  | 'INSUFFICIENT_CREDITS'
  | 'QUOTA_EXHAUSTED'
  | 'RATE_LIMITED'
  | 'NETWORK'
  | 'DNS'
  | 'MODEL_UNAVAILABLE'
  | 'CANCELLED'
  | 'PAID_BLOCKED'
  | 'DB'
  | 'UNKNOWN'

export interface AppError {
  code: AppErrorCode
  message: string
  retryable: boolean
  /** Provider-advised wait before retrying (ms), from Retry-After / retryDelay. */
  retryAfterMs?: number
}

export type ChatRole = 'user' | 'assistant' | 'system'

export interface Attachment {
  kind: 'image' | 'document'
  name: string
  mimeType: string
  /** base64 (no data: prefix) for images; extracted text for documents. */
  data: string
}

export interface ChatMessage {
  id: string
  sessionId: string
  role: ChatRole
  content: string
  createdAt: number
  model?: string
  attachments?: Attachment[]
  tokensIn?: number
  tokensOut?: number
}

export type SessionKind =
  | 'chat'
  | 'live'
  | 'meeting'
  | 'coding'
  | 'interview'
  | 'screen'

export interface Session {
  id: string
  kind: SessionKind
  title: string
  provider: ProviderId
  model: string
  createdAt: number
  updatedAt: number
  messageCount: number
}

export interface GenerateRequest {
  requestId: string
  provider: ProviderId
  model: string
  sessionId?: string
  system?: string
  messages: { role: ChatRole; content: string; attachments?: Attachment[] }[]
  responseLength: ResponseLength
  language?: string
  freeModeOnly: boolean
}

export type StreamEvent =
  | { requestId: string; type: 'delta'; text: string }
  | { requestId: string; type: 'done'; tokensIn: number; tokensOut: number }
  | { requestId: string; type: 'error'; error: AppError }

export interface UsageTotals {
  requests: number
  tokensIn: number
  tokensOut: number
  audioSeconds: number
  estimatedCostUsd: number
}

export interface UsageSnapshot {
  provider: ProviderId
  model: string
  connection: ConnectionState
  freeMode: boolean
  session: UsageTotals
  today: UsageTotals
  month: UsageTotals
  sessionBudgetUsd: number
  overBudget: boolean
}

export interface PrivacyCapability {
  platform: string
  sessionType: string // x11 | wayland | win | darwin | unknown
  contentProtection: PrivacyStatus
  overlayProtected: PrivacyStatus
  notes: string[]
}

export interface PrivacyState {
  enabled: boolean
  capability: PrivacyCapability
  lastVerifiedAt?: number
}

export interface KnowledgeDoc {
  id: string
  title: string
  category: string
  mimeType: string
  sizeBytes: number
  createdAt: number
  textLength: number
}

export interface AppSettings {
  provider: ProviderId
  model: string
  freeMode: boolean
  theme: ThemeMode
  responseLength: ResponseLength
  responseLanguage: string
  audioDeviceId: string | null
  systemAudioCapture: boolean
  overlayOpacity: number
  overlayScale: number
  fontScale: number
  privacyEnabled: boolean
  dataRetentionDays: number
  launchAtStartup: boolean
  sessionBudgetUsd: number
  shortcuts: Record<ShortcutAction, string>
}

export type ShortcutAction =
  | 'toggleOverlay'
  | 'toggleMic'
  | 'askAI'
  | 'captureScreenshot'
  | 'pauseAssistant'
  | 'copyResponse'
  | 'emergencyHide'
  | 'openDashboard'

export interface ShortcutConflict {
  action: ShortcutAction
  accelerator: string
  conflictsWith: ShortcutAction | 'system'
}

export interface SystemStatus {
  appVersion: string
  platform: string
  arch: string
  electron: string
  node: string
  sessionType: string
}

// ---- Resume & Project knowledge (Real-Time Answer Engine) ----
export interface ResumeProfile {
  id: string
  name: string // label, e.g. "My Resume 2026"
  fullName: string
  headline: string
  summary: string
  skills: string
  experience: string
  education: string
  links: string
  rawText: string // full extracted resume text
  createdAt: number
  updatedAt: number
}

export interface ProjectDetail {
  id: string
  name: string
  introduction: string
  problemStatement: string
  objectives: string
  technologies: string
  architecture: string
  implementation: string
  contribution: string
  challenges: string
  solutions: string
  results: string
  advantages: string
  limitations: string
  futureEnhancements: string
  github: string
  documentation: string
  createdAt: number
  updatedAt: number
}

export type AnswerMode =
  | 'quick'
  | 'standard'
  | 'detailed'
  | 'technical'
  | 'project'
  | 'introduction'
  | 'star'

export interface CopilotContexts {
  resume: boolean
  projects: boolean
  jobDescription: boolean
}

export interface CopilotSettings {
  autoAnswer: boolean
  mode: AnswerMode
  language: string
  contexts: CopilotContexts
  activeResumeId: string | null
  jobDescription: string
}

/** Pushed from the Copilot page to the floating overlay. */
export interface OverlayAnswer {
  question: string
  text: string
  done: boolean
}

// ---- Preload bridge contract ----
export interface PrashtechAPI {
  system: {
    getStatus(): Promise<SystemStatus>
  }
  providers: {
    list(): Promise<ProviderInfo[]>
    listModels(provider: ProviderId): Promise<AIModel[]>
    test(provider: ProviderId): Promise<ConnectionTestResult>
  }
  credentials: {
    save(provider: ProviderId, key: string): Promise<ConnectionTestResult>
    remove(provider: ProviderId): Promise<{ ok: boolean }>
    status(): Promise<ProviderInfo[]>
    isEncryptionAvailable(): Promise<boolean>
  }
  ai: {
    generate(req: GenerateRequest): Promise<{ ok: boolean }>
    cancel(requestId: string): Promise<void>
    onStream(cb: (e: StreamEvent) => void): () => void
  }
  sessions: {
    list(kind?: SessionKind): Promise<Session[]>
    create(kind: SessionKind, title: string): Promise<Session>
    rename(id: string, title: string): Promise<void>
    remove(id: string): Promise<void>
    messages(id: string): Promise<ChatMessage[]>
    addMessage(m: Omit<ChatMessage, 'id' | 'createdAt'>): Promise<ChatMessage>
    clearAll(): Promise<void>
    export(id: string, format: 'txt' | 'md' | 'json'): Promise<{ path: string | null }>
  }
  usage: {
    snapshot(): Promise<UsageSnapshot>
    reset(): Promise<void>
  }
  privacy: {
    state(): Promise<PrivacyState>
    setEnabled(on: boolean): Promise<PrivacyState>
    verify(): Promise<PrivacyState>
  }
  knowledge: {
    list(): Promise<KnowledgeDoc[]>
    add(doc: { title: string; category: string; mimeType: string; text: string }): Promise<KnowledgeDoc>
    rename(id: string, title: string): Promise<void>
    remove(id: string): Promise<void>
    search(query: string): Promise<{ docId: string; title: string; snippet: string }[]>
  }
  settings: {
    get(): Promise<AppSettings>
    update(patch: Partial<AppSettings>): Promise<AppSettings>
    checkShortcuts(shortcuts: Record<ShortcutAction, string>): Promise<ShortcutConflict[]>
  }
  resume: {
    list(): Promise<ResumeProfile[]>
    get(id: string): Promise<ResumeProfile | null>
    save(resume: Partial<ResumeProfile> & { name: string }): Promise<ResumeProfile>
    remove(id: string): Promise<void>
    setActive(id: string | null): Promise<void>
    getActive(): Promise<ResumeProfile | null>
  }
  projects: {
    list(): Promise<ProjectDetail[]>
    save(project: Partial<ProjectDetail> & { name: string }): Promise<ProjectDetail>
    remove(id: string): Promise<void>
  }
  copilot: {
    getSettings(): Promise<CopilotSettings>
    updateSettings(patch: Partial<CopilotSettings>): Promise<CopilotSettings>
    pushToOverlay(answer: OverlayAnswer): Promise<void>
  }
  overlay: {
    toggle(): Promise<{ visible: boolean }>
    setOpacity(v: number): Promise<void>
    moveNextDisplay(): Promise<{ display: number; total: number }>
  }
  shell: {
    openExternal(url: string): Promise<void>
  }
  events: {
    onShortcut(cb: (action: ShortcutAction) => void): () => void
    onNavigate(cb: (page: string) => void): () => void
    onOverlayAnswer(cb: (answer: OverlayAnswer) => void): () => void
  }
}
