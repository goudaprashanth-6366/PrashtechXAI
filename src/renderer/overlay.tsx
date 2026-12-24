import React, { useEffect, useRef, useState } from 'react'
import ReactDOM from 'react-dom/client'
import './index.css'
import { Send, Copy, Minus, Square, Maximize2, Minimize2, Check, Sun, SunDim, MonitorUp } from 'lucide-react'
import { StoreProvider, useStore } from './lib/store'
import { useGenerate } from './hooks/useGenerate'
import { Markdown } from './components/Markdown'
import { Logo } from './components/Logo'
import { api } from './lib/api'

const OVERLAY_SYSTEM = 'You are PrashtechXAI overlay assistant. Keep answers brief and useful for a small floating window.'

function Overlay() {
  const { settings, providers, updateSettings } = useStore()
  const { output, streaming, run, cancel } = useGenerate()
  const [input, setInput] = useState('')
  const [history, setHistory] = useState<{ q: string; a: string }[]>([])
  const [live, setLive] = useState<{ q: string; a: string } | null>(null)
  const [compact, setCompact] = useState(false)
  const [copied, setCopied] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  const configured = providers.find((p) => p.id === settings.provider)?.configured

  useEffect(() => {
    document.documentElement.style.setProperty('--px-font-scale', String(settings.fontScale))
    document.documentElement.classList.toggle('dark', settings.theme === 'dark')
  }, [settings.fontScale, settings.theme])

  // Receive answers streamed from the Interview Copilot page.
  useEffect(() => {
    const off = api.events.onOverlayAnswer((a) => {
      if (a.done) {
        setHistory((h) => [...h, { q: a.question, a: a.text }])
        setLive(null)
      } else {
        setLive({ q: a.question, a: a.text })
      }
    })
    return off
  }, [])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [history, output, live])

  const ask = async () => {
    const q = input.trim()
    if (!q || streaming) return
    setInput('')
    const full = await run({ system: OVERLAY_SYSTEM, messages: [{ role: 'user', content: q }] })
    setHistory((h) => [...h, { q, a: full }])
  }

  const adjustOpacity = (delta: number) => {
    const next = Math.min(1, Math.max(0.3, Math.round((settings.overlayOpacity + delta) * 100) / 100))
    updateSettings({ overlayOpacity: next })
  }

  // Keyboard shortcuts: copy latest answer when the global "copy response" fires.
  useEffect(() => {
    const off = api.events.onShortcut((action) => {
      if (action === 'copyResponse') {
        const latest = live?.a ?? history[history.length - 1]?.a
        if (latest) navigator.clipboard.writeText(latest)
      }
    })
    return off
  }, [history, live])

  return (
    <div
      className="flex h-screen flex-col overflow-hidden rounded-2xl border border-forest-soft bg-forest text-cream shadow-pop"
      style={{ opacity: settings.overlayOpacity }}
    >
      {/* Drag handle */}
      <div className="flex items-center justify-between px-3 py-2" style={{ WebkitAppRegion: 'drag' } as unknown as React.CSSProperties}>
        <div className="flex items-center gap-2">
          <Logo size={22} />
          <span className="text-sm font-semibold">PrashtechXAI</span>
          <span className={`h-2 w-2 rounded-full ${configured ? 'bg-emerald-400' : 'bg-red-400'}`} title={configured ? 'Connected' : 'Not configured'} />
        </div>
        <div className="flex items-center gap-1" style={{ WebkitAppRegion: 'no-drag' } as unknown as React.CSSProperties}>
          <button className="rounded p-1 text-xs hover:bg-white/10" onClick={() => adjustOpacity(-0.1)} title="More transparent">
            <SunDim size={14} />
          </button>
          <button className="rounded p-1 text-xs hover:bg-white/10" onClick={() => adjustOpacity(0.1)} title="More opaque">
            <Sun size={14} />
          </button>
          <button className="rounded p-1 hover:bg-white/10" onClick={() => api.overlay.moveNextDisplay()} title="Move to next monitor">
            <MonitorUp size={14} />
          </button>
          <button className="rounded p-1 hover:bg-white/10" onClick={() => setCompact((c) => !c)} title="Compact / expand">
            {compact ? <Maximize2 size={14} /> : <Minimize2 size={14} />}
          </button>
          <button className="rounded p-1 hover:bg-white/10" onClick={() => api.overlay.toggle()} title="Minimize to hide">
            <Minus size={14} />
          </button>
        </div>
      </div>

      {!compact && (
        <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-3 pb-2">
          {history.length === 0 && !streaming && <p className="mt-4 text-center text-xs text-cream/60">Ask anything. Answers stream here.</p>}
          {history.map((h, i) => (
            <div key={i}>
              <p className="text-xs font-semibold text-coral">{h.q}</p>
              <div className="mt-1 rounded-xl bg-black/20 p-2 text-sm">
                <Markdown text={h.a} />
              </div>
            </div>
          ))}
          {streaming && (
            <div className="rounded-xl bg-black/20 p-2 text-sm">
              <Markdown text={output || '…'} />
              <span className="px-blink text-coral">▋</span>
            </div>
          )}
          {live && (
            <div>
              <p className="text-xs font-semibold text-coral">{live.q}</p>
              <div className="mt-1 rounded-xl bg-black/20 p-2 text-sm">
                <Markdown text={live.a || '…'} />
                <span className="px-blink text-coral">▋</span>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex items-center gap-1.5 border-t border-white/10 p-2" style={{ WebkitAppRegion: 'no-drag' } as unknown as React.CSSProperties}>
        <input
          className="flex-1 rounded-lg bg-black/20 px-2 py-1.5 text-sm text-cream placeholder:text-cream/40 focus:outline-none"
          placeholder="Ask…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && ask()}
        />
        {history.length > 0 && (
          <button
            className="rounded-lg p-1.5 hover:bg-white/10"
            title="Copy last answer"
            onClick={() => {
              navigator.clipboard.writeText(history[history.length - 1].a)
              setCopied(true)
              setTimeout(() => setCopied(false), 1000)
            }}
          >
            {copied ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
          </button>
        )}
        {streaming ? (
          <button className="rounded-lg bg-white/10 p-1.5" onClick={cancel} title="Stop">
            <Square size={16} />
          </button>
        ) : (
          <button className="rounded-lg bg-coral p-1.5 text-accent-ink" onClick={ask} title="Ask">
            <Send size={16} />
          </button>
        )}
      </div>
    </div>
  )
}

ReactDOM.createRoot(document.getElementById('overlay-root')!).render(
  <React.StrictMode>
    <StoreProvider>
      <Overlay />
    </StoreProvider>
  </React.StrictMode>
)
