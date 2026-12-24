# Presentation Privacy — honestly

PrashtechXAI includes a Presentation Privacy / Screen-Capture Protection module to
help keep private assistant content out of accidental screen shares. It is built
to be **honest about what your OS can and cannot do**.

## How it works

When you enable Presentation Privacy, the app asks the OS to protect its windows
from capture using the native mechanism (`setContentProtection`):

- **Windows 10/11** — `SetWindowDisplayAffinity`. Generally effective for app and
  window capture. Reported status: **supported**.
- **macOS** — window `sharingType = none`. Effective for window capture with Screen
  Recording permission granted. Reported status: **supported**.
- **Linux / X11** — no dependable per-window capture exclusion. Reported status:
  **limited** (best-effort only).
- **Linux / Wayland** — no per-window capture exclusion exposed to Electron.
  Reported status: **unsupported**.

The Privacy Center shows your live status: **Supported / Limited / Unsupported /
Unverified**, plus plain-language notes for your exact platform and session type.

## What we never claim

- We **never** claim the overlay is excluded from capture unless the OS provides a
  real, supported mechanism.
- We **never** guarantee invisibility during **entire-screen** sharing — on every
  platform, full-display capture can include protected windows.

## Verification checklist (do this manually)

Content protection depends on your exact OS, drivers and the capturing app, so
verify it yourself:

1. Enable Presentation Privacy in the Privacy Center.
2. Start a share in each target and check if the overlay is visible to others:
   - Google Meet (share a window, then the whole screen)
   - Microsoft Teams
   - Zoom
   - OBS Studio
   - Your OS native screenshot tool
   - **Entire-screen sharing** (expect the overlay to be visible)
3. Record the result per target. Use **Re-verify** to re-detect capability.

## Safe alternatives (especially on Linux)

- Share a **single application window**, not the whole screen.
- Share a **browser tab** instead of the desktop.
- Put the overlay on a **second display you do not share**.
- Use **Emergency Hide** (`Ctrl+Shift+H`) to instantly hide all app windows.

## Boundaries

PrashtechXAI does **not** bypass proctoring, monitoring, security controls, or
participant-consent requirements, and is not a tool for defeating them.
