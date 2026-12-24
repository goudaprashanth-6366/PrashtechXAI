import { platform, release } from 'node:os'
import type { BrowserWindow } from 'electron'
import type { PrivacyCapability, PrivacyState, PrivacyStatus } from '@shared/types'

/** Parse the Windows build number from os.release() (e.g. "10.0.22631" -> 22631). */
export function windowsBuild(osRelease: string): number {
  const parts = osRelease.split('.')
  return parts.length >= 3 ? parseInt(parts[2], 10) || 0 : 0
}

/** Windows 11 is build 22000+. */
export function isWindows11(osRelease: string): boolean {
  return windowsBuild(osRelease) >= 22000
}

/** WDA_EXCLUDEFROMCAPTURE (reliable capture exclusion) exists since Win10 2004 (build 19041). */
export function supportsExcludeFromCapture(osRelease: string): boolean {
  return windowsBuild(osRelease) >= 19041
}

/**
 * Pure capability computation (testable without Electron/OS).
 *
 * HONESTY POLICY (required by product spec):
 *  - Never claim the overlay is excluded from capture unless the OS provides a
 *    real, supported mechanism (setContentProtection).
 *  - Linux: 'unsupported' (Wayland) / 'limited' (X11) — no per-window exclusion API.
 *  - Windows/macOS: 'supported' via the native OS API, but entire-screen sharing
 *    is never guaranteed invisible.
 */
export function computeCapability(
  p: NodeJS.Platform | string,
  osRelease: string,
  env: Record<string, string | undefined>
): PrivacyCapability {
  const sessionType =
    p === 'linux'
      ? (env.XDG_SESSION_TYPE || (env.WAYLAND_DISPLAY ? 'wayland' : 'x11')).toLowerCase()
      : p === 'win32'
        ? 'win'
        : p === 'darwin'
          ? 'darwin'
          : 'unknown'

  let contentProtection: PrivacyStatus = 'unverified'
  const notes: string[] = []

  const desktop = (env.XDG_CURRENT_DESKTOP || env.DESKTOP_SESSION || env.GDMSESSION || '').toLowerCase()
  const compositor = desktop.includes('gnome')
    ? 'GNOME (Mutter)'
    : desktop.includes('kde') || desktop.includes('plasma')
      ? 'KDE (KWin)'
      : desktop.includes('sway') || desktop.includes('wlroots') || desktop.includes('hyprland')
        ? 'wlroots-based'
        : desktop || 'unknown'

  if (p === 'win32') {
    const build = windowsBuild(osRelease)
    const win11 = isWindows11(osRelease)
    const excludeCapable = supportsExcludeFromCapture(osRelease)
    notes.push(`Detected ${win11 ? 'Windows 11' : 'Windows 10'} (build ${build || 'unknown'}).`)
    if (excludeCapable) {
      contentProtection = 'supported'
      notes.push(
        'Native content protection is available via SetWindowDisplayAffinity with WDA_EXCLUDEFROMCAPTURE ' +
          '(Windows 10 2004+/Windows 11), applied by Electron setContentProtection. Protected windows are excluded from ' +
          'most screen captures and screenshots and appear black to capturers.'
      )
      notes.push('Entire-screen DRM-grade or hardware capture tools may still bypass protection — never guaranteed invisible.')
    } else {
      // Older Windows 10 (<2004) only supports WDA_MONITOR (shows black, less reliable).
      contentProtection = 'limited'
      notes.push('This Windows 10 build predates WDA_EXCLUDEFROMCAPTURE (2004/build 19041); only the older WDA_MONITOR behavior is available. Update Windows for reliable capture exclusion.')
    }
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

  return { platform: p, sessionType, contentProtection, overlayProtected: contentProtection, notes }
}

/** Detect capability for the current process/OS. */
export function detectCapability(): PrivacyCapability {
  return computeCapability(platform(), release(), process.env)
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
      // Re-assert on show: on Windows the display-affinity can need re-applying
      // after the window is recreated/shown; this keeps protection reliable.
      w.on('show', () => {
        try {
          w.setContentProtection(this.enabled)
        } catch {
          /* ignore */
        }
      })
    } catch {
      /* ignore */
    }
  }
}
