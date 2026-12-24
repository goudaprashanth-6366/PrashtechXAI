import { useEffect, useState } from 'react'
import { History, Search, Trash2, Pencil, Download, Eraser } from 'lucide-react'
import { api } from '../lib/api'
import { Card, EmptyState, Pill, PageHeader } from '../components/ui'
import type { Session, SessionKind } from '@shared/types'

const KINDS: (SessionKind | 'all')[] = ['all', 'chat', 'live', 'meeting', 'coding', 'interview', 'screen']

export function HistoryPage() {
  const [sessions, setSessions] = useState<Session[]>([])
  const [filter, setFilter] = useState<SessionKind | 'all'>('all')
  const [query, setQuery] = useState('')

  const load = async () => setSessions(await api.sessions.list())
  useEffect(() => {
    load()
  }, [])

  const shown = sessions.filter(
    (s) => (filter === 'all' || s.kind === filter) && s.title.toLowerCase().includes(query.toLowerCase())
  )

  const exportAs = async (s: Session, fmt: 'txt' | 'md' | 'json') => {
    const res = await api.sessions.export(s.id, fmt)
    if (res.path) alert(`Exported to ${res.path}`)
  }

  const clearAll = async () => {
    if (confirm('Delete ALL sessions and messages? This cannot be undone.')) {
      await api.sessions.clearAll()
      load()
    }
  }

  return (
    <div>
      <PageHeader
        icon={History}
        title="Session History"
        subtitle="All your conversations, stored locally in SQLite. Search, filter, export or delete."
        actions={
          <button className="px-btn-ghost" onClick={clearAll}>
            <Eraser size={16} /> Clear all
          </button>
        }
      />

      <Card>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-2.5 text-ink-muted" />
            <input className="px-input pl-9" placeholder="Search sessions…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="flex flex-wrap gap-1">
            {KINDS.map((k) => (
              <button key={k} className={`px-chip ${filter === k ? 'bg-coral text-accent-ink' : 'bg-surface-3 text-ink-muted'}`} onClick={() => setFilter(k)}>
                {k}
              </button>
            ))}
          </div>
        </div>

        {shown.length === 0 ? (
          <EmptyState icon={History} title="No sessions found" hint="Start a chat, live session or meeting to build history." />
        ) : (
          <ul className="divide-y divide-line">
            {shown.map((s) => (
              <li key={s.id} className="group flex items-center justify-between py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-medium text-ink">{s.title}</p>
                    <Pill tone="neutral">{s.kind}</Pill>
                  </div>
                  <p className="text-xs text-ink-muted">
                    {s.messageCount} messages · {new Date(s.updatedAt).toLocaleString()} · {s.model}
                  </p>
                </div>
                <div className="ml-2 flex shrink-0 items-center gap-2">
                  <div className="hidden items-center gap-1 group-hover:flex">
                    <button
                      onClick={async () => {
                        const t = prompt('Rename', s.title)
                        if (t) {
                          await api.sessions.rename(s.id, t)
                          load()
                        }
                      }}
                      className="text-ink-muted hover:text-ink"
                      aria-label="Rename"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={async () => {
                        await api.sessions.remove(s.id)
                        load()
                      }}
                      className="text-ink-muted hover:text-red-500"
                      aria-label="Delete"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div className="flex items-center gap-1 text-xs">
                    {(['txt', 'md', 'json'] as const).map((f) => (
                      <button key={f} className="rounded px-1.5 py-0.5 text-ink-muted hover:bg-surface-2 hover:text-ink" onClick={() => exportAs(s, f)}>
                        {f}
                      </button>
                    ))}
                    <Download size={13} className="text-ink-muted" />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
