import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type {
  AIModel,
  AppSettings,
  ProviderInfo,
  SystemStatus,
  UsageSnapshot
} from '@shared/types'
import { DEFAULT_SETTINGS } from '@shared/constants'
import { reconcileModel } from '@shared/freeTier'
import { api } from './api'

interface Store {
  settings: AppSettings
  providers: ProviderInfo[]
  models: AIModel[]
  usage: UsageSnapshot | null
  system: SystemStatus | null
  ready: boolean
  refreshProviders: () => Promise<void>
  refreshModels: () => Promise<AppSettings>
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

  /**
   * Fetch the models actually available for the active provider and, if the
   * currently selected model is no longer available (e.g. Google retired it) or
   * is disallowed under Free Mode, automatically switch to a verified free-tier
   * model. Never auto-selects a paid model. Returns the reconciled settings.
   */
  const refreshModels = async () => {
    const s = await api.settings.get()
    let list: AIModel[] = []
    try {
      list = await api.providers.listModels(s.provider)
    } catch {
      list = []
    }
    setModels(list)
    const nextModel = reconcileModel(list, s.model, s.freeMode)
    if (nextModel && nextModel !== s.model) {
      const updated = await api.settings.update({ model: nextModel })
      setSettings(updated)
      return updated
    }
    setSettings(s)
    return s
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
      // Discover models and auto-correct the selected model if it was retired.
      await refreshModels()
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
