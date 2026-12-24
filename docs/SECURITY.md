# Security Architecture

PrashtechXAI follows Electron's recommended hardening.

## Process isolation

- **Context isolation: ON** for every window.
- **Sandbox: ON** for every renderer.
- **Node integration: OFF** in renderers.
- The renderer talks to the main process **only** through a typed `contextBridge`
  API (`window.prashtech`) exposed by the preload script. No Node, `ipcRenderer`,
  or `require` is reachable from page code.

## IPC

- Every channel is defined once in `src/shared/ipc.ts` and handled with
  `ipcMain.handle`.
- Handlers **validate every argument**: provider ids are allow-listed, strings are
  length-bounded, numbers are clamped. Invalid input throws before any work.
- `shell.openExternal` only opens `http(s)` URLs; all other navigation is blocked
  and in-app `window.open` is denied.

## Content Security Policy

- A strict CSP is applied in production (`script-src 'self'`, `connect-src 'self'`,
  no remote origins). Development loosens it only for Vite HMR.
- The HTML files also ship a matching `<meta>` CSP.

## Credentials

- API keys are encrypted with the OS keyring via Electron **`safeStorage`** and
  stored in `userData/secure/credentials.vault` with `0600` permissions.
- Keys are **never** hardcoded, logged, bundled, or committed. `console.error` is
  wrapped to redact anything resembling a key or bearer token.
- Authorized environment variables are read but never persisted or echoed.

## AI requests

- All provider network calls run in the **main process**, never the renderer, so
  keys never enter page memory.
- Streaming, cancellation (AbortController), retry with exponential backoff, and
  error normalization are centralized.

## Data & files

- All data is local (SQLite in `userData`). No telemetry, no external sync.
- SQLite access uses **parameterized statements** only (no string-built SQL).
- Uploaded documents are size-capped; knowledge search strips SQL wildcards.
- The app requests no unnecessary OS permissions; microphone and screen capture
  are requested explicitly, per use, and only `media` permission is granted.

## What we never do

- Never disable the sandbox to fix startup issues.
- Never extract credentials from ChatGPT, Gemini, Codex, Claude or any other login
  session.
- Never purchase credits or enable paid billing automatically.

## Reporting

For local personal use. If you find a security issue, do not include secrets in
the report; describe the reproduction steps instead.
