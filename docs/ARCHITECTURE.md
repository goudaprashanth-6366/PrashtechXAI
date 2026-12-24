# Architecture

## Processes

```
┌───────────────────────────── Electron ─────────────────────────────┐
│                                                                     │
│  Main process (Node)                 Renderer(s) (sandboxed Chrome) │
│  ─────────────────────               ───────────────────────────── │
│  • App lifecycle, windows            • React + Tailwind UI          │
│  • Global shortcuts, tray            • index.html  → main dashboard │
│  • CSP + permission handlers         • overlay.html → floating UI   │
│  • SQLite (better-sqlite3)                      │                   │
│  • safeStorage credentials                      │ window.prashtech  │
│  • AI providers (network here)                  ▼                   │
│  • Privacy / usage / settings        ┌─────────────────────┐        │
│        ▲                             │ preload (contextBridge)│      │
│        └──────── ipcMain.handle ─────┤  typed, validated IPC  │      │
│                                      └─────────────────────┘        │
└─────────────────────────────────────────────────────────────────────┘
```

Keys and all AI network calls live in the **main process**; the renderer never
sees a credential.

## Directory layout

```
src/
  shared/            Types, constants, IPC channel names, pure logic
    types.ts         Full IPC + domain contract
    constants.ts     Brand, free-tier registry, defaults
    freeTier.ts      Free Mode enforcement (pure, tested)
    cost.ts          Cost/token estimation (pure, tested)
    errors.ts        Error classification + redaction (tested)
    shortcuts.ts     Conflict detection (pure, tested)
    ipc.ts           Channel name registry
  main/
    index.ts         Lifecycle, CSP, shortcuts, tray, retention
    ipc.ts           Validated IPC handlers
    windows/         Main + overlay window factories
    services/
      database.ts    SQLite schema + repositories
      credentials.ts safeStorage vault + env detection
      settings.ts    Persisted settings
      usage.ts       Usage accumulation + snapshot
      privacy.ts     Capability detection + content protection
      ai/            Provider abstraction
        types.ts     AIProvider interface
        gemini.ts    Google GenAI SDK (default)
        openaiCompatible.ts  OpenAI + Groq (SSE)
        ollama.ts    Local models
        index.ts     Registry, Free Mode gate, streaming orchestration
  preload/
    index.ts         contextBridge API
    index.d.ts       window.prashtech typing
  renderer/
    main.tsx         App bootstrap
    overlay.tsx      Floating overlay bootstrap
    App.tsx          Shell: sidebar + page router
    lib/             api accessor, global store
    hooks/           useGenerate (streaming), useSpeech (mic/STT)
    components/      Logo, Sidebar, TopBar, UI kit, Markdown
    pages/           The 12 feature pages
tests/               Vitest unit tests (pure modules)
resources/icons/     Generated brand icon set
docs/                Documentation
```

## Data model (SQLite)

- `sessions` — one row per conversation (chat/live/meeting/coding/interview/screen).
- `messages` — messages per session (FK cascade).
- `knowledge_docs` — uploaded reference material + extracted text.
- `usage_log` — per-request token/cost rows for daily/monthly rollups.
- `kv` — settings and small state.

Retention deletes messages/usage older than N days on startup.

## AI generation flow

1. A page calls `useGenerate().run(...)`.
2. Preload → `ai:generate` IPC with a `requestId`.
3. Main `generate()` enforces Free Mode, resolves the key, builds the system
   prompt (length + language), and calls the provider's streaming method.
4. Provider streams deltas; main emits `delta`/`done`/`error` back over `ai:stream`.
5. The hook accumulates text; usage is logged on `done`.
6. `ai:cancel` aborts via `AbortController`. Transient errors retry with backoff.

## Design system

Brand tokens (Forest `#2d493b`, Cream `#f3fadb`, Coral `#ff7f50`) are defined as
CSS variables with light/dark values and surfaced through Tailwind tokens
(`bg-surface`, `text-ink`, `bg-accent`, …). Components use semantic tokens so both
themes share one brand identity.
