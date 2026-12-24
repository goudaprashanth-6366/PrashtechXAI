import { useEffect, useRef, useState } from 'react'
import {
  Plus,
  Send,
  Square,
  RefreshCw,
  Copy,
  Trash2,
  Pencil,
  ImagePlus,
  Paperclip,
  MessageSquare,
  Check
} from 'lucide-react'
import { useStore } from '../lib/store'
import { api } from '../lib/api'
import { useGenerate } from '../hooks/useGenerate'
import { Markdown } from '../components/Markdown'
import { EmptyState, Notice } from '../components/ui'
import type { Attachment, ChatMessage, Session } from '@shared/types'

export function ChatPage() {
  return <ChatWorkspace kind="chat" title="AI Chat" />
}

export function ChatWorkspace({
  kind,
  title,
  systemPrompt
}: {
  kind: Session['kind']
  title: string
  systemPrompt?: string
}) {
  const { settings } = useStore()
  const [sessions, setSessions] = useState<Session[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const { output, streaming, error, run, cancel } = useGenerate()
  const scrollRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const loadSessions = async () => setSessions(await api.sessions.list(kind))

  useEffect(() => {
    loadSessions()
  }, [])

  useEffect(() => {
    if (activeId) api.sessions.messages(activeId).then(setMessages)
    else setMessages([])
  }, [activeId])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, output])

  const newChat = async () => {
    const s = await api.sessions.create(kind, 'New conversation')
    await loadSessions()
    setActiveId(s.id)
    setMessages([])
  }

  const ensureSession = async (): Promise<string> => {
    if (activeId) return activeId
    const firstLine = input.slice(0, 40) || 'New conversation'
    const s = await api.sessions.create(kind, firstLine)
    await loadSessions()
    setActiveId(s.id)
    return s.id
  }

  const send = async (regenerate = false) => {
    if (streaming) return
    let history = messages
    let sid = activeId ?? ''

    if (!regenerate) {
      const text = input.trim()
      if (!text && attachments.length === 0) return
      sid = await ensureSession()
      const userMsg = await api.sessions.addMessage({
        sessionId: sid,
        role: 'user',
        content: text,
        attachments: attachments.length ? attachments : undefined
      })
      history = [...messages, userMsg]
      setMessages(history)
      setInput('')
      setAttachments([])
    } else {
      // Drop trailing assistant message from the view, re-run from last user turn.
      const lastAssistant = [...history].reverse().find((m) => m.role === 'assistant')
      if (lastAssistant) {
        history = history.filter((m) => m.id !== lastAssistant.id)
        setMessages(history)
      }
    }

    const full = await run({
      system: systemPrompt,
      messages: history.map((m) => ({ role: m.role, content: m.content, attachments: m.attachments }))
    })

    if (full && sid) {
      const saved = await api.sessions.addMessage({ sessionId: sid, role: 'assistant', content: full, model: settings.model })
      setMessages((prev) => [...prev, saved])
      await loadSessions()
    }
  }

  const onFiles = async (files: FileList | null) => {
    if (!files) return
    const next: Attachment[] = []
    for (const f of Array.from(files)) {
      if (f.type.startsWith('image/')) {
        const b64 = await fileToBase64(f)
        next.push({ kind: 'image', name: f.name, mimeType: f.type, data: b64 })
      } else {
        const text = await f.text()
        next.push({ kind: 'document', name: f.name, mimeType: f.type || 'text/plain', data: text.slice(0, 50000) })
      }
    }
    setAttachments((a) => [...a, ...next])
  }

  const rename = async (s: Session) => {
    const title = prompt('Rename conversation', s.title)
    if (title) {
      await api.sessions.rename(s.id, title)
      await loadSessions()
    }
  }
  const remove = async (s: Session) => {
    await api.sessions.remove(s.id)
    if (activeId === s.id) setActiveId(null)
    await loadSessions()
  }

  return (
    <div className="flex h-[calc(100vh-9.5rem)] gap-4">
      {/* Conversation list */}
      <div className="flex w-64 shrink-0 flex-col px-card !p-3">
        <button className="px-btn-primary mb-3 w-full" onClick={newChat}>
          <Plus size={16} /> New {title.split(' ')[0]}
        </button>
        <div className="flex-1 space-y-1 overflow-y-auto">
          {sessions.map((s) => (
            <div
              key={s.id}
              className={`group flex items-center justify-between rounded-lg px-2 py-2 text-sm ${activeId === s.id ? 'bg-coral/15' : 'hover:bg-surface-2'}`}
            >
              <button className="min-w-0 flex-1 truncate text-left text-ink" onClick={() => setActiveId(s.id)}>
                {s.title}
              </button>
              <div className="ml-1 hidden shrink-0 gap-1 group-hover:flex">
                <button onClick={() => rename(s)} className="text-ink-muted hover:text-ink" aria-label="Rename">
                  <Pencil size={13} />
                </button>
                <button onClick={() => remove(s)} className="text-ink-muted hover:text-red-500" aria-label="Delete">
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Conversation */}
      <div className="flex min-w-0 flex-1 flex-col px-card !p-0">
        <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 && !streaming ? (
            <EmptyState icon={MessageSquare} title={`Start a ${title.toLowerCase()}`} hint="Type below. Responses stream in real time and are saved locally." />
          ) : (
            messages.map((m) => <Bubble key={m.id} message={m} />)
          )}
          {streaming && (
            <div className="px-fade-in">
              <RoleTag role="assistant" />
              <div className="mt-1 rounded-2xl bg-surface-2 p-4">
                <Markdown text={output || '…'} />
                <span className="px-blink text-coral">▋</span>
              </div>
            </div>
          )}
          {error && (
            <Notice tone="bad">
              {error.message}
              {error.retryable && (
                <button className="ml-2 underline" onClick={() => send(true)}>
                  Retry
                </button>
              )}
            </Notice>
          )}
        </div>

        {/* Composer */}
        <div className="border-t border-line p-3">
          {attachments.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {attachments.map((a, i) => (
                <span key={i} className="px-chip bg-surface-3 text-ink">
                  {a.kind === 'image' ? <ImagePlus size={12} /> : <Paperclip size={12} />}
                  {a.name}
                  <button onClick={() => setAttachments((x) => x.filter((_, j) => j !== i))}>×</button>
                </span>
              ))}
            </div>
          )}
          <div className="flex items-end gap-2">
            <button className="px-btn-soft" onClick={() => fileRef.current?.click()} title="Attach image or document">
              <Paperclip size={16} />
            </button>
            <input ref={fileRef} type="file" multiple accept="image/*,.txt,.md,.json,.csv,.log" className="hidden" onChange={(e) => onFiles(e.target.files)} />
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  send()
                }
              }}
              rows={1}
              placeholder="Send a message…  (Enter to send, Shift+Enter for newline)"
              className="px-input max-h-40 flex-1 resize-none"
            />
            {streaming ? (
              <button className="px-btn-ghost" onClick={cancel} title="Stop generating">
                <Square size={16} /> Stop
              </button>
            ) : (
              <>
                {messages.some((m) => m.role === 'assistant') && (
                  <button className="px-btn-ghost" onClick={() => send(true)} title="Regenerate">
                    <RefreshCw size={16} />
                  </button>
                )}
                <button className="px-btn-primary" onClick={() => send()}>
                  <Send size={16} />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function RoleTag({ role }: { role: string }) {
  return <div className="px-label">{role === 'user' ? 'You' : 'PrashtechXAI'}</div>
}

function Bubble({ message }: { message: ChatMessage }) {
  const [copied, setCopied] = useState(false)
  const isUser = message.role === 'user'
  const copy = () => {
    navigator.clipboard.writeText(message.content)
    setCopied(true)
    setTimeout(() => setCopied(false), 1200)
  }
  return (
    <div className="group px-fade-in">
      <div className="flex items-center justify-between">
        <RoleTag role={message.role} />
        {!isUser && (
          <button onClick={copy} className="opacity-0 transition group-hover:opacity-100" aria-label="Copy">
            {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} className="text-ink-muted" />}
          </button>
        )}
      </div>
      <div className={`mt-1 rounded-2xl p-4 ${isUser ? 'bg-forest text-cream' : 'bg-surface-2 text-ink'}`}>
        {message.attachments?.map((a, i) => (
          <div key={i} className="mb-2 text-xs opacity-80">
            📎 {a.name}
          </div>
        ))}
        {isUser ? <p className="whitespace-pre-wrap">{message.content}</p> : <Markdown text={message.content} />}
      </div>
    </div>
  )
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}
