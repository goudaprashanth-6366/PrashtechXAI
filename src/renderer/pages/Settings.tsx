import { useEffect, useState } from 'react'
import {
  Settings as SettingsIcon,
  Eye,
  EyeOff,
  Plug,
  CheckCircle2,
  XCircle,
  KeyRound,
  Trash2,
  Keyboard,
  Info,
  RefreshCw
} from 'lucide-react'
import { useStore } from '../lib/store'
import { api } from '../lib/api'
import { Card, Notice, PageHeader, Pill, Toggle } from '../components/ui'
import { listAudioInputs } from '../hooks/useSpeech'
import {
  APP_TAGLINE,
  APP_VERSION,
  DEFAULT_SHORTCUTS,
  PROVIDER_LABELS,
  SUPPORTED_LANGUAGES
} from '@shared/constants'
import type { AIModel, ConnectionTestResult, ProviderId, ProviderInfo, ShortcutAction, ShortcutConflict } from '@shared/types'
import { filterForFreeMode } from '@shared/freeTier'

const PROVIDERS: ProviderId[] = ['gemini', 'openai', 'groq', 'ollama']
const SHORTCUT_LABELS: Record<ShortcutAction, string> = {
  toggleOverlay: 'Show / hide overlay',
  toggleMic: 'Start / stop microphone',
  askAI: 'Ask AI',
  captureScreenshot: 'Capture screenshot',
  pauseAssistant: 'Pause assistant',
  copyResponse: 'Copy latest response',
  emergencyHide: 'Emergency hide',
  openDashboard: 'Open main dashboard'
}

function Section({ title, children, desc }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <Card className="mb-4">
      <h3 className="font-semibold text-ink">{title}</h3>
      {desc && <p className="mb-3 mt-0.5 text-sm text-ink-muted">{desc}</p>}
      <div className={desc ? '' : 'mt-3'}>{children}</div>
    </Card>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-3">
      <label className="px-label mb-1 block">{label}</label>
      {children}
    </div>
  )
}

