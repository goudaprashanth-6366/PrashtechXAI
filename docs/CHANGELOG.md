# Changelog

All notable changes to PrashtechXAI are documented here.

## [1.3.3] — 2026-12-25 — Response language & reasoning-leak fix

Fixes GPT-OSS (and other models) replying in Arabic/Chinese to English prompts.
Two root causes: (1) the system prompt sent **no language instruction for the
default English**, so a multilingual model was free to drift; (2) Groq's default
`reasoning_format` is **raw**, which embeds GPT-OSS chain-of-thought (often in
other languages) as `<think>…</think>` inside the answer.

### Consistent response language
- New shared `languageDirective()` is applied by **every** feature and provider
  (AI Chat, Live, Meeting, Interview Copilot, Coding; Gemini/Groq/OpenAI/Ollama).
- English is **always pinned explicitly** (simple, professional English) — never
  left to the model to infer. English is the default.
- The directive **overrides the language of earlier conversation messages**, so
  history can't flip the output language.
- Global **Response Language** setting now offers **English, Auto Detect,
  Kannada, Hindi** (plus existing extras). "Auto Detect" mirrors the user's last
  message. The preference persists across restarts (unchanged storage).

### No reasoning in the final answer
- Groq reasoning models (GPT-OSS, DeepSeek, Qwen) are requested with
  `reasoning_format: 'parsed'`, so chain-of-thought is separated from content.
- A streaming-safe filter strips any `<think>/<reasoning>/<analysis>` blocks that
  still leak — across chunk boundaries — for all providers. The separate
  `reasoning` delta field is ignored.

### Tests
- 12 new unit tests (119 total): language pinning, Auto-Detect, history override,
  and reasoning stripping (including tags split across streamed chunks).

## [1.3.2] — 2026-12-25 — Groq Free Mode validation fix

Fixes `Free Mode is ON: "openai/gpt-oss-20b" is not verified free-tier.` even
though the Settings dropdown showed the model as free. Root cause: two
inconsistent free-tier checks — the Groq model list annotated **every** model
free for display, while the backend Free Mode gate only recognised a short
static registry, so GPT-OSS (and other current Groq models) were blocked.

### Single source of truth
- The model picker (frontend) and the Free Mode gate (backend) now both derive
  free-tier eligibility from the **same** `isFreeModel()` rule. They can no
  longer disagree.
- `isFreeModel('groq', …)` recognises Groq's free developer tier: its hosted
  models are free-tier eligible (the registry can still mark a specific model
  paid). **GPT-OSS 20B and 120B** are included.

### Model categories
- New `classifyModelKind()` separates **chat / transcription / tts / safety**
  models. The pickers for AI Chat, Live, Meeting, Interview Copilot and Coding
  now only offer **chat** models — Whisper (transcription), PlayAI/Orpheus (TTS)
  and Llama-Guard (safety) are no longer selectable for chat and can't cause
  "model" errors.

### Connection test & auto-selection
- Groq/OpenAI **Test connection** now verifies real answer generation (a minimal
  chat completion against an available free chat model), not just a model list.
- Auto-selection picks a verified free **chat** model when the stored one is
  unavailable; it never auto-selects a paid or non-chat model.

### Rate limits & quota
- Groq **per-day** limit exhaustion is classified as `QUOTA_EXHAUSTED`
  (distinct from transient per-minute `RATE_LIMITED`); `Retry-After` honoured.

### Preserved
- API keys, settings, resumes, history, branding and Free Mode untouched.
  14 new unit tests (107 total), including a frontend/backend consistency test.

## [1.3.1] — 2026-12-25 — Gemini model availability fix

Fixes the "The selected model is unavailable. Choose a different model." error.
Root cause: Google **shut down `gemini-2.0-flash` on 2026-06-01** (and other
2.0/2.5 Flash versions), but the app hardcoded that id as the default and in the
connection test. Models are now resolved dynamically. No rebuild — in-place fix.

### Dynamic Gemini models
- **Removed hardcoded model ids**, including from the connection test. The test
  now validates the key by listing the account's real models and pinging a
  currently-available verified free-tier model.
