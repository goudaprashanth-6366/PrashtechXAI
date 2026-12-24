import { useEffect, useState } from 'react'
import { Gauge, RefreshCw, RotateCcw } from 'lucide-react'
import { useStore } from '../lib/store'
import { api } from '../lib/api'
import { Card, Dot, Notice, PageHeader, Pill, Stat } from '../components/ui'
import { PROVIDER_LABELS } from '@shared/constants'
import type { ConnectionTestResult, UsageTotals } from '@shared/types'

export function UsagePage() {
  const { settings, usage, refreshUsage } = useStore()
  const [test, setTest] = useState<ConnectionTestResult | null>(null)
  const [testing, setTesting] = useState(false)

  useEffect(() => {
    refreshUsage()
    const t = setInterval(refreshUsage, 5000)
    return () => clearInterval(t)
  }, [])

  const runTest = async () => {
    setTesting(true)
    setTest(await api.providers.test(settings.provider))
    setTesting(false)
  }

  const budget = settings.sessionBudgetUsd

  return (
    <div>
      <PageHeader
        icon={Gauge}
        title="API Usage"
        subtitle="Estimated usage and cost. Costs are PrashtechXAI estimates, not actual provider-reported billing."
        actions={
          <div className="flex gap-2">
            <button className="px-btn-ghost" onClick={runTest} disabled={testing}>
              <RefreshCw size={16} className={testing ? 'animate-spin' : ''} /> Test connection
            </button>
            <button
              className="px-btn-ghost"
              onClick={async () => {
                await api.usage.reset()
                refreshUsage()
              }}
            >
              <RotateCcw size={16} /> Reset
            </button>
          </div>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="px-card p-4">
          <div className="px-label">Provider</div>
          <div className="mt-1 flex items-center gap-2 font-semibold text-ink">
            <Dot tone={usage?.connection === 'connected' ? 'ok' : 'warn'} />
            {PROVIDER_LABELS[settings.provider]}
          </div>
        </div>
        <Stat label="Model" value={<span className="text-base">{settings.model}</span>} />
        <div className="px-card p-4">
          <div className="px-label">Free Mode</div>
          <div className="mt-1">
            <Pill tone={settings.freeMode ? 'ok' : 'accent'}>{settings.freeMode ? 'Enabled' : 'Disabled'}</Pill>
          </div>
        </div>
        <div className="px-card p-4">
          <div className="px-label">Session budget</div>
          <div className="mt-1 font-semibold text-ink">{budget > 0 ? `$${budget.toFixed(2)}` : 'No limit'}</div>
        </div>
      </div>

      {usage?.overBudget && (
        <div className="mb-4">
          <Notice tone="bad">Session cost estimate exceeds your budget of ${budget.toFixed(2)}. Consider pausing or lowering response length.</Notice>
        </div>
      )}

      {test && (
        <div className="mb-4">
          <Notice tone={test.ok ? 'ok' : 'bad'}>
            {test.message}
            {test.latencyMs != null && ` (${test.latencyMs} ms)`}
          </Notice>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <UsageCard title="This session" t={usage?.session} />
        <UsageCard title="Today" t={usage?.today} />
        <UsageCard title="This month" t={usage?.month} />
      </div>
    </div>
  )
}

function UsageCard({ title, t }: { title: string; t?: UsageTotals }) {
  const z: UsageTotals = t ?? { requests: 0, tokensIn: 0, tokensOut: 0, audioSeconds: 0, estimatedCostUsd: 0 }
  return (
    <Card>
      <h3 className="mb-3 font-semibold text-ink">{title}</h3>
      <dl className="space-y-2 text-sm">
        <Row label="Requests" value={z.requests} />
        <Row label="Input tokens" value={z.tokensIn.toLocaleString()} />
        <Row label="Output tokens" value={z.tokensOut.toLocaleString()} />
        <Row label="Audio processed" value={`${z.audioSeconds.toFixed(0)}s`} />
        <Row label="Est. cost" value={`$${z.estimatedCostUsd.toFixed(4)}`} />
      </dl>
    </Card>
  )
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="font-semibold text-ink">{value}</dd>
    </div>
  )
}
