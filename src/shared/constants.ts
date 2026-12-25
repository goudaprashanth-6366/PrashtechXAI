import type { AIModel, AppSettings, ProviderId, ShortcutAction } from './types'

export const APP_NAME = 'PrashtechXAI'
export const APP_TAGLINE = 'Intelligence Beyond Limits.'
export const APP_VERSION = '1.3.3'

export const BRAND = {
  forest: '#2d493b',
  cream: '#f3fadb',
  coral: '#ff7f50',
  deepForest: '#203529',
  softForest: '#3d5c4c',
  softCream: '#e6efd3',
  border: '#cad8bb',
  muted: '#526c58'
} as const

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  gemini: 'Google Gemini',
  openai: 'OpenAI',
  groq: 'Groq',
  ollama: 'Ollama (local)'
}

export const PROVIDER_ENV: Record<ProviderId, string[]> = {
  // Order matters: first found wins.
  gemini: ['GEMINI_API_KEY', 'GOOGLE_API_KEY'],
  openai: ['OPENAI_API_KEY'],
  groq: ['GROQ_API_KEY'],
  ollama: [] // local, no key required
}

export const DEFAULT_PROVIDER: ProviderId = 'gemini'

/**
 * Verified free-tier eligibility registry.
 *
 * IMPORTANT (per product policy): we never ASSUME a model is free. Only models
 * explicitly listed here with `freeTier: true` are treated as free. The Gemini
 * model discovery step marks a discovered model free ONLY if its id prefix
 * matches an entry here; everything else is treated as potentially paid and is
 * hidden while Free Mode is on.
 */
export const KNOWN_FREE_MODELS: AIModel[] = [
  {
    id: 'gemini-flash-latest',
    label: 'Gemini Flash (latest)',
    provider: 'gemini',
    freeTier: true,
    supportsImages: true,
    supportsAudio: true,
    contextWindow: 1_000_000,
    note: 'Rolling alias that always points at the current free-tier Flash model (default).'
  },
  {
    id: 'gemini-flash-lite-latest',
    label: 'Gemini Flash-Lite (latest)',
    provider: 'gemini',
    freeTier: true,
    supportsImages: true,
    supportsAudio: false,
    contextWindow: 1_000_000,
    note: 'Lightweight rolling free-tier Flash alias.'
  },
  // --- Groq (free developer tier; chat models) ---
  { id: 'openai/gpt-oss-20b', label: 'GPT-OSS 20B', provider: 'groq', freeTier: true, supportsImages: false, supportsAudio: false, kind: 'chat', contextWindow: 131_072, note: 'Open-weight GPT-OSS on Groq free tier.' },
  { id: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B', provider: 'groq', freeTier: true, supportsImages: false, supportsAudio: false, kind: 'chat', contextWindow: 131_072, note: 'Open-weight GPT-OSS on Groq free tier.' },
  { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B Versatile', provider: 'groq', freeTier: true, supportsImages: false, supportsAudio: false, kind: 'chat' },
  { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant', provider: 'groq', freeTier: true, supportsImages: false, supportsAudio: false, kind: 'chat', note: 'Fast Groq free-tier default.' }
]

/**
 * Model-id prefixes considered free-tier eligible for Gemini discovery.
 * Kept version-agnostic: any Flash-family model (across 1.5 / 2.x / 3.x and the
 * rolling `-latest` aliases) is free-tier eligible, while Pro / Ultra are not.
 * See isFreeModel() for the authoritative rule.
 */
export const GEMINI_FREE_PREFIXES = [
  'gemini-flash',
  'gemini-1.5-flash',
  'gemini-2.0-flash',
  'gemini-2.5-flash'
]

export const DEFAULT_MODELS: Record<ProviderId, string> = {
  // Stable rolling alias — resilient to Google retiring specific versions.
  gemini: 'gemini-flash-latest',
  openai: 'gpt-4o-mini',
  groq: 'llama-3.1-8b-instant',
  ollama: 'llama3.1'
}

/** Static non-free fallbacks surfaced only when Free Mode is OFF. */
export const KNOWN_PAID_MODELS: AIModel[] = [
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', provider: 'gemini', freeTier: false, supportsImages: true, supportsAudio: true, note: 'May incur charges.' },
  { id: 'gpt-4o-mini', label: 'GPT-4o mini', provider: 'openai', freeTier: false, supportsImages: true, supportsAudio: false },
  { id: 'gpt-4o', label: 'GPT-4o', provider: 'openai', freeTier: false, supportsImages: true, supportsAudio: false }
]

/** Rough per-1M-token estimate (USD) for cost ESTIMATION only — never billed. */
export const COST_PER_MTOKEN: Record<string, { in: number; out: number }> = {
  'gemini-flash-latest': { in: 0, out: 0 },
  'gemini-flash-lite-latest': { in: 0, out: 0 },
  'gemini-2.5-flash': { in: 0, out: 0 },
  'gemini-2.5-flash-lite': { in: 0, out: 0 },
  'gemini-2.0-flash': { in: 0, out: 0 },
  'gemini-1.5-flash': { in: 0, out: 0 },
  'gemini-2.5-pro': { in: 1.25, out: 5 },
  'gpt-4o-mini': { in: 0.15, out: 0.6 },
  'gpt-4o': { in: 2.5, out: 10 },
  'llama-3.1-8b-instant': { in: 0, out: 0 },
  'llama-3.3-70b-versatile': { in: 0, out: 0 },
  'openai/gpt-oss-20b': { in: 0, out: 0 },
  'openai/gpt-oss-120b': { in: 0, out: 0 },
  default: { in: 0, out: 0 }
}

export const RESPONSE_LENGTH_TOKENS = {
  short: 512,
  balanced: 1536,
  detailed: 4096
} as const

export const DEFAULT_SHORTCUTS: Record<ShortcutAction, string> = {
  toggleOverlay: 'CommandOrControl+Shift+Space',
  toggleMic: 'CommandOrControl+Shift+M',
  askAI: 'CommandOrControl+Shift+A',
  captureScreenshot: 'CommandOrControl+Shift+S',
  pauseAssistant: 'CommandOrControl+Shift+P',
  copyResponse: 'CommandOrControl+Shift+C',
  emergencyHide: 'CommandOrControl+Shift+H',
  openDashboard: 'CommandOrControl+Shift+D'
}

export const DEFAULT_SETTINGS: AppSettings = {
  provider: DEFAULT_PROVIDER,
  model: DEFAULT_MODELS[DEFAULT_PROVIDER],
  freeMode: true,
  theme: 'light',
  responseLength: 'balanced',
  responseLanguage: 'English',
  audioDeviceId: null,
  systemAudioCapture: false,
  overlayOpacity: 0.95,
  overlayScale: 1,
  fontScale: 1,
  privacyEnabled: false,
  dataRetentionDays: 90,
  launchAtStartup: false,
  sessionBudgetUsd: 0,
  shortcuts: DEFAULT_SHORTCUTS
}

export const SUPPORTED_LANGUAGES = [
  'English',
  'Auto Detect',
  'Kannada',
  'Hindi',
  'Tamil',
  'Telugu',
  'Spanish',
  'French',
  'German',
  'Japanese'
]