export function SettingsPage() {
  const { settings, updateSettings, refreshProviders, refreshModels } = useStore()
  const [encAvailable, setEncAvailable] = useState(true)

  useEffect(() => {
    api.credentials.isEncryptionAvailable().then(setEncAvailable)
  }, [])

  return (
    <div>
      <PageHeader icon={SettingsIcon} title="Settings" subtitle="Configure providers, keys, audio, overlay, privacy and shortcuts." />

      {!encAvailable && (
        <div className="mb-4">
          <Notice tone="warn">
            OS secure storage is unavailable in this environment, so API keys cannot be stored encrypted. You can still use
            authorized environment variables (e.g. GEMINI_API_KEY).
          </Notice>
        </div>
      )}

      {/* AI provider + keys */}
      <Section title="AI Provider & API Keys" desc="Google Gemini is the default. Keys are stored with OS-keyring-backed encryption, never in plain text.">
        <Field label="Active provider">
          <select className="px-input" value={settings.provider} onChange={(e) => updateSettings({ provider: e.target.value as ProviderId })}>
            {PROVIDERS.map((p) => (
              <option key={p} value={p}>
                {PROVIDER_LABELS[p]}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Model">
          <ModelField />
        </Field>

        <div className="mt-5 space-y-4">
          {PROVIDERS.map((p) => (
            <ProviderKeyRow key={p} provider={p} onChanged={async () => {
              await refreshProviders()
              await refreshModels()
            }} />
          ))}
        </div>
      </Section>

      {/* Free mode */}
      <Section title="Free Mode" desc="When on, only verified free-tier models are usable. PrashtechXAI never switches to paid providers or activates billing automatically.">
        <div className="flex items-center justify-between">
          <span className="text-sm text-ink">Enforce free-tier-only models</span>
          <Toggle
            checked={settings.freeMode}
            onChange={async (v) => {
              await updateSettings({ freeMode: v })
              await refreshModels()
            }}
          />
        </div>
      </Section>

      {/* Audio */}
      <Section title="Audio">
        <AudioSettings />
        <div className="mt-3 flex items-center justify-between">
          <span className="text-sm text-ink">Enable system-audio capture (requires OS loopback setup)</span>
          <Toggle checked={settings.systemAudioCapture} onChange={(v) => updateSettings({ systemAudioCapture: v })} />
        </div>
      </Section>

      {/* Responses */}
      <Section title="Responses">
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Language">
            <select className="px-input" value={settings.responseLanguage} onChange={(e) => updateSettings({ responseLanguage: e.target.value })}>
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </Field>
          <Field label="Length">
            <select className="px-input" value={settings.responseLength} onChange={(e) => updateSettings({ responseLength: e.target.value as any })}>
              <option value="short">Short</option>
              <option value="balanced">Balanced</option>
              <option value="detailed">Detailed</option>
            </select>
          </Field>
        </div>
      </Section>

      {/* Overlay & appearance */}
      <Section title="Overlay & Appearance">
        <Field label={`Overlay transparency (${Math.round(settings.overlayOpacity * 100)}%)`}>
          <input type="range" min={0.3} max={1} step={0.05} value={settings.overlayOpacity} className="w-full accent-coral"
            onChange={(e) => { const v = Number(e.target.value); updateSettings({ overlayOpacity: v }); api.overlay.setOpacity(v) }} />
        </Field>
        <Field label={`Overlay size (${Math.round(settings.overlayScale * 100)}%)`}>
          <input type="range" min={0.8} max={1.6} step={0.1} value={settings.overlayScale} className="w-full accent-coral" onChange={(e) => updateSettings({ overlayScale: Number(e.target.value) })} />
        </Field>
        <Field label={`Font size (${Math.round(settings.fontScale * 100)}%)`}>
          <input type="range" min={0.85} max={1.4} step={0.05} value={settings.fontScale} className="w-full accent-coral" onChange={(e) => updateSettings({ fontScale: Number(e.target.value) })} />
        </Field>
        <Field label="Theme">
          <select className="px-input" value={settings.theme} onChange={(e) => updateSettings({ theme: e.target.value as any })}>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
            <option value="system">System</option>
          </select>
        </Field>
      </Section>

      {/* Shortcuts */}
      <ShortcutsSection />

      {/* Data */}
      <Section title="Data & Startup">
        <Field label="Data retention (days, 0 = keep forever)">
          <input type="number" min={0} className="px-input" value={settings.dataRetentionDays} onChange={(e) => updateSettings({ dataRetentionDays: Math.max(0, Number(e.target.value) || 0) })} />
        </Field>
        <Field label="Session budget limit (USD, 0 = no limit)">
          <input type="number" min={0} step={0.01} className="px-input" value={settings.sessionBudgetUsd} onChange={(e) => updateSettings({ sessionBudgetUsd: Math.max(0, Number(e.target.value) || 0) })} />
        </Field>
        <div className="flex items-center justify-between">
          <span className="text-sm text-ink">Launch PrashtechXAI at system startup</span>
          <Toggle checked={settings.launchAtStartup} onChange={(v) => updateSettings({ launchAtStartup: v })} />
        </div>
      </Section>

      {/* About */}
      <Section title="About PrashtechXAI">
        <div className="flex items-center gap-2 text-sm text-ink">
          <Info size={16} className="text-ink-muted" />
          PrashtechXAI v{APP_VERSION} — {APP_TAGLINE}
        </div>
        <p className="mt-2 text-sm text-ink-muted">Personal AI Desktop Assistant. All data is stored locally on this device.</p>
      </Section>
    </div>
  )
}

function ModelField() {
  const { models, settings, updateSettings, refreshModels } = useStore()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  const refresh = async () => {
    setBusy(true)
    setNote(null)
    const before = settings.model
    try {
      const next = await refreshModels()
      if (next.model !== before) {
        setNote(`"${before}" is unavailable — switched to free model "${next.model}".`)
      } else {
        setNote('Model list refreshed.')
      }
    } catch {
      setNote('Could not refresh models. Check your API key and connection.')
    } finally {
      setBusy(false)
    }
  }

  const freeCount = models.filter((m) => m.freeTier).length

  return (
    <div>
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <ModelSelect models={models} freeMode={settings.freeMode} value={settings.model} onChange={(m) => updateSettings({ model: m })} />
        </div>
        <button className="px-btn-soft whitespace-nowrap" onClick={refresh} disabled={busy} title="Fetch the latest models available for your API key">
          <RefreshCw size={14} className={busy ? 'animate-spin' : ''} /> Refresh models
        </button>
      </div>
      <p className="mt-1 text-xs text-ink-muted">
        {models.length > 0
          ? `${models.length} model(s) available · ${freeCount} free-tier.`
          : 'No models loaded yet — save a Gemini API key, then Refresh models.'}
      </p>
      {note && <p className="mt-1 text-xs text-ink-muted">{note}</p>}
    </div>
  )
}

function ModelSelect({ models, freeMode, value, onChange }: { models: AIModel[]; freeMode: boolean; value: string; onChange: (m: string) => void }) {
  const list = filterForFreeMode(models, freeMode)
  return (
    <select className="px-input" value={value} onChange={(e) => onChange(e.target.value)}>
      {!list.find((m) => m.id === value) && <option value={value}>{value}</option>}
      {list.map((m) => (
        <option key={m.id} value={m.id}>
          {m.label} {m.freeTier ? '· free' : '· paid'}
        </option>
      ))}
      {list.length === 0 && <option value={value}>{value}</option>}
    </select>
  )
}

function ProviderKeyRow({ provider, onChanged }: { provider: ProviderId; onChanged: () => void }) {
  const [key, setKey] = useState('')
  const [show, setShow] = useState(false)
  const [status, setStatus] = useState<ProviderInfo | null>(null)
  const [result, setResult] = useState<ConnectionTestResult | null>(null)
  const [busy, setBusy] = useState(false)

  const load = async () => {
    const list = await api.credentials.status()
    setStatus(list.find((p) => p.id === provider) ?? null)
  }
  useEffect(() => {
    load()
  }, [])

  const requiresKey = provider !== 'ollama'

  const save = async () => {
    if (!key.trim()) return
    setBusy(true)
    try {
      const res = await api.credentials.save(provider, key.trim())
      setResult(res)
      setKey('')
      await load()
      onChanged()
    } catch (e: any) {
      setResult({ ok: false, provider, message: e?.message ?? 'Failed to save key' })
    } finally {
      setBusy(false)
    }
  }

  const test = async () => {
    setBusy(true)
    setResult(await api.providers.test(provider))
    setBusy(false)
  }

  const remove = async () => {
    await api.credentials.remove(provider)
    setResult(null)
    await load()
    onChanged()
  }

  return (
    <div className="rounded-xl border border-line p-3">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <KeyRound size={15} className="text-ink-muted" />
          <span className="font-medium text-ink">{PROVIDER_LABELS[provider]}</span>
        </div>
        {status?.configured ? (
          <Pill tone="ok">{status.fromEnv ? `env: ${status.envVar}` : 'key saved'}</Pill>
        ) : requiresKey ? (
          <Pill tone="bad">no key</Pill>
        ) : (
          <Pill tone="neutral">local</Pill>
        )}
      </div>

      {requiresKey && (
        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              className="px-input pr-9"
              type={show ? 'text' : 'password'}
              placeholder={status?.configured ? 'Replace API key…' : `Paste ${PROVIDER_LABELS[provider]} API key`}
              value={key}
              onChange={(e) => setKey(e.target.value)}
            />
            <button className="absolute right-2 top-2 text-ink-muted" onClick={() => setShow((s) => !s)} aria-label="Toggle key visibility">
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <button className="px-btn-primary" onClick={save} disabled={busy || !key.trim()}>
            <Plug size={15} /> Save & Connect
          </button>
        </div>
      )}

      <div className="mt-2 flex items-center gap-2">
        <button className="px-btn-soft" onClick={test} disabled={busy}>
          Test connection
        </button>
        {status?.configured && !status.fromEnv && (
          <button className="px-btn-ghost" onClick={remove}>
            <Trash2 size={14} /> Remove
          </button>
        )}
      </div>

      {result && (
        <div className="mt-2 flex items-start gap-1.5 text-sm">
          {result.ok ? <CheckCircle2 size={16} className="mt-0.5 text-emerald-500" /> : <XCircle size={16} className="mt-0.5 text-red-500" />}
          <span className={result.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>{result.message}</span>
        </div>
      )}
    </div>
  )
}

function AudioSettings() {
  const { settings, updateSettings } = useStore()
  const [devices, setDevices] = useState<{ id: string; label: string }[]>([])
  useEffect(() => {
    listAudioInputs().then(setDevices)
  }, [])
  return (
    <Field label="Microphone input">
      <select className="px-input" value={settings.audioDeviceId ?? ''} onChange={(e) => updateSettings({ audioDeviceId: e.target.value || null })}>
        <option value="">System default</option>
        {devices.map((d) => (
          <option key={d.id} value={d.id}>
            {d.label}
          </option>
        ))}
      </select>
    </Field>
  )
}

function ShortcutsSection() {
  const { settings, updateSettings } = useStore()
  const [local, setLocal] = useState(settings.shortcuts)
  const [conflicts, setConflicts] = useState<ShortcutConflict[]>([])

  useEffect(() => {
    setLocal(settings.shortcuts)
  }, [settings.shortcuts])

  const change = async (action: ShortcutAction, value: string) => {
    const next = { ...local, [action]: value }
    setLocal(next)
    setConflicts(await api.settings.checkShortcuts(next))
  }

  const saveAll = async () => {
    if (conflicts.length === 0) await updateSettings({ shortcuts: local })
  }

  return (
    <Section title="Keyboard Shortcuts" desc="Global accelerators. Conflicts are detected before saving. Leave blank to disable a shortcut.">
      <Keyboard size={16} className="mb-2 text-ink-muted" />
      <div className="space-y-2">
        {(Object.keys(SHORTCUT_LABELS) as ShortcutAction[]).map((action) => {
          const conflict = conflicts.find((c) => c.action === action)
          return (
            <div key={action} className="flex items-center justify-between gap-3">
              <span className="text-sm text-ink">{SHORTCUT_LABELS[action]}</span>
              <div className="flex items-center gap-2">
                {conflict && <span className="text-xs text-red-500">conflict</span>}
                <input className={`px-input w-64 text-sm ${conflict ? 'ring-2 ring-red-400' : ''}`} value={local[action]} onChange={(e) => change(action, e.target.value)} placeholder="unassigned" />
              </div>
            </div>
          )
        })}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <button className="px-btn-primary" onClick={saveAll} disabled={conflicts.length > 0}>
          Save shortcuts
        </button>
        <button className="px-btn-ghost" onClick={() => setLocal(DEFAULT_SHORTCUTS)}>
          Reset to defaults
        </button>
      </div>
    </Section>
  )
}
