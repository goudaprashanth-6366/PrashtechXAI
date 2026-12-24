import { useEffect, useState } from 'react'
import {
  Radio,
  Users,
  MessageSquare,
  Code2,
  ScanSearch,
  GraduationCap,
  Cpu,
  ShieldCheck,
  Mic,
  Sparkles
} from 'lucide-react'
import { useStore } from '../lib/store'
import { api } from '../lib/api'
import { usePageNav } from '../App'
import { Card, Dot, Pill, Stat } from '../components/ui'
import { Logo } from '../components/Logo'
import { PROVIDER_LABELS } from '@shared/constants'
import type { PrivacyState, Session } from '@shared/types'
import type { PageId } from '../components/nav'

const QUICK = [
  { id: 'live', label: 'Start Live Assistant', icon: Radio },
  { id: 'meeting', label: 'Start Meeting Assistant', icon: Users },
  { id: 'chat', label: 'Open AI Chat', icon: MessageSquare },
  { id: 'coding', label: 'Open Coding Assistant', icon: Code2 },
  { id: 'screen', label: 'Analyze Screen', icon: ScanSearch },
  { id: 'interview', label: 'Interview Practice', icon: GraduationCap }
] as const

export function HomePage() {
  const { settings, providers, usage, system, refreshUsage } = useStore()
  const nav = usePageNav()
  const [recent, setRecent] = useState<Session[]>([])
  const [privacy, setPrivacy] = useState<PrivacyState | null>(null)
  const [micOk, setMicOk] = useState<boolean | null>(null)

  const provider = providers.find((p) => p.id === settings.provider)

  useEffect(() => {
    api.sessions.list().then((s) => setRecent(s.slice(0, 5)))
    api.privacy.state().then(setPrivacy)
    refreshUsage()
    navigator.mediaDevices
      ?.enumerateDevices()
      .then((d) => setMicOk(d.some((x) => x.kind === 'audioinput')))
      .catch(() => setMicOk(false))
  }, [])

  return (
    <div className="space-y-6">
      {/* Hero */}
      <Card className="relative overflow-hidden !p-0">
        <div className="bg-forest p-6 text-cream">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Logo size={52} />
              <div>
                <h1 className="text-2xl font-bold">Welcome to PrashtechXAI</h1>
                <p className="text-cream/70">Intelligence Beyond Limits.</p>
              </div>
            </div>
            <button className="px-btn-primary" onClick={() => nav('chat')}>
              <Sparkles size={16} /> New Chat
            </button>
          </div>
        </div>
      </Card>

      {/* Status row */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatusTile title="AI Provider" value={PROVIDER_LABELS[settings.provider]} tone={provider?.configured ? 'ok' : 'bad'} sub={provider?.configured ? (provider.fromEnv ? 'via env var' : 'connected') : 'not configured'} />
        <StatusTile title="Model" value={settings.model} tone="neutral" sub={settings.freeMode ? 'Free Mode on' : 'all models'} />
        <StatusTile title="Microphone" value={micOk == null ? '…' : micOk ? 'Available' : 'None'} tone={micOk ? 'ok' : 'warn'} icon={<Mic size={14} />} />
        <StatusTile
          title="Presentation Privacy"
          value={privacy?.enabled ? 'On' : 'Off'}
          tone={privacy?.capability.contentProtection === 'supported' ? 'ok' : privacy?.capability.contentProtection === 'unsupported' ? 'bad' : 'warn'}
          sub={privacy ? privacy.capability.contentProtection : ''}
          icon={<ShieldCheck size={14} />}
        />
      </div>

      {/* Quick actions */}
      <div>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-muted">Quick Start</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {QUICK.map((q) => {
            const Icon = q.icon
            return (
              <button
                key={q.id}
                onClick={() => nav(q.id as PageId)}
                className="px-card flex items-center gap-3 p-4 text-left transition hover:-translate-y-0.5 hover:shadow-pop"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-coral/15 text-coral-dark dark:text-coral">
                  <Icon size={20} />
                </div>
                <span className="font-semibold text-ink">{q.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent sessions */}
        <Card className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold text-ink">Recent Sessions</h2>
            <button className="text-sm text-coral-dark hover:underline dark:text-coral" onClick={() => nav('history')}>
              View all
            </button>
          </div>
          {recent.length === 0 ? (
            <p className="py-6 text-center text-sm text-ink-muted">No sessions yet. Start a chat to see history here.</p>
          ) : (
            <ul className="divide-y divide-line">
              {recent.map((s) => (
                <li key={s.id} className="flex items-center justify-between py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{s.title}</p>
                    <p className="text-xs text-ink-muted">
                      {s.kind} · {s.messageCount} messages
                    </p>
                  </div>
                  <span className="text-xs text-ink-muted">{new Date(s.updatedAt).toLocaleDateString()}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Usage overview */}
        <Card>
          <h2 className="mb-3 font-semibold text-ink">Usage Overview</h2>
          <div className="space-y-2 text-sm">
            <Row label="Requests (today)" value={usage?.today.requests ?? 0} />
            <Row label="Tokens in (today)" value={(usage?.today.tokensIn ?? 0).toLocaleString()} />
            <Row label="Tokens out (today)" value={(usage?.today.tokensOut ?? 0).toLocaleString()} />
            <Row label="Est. cost (month)" value={`$${(usage?.month.estimatedCostUsd ?? 0).toFixed(4)}`} />
          </div>
          <div className="mt-3">
            <Pill tone={settings.freeMode ? 'ok' : 'accent'}>{settings.freeMode ? 'Free Mode — $0 target' : 'Paid models allowed'}</Pill>
          </div>
        </Card>
      </div>

      {/* System status */}
      <Card>
        <div className="mb-3 flex items-center gap-2">
          <Cpu size={18} className="text-ink-muted" />
          <h2 className="font-semibold text-ink">System Status</h2>
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
          <Stat label="App" value={`v${system?.appVersion ?? '1.0.0'}`} />
          <Stat label="Platform" value={`${system?.platform ?? ''} ${system?.arch ?? ''}`} />
          <Stat label="Electron" value={system?.electron ?? '—'} />
          <Stat label="Session" value={system?.sessionType ?? '—'} />
        </div>
      </Card>
    </div>
  )
}

function StatusTile({
  title,
  value,
  tone,
  sub,
  icon
}: {
  title: string
  value: string
  tone: 'ok' | 'warn' | 'bad' | 'neutral'
  sub?: string
  icon?: React.ReactNode
}) {
  return (
    <div className="px-card p-4">
      <div className="flex items-center gap-2 px-label">
        {icon}
        {title}
      </div>
      <div className="mt-1 flex items-center gap-2">
        <Dot tone={tone} />
        <span className="truncate font-semibold text-ink" title={value}>
          {value}
        </span>
      </div>
      {sub && <div className="mt-0.5 text-xs text-ink-muted">{sub}</div>}
    </div>
  )
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-ink-muted">{label}</span>
      <span className="font-semibold text-ink">{value}</span>
    </div>
  )
}
