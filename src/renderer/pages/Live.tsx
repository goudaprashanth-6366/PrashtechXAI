import { useEffect, useRef, useState } from 'react'
import { Radio, Mic, Pause, Play, Square, Send, Copy, Trash2, Check } from 'lucide-react'
import { useStore } from '../lib/store'
import { useSpeech, listAudioInputs } from '../hooks/useSpeech'
import { useGenerate } from '../hooks/useGenerate'
import { Card, Notice, PageHeader, Pill } from '../components/ui'
import { Markdown } from '../components/Markdown'
import { SUPPORTED_LANGUAGES } from '@shared/constants'
import { normalizeQuestion } from '@shared/interview'

interface QA {
  q: string
  a: string
}

const LIVE_SYSTEM =
  'You are PrashtechXAI Live Assistant. The user is in a live conversation and needs fast, accurate, speakable answers. Be concise and direct. If a transcribed question is ambiguous, answer the most likely intent.'

function looksLikeQuestion(text: string): boolean {
  const t = text.trim().toLowerCase()
  if (t.endsWith('?')) return true
  return /^(what|why|how|when|where|who|which|can|could|would|should|is|are|do|does|did|explain|tell me|describe)\b/.test(t)
}

export function LivePage() {
  const { settings, updateSettings } = useStore()
  const speech = useSpeech(settings.responseLanguage, settings.audioDeviceId)
  const { output, streaming, error, run, cancel } = useGenerate()
  const [devices, setDevices] = useState<{ id: string; label: string }[]>([])
  const [history, setHistory] = useState<QA[]>([])
  const [manual, setManual] = useState('')
  const [autoAnswer, setAutoAnswer] = useState(true)
  const [current, setCurrent] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const lastAsked = useRef('')

  useEffect(() => {
    listAudioInputs().then(setDevices)
  }, [])

  // Auto-detect complete spoken questions (debounced utterances, not fragments).
  useEffect(() => {
    speech.onUtterance((utterance) => {
      if (autoAnswer && !streaming && looksLikeQuestion(utterance)) ask(utterance)
    })
  }, [autoAnswer, streaming, history])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [history, output])

  const ask = async (q: string) => {
    const question = q.trim()
    if (!question || streaming) return
    // Prevent duplicate answers to the same question.
    const norm = normalizeQuestion(question)
    if (norm && norm === lastAsked.current) return
    lastAsked.current = norm
    setCurrent(question)
    // Continuous conversation context (last 6 turns).
    const context = history.slice(-6).flatMap((h) => [
      { role: 'user' as const, content: h.q },
      { role: 'assistant' as const, content: h.a }
    ])
    const full = await run({ system: LIVE_SYSTEM, messages: [...context, { role: 'user', content: question }] })
    setHistory((prev) => [...prev, { q: question, a: full }])
    setCurrent(null)
  }

  return (
    <div>
      <PageHeader
        icon={Radio}
        title="Live Assistant"
        subtitle="Real-time voice assistant. Speak a question and get a streamed answer. Microphone capture requires your permission."
        actions={
          <div className="flex items-center gap-2">
            {speech.listening ? (
              <Pill tone="bad">
                <span className="px-blink">●</span> Recording
              </Pill>
            ) : (
              <Pill tone="neutral">Idle</Pill>
            )}
          </div>
        }
      />

      {!speech.supported && (
        <div className="mb-4">
          <Notice tone="warn">
            On-device speech recognition isn’t available in this runtime. You can still type questions below, and the mic level
            meter works. (Transcription is best in Chromium-based Electron builds that ship the Web Speech API.)
          </Notice>
        </div>
      )}
      {speech.error && (
        <div className="mb-4">
          <Notice tone="bad">{speech.error}</Notice>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Controls */}
        <Card className="lg:col-span-1">
          <h3 className="mb-3 font-semibold text-ink">Controls</h3>

          <div className="mb-3 flex items-center gap-2">
            <Mic size={16} className="text-ink-muted" />
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-3">
              <div className="h-full bg-coral transition-[width] duration-75" style={{ width: `${Math.round(speech.level * 100)}%` }} />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {!speech.listening && !speech.paused && (
              <button className="px-btn-primary" onClick={speech.start}>
                <Play size={16} /> Start
              </button>
            )}
            {speech.listening && (
              <button className="px-btn-ghost" onClick={speech.pause}>
                <Pause size={16} /> Pause
              </button>
            )}
            {speech.paused && (
              <button className="px-btn-primary" onClick={speech.resume}>
                <Play size={16} /> Resume
              </button>
            )}
            {(speech.listening || speech.paused) && (
              <button className="px-btn-ghost" onClick={speech.stop}>
                <Square size={16} /> Stop
              </button>
            )}
          </div>

          <label className="px-label mt-5 block">Microphone</label>
          <select
            className="px-input mt-1"
            value={settings.audioDeviceId ?? ''}
            onChange={(e) => updateSettings({ audioDeviceId: e.target.value || null })}
          >
            <option value="">System default</option>
            {devices.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>

          <label className="px-label mt-4 block">Response language</label>
          <select className="px-input mt-1" value={settings.responseLanguage} onChange={(e) => updateSettings({ responseLanguage: e.target.value })}>
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>

          <label className="px-label mt-4 block">Response length</label>
          <select className="px-input mt-1" value={settings.responseLength} onChange={(e) => updateSettings({ responseLength: e.target.value as any })}>
            <option value="short">Short</option>
            <option value="balanced">Balanced</option>
            <option value="detailed">Detailed</option>
          </select>

          <label className="mt-4 flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={autoAnswer} onChange={(e) => setAutoAnswer(e.target.checked)} />
            Auto-answer detected questions
          </label>
        </Card>

        {/* Transcript + answers */}
        <div className="lg:col-span-2">
          <Card className="mb-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-semibold text-ink">Live transcript</h3>
              <button className="text-sm text-ink-muted hover:text-ink" onClick={speech.clear}>
                <Trash2 size={14} className="mr-1 inline" />
                Clear
              </button>
            </div>
            <div className="max-h-28 overflow-y-auto rounded-xl bg-surface-2 p-3 text-sm text-ink">
              {speech.finalText || <span className="text-ink-muted">Transcribed speech appears here…</span>}
              {speech.interimText && <span className="text-ink-muted"> {speech.interimText}</span>}
            </div>
            <div className="mt-3 flex gap-2">
              <input
                className="px-input"
                placeholder="Type a question to ask now…"
                value={manual}
                onChange={(e) => setManual(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    lastAsked.current = ''
                    ask(manual)
                    setManual('')
                  }
                }}
              />
              <button
                className="px-btn-primary"
                onClick={() => {
                  lastAsked.current = ''
                  ask(manual)
                  setManual('')
                }}
              >
                <Send size={16} /> Ask
              </button>
            </div>
          </Card>

          <Card>
            <h3 className="mb-3 font-semibold text-ink">Answers</h3>
            <div ref={scrollRef} className="max-h-[32vh] space-y-4 overflow-y-auto">
              {history.length === 0 && !streaming && <p className="text-sm text-ink-muted">Ask a question to see streamed answers.</p>}
              {history.map((h, i) => (
                <AnswerItem key={i} q={h.q} a={h.a} />
              ))}
              {streaming && (
                <div className="px-fade-in">
                  <p className="text-sm font-semibold text-ink">{current}</p>
                  <div className="mt-1 rounded-xl bg-surface-2 p-3">
                    <Markdown text={output || '…'} />
                    <span className="px-blink text-coral">▋</span>
                  </div>
                </div>
              )}
              {error && <Notice tone="bad">{error.message}</Notice>}
            </div>
            {streaming && (
              <button className="px-btn-ghost mt-3" onClick={cancel}>
                <Square size={16} /> Stop
              </button>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}

function AnswerItem({ q, a }: { q: string; a: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="px-fade-in">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-ink">{q}</p>
        <button
          onClick={() => {
            navigator.clipboard.writeText(a)
            setCopied(true)
            setTimeout(() => setCopied(false), 1200)
          }}
          className="text-ink-muted hover:text-ink"
        >
          {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
        </button>
      </div>
      <div className="mt-1 rounded-xl bg-surface-2 p-3">
        <Markdown text={a} />
      </div>
    </div>
  )
}
