# PrashtechXAI

**Intelligence Beyond Limits.**

PrashtechXAI is a personal AI desktop assistant for Ubuntu Linux (with Windows and
macOS support), inspired by the usefulness of live-assistant apps and built from
scratch with original branding and a privacy-first, security-first architecture.

Google Gemini is the default provider, with **Free Mode on by default** so you only
ever use verified free-tier models unless you explicitly opt in to paid ones.

## Features

- **AI Chat** — streaming responses, markdown + syntax-highlighted code, image &
  document attachments, conversation history, regenerate, stop.
- **Live Assistant** — microphone capture, on-device transcription (Web Speech
  API), automatic question detection, streamed answers, multi-language.
- **Meeting Assistant** — consent-based transcription, summaries, key points,
  action items, export.
- **Interview Practice** — technical / HR / coding, mock interviews, feedback.
- **Interview Copilot** — real-time resume-based answer engine: speak a question →
  auto-detect → classify → retrieve resume/project context → stream a truthful,
  first-person answer to the screen and overlay. Paired with a **Resume & Projects**
  knowledge manager.
- **Coding Assistant** — generation, debugging, complexity analysis, screenshots.
- **Screen Analysis** — permission-based capture or upload, vision Q&A, OCR via
  the model.
- **Knowledge Base** — upload local docs, search, and answer questions from them.
- **Floating Overlay** — always-on-top, draggable, adjustable transparency.
- **Privacy Center** — honest OS content-protection status and safe alternatives.
- **API Usage** — estimated tokens and cost, Free Mode, budgets.
- **Settings** — providers, keys (OS-encrypted), audio, overlay, shortcuts, theme.

## Tech stack

Electron · React · TypeScript · Vite (electron-vite) · Tailwind CSS · SQLite
(better-sqlite3) · Google GenAI SDK · Lucide · Vitest · electron-builder.

## Quick start

```bash
npm install          # installs deps and rebuilds the native SQLite module
npm run dev          # launch in development
npm test             # run the unit tests
npm run build        # type-check + bundle
npm run dist:linux   # build the .deb and .AppImage installers
```

Then open **Settings → AI Provider & API Keys**, paste a Google Gemini key, and
press **Save & Connect**. See [API_SETUP.md](docs/API_SETUP.md).

## Documentation

| Doc | Purpose |
|-----|---------|
| [INSTALLATION.md](docs/INSTALLATION.md) | Install & build |
| [USER_GUIDE.md](docs/USER_GUIDE.md) | Using every feature |
| [API_SETUP.md](docs/API_SETUP.md) | Configuring Gemini & other providers |
| [SECURITY.md](docs/SECURITY.md) | Security architecture |
| [PRIVACY.md](docs/PRIVACY.md) | Presentation privacy, honestly |
| [TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | Fixing common problems |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | How it is built |
| [CHANGELOG.md](docs/CHANGELOG.md) | Version history |

## Privacy & honesty

PrashtechXAI never claims the overlay is hidden from screen capture unless your OS
provides real content protection, and never guarantees invisibility during
entire-screen sharing. On Linux (X11/Wayland) protection is limited or
unavailable — the app tells you so and offers safe alternatives. It never bypasses
proctoring, monitoring or participant-consent requirements.

## License

MIT.
