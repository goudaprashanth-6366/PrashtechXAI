import { useEffect, useState } from 'react'
import { Users, Play, Square, FileText, ListChecks, Save, Download, AlertTriangle } from 'lucide-react'
import { useStore } from '../lib/store'
import { useSpeech } from '../hooks/useSpeech'
import { useGenerate } from '../hooks/useGenerate'
import { api } from '../lib/api'
import { Card, Notice, PageHeader, Pill } from '../components/ui'
import { Markdown } from '../components/Markdown'

const MEETING_SYSTEM =
  'You are PrashtechXAI Meeting Assistant. You are given a raw meeting transcript. Produce clear, well-structured output as requested (summary, key points, action items with owners if mentioned, follow-ups). Be faithful to the transcript and do not invent facts.'

export function MeetingPage() {
  const { settings } = useStore()
  const speech = useSpeech(settings.responseLanguage, settings.audioDeviceId)
  const { output, streaming, run } = useGenerate()
  const [consent, setConsent] = useState(false)
  const [notes, setNotes] = useState('')
  const [result, setResult] = useState('')
  const [savedPath, setSavedPath] = useState<string | null>(null)

  useEffect(() => {
    if (speech.finalText) setNotes(speech.finalText)
  }, [speech.finalText])

  const analyze = async (mode: 'summary' | 'actions' | 'points') => {
    const transcript = notes.trim()
    if (!transcript) return
    const prompt =
      mode === 'summary'
        ? 'Summarize this meeting in a few short paragraphs:'
        : mode === 'actions'
          ? 'Extract ACTION ITEMS and FOLLOW-UP TASKS as a checklist, with owners and due dates if mentioned:'
          : 'Extract the KEY DISCUSSION POINTS and any DECISIONS as a bulleted list:'
    const full = await run({ system: MEETING_SYSTEM, messages: [{ role: 'user', content: `${prompt}\n\n${transcript}` }] })
    setResult(full)
  }

  const saveMeeting = async () => {
    const s = await api.sessions.create('meeting', `Meeting ${new Date().toLocaleString()}`)
    await api.sessions.addMessage({ sessionId: s.id, role: 'user', content: notes })
    if (result) await api.sessions.addMessage({ sessionId: s.id, role: 'assistant', content: result, model: settings.model })
    const res = await api.sessions.export(s.id, 'md')
    setSavedPath(res.path)
  }

  return (
    <div>
      <PageHeader
        icon={Users}
        title="Meeting Assistant"
        subtitle="Consent-based meeting transcription, notes, summaries and action items for Google Meet, Teams, Zoom and more."
        actions={
          speech.listening ? (
            <Pill tone="bad">
              <span className="px-blink">●</span> Recording meeting audio
            </Pill>
          ) : (
            <Pill tone="neutral">Not recording</Pill>
          )
        }
      />

      <div className="mb-4">
        <Notice tone="warn">
          <AlertTriangle size={14} className="mr-1 inline" />
          Recording consent is required. Only capture a meeting when all participants have agreed. PrashtechXAI shows a clear
          recording indicator and never bypasses participant consent.
        </Notice>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h3 className="mb-3 font-semibold text-ink">Capture</h3>
          <label className="flex items-start gap-2 text-sm text-ink">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
            I confirm all participants consent to transcription.
          </label>
          <div className="mt-3 flex gap-2">
            {!speech.listening ? (
              <button className="px-btn-primary" disabled={!consent} onClick={speech.start}>
                <Play size={16} /> Start transcription
              </button>
            ) : (
              <button className="px-btn-ghost" onClick={speech.stop}>
                <Square size={16} /> Stop
              </button>
            )}
          </div>
          {!speech.supported && (
            <p className="mt-3 text-xs text-ink-muted">
              Live transcription needs the Web Speech API. You can paste or type the transcript below and still use all analysis
              features. System-audio capture of other participants requires OS loopback setup (see USER_GUIDE).
            </p>
          )}

          <label className="px-label mt-4 block">Transcript / notes</label>
          <textarea className="px-input mt-1 h-48 resize-none" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Transcript appears here. You can also paste meeting notes…" />

          <div className="mt-3 flex flex-wrap gap-2">
            <button className="px-btn-soft" onClick={() => analyze('summary')} disabled={streaming}>
              <FileText size={16} /> Summary
            </button>
            <button className="px-btn-soft" onClick={() => analyze('points')} disabled={streaming}>
              Key points
            </button>
            <button className="px-btn-soft" onClick={() => analyze('actions')} disabled={streaming}>
              <ListChecks size={16} /> Action items
            </button>
          </div>
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-semibold text-ink">AI output</h3>
            <div className="flex gap-2">
              <button className="px-btn-ghost" onClick={saveMeeting} disabled={!notes.trim()}>
                <Save size={15} /> Save
              </button>
            </div>
          </div>
          <div className="min-h-[14rem] rounded-xl bg-surface-2 p-3">
            {streaming ? (
              <Markdown text={output || '…'} />
            ) : result ? (
              <Markdown text={result} />
            ) : (
              <p className="text-sm text-ink-muted">Generate a summary, key points, or action items from the transcript.</p>
            )}
          </div>
          {savedPath && (
            <p className="mt-3 text-sm text-emerald-600 dark:text-emerald-400">
              <Download size={14} className="mr-1 inline" />
              Saved to {savedPath}
            </p>
          )}
        </Card>
      </div>
    </div>
  )
}
