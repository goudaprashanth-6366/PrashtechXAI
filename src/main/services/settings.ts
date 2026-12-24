import type { AppSettings, CopilotSettings } from '@shared/types'
import { DEFAULT_SETTINGS, DEFAULT_SHORTCUTS } from '@shared/constants'
import { checkShortcutConflicts } from '@shared/shortcuts'
import { kvRepo } from './database'

export { checkShortcutConflicts }

const COPILOT_KEY = 'copilot'

const DEFAULT_COPILOT: CopilotSettings = {
  autoAnswer: true,
  mode: 'standard',
  language: 'English',
  contexts: { resume: true, projects: true, jobDescription: false },
  activeResumeId: null,
  jobDescription: ''
}

export function getCopilotSettings(): CopilotSettings {
  const raw = kvRepo.get(COPILOT_KEY)
  if (!raw) return { ...DEFAULT_COPILOT, contexts: { ...DEFAULT_COPILOT.contexts } }
  try {
    const parsed = JSON.parse(raw) as Partial<CopilotSettings>
    return {
      ...DEFAULT_COPILOT,
      ...parsed,
      contexts: { ...DEFAULT_COPILOT.contexts, ...(parsed.contexts ?? {}) }
    }
  } catch {
    return { ...DEFAULT_COPILOT, contexts: { ...DEFAULT_COPILOT.contexts } }
  }
}

export function updateCopilotSettings(patch: Partial<CopilotSettings>): CopilotSettings {
  const current = getCopilotSettings()
  const next: CopilotSettings = {
    ...current,
    ...patch,
    contexts: { ...current.contexts, ...(patch.contexts ?? {}) }
  }
  kvRepo.set(COPILOT_KEY, JSON.stringify(next))
  return next
}

const KEY = 'settings'

export function getSettings(): AppSettings {
  const raw = kvRepo.get(KEY)
  if (!raw) return { ...DEFAULT_SETTINGS }
  try {
    const parsed = JSON.parse(raw) as Partial<AppSettings>
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      shortcuts: { ...DEFAULT_SHORTCUTS, ...(parsed.shortcuts ?? {}) }
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function updateSettings(patch: Partial<AppSettings>): AppSettings {
  const next = { ...getSettings(), ...patch }
  if (patch.shortcuts) next.shortcuts = { ...getSettings().shortcuts, ...patch.shortcuts }
  kvRepo.set(KEY, JSON.stringify(next))
  return next
}
