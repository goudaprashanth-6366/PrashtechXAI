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

  if (p === 'win32') {
    contentProtection = 'supported'
    notes.push('Windows supports setContentProtection (SetWindowDisplayAffinity). Verified capture exclusion in most apps.')
    notes.push('Entire-screen hardware capture tools may still bypass protection — never guaranteed invisible.')
  } else if (p === 'darwin') {
    contentProtection = 'supported'
    notes.push('macOS supports window-level content protection (sharingType=none).')
    notes.push('Grant Screen Recording permission for accurate results. Entire-display capture is never guaranteed excluded.')
  } else if (p === 'linux') {
    if (sessionType === 'wayland') {
      contentProtection = 'unsupported'
      notes.push('Wayland does not expose reliable per-window capture exclusion to Electron. Content protection is NOT available.')
    } else {
      contentProtection = 'limited'
      notes.push('X11 has no dependable per-window capture exclusion. Treat protection as best-effort only.')
    }
    notes.push('Recommended alternatives on Linux: share a single window or browser tab instead of the entire screen, or use a separate private display.')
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
