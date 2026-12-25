import { useEffect, useRef, useState } from 'react'
import {
  Headphones,
  Play,
  Pause,
  Square,
  Mic,
  Send,
  Copy,
  Check,
  RefreshCw,
  Minus,
  Plus,
  PictureInPicture2,
  AlertTriangle,
  Sparkles
} from 'lucide-react'
import { useStore } from '../lib/store'
import { api } from '../lib/api'
import { useSpeech, listAudioInputs } from '../hooks/useSpeech'
import { useGenerate } from '../hooks/useGenerate'
import { usePageNav } from '../App'
import { Card, Notice, PageHeader, Pill, Toggle } from '../components/ui'
import { Markdown } from '../components/Markdown'
import { SUPPORTED_LANGUAGES } from '@shared/constants'
import {
  ANSWER_MODES,
  assembleContext,
  buildAnswerPrompt,
  classifyQuestion,
  defaultModeForCategory,
  isCompleteQuestion,
  normalizeQuestion,
  type QuestionAnalysis,
  type QuestionCategory
} from '@shared/interview'
import type { AnswerMode, CopilotSettings, ProjectDetail, ResumeProfile } from '@shared/types'

interface Turn {
  question: string
  answer: string
  category: QuestionCategory
  mode: AnswerMode
}

const COPILOT_PRIORITY = ['English', 'Auto Detect', 'Kannada', 'Hindi']
const COPILOT_LANGS = SUPPORTED_LANGUAGES.filter((l) => COPILOT_PRIORITY.includes(l)).concat(
  SUPPORTED_LANGUAGES.filter((l) => !COPILOT_PRIORITY.includes(l))
)

