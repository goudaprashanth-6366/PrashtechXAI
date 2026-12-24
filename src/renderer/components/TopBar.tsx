import { Moon, PictureInPicture2, ShieldCheck, Sun } from 'lucide-react'
import { useStore } from '../lib/store'
import { api } from '../lib/api'
import { Dot } from './ui'
import { PROVIDER_LABELS } from '@shared/constants'

export function TopBar() {
  const { settings, providers, updateSettings } = useStore()
  const active = providers.find((p) => p.id === settings.provider)
  const configured = active?.configured

  const toggleTheme = () => updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })

  return (
    <header className="flex items-center justify-between border-b border-line bg-surface px-6 py-3">
      <div className="flex items-center gap-4 text-sm">
        <span className="flex items-center gap-2 text-ink-muted">
          <Dot tone={configured ? 'ok' : 'bad'} />
          {PROVIDER_LABELS[settings.provider]}
        </span>
        <span className="text-ink-muted">·</span>
        <span className="text-ink-muted">{settings.model}</span>
        {settings.freeMode && (
          <span className="px-chip bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">Free Mode</span>
        )}
      </div>

      <div className="flex items-center gap-2">
        {settings.privacyEnabled && (
          <span className="px-chip bg-coral/15 text-coral-dark dark:text-coral">
            <ShieldCheck size={14} /> Privacy
          </span>
        )}
        <button className="px-btn-ghost" onClick={() => api.overlay.toggle()} title="Toggle floating overlay">
          <PictureInPicture2 size={16} /> Overlay
        </button>
        <button className="px-btn-ghost" onClick={toggleTheme} title="Toggle theme" aria-label="Toggle theme">
          {settings.theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </div>
    </header>
  )
}
