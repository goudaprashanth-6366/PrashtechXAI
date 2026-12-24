import { app, ipcMain, shell, type IpcMainInvokeEvent, dialog, BrowserWindow, screen } from 'electron'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type {
  AppSettings,
  GenerateRequest,
  ProviderId,
  SessionKind,
  ShortcutAction,
  StreamEvent
} from '@shared/types'
import { IPC } from '@shared/ipc'
import {
  DEFAULT_MODELS,
  PROVIDER_ENV,
  PROVIDER_LABELS
} from '@shared/constants'
import { redact } from '@shared/errors'
import type { CopilotSettings, OverlayAnswer, ProjectDetail, ResumeProfile } from '@shared/types'
import * as creds from './services/credentials'
import { listModels, testConnection, generate, cancel, requiresKey } from './services/ai'
import { sessionsRepo, messagesRepo, knowledgeRepo, usageRepo, resumesRepo, projectsRepo } from './services/database'
import { getSettings, updateSettings, checkShortcutConflicts, getCopilotSettings, updateCopilotSettings } from './services/settings'
import { recordUsage, resetSession, snapshot } from './services/usage'
import type { PrivacyService } from './services/privacy'
import { allWindows, getOverlayWindow, toggleOverlay } from './windows'

const PROVIDER_IDS: ProviderId[] = ['gemini', 'openai', 'groq', 'ollama']

function assertProvider(id: unknown): ProviderId {
  if (typeof id !== 'string' || !PROVIDER_IDS.includes(id as ProviderId)) {
    throw new Error('Invalid provider')
  }
  return id as ProviderId
}

function assertString(v: unknown, name: string, max = 20000): string {
  if (typeof v !== 'string') throw new Error(`Invalid ${name}`)
  if (v.length > max) throw new Error(`${name} too large`)
  return v
}

function providerStatusList() {
  return PROVIDER_IDS.map((id) => {
    const source = creds.keySource(id)
    return {
      id,
      label: PROVIDER_LABELS[id],
      configured: source !== 'none' || !requiresKey(id),
      fromEnv: source === 'env',
      envVar: PROVIDER_ENV[id][0] ?? '',
      requiresKey: requiresKey(id),
      connection: 'disconnected' as const,
      defaultModel: DEFAULT_MODELS[id]
    }
  })
}

function broadcast(channel: string, payload: unknown): void {
  for (const w of allWindows()) {
    if (!w.isDestroyed()) w.webContents.send(channel, payload)
  }
}