export function CopilotPage() {
  const { settings } = useStore()
  const nav = usePageNav()
  const [cfg, setCfg] = useState<CopilotSettings | null>(null)
  const [resume, setResume] = useState<ResumeProfile | null>(null)
  const [projects, setProjects] = useState<ProjectDetail[]>([])
  const [devices, setDevices] = useState<{ id: string; label: string }[]>([])
  const [consent, setConsent] = useState(false)
  const [smartMode, setSmartMode] = useState(true)
  const [history, setHistory] = useState<Turn[]>([])
  const [current, setCurrent] = useState<{ question: string; analysis: QuestionAnalysis } | null>(null)
  const [manual, setManual] = useState('')

  const speech = useSpeech(cfg?.language ?? 'English', settings.audioDeviceId)
  const { output, streaming, error, run, cancel } = useGenerate()

  const lastProcessed = useRef('')
  const prevCategory = useRef<QuestionCategory | undefined>(undefined)
  const scrollRef = useRef<HTMLDivElement>(null)
  const lastQuestion = useRef('')

  // Load config + resume + projects
  useEffect(() => {
    (async () => {
      setCfg(await api.copilot.getSettings())
      setResume(await api.resume.getActive())
      setProjects(await api.projects.list())
      setDevices(await listAudioInputs())
    })()
  }, [])

  // Stream the in-flight answer into the floating overlay.
  useEffect(() => {
    if (current && streaming) {
      api.copilot.pushToOverlay({ question: current.question, text: output, done: false })
    }
  }, [output, streaming, current])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [history, output])

  const patch = async (p: Partial<CopilotSettings>) => {
    const next = await api.copilot.updateSettings(p)
    setCfg(next)
  }

  const answer = async (questionRaw: string, overrideMode?: AnswerMode) => {
    const question = questionRaw.trim()
    if (!question || streaming || !cfg) return
    const analysis = classifyQuestion(question, prevCategory.current)
    if (!analysis.isComplete && !overrideMode) return // ignore partial transcripts (auto path)

    const norm = normalizeQuestion(question)
    if (!overrideMode && norm && norm === lastProcessed.current) return // de-dupe
    lastProcessed.current = norm
    lastQuestion.current = question

    const mode: AnswerMode = overrideMode ?? (smartMode ? defaultModeForCategory(analysis.category) : cfg.mode)

    const { context, missing } = assembleContext(analysis, question, {
      resume,
      projects,
      jobDescription: cfg.jobDescription,
      contexts: cfg.contexts
    })
    const { system, responseLength } = buildAnswerPrompt({ analysis, mode, language: cfg.language, context, missing })

    setCurrent({ question, analysis })

    // Provide recent Q/A so follow-ups keep context.
    const recent = history.slice(-3).flatMap((t) => [
      { role: 'user' as const, content: t.question },
      { role: 'assistant' as const, content: t.answer }
    ])

    const full = await run({
      system,
      responseLength,
      language: cfg.language,
      messages: [...recent, { role: 'user', content: question }]
    })

    api.copilot.pushToOverlay({ question, text: full, done: true })
    setHistory((h) => [...h, { question, answer: full, category: analysis.category, mode }])
    prevCategory.current = analysis.category === 'follow-up' ? prevCategory.current : analysis.category
    setCurrent(null)
  }

  // Auto-answer complete spoken questions (debounced utterances, not fragments).
  useEffect(() => {
    speech.onUtterance((utterance) => {
      if (cfg?.autoAnswer && !streaming && isCompleteQuestion(utterance)) answer(utterance)
    })
  }, [cfg?.autoAnswer, streaming, resume, projects, smartMode, history])

  const regenerate = (mode?: AnswerMode) => {
    if (lastQuestion.current) {
      lastProcessed.current = '' // allow re-processing
      answer(lastQuestion.current, mode ?? (smartMode ? undefined : cfg?.mode))
    }
  }

  if (!cfg) return <p className="text-ink-muted">Loading…</p>

  const noResume = cfg.contexts.resume && !resume
  const noProjects = cfg.contexts.projects && projects.length === 0

  return (
    <div>
      <PageHeader
        icon={Headphones}
        title="Interview Copilot"
        subtitle="Real-time resume-based answers: speak a question, get a personalized, truthful answer streamed to the screen and overlay."
        actions={
          <div className="flex items-center gap-2">
            <button className="px-btn-ghost" onClick={() => api.overlay.toggle()} title="Toggle overlay">
              <PictureInPicture2 size={16} /> Overlay
            </button>
            {speech.listening ? (
              <Pill tone="bad"><span className="px-blink">●</span> Listening</Pill>
            ) : (
              <Pill tone="neutral">Idle</Pill>
            )}
          </div>
        }
      />

      <div className="mb-4">
        <Notice tone="warn">
          <AlertTriangle size={14} className="mr-1 inline" />
          Use only for mock interviews or interviews where AI assistance is explicitly permitted. Requires your consent to capture
          audio and process resume information. Do not use to bypass assessment rules, monitoring or proctoring.
        </Notice>
      </div>

      {(noResume || noProjects) && (
        <div className="mb-4">
          <Notice tone="neutral">
            {noResume && 'No active resume selected. '}
            {noProjects && 'No project details added. '}
            Set them up in{' '}
            <button className="underline" onClick={() => nav('resume')}>
              Resume &amp; Projects
            </button>{' '}
            for personalized answers. The Copilot will clearly flag missing information rather than invent it.
          </Notice>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {/* ---- Controls ---- */}
        <Card className="lg:col-span-1">
          <h3 className="mb-3 font-semibold text-ink">Session controls</h3>

          <label className="mb-3 flex items-start gap-2 text-sm text-ink">
            <input type="checkbox" className="mt-0.5" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            I consent to microphone capture and AI processing of my resume for this session.
          </label>

          <div className="mb-3 flex items-center gap-2">
            <Mic size={16} className="text-ink-muted" />
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-3">
              <div className="h-full bg-coral transition-[width] duration-75" style={{ width: `${Math.round(speech.level * 100)}%` }} />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {!speech.listening && !speech.paused && (
              <button className="px-btn-primary" disabled={!consent} onClick={speech.start}>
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

          <div className="mt-4 space-y-2 border-t border-line pt-4">
            <Switch label="Auto Answer" checked={cfg.autoAnswer} onChange={(v) => patch({ autoAnswer: v })} />
            <Switch label="Smart mode (pick by question)" checked={smartMode} onChange={setSmartMode} />
            <Switch label="Resume context" checked={cfg.contexts.resume} onChange={(v) => patch({ contexts: { ...cfg.contexts, resume: v } })} />
            <Switch label="Project context" checked={cfg.contexts.projects} onChange={(v) => patch({ contexts: { ...cfg.contexts, projects: v } })} />
            <Switch label="Job description context" checked={cfg.contexts.jobDescription} onChange={(v) => patch({ contexts: { ...cfg.contexts, jobDescription: v } })} />
          </div>

          <label className="px-label mt-4 block">Answer mode {smartMode && <span className="text-ink-muted">(auto)</span>}</label>
          <select className="px-input mt-1" disabled={smartMode} value={cfg.mode} onChange={(e) => patch({ mode: e.target.value as AnswerMode })}>
            {(Object.keys(ANSWER_MODES) as AnswerMode[]).map((m) => (
              <option key={m} value={m}>
                {ANSWER_MODES[m].label} · {ANSWER_MODES[m].seconds}
              </option>
            ))}
          </select>

          <label className="px-label mt-4 block">Answer language</label>
          <select className="px-input mt-1" value={cfg.language} onChange={(e) => patch({ language: e.target.value })}>
            {COPILOT_LANGS.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>

          <label className="px-label mt-4 block">Microphone</label>
          <select className="px-input mt-1" value={settings.audioDeviceId ?? ''} onChange={() => { /* device managed in Settings/Live */ }} disabled>
            <option value="">{devices.find((d) => d.id === settings.audioDeviceId)?.label ?? 'System default'}</option>
          </select>

          {cfg.contexts.jobDescription && (
            <>
              <label className="px-label mt-4 block">Job description</label>
              <textarea className="px-input mt-1 h-24 resize-none" value={cfg.jobDescription} onChange={(e) => patch({ jobDescription: e.target.value })} placeholder="Paste the JD for tailored answers…" />
            </>
          )}
        </Card>

        {/* ---- Transcript + answers ---- */}
        <div className="lg:col-span-2">
          <Card className="mb-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-semibold text-ink">Live transcript</h3>
              <div className="flex items-center gap-2 text-xs text-ink-muted">
                {resume ? <Pill tone="ok">Resume: {resume.name}</Pill> : <Pill tone="warn">No resume</Pill>}
                <Pill tone="neutral">{projects.length} project(s)</Pill>
              </div>
            </div>
            <div className="max-h-24 overflow-y-auto rounded-xl bg-surface-2 p-3 text-sm text-ink">
              {speech.finalText || <span className="text-ink-muted">Detected questions are answered automatically…</span>}
              {speech.interimText && <span className="text-ink-muted"> {speech.interimText}</span>}
            </div>
            {!speech.supported && (
              <p className="mt-2 text-xs text-ink-muted">
                On-device speech recognition isn’t available in this runtime — type questions below (the full answer engine still
                works). System-audio capture needs an OS loopback device.
              </p>
            )}
            <div className="mt-3 flex gap-2">
              <input
                className="px-input"
                placeholder="Ask a question manually…"
                value={manual}
                onChange={(e) => setManual(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    answer(manual, smartMode ? undefined : cfg.mode)
                    setManual('')
                  }
                }}
              />
              <button
                className="px-btn-primary"
                onClick={() => {
                  answer(manual, smartMode ? undefined : cfg.mode)
                  setManual('')
                }}
              >
                <Send size={16} /> Ask AI
              </button>
            </div>
          </Card>

          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-semibold text-ink">Answers</h3>
              {streaming && (
                <button className="px-btn-ghost" onClick={cancel}>
                  <Square size={14} /> Stop
                </button>
              )}
            </div>
            <div ref={scrollRef} className="max-h-[38vh] space-y-4 overflow-y-auto">
              {history.length === 0 && !streaming && (
                <p className="text-sm text-ink-muted">Start listening or ask a question. Answers are first-person, speakable, and based on your resume.</p>
              )}
              {history.map((t, i) => (
                <AnswerBlock key={i} turn={t} />
              ))}
              {streaming && current && (
                <div className="px-fade-in">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-ink">{current.question}</p>
                    <Pill tone="accent">{current.analysis.category}</Pill>
                  </div>
                  <div className="mt-1 rounded-xl bg-surface-2 p-3">
                    <Markdown text={output || '…'} />
                    <span className="px-blink text-coral">▋</span>
                  </div>
                </div>
              )}
              {error && <Notice tone="bad">{error.message}</Notice>}
            </div>

            {history.length > 0 && !streaming && (
              <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                <button className="px-btn-soft" onClick={() => regenerate()}>
                  <RefreshCw size={15} /> Regenerate
                </button>
                <button className="px-btn-soft" onClick={() => regenerate('quick')}>
                  <Minus size={15} /> Shorten
                </button>
                <button className="px-btn-soft" onClick={() => regenerate('detailed')}>
                  <Plus size={15} /> Expand
                </button>
                <button className="px-btn-soft" onClick={() => regenerate('introduction')}>
                  <Sparkles size={15} /> Intro mode
                </button>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}

function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-ink">{label}</span>
      <Toggle checked={checked} onChange={onChange} label={label} />
    </div>
  )
}

function AnswerBlock({ turn }: { turn: Turn }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="px-fade-in">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <p className="truncate text-sm font-semibold text-ink">{turn.question}</p>
          <Pill tone="neutral">{turn.category}</Pill>
          <Pill tone="accent">{ANSWER_MODES[turn.mode].label}</Pill>
        </div>
        <button
          className="shrink-0 text-ink-muted hover:text-ink"
          onClick={() => {
            navigator.clipboard.writeText(turn.answer)
            setCopied(true)
            setTimeout(() => setCopied(false), 1200)
          }}
        >
          {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
        </button>
      </div>
      <div className="mt-1 rounded-xl bg-surface-2 p-3">
        <Markdown text={turn.answer} />
      </div>
    </div>
  )
}