- **Dynamic discovery**: available models come from `models.list()` for the saved
  key, filtered to those that support content generation. Retired models simply
  disappear from the list instead of causing errors.
- **Version-agnostic free-tier rule**: any Flash-family model (1.5 / 2.x / 3.x and
  the rolling `gemini-flash-latest` aliases) is treated as free-tier eligible;
  Pro / Ultra tiers are paid. New Gemini generations work without code changes.
- **Auto-selection**: when the previously selected model is unavailable or
  disallowed under Free Mode, the app automatically switches to a verified
  free-tier model — on startup, after save/test, and after a mid-use failure.
  It **never auto-selects a paid model** (Free Mode and billing preserved).
- **Refresh models** button added to Settings → AI Provider.
- Default Gemini model is now the stable rolling alias `gemini-flash-latest`.

### Error handling
- Quota exhaustion is classified separately from rate limiting even on HTTP 429;
  retired/unknown models map to a distinct `MODEL_UNAVAILABLE`; invalid
  credentials and network/DNS errors remain separate.

### Preserved
- Saved API keys (OS-keyring encryption), resumes, settings, history, branding and
  all existing features are untouched. 14 new unit tests (93 total).

## [1.3.0] — 2026-12-25 — Windows 11 support

Added Windows 10/11 support to the existing app (Ubuntu build preserved; same
codebase, no separate application). Data, resumes, settings and Gemini
integration untouched.

### Windows presentation privacy (native)
- Uses the native OS capability via Electron `setContentProtection` →
  `SetWindowDisplayAffinity` with **WDA_EXCLUDEFROMCAPTURE** (Win10 2004+/Win11).
- **Windows-specific capability detection**: detects Windows 11 vs 10 and build
  number; reports **Supported** (build ≥ 19041), **Limited** (older Win10, only
  WDA_MONITOR — prompts to update Windows).
- Content protection is **re-asserted on window show** for reliability.
- Honest reporting preserved: entire-screen sharing is never guaranteed invisible;
  does not bypass monitoring/proctoring/security controls.

### Windows installer
- electron-builder NSIS config hardened: publisher name, `asInvoker` execution
  level, Start-menu category, versioned uninstaller, and **app data preserved on
  uninstall**. Produces `PrashtechXAI-Setup.exe`.

### Docs & tests
- New `docs/WINDOWS.md`: build steps and a Google Meet entire-screen verification
  checklist using a separate receiving device.
- Privacy detection refactored into a pure, testable `computeCapability`; 9 new
  Windows unit tests (79 total). Linux/Wayland honesty verified as a regression.

## [1.2.0] — 2026-12-25 — Cluely-inspired upgrade

Upgraded in place (data preserved; git tag `v1.1.0-baseline` kept as a checkpoint).

### Real-time AI assistance
- **Debounced utterance detection**: fragmented speech-recognition segments are
  now merged into complete questions and flushed on a short silence (1s) or a
  question mark — far fewer missed/partial auto-questions (shared, unit-tested).
- **Duplicate-answer prevention** added to the Live Assistant (manual re-ask still
  allowed); Copilot de-dup retained.
- **Continuous context** widened (Live now carries the last 6 turns).

### Resume intelligence
- Project **documentation** is now included in retrieved context for project
  questions, so answers can draw on supporting docs (unit-tested).

### Floating overlay
- In-overlay **transparency +/-** controls (persisted), **move-to-next-monitor**
  button with always-on-top re-assert for multi-monitor setups, and the global
  **copy-latest-answer** shortcut now works in the overlay.

### Presentation privacy
- **Deeper native capability detection**: reports the detected desktop
  environment/compositor (GNOME/KDE/wlroots) and X11 vs Wayland, with precise,
  honest explanations of why per-window capture exclusion is unavailable on Linux
  (no OS/compositor API exists — a native Rust/C++/Swift/C# module cannot change
  this; Windows/macOS already use the native API via Electron).
- **Separate Private Display mode**: move the private overlay to another display
  (with display count feedback) as the reliable Linux alternative; emergency-hide
  shortcut surfaced in the UI.

