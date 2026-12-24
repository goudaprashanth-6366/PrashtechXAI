import { useEffect, useState } from 'react'
import { ShieldCheck, ShieldAlert, RefreshCw, CheckCircle2, XCircle, Info, MonitorUp, Keyboard } from 'lucide-react'
import { api } from '../lib/api'
import { useStore } from '../lib/store'
import { Card, Notice, PageHeader, Pill, Toggle } from '../components/ui'
import type { PrivacyState, PrivacyStatus } from '@shared/types'

const STATUS_TONE: Record<PrivacyStatus, 'ok' | 'warn' | 'bad' | 'neutral'> = {
  supported: 'ok',
  limited: 'warn',
  unsupported: 'bad',
  unverified: 'neutral'
}

const CHECKLIST = ['Google Meet', 'Microsoft Teams', 'Zoom', 'OBS Studio', 'Native OS screenshot tool', 'Entire-screen sharing']

export function PrivacyPage() {
  const { updateSettings, settings } = useStore()
  const [state, setState] = useState<PrivacyState | null>(null)
  const [displayInfo, setDisplayInfo] = useState<{ display: number; total: number } | null>(null)

  useEffect(() => {
    api.privacy.state().then(setState)
  }, [])

  const moveToSeparateDisplay = async () => {
    setDisplayInfo(await api.overlay.moveNextDisplay())
  }

  const toggle = async (on: boolean) => {
    const st = await api.privacy.setEnabled(on)
    setState(st)
    updateSettings({ privacyEnabled: on })
  }

  const verify = async () => setState(await api.privacy.verify())

  const cap = state?.capability
  const status = cap?.contentProtection ?? 'unverified'

  return (
    <div>
      <PageHeader
        icon={ShieldCheck}
        title="Privacy Center"
        subtitle="Presentation Privacy and Screen-Capture Protection. Status is reported honestly for your actual platform."
        actions={
          <button className="px-btn-ghost" onClick={verify}>
            <RefreshCw size={16} /> Re-verify
          </button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-ink">Presentation Privacy</h3>
            <Toggle checked={!!state?.enabled} onChange={toggle} label="Toggle presentation privacy" />
          </div>
          <p className="mt-2 text-sm text-ink-muted">
            When enabled, PrashtechXAI requests native content protection on its windows where the OS supports it.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <span className="px-label">Capability:</span>
            <Pill tone={STATUS_TONE[status]}>{status}</Pill>
          </div>
          <div className="mt-2 text-xs text-ink-muted">
            Platform: {cap?.platform} · Session: {cap?.sessionType}
            {state?.lastVerifiedAt && <> · Verified {new Date(state.lastVerifiedAt).toLocaleTimeString()}</>}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <h3 className="mb-2 font-semibold text-ink">What this means on your system</h3>
          <ul className="space-y-2 text-sm text-ink">
            {cap?.notes.map((n, i) => (
              <li key={i} className="flex gap-2">
                <Info size={15} className="mt-0.5 shrink-0 text-ink-muted" />
                <span>{n}</span>
              </li>
            ))}
          </ul>
          {status !== 'supported' && (
            <div className="mt-3">
              <Notice tone="warn">
                <ShieldAlert size={14} className="mr-1 inline" />
                PrashtechXAI will <b>not</b> claim the overlay is hidden from capture on this system. Use a safe alternative below,
                and never rely on this for entire-screen sharing.
              </Notice>
            </div>
          )}
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <h3 className="mb-3 font-semibold text-ink">Verification checklist</h3>
          <p className="mb-3 text-sm text-ink-muted">
            Run a manual test against each target: share your screen in the app and confirm whether the overlay is visible.
          </p>
          <ul className="space-y-2">
            {CHECKLIST.map((item) => (
              <li key={item} className="flex items-center justify-between rounded-lg bg-surface-2 px-3 py-2 text-sm">
                <span className="text-ink">{item}</span>
                {status === 'supported' && item !== 'Entire-screen sharing' ? (
                  <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 size={15} /> protectable
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-ink-muted">
                    <XCircle size={15} /> verify manually
                  </span>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ink-muted">
            Invisibility during entire-screen sharing is never guaranteed on any platform.
          </p>
        </Card>

        <Card>
          <h3 className="mb-3 font-semibold text-ink">Separate Private Display mode</h3>
          <p className="text-sm text-ink-muted">
            The most reliable protection on any OS: keep the private overlay on a display (or virtual monitor) that you do
            <b> not</b> share. Share only a single window or a specific screen.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <button className="px-btn-primary" onClick={moveToSeparateDisplay}>
              <MonitorUp size={16} /> Move overlay to next display
            </button>
            {displayInfo && (
              <Pill tone={displayInfo.total > 1 ? 'ok' : 'warn'}>
                {displayInfo.total > 1 ? `On display ${displayInfo.display} of ${displayInfo.total}` : 'Only 1 display detected'}
              </Pill>
            )}
          </div>
          {displayInfo && displayInfo.total <= 1 && (
            <p className="mt-2 text-xs text-ink-muted">
              Connect a second monitor (or create a virtual display) and share only your primary screen to keep the overlay private.
            </p>
          )}

          <h3 className="mb-2 mt-5 font-semibold text-ink">Other safe alternatives</h3>
          <ul className="space-y-2 text-sm text-ink">
            <li>• Share a <b>single application window</b> (not the whole screen) in Meet/Teams/Zoom.</li>
            <li>• Share a <b>browser tab</b> instead of the desktop.</li>
            <li className="flex items-center gap-1">
              • <Keyboard size={13} /> <b>Emergency Hide</b> ({settings.shortcuts.emergencyHide}) instantly hides all PrashtechXAI windows.
            </li>
          </ul>
          <div className="mt-3">
            <Notice tone="neutral">
              PrashtechXAI never bypasses proctoring, monitoring, security controls or participant consent requirements.
            </Notice>
          </div>
        </Card>
      </div>
    </div>
  )
}
