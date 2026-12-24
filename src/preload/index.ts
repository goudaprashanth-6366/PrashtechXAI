import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '@shared/ipc'
import type {
  AppSettings,
  CopilotSettings,
  GenerateRequest,
  OverlayAnswer,
  PrashtechAPI,
  ProjectDetail,
  ProviderId,
  ResumeProfile,
  SessionKind,
  ShortcutAction,
  StreamEvent,
  ChatMessage
} from '@shared/types'

const api: PrashtechAPI = {
  system: {
    getStatus: () => ipcRenderer.invoke(IPC.system.getStatus)
  },
  providers: {
    list: () => ipcRenderer.invoke(IPC.providers.list),
    listModels: (p: ProviderId) => ipcRenderer.invoke(IPC.providers.listModels, p),
    test: (p: ProviderId) => ipcRenderer.invoke(IPC.providers.test, p)
  },
  credentials: {
    save: (p: ProviderId, key: string) => ipcRenderer.invoke(IPC.credentials.save, p, key),
    remove: (p: ProviderId) => ipcRenderer.invoke(IPC.credentials.remove, p),
    status: () => ipcRenderer.invoke(IPC.credentials.status),
    isEncryptionAvailable: () => ipcRenderer.invoke(IPC.credentials.encryptionAvailable)
  },
  ai: {
    generate: (req: GenerateRequest) => ipcRenderer.invoke(IPC.ai.generate, req),
    cancel: (requestId: string) => ipcRenderer.invoke(IPC.ai.cancel, requestId),
    onStream: (cb: (e: StreamEvent) => void) => {
      const listener = (_e: unknown, payload: StreamEvent) => cb(payload)
      ipcRenderer.on(IPC.ai.stream, listener)
      return () => ipcRenderer.removeListener(IPC.ai.stream, listener)
    }
  },
  sessions: {
    list: (kind?: SessionKind) => ipcRenderer.invoke(IPC.sessions.list, kind),
    create: (kind: SessionKind, title: string) => ipcRenderer.invoke(IPC.sessions.create, kind, title),
    rename: (id: string, title: string) => ipcRenderer.invoke(IPC.sessions.rename, id, title),
    remove: (id: string) => ipcRenderer.invoke(IPC.sessions.remove, id),
    messages: (id: string) => ipcRenderer.invoke(IPC.sessions.messages, id),
    addMessage: (m: Omit<ChatMessage, 'id' | 'createdAt'>) => ipcRenderer.invoke(IPC.sessions.addMessage, m),
    clearAll: () => ipcRenderer.invoke(IPC.sessions.clearAll),
    export: (id: string, format: 'txt' | 'md' | 'json') => ipcRenderer.invoke(IPC.sessions.export, id, format)
  },
  usage: {
    snapshot: () => ipcRenderer.invoke(IPC.usage.snapshot),
    reset: () => ipcRenderer.invoke(IPC.usage.reset)
  },
  privacy: {
    state: () => ipcRenderer.invoke(IPC.privacy.state),
    setEnabled: (on: boolean) => ipcRenderer.invoke(IPC.privacy.setEnabled, on),
    verify: () => ipcRenderer.invoke(IPC.privacy.verify)
  },
  knowledge: {
    list: () => ipcRenderer.invoke(IPC.knowledge.list),
    add: (doc) => ipcRenderer.invoke(IPC.knowledge.add, doc),
    rename: (id: string, title: string) => ipcRenderer.invoke(IPC.knowledge.rename, id, title),
    remove: (id: string) => ipcRenderer.invoke(IPC.knowledge.remove, id),
    search: (q: string) => ipcRenderer.invoke(IPC.knowledge.search, q)
  },
  settings: {
    get: () => ipcRenderer.invoke(IPC.settings.get),
    update: (patch: Partial<AppSettings>) => ipcRenderer.invoke(IPC.settings.update, patch),
    checkShortcuts: (s: Record<ShortcutAction, string>) => ipcRenderer.invoke(IPC.settings.checkShortcuts, s)
  },
  resume: {
    list: () => ipcRenderer.invoke(IPC.resume.list),
    get: (id: string) => ipcRenderer.invoke(IPC.resume.get, id),
    save: (resume: Partial<ResumeProfile> & { name: string }) => ipcRenderer.invoke(IPC.resume.save, resume),
    remove: (id: string) => ipcRenderer.invoke(IPC.resume.remove, id),
    setActive: (id: string | null) => ipcRenderer.invoke(IPC.resume.setActive, id),
    getActive: () => ipcRenderer.invoke(IPC.resume.getActive)
  },
  projects: {
    list: () => ipcRenderer.invoke(IPC.projects.list),
    save: (project: Partial<ProjectDetail> & { name: string }) => ipcRenderer.invoke(IPC.projects.save, project),
    remove: (id: string) => ipcRenderer.invoke(IPC.projects.remove, id)
  },
  copilot: {
    getSettings: () => ipcRenderer.invoke(IPC.copilot.getSettings),
    updateSettings: (patch: Partial<CopilotSettings>) => ipcRenderer.invoke(IPC.copilot.updateSettings, patch),
    pushToOverlay: (answer: OverlayAnswer) => ipcRenderer.invoke(IPC.copilot.pushToOverlay, answer)
  },
  overlay: {
    toggle: () => ipcRenderer.invoke(IPC.overlay.toggle),
    setOpacity: (v: number) => ipcRenderer.invoke(IPC.overlay.setOpacity, v),
    moveNextDisplay: () => ipcRenderer.invoke(IPC.overlay.moveNextDisplay)
  },
  shell: {
    openExternal: (url: string) => ipcRenderer.invoke(IPC.shell.openExternal, url)
  },
  events: {
    onShortcut: (cb: (action: ShortcutAction) => void) => {
      const listener = (_e: unknown, action: ShortcutAction) => cb(action)
      ipcRenderer.on(IPC.events.shortcut, listener)
      return () => ipcRenderer.removeListener(IPC.events.shortcut, listener)
    },
    onNavigate: (cb: (page: string) => void) => {
      const listener = (_e: unknown, page: string) => cb(page)
      ipcRenderer.on(IPC.events.navigate, listener)
      return () => ipcRenderer.removeListener(IPC.events.navigate, listener)
    },
    onOverlayAnswer: (cb: (answer: OverlayAnswer) => void) => {
      const listener = (_e: unknown, answer: OverlayAnswer) => cb(answer)
      ipcRenderer.on(IPC.events.overlayAnswer, listener)
      return () => ipcRenderer.removeListener(IPC.events.overlayAnswer, listener)
    }
  }
}

contextBridge.exposeInMainWorld('prashtech', api)
