# Installation

## Requirements

- Node.js 20+ (tested on Node 22)
- npm 9+
- Linux build dependencies for native modules: `build-essential`, `python3`
- For running the GUI on Linux: a desktop session (X11 or Wayland) with
  `libnss3`, `libgtk-3-0`, `libgbm1` installed (present on standard Ubuntu).

## From source (development)

```bash
cd PrashtechXAI
npm install        # also rebuilds better-sqlite3 for Electron (postinstall)
npm run dev
```

If the native SQLite module fails to load, rebuild it explicitly:

```bash
npm run rebuild
```

## Production build

```bash
npm run build      # type-check + bundle main/preload/renderer into out/
npm start          # preview the built app
```

## Building installers

Build Ubuntu first (recommended, and the only target verified on this machine):

```bash
npm run dist:linux
```

Artifacts are written to `release/`:

- `PrashtechXAI-amd64.deb`
- `PrashtechXAI.AppImage`

Other platforms (must be built on / signed for that OS):

```bash
npm run dist:win   # PrashtechXAI-Setup.exe (build on Windows; unsigned by default)
npm run dist:mac   # PrashtechXAI.dmg (build on macOS; needs icon.icns + signing)
```

### Installing the .deb

```bash
sudo dpkg -i release/PrashtechXAI-amd64.deb
sudo apt-get -f install   # if dependencies are missing
```

This installs a desktop entry and application-menu launcher. Uninstall with:

```bash
sudo apt-get remove prashtechxai
```

### Running the AppImage

```bash
chmod +x release/PrashtechXAI.AppImage
./release/PrashtechXAI.AppImage
```

## Platform build limitations

- **macOS**: `.dmg` requires an `icon.icns` and Apple code-signing/notarization to
  run without Gatekeeper warnings. Generate `resources/icons/icon.icns` on macOS.
- **Windows**: `.exe` (NSIS) is unsigned unless you provide a code-signing
  certificate; SmartScreen may warn on first run.
- Native SQLite is rebuilt per platform; cross-building native modules is not
  supported — build each installer on its own OS.
