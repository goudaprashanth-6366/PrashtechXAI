import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type {
  AIModel,
  AppSettings,
  ProviderInfo,
  SystemStatus,
  UsageSnapshot
} from '@shared/types'
import { DEFAULT_SETTINGS } from '@shared/constants'
import { api } from './api'

interface Store {
  settings: AppSettings
  providers: ProviderInfo[]
  models: AIModel[]
  usage: UsageSnapshot | null
  system: SystemStatus | null
  ready: boolean
  refreshProviders: () => Promise<void>
  refreshModels: () => Promise<void>
  refreshUsage: () => Promise<void>
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [providers, setProviders] = useState<ProviderInfo[]>([])
  const [models, setModels] = useState<AIModel[]>([])
  const [usage, setUsage] = useState<UsageSnapshot | null>(null)
  const [system, setSystem] = useState<SystemStatus | null>(null)
  const [ready, setReady] = useState(false)

  const refreshProviders = async () => setProviders(await api.providers.list())
  const refreshUsage = async () => setUsage(await api.usage.snapshot())

  const refreshModels = async () => {
    const s = await api.settings.get()
    try {
      setModels(await api.providers.listModels(s.provider))
    } catch {
      setModels([])
    }
  }

  const updateSettings = async (patch: Partial<AppSettings>) => {
    const next = await api.settings.update(patch)
    setSettings(next)
    if (patch.provider) {
      await refreshModels()
    }
  }

  useEffect(() => {
    (async () => {
      const [s, p, sys] = await Promise.all([api.settings.get(), api.providers.list(), api.system.getStatus()])
      setSettings(s)
      setProviders(p)
      setSystem(sys)
      try {
        setModels(await api.providers.listModels(s.provider))
      } catch {
        setModels([])
      }
      setUsage(await api.usage.snapshot())
      setReady(true)
    })()
  }, [])

  // Apply theme + font scale to <html>.
  useEffect(() => {
    const root = document.documentElement
    const dark =
      settings.theme === 'dark' ||
      (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
    root.classList.toggle('dark', dark)
    root.style.setProperty('--px-font-scale', String(settings.fontScale))
  }, [settings.theme, settings.fontScale])

  const value: Store = {
    settings,
    providers,
    models,
    usage,
    system,
    ready,
    refreshProviders,
    refreshModels,
    refreshUsage,
    updateSettings
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore(): Store {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useStore must be used within StoreProvider')
  return ctx
}