export function registerIpc(privacy: PrivacyService): void {
  const h = (channel: string, fn: (e: IpcMainInvokeEvent, ...args: any[]) => any) => ipcMain.handle(channel, fn)

  // ---- system ----
  h(IPC.system.getStatus, () => ({
    appVersion: app.getVersion(),
    platform: process.platform,
    arch: process.arch,
    electron: process.versions.electron,
    node: process.versions.node,
    sessionType: privacy.state().capability.sessionType
  }))

  // ---- providers ----
  h(IPC.providers.list, () => providerStatusList())
  h(IPC.providers.listModels, (_e, id) => listModels(assertProvider(id)))
  h(IPC.providers.test, (_e, id) => testConnection(assertProvider(id)))

  // ---- credentials ----
  h(IPC.credentials.status, () => providerStatusList())
  h(IPC.credentials.encryptionAvailable, () => creds.isEncryptionAvailable())
  h(IPC.credentials.save, async (_e, id, key) => {
    const provider = assertProvider(id)
    const apiKey = assertString(key, 'apiKey', 500).trim()
    if (!apiKey) throw new Error('Empty API key')
    creds.storeKey(provider, apiKey)
    return testConnection(provider)
  })
  h(IPC.credentials.remove, (_e, id) => {
    creds.removeKey(assertProvider(id))
    return { ok: true }
  })

  // ---- ai ----
  h(IPC.ai.generate, async (event, req: GenerateRequest) => {
    if (!req || typeof req.requestId !== 'string') throw new Error('Invalid request')
    assertProvider(req.provider)
    assertString(req.model, 'model', 200)
    const emit = (e: StreamEvent) => {
      if (!event.sender.isDestroyed()) event.sender.send(IPC.ai.stream, e)
      const overlay = getOverlayWindow()
      if (overlay && !overlay.isDestroyed() && overlay.webContents !== event.sender) {
        overlay.webContents.send(IPC.ai.stream, e)
      }
      if (e.type === 'done') {
        recordUsage({ provider: req.provider, model: req.model, tokensIn: e.tokensIn, tokensOut: e.tokensOut })
      }
    }
    // Fire and forget; events stream back over IPC.
    void generate(req, emit)
    return { ok: true }
  })
  h(IPC.ai.cancel, (_e, requestId) => cancel(assertString(requestId, 'requestId', 100)))

  // ---- sessions ----
  h(IPC.sessions.list, (_e, kind?: SessionKind) => sessionsRepo.list(kind))
  h(IPC.sessions.create, (_e, kind: SessionKind, title: string) => {
    const s = getSettings()
    return sessionsRepo.create(kind, assertString(title, 'title', 300) || 'Untitled', s.provider, s.model)
  })
  h(IPC.sessions.rename, (_e, id, title) => sessionsRepo.rename(assertString(id, 'id', 80), assertString(title, 'title', 300)))
  h(IPC.sessions.remove, (_e, id) => sessionsRepo.remove(assertString(id, 'id', 80)))
  h(IPC.sessions.messages, (_e, id) => messagesRepo.list(assertString(id, 'id', 80)))
  h(IPC.sessions.addMessage, (_e, m) => messagesRepo.add(m))
  h(IPC.sessions.clearAll, () => sessionsRepo.clearAll())
  h(IPC.sessions.export, async (_e, id, format) => {
    const sid = assertString(id, 'id', 80)
    const msgs = messagesRepo.list(sid)
    const session = sessionsRepo.list().find((s) => s.id === sid)
    let content = ''
    if (format === 'json') {
      content = JSON.stringify({ session, messages: msgs }, null, 2)
    } else if (format === 'md') {
      content = `# ${session?.title ?? 'Session'}\n\n` + msgs.map((m) => `**${m.role}:**\n\n${m.content}`).join('\n\n---\n\n')
    } else {
      content = msgs.map((m) => `[${m.role}] ${m.content}`).join('\n\n')
    }
    const res = await dialog.showSaveDialog({
      defaultPath: join(app.getPath('documents'), `${(session?.title ?? 'session').replace(/[^\w.-]+/g, '_')}.${format}`)
    })
    if (res.canceled || !res.filePath) return { path: null }
    writeFileSync(res.filePath, content, 'utf8')
    return { path: res.filePath }
  })

  // ---- usage ----
  h(IPC.usage.snapshot, () => snapshot('connected'))
  h(IPC.usage.reset, () => {
    resetSession()
    usageRepo.reset()
  })

  // ---- privacy ----
  h(IPC.privacy.state, () => privacy.state())
  h(IPC.privacy.setEnabled, (_e, on) => {
    const st = privacy.setEnabled(Boolean(on))
    updateSettings({ privacyEnabled: st.enabled })
    return st
  })
  h(IPC.privacy.verify, () => privacy.verify())

  // ---- knowledge ----
  h(IPC.knowledge.list, () => knowledgeRepo.list())
  h(IPC.knowledge.add, (_e, doc) =>
    knowledgeRepo.add({
      title: assertString(doc.title, 'title', 300),
      category: assertString(doc.category ?? 'General', 'category', 80),
      mimeType: assertString(doc.mimeType ?? 'text/plain', 'mimeType', 120),
      text: assertString(doc.text, 'text', 5_000_000)
    })
  )
  h(IPC.knowledge.rename, (_e, id, title) => knowledgeRepo.rename(assertString(id, 'id', 80), assertString(title, 'title', 300)))
  h(IPC.knowledge.remove, (_e, id) => knowledgeRepo.remove(assertString(id, 'id', 80)))
  h(IPC.knowledge.search, (_e, q) => knowledgeRepo.search(assertString(q, 'query', 500)))

  // ---- settings ----
  h(IPC.settings.get, () => getSettings())
  h(IPC.settings.update, (_e, patch: Partial<AppSettings>) => {
    const next = updateSettings(patch ?? {})
    if (patch && typeof patch.launchAtStartup === 'boolean') {
      app.setLoginItemSettings({ openAtLogin: patch.launchAtStartup })
    }
    return next
  })
  h(IPC.settings.checkShortcuts, (_e, shortcuts: Record<ShortcutAction, string>) => checkShortcutConflicts(shortcuts))

  // ---- resume & profile ----
  h(IPC.resume.list, () => resumesRepo.list())
  h(IPC.resume.get, (_e, id) => resumesRepo.get(assertString(id, 'id', 80)))
  h(IPC.resume.save, (_e, r: Partial<ResumeProfile> & { name: string }) => {
    assertString(r?.name, 'name', 200)
    if (r.rawText) assertString(r.rawText, 'rawText', 500000)
    return resumesRepo.save(r)
  })
  h(IPC.resume.remove, (_e, id) => {
    const sid = assertString(id, 'id', 80)
    resumesRepo.remove(sid)
    const cop = getCopilotSettings()
    if (cop.activeResumeId === sid) updateCopilotSettings({ activeResumeId: null })
  })
  h(IPC.resume.setActive, (_e, id) => {
    updateCopilotSettings({ activeResumeId: id ? assertString(id, 'id', 80) : null })
  })
  h(IPC.resume.getActive, () => {
    const id = getCopilotSettings().activeResumeId
    return id ? resumesRepo.get(id) : null
  })

  // ---- project details ----
  h(IPC.projects.list, () => projectsRepo.list())
  h(IPC.projects.save, (_e, p: Partial<ProjectDetail> & { name: string }) => {
    assertString(p?.name, 'name', 200)
    return projectsRepo.save(p)
  })
  h(IPC.projects.remove, (_e, id) => projectsRepo.remove(assertString(id, 'id', 80)))

  // ---- copilot ----
  h(IPC.copilot.getSettings, () => getCopilotSettings())
  h(IPC.copilot.updateSettings, (_e, patch: Partial<CopilotSettings>) => updateCopilotSettings(patch ?? {}))
  h(IPC.copilot.pushToOverlay, (_e, answer: OverlayAnswer) => {
    const overlay = getOverlayWindow()
    if (!overlay || overlay.isDestroyed()) return
    if (!overlay.isVisible()) overlay.show()
    overlay.webContents.send(IPC.events.overlayAnswer, {
      question: assertString(answer?.question ?? '', 'question', 4000),
      text: assertString(answer?.text ?? '', 'text', 20000),
      done: Boolean(answer?.done)
    })
  })

  // ---- overlay ----
  h(IPC.overlay.toggle, () => ({ visible: toggleOverlay() }))
  h(IPC.overlay.setOpacity, (_e, v) => {
    const overlay = getOverlayWindow()
    if (overlay) overlay.setOpacity(Math.min(1, Math.max(0.3, Number(v) || 1)))
  })
  h(IPC.overlay.moveNextDisplay, () => {
    const overlay = getOverlayWindow()
    const displays = screen.getAllDisplays()
    if (!overlay || displays.length === 0) return { display: 0, total: displays.length }
    const [ox, oy] = overlay.getPosition()
    const currentIdx = displays.findIndex((d) => {
      const b = d.bounds
      return ox >= b.x && ox < b.x + b.width && oy >= b.y && oy < b.y + b.height
    })
    const nextIdx = (Math.max(0, currentIdx) + 1) % displays.length
    const target = displays[nextIdx].workArea
    const [w, h2] = overlay.getSize()
    overlay.setPosition(
      Math.round(target.x + (target.width - w) / 2),
      Math.round(target.y + Math.max(24, (target.height - h2) / 4))
    )
    overlay.setAlwaysOnTop(true, 'screen-saver') // re-assert on the new display
    overlay.show()
    return { display: nextIdx + 1, total: displays.length }
  })

  // ---- shell ----
  h(IPC.shell.openExternal, (_e, url) => {
    const u = assertString(url, 'url', 2000)
    if (/^https?:\/\//i.test(u)) return shell.openExternal(u)
    throw new Error('Only http(s) URLs may be opened externally')
  })
}

export function pushShortcut(action: ShortcutAction): void {
  broadcast(IPC.events.shortcut, action)
}

export function pushNavigate(page: string): void {
  const win = BrowserWindow.getAllWindows()[0]
  win?.webContents.send(IPC.events.navigate, page)
}

export { broadcast }

// Avoid accidental secret leakage in main-process logs.
const origError = console.error
console.error = (...args: unknown[]) => origError(...args.map((a) => (typeof a === 'string' ? redact(a) : a)))
