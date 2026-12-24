import { app, BrowserWindow, globalShortcut, Menu, Tray, nativeImage, session, desktopCapturer } from 'electron'
import { join } from 'node:path'
import type { ShortcutAction } from '@shared/types'
import { initDatabase, applyRetention } from './services/database'
import { getSettings } from './services/settings'
import { PrivacyService } from './services/privacy'
import { registerIpc, pushShortcut, pushNavigate } from './ipc'
import {
  createMainWindow,
  createOverlayWindow,
  allWindows,
  showMainWindow,
  toggleOverlay,
  getOverlayWindow,
  getMainWindow
} from './windows'

let tray: Tray | null = null
let privacy: PrivacyService

// Enforce a single instance so global shortcuts and the tray stay coherent.
const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
}

app.on('second-instance', () => showMainWindow())

function installCsp(): void {
  const isDev = !!process.env.ELECTRON_RENDERER_URL
  // Dev needs 'unsafe-inline'/eval for Vite HMR; production is strict.
  const csp = isDev
    ? "default-src 'self' 'unsafe-inline' data: blob: ws: http://localhost:*; img-src 'self' data: blob:; connect-src 'self' ws: http://localhost:*; script-src 'self' 'unsafe-inline' 'unsafe-eval'"
    : "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; script-src 'self'; connect-src 'self'"
  session.defaultSession.webRequest.onHeadersReceived((details, cb) => {
    cb({ responseHeaders: { ...details.responseHeaders, 'Content-Security-Policy': [csp] } })
  })

  // Deny all permission requests by default; renderer-level getUserMedia is
  // handled per-call by the OS. We explicitly allow only media here.
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(permission === 'media')
  })

  // Screen Analysis capture: resolve getDisplayMedia to a user-chosen source.
  // Only invoked when the renderer explicitly calls getDisplayMedia (Capture button).
  if (typeof session.defaultSession.setDisplayMediaRequestHandler === 'function') {
    session.defaultSession.setDisplayMediaRequestHandler(
      (_request, callback) => {
        desktopCapturer
          .getSources({ types: ['screen', 'window'] })
          .then((sources) => callback(sources.length ? { video: sources[0] } : {}))
          .catch(() => callback({}))
      },
      { useSystemPicker: true }
    )
  }
}

function registerShortcuts(): void {
  globalShortcut.unregisterAll()
  const { shortcuts } = getSettings()
  const bind = (action: ShortcutAction, handler: () => void) => {
    const accel = shortcuts[action]
    if (!accel) return
    try {
      globalShortcut.register(accel, handler)
    } catch {
      /* conflicting accelerator — surfaced in Settings */
    }
  }
  bind('toggleOverlay', () => toggleOverlay())
  bind('openDashboard', () => showMainWindow())
  bind('emergencyHide', () => {
    getOverlayWindow()?.hide()
    getMainWindow()?.hide()
  })
  // The rest are forwarded to the focused renderer to act on in-context.
  bind('toggleMic', () => pushShortcut('toggleMic'))
  bind('askAI', () => pushShortcut('askAI'))
  bind('captureScreenshot', () => pushShortcut('captureScreenshot'))
  bind('pauseAssistant', () => pushShortcut('pauseAssistant'))
  bind('copyResponse', () => pushShortcut('copyResponse'))
}

function createTray(): void {
  try {
    const icon = nativeImage.createFromPath(join(__dirname, '../../resources/icons/tray.png'))
    tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon)
    const menu = Menu.buildFromTemplate([
      { label: 'Open PrashtechXAI', click: () => showMainWindow() },
      { label: 'Toggle Overlay', click: () => toggleOverlay() },
      { type: 'separator' },
      { label: 'Live Assistant', click: () => { showMainWindow(); pushNavigate('live') } },
      { label: 'AI Chat', click: () => { showMainWindow(); pushNavigate('chat') } },
      { type: 'separator' },
      { label: 'Quit', click: () => app.quit() }
    ])
    tray.setToolTip('PrashtechXAI — Intelligence Beyond Limits.')
    tray.setContextMenu(menu)
    tray.on('click', () => showMainWindow())
  } catch {
    /* tray unsupported on this platform/session */
  }
}

app.whenReady().then(() => {
  app.setName('PrashtechXAI')
  initDatabase()

  const settings = getSettings()
  applyRetention(settings.dataRetentionDays)

  installCsp()

  privacy = new PrivacyService(() => allWindows())
  if (settings.privacyEnabled) privacy.setEnabled(true)

  registerIpc(privacy)

  const main = createMainWindow()
  privacy.applyToWindow(main)
  createOverlayWindow()
  const overlay = getOverlayWindow()
  if (overlay) privacy.applyToWindow(overlay)

  registerShortcuts()
  createTray()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
    else showMainWindow()
  })
})

app.on('will-quit', () => globalShortcut.unregisterAll())

app.on('window-all-closed', () => {
  // Keep running in tray on macOS; quit elsewhere when all windows close
  // unless the tray is active.
  if (process.platform !== 'darwin' && !tray) app.quit()
})