### Error handling / quota
- Backoff now honors provider-advised retry timing: **`Retry-After`** header
  (OpenAI/Groq) and Google **`retryDelay`** (Gemini `RESOURCE_EXHAUSTED`), capped
  at 15s (unit-tested). Free Mode and no-auto-paid behavior unchanged.

### Tests
- 70 total (13 new): utterance assembly, retry/quota parsing, documentation context.

## [1.1.0] — 2026-12-25

### Added — Real-Time Resume-Based Answer Engine
- **Resume & Projects** page: upload/create multiple resumes with structured
  profile fields, mark one active, and a full **Project Details** manager (name,
  introduction, problem, objectives, technologies, architecture, implementation,
  personal contribution, challenges, solutions, results, advantages, limitations,
  future enhancements, GitHub, docs) stored locally in SQLite.
- **Interview Copilot** page: real-time workflow — authorized mic capture → live
  transcription → automatic complete-question detection → question
  categorization & intent → relevant resume/project/JD context retrieval →
  personalized, first-person, **truthful** Gemini answer, streamed to the page
  **and the floating overlay**, with follow-up context retention.
- Automatic recognition of common interview questions (tell me about yourself,
  explain your project, your role, technologies, why this tech, challenges,
  solutions, skills, internship, strengths/weaknesses, why hire you, why this
  role, resume-skill technical questions, and follow-ups).
- Answer modes: Quick / Standard / Detailed / Technical / Project / Introduction
  / STAR, plus Smart mode (auto-picks by question), and Shorten / Expand /
  Regenerate controls.
- Context toggles (Resume / Projects / Job Description), Auto-Answer on/off,
  pause/resume, manual Ask AI, copy, response-language selection (English,
  Kannada, Hindi and more).
- Strict integrity: never invents experience/qualifications/contributions, clearly
  flags missing information, de-duplicates questions, minimizes tokens by
  retrieving only relevant context, respects Free Mode / free-tier limits.
- Consent gating for audio capture and resume processing; does not bypass
  assessment, monitoring or proctoring controls.
- 28 new unit tests for question completeness, classification, answer modes,
  project relevance scoring, context assembly, prompt building and de-duplication.

## [1.0.0] — 2026-12-24

Initial release.

### Added
- Electron + React + TypeScript + Vite + Tailwind desktop application scaffold
  with hardened security (context isolation, sandbox, strict CSP, validated IPC).
- Forest Green / Cream / Coral design system with light and dark modes and an
  original X-inspired logo and icon set.
- Home dashboard with provider, model, connection, mic and privacy status, quick
  actions, recent sessions, usage overview and system status.
- Twelve-page sidebar navigation (collapsible).
- **AI Chat** with streaming, markdown + code highlighting, attachments,
  regenerate, stop, and local history.
- **Live Assistant** with mic capture, Web Speech transcription, automatic
  question detection, multi-language, and streamed answers.
- **Meeting Assistant** with consent gating, transcription, summaries, key points,
  action items and export.
- **Interview Practice** (technical / HR / coding, mock mode, feedback).
- **Coding Assistant** (generation, debugging, complexity, screenshots).
- **Screen Analysis** (permission-based capture / upload, vision Q&A).
- **Knowledge Base** (local document upload, search, grounded answers).
- **Session History** (search, filter, rename, delete, export TXT/MD/JSON, clear).
- **API Usage** dashboard with estimated tokens/cost, Free Mode, budgets.
- **Privacy Center** with honest OS content-protection status and alternatives.
- **Floating overlay** window (always-on-top, draggable, transparency, compact).
- Google Gemini (default) + OpenAI + Groq + Ollama providers with Free Mode
  enforcement, streaming, cancellation, retry/backoff and error normalization.
- OS-keyring-backed (`safeStorage`) credential storage + env var detection.
- SQLite persistence (better-sqlite3), data retention.
- Global keyboard shortcuts with conflict detection; system tray integration.
- Vitest unit tests for Free Mode, cost, errors, shortcuts and privacy.
- electron-builder config for `.deb`, `.AppImage`, `.exe`, `.dmg`.
- Full documentation set.

### Notes
- Hardware- and OS-dependent features (system-audio capture, content protection)
  are reported honestly and must be verified on the target platform.
