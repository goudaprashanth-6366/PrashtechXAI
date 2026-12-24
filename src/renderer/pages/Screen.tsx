import { useRef, useState } from 'react'
import { ScanSearch, Monitor, Upload, Send, Square } from 'lucide-react'
import { useGenerate } from '../hooks/useGenerate'
import { Card, Notice, PageHeader } from '../components/ui'
import { Markdown } from '../components/Markdown'
import type { Attachment } from '@shared/types'

const SCREEN_SYSTEM =
  'You are PrashtechXAI Screen Analysis. You receive a screenshot or image and a question. Read any text, code, errors, documents or diagrams in the image and answer precisely. If code is present, you may transcribe and explain it.'

const PRESETS = [
  'What is shown in this screenshot?',
  'Extract all text from this image.',
  'Explain the code in this screenshot and suggest improvements.',
  'What does this error mean and how do I fix it?'
]

export function ScreenPage() {
  const { output, streaming, error, run, cancel } = useGenerate()
  const [image, setImage] = useState<{ dataUrl: string; mime: string; b64: string } | null>(null)
  const [question, setQuestion] = useState(PRESETS[0])
  const [quality, setQuality] = useState(0.8)
  const [result, setResult] = useState('')
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const captureScreen = async () => {
    setBusy(true)
    try {
      // Permission-based: the OS / Electron picker is shown; one frame only.
      const stream = await (navigator.mediaDevices as any).getDisplayMedia({ video: true, audio: false })
      const track = stream.getVideoTracks()[0]
      const video = document.createElement('video')
      video.srcObject = stream
      await video.play()
      await new Promise((r) => setTimeout(r, 300))
      const canvas = document.createElement('canvas')
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      canvas.getContext('2d')!.drawImage(video, 0, 0)
      const dataUrl = canvas.toDataURL('image/jpeg', quality)
      track.stop()
      stream.getTracks().forEach((t: MediaStreamTrack) => t.stop())
      setImage({ dataUrl, mime: 'image/jpeg', b64: dataUrl.split(',')[1] })
    } catch (e: any) {
      setResult('')
      alert('Screen capture was cancelled or is not permitted on this system.')
    } finally {
      setBusy(false)
    }
  }

  const onUpload = async (f: File | undefined) => {
    if (!f) return
    const dataUrl = await new Promise<string>((res) => {
      const r = new FileReader()
      r.onload = () => res(String(r.result))
      r.readAsDataURL(f)
    })
    setImage({ dataUrl, mime: f.type, b64: dataUrl.split(',')[1] })
  }

  const analyze = async () => {
    if (!image) return
    const attachment: Attachment = { kind: 'image', name: 'screenshot', mimeType: image.mime, data: image.b64 }
    const full = await run({
      system: SCREEN_SYSTEM,
      messages: [{ role: 'user', content: question, attachments: [attachment] }]
    })
    setResult(full)
  }

  return (
    <div>
      <PageHeader
        icon={ScanSearch}
        title="Screen Analysis"
        subtitle="Capture a screenshot or upload an image, then ask the AI about it. Nothing is uploaded until you press Analyze."
      />

      <div className="mb-4">
        <Notice tone="neutral">
          Screenshots are captured only when you click <b>Capture</b> and sent only when you click <b>Analyze</b>. There is no
          continuous or background capture.
        </Notice>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="flex flex-wrap gap-2">
            <button className="px-btn-primary" onClick={captureScreen} disabled={busy}>
              <Monitor size={16} /> {busy ? 'Capturing…' : 'Capture screen'}
            </button>
            <button className="px-btn-ghost" onClick={() => fileRef.current?.click()}>
              <Upload size={16} /> Upload image
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onUpload(e.target.files?.[0])} />
          </div>

          <label className="px-label mt-4 block">Image quality ({Math.round(quality * 100)}%)</label>
          <input type="range" min={0.3} max={1} step={0.1} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="w-full accent-coral" />

          <div className="mt-3 flex min-h-[12rem] items-center justify-center rounded-xl border border-dashed border-line bg-surface-2 p-2">
            {image ? (
              <img src={image.dataUrl} alt="capture preview" className="max-h-64 rounded-lg" />
            ) : (
              <span className="text-sm text-ink-muted">Preview appears here</span>
            )}
          </div>

          <label className="px-label mt-4 block">Question</label>
          <input className="px-input mt-1" value={question} onChange={(e) => setQuestion(e.target.value)} />
          <div className="mt-2 flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button key={p} className="px-chip bg-surface-3 text-ink hover:bg-surface-2" onClick={() => setQuestion(p)}>
                {p.length > 28 ? p.slice(0, 28) + '…' : p}
              </button>
            ))}
          </div>

          <button className="px-btn-primary mt-4 w-full" onClick={analyze} disabled={!image || streaming}>
            <Send size={16} /> Analyze
          </button>
        </Card>

        <Card>
          <h3 className="mb-3 font-semibold text-ink">Analysis</h3>
          <div className="min-h-[18rem] rounded-xl bg-surface-2 p-3">
            {streaming ? (
              <>
                <Markdown text={output || '…'} />
                <span className="px-blink text-coral">▋</span>
              </>
            ) : result ? (
              <Markdown text={result} />
            ) : (
              <p className="text-sm text-ink-muted">Capture or upload an image and press Analyze.</p>
            )}
          </div>
          {streaming && (
            <button className="px-btn-ghost mt-3" onClick={cancel}>
              <Square size={16} /> Stop
            </button>
          )}
          {error && (
            <div className="mt-3">
              <Notice tone="bad">{error.message}</Notice>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
