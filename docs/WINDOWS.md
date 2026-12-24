# PrashtechXAI on Windows 11

PrashtechXAI runs on Windows 10/11 using the same Electron + React + TypeScript
codebase as the Ubuntu version — no separate app. The Ubuntu build is unaffected.

## Native presentation privacy on Windows

On Windows, Presentation Privacy uses the **native OS capability**: Electron's
`setContentProtection(true)` calls **`SetWindowDisplayAffinity`** with
**`WDA_EXCLUDEFROMCAPTURE`** (available on Windows 10 2004 / build 19041 and all of
Windows 11). Protected windows are excluded from most screen captures and
screenshots and appear black to capturers.

The app performs **Windows-specific capability detection**:
- Detects Windows 11 vs 10 and the build number (from `os.release()`).
- Reports **Supported** when `WDA_EXCLUDEFROMCAPTURE` is available (build ≥ 19041).
- Reports **Limited** on older Windows 10 builds (only the weaker `WDA_MONITOR`
  behavior exists) and tells you to update Windows.
- Protection is re-asserted when a window is shown, for reliability.

### Honesty (unchanged policy)
- The app never claims the overlay is excluded unless the OS supports it.
- **Entire-screen sharing is never guaranteed invisible** on any OS — some
  DRM-grade or hardware capture paths can bypass protection. The Privacy Center
  states this and keeps "Entire-screen sharing" as a *verify-manually* item.
- PrashtechXAI does not bypass interview monitoring, proctoring or security
  controls.

## Building the Windows .exe installer

The installer is **NSIS**, producing `PrashtechXAI-Setup.exe`.

### On a Windows 11 machine (recommended)
```powershell
git clone <this repo>  # or copy the project folder
cd PrashtechXAI
npm install            # rebuilds the native SQLite module for Windows
npm run dist:win
```
Output: `release/PrashtechXAI-Setup.exe`. The installer:
- lets the user choose the install directory,
- creates Desktop and Start-menu shortcuts,
- **preserves app data on uninstall** (resumes, settings, keys, history),
- is unsigned by default (Windows SmartScreen may warn on first run — click
  *More info → Run anyway*, or provide a code-signing certificate via
  `CSC_LINK`/`CSC_KEY_PASSWORD` for production).

### Cross-building from Linux (optional)
electron-builder can build the Windows installer on Linux **only if Wine is
installed** (it runs `makensis` under Wine):
```bash
sudo apt-get install -y wine64   # plus i386 arch on some systems
npm run dist:win
```
Without Wine the Windows build cannot be produced on Linux — build on Windows
instead. The Ubuntu `.deb`/`.AppImage` are built with `npm run dist:linux`.

**Native module note (cross-build only):** electron-builder does not cross-compile
native C++ addons, so a Linux cross-build would otherwise bundle the *Linux*
`better-sqlite3` binary and crash on Windows. Before packaging, stage the Windows
prebuilt and restore the Linux one afterwards:
```bash
cd node_modules/better-sqlite3
cp build/Release/better_sqlite3.node /tmp/bsq-linux.node          # backup
npx prebuild-install -r electron -t <electronVersion> --arch x64 --platform win32
cd ../../ && npx electron-builder --win                            # packs the Windows .node
cp /tmp/bsq-linux.node node_modules/better-sqlite3/build/Release/better_sqlite3.node  # restore
```
Building natively **on Windows** avoids all of this — `npm install` fetches the
correct Windows binary automatically.

## Verifying capture protection during Google Meet (manual, on Windows 11)

Do this on the actual Windows 11 machine with a **separate receiving device**
(a second PC/phone, or a second account on another machine):

1. Launch PrashtechXAI, open **Privacy Center**, confirm status shows
   **Supported** and "Windows 11 (build …)".
2. Toggle **Presentation Privacy ON**. Open the floating overlay with some content.
3. Join a Google Meet from this Windows machine and **present**:
   - **Share a window** (e.g. your browser) → on the receiving device, confirm the
     PrashtechXAI overlay is **not** visible. ✅ expected: excluded.
   - **Share "Your Entire Screen"** → on the receiving device, observe whether the
     overlay appears. With `WDA_EXCLUDEFROMCAPTURE` it is typically excluded (shows
     black), **but this is not guaranteed** — record what you actually see.
4. Repeat with **Microsoft Teams**, **Zoom**, **OBS Studio**, and the **Snipping
   Tool** / `PrtSc`. Record Supported/Not for each.
5. Toggle Presentation Privacy **OFF** and confirm the overlay becomes visible in
   capture (proves the toggle is doing something real).

If any target shows the overlay during entire-screen sharing, use a **single
window / tab share** or the **Separate Private Display** mode instead.

> This checklist must be run on real Windows 11 hardware with a real receiver. It
> cannot be validated from the Linux development machine.
