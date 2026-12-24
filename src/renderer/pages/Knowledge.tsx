import { useEffect, useRef, useState } from 'react'
import { BookOpen, Upload, Search, Trash2, Pencil, Send, FileText } from 'lucide-react'
import { api } from '../lib/api'
import { useGenerate } from '../hooks/useGenerate'
import { Card, EmptyState, Notice, PageHeader } from '../components/ui'
import { Markdown } from '../components/Markdown'
import type { KnowledgeDoc } from '@shared/types'

const TEXT_EXT = ['txt', 'md', 'markdown', 'json', 'csv', 'log', 'text']

const KB_SYSTEM =
  'You are PrashtechXAI Knowledge Base assistant. Answer the user question using ONLY the provided document excerpts when relevant. Cite the document titles you used. If the answer is not in the documents, say so.'

export function KnowledgePage() {
  const [docs, setDocs] = useState<KnowledgeDoc[]>([])
  const [query, setQuery] = useState('')
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [note, setNote] = useState<string | null>(null)
  const { output, streaming, run } = useGenerate()
  const fileRef = useRef<HTMLInputElement>(null)

  const load = async () => setDocs(await api.knowledge.list())
  useEffect(() => {
    load()
  }, [])

  const upload = async (files: FileList | null) => {
    if (!files) return
    for (const f of Array.from(files)) {
      const ext = f.name.split('.').pop()?.toLowerCase() ?? ''
      if (TEXT_EXT.includes(ext)) {
        const text = await f.text()
        await api.knowledge.add({ title: f.name, category: 'General', mimeType: f.type || 'text/plain', text })
      } else {
        setNote(`"${f.name}": ${ext.toUpperCase()} text extraction isn't bundled. Convert to .txt/.md, or paste its text, to index it.`)
      }
    }
    await load()
  }

  const ask = async () => {
    if (!question.trim()) return
    const hits = await api.knowledge.search(question)
    const context = hits.map((h) => `### ${h.title}\n${h.snippet}`).join('\n\n')
    const prompt = context ? `Documents:\n${context}\n\nQuestion: ${question}` : `Question: ${question}\n(No matching documents found.)`
    const full = await run({ system: KB_SYSTEM, messages: [{ role: 'user', content: prompt }] })
    setAnswer(full)
  }

  const rename = async (d: KnowledgeDoc) => {
    const t = prompt('Rename document', d.title)
    if (t) {
      await api.knowledge.rename(d.id, t)
      await load()
    }
  }

  const filtered = docs.filter((d) => d.title.toLowerCase().includes(query.toLowerCase()))

  return (
    <div>
      <PageHeader
        icon={BookOpen}
        title="Knowledge Base"
        subtitle="Upload personal reference materials and let the AI answer using them. Documents are stored locally."
        actions={
          <button className="px-btn-primary" onClick={() => fileRef.current?.click()}>
            <Upload size={16} /> Upload
          </button>
        }
      />
      <input ref={fileRef} type="file" multiple accept=".txt,.md,.markdown,.json,.csv,.log,.pdf,.docx" className="hidden" onChange={(e) => upload(e.target.files)} />

      {note && (
        <div className="mb-4">
          <Notice tone="warn">{note}</Notice>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="relative mb-3">
            <Search size={15} className="absolute left-3 top-2.5 text-ink-muted" />
            <input className="px-input pl-9" placeholder="Filter documents…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          {filtered.length === 0 ? (
            <EmptyState icon={FileText} title="No documents yet" hint="Upload TXT, Markdown, JSON or CSV files to build your knowledge base." />
          ) : (
            <ul className="divide-y divide-line">
              {filtered.map((d) => (
                <li key={d.id} className="group flex items-center justify-between py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{d.title}</p>
                    <p className="text-xs text-ink-muted">
                      {d.category} · {(d.sizeBytes / 1024).toFixed(1)} KB · {d.textLength.toLocaleString()} chars
                    </p>
                  </div>
                  <div className="ml-2 hidden gap-2 group-hover:flex">
                    <button onClick={() => rename(d)} className="text-ink-muted hover:text-ink" aria-label="Rename">
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={async () => {
                        await api.knowledge.remove(d.id)
                        load()
                      }}
                      className="text-ink-muted hover:text-red-500"
                      aria-label="Delete"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h3 className="mb-3 font-semibold text-ink">Ask your knowledge base</h3>
          <div className="flex gap-2">
            <input
              className="px-input"
              placeholder="Ask a question about your documents…"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && ask()}
            />
            <button className="px-btn-primary" onClick={ask} disabled={streaming}>
              <Send size={16} />
            </button>
          </div>
          <div className="mt-3 min-h-[14rem] rounded-xl bg-surface-2 p-3">
            {streaming ? <Markdown text={output || '…'} /> : answer ? <Markdown text={answer} /> : <p className="text-sm text-ink-muted">Answers cite the documents they used.</p>}
          </div>
        </Card>
      </div>
    </div>
  )
}
