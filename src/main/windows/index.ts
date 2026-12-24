import { join } from 'node:path'
import { BrowserWindow, shell } from 'electron'

const isDev = !!process.env.ELECTRON_RENDERER_URL

let mainWindow: BrowserWindow | null = null
let overlayWindow: BrowserWindow | null = null

const preload = join(__dirname, '../preload/index.js')

function secureWebPreferences() {
  return {
    preload,
    sandbox: true,
    contextIsolation: true,
    nodeIntegration: false,
    webSecurity: true,
    allowRunningInsecureContent: false
  }
}

function loadRoute(win: BrowserWindow, htmlFile: string): void {
  if (isDev) {
    win.loadURL(`${process.env.ELECTRON_RENDERER_URL}/${htmlFile}`)
  } else {
    win.loadFile(join(__dirname, `../renderer/${htmlFile}`))
  }
}

export function createMainWindow(): BrowserWindow {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 940,
    minHeight: 640,
    show: false,
    backgroundColor: '#2d493b',
    title: 'PrashtechXAI',
    autoHideMenuBar: true,
    webPreferences: secureWebPreferences()
  })

  mainWindow.on('ready-to-show', () => mainWindow?.show())

  // Block in-app navigation to external origins; open them in the OS browser.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) shell.openExternal(url)
    return { action: 'deny' }
  })
  mainWindow.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file:') && !url.startsWith(process.env.ELECTRON_RENDERER_URL ?? '::none::')) {
      e.preventDefault()
      if (url.startsWith('http')) shell.openExternal(url)
    }
  })

  loadRoute(mainWindow, 'index.html')
  mainWindow.on('closed', () => (mainWindow = null))
  return mainWindow
}

export function createOverlayWindow(): BrowserWindow {
  overlayWindow = new BrowserWindow({
    width: 380,
    height: 480,
    show: false,
    frame: false,
    transparent: true,
    resizable: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    backgroundColor: '#00000000',
    title: 'PrashtechXAI Overlay',
    webPreferences: secureWebPreferences()
  })
  overlayWindow.setAlwaysOnTop(true, 'screen-saver')
  overlayWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  loadRoute(overlayWindow, 'overlay.html')
  overlayWindow.on('closed', () => (overlayWindow = null))
  return overlayWindow
}

export function getMainWindow(): BrowserWindow | null {
  return mainWindow
}

export function getOverlayWindow(): BrowserWindow | null {
  return overlayWindow
}

export function allWindows(): BrowserWindow[] {
  return [mainWindow, overlayWindow].filter((w): w is BrowserWindow => !!w)
}

export function toggleOverlay(): boolean {
  if (!overlayWindow) createOverlayWindow()
  if (!overlayWindow) return false
  if (overlayWindow.isVisible()) {
    overlayWindow.hide()
    return false
  }
  overlayWindow.show()
  return true
}

export function showMainWindow(): void {
  if (!mainWindow) createMainWindow()
  mainWindow?.show()
  mainWindow?.focus()
}
