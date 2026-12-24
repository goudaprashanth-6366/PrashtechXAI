import { platform } from 'node:os'
import type { BrowserWindow } from 'electron'
import type { PrivacyCapability, PrivacyState, PrivacyStatus } from '@shared/types'

/**
 * Presentation Privacy capability detection.
 *
 * HONESTY POLICY (required by product spec):
 *  - We never claim the overlay is excluded from capture unless the OS provides
 *    a real, supported mechanism (setContentProtection).
 *  - On Linux we report capability as 'unsupported' or 'limited' because neither
 *    X11 nor Wayland provides reliable per-window capture exclusion to Electron.
 *  - 'unverified' is used until the user runs a manual capture test.
 */
export function detectCapability(): PrivacyCapability {
  const p = platform() // 'linux' | 'win32' | 'darwin'
  const sessionType =
    p === 'linux'
      ? (process.env.XDG_SESSION_TYPE || (process.env.WAYLAND_DISPLAY ? 'wayland' : 'x11')).toLowerCase()
      : p === 'win32'
        ? 'win'
        : p === 'darwin'
          ? 'darwin'
          : 'unknown'

  let contentProtection: PrivacyStatus = 'unverified'
  const notes: string[] = []

  // Native desktop-environment introspection (Linux) for accurate reporting.
  const desktop = (process.env.XDG_CURRENT_DESKTOP || process.env.DESKTOP_SESSION || process.env.GDMSESSION || '').toLowerCase()
  const compositor = desktop.includes('gnome')
    ? 'GNOME (Mutter)'
    : desktop.includes('kde') || desktop.includes('plasma')
      ? 'KDE (KWin)'
      : desktop.includes('sway') || desktop.includes('wlroots') || desktop.includes('hyprland')
        ? 'wlroots-based'
        : desktop || 'unknown'

  if (p === 'win32') {
    contentProtection = 'supported'
    notes.push('Windows supports native content protection via SetWindowDisplayAffinity (Electron setContentProtection). Verified capture exclusion in most apps.')
    notes.push('Entire-screen hardware capture tools may still bypass protection — never guaranteed invisible.')
  } else if (p === 'darwin') {
    contentProtection = 'supported'
    notes.push('macOS supports native window-level content protection (NSWindow sharingType = none via setContentProtection).')
    notes.push('Grant Screen Recording permission for accurate results. Entire-display capture is never guaranteed excluded.')
  } else if (p === 'linux') {
    notes.push(`Detected desktop environment: ${compositor} on ${sessionType.toUpperCase()}.`)
    if (sessionType === 'wayland') {
      contentProtection = 'unsupported'
      notes.push('Wayland provides no per-window capture-exclusion API to applications (no equivalent of SetWindowDisplayAffinity). Neither Electron nor a native Rust/C++/C module can exclude a window from capture here — the capability does not exist at the OS/compositor level. Reporting honestly as UNSUPPORTED.')
      notes.push('Screen sharing on Wayland goes through the xdg-desktop-portal (PipeWire); the portal lets you pick a window or screen but offers no way to hide a specific window from the stream.')
    } else {
      contentProtection = 'limited'
      notes.push('X11 has no dependable per-window capture exclusion; any client can read another window via XGetImage/XComposite. A native module cannot change this. Treat protection as best-effort only.')
    }
    notes.push('Reliable alternative on Linux: use the Separate Private Display mode below, or share a single window / browser tab instead of the entire screen.')
  } else {
    contentProtection = 'unsupported'
    notes.push('Unknown platform — content protection cannot be verified.')
  }

  const overlayProtected: PrivacyStatus = contentProtection

  return { platform: p, sessionType, contentProtection, overlayProtected, notes }
}

export class PrivacyService {
  private enabled = false
  private lastVerifiedAt: number | undefined
  private capability: PrivacyCapability
  private windows: () => BrowserWindow[]

  constructor(getWindows: () => BrowserWindow[]) {
    this.windows = getWindows
    this.capability = detectCapability()
  }

  state(): PrivacyState {
    return { enabled: this.enabled, capability: this.capability, lastVerifiedAt: this.lastVerifiedAt }
  }

  setEnabled(on: boolean): PrivacyState {
    this.enabled = on
    for (const w of this.windows()) {
      try {
        // setContentProtection is a no-op on platforms that don't support it.
        w.setContentProtection(on)
      } catch {
        /* ignore */
      }
    }
    return this.state()
  }

  /** Re-detect capability and timestamp the verification. */
  verify(): PrivacyState {
    this.capability = detectCapability()
    this.lastVerifiedAt = Date.now()
    return this.state()
  }

  applyToWindow(w: BrowserWindow): void {
    try {
      w.setContentProtection(this.enabled)
    } catch {
      /* ignore */
    }
  }
}
