# API Setup

PrashtechXAI defaults to **Google Gemini** with **Free Mode on**, so you only use
verified free-tier Flash models unless you turn Free Mode off yourself.

## Google Gemini (default, free tier)

1. Visit <https://aistudio.google.com/app/apikey> and create an API key.
2. In PrashtechXAI open **Settings → AI Provider & API Keys**.
3. Paste the key next to *Google Gemini* and press **Save & Connect**.
4. The app validates the key, discovers available models, and marks the free-tier
   Flash models. The default model is `gemini-2.0-flash`.

Keys are encrypted at rest with your OS keyring (Electron `safeStorage`) and never
written to logs, bundles, or source.

### Environment variables (optional)

If any of these are set in your shell, PrashtechXAI detects and uses them
automatically — you don't have to paste a key:

| Provider | Variables |
|----------|-----------|
| Gemini | `GEMINI_API_KEY`, `GOOGLE_API_KEY` |
| OpenAI | `OPENAI_API_KEY` |
| Groq | `GROQ_API_KEY` |

```bash
export GEMINI_API_KEY="your-key"
npm run dev
```

## Other providers

- **OpenAI** — paste an `sk-...` key. Models are discovered from the account.
  OpenAI models are **paid**, so they are hidden while Free Mode is on.
- **Groq** — paste a `gsk_...` key. Groq's developer tier is free, so its models
  remain available in Free Mode.
- **Ollama** — no key needed. Install Ollama locally (`https://ollama.com`),
  `ollama pull llama3.1`, and PrashtechXAI connects to `http://127.0.0.1:11434`.
  Local models are free and private.

## Free Mode

Free Mode is the single gate that guarantees PrashtechXAI never silently uses a
paid model or activates billing:

- Only models verified as free-tier are selectable and usable.
- Attempting to generate with a non-free model while Free Mode is on is **blocked**
  with a clear message.
- The app never purchases credits or enables paid billing.

Turn it off only if you knowingly want to use paid models (Settings → Free Mode).

## Testing a connection

Settings → each provider has a **Test connection** button, and the API Usage page
has one too. It reports latency and the number of available models, or a precise
error (invalid key, quota exhausted, network, etc.).
